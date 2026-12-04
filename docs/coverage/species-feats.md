# Coverage: species traits and feats

Part of the [coverage table](index.md): the status key is there. Traits that are only senses, languages, Speed or size are grouped. `[run]`: confirmed by running the handler through `dndTools`. Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).

## Species

| Rule | SRD line | Status | How |
|---|---|---|---|
| Size, Speed, Darkvision (every species) | 19578 | `excluded` | distances and senses; `size` is read by `grapple`, `shove` and Push |
| Dragonborn: Breath Weapon | 19667 | `tool` | `save` `source: "Breath Weapon"`, `by`: DEX against 8 + CON modifier + Proficiency Bonus, 1d10 (2d10 at level 5, 3d10 at 11, 4d10 at 17) of the sheet's `breath` type, half on a success; typed dice or a type that differ are refused (C22). A `uses` entry with `replaces: true` makes it one attack of the Attack action [run] |
| Dragonborn: Damage Resistance | 19682 | `app` | `resist` on the sheet |
| Dragonborn: Draconic Flight | 19691 | `excluded` | distances |
| Dwarf: Dwarven Resilience (Poison Resistance) | 19711 | `app` | `resist` on the sheet |
| Dwarf: Dwarven Resilience (Advantage on saves against Poisoned) | 19711 | `tool` | the trait: Advantage on a `save` whose `conditions` or effect would give Poisoned, and on its repeat saves [run] |
| Dwarf: Dwarven Toughness | 19714 | `app` | the sheet's `maxHp` |
| Dwarf: Stonecunning | 19717 | `excluded` | senses |
| Elf: Fey Ancestry (Advantage on saves against Charmed) | 19783 | `tool` | as Dwarven Resilience, for Charmed [run] |
| Elf: Trance | 19788 | `tool` | trait: Sleep never puts it to sleep; the 4-hour Long Rest is the app's |
| Elf: Elven Lineage spells (Drow, High Elf, Wood Elf) | 19732 | `tool` | `uses` entries with the spells' names pay before a slot |
| Elf: Keen Senses | 19786 | `app` | the sheet's `skills` |
| Gnome: Gnomish Cunning | 19801 | `tool` | (C23b) trait "Gnomish Cunning": Advantage on INT, WIS and CHA saves, by itself [run] |
| Gnome: Gnomish Lineage (Forest, Rock) | 19802 | `app` | cantrips and narration |
| Goliath: Giant Ancestry, Fire's Burn, Frost's Chill | 19842 | `tool` | (C23b) `damage` `source: "Fire's Burn"` (1d10 Fire) or `"Frost's Chill"` (1d6 Cold; the Speed reduction is positions), `by`: the trait, the tool's dice (typed ones refused), a use of the `uses` entry "Giant Ancestry" spent [run] |
| Goliath: Giant Ancestry, Hill's Tumble | 19842 | `tool` | (C23b) `condition` `source: "Hill's Tumble"`, `by`, `add: ["Prone"]`: the trait, a Large or smaller target, a "Giant Ancestry" use spent [run] |
| Goliath: Giant Ancestry, Stone's Endurance (reaction: 1d12 + CON off the damage) | 19842 | `tool` | `react` `Stone's Endurance` (the trait, `checks.con`, its listed uses): 1d12 + CON off the held hit [run]; `attack` holds the hit for it by itself (C21) |
| Goliath: Giant Ancestry, Storm's Thunder | 19842 | `tool` | (C23b) `damage` `source: "Storm's Thunder"`, `by`: 1d8 Thunder, its Reaction and a "Giant Ancestry" use spent |
| Goliath: Giant Ancestry, Cloud's Jaunt | 19842 | `excluded` | distances |
| Goliath: Large Form | 19872 | `tool` | (C23b) `effect` `name: "Large Form"`: the trait and character level 5, a Bonus Action, Advantage on Strength checks for 10 minutes (the size and the +10 feet of Speed are positions), once a Long Rest (a `uses` entry of its name, or the sheet's `spent`) [run] |
| Goliath: Powerful Build | 19880 | `tool` | (C23b) trait "Powerful Build": Advantage on the `check` that ends Grappled, by itself [run] |
| Halfling: Brave (Advantage on saves against Frightened) | 19891 | `tool` | as Dwarven Resilience, for Frightened [run] |
| Halfling: Luck | 19896 | `tool` | trait "Halfling Luck" (or the SRD's "Luck": `TRAIT_ALIASES`): a natural 1 on a D20 Test is rerolled, a player's own `d20` too [run] |
| Halfling: Halfling Nimbleness, Naturally Stealthy | 19893 | `excluded` | positions |
| Human: Resourceful | 19910 | `tool` | (C23b) trait "Resourceful": `rest` (long) gives Heroic Inspiration [run] |
| Human: Skillful, Versatile | 19911 | `app` | the sheet |
| Orc: Adrenaline Rush | 19921 | `tool` | `heal` `source: "Adrenaline Rush"`, `by`: temporary HP equal to the sheet's `prof` (C22); a `uses` entry is spent [run]; the Dash and its Bonus Action aren't |
| Orc: Relentless Endurance | 19929 | `tool` | (C23b) trait "Relentless Endurance": the first drop to 0 HP that doesn't kill leaves 1 HP, once a Long Rest (`rest` brings it back) [run] |
| Tiefling: Fiendish Legacy (Resistance, spells) | 19943 | `app` | `resist` on the sheet; `uses` entries for its spells |
| Tiefling: Otherworldly Presence | 19955 | `app` | a cantrip, narration |

## Origin and general feats

| Rule | SRD line | Status | How |
|---|---|---|---|
| Alert: Initiative Proficiency | 20029 | `app` | the sheet's `Combatant.initiative` [run] |
| Alert: Initiative Swap | 20029 | `app` | reorder `Scene.order` |
| Magic Initiate | 20039 | `tool` | a `uses` entry with the spell's name pays before a slot |
| Savage Attacker | 20064 | `tool` | trait: weapon damage dice rolled twice, once a turn [run] |
| Skilled | 20072 | `app` | the sheet's `skills` |
| Ability Score Improvement | 20083 | `app` | the sheet |
| Grappler: Punch and Grab (damage and a grapple on one Unarmed Strike) | 20092 | `tool` | `grapple` `punch` after the Unarmed Strike's hit this turn: no further attack, once a turn [run] |
| Grappler: Attack Advantage against a creature it grapples | 20092 | `tool` | the trait: `attack` has Advantage against a creature it grapples [run] |
| Grappler: Fast Wrestler | 20092 | `excluded` | distances |

## Fighting Style feats

| Rule | SRD line | Status | How |
|---|---|---|---|
| Archery | 20111 | `app` | the sheet's `toHit` |
| Defense | 2533 | `app` | the sheet's `ac` |
| Great Weapon Fighting (a 1 or 2 on a damage die counts as 3) | 20124 | `tool` | the trait, on an attack with `twoHanded`: the weapon's 1s and 2s count as 3 [run] |
| Two-Weapon Fighting (the modifier on the off-hand damage) | 20134 | `tool` | the trait: `attack` `offhand` keeps the modifier [run] |

## Epic Boon feats

| Rule | SRD line | Status | How |
|---|---|---|---|
| Boon of Combat Prowess (a miss becomes a hit, once a turn) | 20146 | `tool` | `attack` `prowess`: Peerless Aim, once until the start of the attacker's next turn [run] |
| Boon of Dimensional Travel | 20156 | `excluded` | distances |
| Boon of Fate (2d4 on a D20 Test near it) | 20166 | `tool` | `fate` (and `fatePenalty`, `save`'s `fateOn`) on `attack`, `check`, `save` and `death_save`; `initiative` brings the use back; the 60 feet are the app's [run] |
| Boon of Irresistible Offense | 20185 | `tool` | the trait: its Bludgeoning, Piercing and Slashing damage ignores Resistance (`attack`, `save` and `damage` with `by`, a held hit); a 20 on the d20 adds `scores.str` or `scores.dex` [run] |
| Boon of Spell Recall | 20200 | `tool` | the trait: every tool that spends a slot of level 1 to 4 rolls the 1d4 and keeps the slot on a match [run] |
| Boon of the Night Spirit | 20213 | `tool` | (C23b) `effect` `name: "Merge with Shadows"` (a Bonus Action: Invisible until it acts or reacts; Dim Light or Darkness is the model's to say) and `"Shadowy Form"` (Resistance to all damage but Psychic and Radiant), each needing the trait [run] |
| Boon of Truesight | 20225 | `app` | senses |
