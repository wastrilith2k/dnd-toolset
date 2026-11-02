# Slice 3a: Sneak Attack and the smites — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The per-hit riders move from the model's own `damage_roll`s (v63: "Divine Smite and Sneak Attack stay their own damage_roll") into the library.
- **Sneak Attack:** once per turn, on a qualifying hit, of the weapon's type, doubled on a crit. The tool applies it as part of `attack`.
- **Divine, Searing and Shining Smite:** a follow-up call right after a melee hit. Its dice are doubled when that hit was a crit, and Divine Smite gets +1d8 on a fiend or an undead.
- solo-adventuring uses both.

**Architecture:**
- `resolveAttack` adds the Sneak Attack part and records the turn's last melee hit (`turn.lastHit`). `resolveSmite` reads that record.
- Per-turn use lives in `turn` (`sneak`: the attackers who used it this turn, which also covers one on another creature's turn; `smite`).
- The app gates whether the character has a smite and spends the slot.

**Spec:** `docs/design.md` roadmap 3, and SRD 5.2.1 (Rogue: Sneak Attack; spells: Divine Smite, Searing Smite, Shining Smite). The 0 HP part of roadmap 3 (foes' attacks on a downed PC) moves to solo's phase 2, where foes' attacks come through `attack`.

## Rules (SRD 5.2.1, paraphrased)

- **Sneak Attack:**
  - Once per turn, extra damage to one creature you hit with an attack roll that uses a Finesse or Ranged weapon.
  - You need Advantage on the roll, or an ally within 5 ft of the target (not Incapacitated) and no Disadvantage on the roll. With both Advantage and Disadvantage, the roll has neither.
  - The damage is the weapon's type, and it is doubled on a critical hit.
- **Divine Smite:** cast right after hitting with a melee weapon or an Unarmed Strike. 2d8 Radiant, +1d8 per slot level above 1st, and +1d8 if the target is a Fiend or an Undead.
- **Searing Smite:** 1d6 Fire, +1d6 per slot level above 1st. Then the target burns: 1d6 Fire at the start of each of its turns, and a CON save ends it.
- **Shining Smite:** 2d6 Radiant, +1d6 per slot level above 2nd. Then the target sheds light, attack rolls against it have Advantage, and it can't be Invisible.
- All three are a Bonus Action. A critical hit doubles their dice (they add to that hit's damage).

## Global Constraints

As slice 2. A refused smite changes nothing.

## Review Focus

- A hit that drops the target with the weapon alone: no Sneak Attack is spent, so it's kept for a later hit this turn.
- A smite after a miss, a ranged hit, a spell attack or another attack: refused, because the last attack has to be the melee hit.
- A second smite in a turn: refused (one Bonus Action).
- An opportunity attack on a foe's turn uses that turn's Sneak Attack, and the attacker's own next turn has it back.
- Advantage and Disadvantage cancelling: no Sneak Attack by Advantage, but an adjacent ally still qualifies.

---

### Task 1: The library

**Files:** Modify `src/types.ts`, `src/attack.ts` and `src/masteries.ts` (`rollMode` is unchanged). Create `src/smite.ts`. Modify `src/tools.ts`, `src/index.ts`, `README.md` and `docs/design.md`. Tests: `test/riders.test.ts`, plus a `smite` case in `test/tools.test.ts`.

**Interfaces:**
- `Attack` adds `ranged?: boolean` and `finesse?: boolean`.
- `Combatant` adds `sneak?: string` (Sneak Attack's dice, "3d6") and `type?: string` (creature type, lower case).
- `Turn` adds `sneak?: string[]`, `smite?: true` and `lastHit?: { by: string; on: string; crit: boolean }` (the attacker's last attack, a melee weapon hit).
- `AttackInput` adds `ally?: boolean`: an ally of the attacker is within 5 ft of the target.
- `SMITES: Record<string, { name; n; die; type; base: number; after?: string }>`.
- `resolveSmite(scene, { caster, spell, level, target? }, rng): Outcome<SmiteResult>`, where `SmiteResult` is `{ caster, spell, level, target, dice, damage: { amount, dealt }, hp, dropped, text }`.
- `dndTools(...).smite`.

- [ ] Tests:
  - Sneak Attack on a Finesse hit with Advantage, rolled in the weapon's type: +3d6 piercing.
  - With an ally but no Advantage: yes. Ally plus Disadvantage: no. Advantage and Disadvantage cancelled, with an ally: yes. With neither: no.
  - A non-Finesse melee weapon: no. A spell: no.
  - Doubled on a crit.
  - Once per turn, and back on the next turn.
  - On another creature's turn: that turn's.
  - A blow that drops the target: none, and still available after it.
  - Divine Smite after a melee hit: 2d8 at level 1 and 3d8 at level 2, +1d8 on an undead, doubled after a crit, through resistance.
  - Refusals:
    - after a miss, a ranged hit, a spell or another attack;
    - a second smite this turn;
    - a target other than the hit one;
    - a downed target;
    - a level below the spell's;
    - an unknown smite.
  - Searing Smite's lasting-effect text.
  - The tool binds.

### Task 2: solo-adventuring

**Files:**
- Modify: `src/dndbeyond/attacks.ts` (`finesse`), `src/chronicle/scene.ts` (the PC's `sneak` from its Rogue level, the rows' `type`, the ally from the tracker), `src/mastra/tools/attack.ts` (`ally_adjacent`), `src/mastra/agents/dm.ts`, `src/mastra/combat-gate.ts`, `src/mastra/prompt/mode.ts`, v63 and its test, and the tool-count tests.
- Create: `src/mastra/tools/smite.ts`, `src/test-smite.ts`.
- `smite`:
  - It needs the smite on the sheet's spells and a slot of that level. It spends it with `applyDmChange` `spend_slot`, in the same call as the tracker write.
  - It refuses with nothing changed when the slot can't be spent.
- Ally adjacency: an ally row (`side` ally) above 0 HP and not incapacitated, engaged with the target. Or the DM's `ally_adjacent` when the positions aren't tracked.
