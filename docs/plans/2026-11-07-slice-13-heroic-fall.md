# Slice 13: Heroic Inspiration and falling

**Why:** Heroic Inspiration is the 2024 core reward. A Human gets it every Long Rest, and the DM hands it out. Players spend it on a failed d20
roll. Falls are the commonest damage outside a fight.

Both rules come from the SRD 5.2.1 Rules Glossary:
- **Heroic Inspiration:** spend it to reroll a die right after rolling it, and the new roll stands.
- **Falling:** 1d6 Bludgeoning per 10 ft, at most 20d6. The creature lands Prone unless it took no damage.

## What changes

- `Combatant.heroic`. `inspire` with `heroic: true` gives it, no Bard needed, and refuses a second one.
- `heroic` on `attack`, `check` and `death_save` (true), and on `save` (a list of targets). A failed roll is rerolled:
  - Which d20 is rerolled: the lower one, or the only one on a straight roll. Rerolling the lower die is the better pick with both Advantage and Disadvantage.
  - The new roll is kept by its mode, with Reliable Talent's floor.
  - Heroic Inspiration goes before Bardic Inspiration's die.
  - On an attack, a rerolled 20 is a critical hit. On a death save, a rerolled 20 brings the creature back with 1 HP.
- `damage`'s `fall` (feet) gives the dice and lands each creature that took damage Prone. It can't be combined with `damage`.

## Ponytails

- The tool rolls the new die, even for a player who rolls their own.
- Rerolling a damage die isn't offered.

## Tests (`test/heroic.test.ts`)

- An attack's miss turned into a hit, and the lower die rerolled with Advantage. A hit keeps Heroic Inspiration.
- A save, a check with Reliable Talent's floor, and a death save rerolled to a 20.
- `inspire`'s `heroic`.
- A fall's dice, its 20d6 cap, Prone, and its refusals.

## Review (2026-11-07)

Heroic Inspiration is no longer spent when no reroll could turn the roll (with Disadvantage the other die caps it). Heroic and Bardic Inspiration and Indomitable aren't spent on a save whose stated damage and conditions are the same either way (`moot`). A bare save with no stated stakes still spends them: the DM narrates its consequence. Legendary Resistance keeps its own `keep`.
