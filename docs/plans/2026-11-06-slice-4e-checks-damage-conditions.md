# Slice 4e: checks, direct damage, conditions, initiative — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The rolls and changes a DM makes outside attacks and saves are the tools' too.
- `damage`: damage with no attack roll and no save (Magic Missile's darts, a fall, a trap, a rider's damage). Rolled once and dealt to each target named (a creature named twice takes it twice: two darts), each through `land` (defenses, concentration, death saves).
- `condition`: conditions put on a creature directly (a hit's Grappled, Stunning Strike's Stunned), until ended (`end`), or until the start or end of a creature's next turn (`by`, `until`). Immunities, Exhaustion levels and an Incapacitating condition's end of concentration as in `save`.
- `check`: an ability check, with a skill. Its bonus is the skill's (`Combatant.skills`: the proficient ones, Expertise included) or the ability's (`Combatant.checks`); Poisoned and Frightened give Disadvantage; Exhaustion; Rage and Enlarge give Advantage on STR checks; Guidance's d4; Reliable Talent (a proficient skill's d20 counts as at least 10). Against a `dc`, a success can end a condition (`ends`: escaping a grapple).
- `initiative`: everyone's initiative (a DEX check: `Combatant.initiative` or `checks.dex`; Invisible Advantage, Incapacitated Disadvantage), in order.

**Architecture:** `src/checks.ts` (`resolveCheck`, `resolveInitiative`), `src/direct.ts` (`resolveDamage`, `resolveCondition`). `Mods.check` (dice, a skill), `Mods.advChecks`. Guidance joins EFFECTS. Rage and Enlarge get `advChecks: ["str"]`.

**Spec:** SRD 5.2.1: Ability Checks, Initiative, the conditions, Guidance, Rage, Enlarge, Reliable Talent, Magic Missile, the Grappled condition (escape).

## Global Constraints

- As before. A `dc` makes the check pass or fail; without one the total is the answer.
- A player's own d20 as in `attack`.

---

### Task 1: Library

- [ ] Tests: damage once to several and twice to one, with defenses and a concentration save each; a condition until the start of `by`'s next turn, its immunity, Exhaustion, the end of concentration; a check's bonus (skill, ability, none), Poisoned, Exhaustion, Guidance, Rage, Reliable Talent, a DC, `ends`; initiative order and its sources; the tools through a Session.
