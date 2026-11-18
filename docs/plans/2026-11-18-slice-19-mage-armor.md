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
