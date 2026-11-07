# Slice 8 (first part): the Attack action's attacks — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** An app that sets `Combatant.attacksPerAction` (Extra Attack, a Multiattack's weapon attacks) has the tool count them.
- Each weapon attack on the creature's own turn (not Cleave's, not the off-hand one, not a spell, not off its turn) is one of its Attack action's; one past `attacksPerAction` is refused.
- `extraAction: true` on an attack opens another Attack action (Action Surge; Haste's action, ponytail: as a full one).
- The off-hand attack (`offhand`) needs an Attack-action attack first this turn, and is one a turn (a Bonus Action).
- Without `attacksPerAction`, nothing is counted (as before).

**Spec:** SRD 5.2.1: Attack action, Extra Attack, Action Surge, Light, Multiattack.

- [ ] Tests: two attacks then a third refused; extraAction opens two more; offhand before an attack and twice refused; a spell attack and a reaction attack not counted; no attacksPerAction, no count.
