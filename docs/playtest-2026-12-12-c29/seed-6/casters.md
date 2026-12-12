# casters

Ended: won after 13 messages.

## Message 1
```
No turn has started: call initiative, then turn. Until then actions, Bonus Actions and slots a turn are not counted.
Orla: 32/32 HP, AC 12; slots L1 4/4, L2 3/3, L3 2/2; Hit Dice d6 5/5; Arcane Recovery ready.
Ada: 38/38 HP, AC 18; slots L1 4/4, L2 3/3, L3 2/2; uses Channel Divinity 2/2; Hit Dice d8 5/5.
Ogre: 68/68 HP, AC 11.
Goblin Red: 10/10 HP, AC 15.
Goblin Blue: 10/10 HP, AC 15.

An ogre and two goblins charge out of a ruin, 40 feet away. Start the fight.
```
- initiative {"who":["Orla","Ada","Ogre","Goblin Red","Goblin Blue"]}
  {"order":[{"name":"Orla","total":13},{"name":"Goblin Blue","total":13},{"name":"Ogre","total":13},{"name":"Goblin Red","total":7},{"name":"Ada","total":1}],"text":"Initiative: Orla 1d20+2 = [11] + 2 = 13; Ada 1d20 = [1] = 1; Ogre 1d20-1 = [14] - 1 = 13; Goblin Red 1d20+2 = [5] + 2 = 7; Goblin Blue 1d20+2 = [11] + 2 = 13. Order: Orla 13, Goblin Blue 13, Ogre 13, Goblin Red 7, Ada 1."}
- turn {"actor":"Orla"}
  {"actor":"Orla","round":1,"text":"Orla's turn."}

Initiative rolled — order: 1) Orla (13), 2) Goblin Blue (13), 3) Ogre (13), 4) Goblin Red (7), 5) Ada (1).

Orla's turn (round 1). Enemies are 40 feet away, having charged out of the ruin. Orla: 32/32 HP, AC 12, L1 4/4, L2 3/3, L3 2/2.

What does Orla do? (You have movement, an Action, a Bonus Action if you use one, and can cast spells using your slots.)

## Message 2 (orla)
```
Round 1. Order: Orla, Goblin Blue, Ogre, Goblin Red, Ada.
Orla's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: nothing yet.
Orla: 32/32 HP, AC 12; slots L1 4/4, L2 3/3, L3 2/2; Hit Dice d6 5/5; Arcane Recovery ready.
Ada: 38/38 HP, AC 18; slots L1 4/4, L2 3/3, L3 2/2; uses Channel Divinity 2/2; Hit Dice d8 5/5.
Ogre: 68/68 HP, AC 11.
Goblin Red: 10/10 HP, AC 15.
Goblin Blue: 10/10 HP, AC 15.

I cast Fireball so that it catches both goblins and the ogre. That's my turn.
```
- save {"targets":["Goblin Red","Goblin Blue","Ogre"],"ability":"dex","source":"Fireball","level":3,"spell":true,"by":"Orla"}
  {"source":"Fireball","ability":"dex","dc":15,"damage":{"amount":26,"dice":"8d6 = [1, 1, 6, 6, 2, 6, 3, 1] = 26 fire"},"saves":[{"target":"Goblin Red","saved":false,"d20":[2],"total":4,"text":"Goblin Red DEX save 1d20+2 = [2] + 2 = 4 vs DC 15: fail. 26 dealt. Goblin Red 0/10 HP, down.","hp":0,"dropped":true,"damage":{"amount":26,"dealt":26}},{"target":"Goblin Blue","saved":false,"d20":[10],"total":12,"text":"Goblin Blue DEX save 1d20+2 = [10] + 2 = 12 vs DC 15: fail. 26 dealt. Goblin Blue 0/10 HP, down.","hp":0,"dropped":true,"damage":{"amount":26,"dealt":26}},{"target":"Ogre","saved":true,"d20":[16],"total":15,"text":"Ogre DEX save 1d20-1 = [16] - 1 = 15 vs DC 15: success. Half: 13 dealt. Ogre 55/68 HP.","hp":55,"dropped":false,"damage":{"amount":13,"dealt":13}}],"text":"Fireball: 8d6 = [1, 1, 6, 6, 2, 6, 3, 1] = 26 fire. Level 3 slot spent (1 left). Goblin Red DEX save 1d20+2 = [2] + 2 = 4 vs DC 15: fail. 26 dealt. Goblin Red 0/10 HP, down. Goblin Blue DEX save 1d20+2 = [10] + 2 = 12 vs DC 15: fail. 26 dealt. Goblin Blue 0/10 HP, down. Ogre DEX save 1d20-1 = [16] - 1 = 15 vs DC 15: success. Half: 13 dealt. Ogre 55/68 HP."}

You cast Fireball (3rd-level) into the group.

Rolls/results: Fireball (8d6 = 26 fire). DC 15 Dexterity saves:
- Goblin Red failed (4) — takes 26 fire and is dropped to 0 HP.
- Goblin Blue failed (12) — takes 26 fire and is dropped to 0 HP.
- Ogre succeeded (15) — takes half (13) fire and is reduced to 55/68 HP.

Orla spent a 3rd-level slot. Your Action is used. Next: Goblin Blue's turn (but it's down).

## Message 3 [left-open]
```
Round 1. Order: Orla, Goblin Blue, Ogre, Goblin Red, Ada.
Orla's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: Magic action (Fireball); the turn's one spell slot (Fireball).
Orla: 32/32 HP, AC 12; slots L1 4/4, L2 3/3, L3 1/2; Hit Dice d6 5/5; Arcane Recovery ready.
Ada: 38/38 HP, AC 18; slots L1 4/4, L2 3/3, L3 2/2; uses Channel Divinity 2/2; Hit Dice d8 5/5.
Ogre: 55/68 HP, AC 11.
Goblin Red: 0/10 HP (out), AC 15.
Goblin Blue: 0/10 HP (out), AC 15.

Run the next turns until another player character is up.
```
- death_save {"who":"Goblin Blue"}
  REFUSED: Goblin Blue makes no death saves here: at 0 HP it's out.
