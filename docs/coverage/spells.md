# Coverage: every SRD 5.2.1 spell

Part of the [coverage table](index.md): the status key is there. A spell that matters in a fight has its own row; the rest are grouped at the end of their level with the reason. `[run]`: confirmed by running the handler through `dndTools`. Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).

How to read the statuses here:

- `tool`, "by name": the spell is in a table (`SAVE_SPELLS`, `ATTACK_SPELLS`, `EFFECTS`, the healing and restoring spells), so the tool brings its ability, dice at the slot, targets and failure.
- `tool`, "the sheet's attack": a spell attack listed in the caster's `attacks` with `spell: true`; `attack` rolls it like any other. A cantrip's dice at the caster's level are the sheet's.
- `generic`, "`save`": `save` with `spell: true`, `level`, `by`, `ability`, `dc` and the `damage` or `conditions` the model reads from the spell (with `concentration`, `repeat`, `rounds`, `until` to make a condition last). The slot, the Magic action and the saves are the tool's; the spell's numbers are the model's.
- `generic`, "`custom`": `effect` with `custom` (the mods, `spellLevel`, `concentration`, `rounds`).
- One note touches many rows: a damage area that repeats each turn is a new `save` or `damage` call the model must remember.

## Cantrips

| Rule | SRD line | Status | How |
|---|---|---|---|
| Acid Splash | 23869 | `tool` | `save` by name; dice by the caster's `level` [run] |
| Chill Touch | 24874 | `tool` | `attack` by name: no HP regained until the end of the caster's next turn |
| Eldritch Blast | 26452 | `tool` | `attack`: beams by `level`, each its own call, counted [run] |
| Fire Bolt, Poison Spray, Produce Flame, Starry Wisp | 26980 | `tool` | `attack` by name: the first part's dice are the caster's `level`'s (Cantrip Upgrade), whatever count the sheet lists; Starry Wisp's "no Invisible" lasts to the end of the caster's next turn [run] |
| Guidance | 27731 | `tool` | `effect` by name, `skill`: 1d4 on that skill's checks [run] |
| Ray of Frost | 30095 | `tool` | `attack` by name; the Speed drop is said |
| Resistance (1d4 off one damage type, once a turn) | 30255 | `tool` | `effect` `Resistance` with `damageType`: 1d4 off that damage, once a turn [run] |
| Sacred Flame | 30367 | `tool` | `save` by name; cover doesn't help |
| Shillelagh, True Strike | 30687 | `app` | the sheet's weapon attack entry with the spell's ability and dice |
| Shocking Grasp | 30725 | `tool` | `attack` by name: no Opportunity Attacks until its next turn |
| Sorcerous Burst | 30885 | `tool` | an `attack` by that name: each 8 adds a d8, up to `checks.cha` [run]; its dice by the caster's `level` (C21) |
| Spare the Dying | 30906 | `tool` | `restore` by name: Stable. [run] |
| Vicious Mockery | 31948 | `tool` | `save` by name: Disadvantage on its next attack roll |
| Dancing Lights, Druidcraft, Elementalism, Light, Mage Hand, Mending, Message, Minor Illusion, Prestidigitation, Thaumaturgy | 25772 | `excluded` | narration and utility |

## Level 1

