# Slice 1: attacks — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** An `attack` tool that rolls to hit, then rolls and applies damage only on a hit (each Eldritch Blast beam is its own call, and the server counts them), with Hex and Hunter's Mark riders and a `mark` tool. It works in the AI SDK and in Mastra.

**Architecture:** Pure handlers `(input, scene, rng) => { scene, result } | { error }` over `src/types.ts`. `dndTools(getSession)` binds them into AI SDK-shaped tools. om_runner's `src/play/{dice,defenses,marks}.ts` and `resolve.ts`' attack path are the reference.

**Tech Stack:** TypeScript 5.9, Node 22.18+ (`node --test`, type stripping), zod 4 (peer), ai 7 (dev, contract test only).

**Spec:** `docs/design.md`

## Global Constraints

- Rules: 2024, SRD 5.2.1. Every file that paraphrases a rule carries the CC-BY-4.0 attribution line.
- No runtime dependency but the zod peer. No storage, no network, no `Math.random` except as `Rng`'s default.
- A handler never mutates its input scene: it works on `structuredClone(scene)`.
- An `{ error }` changes nothing: the binder never calls `save` after one.
- Source imports use `.ts` extensions; the build rewrites them (`rewriteRelativeImportExtensions`).

## Review Focus

- The model writes a name in another case or with spaces ("goblin 2 ", "GOBLIN 2"): `find` matches it (attack.test: `case-insensitive names`).
- Attacking a creature already at 0 HP: refused, scene unchanged (attack.test: `downed target refused`).
- Temp HP soak damage before HP (scene.test: `temp HP first`).
- A second turn gets its beams back (attack.test: `beams reset on a new turn`).
- A refused call is never saved (tools.test: `error does not save`).

---

### Task 1: Scaffold and dice

**Files:**
- Create: `tsconfig.json`, `tsconfig.build.json`, `.gitignore`, `src/dice.ts`, `test/dice.test.ts`

**Interfaces:**
- Produces: `type Rng = () => number`; `roll(expression: string, rng?: Rng, min?: number): RollResult` (om_runner's, unchanged: `NdM`, `+/-` groups and numbers, a trailing `adv`/`dis`, `minN`); `seeded(seed: number): Rng` (mulberry32); `doubled(expr: string): string` (each dice group's count ×2, numbers kept).

- [ ] Tests: `seeded(1)` twice gives the same 5 numbers; `roll("1d20+5", seeded(7)).total` is the same on two runs, and its `dice[0]` is in 1..20; `roll("1d20+2 adv")` keeps the max of 2 dice; `doubled("1d10+3") === "2d10+3"`; `doubled("2d6+1d4-1") === "4d6+2d4-1"`; `roll("bad")` throws `Bad dice expression`.
- [ ] Run `npm test`: FAIL (no module).
- [ ] Implement. Port om_runner's `roll` as is; add `seeded` and `doubled`.
- [ ] Run `npm test` and `npm run typecheck`: PASS.
- [ ] Commit.

### Task 2: Types, defenses, scene helpers

**Files:**
- Create: `src/types.ts`, `src/defenses.ts`, `src/scene.ts`, `test/defenses.test.ts`, `test/scene.test.ts`

**Interfaces:**
- Produces in `types.ts`: `Mode = "normal" | "advantage" | "disadvantage"`; `Damage { dice: string; type: string }`; `Attack { name; toHit: number; damage: Damage[]; spell?: boolean; beams?: number }`; `Combatant { id; name; ac; hp; maxHp; tempHp?; conditions?: string[]; resist?: string[]; vuln?: string[]; immune?: string[]; attacks?: Attack[] }`; `Mark { spell; by: string; on: string; die; type }` (by/on: combatant ids); `Turn { actor: string; beams?: Record<string, number> }`; `Scene { combatants: Combatant[]; marks?: Mark[]; turn?: Turn }`; `Outcome<R> = { scene: Scene; result: R } | { error: string }`.
- Produces in `defenses.ts`: `adjust(amount, type, target)` and `hurt(parts: { amount: number; type: string }[], target, halve?)`, om_runner's, with `target: Pick<Combatant, "resist" | "vuln" | "immune" | "conditions">` (Petrified: resists all).
- Produces in `scene.ts`: `find(scene, who): Combatant | undefined` (id or name, trimmed, any case); `names(scene): string` (for errors); `applyDamage(c, amount): { dropped: boolean }` (temp HP first, HP floor 0, mutates c); `startTurn(scene, actor: string): Scene` (a fresh turn).

- [ ] Tests: immune fire → 0; resist fire on 7 → 3; vuln + resist on 7 → 6; `hurt([{7,"fire"},{3,"cold"}], {resist:["fire"]})` → 6, note `" (resisted: fire)"`; Petrified halves untyped; `find` by `" GOBLIN 2 "`; temp HP first: tempHp 5, hp 10, 8 damage → tempHp 0, hp 7; overkill → hp 0, dropped true; `startTurn` clears beams.
- [ ] Run: FAIL. Implement. Run `npm test` and `npm run typecheck`: PASS. Commit.

### Task 3: resolveAttack (hits, crits, beams, mark riders)

**Files:**
- Create: `src/attack.ts`, `test/attack.test.ts`

