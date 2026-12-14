# Coverage: the 12 classes and their SRD subclasses

Part of the [coverage table](index.md): the status key is there. Every feature that touches a fight or a rest has a row; features that are only narration, travel or downtime share one row per class. "The sheet's" means the app maps the finished number into the Scene (`ac`, `toHit`, damage dice, `saves`). `[run]`: confirmed by running the handler through `dndTools`. Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).

Shared by every class: Ability Score Improvement and Epic Boon are feats (see [species-feats.md](species-feats.md)); a subclass's always-prepared spells are spells (see [spells.md](spells.md)); Spellcasting's slots are `slots` (spent by the casting tools, restored by `rest`), its preparation, components and focus are the app's.

## Barbarian

| Rule | SRD line | Status | How |
|---|---|---|---|
| Rage: Resistance, damage, STR Advantage, no spells, uses | 4697 | `tool` | `effect` `name: "Rage"`, `level`; a `uses` entry "Rage" is spent [run] |
| Rage's clock: ends unless extended each turn | 4697 | `tool` | `turn` ends it; an attack roll, a forced save or `effect` Rage again (Bonus Action) extends it [run] |
| Rage ends when donning Heavy armor | 4697 | `app` | armor changes are the app's |
| Unarmored Defense | 4996 | `app` | the sheet's `ac` |
| Weapon Mastery | 5001 | `tool` | `attacks[].mastery`; see equipment.md |
| Danger Sense | 5012 | `tool` | trait: Advantage on DEX saves unless Incapacitated [run] |
| Reckless Attack | 5019 | `tool` | `effect` `name: "Reckless Attack"`: Advantage against it and on its attack rolls using Strength (its `ability`; a Finesse weapon uses the higher of STR and DEX; fixed in C13) [run] |
| Primal Knowledge | 5041 | `tool` | `check` with `ability: "str"` and the skill: the tool moves the skill's proficiency onto Strength (C20); choosing it while raging is the model's [run] |
| Extra Attack | 5060 | `tool` | `attacksPerAction: 2` [run] |
| Fast Movement, Instinctive Pounce | 5065 | `excluded` | distances |
| Feral Instinct | 5070 | `tool` | trait: Advantage on `initiative` |
| Brutal Strike (forgo Advantage for 1d10, Forceful or Hamstring Blow) | 5079 | `tool` | `attack` `brutal` (`forceful`, `hamstring`) with Reckless Attack: Advantage given up, +1d10, once a turn; the push and Speed are said, the app's to move [run] |
| Relentless Rage | 5098 | `tool` | trait: CON save DC 10 (+5 each use) leaves twice its level in HP [run] |
| Improved Brutal Strike (Staggering, Sundering Blow; 2d10 at 17) | 5110 | `tool` | `attack` `brutal` (`staggering`, `sundering`), two from level 17 with 2d10 [run] |
| Persistent Rage: regain all Rages at Initiative | 5124 | `tool` | `regain` `Persistent Rage` (a listed `uses` entry of that name is spent) [run] (C26) its by the trait, a `uses` entry or Barbarian level 15 |
| Persistent Rage: lasts 10 minutes with no extending | 5124 | `tool` | trait: the Rage needs no extending, lasts 10 minutes, ends when Unconscious [run] |
| Indomitable Might (a STR check's or STR save's total at least the STR score) | 5142 | `tool` | the trait and `scores.str`: `check` and `save` raise the total to the score, and spend no die on a roll it already passes [run] |
| Primal Champion | 5158 | `app` | the sheet's numbers |
| Berserker: Frenzy | 5171 | `tool` | (C23b) trait "Frenzy": the first Strength-based hit of its turn while Rage and Reckless Attack are both on it adds Rage Damage bonus d6s (2, 3 at level 9, 4 at 16) of the attack's type, by itself [run] |
| Berserker: Mindless Rage | 5180 | `tool` | (C23b) trait "Mindless Rage": `effect` `name: "Rage"` gives immunity to Charmed and Frightened for the Rage and ends those on it (Q150) [run] |
| Berserker: Retaliation | 5186 | `tool` | `attack` off its turn: the reaction is spent |
| Berserker: Intimidating Presence | 5193 | `tool` | `save` `source: "Intimidating Presence"`, `by`: WIS against 8 + STR modifier + Proficiency Bonus (`checks.str`, `prof`), Frightened for 10 rounds with a save at each turn's end; a `uses` entry of that name is spent; typed conditions or a duration that differ are refused (C22) (C30) it takes the Bonus Action [run] |

## Bard