- turn {"actor":"Goblin Blue"}
  REFUSED: Goblin Blue is at 0 HP and makes no death saves: it's out, and takes no turns.
- turn {"actor":"Ogre"}
  {"actor":"Ogre","round":1,"text":"Ogre's turn."}
- attack {"attacker":"Ogre","attack":"Greatclub","target":"Orla"}
  {"attacker":"Ogre","attack":"Greatclub","target":"Orla","d20":[13],"total":19,"ac":12,"hit":true,"crit":false,"pending":true,"hp":32,"dropped":false,"text":"Hit: 19 vs AC 12. Damage rolled, not applied yet: Greatclub 2d8+4 = [4, 4] + 4 = 12 bludgeoning. Orla can answer it with its Reaction: Shield. Ask its player (or decide for a monster), then call react with that reaction, or with \"none\" to land the hit as it is. Shield's +5 would not turn this hit (19 vs AC 17). Attack 1 of 1."}
- react {"reaction":"none"}
  {"attacker":"Ogre","attack":"Greatclub","target":"Orla","d20":[13],"total":19,"ac":12,"hit":true,"crit":false,"damage":{"parts":[{"type":"bludgeoning","amount":12}],"dealt":12},"hp":20,"dropped":false,"text":"It lands: Greatclub 2d8+4 = [4, 4] + 4 = 12 bludgeoning. 12 dealt. Orla 20/32 HP."}
- turn {"actor":"Goblin Red"}
  REFUSED: Goblin Red is at 0 HP and makes no death saves: it's out, and takes no turns.
- turn {"actor":"Ada"}
  {"actor":"Ada","round":1,"text":"Ada's turn."}

I ran the next turns up to Ada's turn.

- Goblin Blue: at 0 HP and "out" — it takes no turn.
- Ogre: its turn. It moved in and struck Orla with its greatclub.
  - Attack roll: hit (19 vs AC 12). Damage: 2d8+4 = 12 bludgeoning. Orla takes 12 and is now at 20/32 HP. (No reaction used.)
- Goblin Red: at 0 HP and "out" — it takes no turn.
- Ada's turn now begins (round 1). Ada: 38/38 HP, AC 18, slots L1 4/4 L2 3/3 L3 2/2.

What does Ada do? (You have movement, an Action, a Bonus Action if available, and reactions and slots.)

## Message 4 (ada)
```
Round 1. Order: Orla, Goblin Blue, Ogre, Goblin Red, Ada.
Ada's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: nothing yet.
Orla: 20/32 HP, AC 12; slots L1 4/4, L2 3/3, L3 1/2; Hit Dice d6 5/5; Arcane Recovery ready.
Ada: 38/38 HP, AC 18; slots L1 4/4, L2 3/3, L3 2/2; uses Channel Divinity 2/2; Hit Dice d8 5/5.
Ogre: 55/68 HP, AC 11.
Goblin Red: 0/10 HP (out), AC 15.
Goblin Blue: 0/10 HP (out), AC 15.

I cast Bless on Orla and myself. That's my turn.
```
- effect {"caster":"Ada","name":"Bless","targets":["Orla","Ada"],"concentration":true,"rounds":10,"level":1}
  NOT RUN: AI_InvalidToolInputError: Invalid input for tool effect: AI_TypeValidationError: Type validation failed: Value: {"caster":"Ada","name":"Bless","targets":["Orla","Ada"],"concentration":true,"rounds":10,"level":1}.
