# Solo phase 2: foes' attacks through `attack` — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A tracked creature's attack on the PC or an ally goes through `attack`.
- The tool rolls everything: the d20, with Sap's Disadvantage, the conditions' sources, and a downed PC's Advantage and melee crit.
- It applies the damage: the PC's through the sheet (`hp_delta`, with `critical` on a crit, so death saves count), an ally's through the tracker's `applyHp`.
- When the PC can react, the hit waits for the player (Shield, Uncanny Dodge).

**Architecture:**
- Library: a target at 0 HP who makes death saves (`dying`) can be attacked.
- Library: `hold: true` rolls the hit's damage but doesn't apply it. It records `scene.pending`, and `resolvePending(scene, react)` lands it (`none`), halves it (`halve`), or adds AC that may turn it into a miss (`ac`).
- Solo: the PC's AC is guessed at D&D Beyond sync (om_runner `guessAc`, plus Unarmored Defense) into `profile.ac`. The tracker's PC row takes it at `encounter start`, and `encounter update ac` corrects it.
- Solo: a creature's attacks come from its SRD stat block's action text. A creature without one (invented by the DM) gets an inline `to_hit` and `damage` from the DM.

**Spec:** `docs/design.md` roadmap 6 (phase 2), and SRD 5.2.1: Unconscious and dying, Shield, Uncanny Dodge.

## Rules (SRD 5.2.1, paraphrased)

- Damage at 0 HP is a failed death save, two on a Critical Hit. Damage left over past 0 HP that reaches the HP maximum kills outright. The sheet does both.
- An Unconscious creature: attack rolls against it have Advantage, and a hit from within 5 ft is a Critical Hit (slice 4a).
- **Shield:** a Reaction when hit by an attack roll. +5 AC until the start of your next turn, including against the triggering attack. It costs a level 1+ slot.
- **Uncanny Dodge:** a Reaction when an attacker you can see hits you with an attack roll. It halves the attack's damage against you, rounded down.
- One Reaction per round (the tracker's `reactionUsed`).
- Unarmored Defense: Barbarian 10 + DEX + CON, Monk 10 + DEX + WIS, with no armor (a Barbarian may hold a shield).

## Global Constraints

- As in phase 1. A pending hit changes nothing until it's resolved.
- An `{error}` changes nothing.
- The pending hit is gone on a new tracker turn: it is resolved, or it lands as `none` when the DM moves on.

## Review Focus

- A foe's attack on the dying PC: Advantage. A melee hit is a crit and costs two death-save failures; a ranged hit costs one.
- Shield turns a hit into a miss only when the total is below AC + 5, and never on a natural 20.
- A second attack in the same round, after Shield: the sheet's Shield effect adds +5 to the AC.
- Multiattack: each attack is its own call, and each can hold.
- A creature whose stat block lists an attack the DM names loosely ("scimitar") still matches it.

---

### Task 1: Library

- `Combatant.dying?: boolean`. A target with `hp <= 0` is refused unless `dying`.
- `AttackInput.hold?: boolean`. On a hit, the damage parts are rolled and stored as `Scene.pending: { by; on; attack; total; crit; parts: { amount; type; label }[]; text }`, with nothing applied. The result has `pending: true` and no `damage.dealt`. A miss holds nothing.
- `resolvePending(scene, react: { kind: "none" | "halve" | "ac"; ac?: number }): Outcome<AttackResult>`:
  - `ac`: a miss when the total is below `on.ac + ac` and it isn't a crit.
  - `halve`: the parts halved together (`hurt`'s `halve`).
  - It lands the hit through `land`, and clears `pending`.
- `beginTurn` drops a `pending` (the new turn means the DM moved on). The app lands it first.
- Tests: dying targets, hold and each kind of reaction, and a refused resolve with no pending.

### Task 2: solo-adventuring

- `src/dndbeyond/ac.ts`: `guessAc(data)`, om_runner's plus Unarmored Defense, saved as `profile.ac`. Its test uses small payloads.
- `encounter start` puts `profile.ac` on the PC row. `Patch.ac` lets the DM correct it (`encounter update ac`).
- `src/chronicle/statblock.ts`: `monsterAttacks(m: Monster): Attack[]` from the action text.
  - It reads "Melee/Ranged Attack Roll: +N, reach X ft / range A/B ft. Hit: N (XdY + Z) Type damage, plus N (XdY) Type damage", dropping a "plus" part that says "if".
  - The rest of the hit text becomes the result's `rider` note, which the DM applies.
- The `attack` tool:
  - `attacker` names a creature, and the PC is the default.
  - A creature's d20 is rolled by the tool; `d20` and `total` are refused for it.
  - `to_hit` and `damage` are for a creature with no stat block attack of that name.
  - A target that is the PC: AC from the row, plus the sheet's Shield effect. Damage goes to the sheet (`hp_delta: -dealt`, `critical`), and its warnings become notes.
  - `hold` when the PC can react: their reaction is unused, and they have Shield on the sheet with a slot left, or Uncanny Dodge.
  - `react: "shield" | "uncanny dodge" | "none"`. Shield spends the lowest slot, adds a sheet effect ("Shield", until the start of their next turn) and marks the reaction used. Uncanny Dodge halves the damage and marks the reaction used.
- `encounter next` lands any pending hit as `none` and says so.
- Prompt v63's addition: creature attacks go to `attack` with `attacker`; a held hit is the player's reaction to ask about.
- Tests:
  - A Bandit's Scimitar on the PC: the sheet's HP falls.
  - On a dying PC: two failures from a melee crit.
  - Hold, then Shield: a miss, the slot spent, and the next attack is against AC + 5.
  - Hold, then Uncanny Dodge: half the damage.
  - Hold, then `next`: it lands.
  - A Sapped Bandit: Disadvantage.
  - An invented creature with inline numbers.
  - A creature's `d20` is refused.
