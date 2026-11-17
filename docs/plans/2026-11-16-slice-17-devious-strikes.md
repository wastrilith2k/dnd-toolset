# Slice 17: Devious Strikes (Rogue 14)

**Why:** slice 5's "Next" list; Cunning Strike (Poison, Trip, Withdraw) exists, its level-14 options don't.

Source: SRD 5.2.1, Rogue, Devious Strikes. DC 8 + DEX modifier + Proficiency Bonus, as Cunning Strike.

## Rules

- Daze (2 Sneak Attack dice): CON save, or on its next turn it can do only one of: move, take an action, take a Bonus Action.
- Knock Out (6): CON save, or Unconscious for 1 minute. It ends on damage or an action to shake it awake, and the target saves again at the end of each of its turns.
- Obscure (3): DEX save, or Blinded until the end of its next turn.

## What changes

- `attack`'s `cunning` adds `daze`, `knockout`, `obscure`. `CUNNING` (attack.ts) holds each option's dice cost, save and condition; `strike` is table-driven.
- Refused below `level` 14. Dice are paid as before (the Sneak Attack is rolled with the cost taken off; with too few dice the Cunning Strike isn't applied, and says so).
- Daze (Dazed) and Obscure (Blinded) are lasting effects held by the target to the end of its next turn (`endOf`); Knock Out is Unconscious held by the Rogue for 10 rounds with a repeat CON save and `hurtEnds`, and it ends concentration (`checkActs`).

## Ponytails

- Improved Cunning Strike's second effect (level 11) isn't counted: one option per hit.
- `level` is the character's (a multiclass Rogue's is the app's to keep under 14).
- "An action to shake it awake" is the app's `end` call (`what: "Cunning Strike (Knock Out)"`).
- Daze's one-of limit is said, not enforced (no action economy for others yet).

## Tests (`test/devious.test.ts`)

Each option's dice, condition and duration (through `nextTurn`), damage ending Knock Out, a passed save, the level gate, too few dice.