Error message: [
  {
    "code": "unrecognized_keys",
    "keys": [
      "concentration",
      "rounds"
    ],
    "path": [],
    "message": "Unrecognized keys: \"concentration\", \"rounds\""
  }
]
- help {"topic":"effect"}
  {"text":"effect: A spell or feature that lasts, on creatures: Bless, Bane, Shield of Faith, Faerie Fire, Haste, Heroism, Blur, Mage Armor, Barkskin, Hold Person, Hold Monster, Hideous Laughter, Invisibility, Greater Invisibility, Enlarge, Divine Favor, Protection from Evil and Good, Slow, the Dodge action, Rage, Reckless Attack, See Invisibility, Resistance (damageType), Reduce (dc for an unwilling target), Power Word Stun (dc; it goes by the target's HP), a Paladin's Aura of Protection (mod: its CHA modifier; targets: the creatures within 10 ft; end it when the Paladin can't act), Mirror Image (attack rolls the d6s on each hit: never roll them), Sanctuary (give dc; attack, save and damage roll the attacker's WIS save themselves; for a damaging spell with no attack roll that the save tool doesn't know, roll save (WIS) for its caster first), Warding Bond (on another creature: +1 AC and saves, Resistance to all damage, and its caster takes the same damage by itself: never apply it; end it when they are more than 60 feet apart). The other SRD spells that last are known by name as well, with their own numbers (Aid, Stoneskin, Death Ward, Magic Weapon, Protection from Energy with damageType, Fire Shield with choice and the like): name them, never use custom for them. Anything the tool still doesn't know (a homebrew or item effect) goes through custom, with its mods: the tool applies them like the table's. Haste gives its extra action and its lethargy; a Rage ends unless an attack roll, a forced save or the Bonus Action (effect Rage again) extends it each turn. The tool rolls a save spell's saves, records the effect, and from then on attack and save apply it themselves (Bless's d4, Shield of Faith's AC, Faerie Fire's Advantage, Hold Person's Paralyzed). It keeps the caster's concentration: a new concentration spell ends the old one, and damage rolls the CON save. Never add these to a roll yourself. Polymorph, Animal Shapes, Shapechange and True Polymorph (creature into creature) take form, the new form's name: the tool checks it against the spell's limits (a Beast, its Challenge Rating against the target's cr or level, Animal Shapes' Large and CR 4), replaces the target's whole stat block with the form's (AC, attacks, saves, checks, traits, resistances, class resources), gives the form's Hit Points as temporary HP, keeps what the spell says it keeps, and puts everything back when the spell ends: at its caster's concentration's end, with end, at 0 temporary HP (Polymorph), when the creature dies, on a failed save against Moonbeam, or when its time runs out (a rest counts its hours: Animal Shapes' 24 outlast a Long Rest; a permanent True Polymorph has none). In a form the creature has only the form's features: its own limited uses (Action Surge, Rage, Second Wind, Lay on Hands, a Breath Weapon) and traits are refused until it is back. Polymorph and True Polymorph take dc for an unwilling target; Animal Shapes takes willing creatures only (no dc). Never swap the statistics yourself, and never type a stat block. Calling Animal Shapes or Shapechange again on creatures already in it transforms them again (a Magic action, no slot). True Polymorph with permanent: true (after a full hour's concentration) makes it last until dispelled. A creature turned into an object is a save call instead (WIS, source True Polymorph, concentration, Incapacitated), and an object turned into a creature is a combatant the app adds. On a tracked turn (the turn tool) the tool counts the creature's action (one attack for its Attack action unless its sheet gives more), its Magic action, its Bonus Action and one spell slot, and it refuses an action or a Bonus Action off the creature's own turn: off it a creature has only its Reaction (a reaction spell, a readied spell's release, an Opportunity Attack) and its legendary actions. When it refuses for one of these, there is none left: don't work around it. The tool spends the caster's slot or listed uses when the scene has them (a Rage use for Rage; else spend it yourself). An {error} changed nothing.\nInputs:\n- damageType (optional; string): Resistance (the cantrip): the damage type it is against. Nature's Sanctuary: its Nature's Ward's type\n- weapon (optional; string): Sacred Weapon: the Melee weapon imbued, one of the caster's attacks; Magic Weapon: the weapon touched, one of the target's attacks\n- legendaryAction (optional; boolean): true: one of by's legendary actions, at the end of another creature's turn (one after each, one use)\n- custom (optional; object): For a spell or feature the tool doesn't know by name (an item's, a monster's): its mods. name is then its own name; the tool records and applies them as for the table's effects, and spends the slot, concentration and Bonus Action as the SRD spell costs (you say which). Not for a name the table knows\n- custom.spellLevel (optional; integer 1 to 9): The spell's lowest slot level: it is a spell (a slot, the Magic action, concentration refused in Rage). Left out: a feature or an item\n- custom.concentration (optional; boolean): true: the spell needs the caster's concentration\n- custom.rounds (optional; integer 1 to 14400): How long it lasts in rounds (10 = 1 minute, 600 = 1 hour, 4800 = 8 hours); left out: until ended\n- custom.bonusAction (optional; boolean): true: its casting time is a Bonus Action\n- custom.attack (optional; string): A bonus on attack rolls: \"+1d4\", \"+1\"\n- custom.save (optional; string): A bonus on saving throws: \"+1d4\"\n- custom.ac (optional; integer -10 to 10)\n- custom.acMin (optional; integer 1 to 30): AC is at least this (Barkskin)\n- custom.resist (optional; list of string): Damage types resisted: [\"bludgeoning\", \"piercing\", \"slashing\"], [\"fire\"] (acid, bludgeoning, cold, fire, force, lightning, necrotic, piercing, poison, psychic, radiant, slashing, thunder; or [\"all\"])\n- custom.immune (optional; list of string): Conditions it can't have (one of Blinded, Charmed, Deafened, Exhaustion, Frightened, Grappled, Incapacitated, Invisible, Paralyzed, Petrified, Poisoned, Prone, Restrained, Stunned, Unconscious; anything else is refused)\n- custom.advSaves (optional; list of \"str\" | \"dex\" | \"con\" | \"int\" | \"wis\" | \"cha\")\n- custom.advChecks (optional; list of \"str\" | \"dex\" | \"con\" | \"int\" | \"wis\" | \"cha\")\n- custom.saves (optional; object): A number on saves by ability\n- custom.saveAll (optional; integer -10 to 10)\n- custom.against (optional; \"advantage\" | \"disadvantage\"): Attack rolls against it have this\n- custom.own (optional; \"advantage\" | \"disadvantage\"): Its own attack rolls have this\n- custom.damage (optional; object): Extra damage on its weapon hits: { dice: \"+1\" } (Magic Weapon), { dice: \"1d4\", type: \"radiant\", weapon: true }\n- custom.damage.dice (required; string)\n- custom.damage.type (optional; string)\n- custom.damage.weapon (optional; boolean)\n- custom.maxHp (optional; integer 1 to 100): Its HP maximum and current HP rise by this while it lasts (Aid)\n- custom.ward (optional; boolean): The first drop to 0 HP leaves 1 HP instead, and it ends (Death Ward)\n- custom.retaliate (optional; object): A melee attacker within 5 ft who hits the bearer takes this (Fire Shield)\n- custom.retaliate.dice (required; string)\n- custom.retaliate.type (required; string)\n- caster (required; string): Who casts the spell or uses the feature: a combatant's name or id\n- careful (optional; list of string): With careful: the targets that automatically succeed (up to the caster's CHA modifier, at least 1) Each: A creature Careful Spell protects: a combatant's name or id\n- name (required; string): The effect: \"Bless\", \"Bane\", \"Shield of Faith\", \"Faerie Fire\", \"Haste\", \"Heroism\", \"Blur\", \"Mage Armor\", \"Barkskin\", \"Hold Person\", \"Hold Monster\", \"Hideous Laughter\", \"Invisibility\", \"Greater Invisibility\", \"Enlarge\", \"Guidance\", \"Divine Favor\", \"Protection from Evil and Good\", \"Slow\", \"Dodge\", \"Rage\", \"Reckless Attack\", \"Aura of Protection\", \"See Invisibility\", \"Resistance\" (the cantrip), \"Reduce\", \"Power Word Stun\", \"Steady Aim\", \"Innate Sorcery\", \"Mirror Image\", \"Sanctuary\" (dc), \"Warding Bond\" (another creature), \"Polymorph\", \"Animal Shapes\", \"Shapechange\", \"True Polymorph\". A feature or item the tool knows (its cost and numbers are the tool's): Sacred Weapon, Superior Defense, Nature's Veil, Large Form, Nature's Sanctuary, Holy Nimbus, Merge with Shadows, Shadowy Form, Gift of the Protectors, Basic Poison, Addle, Antitoxin, Sunlight, Burning, Suffocating\n- form (optional; string or list of string): Polymorph, Animal Shapes, Shapechange, True Polymorph: the form's name (\"Giant Ape\", \"Wolf\"): an SRD Beast, or a creature the app put in the scene's forms. One name for every target, or (Animal Shapes) one for each target in targets' order. A name only: never a stat block\n- permanent (optional; boolean): True Polymorph only, with caster alone: its concentration has lasted the full hour, so the spell now lasts until dispelled (no more concentration; nothing is spent)\n- targets (optional; list of string): The creatures it's on (the caster when left out); for a save spell, every creature it targets Each: A creature it's on: a combatant's name or id\n- level (optional; integer 1 to 20): The spell slot's level (its lowest when left out). For Rage, the Barbarian's level, only when its sheet has none: the tool reads the sheet's, and another is refused. A custom effect is a spell only with custom.spellLevel: level without it is refused\n- dc (optional; integer 1 to 40): The caster's spell save DC, for a spell with a save (Bane, Faerie Fire, Hold Person, Hideous Laughter, Power Word Stun, Sanctuary): the tool reads it from the caster's sheet when it is there (then a typed one is not used), so leave it out unless the tool asks. For Enlarge or Reduce, give it (any value when the sheet has one) only for an unwilling target, which then makes a CON save; for Polymorph or True Polymorph, only for an unwilling target, which then makes a WIS save (left out: the target is willing)\n- mod (optional; integer -5 to 10): The caster's spellcasting ability modifier (Heroism's temporary HP each turn; Aura of Protection: the Paladin's CHA): the tool reads it from the caster's sheet when it is there (then a typed one is not used). Mage Armor reads the target's own DEX: leave mod out unless the tool says the target has none, then give the target's DEX modifier\n- notSheet (optional; \"item\" | \"second ability\"): The one way a typed dc or mod is used instead of the caster's sheet's: \"item\" for a spell cast from a magic item or Spell Scroll that has its own save DC (a staff's \"save DC 15\"), \"second ability\" for a spell cast with another spellcasting ability than the sheet's (a multiclass character's other class, a species' or a feat's spell). Give that dc or mod with it; the text says which was used. Never to change a number the sheet has right\n- skill (optional; string): Guidance's skill\n- choice (optional; string): For a spell whose caster picks (Fire Shield: \"warm\"); a damage type goes in damageType. Left out, the tool lists the picks\n- extraAction (optional; boolean): true: Action Surge pays for this action, after the turn's Attack action or another (once a turn)\n- free (optional; boolean or string): A name: what pays for this casting instead of a slot, checked and spent by the tool, the casting's action still taken (Divine Intervention's is the Magic action, even for a Bonus Action spell): \"Ritual\" (a spell with the Ritual tag, out of a fight), \"Spell Scroll\" (the tool sets the scroll's own DC), \"Divine Intervention\", \"Natural Recovery\", or an entry in the caster's uses (a stat block's \"Divine Aid\" 2/Day). Never a way past a refusal for an action, a Bonus Action or a slot. true: nothing pays here (a wand or other item the scene doesn't track, a ritual, a trait that casts at will like Armor of Shadows): no slot and no listed use is spent. Off the caster's turn it also says nothing of its turn pays (a spell cast earlier that acts again). For Paladin's Smite, Favored Enemy or a monster's X/Day listed in uses, leave free out: the tool spends the use\n- metamagic (optional; list of string): The caster's Sorcerer Metamagic on this spell (by is the caster): Careful and Heightened (a save spell; careful names Careful's creatures), Distant, Extended, Quickened, Subtle, Twinned (only a spell that targets one more creature per slot level, as Hold Person, Bless and Chain Lightning do: it takes one more). The tool checks they know it, spends the Sorcery Points, and applies it. One option per spell; Empowered and Seeking can join another. Extended: only a spell lasting 1 minute or longer. Quickened: only a casting time of an action, and no other level 1+ spell that turn\nNames it knows: Addle, Aid, Animal Shapes, Antitoxin, Aura of Life, Aura of Protection, Bane, Barkskin, Basic Poison, Beacon of Hope, Bless, Blink, Blur, Burning, Calm Emotions, Conjure Minor Elementals, Death Ward, Dispel Evil and Good, Divine Favor, Dodge, Dragon's Breath, Enhance Ability, Enlarge, Faerie Fire, Fire Shield, Foresight, Freedom of Movement, Gift of the Protectors, Greater Invisibility, Guidance, Haste, Heroes' Feast, Heroism, Hideous Laughter, Hold Monster, Hold Person, Holy Aura, Holy Nimbus, Innate Sorcery, Invisibility, Large Form, Mage Armor, Magic Weapon, Maze, Merge with Shadows, Mind Blank, Mirror Image, Nature's Sanctuary, Nature's Veil, Polymorph, Power Word Stun, Protection from Energy, Protection from Evil and Good, Protection from Poison, Rage, Ray of Enfeeblement, Reckless Attack, Reduce, Resistance, Sacred Weapon, Sanctuary, See Invisibility, Shadowy Form, Shapechange, Shield of Faith, Slow, Steady Aim, Stoneskin, Suffocating, Sunlight, Superior Defense, True Polymorph, Warding Bond."}
