# Slice 4c: lasting effects and concentration — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Spells and features that last change the rolls the tools make, and concentration is the tools' too.
- An `effect` tool puts a curated spell or feature on creatures: Bless, Bane, Shield of Faith, Faerie Fire, Haste, Heroism, Blur, Barkskin, Hold Person, Hold Monster, Hideous Laughter, Invisibility, Greater Invisibility, Enlarge, Divine Favor, Dodge, Rage, Reckless Attack. A save spell rolls each target's save (`saveThrow`).
- `attack` and `save` read the effects: dice on attack rolls and saves, AC, Advantage or Disadvantage on attacks against the bearer, Advantage on some saves, extra weapon damage, resistances, condition immunities.
- Concentration: one spell at a time. Damage calls for the CON save (DC 10 or half the damage, at most 30) and a failure ends the spell; so do 0 HP, an Incapacitating condition, and a new concentration spell. A smite's damage is the hit's: one save for both.
- An `end` tool ends a concentration, an effect, or a condition (standing up from Prone).
- The `save` tool can make any other spell's failure a lasting one: `by`, `concentration`, `repeat`.

**Architecture:** `Scene.lasting: Lasting[]`, each effect on one bearer, with its mods copied from the table (`src/lasting.ts` EFFECTS), so an app can store its own. `Combatant.concentrating` names the spell. `land` (scene.ts) rolls the concentration save. `beginTurn` expires effects with `left`, as the masteries' effects. Repeat saves at the end of a turn and start-of-turn effects are slice 4d.

**Spec:** `docs/design.md` roadmap 4, SRD 5.2.1: the spells named, Concentration, Dodge, Rage, Reckless Attack.

## Rules (SRD 5.2.1, paraphrased)

| Effect | What it does | Concentration, targets |
| --- | --- | --- |
| Bless | +1d4 on attack rolls and saves | yes; 3, +1 per slot level above 1 |
| Bane | CHA save; on a failure −1d4 on attack rolls and saves | yes; 3, +1 per level above 1 |
| Shield of Faith | +2 AC | yes; 1 |
| Faerie Fire | DEX save; on a failure attack rolls against it have Advantage | yes; the area |
| Haste | +2 AC, Advantage on DEX saves | yes; 1 |
| Heroism | immune to Frightened (temp HP each turn: 4d) | yes; 1, +1 per level above 1 |
| Blur | Disadvantage on attack rolls against the caster | yes; self |
| Barkskin | AC at least 17 | no (1 hour); 1 |
| Hold Person, Hold Monster | WIS save; Paralyzed; a WIS save at the end of each of its turns ends it | yes; 1, +1 per level above 2 (5) |
| Hideous Laughter | WIS save; Prone and Incapacitated; the save again at the end of its turns, and with Advantage when it takes damage | yes; 1, +1 per level above 1 |
| Invisibility | Invisible; ends after the bearer's attack roll | yes; 1, +1 per level above 2 |
| Greater Invisibility | Invisible | yes; 1 |
| Enlarge | +1d4 weapon damage, Advantage on STR saves | yes; 1 |
| Divine Favor | +1d4 Radiant on weapon hits | no (1 minute); self |
| Dodge | attack rolls against it have Disadvantage, Advantage on DEX saves; not while Incapacitated or at Speed 0; until the start of its next turn | no; self |
| Rage | Resistance to bludgeoning, piercing, slashing; +2 (level 9: +3, 16: +4) on Strength attacks' damage; Advantage on STR saves; no spells, no concentration | no; self |
| Reckless Attack | Advantage on its Strength attack rolls; attack rolls against it have Advantage; until the start of its next turn | no; self |

- Concentration ends on a failed CON save after damage (DC max(10, half the damage), at most 30), at 0 HP, with an Incapacitated condition (or one that includes it), and when its caster starts another concentration spell (Hex and Hunter's Mark are ones).
- The same spell twice on one creature doesn't stack: each effect counts once.
- Shield (the reaction): +5 AC until the start of the caster's next turn, against the triggering attack too.

## Global Constraints

- As before. An `{error}` changes nothing.
- Effects' conditions are the ones the effect added: it removes only those when it ends, and not while another effect on the bearer gives the same one.
- Every value in the scene is JSON (apps persist it).

## Review Focus

- One concentration save for a hit and its smite, against the DC of their total.
- An effect that ends removes its conditions, and only its own.
- Bless's d4 is rolled after the d20s; the player's own d20 faces don't swallow it.
- AC: the effects' bonus, then Barkskin's floor, then cover.

---

### Task 1: Library

**Files:** Create `src/lasting.ts`, `test/lasting.test.ts`. Modify `src/types.ts` (Mods, Lasting, Scene.lasting, Combatant.concentrating, Turn.lastHit.conc), `src/scene.ts` (land's concentration save; beginTurn's expiry), `src/attack.ts`, `src/saves.ts`, `src/smite.ts` (Shining Smite's effect), `src/pending.ts` (Shield's effect), `src/marks.ts` (concentration), `src/dice.ts` (the player's faces then the Rng), `src/tools.ts` (`effect`, `end`, save's `by`/`concentration`/`repeat`), `README.md`, `docs/design.md`.

- [ ] Tests: each effect's mods on attack, save and AC; save spells only on failures; target counts; concentration (a new cast ends the old, damage saves, 0 HP, Incapacitated, smite with its hit); end (concentration, an effect, a condition, a condition an effect holds); Dodge expires at its turn; Invisibility ends on attacking; Rage refuses spells; Shield's +5 lasts; a generic save spell with concentration.
