# C23a: the `generic` spell rows into tables

The fourth batch for `docs/evaluation-2026-12-04.md`, finding 4: the 72 `generic` rows of `docs/coverage/spells.md`. A call by the spell's name computes and applies what the rules fix, spends the right slot and action, and refuses typed overrides as C22 does for the other table spells. C23b (the non-spell `generic` rows) is built at the same time in another branch, so the spell data lives in two new modules and the shared files take a few lines each. Tests first (`test/c23a-*.test.ts`), each through `dndTools` with the input schema parsed. Each spell was read in `srd-flow.txt`; A script compared every row's level, save, dice, concentration and Bonus Action with that text (118 checks; the three it flagged were headings the PDF extraction displaced).

Rules quoted and paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).

## 1. Where a spell goes

| Shape | Table | Tool |
|---|---|---|
| A saving throw (with or without damage, conditions, a repeat save) | `MORE_SAVES` (`src/spells-more.ts`), read by `saveSpell()` next to `SAVE_SPELLS` | `save`, `source` and `by` |
| A lasting change to rolls and defenses | `MORE_EFFECTS` (`src/effects-more.ts`), read by `effectDef()` next to `EFFECTS` | `effect`, `name` |
| Damage with no save from a running spell (Heat Metal, Spike Growth, Wall of Fire's side, Phantasmal Force, Storm of Vengeance's rain) | `RUNS` (`src/spells-more.ts`) | `damage`, `source` and `by` |
| No save as it appears (Stinking Cloud, Sleet Storm, Guardian of Faith, the Conjure spells, a Delayed Blast Fireball's bead, a Prismatic Wall) | the row's `quiet` | `act` (Magic, `spell`) casts it with no target; `save` afterward costs nothing |

The new tables are not merged into `SAVE_SPELLS` and `EFFECTS`: those two are listed name by name in the tool descriptions (`test/docs.test.ts` insists), and finding 9 says the descriptions are already too long. `save` and `effect` gain one sentence each, and one input: `choice`.

## 2. New machinery (each bounded, each with a test)

| What | SRD | How |
|---|---|---|
| The caster's choice | Command's five orders; "Blinded or Deafened condition (your choice)"; Eyebite; Contagion's ability; Fire Shield's warm or chill; Enhance Ability; Protection from Energy | `choice` on `save` and `effect` (a damage type stays `damageType`): a row's `options` or `picks`; left out, the refusal lists them |
| A creature type | "One Humanoid you can see" (Charm Person); "Constructs automatically succeed" (Flesh to Stone) | `kinds`, `spares`: a typed creature outside them succeeds unrolled; one with no `type` passes, as Hold Person's check does |
| A Bonus Action casting | Ensnaring Strike, Divine Word | `bonus` on a save row |
| A lasting failure with no condition | Confusion, Phantasmal Killer, Phantasmal Force, Enthrall, Befuddlement | `bare`; `extra` carries its mods (Phantasmal Killer's Disadvantage), a start-of-turn tick (Ensnaring Strike's 1d6), `noSpells` (Befuddlement) |
| A repeat save's own rules | "three successes or failures" (Contagion, Flesh to Stone, a prismatic indigo ray); "On a failed save, it takes the Psychic damage again" (Phantasmal Killer; Weird 5d10; Conjure Elemental 4d8 at the start of its turn); "Whenever the target takes damage, it repeats the save" (Dominate) | `Lasting.repeat.tally`, `hurt`, `hurtOnly`, `plain`: `turns.ts` calls `repeated()` |
| A repeat the creature must earn | Fear (no line of sight), Irresistible Dance (its action) | `choice: "repeat"` on a later `save`: a success ends the spell on it |
| A die every turn | Confusion's d10 "at the start of each of its turns"; Blink's d6 "at the end of each of your turns" | `Lasting.each`; `turn` rolls it and says the result |
| An area with no concentration | Grease (1 minute), Guardian of Faith (8 hours, 60 damage), Prismatic Wall (10 minutes) | `stands`: a marker on the caster; later calls cost nothing; `budget` ends the guardian |
| Conditions to the end of the target's own turn | Stinking Cloud ("until the end of the current turn"), Holy Aura ("until the end of its next turn") | the `stink` and `dazzle` riders |
| A failure by Hit Points | Divine Word's table | the `word` rider (Death Ward negates the death) |
| Growing damage | Delayed Blast Fireball: "increases by 1d6 whenever your turn ends" | `grows`: the bead's marker counts its caster's turns |
| "loses Concentration" | Sleet Storm, Earthquake | the `unfocus` rider |
| Effects: per-level HP, a rolled HP maximum, a cure, maximum healing, Advantage against a condition, 1 HP at 0 | Aid, Heroes' Feast, Protection from Poison, Beacon of Hope, Aura of Life | `Def.maxHpPer`, `maxHpDice`, `cures`, `revive`; `Mods.maxHeal`, `advVs` |
| A spell that holds no one ends | Ensnaring Strike "the spell ends"; Phantasmal Killer "the spell ends" | `lone`: the caster's concentration ends when its single target saved or is freed |

## 3. Files

| File | What |
|---|---|
| `src/spells-more.ts` (new) | `MORE_SAVES`, `RUNS`, and the hooks: `lastingMore`, `repeated`, `turnRolls`, `stand`/`standing`, `grown`, `moreFail`, `afterSave`, `castQuiet`, `runDamage` |
| `src/effects-more.ts` (new) | `MORE_EFFECTS` |
| `src/spells.ts` | `SaveSpell`'s new fields, `saveSpell()`, `spellThrow`'s kinds, the `choice` checks (about 20 lines) |
| `src/saves.ts`, `turns.ts`, `lasting.ts`, `direct.ts`, `cast.ts`, `fixed.ts`, `ready.ts`, `heal.ts` | the hooks' call sites, one to a dozen lines each |
| `src/types.ts` | `Lasting.repeat`'s four fields, `Lasting.each`, `at0`, `budget`; `Mods.advVs`, `maxHeal` |
| `src/tools.ts` | `choice` on `save` and `effect`; one sentence in each description |
| `playtest/` | moves and PATHS for the new rows |

## 4. Rows left `generic`, and why

- **Dragon's Breath**: its casting is `effect` by name (Bonus Action, slot, concentration, the type). The exhale is the touched creature's own Magic action against the caster's DC: no call has both a user and another creature's DC, so it stays a `save` with typed 3d6.
- **Bestow Curse**: three of its four curses need state nothing holds (Disadvantage on attacks against one creature, a save that forces the Dodge action, extra damage from one caster's hits and spells), and its concentration depends on the slot.
- **Conjure Fey**: its attack is the sheet's spell attack entry; its later Bonus Action attack and its Frightened rider would need `attack.ts`'s Spiritual Weapon path generalized (C23b's shared file).
- **Conjure Celestial**: the Searing Light is by name; the Healing Light (4d12 + modifier from a running spell, no slot) is still `heal` with typed dice.
- **Tsunami**: its later damage shrinks by 1d10 a round. The bead's marker counts a caster's turns upward (`grows`); dice that count down to the spell's end are not built.
- **True Polymorph, creature into object**: unchanged (the object's statistics are the app's).

## 5. Judgement calls (Q120 onward in `docs/completion.md`)

1. "Advantage if you or your allies are fighting it" (the charms, Dominate) is the model's `mode`: the tool can't tell who is fighting whom.
2. "Until you or your allies damage it" ends on any damage (`hurtEnds`).
3. Command's order is carried out on the target's next turn: the result says what it does; Grovel's Prone is a `condition` call then.
4. A creature with no `type` passes a type limit.
5. Phantasmal Killer's "takes the Psychic damage again" is rolled again, with the slot's dice.
6. Conjure Elemental's 4d8 on a failed repeat doesn't grow with the slot (the SRD's "the damage" is read as the 8d8).
7. Heroes' Feast rolls one 2d10 for everyone at the table.
8. Prismatic Spray's d8 for each creature is a `roll` call, then one `save` for each colour; an 8 is two more calls.
9. Calm Emotions lifts Charmed and Frightened instead of suspending them.
10. Magic Weapon's bonus is on all the bearer's weapon attacks; Conjure Minor Elementals' damage type is chosen once, and rides weapon hits.
11. Confusion's "can't take Bonus Actions or Reactions" is said every turn, not enforced.
12. A quiet spell's first `save` on the caster's own turn also casts it (as any table spell); `act` is for casting it with no one in it.

## 6. Simplifications (`ponytail:` in the code)

- Hours are rounds counted on the caster's turn starts (as Mage Armor's).
- Beacon of Hope's maximum healing applies when every target of the heal bears it.
- The bead's d6s are counted at its caster's turn starts, not ends.
- Enhance Ability takes one ability a call.

## 7. Existing tests changed

No assertion weakened. Each change is a call that used an SRD spell as "a spell the tool doesn't know", which this batch makes known:

- `test/act.test.ts`, `c20-cast.test.ts`, `c20-economy.test.ts`, `c20-review.test.ts`, `effects-generic.test.ts`, `metamagic.test.ts`, `srd-features.test.ts`: the example spell renamed to an invented one (Wall of Fire to Wall of Embers, Stoneskin to Ironhide, Heat Metal to Scald Iron, Aid to Bolster, Death Ward to Last Breath, Fire Shield to Thorn Mantle, Magic Weapon to Keen Edge, Charm Person to Beguile, Ensnaring Strike to Snaring Blow, Divine Word to Holy Shout, Command to Bark Order, Guardian of Faith to Watchful Spirit), so the generic path is still tested.
- `test/slots.test.ts` (review fixes): Fear, used as an unknown concentration spell, renamed to Wailing Dirge.
- `test/c21-spells.test.ts`: Cloudkill's once-a-turn call drops its typed ability, dice and concentration (the tool's now).

The playtest's generic moves were renamed the same way, and a willing Reduce was added so its path is still reached.

## 7a. Review fixes (2026-12-04)

Tests in `test/c23a-review.test.ts`, each seen failing first.

- A later call of a running row does only what the SRD gives later: rows with later saves carry `rerun` (the areas, Eyebite, Telekinesis, Fear's and Irresistible Dance's `repeat`, Wall of Ice's `air`, Wall of Thorns' `enters`, Earthquake); any other is refused, and `cast: true` is a new casting that pays. Storm of Vengeance's bolts need the running storm and come once (`once`); Conjure Elemental holds one creature (`oneHeld`).
- A spell that ended in the call (it holds no one, it exploded) is not concentrated on again.
- Ready: RUNS spells are held at their level and released by `damage`; a Bonus Action row and a `slow` effect are refused; a released Guardian of Faith is set down with its 60.
- Heat Metal's damage again is refused on the turn it is cast.
- Magic Weapon's bonus is not on spell attacks (`rollDice`'s `spell`).
- Delayed Blast Fireball's bead outlives its concentration: the end of concentration says it explodes, and the save by name is free.
- A failure's note names the row's own repeat save (on damage, at the start of its turns, its own ability, a tally).
- Foresight (1 minute) and Heroes' Feast (10 minutes) are `slow`: no action taken, said in the result.

Not taken from the optional list: a per-turn or target check on RUNS damage, Guardian of Faith's overshoot of 60, Irresistible Dance's action for its repeat, Stinking Cloud's and Sleet Storm's save at a casting through `save`, Ray of Enfeeblement on non-weapon damage.

## 8. Verification

`npx tsc --noEmit`, `npm test`, `npm run build`, `npm run playtest -- 1500 400 381000`; after the review fixes, `npm run playtest -- 1500 400 401000`.
