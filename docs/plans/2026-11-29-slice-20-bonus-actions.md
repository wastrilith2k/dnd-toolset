# Slice 20: Bonus Actions, Nick, Monk Focus Points (the slice 8 remainder)

**Why:** nothing counts the Bonus Action, so a model can smite, move Hex, take a Beast form and cast Healing Word in one turn. Nick and the Monk's features wait on the same count.

Source: SRD 5.2.1: Bonus Actions, the Nick mastery, Monk (Martial Arts, Monk's Focus, Stunning Strike).

## Rules

- One Bonus Action a turn, on your own turn.
- Nick: the Light property's extra attack is part of the Attack action instead of a Bonus Action; once a turn.
- Focus Points: all back on a Short or Long Rest.
  - Flurry of Blows (1 point, Bonus Action): two Unarmed Strikes (three at Monk level 10).
  - Patient Defense (Bonus Action): Disengage; for 1 point, Disengage and Dodge.
  - Step of the Wind (Bonus Action): Dash; for 1 point, Disengage and Dash, and the jump distance doubles.
  - Stunning Strike: 1 point, once a turn.
- Martial Arts: an Unarmed Strike as a Bonus Action.

## What changes

- `src/economy.ts` `takeBonus(s, by, what)`: `Turn.bonus` names what took it; a second is an error. Counted on tracked turns, for the turn's own actor (as the rest of the economy).
- It's taken by: `smite`; `attack`'s `offhand` (not with Nick), a Spiritual Weapon attack and `martialArts`; `mark`; `wild_shape`; `heal` with `by` (Healing Word, Mass Healing Word, a potion); `effect`'s Bonus Action ones (Rage, Shield of Faith, Divine Favor, Barkskin); Quickened Spell on `save`, `attack` and `effect`.
- Off-hand: once a turn on a tracked turn, with or without `attacksPerAction`.
- `Combatant.focus: { left, max }`; the `focus` tool (`flurry`, `patient_defense`, `step_of_the_wind`, with `spend`). `attack`'s `flurry` makes one of the Flurry's Unarmed Strikes (`Turn.flurry`), outside the Attack action's count. `save` with source "Stunning Strike" and a `by` with `focus` spends a point, once a turn. `rest` restores the points.

## Ponytails

- Off the actor's turn nothing is counted or refused (a Bonus Action there is the app's to refuse).
- A spell cast with an action doesn't use up the Attack action, and the "one leveled spell with a Bonus Action spell" limit isn't kept.
- Cunning Action, Second Wind and Lay On Hands (a `heal` by dice or amount) aren't known as Bonus Actions.
- Patient Defense's temporary HP at level 10 and Deflect Attacks' redirect are the app's.

## Tests (`test/economy20.test.ts`)

Each consumer taking the Bonus Action and the second one refused (changing nothing); nothing counted untracked; Nick; Flurry's strikes, its cost and its limit; Patient Defense's Dodge; Stunning Strike's point; rests; Quickened; the `focus` tool through the AI SDK shape.

## Review (2026-11-29)

Fixed:
- Stunning Strike on a creature that is down is refused before the point is spent.
- `grapple` and `shove` take `flurry` and `martialArts` (`bonusStrike`, shared with `attack`).
- Martial Arts' strike is refused with `armor` or a `shield`.
- Slowed or Dazed: counted attacks and a Bonus Action can't share a turn.
- A beam attack gets a second casting in a turn when one of the two is Quickened.
- The `condition` tool no longer offers Stunning Strike (it skipped the point).

Not changed (ponytail): Flaming Sphere's later Bonus Action isn't counted by `save`; Slow and Daze see only counted attacks as the action (an attacker with no `attacksPerAction`, or a spell, isn't seen).