| Rule | SRD line | Status | How |
|---|---|---|---|
| Bardic Inspiration | 5274 | `tool` | `inspire` (die by Bard level, a use, the Bonus Action); `inspired` on a failed roll adds it [run] |
| Expertise, Jack of All Trades | 5854 | `tool` | Expertise: the sheet's `skills`. (C28) Jack of All Trades: `check` adds half `prof` to a check with a skill the creature lacks (the trait, or Bard level 2); `checks` is the plain modifier, so DCs, Initiative and the counts built on it (Bardic Inspiration's uses) leave it out [run] |
| Font of Inspiration: uses back on a Short Rest | 5887 | `tool` | `uses` entry with `back: "short"` |
| Font of Inspiration: a spell slot for a use | 5887 | `tool` | `regain` `Font of Inspiration` with `level` [run] (C26) its by the trait, a `uses` entry or Bard level 5 |
| Countercharm (reaction: reroll a failed save against Charmed or Frightened with Advantage) | 5894 | `tool` | `save` `countercharm` (the Bard) with `conditions` naming Charmed or Frightened: the first failure is rerolled with Advantage, one a call [run] |
| Magical Secrets, Words of Creation | 5900 | `app` | spell lists |
| Superior Inspiration (two uses back at Initiative) | 6097 | `tool` | trait: `initiative` brings the "Bardic Inspiration" `uses` entry up to two [run] |
| Lore: Cutting Words (reaction: subtract the die from an attack roll, check or damage roll) | 6727 | `tool` | `attack` `cuttingWords` (`cutDamage` for the damage), `check` `cuttingWords` [run] |
| Lore: Peerless Skill (own die on a failed check or attack roll) | 6847 | `tool` | `check` or `attack` `peerless`: spent only if it succeeds [run] |
| Lore: Bonus Proficiencies, Magical Discoveries | 6817 | `app` | the sheet |

## Cleric

| Rule | SRD line | Status | How |
|---|---|---|---|
| Divine Order (Protector, Thaumaturge) | 7487 | `app` | the sheet |
| Channel Divinity: uses | 7499 | `tool` | `uses` entry "Channel Divinity", spent by Turn Undead, Divine Spark, or `source: "Channel Divinity"` [run] |
| Channel Divinity: Turn Undead | 7533 | `tool` | `save` `source: "Turn Undead"`, `by`: the tool fills WIS, the Cleric's `spellDc`, Frightened and Incapacitated for 10 rounds until damage, and refuses a target whose `type` isn't Undead and typed conditions or a duration that differ (C22); ends when the Cleric can't act [run] |
| Channel Divinity: Divine Spark | 7522 | `tool` | `heal` or `save` with `source: "Divine Spark"`, `by`: 1d8 (2d8 at Cleric level 7, 3d8 at 13, 4d8 at 18) plus the WIS modifier from the sheet, the save CON against `spellDc` for half, Radiant or Necrotic (`damageType`); typed dice that differ are refused (C22). The Magic action, one creature, not the Cleric [run] |
| Sear Undead | 7557 | `tool` | trait "Sear Undead": a failed Turn Undead save also takes WIS modifier d8s of Radiant damage, rolled once, and the turning stays (C22) [run] |
| Blessed Strikes: Divine Strike | 7573 | `tool` | (C23b) trait "Divine Strike": once on each of its turns a weapon hit adds 1d8 Radiant, or Necrotic with `attack` `strikeType`; another type is refused [run] |
| Blessed Strikes: Potent Spellcasting | 7577 | `tool` | trait "Potent Spellcasting": `save` adds the caster's `spellMod` to a table cantrip's damage (C22) [run]; an attack cantrip's damage is the sheet's `Attack` |
| Divine Intervention | 7628 | `tool` | (C23b) the spell's own tool with `free: "Divine Intervention"`: a spell of level 5 or lower, (C28) the Magic action whatever the spell's own casting time, once a Long Rest (a `uses` entry, or the trait and `spent`); that it is a Cleric spell is the model's. Level 20's Wish is narration [run] |
| Improved Blessed Strikes | 7737 | `tool` | (C23b) Divine Strike's 2d8 at Cleric level 14 (`levels.cleric` or `level`) or with the trait; Potent Spellcasting's temporary HP is `heal` `source: "Improved Blessed Strikes"` (twice its WIS modifier) [run] |
| Greater Divine Intervention | 7752 | `app` | Wish is the DM's |
| Life: Disciple of Life (2 + slot level more HP) | 8377 | `tool` | trait: `heal` with a table spell and its slot (not `free`) adds 2 + level [run] |
| Life: Preserve Life (5 x level HP shared, no one above half) | 8417 | `tool` | `heal` `spell: "Preserve Life"` with `split` [run] |
| Life: Blessed Healer | 8427 | `tool` | (C23b) trait "Blessed Healer": a slot's healing spell cast on another heals the caster 2 + the slot's level, in the same `heal` call [run] |
| Life: Supreme Healing (dice at their maximum) | 8434 | `tool` | trait: `heal` takes a spell's or Channel Divinity's dice at their maximum [run] |

