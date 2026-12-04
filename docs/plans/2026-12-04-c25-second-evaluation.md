# C25: the second evaluation's findings

Source: `docs/evaluation-2026-12-04-second.md` (c6a2f89), and one note from C24's review. Base: a6d23c6, 919 tests, tool definitions 44,990 of 45,000 characters.

Each step: reproduce (a test seen failing), fix, commit. New tests go in `test/c25-*.test.ts`; no existing test file is overwritten.

## Steps

1. **A feature needs its owner** (finding 1; `src/owns.ts`, `test/c25-owns.test.ts`).
   - `owns(c, feature)`: a `uses` entry of that name, the trait, or a class level that grants it (a table of the SRD's class and subclass features and their levels, read from `levels`). `lacks` is the refusal, and it names the three ways to map it.
   - Asked at every place a feature was spent "when by lists it" and never checked: `extraAction` (Action Surge: `economy.ts`, `attack.ts`), `effect` Rage, Reckless Attack, Aura of Protection, `heal` Second Wind, Lay on Hands, Divine Spark, Channel Divinity, Wholeness of Body, Tireless, Dark One's Blessing, Adrenaline Rush, `save` Turn Undead, Divine Spark, Channel Divinity, Intimidating Presence, Hurl Through Hell, Breath Weapon (or `breath`), Stunning Strike (or `focus`), `inspire` Bardic Inspiration, and whatever else the sweep finds (listed in the commit).
   - Stunning Strike on a tracked turn follows a hit of its user's on that target this turn (`Turn.hitters`, now kept for every hit).
   - Once-a-rest features with no `uses` entry are held to once on `Combatant.spent` (a Long Rest clears it, as C23b's `once`): Magical Cunning, Persistent Rage, Wild Resurgence's slot trade, Uncanny Metabolism, Stroke of Luck, Boon of Fate (this changes Q32).
   - An action refusal names Action Surge only to a creature that owns it.
   - `auditScene`: a trait-held feature with uses and no entry is listed; the once-a-rest ones need nothing more.
2. **A stat block's spell in its Multiattack or as a legendary action** (finding 2; `test/c25-dragon.test.ts`). `Combatant.replaceSpells` (`{ name, level? }[]`: "It can replace one attack with a use of Spellcasting to cast Scorching Ray (level 3 version)"). `takeMagic`, the one place a casting's action passes, counts one attack of the Attack action instead, once a turn; `castSlot` spends nothing at that version; the version's level is the call's default. A `uses` entry with `replaces` does the same for an X/Day spell. A beam spell as a legendary action: one legendary action for all its rays (`Turn.rays`). `StatAction.replaces` for the other SRD wordings ("replace one attack with a use of Vortex"). A test maps the SRD Adult Red Dragon in full and audits clean.
3. **`act` and concentration** (finding 3; `src/srd-conc.ts`, `test/c25-conc.test.ts`): the SRD spells whose Duration is Concentration, from the SRD text (a script in `scripts/`), with the slot level from which one stops needing it (Bestow Curse, Major Image). `act` records the concentration (the earlier one ends), as `effect` does.
4. **`free: true` says nothing paid** (finding 4): the result's text ends with it; refusals stop naming `free`.
5. **Command and the like** (finding 5): a failure's "on its next turn" is a lasting marker that `turn` reports at the victim's turn and that ends with that turn.
6. **Attack spells by name** (finding 6): with no sheet entry, the attack is built from `spellMod` and `prof` and the table's dice.
7. **Smaller points** (finding 7): `help` on "constructor" (and every name lookup in `src` checked for the same shape); Hex on the lowest slot there is; `smite` without `level`; Stabilize is WIS (Medicine); Indomitable back after a Long Rest from the Fighter level; True Resurrection; Lay on Hands on a creature with nothing to heal; the `status` line. Legendary Resistance's default and `fightOver` are answered from the SRD if kept.
8. **Near-miss of real words** (C24 review): the real-words exemption only at distance 2.
9. **Playtest** moves for what is new; **docs**: coverage rows (mixed Multiattack, legendary spell attacks, Magical Cunning), completion.md (C25 row, Q169 on), README, design.md roadmap, STATUS.md.

## Budget

The tool definitions stay at or under 45,000 characters: every added word in `brief.ts` is paid for by a shorter line elsewhere; `help` keeps the full text.

## Existing tests changed

Kept as a list in the commits and the report: each is a fixture that used a feature its creature had no claim to (it gains the trait, the class level or the uses entry), or a text that named `free` or Action Surge.

## Simplifications (`ponytail:` in the code)

- The class table is the SRD's twelve classes and their one subclass each: a class level grants its SRD subclass's features too.
- Stunning Strike's hit is any hit of the Monk's on the target this turn (the sheet has no Monk-weapon flag), checked on tracked turns.
- One replaced attack a turn; which stat block action a legendary action is, is still the call's word.
- `act` records concentration and no effect on any creature: what the spell does stays the model's narration.

## As built (2026-12-04)

- Step 1 as planned, with two additions: Turn Undead and Divine Spark are also a Channel Divinity `uses` entry's or trait's on a sheet with no `levels` (the common Cleric mapping; with `levels`, Cleric 2), and `Turn.hitters` is kept only against Multiattack Defense and for a creature that could use Stunning Strike (its turn object is otherwise as before). Shield as a reaction needs `slots`, the trait or a `uses` entry. Intimidating Presence and Hurl Through Hell pay a Rage use or a Pact slot after their one use.
- Step 2 differs in its data: `Combatant.swaps` (`string[]`: a spell, a stat action, or "Spellcasting") and `Combatant.versions` (`{ "scorching ray": 3 }`) in place of `replaceSpells`, because a version's level is the spell's on the stat block, in its Multiattack and as a legendary action alike. `takeMagic` and `actionPay` count the swap as one attack, once a turn; `castSlot` says so. A legendary beam spell's rays are `Turn.rays` on the turn it follows.
- Step 3: `act` records; nothing is refused but a slot below the spell's level.
- Step 4: the note is on castings (`castSlot`); the off-turn refusal no longer names `free`. No reason string is required (Q179).
- Step 5: Command only (the one table spell whose failure is "on its next turn"); Grovel's Prone is given at that turn's start.
- Step 6: `builtAttack`; Chromatic Orb and Sorcerous Burst keep needing the entry. Spiritual Weapon is marked a melee spell attack.
- Step 7: all but Legendary Resistance's default, which stays (Q182: the SRD's "can choose"); `fightOver` is a note in the result, not a refusal (Q183: the scene has no sides).
- Step 8 as planned.
- Playtest: the Dragon's `swaps`, moves and six paths for the new rules; a targeted move for an item's own DC and likelier odds for "Animal Shapes again", which the shifted seeds no longer reached within the gate's 400 fights.
- Tool definitions: 44,988 characters.

## Review fixes (2026-12-04, `test/c25-review.test.ts`)

- One swap a turn is one rule in one place (`economy.ts` `takeSwap`), used by a spell (`takeMagic`), a stat action (`actionPay`) and a uses or recharge entry's `replaces` (`saves.ts`). Before, only the spell path held it.
- `swaps` entries may be objects: `{ name, attacks: 2 }` (the Young Brass Dragon's Sleep Breath, the only "replace two attacks" in the SRD) needs two attacks left and takes both; `{ name, any: true }` (the Guardian Naga's Poisonous Spittle, the only "replace any attack") has no one-a-turn limit.
- A readied concentration spell cast through `act` records its concentration at release (`cast.ts` `castPlain`).
- Stunning Strike and Quivering Palm need `by` (`fixed.ts`); Stunning Strike needs a `focus` pool, spends 1 and is once a turn; `auditScene` asks for `focus` on a sheet with the trait.
- Existing tests changed: `features.test.ts` (Tomas has `focus`; the no-`by` Stunning Strike is now the refusal; the two-strikes test clears the once-a-turn mark), `economy.test.ts` (`focus`), `c24-audit.test.ts` (Stunning Strike with no pool is refused, not free), `c25-dragon.test.ts` (a second Tail Sweep is refused as the second swap).
- Not taken: the optional points (a stat block caster with `uses` and no `slots`, `levels` key case, Magical Cunning by level, Enlarge/Reduce through `act`, Grovel's wording on a Prone-immune creature).
