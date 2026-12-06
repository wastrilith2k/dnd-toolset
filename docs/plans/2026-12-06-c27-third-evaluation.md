# C27: the third evaluation's findings 1 to 5 (and the `rest` crash)

Source: `docs/evaluation-2026-12-05.md`, findings 1 to 5, finding 9's `arcane: true` crash and `save` Power Word Kill. Base: d874001 (+ the report, 6b397f7), 988 tests. The bar is the report's: on a scene `auditScene` passes, a model following the tool definitions and `help`, wired the way the README shows, ends every step with the stored scene true, gets no free resource and can play an SRD stat block's own actions.

Each step: reproduce through `dndTools` (the evaluator's scripts, copied to the job's `tmp/c27/ev` and pointed at this worktree), a test seen failing, the fix, a commit. New tests go in `test/c27-*.test.ts`; no existing test file is overwritten. An existing test that changes is listed in "As built" with the reason.

## Reproduced at 6b397f7

1. `race3.ts`: three Scorching Ray calls in one `generateText` step all say "Ogre 61/68 HP. Beam 1 of 3"; the stored Ogre is at 61 and one slot is spent.
2. `a/s3d.ts`: Rage, then `rest {kind: "short", fightOver: true}`: "on it: Rage, Reckless Attack"; the next fight's `effect` Rage "extends its Rage", no use spent.
3. `a/s12b.ts`: a Mummy's Dreadful Glare after two fists: "has taken its action this turn". `b/c2.ts`: the Mage's Fireball (`uses` + `versions: 4`): "no level 4 slot left". `a/s12.ts`: the Vampire's Charm Person with `bonus: true`: "Charm Person's casting time is the table's".
4. `b/u3.ts`: `save` Hold Person with typed numbers paralyzes at no cost. `b/u2.ts`: Tsunami's 6d10 with no `level`, no slot, no action.
5. `s6.ts`: `initiative {who: ["Goblin 2"]}` mid-fight: "Order: Goblin 2", and `turn` cycles it alone.
6. `rest` with `arcane: true` on the sheet and `recover`: a TypeError out of `execute`.

## Steps