## Druid

| Rule | SRD line | Status | How |
|---|---|---|---|
| Druidic, Primal Order, Wild Companion | 9081 | `app` | narration and the sheet |
| Wild Shape | 9110 | `tool` | `wild_shape`: SRD Beasts to CR 1 by level, uses, temporary HP, the Beast's AC and attacks, no spells; `end` or 0 HP ends it [run] |
| Wild Shape: a Beast attack's rider (a Wolf's Prone, a Constrictor Snake's grapple) | 9110 | `tool` | (C23b) the Beast tables carry each attack's rider and `attack` applies it on a hit (built in C22; the row was stale). (C23b) a grapple the form made ends with the form [run] |
| Wild Shape: uses back (one on a Short Rest, all on a Long Rest) | 9110 | `tool` | `rest`; (C28) the form itself ends at a rest only when its hours (half the Druid level) run out, or at the Druid's Long Rest (asleep: Unconscious, so Incapacitated) |
| Wild Resurgence (a slot for a use; a use for a level 1 slot) | 9235 | `tool` | `regain` `Wild Resurgence` (`level`, or `toSlot`) [run] (C26) its by the trait, a `uses` entry or Druid level 5 |
| Elemental Fury: Primal Strike | 9249 | `tool` | (C23b) trait "Primal Strike": once on each of its turns a weapon hit, or a Beast form's in Wild Shape, adds 1d8 (2d8 at Druid level 15) Cold, or Fire, Lightning or Thunder with `strikeType` [run] |
| Elemental Fury: Potent Spellcasting | 9247 | `tool` | trait "Potent Spellcasting", as the Cleric's (C22) |
| Beast Spells (casting in Wild Shape, level 18) | 9265 | `tool` | `wild.level` 18: the form doesn't bar spells; a costly or consumed Material component is the app's to refuse [run] |
| Archdruid | 9276 | `tool` | trait "Evergreen Wild Shape": `initiative` gives one `wild` use back when none is left [run]; Nature Magician as Wild Resurgence |
| Land: Land's Aid | 10235 | `tool` | (C23b) `save` `source: "Land's Aid"`, `by`: a Wild Shape use and the Magic action, CON save at its spell save DC, 2d6 Necrotic (3d6 at Druid level 10, 4d6 at 14), half on a success; `heal` `source: "Land's Aid"` heals one creature the same dice [run] |
| Land: Natural Recovery | 10248 | `tool` | (C23b) `rest` (short) `recover`: the trait, slot levels adding to half the Druid level rounded up, none of level 6 or higher, once a Long Rest; `free: "Natural Recovery"` casts a spell with no slot once a Long Rest (that it is a Circle Spell is the model's) [run] |
| Land: Nature's Ward | 10265 | `app` | `immune` and `resist` on the sheet |
| Land: Nature's Sanctuary | 10297 | `tool` | (C23b) `effect` `name: "Nature's Sanctuary"` with `targets` (those in the cube: positions) and `damageType`: the trait, a Wild Shape use, Half Cover and Resistance to its land's type (arid Fire, polar Cold, temperate Lightning, tropical Poison; another refused) for 1 minute [run] |

## Fighter

| Rule | SRD line | Status | How |
|---|---|---|---|
| Fighting Style | 10366 | `app` | see species-feats.md (Archery, Defense, Great Weapon Fighting, Two-Weapon Fighting) |
| Second Wind | 10593 | `tool` | `heal` `source: "Second Wind"` with `by` and no dice: 1d10 + the sheet's `level`; typed dice that differ are refused, and with no `level` on the sheet only `1d10+N` (N 1 to 20) is taken (C22). The Bonus Action and a use (one back on a Short Rest: `back: "short-one"`) [run]; with `back` unset, the entry named "Second Wind" (as "Rage", "Channel Divinity"; all of "Action Surge", "Stroke of Luck", "Adrenaline Rush") comes back as its feature says (C21) |
| Weapon Mastery | 10614 | `tool` | `attacks[].mastery` |
| Action Surge | 10625 | `tool` | `extraAction: true`: one more action, never a second Magic action; a `uses` entry is spent [run] |
| Tactical Mind (1d10 on a failed check for a Second Wind use) | 10634 | `tool` | `check` `tacticalMind` [run] |
| Extra Attack, Two and Three Extra Attacks | 10654 | `tool` | `attacksPerAction` 2, 3, 4 [run] |
| Tactical Shift | 10659 | `excluded` | distances |
| Indomitable | 10665 | `tool` | `indomitable` on `save` and `death_save`: reroll with the Fighter level added, a use spent [run]; refused for a creature with no `indomitable` or no `level`, and one with none left is told no reroll was made (C21) |
| Tactical Master (Push, Sap or Slow in place of the weapon's mastery) | 10675 | `app` | a second `attacks` entry with that mastery |
| Studied Attacks (a miss gives Advantage on the next attack on that creature) | 10685 | `tool` | trait: a missed `attack` gives Advantage on the next one on that creature [run] |
| Champion: Improved Critical | 10711 | `tool` | trait: a 19 is a Critical Hit [run] |
| Champion: Remarkable Athlete | 10717 | `tool` | trait: Advantage on `initiative` and Strength (Athletics) `check`s [run]; the movement after a crit is the app's |
| Champion: Additional Fighting Style | 10725 | `app` | the sheet |
| Champion: Heroic Warrior | 10729 | `tool` | (C23b) trait "Heroic Warrior": `turn` gives Heroic Inspiration at the start of its turn when it has none [run] |
| Champion: Superior Critical | 10734 | `tool` | trait: an 18 is a Critical Hit |
| Champion: Survivor, Defy Death (Advantage; 18-20 counts as a 20) | 10740 | `tool` | the trait "Survivor": `death_save` rolls with Advantage and an 18 or 19 on the d20 is a 20 [run] |
| Champion: Survivor, Heroic Rally | 10740 | `tool` | the trait "Survivor": `turn` heals 5 + `checks.con` at the start of a Bloodied turn with at least 1 HP [run] |

## Monk

| Rule | SRD line | Status | How |
|---|---|---|---|
| Martial Arts: the Bonus Action Unarmed Strike | 11071 | `tool` | `attack` or `grapple` with `martialArts`; refused in armor or with a Shield [run] |
| Martial Arts: the die, DEX for attacks | 11071 | `app` | the sheet's attack entry; the grapple DC uses DEX when better |
| Unarmored Defense | 11073 | `app` | the sheet's `ac` |
| Monk's Focus: Flurry of Blows | 11126 | `tool` | `focus` `use: "flurry"`, then `attack` with `flurry` (two, three at level 10) [run] |
| Monk's Focus: Patient Defense | 11128 | `tool` | `focus` `use: "patient_defense"`; `spend` adds Dodge (and temporary HP at level 10) [run] |
| Monk's Focus: Step of the Wind | 11133 | `tool` | `focus` `use: "step_of_the_wind"`: the point and the Bonus Action; the movement is narration |
| Focus Points back on a rest | 11109 | `tool` | `rest`, Short or Long |
| Unarmored Movement, Acrobatic Movement | 11139 | `excluded` | distances |
| Uncanny Metabolism (all Focus and HP back at Initiative) | 11146 | `tool` | `regain` `Uncanny Metabolism` [run] (C26) its by the trait, a `uses` entry or Monk level 2 |
| Deflect Attacks | 11154 | `tool` | `attack` holds the hit by itself (the trait, its Reaction unspent, the damage type before level 13), then `react` `reaction: "Deflect Attacks"`: 1d10 + DEX + level off [run] |
| Deflect Attacks: the redirect (1 Focus Point, a DEX save) | 11154 | `tool` | `react` `redirect` (a creature): when the damage fell to 0 the tool spends the Focus Point, rolls the DEX save against 8 + WIS + Proficiency Bonus and two Martial Arts dice + DEX of the attack's type [run] |
| Slow Fall | 11190 | `tool` | `damage` `fall` with `slowFall` [run] |
| Stunning Strike | 11201 | `tool` | `save` `source: "Stunning Strike"`, `by`: a Focus Point, once a turn, Stunned or the success's rider; the DC is 8 + WIS + Proficiency Bonus from the sheet when it has both (C22) [run] (C26) once a turn on any creature's turn (an Opportunity Attack's hit), not only the Monk's own |
| Empowered Strikes | 11212 | `app` | the sheet's damage type |
| Evasion | 11218 | `tool` | trait: none on a success, half on a failure (DEX save for half) [run] |
| Heightened Focus | 11234 | `tool` | in `focus` by the Monk's `level` |
| Self-Restoration | 11252 | `tool` | (C23b) `end` with `what` Charmed, Frightened or Poisoned on a creature with the trait: no action, at its turn's end, once a turn [run] |
| Deflect Energy | 11261 | `tool` | `react`: any damage type at level 13 |
| Disciplined Survivor (reroll a failed save for 1 Focus Point) | 11267 | `tool` | `save` `survivor`: 1 Focus Point, a failure rerolled [run]; a death save's reroll is the app's |
| Perfect Focus | 11274 | `tool` | trait: `initiative` brings `focus.left` up to 4 when it is 3 or lower [run] |
| Superior Defense | 11279 | `tool` | (C23b) `effect` `name: "Superior Defense"`: the trait, 3 Focus Points, Resistance to all damage but Force for 1 minute or until Incapacitated [run] |
| Body and Mind | 11292 | `app` | the sheet |
| Open Hand: Open Hand Technique | 11310 | `tool` | (C23b) after a Flurry of Blows strike hits (`attack` `flurry: true`; `Turn.flurried`), one effect for each hit: `save` `source: "Open Hand Technique: Topple"` (DEX, Prone) or `": Push"` (STR; the 15 feet is positions) at 8 + WIS + Proficiency Bonus, or `effect` `name: "Addle"` (no Opportunity Attacks). [run] |
| Open Hand: Wholeness of Body | 11321 | `tool` | `heal` `source: "Wholeness of Body"`, `by`: the Martial Arts die by `level` plus the WIS modifier, at least 1 (C22); a `uses` entry is spent [run]; (C30) it takes the Bonus Action |
| Open Hand: Fleet Step | 11332 | `excluded` | distances |
| Open Hand: Quivering Palm | 11337 | `tool` | trait: `focus` `use: "quivering_palm"` with `target` after an Unarmed Strike's hit spends 4 Focus Points; `save` `source: "Quivering Palm"` with `by` ends it (one attack, the Monk's DC, 10d12 Force, half on a success); `end` for a harmless end. Its days aren't counted [run] |

## Paladin

| Rule | SRD line | Status | How |
|---|---|---|---|
| Lay On Hands | 11409 | `tool` | `heal` `source: "Lay on Hands"`, `amount` from the pool, the Bonus Action; `cure: "Poisoned"` for 5 [run] |
| Weapon Mastery, Fighting Style | 11893 | `app` | `attacks[].mastery`; see species-feats.md |
| Paladin's Smite | 11921 | `tool` | `smite` `spell: "Divine Smite"`: a `uses` entry "Divine Smite" pays before a slot [run] |
| Channel Divinity: Divine Sense | 11932 | `app` | narration; the use is `uses` |
| Extra Attack | 11980 | `tool` | `attacksPerAction: 2` [run] |
| Faithful Steed | 11985 | `app` | the steed is a combatant of the app's |
| Aura of Protection | 11992 | `tool` | `effect` `name: "Aura of Protection"`, its CHA modifier (`checks.cha`, never `spellMod`: C28), `targets` (who is within 10 ft is the app's); off while the Paladin can't act [run] |
| Abjure Foes | 12060 | `tool` | (C23b) `save` `source: "Abjure Foes"`, `by`: the trait, a Channel Divinity use, the Magic action, up to its CHA modifier of creatures, WIS save at its spell save DC, Frightened for 1 minute or until it takes damage; "one of move, action or Bonus Action" is in the text for the model [run] |
| Aura of Courage | 12012 | `tool` | (C23b) trait "Aura of Courage": `effect` `name: "Aura of Protection"` gives its bearers immunity to Frightened too (who is in the aura is the model's `targets`; Q150); (C28) a Frightened ally in it is unaffected while there and Frightened again when the aura ends on it [run] |
| Radiant Strikes | 12018 | `tool` | (C23b) trait "Radiant Strikes": every hit with a Melee weapon or Unarmed Strike adds 1d8 Radiant, by itself [run] |
| Restoring Touch (Lay On Hands removes Blinded, Charmed, Deafened, Frightened, Paralyzed, Stunned) | 12025 | `tool` | trait: `heal` Lay on Hands `cure` takes them, 5 points each [run] |
| Aura Expansion | 12035 | `excluded` | distances |
| Devotion: Sacred Weapon | 12394 | `tool` | (C23b) `effect` `name: "Sacred Weapon"` with `weapon`: the trait, a Channel Divinity use, its CHA modifier (at least +1) on that Melee weapon's attack rolls for 10 minutes. Not applied: dealing Radiant instead of the weapon's type (the weapon's type stays: Q156) [run] |
| Devotion: Aura of Devotion | 12409 | `tool` | (C23b) trait "Aura of Devotion": `effect` `name: "Aura of Protection"` gives its bearers immunity to Charmed too (Q150); (C28) a Charmed ally in it is unaffected while there and Charmed again when the aura ends on it [run] |
| Devotion: Smite of Protection | 12416 | `tool` | (C23b) trait "Smite of Protection": `smite` with Divine Smite gives the bearers of its Aura of Protection Half Cover (+2 AC and DEX saves) until the start of its next turn [run] |
| Devotion: Holy Nimbus | 12423 | `tool` | (C23b) `effect` `name: "Holy Nimbus"`: the trait, a Bonus Action, 10 minutes, once a Long Rest (a `uses` entry of its name, or `spent`; restored with a level 5 slot: `free: true`, the slot the table's), Advantage on saves forced by Fiends and Undead; `damage` `source: "Holy Nimbus"`, `by` deals CHA modifier + Proficiency Bonus Radiant to an enemy that starts its turn in the aura (who does is positions) [run] |

## Ranger

| Rule | SRD line | Status | How |
|---|---|---|---|
| Favored Enemy | 12969 | `tool` | `mark` `spell: "Hunter's Mark"`: a `uses` entry "Hunter's Mark" pays before a slot [run] |
| Weapon Mastery, Fighting Style | 12978 | `app` | `attacks[].mastery`; see species-feats.md |
| Deft Explorer, Roving, Expertise, Feral Senses | 12990 | `app` | the sheet; distances |
| Extra Attack | 13028 | `tool` | `attacksPerAction: 2` [run] |
| Tireless: temporary HP | 13048 | `tool` | `heal` `source: "Tireless"`, `by`: 1d8 + the WIS modifier (`checks.wis`) of temporary HP, at least 1 (C22); a `uses` entry is spent [run]; (C30) it takes the Magic action |
| Tireless: Exhaustion -1 on a Short Rest | 13048 | `tool` | trait: a Short Rest (`rest`) lowers Exhaustion by 1 [run] |
| Relentless Hunter (damage can't break Hunter's Mark's concentration) | 13063 | `tool` | trait: damage asks no concentration save for Hunter's Mark [run] |
| Nature's Veil | 13068 | `tool` | (C23b) `effect` `name: "Nature's Veil"`: the trait, a Bonus Action, a use of the `uses` entry, Invisible until the end of its next turn [run] (C26) the result says "until the end of its next turn"; `auditScene` asks for its `uses` entry |
| Precise Hunter (Advantage against the marked creature) | 13077 | `tool` | trait: Advantage on `attack` against its own Hunter's Mark [run] |
| Foe Slayer (Hunter's Mark's die is a d10) | 13091 | `tool` | the trait: `mark` places Hunter's Mark with a d10 [run] |
| Hunter: Colossus Slayer | 13456 | `tool` | `onceDice` with `hurtOnly`: once a turn, only on a creature missing HP [run] |
| Hunter: Horde Breaker | 13461 | `tool` | `attack` `horde` (a weapon attack, on a creature no attack roll of its targeted this turn); the 5 feet between the targets is the app's [run] |
| Hunter: Hunter's Lore | 13442 | `app` | narration |
| Hunter: Defensive Tactics | 13467 | `tool` | (C23b) traits "Escape the Horde" (an Opportunity Attack against it has Disadvantage; a readied attack doesn't) and "Multiattack Defense" (after a creature hits it, that creature's other attack rolls against it this turn have Disadvantage), by themselves [run] |
| Hunter: Superior Hunter's Prey | 13478 | `tool` | (C23b) `damage` `source: "Superior Hunter's Prey"`, `by`: its Hunter's Mark's die and type on a creature other than the marked one, once a turn ("within 30 feet" is positions) [run] |
| Hunter: Superior Hunter's Defense (reaction: Resistance to that damage) | 13485 | `tool` | `react` `Superior Hunter's Defense` (the trait): half the held hit; later damage of the type that turn is the model's [run] |

## Rogue

| Rule | SRD line | Status | How |
|---|---|---|---|
| Sneak Attack | 13564 | `tool` | `sneak` dice: once a turn, Finesse or Ranged, Advantage or `ally: true` [run] |
| Expertise, Thieves' Cant, Slippery Mind | 13557 | `app` | the sheet |
| Weapon Mastery | 13755 | `tool` | `attacks[].mastery` |
| Cunning Action: Hide | 13773 | `tool` | `hide` with `cunning`: the Bonus Action [run] |
| Cunning Action: Dash, Disengage | 13773 | `excluded` | distances |
| Steady Aim | 13788 | `tool` | `effect` `Steady Aim` (trait) on its own turn, gone when the next turn starts; not having moved, and Speed 0 after, are the app's [run] |
| Cunning Strike: Poison, Trip, Withdraw | 13824 | `tool` | `attack` `cunning`: the dice given up and the save rolled [run] |
| Uncanny Dodge | 13838 | `tool` | `attack` holds the hit by itself (the trait, its Reaction unspent), then `react` `reaction: "Uncanny Dodge"`: half [run] |
| Evasion | 13843 | `tool` | trait [run] |
| Reliable Talent | 13798 | `tool` | trait: a proficient check's d20 is at least 10 [run] |
| Improved Cunning Strike | 13856 | `tool` | `cunningAlso` |
| Devious Strikes: Daze, Knock Out, Obscure | 13867 | `tool` | `cunning` `daze`, `knockout`, `obscure` |
| Elusive (no attack roll has Advantage against it) | 13884 | `tool` | the trait on the target: `attack` drops every Advantage unless it is Incapacitated; a Disadvantage stands [run] |
| Stroke of Luck (a failed D20 Test becomes a 20) | 13896 | `tool` | `strokeOfLuck` on `attack`, `check`, `save` and `death_save`: a failure's d20 becomes a 20; the listed use is spent only then [run] |
| Thief: Fast Hands | 13911 | `tool` | (C23b) `act` `action: "Utilize"` or `"Magic"`, `feature: "Fast Hands"`: a Bonus Action; with `skill: "Sleight of Hand"` it rolls the Dexterity check [run] |
| Thief: Second-Story Work | 13921 | `excluded` | distances |
| Thief 9: Supreme Sneak (Stealth Attack keeps Hidden) | 13930 | `tool` | `attack` `cunning: "stealth"` (1d6): the attack leaves "Hidden" when its Sneak Attack pays; ending the turn behind cover is the app's [run] |
| Thief: Use Magic Device | 13938 | `excluded` | magic items |
| Thief: Thief's Reflexes | 13954 | `app` | a second `turn` for it in round 1 |

## Sorcerer

| Rule | SRD line | Status | How |
|---|---|---|---|
| Innate Sorcery | 14596 | `tool` | `effect` `Innate Sorcery` (the trait, or `uses` listing it): a Bonus Action, Advantage on spell attacks, its use spent; the DC + 1 is the model's `dc` [run] |
| Font of Magic | 14611 | `tool` | `font_of_magic`: a slot to points, or points to a slot (Bonus Action) [run] |
| Metamagic: Careful, Distant, Empowered, Extended, Heightened, Quickened, Seeking, Subtle, Transmuted, Twinned | 14675 | `tool` | `metamagic` on `save`, `attack`, `effect`: points spent, option applied [run] |
| Sorcerous Restoration | 14711 | `tool` | `rest` Short: points back up to half, with a `uses` entry of that name |
| Sorcery Incarnate: two Metamagic options on one spell | 14718 | `tool` | trait: two Metamagic options while Innate Sorcery runs [run] |
| Sorcery Incarnate: Innate Sorcery for 2 points | 14718 | `tool` | `effect` `Innate Sorcery` with no use left spends 2 Sorcery Points [run] |
| Arcane Apotheosis (one free Metamagic a turn) | 14731 | `tool` | the trait, while Innate Sorcery lasts: the costliest option asked is free once on each of its turns [run] |
| Draconic: Draconic Resilience | 15786 | `app` | the sheet's `maxHp` and `ac` |
| Draconic: Elemental Affinity | 15823 | `tool` | `resist` on the sheet; `save` `boost: "Elemental Affinity"` (the trait) adds `spellMod` to one damage roll of a table spell (C22: the damage type matching the ancestry is the model's to check) |
| Draconic: Dragon Wings | 15832 | `excluded` | distances |
| Draconic: Dragon Companion | 15842 | `app` | the dragon is a combatant of the app's |

## Warlock

| Rule | SRD line | Status | How |
|---|---|---|---|
| Pact Magic: slots back on a Short Rest | 16264 | `tool` | `slots` with `pact: true` [run] |
| Magical Cunning (half the Pact slots back, once a Long Rest) | 16326 | `tool` | `regain` `Magical Cunning` [run]; (C25) held to once a Long Rest with or without a `uses` entry (the sheet's `spent`) (C26) its by the trait, a `uses` entry or Warlock level 2 |
| Contact Patron | 16350 | `app` | narration |
| Mystic Arcanum | 16362 | `tool` | a `uses` entry with the spell's name pays before a slot |
| Eldritch Master | 16388 | `tool` | the trait: `regain` Magical Cunning brings back every Pact slot [run] |
| Invocation: Agonizing Blast | 16398 | `app` | the sheet's damage dice |
| Invocation: Armor of Shadows | 16410 | `tool` | `effect` `name: "Mage Armor"` with `free: true` |
| Invocation: Devouring Blade, Thirsting Blade | 16429 | `tool` | `attacksPerAction` |
| Invocation: Eldritch Mind | 16437 | `tool` | the "War Caster" trait gives the same Advantage on concentration saves |
| Invocation: Eldritch Smite (a Pact slot: 1d8 + 1d8 a level force, Prone) | 16442 | `tool` | `smite` `Eldritch Smite` after a melee hit; that it was the pact weapon is the caller's [run] |
| Invocation: Fiendish Vigor | 16468 | `tool` | (C23b) `heal` `source: "Fiendish Vigor"`, `by`: the trait, itself only, the Magic action, 12 temporary HP (False Life's maximum; typed dice refused), no slot [run] |
| Invocation: Lifedrinker | 16554 | `tool` | (C23b) trait "Lifedrinker" and `attacks[].pact`: once a turn a pact weapon hit adds 1d6 Necrotic, or Psychic or Radiant with `strikeType`; `heal` `source: "Lifedrinker"` then spends a Hit Point Die and heals its roll + CON modifier [run] |
| Invocation: Repelling Blast, Eldritch Spear | 16659 | `excluded` | distances |
| Invocation: Pact of the Blade | 16600 | `app` | the sheet's attack entry (CHA, the damage type) |
| Invocation: Pact of the Chain, Investment of the Chain Master | 16622 | `app` | the familiar is a combatant of the app's |
| Invocation: Gift of the Protectors | 16502 | `tool` | (C23b) `effect` `name: "Gift of the Protectors"` with `targets` (the names in the Book): the first of them that drops to 0 HP and isn't killed has 1 HP instead, the gift ends for all of them and can't be set again until its Warlock finishes a Long Rest (`spent`); at most its CHA modifier of names [run] |
| Other invocations (Ascendant Step, Devil's Sight, Gaze of Two Minds, Gift of the Depths, Lessons of the First Ones, Mask of Many Faces, Master of Myriad Forms, One with Shadows, Otherworldly Leap, Pact of the Tome, Visions of Distant Realms, Whispers of the Grave, Witch Sight) | 16393 | `app` | senses, movement, spells at will (`free: true`), narration |
| Fiend: Dark One's Blessing | 17257 | `tool` | `heal` `source: "Dark One's Blessing"`, `by`: CHA modifier + `level` temporary HP, at least 1 (C22) [run]; when it drops a foe is the model's |
| Fiend: Dark One's Own Luck (1d10 on a check or save) | 17196 | `tool` | `check` `darkLuck`, `save` `darkLuck` [run] |
| Fiend: Fiendish Resilience | 17286 | `app` | `resist` on the sheet |
| Fiend: Hurl Through Hell | 17290 | `tool` | `save` `source: "Hurl Through Hell"`, `by`: CHA against `spellDc`, 8d10 Psychic and none on a success, Incapacitated until the end of the Warlock's next turn, no damage to a Fiend (C22); (C30) it takes no action, being part of the attack that hit [run] |

## Wizard

| Rule | SRD line | Status | How |
|---|---|---|---|
| Ritual Adept | 17899 | `tool` | (C23b) the spell's own tool with `free: "Ritual"`: a spell with the Ritual tag (the SRD's list), at its own level, not on a turn in a fight (10 minutes longer); that it is in the spellbook is the model's [run] |
| Arcane Recovery | 17911 | `tool` | `rest` Short with `recover`; `arcane: { level }` [run] |
| Scholar, Memorize Spell | 17923 | `app` | the sheet |
| Spell Mastery | 17975 | `tool` | (C23b) `Combatant.atWill` (the two spells): cast at their lowest level they spend no slot, by themselves; a higher level spends its slot [run] |
| Signature Spells | 18116 | `tool` | `uses` entries with the spells' names |
| Evoker: Evocation Savant | 19260 | `app` | the spellbook |
| Evoker: Potent Cantrip (half damage on a miss or a successful save) | 19341 | `tool` | trait: a missed damage cantrip (`attack`) and a saved one (`save`) deal half [run] |
| Evoker: Sculpt Spells | 19350 | `tool` | (C23b) `save` `sculpt` (the creatures protected): the trait, an Evocation spell (the SRD's list), at most 1 + the spell's level of them; each succeeds automatically and takes no damage [run] |
| Evoker: Empowered Evocation | 19458 | `tool` | `save` `boost: "Empowered Evocation"` (the trait): `spellMod` added to one damage roll of a table spell (C22: that the spell is an evocation is the model's) [run] |
| Evoker: Overchannel | 19463 | `tool` | `save` `boost: "Overchannel"` (the trait): a table spell of a level 1 to 5 slot deals its maximum (C22) [run]; its Necrotic backlash on a later use is told, and goes through `damage` |