**Interfaces:**
- Consumes: Tasks 1–2.
- Produces: `AttackInput { attacker: string; attack: string; target: string; mode?: Mode }`; `AttackResult { attacker; attack; target; d20: number[]; total; ac; hit; crit; beam?: { n: number; of: number }; damage?: { parts: { type: string; amount: number }[]; dealt: number }; hp: number; dropped: boolean; text: string }`; `resolveAttack(scene, input, rng?): Outcome<AttackResult>`.

Rules: a natural 20 hits and crits, a natural 1 misses, otherwise `total >= ac` hits. On a hit, the parts are the attack's damage plus each mark with `by === attacker` and `on === target` (its die, its type). A crit doubles every part's dice (`doubled`). Each part is rolled, `hurt` applies the defenses, then `applyDamage`. A miss rolls and applies no damage. With `beams > 1`, an attack counts `scene.turn.beams[attack.name]` for the attacker's turn and is refused at the limit ("No beams left this turn (Eldritch Blast: 2 of 2 used)."). An attacker who isn't `scene.turn.actor` starts a new turn. A marked target that drops adds "<spell> can move to another creature (a Bonus Action)."

- [ ] Tests (a scene with a PC whose attacks are an Eldritch Blast `{toHit:5, damage:[{dice:"1d10", type:"force"}], spell:true, beams:2}` and a Rapier, a Goblin AC 13 HP 7, an Orc AC 13 HP 15):
  - `two beams, one miss`: a scripted rng (a miss, then a hit): only the hit's damage lands, Goblin HP = 7 − that beam's damage, and `beam` is `{n:1,of:2}` then `{n:2,of:2}`.
  - `third beam refused`: the error names the limit, and the scene is unchanged.
  - `beams reset on a new turn`: after `startTurn(scene, "orc")` and then the PC's next attack, the beam count is 1.
  - `miss deals nothing`: the HP is unchanged and `damage` is undefined.
  - `nat 20 crits`: 2d10 rolled (4 dice values with Hex), Hex's die doubled.
  - `Hex rides each hit on its target only`: marked Goblin, an attack on the Orc has no necrotic part.
  - `resistance per part`: an Orc resistant to necrotic halves only the Hex part.
  - `downed target refused`, `unknown attack lists the known ones`, `case-insensitive names`.
- [ ] Run: FAIL. Implement. Run `npm test`, `npm run typecheck`: PASS. Commit.

### Task 4: Marks (place, move, end)

**Files:**
- Create: `src/marks.ts`, `test/marks.test.ts`

**Interfaces:**
- Produces: `MARK_SPELLS: Record<string, { die: string; type: string }>` (`hex`: 1d6 necrotic; `hunter's mark`: 1d6 force; keys lower case); `placeMark(scene, { by, spell, target }): Outcome<{ text: string; moved: boolean }>`; `endMarks(scene, by, spell?): Scene` (the app calls it when concentration ends).

Rules: another spell → error listing the mark spells. A target unknown or at 0 HP → error. The same caster's mark of that spell still on a living creature → error "Hex is still on Goblin: it moves only once that creature drops to 0 HP." Otherwise it replaces any of that caster's mark of that spell (`moved: true`). ponytail: no Bonus Action or slot accounting yet (slice 3's turn economy).

- [ ] Tests: place Hex on the Goblin; moving it while the Goblin lives is refused; after the Goblin drops, moving it to the Orc gives `moved: true` and one mark; `endMarks` removes it; Hunter's Mark is force; Bless is refused.
- [ ] Run: FAIL. Implement. PASS. Commit.

### Task 5: Tool definitions, binder, contract tests, README

**Files:**
- Create: `src/tools.ts`, `src/index.ts`, `test/tools.test.ts`, `test/ai-sdk.test.ts`, `README.md`

**Interfaces:**
- Consumes: Tasks 1–4.
- Produces: `Session { load(): Scene | Promise<Scene>; save(scene: Scene): void | Promise<void>; rng?: Rng }`; `dndTools<C = unknown>(getSession: (ctx: C) => Session | Promise<Session>)` returns `{ attack, mark }`, each `{ description: string; inputSchema: z.ZodType; execute(input, ctx: C): Promise<result | { error: string }> }`; `index.ts` re-exports everything.

Descriptions tell the model: one call per attack and per beam; never roll or apply its damage by hand; narrate from the result.

- [ ] `tools.test`: execute attack through a memory Session gives a hit and saves once; `error does not save`; the ctx passed to execute reaches getSession.
- [ ] `ai-sdk.test`: `generateText` with `MockLanguageModelV4`. Step 1 returns a `tool-call` (`attack`, JSON input); step 2 returns text. `stopWhen: stepCountIs(2)`, with tools from `dndTools`. The saved Goblin HP is lower after a seeded hit, and `steps[0].toolResults[0].output.hit` is true.
- [ ] Verify Mastra (scratch script, not committed): from solo-adventuring's `node_modules`, `createTool({ id: "attack", ...tools.attack })`; its `execute(input, { requestContext })` returns a result, and getSession saw `requestContext`.
- [ ] `npm run build`: `dist/index.js` and `dist/index.d.ts` exist, and `node -e "import('./dist/index.js')"` loads.
- [ ] README: what it is, the principle, using it with the AI SDK and Mastra (a code block each), the `Session` contract, the roadmap link, SRD attribution.
- [ ] Commit.