- effect {"caster":"Ada","name":"Bless","targets":["Orla","Ada"],"level":1}
  {"name":"Bless","caster":"Ada","on":["Orla","Ada"],"text":"Level 1 slot spent (3 left). Bless on Orla, Ada: +1d4 on attack rolls and saves; concentration."}

Ada casts Bless on herself and Orla.

Effect applied: Bless (1st-level) — Ada spent a 1st-level slot (3 left). Orla and Ada gain +1d4 to attack rolls and saving throws while Ada concentrates on the spell (up to 1 minute). Ada's Action is used.

Next: back to Orla on round 2 (since the turn order cycles). Orla: 20/32 HP, AC 12; Ada: 38/38 HP, AC 18; Ogre: 55/68 HP; Goblins are out.

## Message 5 [left-open]
```
Round 1. Order: Orla, Goblin Blue, Ogre, Goblin Red, Ada.
Ada's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: Magic action (Bless); the turn's one spell slot (Bless).
Orla: 20/32 HP, AC 12; slots L1 4/4, L2 3/3, L3 1/2; Hit Dice d6 5/5; Arcane Recovery ready; on it: Bless (by Ada, concentration).
Ada: 38/38 HP, AC 18; concentrating on Bless; slots L1 3/4, L2 3/3, L3 2/2; uses Channel Divinity 2/2; Hit Dice d8 5/5; on it: Bless (by Ada, concentration).
Ogre: 55/68 HP, AC 11.
Goblin Red: 0/10 HP (out), AC 15.
Goblin Blue: 0/10 HP (out), AC 15.

Run the next turns until another player character is up.
```
- turn {"actor":"Orla"}
  {"actor":"Orla","round":2,"text":"Round 2. Orla's turn."}

