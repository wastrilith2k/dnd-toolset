# C26: the notes the batch reviews left open

Source: the "not taken" lists of the C23a, C23b and C25 reviews, and the notes on C25's merge. Base: 23adf8e, 966 tests, tool definitions 44,988 of 45,000 characters. The bar is the second evaluation's (`docs/evaluation-2026-12-04-second.md`): on a scene `auditScene` passes with nothing listed, a model following the tool definitions and `help` cannot get a free or unlimited resource, can play an SRD stat block's own actions, and is not left holding a rule the SRD fixes.

Each step: reproduce through `dndTools` (scratch scripts in the job's `tmp/c26`), a test seen failing, the fix, a commit. New tests go in `test/c26-*.test.ts`; no existing test file is overwritten.

## Reproduced at 23adf8e (all eight)

1. The test Adult Red Dragon audits `[]` and casts Meteor Swarm through `save` (also as a legendary action), a level 9 Guiding Bolt through the built attack, a level 9 Scorching Ray ("Beam 1 of 10") as its Multiattack swap and its At Will Command at level 5; the example Dire Wolf casts Fireball with a typed `dc`. With `slots: []` each is refused.
2. A Monk's Opportunity Attack hits on the Wolf's turn; two Stunning Strikes follow, 2 Focus Points, both accepted.
3. `levels: { Fighter: 5 }`: `auditScene` asks for the Second Wind and Action Surge entries; `heal` Second Wind says "nothing on its sheet gives it".
4. `levels: { warlock: 5 }` with Pact slots spent: `regain` Magical Cunning says "no Magical Cunning (the trait)".
5. `act` Magic "Enlarge/Reduce": slot spent, concentration recorded, no effect. A sweep of all 339 SRD spell names through `toolOf`: it is the only name whose parts (`Enlarge`, `Reduce`) another tool resolves.
6. Command's Grovel on a creature immune to Prone: its turn says "has the Prone condition"; its conditions are empty.
7. `free: "Second Wind"` pays for Meteor Swarm.
8. Stinking Cloud and Sleet Storm roll a save in the `save` call that casts them; Irresistible Dance's `choice: "repeat"` leaves the dancer its action; Ray of Enfeeblement leaves a stat action's 4d6 whole; Guardian of Faith deals 80 to four creatures; Wall of Fire's side burns one creature three times a turn and Phantasmal Force damages a creature that isn't its target; a living Mephit's Death Burst runs twice; Nature's Veil says "until the start of its next turn" and lasts to the end of it; the Hunting Trap's note keeps Speed 0 until freed; a stat action named Spirit Guardians is refused a second save "once per turn".

## Steps

1. **`slots` on every sheet** (`audit.ts`, `slots.ts`, `example.ts`).
   - The rule: a creature with no `slots` field gets the audit line, whatever else its sheet has, because any creature can be named `by` with a typed `dc`. `slots: []` is the answer for a creature with none (every SRD 5.2.1 stat block: they cast At Will and X/Day), and raises nothing more: a sheet is a caster for the `spellDc` and `spellMod` lines by its spell numbers, a non-empty `slots` or `atWill`, not by `slots: []`.
   - An At Will spell above its stat block's level is refused on a sheet with no `slots`, as an X/Day one already is.
   - `exampleMonster`, the test Adult Red Dragon, the README mapping row.
   - The same shape, swept (a feature the tools run that is spent "when its entry is listed", with nothing else on the sheet to stop it and no audit line): a Dragonborn's `breath` with no Breath Weapon entry; the Giant Ancestry traits (Fire's Burn, Frost's Chill, Hill's Tumble, Storm's Thunder, Stone's Endurance); Sacred Weapon, Abjure Foes and Preserve Life (Channel Divinity); Dark One's Own Luck; Nature's Veil. Each gets its `TRAIT_NEEDS` row.
