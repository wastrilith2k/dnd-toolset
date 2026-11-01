# Slice 6a: solo-adventuring's attacks through `attack` — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** In solo-adventuring, the player's attack on a tracked creature goes through dnd-toolset's `resolveAttack`.
- The player still rolls their own d20 (PLAYER ROLL PROTOCOL) and the DM passes it in.
- The tool decides the hit, rolls the damage, and adds Hex or Hunter's Mark, the weapon's mastery and Eldritch Blast's beams.
- It applies the damage through the tracker's own `applyHp`, so its cues (down, bloodied, morale, concentration) still fire.
- Neither of the om_runner failures can happen: damage on a missed beam, or an ignored mastery.

**Architecture:**
- At D&D Beyond sync, solo extracts the character's attacks into a new `state.json` section, `attacks`:
  - each weapon in the inventory, with its mastery when the character has picked it;
  - the attack cantrips the character knows, with Eldritch Blast's beams and Agonizing Blast.
- A bridge (`src/combat/scene.ts`) maps the encounter tracker, the SRD stat blocks and that section to a library `Scene`, then writes the outcome back.
- The library's per-fight state (effects, turn) rides on the tracker document as `rules`. Hex and Hunter's Mark stay tracker effects, read as marks.
- The tracker's `acting` combatant is the library's tracked turn.

**Tech Stack:** solo's (Mastra 1.64, zod 4, esbuild-bundled test scripts). dnd-toolset is a `file:` dependency for now; a git dependency comes with a GitHub remote (the user's call).

**Spec:** `docs/design.md` roadmap 6, and the gaps found in solo (2026-11-01):
- The player rolls their own attack d20, and today the model "does the math" (v62 PLAYER ROLL PROTOCOL).
- Solo stores no attacks. The weapon-mastery picks (D&D Beyond `weapon-mastery` modifiers) and invocations (`options.class`) are dropped at sync.
- The PC's AC isn't stored, so foes' attacks stay on `attack_roll`/`damage_roll` for now (phase 2).

## Global Constraints

- The library stays app-free. Solo's mapping lives in solo.
- Solo's rules hold:
  - `docs/architecture.md` changes with any new tool, `state.json` section or prompt version (the drift test).
  - A prompt version is the previous one plus bounded edits, sha-pinned by its `test-prompt-vNN.ts`.
  - Each test is an esbuild-bundled script wired into `npm test`.
- SRD 5.2.1 CC-BY line in every file that paraphrases a rule.
- The tracker is the truth of the fight: HP and conditions change only through its functions (`applyHp`), in one `changeEncounter`.
- A refused call changes nothing (no HP, no effect, no spent Vex).

## Review Focus

- The player gives a total ("17 total"), not the die. The tool takes `total` and works the face out from the attack's bonus. A total that leaves no face in 1..20 is refused.
- A character synced before this change has no `attacks`: the tool refuses with a re-sync hint, and `attack_roll` still works.
- A target that isn't tracked, or has no AC or HP: refused, nothing written.
- Two calls in one reply (two beams): the second sees the first's HP and beam count. One `changeEncounter` per call, each reading the latest.
- An SRD monster with "Immunities ... Prone" or a damage resistance: the stat block's lists reach the `Scene`.

---

### Task 1: The player's d20 (library) — done, b2eed06

### Task 2: Attacks at sync (solo)

**Files:** Create `src/dndbeyond/attacks.ts` and `src/test-ddb-attacks.ts`. Modify `src/dndbeyond/index.ts` (parse and store), `src/characters/index.ts` (`EXTRAS` gains `attacks`), `package.json` (the dependency and `test:ddb-attacks`), and `docs/architecture.md` (`drift:state-sections`).

**Interfaces:**
- `type StoredAttack = Attack & { ranged?: true; range?: { normal: number; long: number }; reach?: 10; light?: true }`, where `Attack` is dnd-toolset's.
- `extractAttacks(data): ImportResult<StoredAttack[]> | undefined`.
  - Weapons: om_runner `src/ddb/attacks.ts`, ported. Every inventory weapon, equipped or not. `damage[0].dice` holds the ability modifier and magic bonus. `mod` is the ability modifier. `mastery` is set only when the character has picked it.
  - Attack cantrips: a table (Eldritch Blast, Fire Bolt, Chill Touch, Ray of Frost, Shocking Grasp, Produce Flame, Thorn Whip, Starry Wisp).
    - Dice count 1, 2, 3 or 4 at character levels 1, 5, 11 and 17. Eldritch Blast scales its beams instead.
    - To hit: proficiency + the casting class's ability.
    - Agonizing Blast adds that ability to Eldritch Blast's damage.

