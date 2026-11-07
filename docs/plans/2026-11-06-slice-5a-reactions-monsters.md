# Slice 5a: reactions, legendary actions, recharge, timed save effects — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The economy LLM DMs lose track of, kept by the tools:
- **Reactions:** one per round. An off-turn attack (an opportunity attack) and a reaction to a held hit (Shield, Uncanny Dodge) spend it (`Combatant.reacted`); a second is refused. It comes back at the start of the creature's turn.
- **Legendary actions:** an attack with `legendaryAction` is off-turn and spends `cost` (default 1) of `Combatant.legendaryActions` instead of the reaction; they come back at the start of its turn.
- **Recharge:** `Combatant.recharge` names abilities (Fire Breath, Recharge 5–6: `min` 5). Using one (an attack by that name, or `save` with `by` and that `source`) spends it, and refuses it while spent; at the start of the creature's turn a d6 at or above `min` brings it back.
- **Pack Tactics:** Advantage on an attack roll with an ally within 5 ft (`ally`).
- **Timed save effects:** `save`'s lasting failures can also last until the start or end of `by`'s next turn (`until`: Stunning Strike), for a number of rounds (`rounds`: 1 minute is 10), and end when the creature takes damage (`hurtEnds`: Turn Undead).

**Architecture:** reactions and legendary actions reset in `beginTurn`; recharge rolls in `startOfTurn` (turns.ts); `Lasting.hurtEnds` ends in `land`. `rounds` is `left: rounds - 1` on `by`'s turn starts.

**Spec:** SRD 5.2.1: Reactions, Opportunity Attacks, Legendary Actions, Recharge, Pack Tactics, Stunning Strike, Turn Undead.

---

### Task 1: Library

- [ ] Tests: an opportunity attack spends the reaction and a second is refused, back at its turn; Shield and Uncanny Dodge spend it; a legendary action attack counts and resets; Fire Breath spent, refused, recharged on a 5 and not on a 4; Pack Tactics; Stunning Strike until the start of the Monk's next turn; Turn Undead for 10 rounds ending on damage.
