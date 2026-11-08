# Slice 14: Regeneration and Protection from Evil and Good

**Why:** these two come up constantly.
- **Regeneration:** the Troll is the classic "burn it or it gets up" monster. The Oni and the Shield Guardian regenerate too.
- **Protection from Evil and Good:** a Paladin's or Cleric's staple against fiends and undead.

Sources: SRD 5.2.1 stat blocks (solo-adventuring's `src/reference/srd-2024-rules.json`) and the spell text.

## What changes

- `Combatant.regenerate`: `{ hp, stop?, zero? }`, and `regenOff`.
  - At the start of the creature's turn (`turns.ts` `startOfTurn`), it regains `hp`.
  - Damage of a `stop` type (acid, fire) switches Regeneration off on its next turn (`land`).
  - Without `zero`, it needs at least 1 HP (Oni, Shield Guardian).
  - With `zero` (Troll), it works at 0 HP, and the creature dies only when it starts its turn at 0 and doesn't regenerate.
  - `inPlay` counts a `zero` regenerator at 0 HP as still in the fight: it can be attacked and burnt, and its turn comes up. The text says so when it drops.
- `Mods.foes`: an `against` that applies only to attackers of these creature types (`againstOf(s, c, attacker)`).
- **Protection from Evil and Good** in `effect`: concentration. Attack rolls against the target by aberrations, celestials, elementals, fey, fiends and undead have Disadvantage.

## Ponytails

- Protection from Evil and Good's bar on Charmed, Frightened and possession, and its Advantage on a new save against them, aren't kept.
- Regeneration's text for the Vampire and others with conditions beyond acid and fire is the app's, through `stop`.

## Tests (`test/regenerate.test.ts`)

- A Troll down and back up.
- Fire at 0 HP kills it, and fire while it's up skips one turn's regeneration.
- An Oni at 0 HP doesn't regenerate.
- Protection from Evil and Good against a fiend's attack and a humanoid's.

## Review (2026-11-07)

Fixed:
- Regeneration now runs in `beginTurn`, so `startTurn` and the untracked turn starts run it too.
- An effect that bars regaining HP (Chill Touch) stops Regeneration.
- Regenerating from 0 HP revives the creature, which wakes Prone.
- A `zero` regenerator at 0 HP is Unconscious, so it can't act and attacks on it get Advantage.
- The text when it drops says it will die if acid or fire did the dropping.
- `heal` reaches it at 0 HP (`inPlay`).
