# Slice 19: Mage Armor (and the slice 4 leftovers check)

**Why:** the roadmap's slice 4 still listed "Mage Armor" and "save spells' conditions, with repeat saves". A check found the repeat saves done (Sleep, Sunburst, Hold Person, `save`'s `repeat`; tests in saves, lasting and spells). Mage Armor was the one missing.

Source: SRD 5.2.1, Mage Armor: a willing creature not wearing armor has a base AC of 13 + its DEX modifier, for 8 hours.

## What changes

- `Mods.base`: a base AC that replaces the bearer's own when higher; `acOf` then adds the bonuses (Shield of Faith) and applies the floor (Barkskin) as before.
- `effect` knows "Mage Armor" (level 1, one creature, no concentration, 4800 rounds). Its base is 13 + the target's `checks.dex`, unless `mod` gives it; with neither, an error.

## Ponytails

- "Not wearing armor" is the app's: a creature in armor has its own AC higher, so the effect adds nothing.
- Its 8 hours run as 4800 rounds of the caster's turns.

## Tests (`test/mage-armor.test.ts`)

Base AC from the scene's DEX and its note, hit and miss at the boundary; Shield of Faith on top; better armor unchanged; a missing DEX, `mod`, one target; the duration.

## Review (2026-11-29)

Fixed:
- The base AC is read at each attack from the target's current DEX (`Mods.base` 13, `baseDex` only for a creature with no `checks.dex`), so a Beast form's DEX counts and each Twinned target uses its own; `mod` no longer overrides the sheet.
- `Combatant.shield` is added on top of the base, and `Combatant.armor` is refused (a creature in leather would have gained AC).

This replaces "What changes" and the first ponytail above: armor put on later doesn't end the spell (the app ends it).
