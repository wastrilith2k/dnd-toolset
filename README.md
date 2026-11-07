# dnd-toolset

D&D 2024 rules (SRD 5.2.1) as pure functions and as LLM tools, for solo-adventuring, obvious_mimic_runner and a future automatic playtest.

**The principle:** whenever the rules fix an answer, a tool computes and applies it. The model declares intent ("Tomas casts Eldritch Blast at the goblin") and narrates the result. It never adds dice, decides a hit or applies damage. A model that holds the rules itself gets them wrong: a missed Eldritch Blast beam dealing damage, Weapon Mastery ignored. See [docs/design.md](docs/design.md).

## What's in it

- `attack`: one attack roll, resolved whole.
  - It rolls to hit against the target's AC, or takes a player's own `d20` faces (two with Advantage or Disadvantage: it refuses the wrong count and says why).
  - Only on a hit, it rolls the damage.
  - A natural 20 doubles every damage part's dice (riders too); a natural 1 misses.
  - Each part goes through the target's resistances, vulnerabilities and immunities, then temp HP and HP take the damage.
  - Each Eldritch Blast beam is its own call, and the tool counts the beams per turn.
  - The weapon's 2024 mastery, applied by the tool:
    - Graze: a miss still deals the ability modifier.
    - Vex: the next attack roll on that creature has Advantage.
    - Sap: the creature's next attack roll has Disadvantage.
    - Slow: −10 ft Speed, recorded.
    - Topple: the tool rolls the CON save, and a failure means Prone.
    - Push: up to 10 ft, said but not moved, because the library has no distances.
    - Cleave: the result offers one more attack, made with `cleave: true`.
  - Vex and Sap reach the roll they apply to and cancel each other. `startTurn` expires them.
  - The attacker's and the target's conditions are the tool's too:
    - Advantage and Disadvantage from Blinded, Frightened, Invisible, Poisoned, Prone (Advantage within 5 ft, Disadvantage at range), Restrained, Paralyzed, Petrified, Stunned and Unconscious.
    - A melee hit on a Paralyzed or Unconscious creature is a crit.
    - An attacker who can't act is refused.
    - Exhaustion is -2 per level.
  - `mode` is the model's Advantage or Disadvantage from circumstances only (`both` when it has each). The tool adds the conditions, Vex and Sap.
  - `cover`: the target's half (+2 AC) or three-quarters (+5 AC) cover.
  - `offhand: true` (the Light weapon's extra attack) leaves a positive ability modifier off the damage, as Cleave's attack does.
  - An opportunity attack starts no turn. During a turn the app started, that's automatic. Without one, the model says `reaction: true`.
  - Nick waits for the action economy.
  - Sneak Attack (a combatant's `sneak` dice): once per turn on a Finesse or Ranged weapon's hit with Advantage, or with `ally: true` and no Disadvantage. It's the weapon's type, doubled on a crit, and never spent on a blow that drops the target by itself.
- A dying creature (`dying`, at 0 HP and making death saves) can be attacked. The app counts the failures, and Unconscious makes a melee hit a crit.
- `hold: true` rolls a hit's damage but leaves it on `scene.pending`. `resolvePending` lands it after the target's reaction: `none`, `halve` (Uncanny Dodge), or `ac` (Shield's +5, a miss below the new AC, never on a crit). A new turn drops it.
- `save`: a saving throw for one creature or many (a spell, a trap, a breath weapon).
  - Each target rolls d20 + its save bonus against the DC, with its conditions (Paralyzed, Petrified, Stunned and Unconscious fail STR and DEX saves unrolled; Restrained: Disadvantage on DEX saves), Exhaustion, and its cover on a DEX save.
  - Traits by name (`traits`): Magic Resistance (Advantage on a spell's save), Danger Sense (DEX saves, unless it can't act), Evasion (on a DEX save for half: none on a success, half on a failure).
  - Legendary Resistance (`legendary`: uses left) turns a failure into a success, and spends a use.
  - Damage is rolled once for all the targets. A success takes half (`half: false`: none), each target's share through its own defenses.
  - A failure gives the `conditions` named, unless the target is immune or already in them. A target at 0 HP that isn't dying is skipped.
  - Topple's CON save goes through the same roll, so Exhaustion and Legendary Resistance count there too.
- `smite`: Divine, Searing or Shining Smite right after the caster's melee weapon hit, on that creature. Its dice are doubled when the hit was a crit, Divine Smite deals +1d8 to a fiend or undead (a combatant's `type`), and there's one smite a turn. The app spends the slot.
- `mark`: Hex (1d6 necrotic) or Hunter's Mark (1d6 force) on a creature. Each of the caster's hits on it adds the die. It moves once the creature drops to 0 HP.
- Pure functions: `resolveAttack`, `resolvePending`, `resolveSave`, `saveThrow`, `resolveSmite`, `placeMark`, `endMarks`, `startTurn`, `beginTurn`, `land`, `hurt`, `roll`, `seeded`.

## The Scene and the Session

The library works on its own `Scene` (`src/types.ts`): combatants with AC, HP, defenses and attacks, the marks, the masteries' effects, and the current turn. Your app keeps its own storage and supplies a `Session` per call:

```ts
interface Session {
  load(): Scene | Promise<Scene>;
  save(scene: Scene): void | Promise<void>;
  rng?: Rng; // Math.random when unset; seeded(n) for a repeatable playtest
}
```

`dndTools(getSession)` builds the tools. `getSession(ctx)` gets execute's second argument. An `{ error }` result is never saved.

What the app maps for the masteries:
- An attack's `mastery`, only when the character can use it (Weapon Mastery and its chosen weapons). D&D Beyond leaves out the rest.
- Its `mod`: the attack's ability modifier, already in the first damage part's dice.
- An attack's `ranged` and `finesse` (Sneak Attack and smites). A combatant's `sneak` and `type`.
- A combatant's `prof`, `saves` and `size` (Push). `saves` lists every ability's bonus, proficient or not. Topple skips a creature with no `con`; the `save` tool rolls a missing one at +0 and says so.
- A combatant's `traits` (Evasion, Danger Sense, Magic Resistance, by name) and `legendary` (Legendary Resistance uses left).
- `immune` takes conditions too (`"prone"`), as a 2024 stat block's Immunities line does.
- When `mod`, `prof` or a CON save is missing, the attack still resolves and the text names the mastery it skipped.

Things the app does itself:
- Call `startTurn(scene, actorId)` from its initiative order, at every turn, including a turn with no attack.
  - From then until the next call, an attack by anyone else is off-turn (an opportunity attack). It doesn't touch the actor's beams, Cleave or effects.
  - Without `startTurn`, an attack by a different actor starts that actor's turn as a fallback. When nothing attacks between two of a creature's turns (the foe only moved), the library never sees its new turn: its beams stay used and its Sap lingers.
- Remove Prone (Topple's) through its own condition tool when the creature stands up. The library doesn't model movement.
- Call `endMarks(scene, casterId)` when the caster's concentration ends.
- Create the Rng once (per playtest, or per encounter), not inside `getSession`. A fresh `seeded(n)` per call rolls the same dice every time.

## Using it

AI SDK (v5 and later): the tools are already in its shape. Close over the request:

```ts
import { generateText } from "ai";
import { dndTools } from "dnd-toolset";

const tools = dndTools(() => sessionFor(userId)); // per request
await generateText({ model, tools, prompt });
```

(AI SDK v7 also passes `toolsContext`, keyed by tool name, to execute as `options.context`; v6 called it `experimental_context`.)

Mastra: wrap each tool in `createTool` so execute gets Mastra's context, with `requestContext`:

```ts
import { createTool } from "@mastra/core/tools";
import type { RequestContext } from "@mastra/core/request-context";
import { dndTools } from "dnd-toolset";

const t = dndTools((ctx: { requestContext?: RequestContext }) => sessionFor(ctx.requestContext));
export const attackTool = createTool({ id: "attack", ...t.attack });
```

A Mastra Agent also accepts the AI SDK-shaped tools directly. Mastra then passes only the AI SDK call options, without `requestContext`.

## Install

The package is built on `prepare`, so a git dependency pinned to a commit works, Docker included:

```
npm install github:<owner>/dnd-toolset#<commit>
```

For local work, `npm install ../dnd-toolset`. zod 4 is a peer dependency.

## Develop

```
npm test          # node --test, TypeScript run directly (Node 22.18+)
npm run typecheck
npm run build     # dist/: .js and .d.ts
```

`test/ai-sdk.test.ts` runs the tools through `generateText` with a mock model (the AI SDK contract).

## Roadmap

See [docs/design.md](docs/design.md#roadmap-one-plan-per-slice): Sneak Attack and smites, conditions and spell effects on rolls and AC, class features (Lay on Hands first), the action economy, then adoption by both apps.

## Attribution

This work includes material from the System Reference Document 5.2.1 ("SRD 5.2.1") by Wizards of the Coast LLC, available at https://www.dndbeyond.com/srd. The SRD 5.2.1 is licensed under the Creative Commons Attribution 4.0 International License, available at https://creativecommons.org/licenses/by/4.0/legalcode.
