# Slice 4d: the turn's clock — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** What happens between turns is the tools'. `nextTurn(scene, actor, rng)` (and a `turn` tool) ends the current creature's turn and starts the next one's:
- the ending turn's repeat saves (Hold Person's WIS save at the end of each of the target's turns; a success ends the effect on it);
- the new turn's expiries (Dodge, Shield, Vex, Sap; `beginTurn`), and its start-of-turn effects: Heroism's temp HP, Searing Smite's burn then its CON save.

**Architecture:** `src/turns.ts`. `Lasting.temp` (temp HP at each of the bearer's turn starts), `Lasting.tick` (damage at its turn start, through `land`), `Lasting.repeat.start` (the repeat save at the start, after the tick, not at the end). `startTurn` stays as it was for apps that roll nothing; `nextTurn` is the full one. The effect tool takes the caster's spellcasting `mod` (Heroism); the smite tool takes `dc` (Searing Smite's burn).

**Spec:** SRD 5.2.1: Heroism, Searing Smite, Hold Person, Hideous Laughter; Temporary Hit Points (they don't stack: keep the higher).

## Global Constraints

- As before. `nextTurn` refuses an unknown actor and changes nothing then.
- Temp HP from Heroism replace the current ones only when higher.

## Review Focus

- End-of-turn saves belong to the creature whose turn ends, not the one starting.
- Searing Smite: the damage first, then the save; a success ends it; its damage can break the bearer's own concentration.

---

### Task 1: Library

**Files:** Create `src/turns.ts`, `test/turns.test.ts`. Modify `src/types.ts`, `src/lasting.ts` (Heroism's temp), `src/smite.ts` (Searing Smite with dc), `src/tools.ts` (`turn`; smite's `dc`; effect's `mod`), `src/index.ts`, `README.md`, `docs/design.md`.

- [ ] Tests: Hold Person freed by an end-of-turn save, kept on a failure, and its concentration ending with the last target; Heroism's temp HP (and a higher current amount kept); Searing Smite's burn then save; Dodge gone at the next turn; the turn tool through a Session.
