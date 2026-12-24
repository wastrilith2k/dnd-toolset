# Integrating dnd-toolset into an app

For whoever wires the library into an app (solo-adventuring, obvious_mimic_runner, or another). It says what to install, how to wire the tools, what to map, what the model's prompt must say, what changed for an app written against an older commit, and how to check it works. Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).

The rest of the documentation: `README.md` (every tool and input, the Scene, the mapping table), `docs/setup.md` (a machine), `docs/design.md` (why), `docs/completion.md` (every rules call and its guess, Q1 to Q228), `docs/coverage/` (rule by rule: built, the app's, excluded, gap).

## 1. The principle, and what you give up

Whenever the rules fix an answer, a tool computes and applies it. The model declares intent ("Brann attacks the Goblin") and narrates the result. It never adds dice, decides a hit or applies damage. So the app must let the tools own those, and must not keep a second copy of them. What the library does not do: distances and positions, magic items beyond healing, narration and judgement features, and anything gamebook- or app-specific (`docs/completion.md`, Q3).

## 2. Install

```
npm install dnd-toolset@github:wastrilith2k/dnd-toolset#<full commit sha> zod@4
```

- Pin the **full sha** of a release (the GitHub release for each `vX.Y.Z` tag names it; `v1.0.0` is below). With a full sha npm downloads the archive over HTTPS: no git, SSH key or token, so a Docker image without git (`node:22-bookworm-slim`, `node:22-alpine`) installs it. A tag or branch needs git to resolve.
- The package builds itself on install (`prepare`), so the app needs no build step for it. Node 22.18 or later. ESM only, with its own types.
- `zod@^4` is a **peer** dependency and the app must list it itself. With `npm ci --omit=dev` it has to be in `dependencies`, not `devDependencies`.
- To move to a newer release: `npm install dnd-toolset@github:wastrilith2k/dnd-toolset#<new sha>`, run the app's tests, commit `package.json` and the lockfile, rebuild the image. The lockfile records a `git+ssh://` URL for the sha; that is fine.
- Working on the library and an app together: `npm install ../dnd-toolset` (a link; run `npm run build` in the library after each change), and put the pin back before committing the app.

## 3. Wire the tools

`dndTools(getSession)` returns 28 tools, each `{ description, inputSchema (zod), execute(input, ctx) }`. `getSession(ctx)` receives `execute`'s second argument and returns a `Session` (`load`, `save`, optional `rng`). Calls on one `dndTools` value run one at a time in order, so a model's parallel calls in one step don't overwrite each other.

**Vercel AI SDK (v5 and later)**: pass them as they are.

```ts
import { generateText } from "ai";
import { dndTools } from "dnd-toolset";
const tools = dndTools(() => sessionFor(gameId));
await generateText({ model, tools, system, messages });
```

**Mastra**: wrap each tool in `createTool({ id, ...tool })` so execute gets Mastra's context (README, "Using it"). A Mastra Agent also takes the AI SDK-shaped tools directly, but then there is no `requestContext`.

**Your own loop** (the Anthropic Messages API, or OpenAI): each tool is a name, a description and a JSON Schema; run the model's tool call through `execute` and send the result back as the tool result. Checked against the library:

```ts
import { z } from "zod";
import { dndTools } from "dnd-toolset";
import type { Scene } from "dnd-toolset";

type Game = { scene: Scene };                       // what your app keeps for one game
const tools = dndTools((game: Game) => ({ load: () => game.scene, save: (s) => { game.scene = s; }, rng: Math.random }));

// sent on every request (about 45,000 characters in all)
const apiTools = Object.entries(tools).map(([name, t]) => ({
  name, description: t.description, input_schema: z.toJSONSchema(t.inputSchema, { io: "input" }),
}));

// for each tool_use block: the tool_result content
async function runTool(game: Game, name: string, input: unknown): Promise<string> {
  const t = (tools as Record<string, { execute(i: unknown, ctx: Game): Promise<unknown> }>)[name];
  return JSON.stringify(t ? await t.execute(input, game) : { error: `No tool "${name}".` });
}
```

- A result that is an object with `error` **changed nothing and was not saved**. Send it back as an ordinary tool result: the model reads the refusal and corrects the call, and an automatic retry of the same input would only be refused again. Refusals name the fix ("call turn first", "give by", "name Ada").
- Every unknown input key is refused, with the library's sentence, in `execute` and (through the AI SDK) in the schema's own error message.
- A handler that throws returns `{ error: "Internal error in <tool> ..." }` and saves nothing. Log those: they are bugs in the library or a malformed stored scene, not the model's input.
- Dice: leave `rng` unset in production (`Math.random`), or give `seeded(n)` for a repeatable test. Only a **player's own d20** is typed in by the app (the `d20` input), and only for a creature marked `player`; everything else is rolled by the tool.

## 4. Map your state to a Scene

The library works on its own `Scene` (`src/types.ts`); the app maps its sheet and encounter state to it on `load` and back on `save` (or keeps the Scene as its own stored JSON). The `Session` is per call, so it can read the app's store.

1. Start from `examplePc()` and `exampleMonster()`: a level 5 Paladin and the SRD Dire Wolf with every switch on, typed. Don't copy `test/helpers.ts`.
2. Enforcement is per field: a rule is counted only when the scene has the field it reads, and a missing field is silent. The table in `README.md` ("Mapping a creature") says what each field switches on.
3. **Gate the mapping with `auditScene(scene)`**: it lists what the tools will not count, will pass unchecked, will roll at +0 or will ask the model for. A fully mapped scene returns nothing. Run it in the app's tests over a real sheet and a real encounter.
4. Class features need an owner (a `uses` entry, the trait, or the class level in `levels`), and a feature that reads a class level reads that class's, so a multiclass sheet needs `levels` (`{ fighter: 5 }`, the bare class name).
5. `slots: []` says "no spell slots"; a missing `slots` leaves leveled spells unchecked.
6. The scene keeps the turn (`scene.turn`, `scene.order`, `scene.round`), a held hit (`scene.pending`), lasting effects and concentration. If the app has its own initiative or turn tracker, **retire it** for these or keep them in step through the `initiative` and `turn` tools; two trackers drift.
7. `status` (a tool) and `summarize(scene, who?)` / `statusText(...)` (functions) give the model, or your own prompt or screen, the state in words.

## 5. What the model's prompt must say

Keep the app's prompt short on rules and long on the tools' contract. The tested wording, used by the model playtest (five fights, a cheap model, no crash and no broken rule over 15 fights; `playtest/model/turn.ts`):

> You are the Dungeon Master running a D&D 2024 fight. The tools are the rules: use them for every roll, attack, spell, damage and condition, and never decide an outcome yourself. Call turn at the start of every creature's turn. Run the monsters yourself. When a player says what they do, do exactly that. Then narrate briefly what the tools reported. An {error} means nothing happened.

Beyond it, the lessons of the real-model runs (`docs/playtest-2026-12-09.md`, `docs/playtest-2026-12-09-seeds-2-3.md`, `docs/playtest-2026-12-12-c29.md`):

- **Remove any rule text that tells the model to roll or compute** (attack bonuses, damage, DCs, "roll 1d20"). A model that holds the rules adds its own dice; that is the bug the library exists to prevent.
- Tell it to call `initiative` once, then `turn` for **every** creature's turn, including a turn with no attack, and to follow the order (`turn` with no `actor`). A named `turn` that would skip a creature in play is refused unless the call says `skip: true`.
- Tell it that a refusal is final and informative: read it, fix the call, don't work around it. Call `help` (a tool name, or `economy`, `free`, `names`) for the detail.
- Tell it to use a creature's exact name from `status`; a name that isn't in the scene is refused, and the refusal names the closest one and lists them all.
- The model narrates from the result's `text`. Don't paraphrase numbers the tools didn't print.

## 6. What the app must handle

- **A hit held for a reaction.** `attack` holds a hit itself when the target has a usable Reaction (Shield, Uncanny Dodge, Deflect Attacks, Parry); the model, or the player, answers with `react` (or `react` with no reaction to land it). No other turn starts while one waits: `turn` is refused. If the app has a human player, show them the held hit and offer the reaction.
- **A player's d20.** If the player rolls physical dice, pass them as `d20` on the tools that take it; if the app rolls, leave them out and the tool rolls.
- **A fight's end.** `rest` with `fightOver: true` ends the fight's turn, order and effects; `initiative` with `newFight: true` starts another. `initiative` also starts a fresh fight by itself when one side of the tracked order has no one left standing.
- **The economy.** On a tracked turn (after `turn`) each creature has one action, one Bonus Action, one Reaction and slots, and the tools refuse a second; off its turn an attack needs `reaction: true` (an Opportunity Attack, a readied action) or `legendaryAction: true`. Command's Halt and Confusion are enforced. Before any `turn` call nothing is counted.
- **Persistence.** The scene is plain JSON; `save` only ever sees a scene the tools produced from a successful call.

## 7. If the app was written against an older commit (solo-adventuring's pin `4564858`, 2026-11-06)

172 commits since. What changes for an app that only used `attack`, `save` and `heal` wrappers:

- The whole turn economy is on by default for a tracked turn: one Bonus Action a turn, Magic action, slots, off-turn refusals, `turn` at every turn. An app that let the model act off-turn or twice now gets refusals.
- `attack` returns held hits (`scene.pending`) unless told otherwise (`hold: false` lands it); an app that never called `react` will find turns blocked.
- 28 tools, strict inputs (unknown keys refused), short descriptions with the detail in `help`. Replace the app's own copies of rules prose; keep only its world and tone.
- Class features need an owner, and spell slots, `prof`, `levels`, `spellMod` and `checks` (plain modifiers) must be mapped: run `auditScene`.
- New tools since: `act`, `react`, `effect`, `end`, `condition`, `mark`, `smite`, `inspire`, `focus`, `wild_shape`, `font_of_magic`, `regain`, `rest`, `restore`, `roll`, `status`, `help`, `death_save`, `initiative`, `turn`, `check`, `hide`, `grapple`, `shove`, `damage`.
- The decisions behind each behaviour, with the alternative and how to change it, are the questions in `docs/completion.md`.

solo-adventuring's `docs/deploy-dnd-toolset.md` has the deploy steps for a dependency change; with the repository public, the `GH_TOKEN` build secret and the installed git are no longer needed.

## 8. Replacing obvious_mimic_runner's `src/play`, one module at a time

om_runner's `src/play` is the reference the library was ported from (never copied: its modules are tied to its gamebook state). Swap its modules for the library's one at a time, with its own tests as the gate and the library's behaviour as the spec; keep a module until the library covers it. A rough map:

| om_runner `src/play` | Library |
|---|---|
| `resolve.ts`, `combat.ts`, `masteries.ts`, `rolls.ts`, `rollmods.ts`, `dice.ts` | `attack` (masteries, riders, the Attack action's attacks, Advantage and Disadvantage), `Rng` |
| `conditions.ts`, `defenses.ts`, `death.ts` | `condition`, `damage` (resistances), `death_save`, `heal` |
| `concentration.ts`, `marks.ts`, `rage.ts`, `charges.ts` | `effect`, `end`, `mark`; features by name |
| `grapple.ts`, `healing.ts`, `inspiration.ts`, `monk.ts`, `rogue.ts`, `divine.ts`, `arcane.ts`, `pact.ts`, `invocations.ts` | `grapple`/`shove`, `heal`, `inspire`, `focus`, `attack` riders, `smite`, `font_of_magic`, `regain` |
| `foespells.ts`, `foeuse.ts`, `enemy.ts`, `adds.ts`, `ally-turn.ts` | `save` and `damage` with a stat block's `actions`, `recharge`, `swaps`, `also`; `turn` |
| `distance.ts`, the gamebook's sections and special rules | stay in om_runner (distances and the gamebook are non-goals) |
| `prompt.ts`, `claude.ts`, `ai.ts` | the app's own: wire `apiTools` and `runTool` (section 3) |

Porting order that keeps each step testable: `Rng` and dice, then `attack` (the biggest module and the origin of the Eldritch Blast bug), then conditions and death saves, then effects. After each module, run om_runner's tests, then `npm run eval` (it spends real API money: say what it cost).

## 9. Check that it works

1. In the app, a smoke test: build the Scene from a real sheet and a real encounter, `auditScene` returns nothing you didn't mean to leave, `dndTools` has 28 tools, and `execute` on `status` returns text.
2. Play a fight through the app's own loop with a cheap model and read the transcript for refusals, not for crashes (`npm run playtest:model` in this repository is the pattern; it writes transcripts and a `summary.md`). Refusals the model recovers from in one call are the library working; a refusal it repeats is a prompt problem.
3. Treat `Internal error` in a result as a bug to report.

## 10. When something is missing or wrong

Fix it in the library first, with a test (`CLAUDE.md`, "When an app finds a gap"), push, then move the app's pin. Don't patch around it in the app. Open an issue at https://github.com/wastrilith2k/dnd-toolset/issues for anything you can't fix.