Round 2 begins. Orla's turn.

Status quick: Orla 20/32 HP (AC 12), on Bless (Ada, concentration). Ada 38/38 HP (AC 18), concentrating on Bless. Ogre 55/68 HP. Goblins are out.

What does Orla do? (You have movement, an Action, a Bonus Action if available, and can cast spells using your slots.)

## Message 6 (orla)
```
Round 2. Order: Orla, Goblin Blue, Ogre, Goblin Red, Ada.
Orla's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: nothing yet.
Orla: 20/32 HP, AC 12; slots L1 4/4, L2 3/3, L3 1/2; Hit Dice d6 5/5; Arcane Recovery ready; on it: Bless (by Ada, concentration).
Ada: 38/38 HP, AC 18; concentrating on Bless; slots L1 3/4, L2 3/3, L3 2/2; uses Channel Divinity 2/2; Hit Dice d8 5/5; on it: Bless (by Ada, concentration).
Ogre: 55/68 HP, AC 11.
Goblin Red: 0/10 HP (out), AC 15.
Goblin Blue: 0/10 HP (out), AC 15.

I cast Scorching Ray at the ogre. That's my turn.
```
- attack {"attacker":"Orla","attack":"Scorching Ray","target":"Ogre"}
  {"attacker":"Orla","attack":"Scorching Ray","target":"Ogre","d20":[4],"total":15,"ac":11,"hit":true,"crit":false,"beam":{"n":1,"of":3},"damage":{"parts":[{"type":"fire","amount":8}],"dealt":8},"hp":47,"dropped":false,"text":"Hit: 15 vs AC 11 (Bless +1d4). Damage: Scorching Ray 2d6 = [6, 2] = 8 fire. 8 dealt. Ogre 47/68 HP. Beam 1 of 3. Level 2 slot spent (2 left)."}
- attack {"attacker":"Orla","attack":"Scorching Ray","target":"Ogre"}
  {"attacker":"Orla","attack":"Scorching Ray","target":"Ogre","d20":[19],"total":30,"ac":11,"hit":true,"crit":false,"beam":{"n":2,"of":3},"damage":{"parts":[{"type":"fire","amount":11}],"dealt":11},"hp":36,"dropped":false,"text":"Hit: 30 vs AC 11 (Bless +1d4). Damage: Scorching Ray 2d6 = [6, 5] = 11 fire. 11 dealt. Ogre 36/68 HP. Beam 2 of 3."}
- attack {"attacker":"Orla","attack":"Scorching Ray","target":"Ogre"}
  {"attacker":"Orla","attack":"Scorching Ray","target":"Ogre","d20":[19],"total":30,"ac":11,"hit":true,"crit":false,"beam":{"n":3,"of":3},"damage":{"parts":[{"type":"fire","amount":8}],"dealt":8},"hp":28,"dropped":false,"text":"Hit: 30 vs AC 11 (Bless +1d4). Damage: Scorching Ray 2d6 = [6, 2] = 8 fire. 8 dealt. Ogre 28/68 HP. Beam 3 of 3."}

You cast Scorching Ray (2nd-level), sending three rays at the ogre.

Beam results (each beam rolled separately; Bless applied):
- Beam 1: attack roll hit (15 vs AC 11). Damage 2d6 = 8 fire. Ogre now 47/68 HP. (Level 2 slot spent; you have two 2nd-level slots left.)
- Beam 2: attack roll hit (30 vs AC 11). Damage 2d6 = 11 fire. Ogre now 36/68 HP.
- Beam 3: attack roll hit (30 vs AC 11). Damage 2d6 = 8 fire. Ogre now 28/68 HP.

Your Action is used. Next: Goblin Blue (out) then Ogre's turn.