| Rule | SRD line | Status | How |
|---|---|---|---|
| Animal Friendship, Charm Person | 24854 | `tool` | `save` by name (`source`, `by`): Charmed, the creature type, the hour or day, ended by damage, a creature a slot level; Advantage when fought is `mode` (C23a) |
| Bane | 24484 | `tool` | `effect` by name: CHA saves, -1d4 [run] |
| Bless | 24673 | `tool` | `effect` by name: +1d4, three creatures and one more a level [run] |
| Burning Hands | 24743 | `tool` | `save` by name |
| Chromatic Orb | 24889 | `tool` | `attack` by name with `level`; a pair on its d8s offers the leap, made by `attack` `leap: true` on a creature not yet targeted (no action, no slot; as many leaps as the slot's level) [run] |
| Color Spray | 25015 | `tool` | `save` by name (`source`, `by`): Blinded to the end of the caster's next turn (C23a) |
| Command | 25030 | `tool` | `save` by name (`source`, `by`) with `choice` (approach, drop, flee, grovel, halt), a creature a slot level; the result says what the order makes it do on its next turn (C23a) (C26) Grovel on a creature immune to Prone: its turn says it can't be Prone; (C30) Halt is enforced: that turn's actions and Bonus Actions are refused |
| Cure Wounds | 25759 | `tool` | `heal` by name |
| Dissonant Whispers | 26125 | `tool` | `save` by name: its reaction spent fleeing |
| Divine Favor | 26159 | `tool` | `effect` by name: +1d4 radiant on weapon hits, the Bonus Action |
| Divine Smite | 26170 | `tool` | `smite`: after a melee hit, doubled on a crit, +1d8 on a Fiend or Undead [run] |
| Ensnaring Strike | 26521 | `tool` | `save` by name (`source`, `by`): the Bonus Action, Restrained by concentration, 1d6 a slot level at the start of its turns (`turn`); the Athletics escape is `check` and `end` (C23a) |
| Entangle | 26543 | `tool` | `save` by name: Restrained on concentration; `check` `ends` frees it [run] |
| Faerie Fire | 26689 | `tool` | `effect` by name: Advantage against, no Invisible benefit |
| False Life | 26729 | `tool` | `heal` by name: temporary HP, the caster only [run] |
| Feather Fall | 26759 | `tool` | `act` `Reaction` with `spell`: the slot and the Reaction, off the caster's turn too (C20); the model then doesn't call `fall` [run] |
| Fog Cloud | 27169 | `app` | Heavily Obscured is `mode` or Blinded; concentration: `save` `concentration` or `effect` `custom` `concentration` |
| Goodberry | 27605 | `tool` | `act` `spell: "Goodberry"` casts it; `heal` `spell: "Goodberry"`, `by` the eater: one berry, 1 HP, its Bonus Action (C22) [run]; the ten berries are the app's to count |
| Grease | 27636 | `tool` | `save` by name (`source`, `by`): Prone; for its minute later saves cost nothing (C23a) |
| Guiding Bolt | 27744 | `tool` | `attack` by name: the next attack roll against it has Advantage [run] |
| Healing Word | 27914 | `tool` | `heal` by name: the Bonus Action [run] |
| Hellish Rebuke | 27950 | `tool` | `save` by name: the caster's reaction |
| Heroism | 27987 | `tool` | `effect` by name: immune to Frightened, temporary HP each turn (`mod`) |
| Hex | 28008 | `tool` | `mark`: 1d6 necrotic on each hit, Disadvantage on one ability's checks, moves at 0 HP [run] |
| Hideous Laughter | 28029 | `tool` | `effect` by name: Prone and Incapacitated, saves again on damage |
| Hunter's Mark | 28105 | `tool` | `mark`: 1d6 force on each hit, moves at 0 HP [run] |
| Ice Knife | 28147 | `tool` | `attack` then `save` by name: one casting |
| Inflict Wounds | 28306 | `tool` | `save` by name |
| Mage Armor | 28612 | `tool` | `effect` by name: 13 + DEX, refused in armor [run] |
| Magic Missile | 28725 | `tool` | `damage` `source: "Magic Missile"`: darts by `level`, `shield` for those who answer with Shield [run] |
| Protection from Evil and Good | 30008 | `tool` | `effect` by name: Disadvantage for those types, no Charmed or Frightened from them |
| Ray of Sickness | 30134 | `tool` | `attack` by name: Poisoned until the end of the caster's next turn |
| Sanctuary | 30375 | `tool` | `effect` `Sanctuary` (`dc`): `attack` rolls the attacker's WIS save first (`instead`: the new target; else the attack is lost), `save` (the table's aimed damage spells) and `damage` (Magic Missile) too; it ends on the bearer's attack roll, spell or damage dealt [run] |
| Searing Smite | 30479 | `tool` | `smite` with `dc` (required, C20): the burn and its CON save run in `turn` [run] |
| Shield | 30657 | `tool` | `react` `reaction: "Shield"` on a held hit; `damage` `shield` against Magic Missile [run] |
| Shield of Faith | 30674 | `tool` | `effect` by name: +2 AC, the Bonus Action |
| Sleep | 30821 | `tool` | `save` by name: Incapacitated, then Unconscious on a second failure [run] |
| Thunderwave | 31623 | `tool` | `save` by name; the push is said |
| Expeditious Retreat, Jump, Longstrider | 26621 | `excluded` | distances |
| Alarm, Comprehend Languages, Create or Destroy Water, Detect Evil and Good, Detect Magic, Detect Poison and Disease, Disguise Self, Find Familiar, Floating Disk, Identify, Illusory Script, Purify Food and Drink, Silent Image, Speak with Animals, Unseen Servant | 23900 | `excluded` | narration and utility (a familiar is a combatant of the app's) |

## Level 2

| Rule | SRD line | Status | How |
|---|---|---|---|
| Acid Arrow | 23851 | `tool` | `attack` by name with `level`: half the initial damage on a miss, and 2d4 (1d4 more a level) at the end of the target's next turn, dealt by `turn` [run] |
| Aid | 23885 | `tool` | `effect` by name: 5 HP and maximum a slot level above 1, 8 hours (C23a) [run] |
| Barkskin | 24524 | `tool` | `effect` by name: AC at least 17 |
| Blindness/Deafness | 24686 | `tool` | `save` by name (`source`, `by`) with `choice`: the condition, its minute, the repeat save, a creature a slot level (C23a) [run] |
| Blur | 24730 | `tool` | `effect` by name: Disadvantage against |
| Calm Emotions | 24790 | `tool` | `effect` by name: the CHA save, Charmed and Frightened barred; (C28) ones already there suppressed until it ends, then back if their source still holds them; Indifference is narration (C23a) [run] |
| Darkness | 25790 | `app` | Heavily Obscured is `mode` or Blinded; concentration: `save` `concentration` or `effect` `custom` `concentration` |
| Dragon's Breath | 26308 | `generic` | the casting is `effect` by name with `damageType` (Bonus Action, slot, concentration); the exhale is the bearer's Magic action against the caster's DC, which no call can say: `save` (DEX, 3d6 of the type) with typed dice |
| Enhance Ability | 26475 | `tool` | `effect` by name with `choice` (the ability): Advantage on its checks, a creature a slot level (C23a) |
| Enlarge/Reduce: Enlarge | 26492 | `tool` | `effect` `name: "Enlarge"`: +1d4 weapon damage, STR Advantage; `dc` for an unwilling creature's CON save (C26) `act` and `effect` refuse "Enlarge/Reduce" and name the two halves |
| Enlarge/Reduce: Reduce | 26492 | `tool` | `effect` `Reduce` (`dc` for an unwilling target): weapon damage 1d4 less, at least 1; Disadvantage on STR checks and saves. A creature's size is the app's [run] |
| Flame Blade | 27035 | `app` | the sheet's attack entry; concentration: `save` `concentration` or `effect` `custom` `concentration` |
| Flaming Sphere | 27076 | `tool` | `save` by name; the later call is a Bonus Action |
| Heat Metal | 27927 | `tool` | `damage` by name (`source`, `by`): cast with its slot and concentration, 2d8 fire and 1d8 a slot level, later a Bonus Action; the CON save to drop the object is said (C23a) |
| Hold Person | 28070 | `tool` | `effect` by name: Paralyzed, a WIS save at the end of each turn, humanoids only [run] |
| Invisibility | 28387 | `tool` | `effect` by name: ends at its attack roll or spell |
| Lesser Restoration | 28466 | `tool` | `restore` by name with `remove`. [run] |
| Magic Weapon | 28773 | `tool` | `effect` by name: the Bonus Action, +1, +2 from a level 3 slot, +3 from a level 6 (C23a); (C28) `weapon` names the one weapon touched, only its attacks get the bonus, and casting it again ends the first [run] |
| Mind Spike | 29061 | `tool` | `save` by name |
| Mirror Image | 29146 | `tool` | `effect` `Mirror Image`: on every hit `attack` rolls a d6 for each duplicate, and on a 3+ one takes it (`hit: false`, `mirror`); not against a Blinded attacker, Blindsight or Truesight [run] |
| Moonbeam | 29247 | `tool` | `save` by name: a failure ends a shape-shift; one save a turn for each creature, counted with `by` on a tracked turn [run] |
| Phantasmal Force | 29356 | `tool` | `save` by name (`source`, `by`): INT, concentration; the 2d8 each turn is `damage` by name; the Investigation check is `check` and `end` (C23a) (C26) that `damage` is refused on any creature but its target, off its caster's turn, and a second time on one turn |
| Prayer of Healing | 29685 | `tool` | `heal` by name: once between Long Rests; its Short Rest is `rest` [run] |
| Protection from Poison | 30028 | `tool` | `effect` by name: Poisoned ended, Resistance to Poison, Advantage on saves against Poisoned (C23a) |
| Ray of Enfeeblement | 30076 | `tool` | `effect` by name: the CON save and its repeat, STR Disadvantage, 1d8 off weapon damage; Disadvantage on STR attacks is `mode` (C23a) (C26) the 1d8 comes off every damage roll of its bearer's (`attack`, a spell attack too, `save` and `damage` with it as `by`), where Reduce stays on weapons |
| Scorching Ray | 30392 | `tool` | `attack` by name: three rays and one a level, each its own call |
| See Invisibility | 30520 | `tool` | `effect` `See Invisibility`: Invisible gives nothing against the caster [run] |
| Shatter | 30641 | `tool` | `save` by name: a Construct has Disadvantage |
| Shining Smite | 30709 | `tool` | `smite`: Advantage against the target on concentration |
| Silence | 30746 | `app` | no Verbal spells and Thunder immunity inside are the app's; concentration: `save` `concentration` or `effect` `custom` `concentration` |
| Spike Growth | 31007 | `tool` | `act` (Magic, `spell`) casts it; `damage` by name deals its 2d4 for each 5 feet moved (C23a) |
| Spiritual Weapon | 31052 | `tool` | `attack` by name: concentration, the Bonus Action [run] |
| Suggestion, Enthrall | 31175 | `tool` | `save` by name (`source`, `by`): Charmed by concentration, ended by damage (Suggestion); the lasting failure (Enthrall); the suggestion itself and the -10 Perception are the model's (C23a) |
| Warding Bond | 32152 | `tool` | `effect` `Warding Bond` (another creature): +1 AC and saves, Resistance to all damage, and every damage application deals the same amount to its caster; it ends when the caster drops to 0 HP or it is cast again on either; the 60 feet are the caller's [run] |
| Web | 32208 | `tool` | `save` by name: Restrained on concentration |
| Gust of Wind, Levitate, Misty Step, Spider Climb | 27763 | `excluded` | distances and positions (the casting itself, its slot and action: `act` with `spell`, C20) |
| Alter Self, Animal Messenger, Arcane Lock, Arcanist's Magic Aura, Augury, Continual Flame, Darkvision, Detect Thoughts, Find Steed, Find Traps, Gentle Repose, Knock, Locate Animals or Plants, Locate Object, Magic Mouth, Pass without Trace, Rope Trick, Zone of Truth | 23928 | `excluded` | narration and utility (a steed is a combatant of the app's) |

