# Coverage: weapons, armor and combat gear

Part of the [coverage table](index.md): the status key is there. Magic items are out of scope by decision, except the Potions of Healing. `[run]`: confirmed by running the handler through `dndTools`. Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).

## Weapon properties

| Rule | SRD line | Status | How |
|---|---|---|---|
| Weapon proficiency | 20303 | `app` | the sheet's `toHit` |
| Ammunition | 20313 | `app` | the count is the app's inventory |
| Finesse | 20326 | `tool` | `attacks[].finesse`: Sneak Attack reads it, Rage's damage follows the higher of STR and DEX |
| Heavy (Disadvantage below STR or DEX 13) | 20333 | `app` | no ability scores in the Scene: `mode: "disadvantage"` |
| Light: the extra attack as a Bonus Action | 20340 | `tool` | `attack` with `offhand`; `attacks[].light` set makes the tool check both weapons [run] |
| Loading | 20352 | `app` | one shot per action is the model's; the attack count doesn't know the property |
| Range (normal and long) | 20370 | `excluded` | distances; long range is `mode: "disadvantage"` |
| Reach | 20380 | `excluded` | distances |
| Thrown | 20386 | `app` | an `attacks` entry with `ranged: true` and `ability: "str"` |
| Two-Handed | 20395 | `app` | hands are the app's |
| Versatile | 20400 | `app` | two `attacks` entries, one for each grip |
| Improvised weapons | 20413 | `app` | an `attacks` entry (1d4, no proficiency) |
| Drawing or stowing a weapon with each attack | 32705 | `excluded` | narration |

## Weapon masteries

| Rule | SRD line | Status | How |
|---|---|---|---|
| Cleave | 20354 | `tool` | a hit offers one more attack on a second creature (`cleave: true`): no modifier on its damage, once a turn [run] |
| Graze | 20425 | `tool` | a miss deals the ability modifier (`attacks[].mod`) [run] |
| Nick | 20433 | `tool` | the `offhand` attack takes no Bonus Action [run] |
| Push | 20438 | `tool` | said on a hit (Large or smaller, 10 ft): no positions to move [run] |
| Sap | 20443 | `tool` | Disadvantage on the target's next attack roll before the attacker's next turn [run] |
| Slow | 20449 | `tool` | the Speed drop is said, and kept until the attacker's next turn [run] |
| Topple | 20456 | `tool` | CON save against 8 + the modifier + PB, or Prone [run] |
| Vex | 20464 | `tool` | Advantage on the attacker's next attack roll on that creature before the end of its next turn [run] |
| A mastery only for a character who can use it | 20407 | `app` | the app leaves `mastery` off an attack whose wielder can't |

## Armor and shields

| Rule | SRD line | Status | How |
|---|---|---|---|
| Armor Class from armor, DEX caps | 20950 | `app` | the sheet's `ac` |
| Shield: +2 AC | 20989 | `app` | in `ac`, with `shield` set so Mage Armor keeps it and Martial Arts is refused |
| Armor training: Disadvantage on STR and DEX D20 Tests, no spells | 20952 | `tool` | `untrained` on the combatant: Disadvantage on STR and DEX attacks, saves and checks, and spells refused [run] |
| Heavy armor's Strength requirement | 21004 | `excluded` | Speed |
| Stealth Disadvantage | 21006 | `app` | `mode: "disadvantage"` on `hide` and Stealth checks |
| Donning and doffing | 20994 | `app` | time |
| Mage Armor against worn armor | 28612 | `tool` | `armor: true` refuses it [run] |

## Combat gear

| Rule | SRD line | Status | How |
|---|---|---|---|
| Potion of Healing (and Greater, Superior, Supreme) | 21632 | `tool` | `heal` `spell: "Potion of Healing"`: 2d4+2 (4d4+4, 8d4+8, 10d4+20), the Bonus Action with `by`; the app removes the potion [run] |
| Acid, Alchemist's Fire, Holy Water (thrown in place of an attack) | 21407 | `tool` | `save` by name with `by` (the thrower) and one target: one of the Attack action's attacks, DC 8 + DEX + Proficiency Bonus computed (`checks.dex`, `prof`), the damage and Holy Water's Fiend or Undead only [run] |
| Alchemist's Fire: burning | 21417 | `tool` | a failed save leaves "Burning": 1d4 Fire at the start of each of its turns (`turn`), until `end` `what: "Burning"` (its action, or doused) [run] |
| Oil | 21548 | `tool` | `save` `source: "Oil"` with `by`: a failure covers it for 1 minute, and the next Fire damage it takes from any tool deals 5 more [run] |
| Poison, Basic | 21596 | `tool` | (C23b) `effect` `name: "Basic Poison"`: a Bonus Action coats a weapon for 1 minute; its next hit that deals Piercing or Slashing damage adds 1d4 Poison, once. (SRD 5.2.1 gives it no save: the old row was wrong.) [run] |
| Antitoxin | 21933 | `tool` | (C23b) `effect` `name: "Antitoxin"`: a Bonus Action, Advantage on saves to avoid or end Poisoned for 1 hour [run] |
| Net | 21536 | `tool` | `save` `source: "Net"` with `by`: one attack, the computed DC, Restrained on a failure, a Huge or larger creature succeeds; `check` `ends: "Restrained"` (DC 10 Athletics) frees it [run] |
| Caltrops, Ball Bearings, Hunting Trap | 21614 | `tool` | (C23b) `save` `source`: Caltrops (DC 15 DEX, 1 Piercing, Speed 0: positions), Ball Bearings (DC 10 DEX, Prone), Hunting Trap (DC 13 DEX, 1d4 Piercing, Speed 0 until freed); a typed DC that differs is refused; `check` `gear: "Hunting Trap: free"` (DC 13 Strength (Athletics), 1 Piercing on a failure) [run] (C26) the Hunting Trap's note says Speed 0 until the start of its next turn, then the length of its chain |
| Manacles, Chain, Rope, Lock | 21502 | `tool` | (C23b) `check` `gear` ("Manacles: bind", "Chain: escape", "Rope: burst", "Lock: pick"): the item's ability, skill and DC (typed ones that differ refused), an action; a bind needs `bound` Grappled, Incapacitated or Restrained (Manacles: Small or Medium) and is recorded (Manacles: Disadvantage on its attack rolls), an escape or burst ends it [run] |
| Healer's Kit: Stable without a check | 21842 | `tool` | `check` `stabilize` with `kit`: Stable with no check, a listed use spent [run] |
| Torch as a weapon | 21860 | `app` | an `attacks` entry (1 fire) |
| Spell Scroll | 21776 | `tool` | (C23b) the spell's own tool with `free: "Spell Scroll"`: no slot, the scroll's own save DC and attack bonus by the spell's level (13 and +5 to 19 and +11); a typed DC is refused. The reader's check for a spell above its level is `check` (DC 10 + the level), told in the text [run] |
| Spellcasting focus, component pouch | 21722 | `app` | components aren't modelled |
| Mounts, barding, vehicles | 22743 | `excluded` | positions; a mount is a combatant of the app's |
| Magic items other than healing potions | 23206 | `excluded` | by decision: weapons +1 to +3 through the sheet's numbers or `effect` `custom` |
| Everything else in Adventuring Gear and Tools | 21347 | `excluded` | narration and utility |
