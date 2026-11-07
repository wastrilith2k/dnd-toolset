# Slice 5b: Grappled and Charmed by someone, Undead Fortitude, surprise — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:**
- `condition` with `by` and no `until` is held by `by` until ended: Grappled by the Orc, Charmed by the Vampire.
- Grappled: Disadvantage on attack rolls against any target but the grappler. The grapple ends when the grappler can't act or drops to 0 HP.
- Charmed: the charmed creature can't attack its charmer.
- Undead Fortitude (a trait): damage that drops it to 0 HP calls a CON save, DC 5 + the damage, unless it's Radiant or a Critical Hit; a success leaves it at 1 HP.
- Exhaustion 6 from a save's failure kills (as `condition`'s does).
- `initiative`'s `surprised`: Disadvantage on their Initiative.

**Spec:** SRD 5.2.1: Grappled, Charmed, Zombie (Undead Fortitude), Surprise.

- [ ] Tests: each rule, and the grapple's end when the grappler is Stunned or dropped.
