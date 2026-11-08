# Slice 12: Stunning Strike, Sleep, Slow, Indomitable, Relentless Rage

**Why:** each of these comes up in nearly every fight once a character has it:
- Stunning Strike for a Monk;
- Sleep and Slow, the commonest control spells;
- Indomitable and Relentless Rage for a Fighter and a Barbarian.

All are in SRD 5.2.1 (solo-adventuring's `src/reference/srd-2024.json`).

## What changes

- **Stunning Strike:** `save`'s table gets it as a feature (`feature`: no slot, no Magic Resistance, Rage doesn't stop it, no Invisibility ending).
  - A failure is Stunned until the start of the Monk's next turn.
  - A success (2024) halves the target's Speed, said in the text. The next attack roll against it before the start of the Monk's next turn has Advantage, spent by that roll.
- **Sleep:** `save`'s table.
  - A failure is Incapacitated, on the caster's concentration.
  - At the end of the target's turn it saves again. A success ends Sleep on it. A failure turns it Unconscious with no more saves (`Lasting.then`, `turns.ts` `repeatSave`).
  - Damage ends it.
  - A creature with Trance or immune to Exhaustion succeeds automatically (`ThrowOpts.succeeds`).
- **Slow:** the `effect` table: a WIS save, up to six creatures, concentration.
  - AC -2 and DEX saves -2 (`Mods.saves`, a number by ability, read by `saveThrow`).
  - No reactions (`Lasting.noReact`: an off-turn attack, a held hit's reaction and Hellish Rebuke are refused).
  - One attack per Attack action.
  - A repeat save at the end of each of the target's turns.
- **Indomitable:** `save`'s `indomitable` lists who uses it. A failed save is rerolled with `level` added, while `Combatant.indomitable` has a use.
- **Relentless Rage:** in `land`. A creature with the trait, under Rage, dropped to 0 HP and not killed outright, makes a CON save.
  - The DC is 10, plus 5 for each use since its last rest (`Combatant.relentless`, reset by `rest`).
  - A success leaves it at twice its `level`.

## Ponytails

- Stunning Strike's once per turn and its Focus Point are the app's.
- Slow's half Speed, its one action or Bonus Action, and its 25 percent spell failure are told, not kept.
- Indomitable and Relentless Rage read the character's `level`, which is too high for a multiclass character.
- Sleep's "shake it awake" is `end`'s, on the target's "Sleep".

## Tests (`test/features.test.ts`)

- Stunning Strike: both outcomes, no Magic Resistance, and its refusals.
- Sleep: both outcomes of the second save, Trance, and damage waking the target.
- Slow: AC, DEX saves, reactions, the attack count, and its end.
- Indomitable: the reroll and its uses.
- Relentless Rage: the rising DC, a rest resetting it, and massive damage.

## Review (2026-11-07, slices 10 to 12)

Fixed:
- A successful Stunning Strike no longer wipes an earlier failure's Stunned. A `replace` leaves an effect that holds a condition.
- Sleep ended by the damage that drops a creature leaves it Unconscious.
- Unconscious ending through an effect leaves the creature Prone (`endLasting`).
- Relentless Rage needs an active Rage, not one lapsed while Incapacitated.
- Slow stops Dissonant Whispers' flee.
- Indomitable isn't spent when failing changes nothing.