## Level 3

| Rule | SRD line | Status | How |
|---|---|---|---|
| Animate Dead | 23980 | `app` | the undead are combatants of the app's |
| Beacon of Hope | 24542 | `tool` | `effect` by name: Advantage on WIS saves, healing at its maximum (`heal`; C28: per target, the others of the same heal get its roll); death saves' Advantage is `mode` (C23a) |
| Bestow Curse | 24574 | `generic` | `save` (WIS); the curse's effect through `custom` or `mode`: its curses need state nothing holds (Disadvantage against one creature, a forced Dodge, extra damage from one caster) |
| Blink | 24704 | `tool` | `effect` by name: `turn` rolls the d6 at the end of each of its turns and says whether it vanishes (C23a) |
| Call Lightning | 24759 | `tool` | `save` by name; later bolts are the Magic action |
| Conjure Animals | 25203 | `tool` | `act` casts it; `save` by name (`source`, `by`): 3d10 slashing, 1d10 a slot level, once a turn (C23a) |
| Counterspell | 25599 | `tool` | `save` by name: the caster's CON save; on a failure the spell has no effect and its slot isn't expended; spends the reaction and a slot [run] |
| Dispel Magic | 26106 | `tool` | `act` `Magic` with `spell`, `target` (`ability` for the check): the target's spells of the slot's level or lower end, a higher one on the check against DC 10 + its level (C20); a spell on no creature is `end` [run] |
| Fear | 26741 | `tool` | `save` by name (`source`, `by`): Frightened by concentration; the out-of-sight save is `choice: "repeat"`; the Dash away is narration (C23a) |
| Fireball | 26961 | `tool` | `save` by name: 8d6 and 1d6 a level [run] |
| Haste | 27882 | `tool` | `effect` by name: +2 AC, DEX Advantage, the extra action, lethargy when it ends [run] |
| Hypnotic Pattern | 28130 | `tool` | `save` by name: Charmed and Incapacitated until damage [run] |
| Lightning Bolt | 28519 | `tool` | `save` by name |
| Mass Healing Word | 28894 | `tool` | `heal` by name |
| Protection from Energy | 29995 | `tool` | `effect` by name with `damageType` (C23a) |
| Revivify | 30339 | `tool` | `restore` by name with `deadMinutes`. [run] |
| Sleet Storm | 30839 | `tool` | `act` casts it; `save` by name (`source`, `by`): Prone and concentration lost (C23a) (C26) it has no save as it appears: a `save` that would cast it is refused toward `act` (a readied one still releases) |
| Slow | 30862 | `tool` | `effect` by name: AC and DEX saves -2, no reactions, one attack |
| Spirit Guardians | 31029 | `tool` | `save` by name: later calls spend no slot; `damageType`; one save a turn for each creature, counted with `by` on a tracked turn [run] |
| Stinking Cloud | 31121 | `tool` | `act` casts it; `save` by name (`source`, `by`): Poisoned to the end of the creature's turn (C23a) (C26) no save as it appears: a `save` that would cast it is refused toward `act` |
| Vampiric Touch | 31930 | `tool` | `attack` by name: the caster regains half [run] |
| Fly, Gaseous Form, Plant Growth, Water Walk, Wind Wall | 27149 | `excluded` | distances and positions |
| Clairvoyance, Create Food and Water, Daylight, Glyph of Warding, Magic Circle, Major Image, Meld into Stone, Nondetection, Phantom Steed, Remove Curse, Sending, Speak with Dead, Speak with Plants, Tiny Hut, Tongues, Water Breathing | 24935 | `excluded` | narration and utility (a glyph's blast is a `save`) |

## Level 4

| Rule | SRD line | Status | How |
|---|---|---|---|
| Aura of Life | 24442 | `tool` | `effect` by name: Resistance to Necrotic, 1 HP at the start of a turn at 0 HP (`turn`) (C23a) |
| Banishment | 24502 | `tool` | `save` by name (`source`, `by`): Incapacitated by concentration, a creature a slot level; where it goes is said (C23a) [run] |
| Black Tentacles | 24614 | `tool` | `save` by name (`source`, `by`): 3d6 bludgeoning and Restrained by concentration, once a turn; the Athletics escape is `check` and `end` (C23a) |
| Blight | 24612 | `tool` | `save` by name: a Plant fails |
| Charm Monster | 24834 | `tool` | `save` by name (`source`, `by`): as Charm Person, any creature (C23a) |
| Confusion | 25164 | `tool` | `save` by name (`source`, `by`): the repeat save; `turn` rolls the d10 at the start of each of its turns and says what it does (C23a); (C30) its Bonus Actions and Reactions are refused while it lasts, and a 1 to 6 turn's actions |
| Conjure Minor Elementals | 25315 | `tool` | `effect` by name with `damageType`: 2d8 on its hits, 1d8 a slot level (C23a); (C28) on any attack, spell attacks too, of the type `attack` `strikeType` picks (the casting's otherwise) [run] |
| Conjure Woodland Beings | 25331 | `tool` | `act` casts it; `save` by name (`source`, `by`): 5d8 force, 1d8 a slot level, once a turn (C23a) |
| Death Ward | 25850 | `tool` | `effect` by name (C23a) [run] |
| Dominate Beast | 26231 | `tool` | `save` by name (`source`, `by`): Charmed by concentration, Beasts only; the save again on damage is the tool's; its orders are narration (C23a) |
| Fire Shield | 26997 | `tool` | `effect` by name with `choice` (warm, chill): the Resistance and the 2d8 back (C23a) [run] |
| Freedom of Movement | 27259 | `tool` | `effect` by name: a creature a slot level; escaping a grapple is narration (C23a) |
| Guardian of Faith | 27607 | `tool` | `act` casts it; `save` by name (`source`, `by`): 20 radiant, and the tool counts its 60 damage and ends it (C23a) (C26) a creature named after the 60 is dealt makes no save and takes nothing |
| Greater Invisibility | 27651 | `tool` | `effect` by name |
| Ice Storm | 28166 | `tool` | `save` by name |
| Phantasmal Killer | 29388 | `tool` | `save` by name (`source`, `by`): 4d10 psychic, 1d10 a slot level, Disadvantage on checks and attacks, the damage again on each failed repeat (`turn`), over on a success (C23a) |
| Polymorph | 29580 | `tool` | `effect` `form` (a Beast's name; `dc` for an unwilling target's WIS save): the Beast's whole stat block for the target's, its HP as temporary HP, the form limited by the target's `cr` or `level`; it ends at 0 temporary HP, with concentration (its hour: a Short Rest outlasts it), or on death, and the original comes back; in the form its own limited uses and traits are refused [run] |
| Stoneskin | 31089 | `tool` | `effect` by name (C23a) [run] |
| Vitriolic Sphere | 31974 | `tool` | `save` by name: a failure takes 5d4 more at the end of its next turn, dealt by `turn` [run] |
| Wall of Fire | 31992 | `tool` | `save` by name (`source`, `by`): 5d8 fire, 1d8 a slot level; its side's damage with no save is `damage` by name (C23a) [run] (C26) the side's `damage` is at most twice a turn on one creature (entering it, and ending its turn there) |
| Compulsion, Giant Insect, Faithful Hound, Resilient Sphere | 25123 | `app` | narration, or a combatant of the app's |
| Control Water, Dimension Door, Stone Shape | 25447 | `excluded` | distances and positions (the casting itself, its slot and action: `act` with `spell`, C20) |
| Arcane Eye, Divination, Fabricate, Hallucinatory Terrain, Locate Creature, Private Sanctum, Secret Chest | 24226 | `excluded` | narration and utility |

## Level 5

| Rule | SRD line | Status | How |
|---|---|---|---|
| Cloudkill | 24995 | `tool` | `save` by name (`source`, `by`): 5d8 poison, 1d8 a slot level, once a turn (C23a) |
| Cone of Cold | 25143 | `tool` | `save` by name |
| Conjure Elemental | 25260 | `tool` | `save` by name (`source`, `by`) with `damageType`: 8d8, Restrained, the save again at the start of its turns (4d8 on a failure) (C23a) |
| Contagion | 25378 | `tool` | `save` by name (`source`, `by`) with `choice` (the ability): 11d8 necrotic, Poisoned, and `turn` counts the three saves (C23a) |
| Dispel Evil and Good | 26080 | `tool` | `effect` by name: Disadvantage for those creature types' attacks; Break Enchantment and Dismissal are said (C23a) |
| Dominate Person | 26283 | `tool` | as Dominate Beast, Humanoids (C23a) |
| Flame Strike | 27058 | `tool` | `save` by name |
| Greater Restoration | 27663 | `tool` | `restore` by name with `remove`: Exhaustion, Charmed, Petrified, HP maximum. [run] |
| Hold Monster | 28051 | `tool` | `effect` by name |
| Insect Plague | 28319 | `tool` | `save` by name (`source`, `by`): 4d10 piercing, 1d10 a slot level, once a turn (C23a) |
| Mass Cure Wounds | 28865 | `tool` | `heal` by name [run] |
| Raise Dead | 30055 | `tool` | `restore` by name: 1 HP, -4 on D20 Tests, a Long Rest takes 1 off. [run] |
| Telekinesis | 31383 | `tool` | `save` by name (`source`, `by`): STR, Restrained to the end of the caster's next turn, later castings' Magic action (C23a) |
| Animate Objects, Arcane Hand, Summon Dragon, Wall of Force | 24076 | `app` | combatants and barriers of the app's |
| Antilife Shell, Passwall, Tree Stride, Wall of Stone | 24139 | `excluded` | distances and positions |
| Awaken, Commune, Commune with Nature, Contact Other Plane, Creation, Dream, Geas, Hallow, Legend Lore, Mislead, Modify Memory, Planar Binding, Reincarnate, Scrying, Seeming, Telepathic Bond, Teleportation Circle | 24457 | `excluded` | narration and utility |

## Level 6

| Rule | SRD line | Status | How |
|---|---|---|---|
| Blade Barrier | 24651 | `tool` | `save` by name (`source`, `by`): 6d10 force, once a turn (C23a) |
| Chain Lightning | 24813 | `tool` | `save` by name: four creatures and one a level |
| Circle of Death | 24918 | `tool` | `save` by name |
| Conjure Fey | 25290 | `generic` | the sheet's attack entry; Frightened through `condition`; concentration: `save` `concentration` or `effect` `custom` `concentration` |
| Disintegrate | 26057 | `tool` | `save` by name: 0 HP is dust [run] |
| Eyebite | 26632 | `tool` | `save` by name (`source`, `by`) with `choice` (asleep, panicked, sickened): its condition by concentration, each later turn's Magic action (C23a) |
| Flesh to Stone | 27101 | `tool` | `save` by name (`source`, `by`): Restrained, and `turn` counts three successes or three failures (Petrified); a Construct succeeds (C23a) |
| Freezing Sphere | 27284 | `tool` | `save` by name (`source`, `by`): 10d6 cold, 1d6 a slot level (C23a) |
| Harm | 27862 | `tool` | `save` by name; a failure lowers the HP maximum by the damage. [run] |
| Heal | 27901 | `tool` | `heal` by name: 70, ends Blinded, Deafened, Poisoned [run] |
| Heroes' Feast | 27965 | `tool` | `effect` by name: the immunities, Resistance to Poison, 2d10 HP and maximum, a day (C23a) |
| Irresistible Dance | 28365 | `tool` | `save` by name (`source`, `by`): Charmed by concentration, the dancer's Disadvantages; its action's save is `choice: "repeat"` (C23a) (C26) the repeat is the dancer's own action on its own turn: the tool takes it |
| Sunbeam | 31247 | `tool` | `save` by name: Blinded to the start of the caster's next turn |
| Wall of Ice, Wall of Thorns | 32042 | `tool` | `save` by name (`source`, `by`) with `choice` (appears, air; appears, enters): each one's dice by the slot (C23a) |
| Contingency, Create Undead, Forbiddance, Globe of Invulnerability, True Seeing | 25405 | `app` | what they stop or add is the app's to hold |
| Find the Path, Guards and Wards, Instant Summons, Magic Jar, Mass Suggestion, Move Earth, Planar Ally, Programmed Illusion, Transport via Plants, Wind Walk, Word of Recall | 26905 | `excluded` | narration and utility |

## Level 7

| Rule | SRD line | Status | How |
|---|---|---|---|
| Conjure Celestial | 25228 | `generic` | the Searing Light is `save` by name (6d12 radiant, 1d12 a slot level, once a turn); the Healing Light is still `heal` with typed dice (4d12 + modifier) |
| Delayed Blast Fireball | 25864 | `tool` | `act` sets the bead; `save` by name (`source`, `by`): 12d6, 1d6 a slot level and 1d6 each of its caster's turns, and the blast ends the spell (C23a) |
| Divine Word | 26184 | `tool` | `save` by name (`source`, `by`): the Bonus Action, and a failure by the creature's Hit Points (death, or the conditions and their durations) (C23a) |
| Finger of Death | 26946 | `tool` | `save` by name |
| Fire Storm | 27018 | `tool` | `save` by name |
| Prismatic Spray | 29705 | `tool` | `roll` each creature's d8, then `save` by name (`source`, `by`) with `choice` (the colour): its damage, indigo's three saves, violet's Blinded (C23a) |
| Regenerate | 30111 | `tool` | `heal` `spell: "Regenerate"`: 4d8+15, then 1 HP at the start of each of the target's turns for an hour (`Lasting.mend`) (C22) [run]; a 1 minute casting, so no action of a turn is taken; severed parts are narration |
| Resurrection | 30270 | `tool` | `restore` by name: all HP, the -4 penalty a Long Rest lowers, 1 fewer Exhaustion level; dead 365 days or longer taxes its caster (no spells and Disadvantage on D20 Tests until a Long Rest) [run] |
| Arcane Sword, Forcecage, Simulacrum | 24314 | `app` | an attack entry, a barrier, a combatant of the app's |
| Etherealness, Plane Shift, Reverse Gravity, Teleport | 26585 | `excluded` | distances and positions (Plane Shift's CHA save is a `save`; the casting itself, its slot and action: `act` with `spell`, C20) |
| Magnificent Mansion, Mirage Arcane, Project Image, Sequester, Symbol | 28790 | `excluded` | narration and utility (a symbol's effect is a `save`) |

## Level 8

| Rule | SRD line | Status | How |
|---|---|---|---|
| Animal Shapes | 24014 | `tool` | `effect` `form` (one name, or one for each target): willing creatures only (a `dc` is refused), a Large or smaller Beast of CR 4 or lower, INT, WIS and CHA kept, no concentration; the same call again transforms the targets again (a Magic action, no slot); `end` on a target leaves it; (C28) its 24 hours outlast a Short and two Long Rests, which refill the creature's own pools for when it ends [run] |
| Befuddlement | 24556 | `tool` | `save` by name (`source`, `by`): 10d12 psychic and no spells; the 30-day save is the app's (C23a) |
| Dominate Monster | 26256 | `tool` | as Dominate Beast, any creature (C23a) |
| Earthquake | 26381 | `tool` | `save` by name (`source`, `by`) with `choice` (tremor, collapse): Prone and concentration lost, or 12d6 and Prone; fissures are the model's (C23a) |
| Holy Aura | 28088 | `tool` | `effect` by name; a Fiend or Undead that hits: `save` by name (`source`, `by`) (CON, Blinded to the end of its next turn) (C23a) |
| Incendiary Cloud | 28284 | `tool` | `save` by name (`source`, `by`): 10d8 fire, once a turn (C23a) |
| Maze | 28935 | `tool` | `effect` by name: concentration; the DC 20 `check` to leave is said (C23a) |
| Mind Blank | 29044 | `tool` | `effect` by name: Immunity to Psychic and Charmed, a day (C23a) |
| Power Word Stun | 29669 | `tool` | `effect` `Power Word Stun` (`dc`): 150 HP or fewer is Stunned with a CON save at the end of each of its turns; else the text says Speed 0 [run] |
| Sunburst | 31294 | `tool` | `save` by name: Blinded, a CON save each turn |
| Tsunami | 31864 | `generic` | `save` (STR, 6d10 bludgeoning); concentration: `save` `concentration` or `effect` `custom` `concentration`; by name it would need dice that shrink 1d10 a round to the spell's end, which nothing counts down |
| Antimagic Field | 24153 | `app` | suppressing spells and magical effects is the app's |
| Antipathy/Sympathy, Clone, Control Weather, Demiplane, Glibness | 24177 | `excluded` | narration and utility |

## Level 9

| Rule | SRD line | Status | How |
|---|---|---|---|
| Foresight | 27246 | `tool` | `effect` by name: Advantage on its D20 Tests, Disadvantage against, 8 hours (C23a) |
| Mass Heal | 28879 | `tool` | `heal` `spell: "Mass Heal"` with `split`: 700 HP shared as the caster chooses, each target's Blinded, Deafened and Poisoned ended (C22) [run] |
| Meteor Swarm | 29024 | `tool` | `save` by name |
| Power Word Heal | 29611 | `tool` | `heal` `spell: "Power Word Heal"`: all its HP, and Charmed, Frightened, Paralyzed, Poisoned and Stunned ended (C22) [run]; standing from Prone with its Reaction is the model's |
| Power Word Kill | 29656 | `tool` | `damage` `source: "Power Word Kill"` with `by`: 100 HP or fewer dies, else 12d12 [run] |
| Prismatic Wall | 29770 | `tool` | `act` casts it; `save` by name (`source`, `by`) with `choice` (a colour, or blinds) for each layer crossed; destroying layers is the model's (C23a) |
| Shapechange | 30614 | `tool` | `effect` `form` (a Beast, or a stat block in `Scene.forms`): not a Construct or an Undead, CR at most the caster's `cr` or `level`; its type, INT, WIS and CHA, slots and spell attacks kept; the same call again is the Magic action into another form [run] |
| True Polymorph: creature into creature | 31745 | `tool` | `effect` `form` (`dc` for an unwilling target): any form of the target's CR or level or lower, the creature type the form's, lasting at 0 temporary HP; `permanent: true` after the full hour makes it last until dispelled (`end`) [run] |
| True Polymorph: creature into object | 31798 | `generic` | `save` (WIS, `source: "True Polymorph"`, `level: 9`, `spell`, `by`, `concentration`, `conditions: ["Incapacitated"]`); the object's AC and HP are the app's; `permanent` works on it too. (C28) `save` had refused the name (C27's stray-cast check sent it to `effect`): it goes through now, a level 9 casting with its slot and concentration [run] |
| True Polymorph: object into creature | 31788 | `app` | the app adds the creature as a combatant; `effect` `custom` with `concentration` holds the spell |
| Storm of Vengeance | 31143 | `tool` | `save` by name (`source`, `by`) with `choice` (appears, bolts); the rain's damage with no save is `damage` by name (C23a) |
| True Resurrection | 31806 | `app` | `restore` doesn't know it: the app clears `dead` and sets `hp` |
| Weird | 32239 | `tool` | `save` by name (`source`, `by`): 10d10 psychic, Frightened by concentration, 5d10 on each failed repeat (`turn`) (C23a) |
| Time Stop, Wish | 31647 | `app` | extra turns through `turn`; Wish is the DM's |
| Astral Projection, Gate, Imprisonment | 24359 | `excluded` | narration and utility |
