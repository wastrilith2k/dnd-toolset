# Slice 4b: saving throws — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A `save` tool resolves a saving throw for one creature or many: the d20s, the damage (rolled once for all of them), half or none on a success, conditions on a failure. The model names the ability, the DC, the damage and what a failure does. It never rolls a save or halves damage itself. Cover is the tool's on attacks and DEX saves too.

**Architecture:** `src/saves.ts` holds `saveThrow` (one creature's save: its sources, its roll) and `resolveSave` (the whole effect). Topple's CON save goes through `saveThrow`, so conditions and Legendary Resistance count there too. The Advantage/Disadvantage fold moves from `rollMode` into `fold` (conditions.ts), shared by attacks and saves. The player's d20 faces check moves into `playerFaces` (dice.ts), shared too.

**Spec:** `docs/design.md` roadmap 4, and SRD 5.2.1: Saving Throws, Cover, the conditions, Evasion, Danger Sense, Magic Resistance, Legendary Resistance.

## Rules (SRD 5.2.1, paraphrased)

- A save: d20 + the creature's save bonus for that ability, against the DC. No natural 1 or 20 rule (that's attack rolls).
- Damage to several creatures at once is rolled once for all of them.
- Paralyzed, Petrified, Stunned, Unconscious: STR and DEX saves fail automatically. Restrained: Disadvantage on DEX saves. Exhaustion: −2 per level.
- Cover: half +2, three-quarters +5, to AC and DEX saves.
- Evasion (Rogue 7, Monk 7): on a DEX save for half damage, no damage on a success and half on a failure. Not while Incapacitated.
- Danger Sense (Barbarian 2): Advantage on DEX saves, unless Incapacitated.
- Magic Resistance (a stat block trait): Advantage on saves against spells.
- Legendary Resistance (X/Day): when the creature fails a save, it can choose to succeed instead.

## Global Constraints

- As before: `(input, scene, rng)`, `Outcome`, an `{error}` changes nothing.
- A target at 0 HP that isn't dying is skipped with a note, not refused (an area takes in whatever is there).
- A combatant without that ability's save rolls at +0, and the text says so.

## Review Focus

- One damage roll for all targets; each target's defenses apply to its own share.
- Evasion's success is 0 and its failure half; it needs half damage on a success.
- An auto-fail rolls no die. Legendary Resistance still turns it into a success, as it does any failure.
- Topple's CON save sees Exhaustion and spends Legendary Resistance. (Paralyzed doesn't fail a CON save.)
- The player's faces: one target only, and the count matches the mode.

---

### Task 1: Library

**Files:** Create `src/saves.ts`, `test/saves.test.ts`. Modify `src/types.ts` (`Combatant.traits`, `Combatant.legendary`), `src/conditions.ts` (`fold`), `src/masteries.ts` (`rollMode` uses `fold`; Topple uses `saveThrow`), `src/dice.ts` (`playerFaces`), `src/attack.ts` (cover, `playerFaces`), `src/tools.ts` (the `save` tool, attack's `cover`), `src/index.ts`, `README.md`, `docs/design.md`.

**Interfaces:**
- `Combatant.traits?: string[]`: features and stat block traits, by name ("Evasion", "Magic Resistance", "Danger Sense").
- `Combatant.legendary?: number`: Legendary Resistance uses left.
- `saveThrow(on, ability, dc, rng, { spell?, mode?, cover?, d20? }): { saved; d20: number[]; total?; auto?; legendary?; text } | { error }`.
- `resolveSave(scene, { targets, ability, dc, source?, by?, spell?, damage?, half?, conditions?, mode?, cover?, d20? }, rng): Outcome<SaveResult>`.
- `AttackInput.cover?: "half" | "three-quarters"`.

- [ ] Tests: a single save; Fireball on three (one roll, each its share, resistance on one); none on a success; conditions on a failure (immune skipped); each auto-fail; Restrained; Exhaustion; Magic Resistance only on a spell; Danger Sense; Evasion success and failure; Legendary Resistance spent; cover on a DEX save and on an attack; the player's faces (count, one target); a 0 HP target skipped; Topple with Legendary Resistance.
