# Coverage: species traits and feats

Part of the [coverage table](index.md): the status key is there. Traits that are only senses, languages, Speed or size are grouped. `[run]`: confirmed by running the handler through `dndTools`. Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).

## Species

| Rule | SRD line | Status | How |
|---|---|---|---|
| Size, Speed, Darkvision (every species) | 19578 | `excluded` | distances and senses; `size` is read by `grapple`, `shove` and Push |
| Dragonborn: Breath Weapon | 19667 | `tool` | `save` `source: "Breath Weapon"`, `by`: a `uses` entry with `replaces: true` makes it one attack of the Attack action [run] |
| Dragonborn: Damage Resistance | 19682 | `app` | `resist` on the sheet |
| Dragonborn: Draconic Flight | 19691 | `excluded` | distances |
| Dwarf: Dwarven Resilience (Poison Resistance) | 19711 | `app` | `resist` on the sheet |
| Dwarf: Dwarven Resilience (Advantage on saves against Poisoned) | 19711 | `gap` | no Advantage tied to the condition a save gives; `mode` is the model's to remember |
| Dwarf: Dwarven Toughness | 19714 | `app` | the sheet's `maxHp` |
| Dwarf: Stonecunning | 19717 | `excluded` | senses |
| Elf: Fey Ancestry (Advantage on saves against Charmed) | 19783 | `gap` | as Dwarven Resilience |
| Elf: Trance | 19788 | `tool` | trait: Sleep never puts it to sleep; the 4-hour Long Rest is the app's |
| Elf: Elven Lineage spells (Drow, High Elf, Wood Elf) | 19732 | `tool` | `uses` entries with the spells' names pay before a slot |
| Elf: Keen Senses | 19786 | `app` | the sheet's `skills` |
| Gnome: Gnomish Cunning | 19801 | `generic` | `effect` `custom` `advSaves: ["int", "wis", "cha"]`, no `rounds` [run] |
| Gnome: Gnomish Lineage (Forest, Rock) | 19802 | `app` | cantrips and narration |
| Goliath: Giant Ancestry, Fire's Burn, Frost's Chill | 19842 | `generic` | `damage` after the hit (not doubled on a crit); the uses are the app's |
| Goliath: Giant Ancestry, Hill's Tumble | 19842 | `generic` | `condition` `add: ["Prone"]` after the hit |
| Goliath: Giant Ancestry, Stone's Endurance (reaction: 1d12 + CON off the damage) | 19842 | `tool` | `react` `Stone's Endurance` (the trait, `checks.con`, its listed uses): 1d12 + CON off the held hit [run] |
| Goliath: Giant Ancestry, Storm's Thunder | 19842 | `generic` | `damage` on the attacker; its reaction isn't spent |
| Goliath: Giant Ancestry, Cloud's Jaunt | 19842 | `excluded` | distances |
| Goliath: Large Form | 19872 | `generic` | `effect` `custom` `advChecks: ["str"]`, `rounds: 100`, `bonusAction` |
| Goliath: Powerful Build | 19880 | `generic` | `mode: "advantage"` on the `check` that ends Grappled |
| Halfling: Brave (Advantage on saves against Frightened) | 19891 | `gap` | as Dwarven Resilience |
| Halfling: Luck | 19896 | `tool` | trait "Halfling Luck": a natural 1 on a D20 Test is rerolled, a player's own `d20` too [run] |
| Halfling: Halfling Nimbleness, Naturally Stealthy | 19893 | `excluded` | positions |
| Human: Resourceful | 19910 | `generic` | `inspire` with `heroic: true` after a Long Rest |
| Human: Skillful, Versatile | 19911 | `app` | the sheet |
| Orc: Adrenaline Rush | 19921 | `generic` | `heal` `temp`, `source: "Adrenaline Rush"`: a `uses` entry is spent [run]; the Dash and its Bonus Action aren't |
| Orc: Relentless Endurance | 19929 | `generic` | `effect` `custom` `ward: true`: the first drop to 0 HP leaves 1; put back by hand after a Long Rest [run] |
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
| Grappler: Punch and Grab (damage and a grapple on one Unarmed Strike) | 20092 | `gap` | `grapple` is always its own attack |
| Grappler: Attack Advantage against a creature it grapples | 20092 | `gap` | the tool knows who holds whom but adds nothing; `mode` is the model's to remember |
| Grappler: Fast Wrestler | 20092 | `excluded` | distances |

## Fighting Style feats

| Rule | SRD line | Status | How |
|---|---|---|---|
| Archery | 20111 | `app` | the sheet's `toHit` |
| Defense | 2533 | `app` | the sheet's `ac` |
| Great Weapon Fighting (a 1 or 2 on a damage die counts as 3) | 20124 | `gap` | the tool rolls the damage and has no floor on a die |
| Two-Weapon Fighting (the modifier on the off-hand damage) | 20134 | `gap` | `offhand` always strips a positive modifier; without `offhand` the Bonus Action isn't taken |

## Epic Boon feats

| Rule | SRD line | Status | How |
|---|---|---|---|
| Boon of Combat Prowess (a miss becomes a hit, once a turn) | 20146 | `deferred` | no input turns a miss into a hit |
| Boon of Dimensional Travel | 20156 | `excluded` | distances |
| Boon of Fate (2d4 on a D20 Test near it) | 20166 | `deferred` | no input adds or subtracts a die on someone else's roll |
| Boon of Irresistible Offense | 20185 | `deferred` | Resistance is always applied; no extra damage on a natural 20 |
| Boon of Spell Recall | 20200 | `deferred` | the 1d4 is a bare die; `free: true` then leaves the slot |
| Boon of the Night Spirit | 20213 | `generic` | `effect` `custom` `resist` while it applies; `condition` Invisible |
| Boon of Truesight | 20225 | `app` | senses |