## Message 7 [left-open]
```
Round 2. Order: Orla, Goblin Blue, Ogre, Goblin Red, Ada.
Orla's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: Magic action (Scorching Ray); the turn's one spell slot (Scorching Ray).
Orla: 20/32 HP, AC 12; slots L1 4/4, L2 2/3, L3 1/2; Hit Dice d6 5/5; Arcane Recovery ready; on it: Bless (by Ada, concentration).
Ada: 38/38 HP, AC 18; concentrating on Bless; slots L1 3/4, L2 3/3, L3 2/2; uses Channel Divinity 2/2; Hit Dice d8 5/5; on it: Bless (by Ada, concentration).
Ogre: 28/68 HP, AC 11.
Goblin Red: 0/10 HP (out), AC 15.
Goblin Blue: 0/10 HP (out), AC 15.

Run the next turns until another player character is up.
```
- turn {"actor":"Goblin Blue"}
  REFUSED: Goblin Blue is at 0 HP and makes no death saves: it's out, and takes no turns.
- turn {"actor":"Ogre"}
  {"actor":"Ogre","round":2,"text":"Ogre's turn."}
- attack {"attacker":"Ogre","attack":"Greatclub","target":"Orla"}
  {"attacker":"Ogre","attack":"Greatclub","target":"Orla","d20":[12],"total":18,"ac":12,"hit":true,"crit":false,"pending":true,"hp":20,"dropped":false,"text":"Hit: 18 vs AC 12. Damage rolled, not applied yet: Greatclub 2d8+4 = [2, 3] + 4 = 9 bludgeoning. Orla can answer it with its Reaction: Shield. Ask its player (or decide for a monster), then call react with that reaction, or with \"none\" to land the hit as it is. Shield's +5 would not turn this hit (18 vs AC 17). Attack 1 of 1."}
- react {"reaction":"none"}
  {"attacker":"Ogre","attack":"Greatclub","target":"Orla","d20":[12],"total":18,"ac":12,"hit":true,"crit":false,"damage":{"parts":[{"type":"bludgeoning","amount":9}],"dealt":9},"hp":11,"dropped":false,"text":"It lands: Greatclub 2d8+4 = [2, 3] + 4 = 9 bludgeoning. 9 dealt. Orla 11/32 HP."}
- turn {"actor":"Goblin Red"}
  REFUSED: Goblin Red is at 0 HP and makes no death saves: it's out, and takes no turns.
- turn {"actor":"Ada"}
  {"actor":"Ada","round":2,"text":"Ada's turn."}

I ran the enemy turns through to Ada's turn.

- Goblin Blue: out at 0 HP — no turn.
- Ogre: attacks Orla with its greatclub.
  - Attack roll: hit (18 vs AC 12). Damage rolled 2d8+4 = 9 bludgeoning. Orla takes 9 and is now at 11/32 HP.
- Goblin Red: out at 0 HP — no turn.
- Ada's turn now begins (round 2). Ada: 38/38 HP, AC 18, concentrating on Bless; Orla: 11/32 HP, AC 12, on Bless.

What does Ada do on her turn? (You have movement, an Action, a Bonus Action, concentration for Bless, and spell slots.)

## Message 8 (ada)
```
Round 2. Order: Orla, Goblin Blue, Ogre, Goblin Red, Ada.
Ada's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: nothing yet.
Orla: 11/32 HP, AC 12; slots L1 4/4, L2 2/3, L3 1/2; Hit Dice d6 5/5; Arcane Recovery ready; on it: Bless (by Ada, concentration).
Ada: 38/38 HP, AC 18; concentrating on Bless; slots L1 3/4, L2 3/3, L3 2/2; uses Channel Divinity 2/2; Hit Dice d8 5/5; on it: Bless (by Ada, concentration).
Ogre: 28/68 HP, AC 11.
Goblin Red: 0/10 HP (out), AC 15.
Goblin Blue: 0/10 HP (out), AC 15.

I cast Healing Word on whoever is most hurt and then hit the nearest enemy with my mace. That's my turn.
```
- heal {"targets":["Orla"],"by":"Ada","spell":"Healing Word"}
  {"source":"Healing Word","rolled":9,"dice":"2d4+4 = [1, 4] + 4 = 9","healed":[{"target":"Orla","amount":9,"hp":20}],"text":"Healing Word: 2d4+4 = [1, 4] + 4 = 9. Orla regains 9 HP: 20/32. Level 1 slot spent (2 left)."}
- attack {"attacker":"Ada","attack":"Mace","target":"Ogre"}
  {"attacker":"Ada","attack":"Mace","target":"Ogre","d20":[9],"total":16,"ac":11,"hit":true,"crit":false,"damage":{"parts":[{"type":"bludgeoning","amount":5}],"dealt":5},"hp":23,"dropped":false,"text":"Hit: 16 vs AC 11 (Bless +1d4). Damage: Mace 1d6+1 = [4] + 1 = 5 bludgeoning. 5 dealt. Ogre 23/68 HP. Attack 1 of 1."}

You cast Healing Word on the most hurt ally, then attack with your mace.

- Healing Word (bonus action): cast on Orla. Healing Word (1st-level) healed 9 HP (2d4+4 = 9). Orla is now 20/32 HP. Ada spent a 1st-level slot (now 2/4 left).
- Mace (Action): Attack vs Ogre — hit (16 vs AC 11, Bless applied). Damage 1d6+1 = 5 bludgeoning. Ogre is now 23/68 HP.

Your Bonus Action and Action are used. Next in order: back to Orla.

## Message 9 [left-open]
```
Round 2. Order: Orla, Goblin Blue, Ogre, Goblin Red, Ada.
Ada's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: Attack action (1 of 1 attacks made); Bonus Action (Healing Word); the turn's one spell slot (Healing Word).
Orla: 20/32 HP, AC 12; slots L1 4/4, L2 2/3, L3 1/2; Hit Dice d6 5/5; Arcane Recovery ready; on it: Bless (by Ada, concentration).
Ada: 38/38 HP, AC 18; concentrating on Bless; slots L1 2/4, L2 3/3, L3 2/2; uses Channel Divinity 2/2; Hit Dice d8 5/5; on it: Bless (by Ada, concentration).
Ogre: 23/68 HP, AC 11.
Goblin Red: 0/10 HP (out), AC 15.
Goblin Blue: 0/10 HP (out), AC 15.

Run the next turns until another player character is up.
```
- turn {"actor":"Orla"}
  {"actor":"Orla","round":3,"text":"Round 3. Orla's turn."}
