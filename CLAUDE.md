# dnd-toolset

Shared D&D 2024 (SRD 5.2.1) rules library: pure functions plus LLM tools in the AI SDK shape. Consumers: solo-adventuring (Mastra), obvious_mimic_runner (its own Anthropic/OpenAI loop), and a future automatic playtest. Read `docs/design.md` (why, calls, roadmap) and the newest plan in `docs/plans/` before changing anything.

On a new machine or instance, set up from `docs/setup.md`: Node 22.18+, the public GitHub repository (wastrilith2k/dnd-toolset, `main` protected: a pull request is required, no force pushes, no deletion, admins included; work on a branch or worktree and merge with `gh pr merge`, never on `main`), `npm ci`, `npm test`; how an app pins the library.

## Principle

Whenever the rules fix an answer, a tool computes and applies it. The model declares intent and narrates the result. It never adds dice, decides a hit or applies damage. (The origin: in om_runner, an LLM holding the rules itself damaged a missed Eldritch Blast beam and ignored Weapon Mastery.)

## Commands

- `npm test`: `node --test test/*.test.ts`, TypeScript run directly (Node 22.18+).
- `npm run typecheck`
- `npm run build`: `dist/`, `.js` and `.d.ts`. It also runs on `prepare`, so git-dependency installs build.

## Conventions

- A handler takes `(input, scene, rng)` and returns `Outcome<R>`: `{ scene, result }` or `{ error }`. Work on `structuredClone(scene)`. An error changes nothing, and `dndTools` never saves after one.
- Dice go through `Rng`; nothing calls `Math.random` but the default. A playtest passes `seeded(n)`.
- The state is the library's own (`src/types.ts`). Apps map to and from it through `Session`. Never import app types.
- om_runner's `src/play` is the reference implementation: port a module onto these types with its tests, never copy files (they're tied to its gamebook state). Don't modify om_runner without asking.
- Every file that paraphrases a rule carries the SRD 5.2.1 CC-BY-4.0 attribution line.
- A deliberate simplification gets a `ponytail:` comment naming its ceiling and its upgrade path.
- Tool descriptions tell the model what the tool does for it ("never roll it by hand") and that an `{error}` changed nothing.
- Tests: `test/helpers.ts` has `faces(...)` (a scripted Rng: [face, sides] each), `scene()` (Tomas, a Goblin, an Orc) and `memory()` (an in-memory Session). `test/ai-sdk.test.ts` is the AI SDK contract. Keep it passing.
- Imports use `.ts` extensions; the build rewrites them.

## When an app finds a gap

Fix it here first, with a test. Commit and push, then move the app's pinned commit (`docs/setup.md`, "Changing the library, then moving an app to it"). Keep the library free of anything app-specific (no gamebook sections, no solo-adventuring range bands).
