# Slice 3b: dying, death saves and healing — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 0 HP, death saves and healing are the tools'.
- A creature that makes death saves (`deathSaves` set: a PC, an important NPC) drops to 0 HP Unconscious and dying, or dies outright when the damage left over reaches its HP maximum. Damage while dying is a failure (two on a critical hit); three failures kill it.
- A `death_save` tool rolls one (or takes the player's d20): 10 or higher a success, a natural 1 two failures, a natural 20 1 HP back; three successes make it Stable.
- A `heal` tool heals or gives temporary HP: the SRD healing spells (Cure Wounds, Healing Word, Mass Cure Wounds, Mass Healing Word, Prayer of Healing, Heal, False Life), the healing potions, or dice or a number (Lay on Hands, Second Wind). The dice are rolled once for all targets. Healing never passes the HP maximum, and any healing wakes a dying creature.
- A creature without `deathSaves` (a monster) is out at 0 HP, as before. An app that counts death saves itself leaves `deathSaves` unset (solo's `dying`).

**Architecture:** `src/death.ts` (`afterDamage`, called by `land`; `resolveDeathSave`) and `src/heal.ts` (`HEALS`, `resolveHeal`). `Combatant.deathSaves`, `stable`, `dead`. `land` takes `crit`. `nextTurn` says when a dying creature's death save is due. Unconscious includes Prone (conditions.ts).

**Spec:** SRD 5.2.1: Dropping to 0 Hit Points, Death Saving Throws, Instant Death, Stabilizing, Healing, Temporary Hit Points; the spells and potions named.

## Rules (SRD 5.2.1, paraphrased)

- At 0 HP a character falls Unconscious and makes a death save at the start of each of its turns. Damage left over at 0 HP that equals or exceeds its HP maximum kills it.
- Death save: d20 (a saving throw: Bless counts, Exhaustion's penalty too), 10+ a success; 1 two failures; 20 regains 1 HP. Three successes: Stable; three failures: dead. The tally resets on regaining HP or becoming Stable.
- Damage at 0 HP: one failure (two from a Critical Hit); damage that equals or exceeds the HP maximum kills.
- Temporary HP don't stack: keep the higher amount.
- Cure Wounds 2d8 + mod (+2d8 per level above 1); Healing Word 2d4 + mod (+2d4); Mass Healing Word 2d4 + mod, 6 creatures (+1d4 above 3); Mass Cure Wounds 5d8 + mod, 6 creatures (+1d8 above 5); Prayer of Healing 2d8 + mod, 5 creatures (+1d8 above 2); Heal 70 (+10 above 6), and it ends Blinded, Deafened and Poisoned; False Life 2d4 + 4 temporary HP (+5 above 1). Potions: 2d4+2, 4d4+4, 8d4+8, 10d4+20.

## Review Focus

- Massive damage counts the damage left over after HP (and temp HP), not the whole hit.
- A Stable creature that takes damage is dying again.
- A dead creature can't be healed or attacked.

---

### Task 1: Library

**Files:** Create `src/death.ts`, `src/heal.ts`, `test/death.test.ts`. Modify `src/types.ts`, `src/scene.ts` (`applyDamage`'s overflow, `land`'s crit), `src/attack.ts` (crit to land; a dead target), `src/pending.ts`, `src/conditions.ts` (Unconscious includes Prone), `src/turns.ts` (a death save due), `src/tools.ts` (`death_save`, `heal`), `src/index.ts`, `README.md`, `docs/design.md`.

- [ ] Tests: dropping (Unconscious, dying) and massive damage; failures from damage and a crit; each death save outcome and the player's d20; Stable then damaged; each heal kind (spell with level and mod, potion, dice, number, temp HP not stacking), the cap, waking, a dead target refused; the tools through a Session.