1. **One call at a time** (`tools.ts`). Every `execute` of one `dndTools` instance (the tools that write, and `status`) runs through one promise chain: load, run, save, then the next. A call that throws (its `getSession`, `load` or `save`) rejects to its own caller and the chain goes on. ponytail: one queue an instance, so an app that shares one instance across scenes serialises them all (make one per request or scene: it is cheap); two instances or two processes over one stored scene are not covered, and the README and `docs/setup.md` say the app must serialise those or use its store's locking. Tests: an async Session with a delayed `load` and `save`, three concurrent `attack` calls, a failed save in the middle, and the same three calls as one `generateText` step of a mock model (`ai/test`, already a dev dependency).
2. **A handler that throws** (`tools.ts`, `playtest/`). An exception inside a handler becomes `{ error: "Internal error in <tool> ..." }`: nothing saved, the queue untouched. `INTERNAL_ERROR` is exported; the playtest reports any such result as a broken rule. `rest`'s Arcane Recovery reads `arcane` only as an object with a level, and `auditScene` says so for another shape.
3. **Rests end what they outlast** (`rest.ts`, new `rest-ends.ts`, `srd-levels.ts`). A Short Rest is 600 rounds, a Long Rest 4800. For every effect in the scene (time passes for everyone, resting or not):
   - one with a count (`left`): ended when it has fewer rounds left than the rest, else the rest comes off it (Mage Armor after a Short Rest: 7 hours left);
   - a concentration spell: ended on a Short Rest unless the SRD gives it more than an hour (`SRD_CONC_HOURS`, with Hex, Hunter's Mark and the Dominate spells by slot level, doubled by Extended Spell); a Long Rest ends every concentration as before (its caster sleeps);
   - Rage (10 minutes at most), a readied spell, what lasts to a next roll or a turn, a repeat save's effect (ponytail: taken as shaken off, its hundreds of saves not rolled), weapon mastery marks, and everyone's spent Reaction;
   - what has no clock stays (a grapple, a curse with no duration, a custom effect given no `rounds`, an aura, a permanent True Polymorph).
   Ending goes through `endLasting` and `endConcentration`, so a form's statistics, Aid's HP maximum and conditions come back as elsewhere; Haste's lethargy is over by the rest's end (no Incapacitated). The result's text says what ended. Barkskin gets its SRD hour (`left: 599`). A held hit refuses any rest (not only `fightOver`).
4. **Stat block shapes** (`types.ts`, `economy.ts`, `slots.ts`, `audit.ts`).
   - `also` (with `alsoTimes`): what a Multiattack uses besides its attacks ("makes two Rotting Fist attacks and uses Dreadful Glare"; several names are a choice, "uses Fling, Lightning Strike, or Swallow"; `alsoTimes: 2` for "uses Antennae twice"). On its own tracked turn the named action or spell takes no action while the turn's action is, or can still be, the Attack action; after it no Magic or other action follows.
   - An X/Day spell in `uses` is cast at its `versions` level.
   - `bonus: true` on a `uses` or `recharge` entry named for a spell: the creature casts it as a Bonus Action (a Vampire's Charm: `recharge: [{ name: "Charm Person", min: 5, bonus: true }]`), and a `recharge` entry named for a spell pays for its casting.
   - `auditScene`: an `also` or `swaps` name that is nothing on the sheet and no SRD spell, an attack in `also`, a `versions` or `uses` level below the spell's own, `arcane` in the wrong shape.
   - README mapping table: the shapes, with the SRD sentence each maps.
5. **`save` under a name it doesn't resolve** (`saves.ts`, `srd-levels.ts`). Not for the creature's own action or a name on its sheet. A spell another tool resolves is refused with that tool's name (Hold Person: `effect`; Power Word Kill: `damage`). An SRD spell no table knows (`SRD_LEVELS`: all 339 with their levels, from the SRD's text by `scripts/srd-levels.py`) is a casting: it needs `by`, and `level` unless the sheet pays (a `uses` or `recharge` entry, `atWill`), a legendary action does, the spell is already running, or `free` says nothing pays; the level is at least the spell's own; a cantrip takes the Magic action; concentration is set where the SRD says so. Homebrew names and traps are untouched.
6. **`initiative` in a tracked fight** (`checks.ts`, `types.ts`). The totals are kept (`Scene.rolled`). While a turn is tracked: the creatures named that are not in the order roll and join it by their totals (after a tie), the round and the turn stay, and the result says so; with no newcomer the call is refused with the reason (the fight is tracked; `rest` with `fightOver: true` ends it). A tracked turn with no order (turns named by hand) gets its order without losing the turn.
7. Docs: README (parallel calls, mapping table, rests, initiative), `docs/setup.md`, `docs/design.md` roadmap, `docs/coverage/` rows (Multiattack "and uses", the rest rows), `docs/completion.md` (C27 row, questions from Q201), `STATUS.md`. Tool definitions stay under the budget test's 45,000 characters.

## Not in this batch

Findings 6 to 9 apart from the two named above (Shapechange's casting, Wholeness of Body's action, the Wild Shape pools and the rest).

## Simplifications (each a `ponytail:` comment)

- One queue per `dndTools` instance; nothing across instances or processes.
- A repeat save's effect is ended by a rest unrolled; an effect with no clock outlasts every rest.
- A Long Rest ends all concentration, a 24-hour spell's too.
- `also` is counted, not sequenced: the tool doesn't check that the attacks are made in the same action, nor which of a choice was "available".
- An attack roll never goes in `also`: it counts in `attacksPerAction`.
- A Multiattack that is "three attacks or X twice" (Planetar) is not modelled.
- A newcomer whose order has no kept totals (a scene stored before C27) joins at the end.

## As built (2026-12-06)

- Existing tests changed: none. New files: `test/c27-serial.test.ts`, `c27-rest.test.ts`, `c27-statblock.test.ts`, `c27-save-names.test.ts`, `c27-initiative.test.ts`.
- The Vampire's Charm is `recharge: [{ name: "Charm", min: 5, casts: ["Charm Person"], bonus: true }]`, not an entry named for the spell: a recharge entry's name is the creature's own action, never a spell.
- `save` for an unknown SRD spell needs `by`; `free: true` is the way for a spell cast earlier that holds no concentration and acts again. A later save of a spell `by` concentrates on costs nothing.
- `initiative`: a tracked turn with no order (turns named by hand) gets its order and keeps the turn.
- The tool definitions stay under 45,000 characters (44,987): `MODE` and `D20` lost a word each to pay for the `initiative` and `rest` lines; the detail is in help (`save`, `initiative`, `economy`).
- Playtest: the Troll has `also`; three paths and two invariants (initiative never touches a tracked turn or the round; no effect with less time than a rest outlasts it).
- Guesses: Q201 to Q211 in `docs/completion.md`.

## Review (2026-12-06, of 8f52932)

- A new fight with no rest: `initiative` starts one by itself when the creatures of the tracked order still up are all `player` or all not, and on `newFight: true`; the refusal and the join text name `newFight`. With both sides up and no `newFight`, still no fresh turn. Own test changed: `test/c27-initiative.test.ts` (the refusal now names `newFight`, not `rest` `fightOver`).
- `SRD_LEVELS`: Prestidigitation 0 (was 9). `scripts/srd-levels.py` now refuses a pairing whose level line names another school than the class spell lists give the spell, or whose name sits under another spell's name (four: Blight, Flaming Sphere, Guards and Wards, Prestidigitation, all in `BY_HAND`), and stops unless the cantrips are exactly its hand-checked 27. All 339 regenerated: only Prestidigitation differed. `test/c27-review.test.ts` also holds every spell of the save tables to `srdLevel`.
- Rests and timed state outside `lasting` (sweep of `Combatant` and `Scene`): `inspiration` ends (an hour), `regenOff` and `halves` cleared; `reacted`, `prowess`, legendary counts, mastery `effects` were already. Kept, no clock: `heroic`, `tempHp` (a Long Rest ends it), plain conditions, Hide's Invisible, `relentless` (rest.ts resets it), a recharge's `spent` (rest.ts).
- `act` (Magic, Bonus Action, Reaction, Ready): a leveled SRD spell with no `level` is cast at its own level and spends the slot (Q212: not refused, as `act` does for its other spells).
- The Vampire's Charm: `rounds: 14400` on the recharge entry. Other stat blocks checked for "the duration is": only the Night Hag's Disguise Self (narration). Other 24-hour and 1-hour stat block effects are `actions` entries whose `rounds` the app maps.
- Tool definitions 44,993: `newFight` paid for by shorter input lines (rest's fightOver, grapple and shove's ability, heal's mod and dice, inspire's level, death_save's indomitable) and two words of initiative's and act's descriptions.
- Guesses: Q209 updated, Q212 to Q214.
- Re-check (of d8d8e52): a fight that starts anew (by itself or on `newFight`) rolls everyone still up whatever `who` names, and says so; `who` naming only an arrival had left an order of one.