- [ ] Tests (fixture `ddb-warlock-redacted.json` plus small payloads):
  - A Longsword with `sap-longsword` gets mastery Sap; without the pick, none.
  - A Rapier uses DEX when it's higher.
  - A +1 weapon adds 1 to hit and damage, but not to `mod`.
  - Eldritch Blast at level 16 has 3 beams of 1d10 force at prof + CHA. With Agonizing Blast it's 1d10+CHA.
  - Fire Bolt at level 5 is 2d10 fire.
  - A sync stores `attacks` and replaces it whole.
- [ ] Implement; `npm run test:ddb-attacks` passes; commit.

### Task 3: The bridge and the tool (solo)

**Files:** Create `src/combat/scene.ts`, `src/mastra/tools/attack.ts` and `src/test-attack.ts`. Modify `src/chronicle/encounter.ts` (`Encounter.rules?: { effects?: Effect[]; turn?: Turn }`) and `package.json`.

**Interfaces:**
- `sceneOf(e: Encounter, pc: { row: Combatant; name: string; hp: PcHp; attacks: StoredAttack[]; prof: number }): Scene`.
  - Rows with HP and AC become combatants.
  - A stat block (`statBlockFor`) gives `resist`, `vuln`, `immune` (with condition immunities), every save (ability mod or listed), `size` and `prof`.
  - Row effects named Hex or Hunter's Mark with `byPc` become the PC's marks.
  - `e.rules` gives the effects and the turn. `e.acting` other than the stored actor means `beginTurn` and `tracked`.
- `writeBack(e, before: Scene, after: Scene, crit: boolean): string[]` returns the tracker's notes.
  - HP goes through `applyHp` (2 death-save failures on a crit). New conditions are lower case, as the tracker keeps them. `e.rules` is updated.
- `attackTool` (`id: "attack"`):
  - Input: `{ weapon, target, d20?: number[], total?: number[], mode?, cleave? }`.
  - The PC is always the attacker. A ranged attack's `rangeCheck` Disadvantage is folded into the mode.

- [ ] Tests (offline, a scratch store as `test-encounter.ts` does):
  - Two Eldritch Blast beams, one missing: only the hit lands on the row.
  - A row's Hex effect adds 1d6 necrotic.
  - A Topple failure leaves the row `prone`.
  - Vex persists to the next call, and is gone after the PC's next turn (`next` twice).
  - A drop brings the tracker's "is down" note.
  - The `d20` count is refused, with nothing written.
  - `total` 17 with +5 is face 12.
  - An unknown weapon lists the attacks. No `attacks` gives the re-sync hint.
  - An untracked target is refused.
- [ ] Implement; `npm run test:attack` passes; commit.

### Task 4: The DM uses it (solo)

**Files:**
- Modify: `src/mastra/agents/dm.ts` (tools), `src/mastra/prompt/mode.ts` (`COMBAT_TOOLS`), `src/prompts/dm/index.ts` (`ACTIVE_VERSION` v63), `docs/architecture.md` (`drift:dm-tools`, `drift:prompt-versions`), `docs/23-prompt-anatomy.md` (regenerated), `package.json`.
- Create: `src/prompts/dm/v63.md` (v62 plus bounded edits), `src/test-prompt-v63.ts`.

**The v63 edits:**
- PLAYER ROLL PROTOCOL: the player's attack roll on a tracked creature goes to `attack` with their number, never to the model's own math.
- Spell attack cantrips: Eldritch Blast is one call per beam.
- Per-hit extra damage: Hex and Hunter's Mark come with `attack`. Smites and Sneak Attack stay on `damage_roll` until slice 3.
- A weapon's mastery is the tool's.

- [ ] Tests: v62 is sha-pinned, and each edit is present. The active version is v63. The drift test and the prompt-docs test pass.
- [ ] `npm test` passes (the whole suite), plus typecheck and build. Commit.
