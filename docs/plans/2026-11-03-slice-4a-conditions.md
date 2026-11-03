# Slice 4a: conditions on attack rolls — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `attack` applies the attacker's and the target's conditions itself: Advantage, Disadvantage, an automatic critical hit, or no attack at all. It also applies Exhaustion's penalty. The model passes only circumstances in `mode` (cover, the Help action, unseen), never conditions. This is the foundation for phase 2 (foes' attacks on a downed PC).

**Architecture:** `src/conditions.ts` turns two combatants' conditions and the attack's range into named Advantage and Disadvantage sources, plus `crit` and `refuse`. `rollMode` folds them in with the model's mode and the masteries' effects, and any of each cancels. Conditions match case-insensitively (solo's tracker keeps them in lower case).

**Spec:** `docs/design.md` roadmap 4 and the SRD 5.2.1 Rules Glossary conditions.

## Rules (SRD 5.2.1, paraphrased; "melee" means within 5 ft)

| Condition | On the attacker's rolls | On rolls against it |
| --- | --- | --- |
| Blinded | Disadvantage | Advantage |
| Frightened | Disadvantage (while the source is in sight) | — |
| Invisible | Advantage | Disadvantage |
| Poisoned | Disadvantage | — |
| Prone | Disadvantage | Advantage within 5 ft, else Disadvantage |
| Restrained | Disadvantage | Advantage |
| Paralyzed | can't attack | Advantage; a hit within 5 ft is a Critical Hit |
| Unconscious | can't attack | Advantage; a hit within 5 ft is a Critical Hit |
| Stunned | can't attack | Advantage |
| Petrified | can't attack | Advantage |
| Incapacitated | can't attack | — |

Exhaustion: each level is −2 on d20 Tests.

## Global Constraints

As before. A refused attack (an attacker who can't act) changes nothing.

## Review Focus

- A melee attack on a Prone target gets Advantage, and a ranged one Disadvantage.
- A crit on a Paralyzed or Unconscious target needs a melee attack.
- Conditions in another case ("prone", "PRONE") count the same.
- A Poisoned attacker's Disadvantage and a Prone target's Advantage cancel.
- The model's Advantage for the same Prone doesn't add twice. Advantage doesn't stack, so the roll is just Advantage.

---

### Task 1: Library

**Files:** Create `src/conditions.ts` and `test/conditions.test.ts`. Modify `src/masteries.ts` (`rollMode` takes the extra sources), `src/attack.ts`, `src/types.ts` (`Combatant.exhaustion?: number`), `src/tools.ts` (the `mode` description), `README.md` and `docs/design.md`.

**Interfaces:**
- `conditionSources(by: Combatant, on: Combatant, ranged: boolean): { adv: string[]; dis: string[]; crit: boolean; refuse?: string }`. Each label is the condition with its role ("Prone target: Advantage").
- `rollMode(s, by, on, asked, extra?: { adv: string[]; dis: string[] })`: the note names every server source.
- `resolveAttack`:
  - It refuses with `refuse`.
  - Exhaustion's `-2×level` goes on the d20 expression.
  - `crit ||= sources.crit && hit` (melee only, through `conditionSources`).

- [ ] Tests: each table row. Prone within 5 ft and at range. Cancelling. Case-insensitive matching. A refusal changes nothing. Exhaustion 2 is −4 on the roll. The crit only with a melee attack.

### Task 2: solo-adventuring

- The PC's conditions come from the sheet (`view.conditions`), and its Exhaustion from `view.exhaustion`. The rows' conditions are already in the Scene.
- The tool's `mode` description says conditions are the tool's. The v63 addition gets the same line.
- Tests in `test-attack.ts`:
  - Topple's Prone, then the next melee attack on that row needs two d20s.
  - A Poisoned PC with no other source needs two d20s, taking the lower.