- turn {"actor":"Goblin Blue"}
  REFUSED: Goblin Blue is at 0 HP and makes no death saves: it's out, and takes no turns.
- turn {"actor":"Ogre"}
  {"actor":"Ogre","round":3,"text":"Ogre's turn."}
- attack {"attacker":"Ogre","attack":"Greatclub","target":"Orla"}
  {"attacker":"Ogre","attack":"Greatclub","target":"Orla","d20":[18],"total":24,"ac":12,"hit":true,"crit":false,"pending":true,"hp":20,"dropped":false,"text":"Hit: 24 vs AC 12. Damage rolled, not applied yet: Greatclub 2d8+4 = [5, 8] + 4 = 17 bludgeoning. Orla can answer it with its Reaction: Shield. Ask its player (or decide for a monster), then call react with that reaction, or with \"none\" to land the hit as it is. Shield's +5 would not turn this hit (24 vs AC 17). Attack 1 of 1."}
- react {"reaction":"none"}
  {"attacker":"Ogre","attack":"Greatclub","target":"Orla","d20":[18],"total":24,"ac":12,"hit":true,"crit":false,"damage":{"parts":[{"type":"bludgeoning","amount":17}],"dealt":17},"hp":3,"dropped":false,"text":"It lands: Greatclub 2d8+4 = [5, 8] + 4 = 17 bludgeoning. 17 dealt. Orla 3/32 HP."}
- turn {"actor":"Goblin Red"}
  REFUSED: Goblin Red is at 0 HP and makes no death saves: it's out, and takes no turns.
- turn {"actor":"Ada"}
  {"actor":"Ada","round":3,"text":"Ada's turn."}

I ran the enemy turns through to Ada's turn.

- Goblin Blue: out at 0 HP — no turn.
- Ogre: on its turn, it attacks Orla with its greatclub.
  - Attack roll: hit (24 vs AC 12). Damage rolled 2d8+4 = 17 bludgeoning. Orla takes 17 and is now at 3/32 HP.
- Goblin Red: out at 0 HP — no turn.

Ada's turn (Round 3) now begins. Ada: 38/38 HP, AC 18, concentrating on Bless; Orla: 3/32 HP, AC 12, on Bless.

What does Ada do? (You have movement, an Action, a Bonus Action, concentration for Bless, and spell slots.)

## Message 10 (ada)
```
Round 3. Order: Orla, Goblin Blue, Ogre, Goblin Red, Ada.
Ada's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: nothing yet.
Orla: 3/32 HP, AC 12; slots L1 4/4, L2 2/3, L3 1/2; Hit Dice d6 5/5; Arcane Recovery ready; on it: Bless (by Ada, concentration).
Ada: 38/38 HP, AC 18; concentrating on Bless; slots L1 2/4, L2 3/3, L3 2/2; uses Channel Divinity 2/2; Hit Dice d8 5/5; on it: Bless (by Ada, concentration).
Ogre: 23/68 HP, AC 11.
Goblin Red: 0/10 HP (out), AC 15.
Goblin Blue: 0/10 HP (out), AC 15.

I cast Guiding Bolt at the ogre. That's my turn.
```
- attack {"attacker":"Ada","attack":"Guiding Bolt","target":"Ogre"}
  {"attacker":"Ada","attack":"Guiding Bolt","target":"Ogre","d20":[15],"total":25,"ac":11,"hit":true,"crit":false,"damage":{"parts":[{"type":"radiant","amount":15}],"dealt":15},"hp":8,"dropped":false,"text":"Hit: 25 vs AC 11 (Bless +1d4). Damage: Guiding Bolt 4d6 = [2, 6, 5, 2] = 15 radiant. 15 dealt. Ogre 8/68 HP. The next attack roll against Ogre before the end of Ada's next turn has Advantage. Level 1 slot spent (1 left)."}

You cast Guiding Bolt at the ogre.

- Attack: hit (25 vs AC 11, Bless applied). Damage 4d6 = 15 radiant. Ogre is now 8/68 HP.
- Effect: the next attack roll against the ogre before the end of Ada's next turn has advantage.
- Spell slot: 1st-level slot spent (now 1/4 left).

Your Action is used. Next in order: back to Orla.

## Message 11 [left-open]
```
Round 3. Order: Orla, Goblin Blue, Ogre, Goblin Red, Ada.
Ada's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: Magic action (Guiding Bolt); the turn's one spell slot (Guiding Bolt).
Orla: 3/32 HP, AC 12; slots L1 4/4, L2 2/3, L3 1/2; Hit Dice d6 5/5; Arcane Recovery ready; on it: Bless (by Ada, concentration).
Ada: 38/38 HP, AC 18; concentrating on Bless; slots L1 1/4, L2 3/3, L3 2/2; uses Channel Divinity 2/2; Hit Dice d8 5/5; on it: Bless (by Ada, concentration).
Ogre: 8/68 HP, AC 11; on it: Guiding Bolt (by Ada).
Goblin Red: 0/10 HP (out), AC 15.
Goblin Blue: 0/10 HP (out), AC 15.

Run the next turns until another player character is up.
```
- turn {"actor":"Orla"}
  {"actor":"Orla","round":4,"text":"Round 4. Orla's turn."}

Round 4 — Orla's turn starts.

Status quick-check:
- Orla: 20/32 HP, AC 12; on Bless (Ada, concentration).
- Ada: 38/38 HP, AC 18; concentrating on Bless.
- Ogre: 8/68 HP; next attack against it has advantage (Guiding Bolt).
- Goblin Red / Goblin Blue: out at 0 HP.

What does Orla do on their turn? (You have movement, an Action, a Bonus Action, and one spell slot available.)

