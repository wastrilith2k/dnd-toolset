# C22: the numbers the rules fix come from the sheet and the tables

The third batch of fixes for `docs/evaluation-2026-12-04.md`: its finding 4 apart from the `generic` spell rows (C23). C21 (findings 7 and 10) is built at the same time in another branch, so edits to shared files (`attack.ts`, `pending.ts`, `saves.ts`, `turns.ts`, `tools.ts`) are kept to a few lines each and the new rules live in new modules. Tests first (`test/c22-*.test.ts`), each through `dndTools` with the input schema parsed. SRD lines are `srd-flow.txt`'s.

Rules quoted and paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).

## 1. The one policy

A number the rules fix is read from the sheet or a table, never from the call.

- **The sheet has it**: the tool uses it. A typed spell save DC or spellcasting modifier that differs is not used, and the text says so. A typed level, dice, save ability, condition or duration that differs is refused (the call claims what the sheet or the table contradicts); one that agrees is accepted.
- **The sheet lacks it** (an app that hasn't mapped the field): the typed value is taken, as before, but only in the shape the rule allows (Second Wind is `1d10+N` with N from 1 to 20, a Breath Weapon one to four d10), so `5d10+50` is refused either way. With neither, the call is refused and names the sheet field.
- A spell or feature the tables know never takes typed dice.
- **The named override** (`notSheet`, added in review): a spell from a magic item or Spell Scroll has its own save DC (SRD 42079, 43098), and a multiclass, species or feat spell another ability's. `notSheet: "item" | "second ability"` on `save`, `effect` and `heal` uses the typed `dc` or `mod` and says so; without it a typed number is still not trusted.

## 2. What changes

| Part | SRD | Change |
|---|---|---|
| Spell save DC, spellcasting modifier and ability | "Spell save DC = 8 + your spellcasting ability modifier + your Proficiency Bonus" (class Spellcasting features); Innate Sorcery "The spell save DC of your Sorcerer spells increases by 1" (14596) | `Combatant.spellDc`, `spellMod`, `spellAbility`. `save` (`dc` now optional) uses `spellDc` for a spell `by` casts and for Channel Divinity; `effect` (`dc`, Heroism's `mod`), `heal` (`mod`), `smite` (`dc`) and Dispel Magic's check (`ability`) read them too. Innate Sorcery adds its 1 to a sheet DC by itself. A feature's own DC is computed from `prof` and `checks`: Stunning Strike (8 + WIS + PB), Breath Weapon (8 + CON + PB), Intimidating Presence (8 + STR + PB) |
| Level | Rage Damage "as shown in the Rage Damage column" (4972); Bardic Inspiration die (5274) | `effect` Rage and `inspire` read `Combatant.level`; a typed `level` the sheet contradicts is refused; `inspire`'s `level` is optional |
| A known spell's numbers | Fireball "8d6 Fire damage ... increases by 1d6 for each spell slot level above 3" | `save` with a `source` the table knows refuses `damage`, and an `ability`, `half`, `conditions`, `repeat`, `until`, `rounds` or `hurtEnds` that isn't the table's (a running Moonbeam too). `damage` refuses Magic Missile with typed dice and a save spell by name; `heal` refuses a table heal named in `source` with typed dice. The one fallback: a cantrip whose caster has no `level` takes one to four of its own die |
| The named override | Potent Spellcasting (7577, 9247), Empowered Evocation (19458), Elemental Affinity (15823), Overchannel (19463) | The SRD needs no "monster's version" of a table spell (a 2024 stat block's own spell-like action has its own name and goes through the generic route; an item casts at a level). What it does need is a class feature adding to a table spell's damage: `save` `boost` ("Empowered Evocation", "Elemental Affinity": the trait, + `spellMod` on the damage roll; "Overchannel": the trait, a level 1 to 5 slot, the dice at their maximum). Potent Spellcasting (the trait) adds `spellMod` to a table cantrip by itself |
| Features that only did bookkeeping | Second Wind (10593), Divine Spark (7522), Turn Undead (7533), Sear Undead (7557), Breath Weapon (19667), Adrenaline Rush (19921), Wholeness of Body (11321), Tireless (13048), Dark One's Blessing (17257), Intimidating Presence (5193), Hurl Through Hell (17290) | `fixed.ts`: `FEATURE_SAVES` and `FEATURE_HEALS`. `save` by `source` fills the ability, DC, dice, conditions, duration and the creature type (Turn Undead: Undead only; Sear Undead by the trait); `heal` by `source` fills the dice (and temporary HP). `Combatant.breath` is a Dragonborn's damage type |
| Monster hit riders | Wolf Bite "If the target is a Medium or smaller creature, it has the Prone condition" (60311); Pack Tactics (60236); Bloodied Fury (boar) | `Attack.riders`: conditions on a hit, a size limit, a save first, a grapple's escape DC, how long, a charge (`attack` `charged: true`: the straight 20 feet are the model's to say), extra damage, other dice against a Bloodied target or on a charge. `riders.ts` applies them on a hit and on a held hit's landing. `Beast.traits`: Wild Shape and a spell's form take the Beast's traits. New trait read: Bloodied Fury. The Beast tables are filled from the SRD text by `scripts/beast-riders.py`, which also checks them (`test/c22-riders.test.ts` holds the result) |
| Healing spells | Mass Heal (28879), Power Word Heal (29630), Regenerate (30127), Goodberry (27619) | `HEALS`: Mass Heal (700 HP shared with `split`, ends Blinded, Deafened, Poisoned), Power Word Heal (all HP, ends Charmed, Frightened, Paralyzed, Poisoned, Stunned), Regenerate (4d8+15, then `Lasting.mend`: 1 HP at the start of each of its turns for an hour), a Goodberry's berry (1 HP, the eater's Bonus Action) |

## 3. Files

| File | What |
|---|---|
| `src/sheet.ts` (new) | `sheetDc`, `sheetMod`, `sheetLevel`, `abilityDc` |
| `src/fixed.ts` (new) | `FEATURE_SAVES`, `FEATURE_HEALS`, `fixSave` (features, the table spells' refusals, the DC, `boost`), `fixHeal` |
| `src/riders.ts` (new) | `Rider`'s application: `hitRiders`, `riderDice` |
| `src/types.ts` | `Rider`, `Attack.riders`, `Combatant.spellDc`, `spellMod`, `spellAbility`, `breath`, `Lasting.mend`, `PendingHit.charged` |
| `src/saves.ts`, `heal.ts`, `lasting.ts`, `smite.ts`, `inspiration.ts`, `cast.ts`, `act.ts`, `direct.ts` | call the above (a few lines each) |
| `src/attack.ts`, `pending.ts`, `turns.ts` | one or two lines each: riders, Bloodied Fury, `mend` |
| `src/beasts.ts`, `beasts-high.ts`, `wildshape.ts`, `forms.ts`, `traits.ts` | `traits`, `riders` |
| `scripts/beast-riders.py` | fills and checks the Beast tables against the SRD text |
| `playtest/` | sheet numbers on the party, moves and PATHS for the new rules |

## 4. Judgement calls (Q100 onward in `docs/completion.md`)

1. A typed DC or modifier the sheet contradicts is replaced and noted, not refused (the task's "wins"); a typed level or dice is refused.
2. A missing sheet value falls back to the typed one, in the rule's shape (the library's fields are opt-in everywhere else).
3. `level` is one number: a multiclass character's class features read the character level (as Brutal Strike, Indomitable and Deflect Attacks already do).
4. No `spellAttack` field: an attack's `toHit` is already the sheet's.
5. A feature's DC (Stunning Strike, Breath Weapon) is computed from `prof` and `checks` when both are there.
6. Turn Undead refuses a target whose `type` is set and isn't Undead; an unset type passes (as Hold Person's Humanoid check does).
7. A table spell takes no typed dice at all; the class features that add to one are `boost` and a trait.
8. Aura of Vitality isn't in SRD 5.2.1 (the evaluation lists it): not built.
9. A rider's size limit passes a target with no `size`; "from one of two claws" isn't counted.
10. The Beast tables carry only the traits a rule reads (Pack Tactics, Bloodied Fury, Nimble Escape); Flyby, Agile and the senses are positions or narration.
11. A charge is the model's `charged: true`.
12. Overchannel's later Necrotic backlash is told, not rolled.
13. Mass Heal's shares are the model's `split`; the tool holds the 700.

## 5. Simplifications (`ponytail:` in the code)

- One `level` for every class's features; per-class levels when an app maps a multiclass sheet.
- Innate Sorcery's +1 is added to every spell's sheet DC, not only Sorcerer spells.
- Overchannel's backlash and its count of uses are the model's.
- A grapple "from one of two claws" isn't limited to two.
- A swallow (Giant Frog, Giant Toad) and a Recharge save action of a Beast (Web, Constrict) stay generic.

## 6. Verification

`npx tsc --noEmit`, `npm test`, `npm run build`, `npm run playtest -- 1500 400 351000`.

## 7. Done differently

- `Attack.advHurt` was added: the check script found "with Advantage if the target doesn't have all its Hit Points" on three Beasts' Bites (the sharks, the Piranha), which no rider shape held.
- A refusal for typed dice (`heal`) or a claimed level (`inspire`) gives way to any other refusal the call would get (not its turn, can't act, the wrong target): Q113.
- `damage` with `source: "Magic Missile"` still takes `1d4+1` Force typed (a trap's or a wand's darts with no `by`); any other dice are refused.
- The refusals for a missing DC keep their old wording ("needs the caster's spell save DC (dc)") and add the sheet field after it.
- `scripts/beast-riders.py` is not run by `npm test` (the SRD text isn't in the repository): the tests pin its counts (30 attacks with riders, 9 Pack Tactics) and several rows.
- The playtest has no Regenerate, Mass Heal or Power Word Heal path: the party has no slot of level 7 or 9. The unit tests run them.

## 8. Review of 99cad7e (changes required)

1. `notSheet` (above): `sheetDc` and `sheetMod` take it; `sheet.ts` carries the `ponytail:` note for the one spellcasting ability.
2. `damage` refuses a `source` that names a `FEATURE_SAVES` feature or a spell attack (`ATTACK_SPELLS`, or a `spell` attack on the caster's sheet). The legitimate routes: a trap or hazard under its own name; a stat block's own action of that name, on a creature with it in `recharge` or (with a `cr`) in `uses` (`ownAction`, which `save` uses too).
3. Sear Undead with no WIS on the sheet is refused naming `checks.wis`, or takes typed `1d8` to `5d8`.
4. A feature refuses `level` (it spent a spell slot and left Channel Divinity untouched).
5. Also: a Breath Weapon with no `breath` takes only acid, cold, fire, lightning or poison; Aura of Protection says when a typed `mod` isn't used.
6. Not taken: Empowered Evocation's school and Elemental Affinity's type (no school or ancestry in the tables: Q111); a Giant Spider's Web resolving as the spell (the save table is read by name in `saves.ts`, C21's file); a rider's grapple outliving its form; per-class levels (Q102: a Fighter 2 / Wizard 5's Second Wind reads level 7); `notSheet` on `smite`.

## 9. Merged with C21 (origin/main bfcf8e7)

Both batches' behaviour is kept; `test/c21-c22.test.ts` runs the crossings.

- A hit the tool holds by itself (C21) carries its stat block's riders (C22): `pending.ts` applies `hitRiders` after `followHit` when the hit lands (by `react`, or by `startTurn`), with `PendingHit.charged`; a reaction that turns it into a miss applies none (Graze's damage still lands).
- A Cleave offer replaces the mastery text as before, and with it a rider's (a weapon with Cleave has no stat block rider).
- Thrown gear and Quivering Palm keep C21's own DC: `fixSave` asks for no `dc` and doesn't read `spellDc` for them, and refuses `notSheet` there.
- An attack cantrip rolls its caster's level's dice (C21); `damage` under its name is refused (C22).
- The playtest: C22's sheet levels made Rage and Bardic Inspiration succeed more often, which starved two paths (Lay on Hands' cure; a Short Rest's return with `back` unset): each has a move of its own now. Nothing was removed from `PATHS`.
- Coverage recounted from the rows: 365 tool, 138 generic, 108 app, 666 rows, 298 run.