2. **Stunning Strike once per turn, on any turn** (`saves.ts`): the mark is by Monk on the turn in progress (`Turn.once`), not only on the Monk's own. The other "once per turn" rules checked for the same shape are listed in "As built".
3. **One casing rule for `levels`** (`sheet.ts` `levelIn`): class names are read in any case everywhere (`owns`, `classLevel`, `sheetLevel`, `auditScene`).
4. **`regain`'s features by class level** (`owns.ts`, `regain.ts`): Magical Cunning (Warlock 2), Font of Inspiration (Bard 5), Wild Resurgence (Druid 5), Uncanny Metabolism (Monk 2), Persistent Rage (Barbarian 15) are their creature's by the trait, a `uses` entry or the class level, as the other class features are; held to once all the same.
5. **`act` and Enlarge/Reduce** (`cast.ts`, `lasting.ts`): a slash name whose halves `effect` resolves is refused by `act` and by `effect` with the two names.
6. **Grovel on a Prone-immune creature** (`turns.ts`): the turn says it can't be Prone.
7. **What a named `free` can pay for** (`freecast.ts`): an entry with `casts` (new, optional: the spells it casts) pays for those only; an entry named for an SRD spell pays for that spell only; an entry named for a feature the library runs (a trait in `TRAITS`, a class feature in `GRANTS`, Wild Shape, a stat block action or attack of the creature's) pays for none. Any other entry (an item, a feat, a species trait) pays as before.
8. **Leftovers**.
   - Stinking Cloud, Sleet Storm: the `save` call that would cast them is refused toward `act` (a row flag, `late`); a readied one still releases.
   - Irresistible Dance's repeat takes the dancer's action (`takeAction`).
   - Ray of Enfeeblement: `Mods.weaken`, 1d8 off every damage roll of its bearer's (`attack`, `save`, `damage`), where Reduce's `shrink` stays on weapons.
   - Guardian of Faith: creatures named after the 60 is dealt are skipped.
   - Running damage: Phantasmal Force only on its target, on its caster's turn, once a turn; Wall of Fire at most twice a turn on one creature (entering, and ending its turn there).
   - A Death Burst (`StatAction.death`, or the names Death Burst and Death Throes): only once its creature is at 0 HP or dead, and once.
   - Texts: Nature's Veil, Hunting Trap, Spider's Sting.
   - A stat action named like a spell is not held to that spell's once-a-turn save.
9. **Playtest** moves for what is new or newly refused; **docs**: coverage rows, `completion.md` (the C26 row, Q189 on), README, `design.md` roadmap, `STATUS.md`.

## Budget

Tool definitions stay at or under 45,000 characters; nothing here needs a new input. `help` keeps the full text.

## Existing tests changed

Listed in the commits and under "As built": expected to be fixtures that claim a complete sheet (they gain `slots: []`), and the one test that casts Sleet Storm through `save`.

## Simplifications (`ponytail:` in the code)

- The audit can't know a stat block action's own limit (a "1/Day" action mapped with no `uses` entry) or an item's count (a Healer's Kit, a potion): those stay the app's mapping.
- `casts` is optional: an item's entry without it pays for any spell, as `free: true` does.
- Wall of Fire's two a turn is counted by creature, not by which of its two triggers each was.
- `weaken` is taken off a save's or the `damage` tool's roll once (one damage roll for all its targets).

## As built (2026-12-04)

All eight items reproduced at 23adf8e and fixed; none was already fixed or supported by the SRD as it stood.

- Tests: `test/c26-slots.test.ts`, `test/c26-notes.test.ts`, `test/c26-leftovers.test.ts` (helpers in `test/c26-helpers.ts`), seen failing before the code.
- Existing tests changed, and why:
  - `test/c25-dragon.test.ts`: its Adult Red Dragon sheet, which the test says passes the scene check with nothing listed, gains `slots: []` (the check now asks every creature for it).
  - `test/c23a-saves.test.ts` ("Sleet Storm breaks concentration..."): it cast Sleet Storm through `save`; it now asserts that refusal, casts with `act`, then makes the same save with the same assertion.
- New sheet fields, all optional: `uses[].casts`, `StatAction.death`, `Mods.weaken`.
- Not counted (Q195): Heat Metal, Spike Growth and Storm of Vengeance's running damage.
- Spider's Sting's Unconscious is applied by the tool (Q198), more than the text change asked for.
- Review (test/c26-review.test.ts): that Unconscious comes only with the Poisoned this save gave and ends with it (`Lasting.tied`); a use of Wild Shape casts Find Familiar (Wild Companion), and the refusal of a feature points to `casts`. No other feature on the refuse list has a casting use in the SRD (Divine Intervention and Natural Recovery are handled by name before it).
- Review, second pass (Q200): `turn` naming the creature whose tracked turn it is refreshes nothing while another creature can take a turn (`turns.ts` `nextTurn`), order or none. Existing tests changed: `test/economy.test.ts` (Fire Breath's recharge) and `test/turns.test.ts` (Searing Smite's burn) named the same creature twice running to reach its next turn; another creature's turn now comes between, with the same assertions. The library has no extra turns (no Time Stop) and no delayed turns; a held hit already blocks `turn`, and a readied action is untouched by a refusal.