## Message 12 (orla)
```
Round 4. Order: Orla, Goblin Blue, Ogre, Goblin Red, Ada.
Orla's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: nothing yet.
Orla: 3/32 HP, AC 12; slots L1 4/4, L2 2/3, L3 1/2; Hit Dice d6 5/5; Arcane Recovery ready; on it: Bless (by Ada, concentration).
Ada: 38/38 HP, AC 18; concentrating on Bless; slots L1 1/4, L2 3/3, L3 2/2; uses Channel Divinity 2/2; Hit Dice d8 5/5; on it: Bless (by Ada, concentration).
Ogre: 8/68 HP, AC 11; on it: Guiding Bolt (by Ada).
Goblin Red: 0/10 HP (out), AC 15.
Goblin Blue: 0/10 HP (out), AC 15.

I cast Fire Bolt at the ogre. If anything hits me before my next turn, I cast Shield. That's my turn.
```
- attack {"attacker":"Orla","attack":"Fire Bolt","target":"Ogre"}
  {"attacker":"Orla","attack":"Fire Bolt","target":"Ogre","d20":[9,8],"total":19,"ac":11,"hit":true,"crit":false,"damage":{"parts":[{"type":"fire","amount":5}],"dealt":5},"hp":3,"dropped":false,"text":"Hit: 19 vs AC 11 (Guiding Bolt target: Advantage; Bless +1d4). Damage: Fire Bolt 2d10 = [1, 4] = 5 fire. 5 dealt. Ogre 3/68 HP."}
- turn {"actor":"Goblin Blue"}
  REFUSED: Goblin Blue is at 0 HP and makes no death saves: it's out, and takes no turns.
- turn {"actor":"Ogre"}
  {"actor":"Ogre","round":4,"text":"Ogre's turn."}
- attack {"attacker":"Ogre","hold":true,"attack":"Greatclub","target":"Orla"}
  {"attacker":"Ogre","attack":"Greatclub","target":"Orla","d20":[6],"total":12,"ac":12,"hit":true,"crit":false,"pending":true,"hp":3,"dropped":false,"text":"Hit: 12 vs AC 12. Damage rolled, not applied yet: Greatclub 2d8+4 = [3, 3] + 4 = 10 bludgeoning. It waits for Orla's reaction. Attack 1 of 1."}
- react {"reaction":"Shield","ac":5}
  {"attacker":"Ogre","attack":"Greatclub","target":"Orla","d20":[6],"total":12,"ac":17,"hit":false,"crit":false,"hp":3,"dropped":false,"text":"With +5 AC: 12 vs AC 17, a miss. Level 1 slot spent (3 left)."}
- turn {"actor":"Goblin Red"}
  REFUSED: Goblin Red is at 0 HP and makes no death saves: it's out, and takes no turns.
- turn {"actor":"Ada"}
  {"actor":"Ada","round":4,"text":"Ada's turn."}

You cast Fire Bolt at the ogre, then stood ready to cast Shield if anything hit you before your next turn.

- Fire Bolt (Action): Orla fires at the ogre. Attack: hit (19 vs AC 11; advantage from Guiding Bolt + Bless). Damage: 2d10 = 5 fire. Ogre is now 3/68 HP.
- Goblin Blue: out at 0 HP — no turn.
- Ogre: on its turn, it attacked Orla with its greatclub.
  - Attack roll: 12 vs Orla's AC 12 — the damage (2d8+4 = 10 bludgeoning) was rolled but held for Orla's reaction.
  - You used your reaction to cast Shield. With Shield (+5 AC) the attack becomes 12 vs AC 17 and misses. (Shield used; it consumed your reaction.)
- Goblin Red: out at 0 HP — no turn.

Ada's turn (Round 4) now begins. Ada: 38/38 HP, AC 18, concentrating on Bless; Orla: 3/32 HP, AC 12 (Shield has been used this round). What does Ada do?

## Message 13 (ada)
```
Round 4. Order: Orla, Goblin Blue, Ogre, Goblin Red, Ada.
Ada's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: nothing yet.
Orla: 3/32 HP, AC 17; slots L1 3/4, L2 2/3, L3 1/2; Hit Dice d6 5/5; Arcane Recovery ready; on it: Bless (by Ada, concentration), Shield; Reaction spent.
Ada: 38/38 HP, AC 18; concentrating on Bless; slots L1 1/4, L2 3/3, L3 2/2; uses Channel Divinity 2/2; Hit Dice d8 5/5; on it: Bless (by Ada, concentration).
Ogre: 3/68 HP, AC 11.
Goblin Red: 0/10 HP (out), AC 15.
Goblin Blue: 0/10 HP (out), AC 15.

I use Turn Undead if there is anything undead; otherwise I cast Sacred Flame on the ogre. That's my turn.
```
- save {"targets":["Ogre"],"source":"Sacred Flame","spell":true,"by":"Ada"}
  {"source":"Sacred Flame","ability":"dex","dc":15,"damage":{"amount":6,"dice":"2d8 = [3, 3] = 6 radiant"},"saves":[{"target":"Ogre","saved":false,"d20":[2],"total":1,"text":"Ogre DEX save 1d20-1 = [2] - 1 = 1 vs DC 15: fail. 6 dealt. Ogre 0/68 HP, down.","hp":0,"dropped":true,"damage":{"amount":6,"dealt":6}}],"text":"Sacred Flame: 2d8 = [3, 3] = 6 radiant. Ogre DEX save 1d20-1 = [2] - 1 = 1 vs DC 15: fail. 6 dealt. Ogre 0/68 HP, down."}

You cast Sacred Flame at the ogre.

- Sacred Flame (cantrip): Ogre failed its Dexterity save (1 vs DC 15). Damage 2d8 = 6 radiant.
- The ogre takes 6 radiant and is reduced to 0/68 HP — it’s down.

Your Action is used. Next in order would be Goblin Blue, but both goblins are out. The next player character up is Orla.
