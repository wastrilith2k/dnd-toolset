# Slice 16: Wild Shape (Druid)

**Why:** slice 5's "Next" list. A Beast form swaps AC, attacks and mods and ends on rules the model forgets (0 HP, Incapacitated, a rest).

Source: SRD 5.2.1, Druid, Wild Shape (om_runner `src/play/wildshape.ts` is the reference).

## Rules (SRD 5.2.1)

- Bonus Action. Uses: 2, 3 at Druid level 6, 4 at 17; a Short Rest gives one back, a Long Rest all.
- Beast CR: 1/4 at level 2, 1/2 at 4, 1 at 8; no Fly Speed before level 8.
- Temporary HP equal to the Druid level (they don't stack). The Druid keeps its HP, Hit Point Dice and class features; the Beast's AC, attacks, size and STR, DEX, CON replace its own.
- No spells in the form, but Concentration holds.
- Lasts half the Druid level in hours. Ends when the Druid can't act, drops to 0 HP or dies, uses Wild Shape again, or leaves as a Bonus Action.

## What changes

- `Combatant.wild: { level, left }`; `src/beasts.ts`: the 62 SRD Beasts of CR 1 or less in the library's `Attack` shape.
- `src/wildshape.ts`: `resolveWildShape` and the `wild_shape` tool. The form is a `Lasting` ("Wild Shape", `noSpells`, `was`: what it replaced), so every existing spell check refuses a cast, `end` with `what: "Wild Shape"` leaves it, and a turn count ends it.
- `endLasting` restores `was`. `release` (called when a creature can't act, drops or dies) ends the form.
- `rest` ends the form and gives uses back.

## Ponytails

- The Bonus Action isn't counted (slice 8's economy).
- A save keeps the higher of the Druid's total and the Beast's (the library has no ability scores to rebuild proficiency); skills stay.
- On-hit effects of Beast attacks (a Wolf's Prone) are the app's. Beast HP aren't used.
- Any rest ends the form; hours run as 600 rounds each, on the Druid's own turn starts.

## Tests (`test/wildshape.test.ts`)

The table, the swap and restore, the Beast's attacks in `attack`, CR, Fly, uses and refusals changing nothing, a second form, no spells with Concentration kept, 0 HP and a condition ending it, rests, the tool.

## Review (2026-11-16)

Fixed:
- A Short Rest while shaped ends the form before Hit Point Dice are validated and rolled (the Beast's CON paid for them, and a missing CON gave NaN or a throw).
- `heal` takes `by`: a healing spell is refused while its caster is shaped or raging.
- The tool description's example Beast exists.

Not changed (ponytail): Absorb Elements-style reactions and a `save` with no source and no concentration don't check the Beast form (as with Rage); a save keeps the higher of the Druid's total and the Beast's.
