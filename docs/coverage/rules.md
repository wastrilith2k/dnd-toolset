# Coverage: Playing the Game and the Rules Glossary

Part of the [coverage table](index.md): the status key is there. "SRD line" is the line in `srd-flow.txt` (the SRD 5.2.1 PDF as text, in reading order). `[run]`: confirmed by running the handler through `dndTools`, input schema parsed first. Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).

## D20 Tests

| Rule | SRD line | Status | How |
|---|---|---|---|
| Attack roll against AC | 941 | `tool` | `attack`: d20 + the attack's `toHit` against the target's AC; damage only on a hit [run] |
| Natural 20 hits, natural 1 misses (attack rolls) | 989 | `tool` | `attack`, whatever the AC [run] |
| Attack bonus (ability modifier + Proficiency Bonus) | 862 | `app` | the sheet's number in `attacks[].toHit` |
| Armor Class and its one base formula | 970 | `app` | the sheet's `ac`; only Mage Armor's base (13 + DEX) is compared by the tool |
| Saving throw against a DC | 860 | `tool` | `save`: `ability`, `dc`, each target's `saves` bonus (a missing one rolls +0 and says so) [run] |
| Ability check, with a skill or not | 651 | `tool` | `check`: `ability`, `skill`, `dc`; bonus from `skills` or `checks`; a skill named with another ability moves its proficiency onto that ability (C20) [run] |
| Proficiency, Expertise and the bonus not stacking | 1118 | `app` | the sheet's totals; the tools take them as given |
| Difficulty Class by task | 827 | `app` | the DM sets `dc` |
| Advantage and Disadvantage: one extra d20, they don't stack | 996 | `tool` | every roll; circumstances through `mode`, conditions and effects added by the tool [run] |
| Advantage and Disadvantage together cancel | 1051 | `tool` | `mode: "both"`, or one from each side [run] |
| Rerolls with Advantage or Disadvantage: one die only | 1062 | `tool` | Heroic Inspiration and Halfling Luck reroll one die |
| A player's own d20 | 726 | `tool` | `d20` on `attack`, `check`, `death_save`, `hide`; `rolls` on `save` and `initiative`; the wrong count is refused [run] |
| A monster's d20 can't come from the model | 726 | `tool` | `Combatant.player`: once any creature has it, `d20` for one without it is refused. [run] |
| Passive Perception | 33951 | `app` | 10 + the bonus is the app's arithmetic; `hide` gives the DC to beat |
| A table roll with no target (a d6, d8 or d10 on a table) | 726 | `tool` | `roll` [run] |

## Actions, Bonus Actions, Reactions

