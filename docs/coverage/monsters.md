# Coverage: stat blocks, recurring monster traits and the SRD Beasts

Part of the [coverage table](index.md): the status key is there. The library holds no monster list: the app maps a stat block into a `Combatant` (AC, HP, saves, attacks, `traits`, `resist`, `immune`, `recharge`, `uses`, `legendaryActions`, `legendary`, `regenerate`). These rows say what the tools then do with it. The number after a trait is how many SRD stat blocks carry it. `[run]`: confirmed by running the handler through `dndTools`. Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).

## Stat block rules

| Rule | SRD line | Status | How |
|---|---|---|---|
| AC, Initiative, HP, ability scores, saves, skills | 43425 | `app` | mapped into `ac`, `initiative`, `hp`, `saves`, `skills`, `checks` |
| Resistances, Vulnerabilities, Immunities (damage and conditions) | 43597 | `tool` | `resist`, `vuln`, `immune` [run] |
| Senses (Blindsight, Truesight, Darkvision, Tremorsense) | 43664 | `app` | who sees whom is the app's; see the Invisible gap in rules.md |
| Gear, ammunition, languages, telepathy, CR and XP | 43629 | `excluded` | items and narration |
| Attack notation: an attack roll, Hit damage | 43914 | `tool` | an `attacks` entry; `attack` [run] |
| Attack notation: a Hit's rider (Prone, Grappled with an escape DC, Poisoned) | 43914 | `tool` | `Attack.riders` (C22, `riders.ts`): conditions on a hit, a size limit, a save first, a grapple's escape DC, how long (`until`), a charge (`attack` `charged: true`), extra damage, other dice against a Bloodied target or on a charge; `advHurt` (Advantage against a target without all its HP). Applied by `attack`, and by a held hit when it lands [run] |
| Saving throw effect notation: Failure, Success, half damage | 43932 | `tool` | (C23b) `Combatant.actions` (a stat block's own save and damage actions, as `attacks` holds its attack rolls): `save` `source` with `by` rolls the action from the list (ability, DC, dice, half or none, conditions, repeat, duration); a typed ability or dice that differ are refused, a typed DC replaced. An action in no list still goes through `save` with typed numbers [run] |
| Multiattack | 43949 | `tool` | `attacksPerAction`: the attacks counted on its tracked turn [run] |
| A Multiattack that uses another ability besides its attacks ("makes two Rotting Fist attacks and uses Dreadful Glare", "uses Fling, Lightning Strike, or Swallow", "uses Antennae twice") | 43949 | `tool` | (C27) `also` names the action, spell or "Spellcasting" (`alsoTimes` for twice): on its tracked turn that use takes no action of its own while the turn's action is the Attack action, once (or `alsoTimes`); counted, not sequenced. "Three attacks or X twice" (Planetar) is not modelled [run] |
| A Multiattack that mixes attacks with another ability ("It can replace one attack with a use of Spellcasting to cast Scorching Ray", "with a use of Vortex") | 43949 | `tool` | (C25) `swaps` names the spell, stat action or "Spellcasting" on the sheet: it is counted as one of the Attack action's attacks, one swap a turn for spells and actions together, and the result says so; `{ name, attacks: 2 }` takes two ("replace two attacks", the Young Brass Dragon) and `{ name, any: true }` may replace each ("replace any attack", the Guardian Naga); `versions` gives a "level 3 version" its level; a `uses` or `recharge` entry's `replaces: true` does the same. ponytail: "replace two attacks" (one stat block's Sleep Breath) counts as one [run] |
| Spellcasting: At Will and X/Day spells | 43957 | `tool` | `uses` entries with the spell's name; At Will: `atWill`, with `versions` (`{ command: 2 }`) for a "level 2 version" (C25); (C27) an X/Day spell's `versions` or its `uses` entry's `level` casts it at that level from the use ("2/Day Each: Fireball (level 4 version)"), and a `recharge` entry with `casts` pays for its spell, as a Bonus Action with `bonus` (a Vampire's Charm); the spell's own tool. An attack spell needs no `attacks` entry when the sheet has `prof` and `spellMod` (C25) (C26) the sheet says `slots: []` (`auditScene` asks every creature for `slots`): then a leveled spell it doesn't list is refused, and an At Will spell isn't cast above its stat block's level |
| Bonus Actions | 43980 | `tool` | `act` `bonus` or `action: "Bonus Action"` with the stat block's trait as `feature`: the turn's Bonus Action (and its listed uses); what it does is its own tool's or the model's [run] |
| Reactions | 43989 | `tool` | one a round; `attack` holds a hit by itself for Parry, Shield (a "Shield" trait or `uses` entry) and the other reactions `react` knows; an off-turn `attack` spends it [run] |
| A reaction with its own text (Protective Magic's Counterspell, a redirect, a riposte with a save) | 43989 | `tool` | `act` `action: "Reaction"` spends it; on a held hit `react` with the trait and `ac`, `reduce` or `resist`; Counterspell is `save` by name [run] |
| Legendary Actions: one after another creature's turn, a count a round | 43993 | `tool` | `legendaryAction: true` on `attack`, `save`, `effect`, `act`, `heal` and `damage` (with `by`); back at the start of its turn [run] |
| A spell as a legendary action ("Fiery Rays. The dragon uses Spellcasting to cast Scorching Ray", Commanding Presence, Sonic Boom) | 44090 | `tool` | (C25) `attack` or `save` with `legendaryAction: true`: a beam spell's rays are a call each and one legendary action (`Turn.rays`); the spell's level is its `versions` entry's; At Will ones spend no slot [run] |
| Legendary Resistance | 44090 | `tool` | `legendary`: a failed save becomes a success, a use spent; kept when failing would change nothing, or when `save` `keepLegendary` names the creature (its choice) [run] |
| Legendary Resistance and Legendary Actions "in Lair" | 44090 | `app` | the app sets the higher numbers when the fight is in the lair |
| Limited Usage: X/Day | 44012 | `tool` | a `uses` entry with the ability's name: spent by `save`, `attack`, `heal` naming it; back by `back` [run] |
| Limited Usage: Recharge X-Y | 44019 | `tool` | `recharge: [{ name, min }]`: spent on use, a d6 at the start of its turn [run] |
| Limited Usage: Recharge after a Short or Long Rest | 44028 | `tool` | `rest` brings a spent Recharge ability and `uses` back |
| A listed ability is the turn's action | 43908 | `tool` | Fire Breath then a full Multiattack is refused; `replaces: true` makes it one attack [run] |
| A monster that can't act using a listed ability | 43908 | `tool` | a listed ability (`uses`, `recharge`) is refused while `by` can't act (C13); an unlisted one is the app's [run] |
| Monster death at 0 HP; a notable NPC's death saves | 2313 | `tool` | no `deathSaves`: out at 0 HP; with it: dying like a character |
| Bloodied triggers | 32757 | `app` | half HP is the app's to read |

## Recurring traits and actions

| Rule | SRD line | Status | How |
|---|---|---|---|
| Magic Resistance (34) | 44498 | `tool` | trait: Advantage on saves against spells (`spell: true`) and magical effects (`magical: true`) [run] |
| Pack Tactics (18) | 49856 | `tool` | trait: Advantage with `ally: true` [run] |
| Regeneration (4) | 52131 | `tool` | `regenerate: { hp, stop, zero }`: at the start of its turn; a stop type switches it off; a Troll's 0 HP [run] |
| Undead Fortitude | 56598 | `tool` | trait: CON save DC 5 + the damage, unless Radiant or a crit [run] |
| Parry (7) | 44680 | `tool` | `react` `reaction: "Parry"` with `ac` on a held melee hit [run] |
| Breath weapons (Fire, Cold, Lightning, Acid, Poison Breath) | 45577 | `tool` | `save` with `by` and `source` naming the `recharge` entry [run] |
| Condition breaths (Sleep, Paralyzing, Slowing, Weakening, Repulsion Breath) | 45580 | `tool` | (C23b) an entry in `actions` with `conditions`, `repeat`, `rounds` and `then` (a second failure's condition); its Recharge through `recharge` |
| Frightful Presence (4) | 45088 | `tool` | (C23b) an entry in `actions` (WIS, Frightened, `repeat`, `rounds: 10`); its use through `uses` [run] |
| Swallow (7), Engulf | 44823 | `tool` | (C23b) an entry in `actions` with `conditions`, `size`, `needs` and `each`: the save, Blinded and Restrained held by the swallower, the acid at the start of each of its turns, all ending when it dies [run] |
| Swallow: the swallowed creature cut free (30 damage or more on a single turn from it) | 44823 | `generic` | `end` on the swallowed creature when the model sees the damage reached: the rule needs a tally of damage by dealer and turn that `Turn` doesn't keep |
| Constrict, Tentacle, a bite that grapples | 44888 | `tool` | (C23b) an attack's `riders` (C22) or an entry in `actions` with `escape` and `size`: Grappled held by the creature at its escape DC [run] |
| Pounce, Trample, Charge, a bite that knocks Prone | 45091 | `tool` | (C23b) an attack's `riders` (C22: `charge` with `charged: true`), or an entry in `actions` with `needs: "Prone"` (a Trample) [run] |
| Life Drain (3): the HP maximum falls by the damage | 54287 | `tool` | an attack's `lowersMax` or `save`'s `lowersMax` (true, or the one damage type that counts; the Wight's save with `half: false`) [run] |
| Death Burst (5) | 51086 | `tool` | (C23b) an entry in `actions` with `passive`: `save` runs it though its creature is dead [run] (C26) only once its creature is at 0 Hit Points or dead, and once: by the name (Death Burst, Death Throes) or `death: true` on the action |
| Fire Aura (4), damage to a creature that touches or hits it | 44483 | `tool` | (C23b) an entry in `actions` with no save: `damage` `source`, `by` rolls it (typed dice refused); with `touch` a creature that hits it with a melee attack roll takes it by itself [run] |
| Sunlight Sensitivity (5) | 47508 | `tool` | (C23b) `effect` `name: "Sunlight"` on a creature with the trait while the app says it is in sunlight: Disadvantage on its attack rolls and ability checks [run] |
| Swarm (7): no HP regained, no temporary HP | 47081 | `tool` | the trait: `heal`, Heroism and Aid give it no HP; a rest isn't refused (the app doesn't rest a swarm's HP back) [run] |
| Shape-Shift (13) | 47418 | `app` | the app swaps the statistics |
| Spellcasting (47) | 45054 | `tool` | see the stat block rule above |
| Invisibility as an action (5) | 50420 | `tool` | (C23b) `effect` `name: "Invisibility"` with `free` naming its `uses` entry, or `Combatant.atWill`: no slot, the action taken, the use spent |
| Nimble Escape (6) | 48786 | `tool` | `act` `Disengage` with `bonus` and `feature: "Nimble Escape"`; Hide through `hide` `cunning` |
| Divine Aid, Hurl Flame, Guiding Light and other spell-like actions | 46989 | `tool` | (C23b) an attack in `attacks`, an entry in `actions`, or a spell's own tool with `free` naming the `uses` entry ("Divine Aid") or listed in `atWill`: the tool spends the use and no slot [run] |
| Diabolical, Demonic and Exalted Restoration | 44756 | `app` | where it revives is narration; the app removes the combatant |
| Immutable Form (4) | 46465 | `tool` | the trait: Polymorph, Animal Shapes, Shapechange and True Polymorph refuse the creature [run] |
| Amorphous (4), Incorporeal Movement (4) | 46465 | `app` | narration |
| Amphibious, Hold Breath, Water Breathing, Spider Climb, Web Walker, Ice Walk, Flyby, Leap, Standing Leap, Teleport, Misty Step, Siege Monster, Illumination, Terrain | 44061 | `excluded` | movement, positions and objects (Flyby: the model doesn't call the Opportunity Attack) |
| Coven Magic, Protective Magic | 49539 | `app` | shared slots are the app's; Protective Magic's Shield is `react` |

## SRD Beasts

| Rule | SRD line | Status | How |
|---|---|---|---|
| The 64 Beasts of CR 1 or less (Ape to Wolf) | 56648 | `tool` | `BEASTS`: AC, HP, size, Speed, all six ability modifiers, listed saves, skills and defenses, attacks, Multiattack count; `wild_shape` takes one by name, and the form spells through `effect` `form` [run] |
| A Beast's rider on a hit (a Wolf's Prone, a Giant Spider's poison, a Constrictor Snake's grapple) | 60309 | `tool` | the tables carry them (C22): 30 attacks with `riders`, 3 with `advHurt`, filled from the SRD text and checked by `scripts/beast-riders.py`; a form takes them [run]. A Beast's own save action (Constrict, Web) and a swallow stay `save` and `condition` |
| A Beast's traits (Pack Tactics, Keen senses, Charge, Pounce, Flyby) | 58908 | `tool` | `Beast.traits` (C22): the ones a rule reads, Pack Tactics (9), Bloodied Fury (2: Advantage while Bloodied) and Nimble Escape (3), joined to the creature's own in Wild Shape and a form [run]; a charge is the attack's rider; Flyby, Agile and the senses are positions and narration |
| The Ape's Rock (Recharge 6) | 56671 | `tool` | a `recharge` entry while in the form |
| Beasts above CR 1 (the 20 of CR 2 to 8: Giant Ape, Mammoth, Tyrannosaurus Rex, ...) | 57546 | `tool` | `HIGH_BEASTS`, as `BEASTS`: the forms Polymorph, Animal Shapes, Shapechange and True Polymorph take by name (`wild_shape` stays at CR 1; a Moon Druid's forms aren't in the SRD) [run] |
| Beasts as mounts, familiars and companions | 60241 | `app` | combatants of the app's |
