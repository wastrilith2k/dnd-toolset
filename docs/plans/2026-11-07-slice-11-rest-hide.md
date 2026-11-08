# Slice 11: rests and the Hide action

**Why:** resting comes up every session, and Hiding comes up every round for a Rogue. Both are arithmetic and bookkeeping the rules fix:
- **Short Rest:** each Hit Point Die heals its roll + CON, at least 1.
- **Long Rest:** all HP and all Hit Point Dice come back, temporary HP end, and a level of Exhaustion comes off.
- **Hide:** a DC 15 Stealth check. On a success the hider is Invisible until its attack roll.

Rest rules: SRD 5.2.1's Rules Glossary (Short Rest, Long Rest). In 2024 a Long Rest brings back all spent Hit Point Dice. The half in
solo-adventuring's and om_runner's long rest is the 2014 rule.

## What changes

- `Combatant.hitDice`: `{ die, left, max }[]` (several for a multiclass character).
- `src/rest.ts`, `resolveRest`:
  - Each resting creature needs at least 1 HP.
  - **Short Rest:** `spend` lists Hit Point Dice by creature, biggest size first unless `die` names one. Each die is rolled and adds `checks.con`, healing at least 1 HP.
  - **Long Rest:** HP to max, every Hit Point Die back, temporary HP gone, Exhaustion −1, the death save tally reset, concentration ended.
- `src/hide.ts`, `resolveHide`:
  - A DC 15 DEX (Stealth) check through `resolveCheck`, so Exhaustion, Guidance, Reliable Talent and a player's d20 all count.
  - On a success, the "Hidden" effect makes the hider Invisible. It ends at the hider's attack roll or spell (`reveal`), or with `end` once a Perception check against its Stealth total finds it.
  - It's refused while the hider can't act, is already hidden, or it isn't the hider's tracked turn.
- Tools: `rest` and `hide`.

## Ponytails

- Spell slots, features' uses, a reduced HP maximum and timed effects on a rest are the app's to handle.
- A Short Rest leaves concentration alone.
- Whether a creature may hide (out of sight, Heavily Obscured, cover) is the DM's call.

## Tests (`test/rest.test.ts`)

- **Short Rest:** a die's heal, the minimum of 1, multiclass dice biggest first, a named size.
- **Refusals:** more dice than left, a missing size, a creature not resting, 0 HP, spending on a Long Rest.
- **Long Rest:** everything it restores.
- **Hide:** success and failure, already hidden, the attack that ends it with Advantage, being found with `end`, off its turn.
- Both tools through a Session.
