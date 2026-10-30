# dnd-toolset

D&D 2024 rules (SRD 5.2.1) as pure functions and as LLM tools, for solo-adventuring, obvious_mimic_runner and a future automatic playtest.

**The principle:** whenever the rules fix an answer, a tool computes and applies it. The model declares intent ("Tomas casts Eldritch Blast at the goblin") and narrates the result. It never adds dice, decides a hit or applies damage. A model that holds the rules itself gets them wrong: a missed Eldritch Blast beam dealing damage, Weapon Mastery ignored. See [docs/design.md](docs/design.md).

## What's in it (slice 1)

- `attack`: one attack roll, resolved whole.
  - It rolls to hit against the target's AC.
  - Only on a hit, it rolls the damage.
  - A natural 20 doubles every damage part's dice (riders too); a natural 1 misses.
  - Each part goes through the target's resistances, vulnerabilities and immunities, then temp HP and HP take the damage.
  - Each Eldritch Blast beam is its own call, and the tool counts the beams per turn.
- `mark`: Hex (1d6 necrotic) or Hunter's Mark (1d6 force) on a creature. Each of the caster's hits on it adds the die. It moves once the creature drops to 0 HP.
- Pure functions: `resolveAttack`, `placeMark`, `endMarks`, `startTurn`, `hurt`, `roll`, `seeded`.

## The Scene and the Session

The library works on its own `Scene` (`src/types.ts`): combatants with AC, HP, defenses and attacks, the marks, and the current turn. Your app keeps its own storage and supplies a `Session` per call:

```ts
interface Session {
  load(): Scene | Promise<Scene>;
  save(scene: Scene): void | Promise<void>;
  rng?: Rng; // Math.random when unset; seeded(n) for a repeatable playtest
}
```

`dndTools(getSession)` builds the tools. `getSession(ctx)` gets execute's second argument. An `{ error }` result is never saved.

Things the app does itself:
- Call `startTurn(scene, actorId)` from its initiative order. An attack by a different actor also starts that actor's turn.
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

See [docs/design.md](docs/design.md#roadmap-one-plan-per-slice): weapon masteries, Sneak Attack and smites, spell effects on rolls and AC, class features (Lay on Hands first), then adoption by both apps.

## Attribution

This work includes material from the System Reference Document 5.2.1 ("SRD 5.2.1") by Wizards of the Coast LLC, available at https://www.dndbeyond.com/srd. The SRD 5.2.1 is licensed under the Creative Commons Attribution 4.0 International License, available at https://creativecommons.org/licenses/by/4.0/legalcode.
