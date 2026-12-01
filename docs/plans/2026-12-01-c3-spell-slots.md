# C3: spell slots

**Why:** the biggest gap against the library's principle. Every tool says "spend the slot yourself", so a model can cast a 3rd-level spell with no slot left. om_runner spends slots on the server.

## Opt-in

A combatant with `slots` has them tracked: `[{ level, left, max, pact? }]`. Without `slots`, nothing changes.

## Rules (SRD 5.2.1)

- Casting a spell of level 1 or higher spends a slot of the level it is cast at. Cantrips don't. A concentration spell already running spends none.
- A Long Rest brings back every slot; a Short Rest brings back Pact Magic's.
- Arcane Recovery (Wizard): on a Short Rest, recover slots whose levels total at most half the Wizard level (rounded up), none of level 6 or higher; once per Long Rest.
- Font of Magic (Sorcerer): a slot becomes Sorcery Points equal to its level (no more than the maximum). As a Bonus Action, points become a slot: levels 1 to 5 cost 2, 3, 5, 6, 7 and need Sorcerer level 2, 3, 5, 7, 9. Created slots go at a Long Rest.

## What changes

- `src/slots.ts`: `castSlot` (the turn's one slot from C2, then a real slot, Pact Magic's first) and `resolveFontOfMagic` (the `font_of_magic` tool).
- Spent by `attack` (a spell attack: its `level`, else its table level), `save` (a table spell, or `spell: true` with `level`), `effect`, `heal` (with `by`), `mark` (new `level`, 1 when left out; a move spends none), `smite`, and `resolvePending`'s Shield.
- `free: true` on `attack`, `save`, `effect`, `heal`, `mark` and `smite`: a feature or an item pays (Paladin's Smite, Favored Enemy, Armor of Shadows, a wand), so no slot is spent and the turn's slot isn't used.
- `rest`: slots back; `recover` for Arcane Recovery (`Combatant.arcane: { level, used? }`).
- From C2's review: Ice Knife's pairing is its caster's, and its second half must be at the same slot level.

## Ponytails

- The Sorcerer level for creating slots is read as `sorcery.max` (they're equal without feats).
- A save with no table spell and no `level` spends nothing, as does a casting with no `by`.
- Counterspell and rituals aren't known; ritual casting is `free`.

## Tests (`test/slots.test.ts`)

Each tool spending, refusing with none left (changing nothing), cantrips, running concentration, beams, Ice Knife, `free`, Pact slots, both rests, Arcane Recovery's limits, both Font of Magic directions, an unslotted creature unchanged, the tools in the AI SDK shape.

## Review (2026-12-01)

First pass: CHANGES REQUIRED. Fixed:
- Magic Missile through `damage` spends its slot when `by` names its caster (`free`, `extraAction`).
- A beam casting keeps its level: its later beams can't raise it, and a spent casting can't gain rays by naming a higher one.
- A concentration spell already running is called at the level it was cast with (`Combatant.concentratingAt`); another level is refused. This changed an older test that upcast Spirit Guardians on a later call.
- A running concentration spell the table doesn't know spends once (`cast: true` casts it again).
- Minor: untracked, Ice Knife in either order is one slot; Shield takes `free`; Font of Magic needs a creature that can act; tool descriptions and stale comments.

Not changed: with `attacksPerAction`, a second `spell: true` save with a level is refused by the one-slot rule even with no `slots` (it is C2's counted turn). A save with no `by` spends nothing.

Second pass: CHANGES REQUIRED (the stored cast level outlived its concentration). Fixed: `concentratingAt` is `{ spell, level }`, cleared when concentration ends and read only while `concentrating` names that spell, so a stale or app-set value can't reach another spell; a later call of a running off-table spell spends nothing with or without `concentration`; Magic Missile ends Invisibility; Ice Knife's burst before any turn starts the caster's turn.

Third pass: CHANGES REQUIRED (a crash). Fixed: a Quickened later call of a running off-table spell is an error, not a TypeError; the turn Ice Knife's burst starts rolls its recharges and reports what happened.