| Rule | SRD line | Status | How |
|---|---|---|---|
| Attack action: its attacks counted | 1321 | `tool` | `attack`; counted on every tracked turn: one attack unless `attacksPerAction` gives more (C20) [run] |
| One action a turn | 1392 | `tool` | `attack`, `save`, `effect`, `heal`, `hide`, `check` share the turn's action (creatures with `attacksPerAction`) |
| Dash | 1324 | `excluded` | distances; see the gap row below for its action |
| Disengage | 1333 | `excluded` | distances (no Opportunity Attack is the model's not to call) |
| Dodge | 1337 | `tool` | `effect` `name: "Dodge"`: Disadvantage against it, Advantage on DEX saves, lapses while it can't act or has Speed 0 [run] |
| Help: Advantage on an ally's check or attack | 1346 | `tool` | (C23b) `act` `action: "Help"` with `target` (the next attack roll on it) or `ally` and `skill` (that ally's next check): the tool remembers it and gives the Advantage (built in C14; the row was stale) |
| Help: stabilize a dying creature | 2365 | `tool` | `check` with `stabilize`: DC 10 WIS (Medicine), the helper's action [run] |
| Hide | 1351 | `tool` | `hide`: DC 15 DEX (Stealth), Invisible until an attack roll or a spell; found with `end` after a Perception `check` [run] |
| Influence | 1355 | `tool` | (C23b) `check` with `influence` (the creature), `skill` and `attitude`: Charisma (Deception, Intimidation, Performance, Persuasion) or Wisdom (Animal Handling), DC 15 or its Intelligence score (`scores.int`), Advantage against a Friendly one, Disadvantage against a Hostile one; a typed ability or DC that differs is refused. Whether the request needs a check at all is the GM's [run]; (C30) it takes the action, unless `act` (Influence) took it |
| Magic action: one a turn | 1361 | `tool` | counted in `save`, `attack`, `effect`, `heal`, `damage` (Magic Missile), `restore` [run] |
| Ready: a readied attack | 1366 | `tool` | (C23b) `act` `action: "Ready"` is remembered until its next turn; the `attack` with `reaction: true` it then makes is the readied one (no Opportunity Attack rules: Escape the Horde, Addle), and spends the Reaction [run] |
| Ready: a readied spell held with Concentration | 1366 | `tool` | `act` `Ready` with `spell` (and `level`): the slot now, held with Concentration until the caster's next turn; the spell's own tool releases it for the Reaction; the trigger is the model's [run]; (C28) not a spell of several beams or rays (its release would be beams off its turn: cast it on its own turn); a spell `act` itself casts (Dispel Magic, Dimension Door) is held at its own level and released by `act` (C21) |
| Search, Study, Utilize | 1371 | `tool` | (C23b) `act` with `skill`: Search rolls Wisdom (Insight, Medicine, Perception, Survival), Study Intelligence (Arcana, History, Investigation, Nature, Religion), another skill is refused; Utilize takes the action (`check` `gear` for an item's own check). What the total finds is the GM's [run] |
| Dash, Disengage, Help, Ready, Search, Study, Utilize take the turn's action | 1392 | `tool` | `act`: each takes the turn's action (or the Bonus Action a feature grants); Disengage stops Opportunity Attacks, Help gives its Advantage; a readied trigger is the model's [run] |
| Bonus Action: one a turn | 1407 | `tool` | every tracked turn, and refused off the creature's own turn (C20); taken by `act` (`spell`), `inspire`, `smite`, `mark`, `focus`, `wild_shape`, `font_of_magic`, `heal`, `effect`, `attack` (`offhand`, `martialArts`), `hide` (`cunning`) [run] |
| Reaction: one a round, back at the start of its turn | 1429 | `tool` | `reacted`: an off-turn `attack`, `react`, Hellish Rebuke, Shield against Magic Missile [run] |
| One spell slot a turn | 1407 | `tool` | across `save`, `attack`, `effect`, `heal`, `mark`, `smite`, `damage`, `act` (`spell`), on every tracked turn (C20) [run] |
| Social interaction, exploration, travel, vehicles | 1443 | `excluded` | narration and judgement |
| Vision, light, obscured areas, special senses | 1527 | `app` | the app knows who sees what: `mode`, or the Blinded condition |
| Interacting with objects, carrying, breaking objects | 1575 | `excluded` | narration; objects aren't combatants |
| Burning, Dehydration, Malnutrition, Suffocation | 1639 | `tool` | (C23b) `effect` `name: "Burning"` (1d4 Fire at the start of each turn) and `"Suffocating"` (1 Exhaustion level at the end of each turn, all gone when it ends); `save` `source: "Malnutrition"` (DC 10 CON or 1 Exhaustion level); `condition` `source: "Dehydration"` (1 level). Counting the days and the breath held (1 + CON modifier minutes) is the app's: the Scene has no clock [run] |
| Falling | 1646 | `tool` | `damage` with `fall` (feet): 1d6 a 10 ft, at most 20d6, Prone [run] |

## Combat

| Rule | SRD line | Status | How |
|---|---|---|---|
| Initiative: a DEX check, highest first | 1754 | `tool` | `initiative`; `Combatant.initiative` when it isn't `checks.dex`; (C27) a creature arriving mid-fight rolls and joins the order, round and turn kept; rolled again with no one new it is refused [run] |
| Surprise: Disadvantage on Initiative | 1754 | `tool` | `initiative` with `surprised` [run] |
| Initiative ties | 1754 | `app` | the tool's order stands; the DM or players may reorder `Scene.order` |
| Turns in order, rounds counted | 1784 | `tool` | `turn`: next in `order`, skipping the dead and those out at 0 HP [run] |
| Movement, position, difficult terrain, creature size and space | 1851 | `excluded` | distances and positions |
| Dropping Prone and standing up | 1885 | `tool` | (C23b) `condition` `source: "Dropping Prone"` on itself: refused when its Speed is 0 (Grappled, Restrained and the like); `end` `what: "Prone"` to stand is refused the same way (the movement cost is positions) [run] |
| Unseen attackers and targets | 1968 | `tool` | the Invisible condition (Hidden, Invisibility) gives it; a guess at a location is `mode` [run] |
| An attacker that sees an Invisible target (Truesight, Blindsight, See Invisibility) | 1968 | `tool` | traits `Truesight`, `Blindsight`, `See Invisibility`, or the See Invisibility effect. A sense's range is the app's [run] |
| Cover: half +2, three-quarters +5 to AC and DEX saves | 1995 | `tool` | `cover` on `attack` and `save` [run] |
| Total cover: can't be targeted | 2030 | `app` | the app or model doesn't call the tool |
| Range, long range (Disadvantage), ranged attacks in close combat | 2038 | `excluded` | distances; the model passes `mode: "disadvantage"` |
| Reach | 2078 | `excluded` | distances |
| Opportunity Attacks | 2085 | `tool` | `attack` off the attacker's turn with `reaction: true` (C28: on a tracked turn too; without it, refused): the reaction is spent; (C28) one melee attack with a weapon or an Unarmed Strike, so an off-turn spell or ranged attack is refused unless readied or a legendary action; who provokes is positions [run] |
| Mounted combat | 2102 | `excluded` | positions; a mount is a combatant of the app's |
| Underwater combat | 2138 | `app` | `mode: "disadvantage"`; Fire Resistance through `resist` |
| Unarmed Strike: damage, Grapple, Shove | 34496 | `tool` | `attack` "Unarmed Strike": the sheet's entry, or for a creature that lists none STR + Proficiency Bonus to hit and 1 + STR Bludgeoning (`checks.str`, `prof`); `grapple`, `shove` [run] |
| Grappling: save, escape as an action | 33487 | `tool` | `grapple`: STR or DEX save against 8 + STR + PB; `check` with `ends: "Grappled"` [run] |
| Two-weapon fighting (the Light property's extra attack) | 20340 | `tool` | `attack` with `offhand`: the Bonus Action, no positive modifier on damage [run] |

## Damage and Healing

| Rule | SRD line | Status | How |
|---|---|---|---|
| Hit Points and the HP maximum | 2162 | `tool` | `hp`, `maxHp`; never above the maximum |
| Damage roll, damage types | 2190 | `tool` | `attack`, `save`, `damage`: dice rolled by the tool, each part typed [run] |
| Critical Hit: the damage dice twice | 2205 | `tool` | `attack`: every part's dice doubled, riders too (Sneak Attack, smites, marks) [run] |
| Saving throws and damage: half on a success | 2213 | `tool` | `save`: `half` (false: none), rolled once for all targets [run] |
| Resistance and Vulnerability, in order, each once | 2240 | `tool` | `resist`, `vuln` per damage type, rounded down [run] |
| Immunity to a damage type or a condition | 2271 | `tool` | `immune` holds both [run] |
| Healing | 2278 | `tool` | `heal`: spell, potion, dice or amount [run] |
| Dropping to 0 HP: Unconscious, dying | 2305 | `tool` | a creature with `deathSaves` set [run] |
| Instant death from massive damage | 2310 | `tool` | leftover damage equal to the HP maximum kills [run] |
| Monster death at 0 HP | 2313 | `tool` | a creature without `deathSaves` is out at 0 HP: it takes no turn, action, attack or check (C20) [run] |
| Death saving throws: 10+, three of each, 1 and 20 | 2341 | `tool` | `death_save`, one a turn; `turn` says when one is due [run] |
| Damage at 0 HP: a failure, two from a Critical Hit | 2360 | `tool` | `attack`, `save`, `damage` add them; a hit within 5 ft on an Unconscious creature is a crit [run] |
| Stabilizing a character | 2365 | `tool` | `check` with `stabilize`; three successes; `restore` Spare the Dying [run] |
| A Stable creature regains 1 HP after 1d4 hours | 2374 | `app` | time outside a fight is the app's |
| Knocking out a creature | 2284 | `tool` | `attack` with `knockOut`: 1 HP and Unconscious; ends at a Short Rest, on healing, or first aid. [run] |
| Temporary Hit Points: lost first, don't stack, not healing | 2376 | `tool` | `heal` with `temp` (`replaceTemp` to take fewer); gone at a Long Rest [run] |
| A dead creature can't be healed | 33256 | `tool` | `heal` refuses; `restore` brings it back |

## Rests

| Rule | SRD line | Status | How |
|---|---|---|---|
| Short Rest: spend Hit Point Dice | 34154 | `tool` | `rest` `kind: "short"` with `spend`: each die + CON, at least 1; (C27) effects with less than an hour left, and concentration of an hour or less, end [run] |
| Long Rest: all HP and Hit Point Dice, Exhaustion -1 | 33796 | `tool` | `rest` `kind: "long"`; temporary HP and concentration end; slots, uses, HP maximum loss back; (C27) effects with less than 8 hours left end, and the result names them [run] |
| A rest needs 1 HP | 33796 | `tool` | `rest` refuses a creature at 0 HP |
| Interrupting a rest; one Long Rest in 24 hours | 33796 | `app` | time and interruptions are the app's; `rest` refuses to start on a tracked turn unless `fightOver: true`, which ends the turn order (C20) |
| Hit Point Dice | 33583 | `tool` | `hitDice` by size; all back on a Long Rest [run] |

## Conditions

| Rule | SRD line | Status | How |
|---|---|---|---|
| Blinded: attack rolls | 32740 | `tool` | `attack`: Disadvantage on its own, Advantage against it; failing sight checks is the DM's [run] |
| Charmed: can't attack or target the charmer with harm | 32959 | `tool` | with `by`: `attack` refused, `save` and `damage` with `by` too [run] |
| Charmed: the charmer's Advantage on social checks | 32959 | `tool` | (C23b) `check` with `influence`: a target Charmed by the one who checks (an effect of its own in the scene) gives Advantage by itself [run] |
| Deafened | 33273 | `app` | failing hearing checks is the DM's; nothing in a roll |
| Exhaustion: -2 per level on D20 Tests, death at 6 | 33402 | `tool` | `exhaustion`; `condition` or `save` with "Exhaustion" adds a level [run] |
| Exhaustion: Speed -5 ft per level | 33402 | `excluded` | distances |
| Frightened: Disadvantage on checks and attacks | 33474 | `tool` | applied always: whether the source is in line of sight is the app's (remove it, or `mode`) [run] |
| Frightened: can't move closer | 33474 | `excluded` | positions |
| Grappled: Disadvantage on attacks at anyone but the grappler | 33418 | `tool` | with `by`; ends when the grappler can't act [run] |
| Grappled: Speed 0, dragged | 33418 | `excluded` | distances |
| Incapacitated: no action, Bonus Action or reaction; concentration ends | 33652 | `tool` | `attack` and spells refused; Disadvantage on Initiative [run] |
| A creature that can't act using a non-spell ability through `save` | 33652 | `tool` | a listed ability (`uses`, `recharge`) is refused while `by` can't act, as `attack` and spells are (C13); an unlisted one is the app's [run] |
| Invisible: Advantage on its attacks and Initiative, Disadvantage against it | 33737 | `tool` | `attack`, `initiative`; Faerie Fire switches it off [run] |
| Paralyzed: fails STR and DEX saves, Advantage against, crit within 5 ft | 33931 | `tool` | `save`, `attack` (`within5`) [run] |
| Petrified: Resistance to all damage, immune to Poisoned, fails STR and DEX saves | 33971 | `tool` | `damage`, `save`, `attack` [run] |
| Poisoned: Disadvantage on attacks and checks | 33933 | `tool` | `attack`, `check` [run] |
| Prone: own attacks, attacks within 5 ft and at range | 34012 | `tool` | `attack` (`within5`); standing up is `end` [run] |
| Restrained: attacks both ways, Disadvantage on DEX saves | 34074 | `tool` | `attack`, `save` [run] |
| Stunned: fails STR and DEX saves, Advantage against | 34374 | `tool` | `save`, `attack` [run] |
| Unconscious: Prone too, fails STR and DEX saves, crit within 5 ft | 34525 | `tool` | `attack`, `save` [run] |
| A condition put on directly, timed or held | 33002 | `generic` | `condition`: `add`, `by`, `until`, `escape`; any name is kept, known or not [run] |
| A condition that doesn't stack with itself | 33002 | `tool` | a creature already in it isn't given it twice; it ends when its last source does |

## Other glossary rules

| Rule | SRD line | Status | How |
|---|---|---|---|
| Concentration: one spell, a CON save on damage (DC 10 or half, at most 30) | 32984 | `tool` | `concentrating`; ends on a new one, 0 HP, Incapacitated [run] |
| Concentration on a spell that has no condition and no modifier (Wall of Fire, Heat Metal, Fly) | 32984 | `tool` | `save` with `concentration` (no conditions needed) or `effect` `custom` with `concentration` records it [run] |
| Heroic Inspiration: reroll one die | 33546 | `tool` | `inspire` with `heroic`; `heroic` on a roll, `heroicDamage` on a hit [run] |
| Bloodied | 32757 | `app` | half HP is the app's to read; nothing triggers on it |
| Curses and magical contagions | 33107 | `app` | no curse state; conditions through `condition` |
| Area of effect shapes | 33029 | `excluded` | positions: the model names every creature in the area as `targets` |
| Simultaneous effects | 34180 | `app` | the order of calls is the order |
| Shape-shifting | 34144 | `tool` | `wild_shape`, and the form spells through `effect` `form` (spells.md): conditions, concentration and effects carry over, one form at a time, and a creature reverts when it dies |
| Improvised weapons | 33632 | `app` | an entry in `attacks` |
| Teleportation, flying, jumping, climbing, swimming, speed | 34454 | `excluded` | distances and positions |
| Poison (the Gameplay Toolbox's list), traps | 33207 | `tool` | (C23b) `save` `source`: the 14 sample poisons by name (Assassin's Blood to Wyvern Poison: the DC, dice, Poisoned and its duration, Unconscious where the poison gives it; typed numbers refused). Buying and applying them is the app's inventory [run] |
| Traps (the Gameplay Toolbox's eight samples) | 35449 | `generic` | `save` or `attack` with the trap's DC, bonus and dice from its text and its "At Higher Levels" table. Left for a later batch: eight tables of DC and dice by level band, bounded but not built in C23b |
| Character creation: ability scores and modifiers, Proficiency Bonus by level, Hit Points by level, proficiencies | 61 | `app` | the sheet's job by the SRD's own terms ("record ... on your character sheet"): the library reads the results as `checks`, `saves`, `prof`, `level`, `maxHp`, `attacks`; it builds no character |
| Level advancement and the class tables: features by level, spell slots by class level, cantrips and prepared spells | 3288 | `app` | the sheet's: the app sets `slots`, `uses`, `traits`, `attacksPerAction`. A cantrip's dice and beams by level are the tools' (spells.md) |
| Multiclassing: the Multiclass Spellcaster table, Pact Magic alongside it | 3762 | `app` | the sheet's: the app sets the combined `slots` (Pact slots with `pact: true`) |
