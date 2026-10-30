# Slice 2: weapon masteries — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The `attack` tool applies the weapon's 2024 mastery itself: Graze on a miss; Vex, Sap, Slow, Topple and Push on a hit; Cleave's one extra attack. Vex's Advantage and Sap's Disadvantage reach the next attack roll they apply to, and expire on the attacker's turns. The model never has to remember any of it.

**Architecture:** The scene gains `effects` (Vex, Sap, Slow: who put it on whom, and how many of their turn starts it outlasts). `startTurn` expires them. `resolveAttack` reads them for the roll's mode and calls `src/masteries.ts` after the roll. om_runner's `src/play/masteries.ts` and `rolls.ts`' Vex tracker are the reference.

**Tech Stack:** as slice 1.

**Spec:** `docs/design.md` (roadmap 2), SRD 5.2.1 Weapon Mastery properties.

## Global Constraints

- Slice 1's constraints hold (CC-BY line, no mutation of the input scene, an `{error}` changes nothing, `.ts` imports).
- The scene's data is the app's: a mastery that needs a field the app didn't map (`mod`, `prof`) is skipped with a note in the text, and the attack still resolves.
- No distance or movement in the library: Push and Slow are reported and recorded, never moved.
- Nick waits for the action-economy slice (the library doesn't count attacks or Bonus Actions yet). Prone's effect on attack rolls waits for the conditions slice.

## Rules (SRD 5.2.1, paraphrased)

- **Graze:** a miss deals damage equal to the attack's ability modifier (only if positive), of the weapon's damage type.
- **Vex:** a hit that deals damage gives the attacker Advantage on their next attack roll against that creature before the end of their next turn.
- **Sap:** a hit gives the creature Disadvantage on its next attack roll before the start of the attacker's next turn.
- **Slow:** a hit that deals damage lowers the creature's Speed by 10 ft until the start of the attacker's next turn, never by more than 10 ft from several hits.
- **Topple:** a hit forces a CON save, DC 8 + ability modifier + Proficiency Bonus. On a failure, the creature is Prone.
- **Push:** a hit can push the creature up to 10 ft straight away if it is Large or smaller.
- **Cleave:** a melee hit allows one melee attack roll with the same weapon against a second creature within 5 ft of the first. Its damage adds no ability modifier unless that modifier is negative. Once per turn.

## Review Focus

- An opportunity attack on a foe's turn starts a new attacker turn, expiring that attacker's Sap and wiping its beams: `reaction: true` skips the turn start (masteries.test: `a reaction attack keeps the turn`).
- A blow that drops the target: no Vex, Sap, Slow, Topple or Push, but Cleave is still offered (masteries.test: `a dropping hit: no on-hit mastery, Cleave still offered`).
- Vex's Advantage against Sap's Disadvantage: they cancel, a straight roll, and both are spent (masteries.test: `Vex and Sap cancel`).
- An app that doesn't map `mod` or `prof`: the attack still resolves and the text says which mastery was skipped (masteries.test: `missing mod or prof: skipped, said so`).
- A creature immune to Prone, or already Prone: no save is rolled (masteries.test: `Topple: immune or already Prone`).

---

### Task 1: Types, effects and turns

**Files:**
- Modify: `src/types.ts`, `src/scene.ts`
- Test: `test/scene.test.ts`

**Interfaces:**
- Produces:
  - `type Mastery = "Cleave" | "Graze" | "Nick" | "Push" | "Sap" | "Slow" | "Topple" | "Vex"`
  - `type Ability = "str" | "dex" | "con" | "int" | "wis" | "cha"`
  - `type Size = "Tiny" | "Small" | "Medium" | "Large" | "Huge" | "Gargantuan"`
  - `Attack` adds `mastery?: Mastery` (only when the attacker can use it) and `mod?: number` (the attack roll's ability modifier, already in the first damage part's dice).
  - `Combatant` adds `prof?: number`, `saves?: Partial<Record<Ability, number>>` and `size?: Size`. `immune` documents conditions too ("prone"), as 2024 stat blocks list them on one line.
  - `interface Effect { mastery: "Vex" | "Sap" | "Slow"; by: string; on: string; left: number }`. `left` is how many of `by`'s turn starts it outlasts: Vex 1, Sap and Slow 0.
  - `Scene` adds `effects?: Effect[]`. `Turn` adds `cleave?: { from: string; attack: string } | "used"`.
  - `beginTurn(s: Scene, actor: string): void` mutates: `turn = { actor: id }`, where id is `find(s, actor)?.id ?? actor`. The actor's effects with `left` 0 go, and the others lose 1. `startTurn` is `beginTurn` on a clone.

- [ ] Tests (scene.test): `startTurn` drops `pc`'s Sap (left 0) and keeps its Vex with left 0; a second `startTurn(…, "pc")` drops that Vex; another actor's effects are untouched; `startTurn(s, "Tomas")` stores `actor: "pc"`.
- [ ] Run `npm test`: the new tests FAIL.
- [ ] Implement.
- [ ] Run `npm test && npm run typecheck`: PASS.
- [ ] Commit.

### Task 2: Masteries on the attack

**Files:**
- Create: `src/masteries.ts`, `test/masteries.test.ts`
- Modify: `src/attack.ts`

**Interfaces:**
- Consumes: Task 1's types and `beginTurn`.
- Produces:
  - `AttackInput` adds `cleave?: boolean` and `reaction?: boolean`.
  - `masteries.ts`:
    - `rollMode(s, by, on, asked?: Mode): { mode: Mode; note: string }`. It spends the attacker's Vex on that target and every Sap on the attacker. note: `"Vex: Advantage"`, `"Sap: Disadvantage"` or `"Vex: Advantage; Sap: Disadvantage; they cancel"`.
    - `graze(atk, on): { amount; note; type } | null`.
    - `onHit(s, by, on, atk, dealt, rng): string`. It mutates `s` and returns the text.
  - `resolveAttack` text adds the mode note in the to-hit parentheses, and each mastery's sentence after the HP.

- [ ] Tests (masteries.test, a Brann fighter with one weapon per mastery, +5 to hit, mod 3, prof 2, added to `scene()`):
  - `Graze: a miss deals mod of the weapon's type, through resistance; a natural 1 too; nothing with mod 0`
  - `Vex: a damaging hit gives the next attack roll on that target Advantage, spent by it; another target none; gone after the end of Brann's next turn`
  - `Sap: the target's next attack roll has Disadvantage, spent by it; gone at Brann's next turn`
  - `Vex and Sap cancel`
  - `Slow: recorded until Brann's next turn; one per creature; none when no damage lands`
  - `Topple: CON save vs 8 + mod + prof; Prone on a failure, not on a success`
  - `Topple: immune or already Prone`
  - `Push: up to 10 ft if Large or smaller; a Huge target is too big; an unknown size says so`
  - `Cleave: a hit offers it; cleave: true on a second creature drops a positive mod, once per turn; the first target refused; no hit first refused`
  - `a dropping hit: no on-hit mastery, Cleave still offered`
  - `a reaction attack keeps the turn`
  - `missing mod or prof: skipped, said so`
- [ ] Run `npm test`: the new tests FAIL.
- [ ] Implement.
- [ ] Run `npm test && npm run typecheck`: PASS. Slice 1's tests are unchanged.
- [ ] Commit.

### Task 3: The tool, docs

**Files:**
- Modify: `src/tools.ts`, `test/tools.test.ts`, `README.md`, `docs/design.md`

- [ ] Tests (tools.test): the schema accepts `cleave` and `reaction`; the description names the masteries and `cleave: true`.
- [ ] Add `cleave` and `reaction` to `attackInput`. The ATTACK description says the tool applies the weapon's mastery itself, gives the cleave instruction, and marks a reaction attack.
- [ ] README: a masteries section, the new Scene fields and what the app maps (`mastery` only when the character can use it, `mod`, `prof`, `saves`, `size`). design.md: Nick moves to a new action-economy slice, and Prone's effect on rolls goes to slice 4.
- [ ] Run `npm test && npm run typecheck && npm run build`: PASS.
- [ ] Commit.
