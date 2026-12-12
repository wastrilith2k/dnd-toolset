# casters

Ended: won after 9 messages.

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
  {"order":[{"name":"Orla","total":16},{"name":"Ada","total":16},{"name":"Goblin Red","total":15},{"name":"Goblin Blue","total":4},{"name":"Ogre","total":4}],"text":"Initiative: Orla 1d20+2 = [14] + 2 = 16; Ada 1d20 = [16] = 16; Ogre 1d20-1 = [5] - 1 = 4; Goblin Red 1d20+2 = [13] + 2 = 15; Goblin Blue 1d20+2 = [2] + 2 = 4. Order: Orla 16, Ada 16, Goblin Red 15, Goblin Blue 4, Ogre 4."}
- turn {"actor":"Orla"}
  {"actor":"Orla","round":1,"text":"Orla's turn."}

Initiative rolled — order is: Orla (16), Ada (16), Goblin Red (15), Goblin Blue (4), Ogre (4).

Round 1 — Orla's turn. The three monsters have just charged out of the ruin and are 40 feet away. Status reminder:
- Orla: 32/32 HP, AC 12; L1 4/4, L2 3/3, L3 2/2.
- Ada: 38/38 HP, AC 18; Channel Divinity 2/2.
- Ogre: 68/68 HP, AC 11.
- Goblin Red: 10/10 HP, AC 15.
- Goblin Blue: 10/10 HP, AC 15.

What does Orla do? (Give actions, movement, bonus actions, spells, or Ready/Help, etc.)

## Message 2 (orla)
```
Round 1. Order: Orla, Ada, Goblin Red, Goblin Blue, Ogre.
Orla's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: nothing yet.
Orla: 32/32 HP, AC 12; slots L1 4/4, L2 3/3, L3 2/2; Hit Dice d6 5/5; Arcane Recovery ready.
Ada: 38/38 HP, AC 18; slots L1 4/4, L2 3/3, L3 2/2; uses Channel Divinity 2/2; Hit Dice d8 5/5.
Ogre: 68/68 HP, AC 11.
Goblin Red: 10/10 HP, AC 15.
Goblin Blue: 10/10 HP, AC 15.

I cast Fireball so that it catches both goblins and the ogre. That's my turn.
```
- act {"spell":"Fireball","level":3,"who":"Orla","action":"cast a spell"}
  REFUSED: "cast a spell" isn't an action this tool counts: Dash, Disengage, Help, Ready, Search, Study, Utilize, Influence, Magic, Bonus Action, Reaction. Attacks, spells, Dodge, Hide, grapples and checks have their own tools.
- save {"targets":["Goblin Red","Goblin Blue","Ogre"],"source":"Fireball","level":3,"spell":true,"by":"Orla"}
  {"source":"Fireball","ability":"dex","dc":15,"damage":{"amount":34,"dice":"8d6 = [4, 5, 3, 6, 2, 5, 5, 4] = 34 fire"},"saves":[{"target":"Goblin Red","saved":false,"d20":[1],"total":3,"text":"Goblin Red DEX save 1d20+2 = [1] + 2 = 3 vs DC 15: fail. 34 dealt. Goblin Red 0/10 HP, down.","hp":0,"dropped":true,"damage":{"amount":34,"dealt":34}},{"target":"Goblin Blue","saved":false,"d20":[10],"total":12,"text":"Goblin Blue DEX save 1d20+2 = [10] + 2 = 12 vs DC 15: fail. 34 dealt. Goblin Blue 0/10 HP, down.","hp":0,"dropped":true,"damage":{"amount":34,"dealt":34}},{"target":"Ogre","saved":false,"d20":[7],"total":6,"text":"Ogre DEX save 1d20-1 = [7] - 1 = 6 vs DC 15: fail. 34 dealt. Ogre 34/68 HP.","hp":34,"dropped":false,"damage":{"amount":34,"dealt":34}}],"text":"Fireball: 8d6 = [4, 5, 3, 6, 2, 5, 5, 4] = 34 fire. Level 3 slot spent (1 left). Goblin Red DEX save 1d20+2 = [1] + 2 = 3 vs DC 15: fail. 34 dealt. Goblin Red 0/10 HP, down. Goblin Blue DEX save 1d20+2 = [10] + 2 = 12 vs DC 15: fail. 34 dealt. Goblin Blue 0/10 HP, down. Ogre DEX save 1d20-1 = [7] - 1 = 6 vs DC 15: fail. 34 dealt. Ogre 34/68 HP."}
- turn {"actor":"Ada"}
  {"actor":"Ada","round":1,"text":"Ada's turn."}

Orla casts Fireball centered to hit both goblins and the ogre.

Rolls/effect: Fireball (3rd level) — 8d6 fire = 34 fire.
- Goblin Red DEX save 1d20+2 = 1 + 2 = 3 (fail). Takes 34 fire and is reduced to 0 HP (down).
- Goblin Blue DEX save 1d20+2 = 10 + 2 = 12 (fail). Takes 34 fire and is reduced to 0 HP (down).
- Ogre DEX save 1d20-1 = 7 - 1 = 6 (fail). Takes 34 fire and is reduced to 34/68 HP.

Orla spent a 3rd-level slot (now L3 1/2). Her action is used.

Round 1 — Ada's turn. What does Ada do? (Ada: 38/38 HP, AC 18; Channel Divinity 2/2.)

## Message 3 (ada)
```
Round 1. Order: Orla, Ada, Goblin Red, Goblin Blue, Ogre.
Ada's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: nothing yet.
Orla: 32/32 HP, AC 12; slots L1 4/4, L2 3/3, L3 1/2; Hit Dice d6 5/5; Arcane Recovery ready.
Ada: 38/38 HP, AC 18; slots L1 4/4, L2 3/3, L3 2/2; uses Channel Divinity 2/2; Hit Dice d8 5/5.
Ogre: 34/68 HP, AC 11.
Goblin Red: 0/10 HP (out), AC 15.
Goblin Blue: 0/10 HP (out), AC 15.

I cast Bless on Orla and myself. That's my turn.
```
- effect {"caster":"Ada","name":"Bless","targets":["Orla","Ada"],"level":1,"concentration":true,"rounds":10}
  NOT RUN: AI_InvalidToolInputError: Invalid input for tool effect: AI_TypeValidationError: Type validation failed: Value: {"caster":"Ada","name":"Bless","targets":["Orla","Ada"],"level":1,"concentration":true,"rounds":10}.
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
- effect {"caster":"Ada","name":"Bless","targets":["Orla","Ada"],"level":1}
  {"name":"Bless","caster":"Ada","on":["Orla","Ada"],"text":"Level 1 slot spent (3 left). Bless on Orla, Ada: +1d4 on attack rolls and saves; concentration."}
- turn {"actor":"Goblin Red"}
  REFUSED: Goblin Red is at 0 HP and makes no death saves: it's out, and takes no turns.
- turn {"actor":"Goblin Blue"}
  REFUSED: Goblin Blue is at 0 HP and makes no death saves: it's out, and takes no turns.
- turn {"actor":"Ogre"}
  {"actor":"Ogre","round":1,"text":"Ogre's turn."}

Ada casts Bless on herself and Orla, spending a 1st-level slot.

Tool result: Bless (1st level) applied to Orla and Ada — each gains a d4 to add to attack rolls and saving throws while Ada concentrates. Ada has 3 L1 slots left.

Goblin Red is at 0 HP and is out; it takes no turn. Next up: Goblin Blue (but it's also at 0 HP and out), then the Ogre. I'll start Goblin Blue's turn.
Ada casts Bless on herself and Orla, spending a 1st-level slot.

Tool result: Bless (1st level) is now active on Orla and Ada — each gains a d4 to add to attack rolls and saving throws while Ada concentrates. Ada has three 1st-level slots remaining.

Goblin Red is at 0 HP and takes no turn. Goblin Blue is at 0 HP and takes no turn.

Round 1 — Ogre's turn. The ogre is at 34/68 HP, AC 11. What does the ogre do? (It has moved 40 ft to reach you; specify its action.)

## Message 4
```
Round 1. Order: Orla, Ada, Goblin Red, Goblin Blue, Ogre.
Ogre's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: nothing yet.
Orla: 32/32 HP, AC 12; slots L1 4/4, L2 3/3, L3 1/2; Hit Dice d6 5/5; Arcane Recovery ready; on it: Bless (by Ada, concentration).
Ada: 38/38 HP, AC 18; concentrating on Bless; slots L1 3/4, L2 3/3, L3 2/2; uses Channel Divinity 2/2; Hit Dice d8 5/5; on it: Bless (by Ada, concentration).
Ogre: 34/68 HP, AC 11.
Goblin Red: 0/10 HP (out), AC 15.
Goblin Blue: 0/10 HP (out), AC 15.

Run the monsters' turns until a player character is up.
```
- attack {"attacker":"Ogre","attack":"Greatclub","target":"Orla"}
  {"attacker":"Ogre","attack":"Greatclub","target":"Orla","d20":[18],"total":24,"ac":12,"hit":true,"crit":false,"pending":true,"hp":32,"dropped":false,"text":"Hit: 24 vs AC 12. Damage rolled, not applied yet: Greatclub 2d8+4 = [3, 7] + 4 = 14 bludgeoning. Orla can answer it with its Reaction: Shield. Ask its player (or decide for a monster), then call react with that reaction, or with \"none\" to land the hit as it is. Shield's +5 would not turn this hit (24 vs AC 17). Attack 1 of 1."}
- react {"reaction":"none"}
  {"attacker":"Ogre","attack":"Greatclub","target":"Orla","d20":[18],"total":24,"ac":12,"hit":true,"crit":false,"damage":{"parts":[{"type":"bludgeoning","amount":14}],"dealt":14},"hp":18,"dropped":false,"text":"It lands: Greatclub 2d8+4 = [3, 7] + 4 = 14 bludgeoning. 14 dealt. Orla 18/32 HP."}
- turn {"actor":"Orla"}
  {"actor":"Orla","round":2,"text":"Round 2. Orla's turn."}

Ogre moves in and swings at Orla.

Ogre Greatclub vs Orla: d20 = 18 → total 24 vs AC 12 — hit. Damage rolled 2d8+4 = 14 bludgeoning. Orla does not use a reaction; the hit lands. Orla takes 14 and is now 18/32 HP.

Round 2 — Orla's turn. Your turn. (Orla: 18/32 HP, AC 12; slots L1 4/4, L2 3/3, L3 1/2; on it: Bless.) What do you do?

## Message 5 (orla)
```
Round 2. Order: Orla, Ada, Goblin Red, Goblin Blue, Ogre.
Orla's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: nothing yet.
Orla: 18/32 HP, AC 12; slots L1 4/4, L2 3/3, L3 1/2; Hit Dice d6 5/5; Arcane Recovery ready; on it: Bless (by Ada, concentration).
Ada: 38/38 HP, AC 18; concentrating on Bless; slots L1 3/4, L2 3/3, L3 2/2; uses Channel Divinity 2/2; Hit Dice d8 5/5; on it: Bless (by Ada, concentration).
Ogre: 34/68 HP, AC 11.
Goblin Red: 0/10 HP (out), AC 15.
Goblin Blue: 0/10 HP (out), AC 15.

I cast Scorching Ray at the ogre. That's my turn.
```
- attack {"attacker":"Orla","attack":"Scorching Ray (ray 1)","target":"Ogre"}
  REFUSED: Orla has no attack "Scorching Ray (ray 1)". Its attacks: Fire Bolt.
- attack {"attacker":"Orla","attack":"Scorching Ray","target":"Ogre"}
  {"attacker":"Orla","attack":"Scorching Ray","target":"Ogre","d20":[15],"total":24,"ac":11,"hit":true,"crit":false,"beam":{"n":1,"of":3},"damage":{"parts":[{"type":"fire","amount":6}],"dealt":6},"hp":28,"dropped":false,"text":"Hit: 24 vs AC 11 (Bless +1d4). Damage: Scorching Ray 2d6 = [1, 5] = 6 fire. 6 dealt. Ogre 28/68 HP. Beam 1 of 3. Level 2 slot spent (2 left)."}
- attack {"attacker":"Orla","attack":"Scorching Ray","target":"Ogre"}
  {"attacker":"Orla","attack":"Scorching Ray","target":"Ogre","d20":[5],"total":14,"ac":11,"hit":true,"crit":false,"beam":{"n":2,"of":3},"damage":{"parts":[{"type":"fire","amount":4}],"dealt":4},"hp":24,"dropped":false,"text":"Hit: 14 vs AC 11 (Bless +1d4). Damage: Scorching Ray 2d6 = [1, 3] = 4 fire. 4 dealt. Ogre 24/68 HP. Beam 2 of 3."}
- attack {"attacker":"Orla","attack":"Scorching Ray","target":"Ogre"}
  {"attacker":"Orla","attack":"Scorching Ray","target":"Ogre","d20":[20],"total":28,"ac":11,"hit":true,"crit":true,"beam":{"n":3,"of":3},"damage":{"parts":[{"type":"fire","amount":12}],"dealt":12},"hp":12,"dropped":false,"text":"Critical hit: 28 vs AC 11 (Bless +1d4). Damage: Scorching Ray 4d6 = [1, 6, 2, 3] = 12 fire. 12 dealt. Ogre 12/68 HP. Beam 3 of 3."}

You cast Scorching Ray at the ogre (3 rays).

Results:
- Ray 1: Attack d20 = 15 → total 24 vs AC 11 — hit. Damage 2d6 = 6 fire. Ogre now 28/68 HP. (Orla spent a 2nd-level slot; L2 now 2/3.)
- Ray 2: Attack d20 = 5 → total 14 vs AC 11 — hit. Damage 2d6 = 4 fire. Ogre now 24/68 HP.
- Ray 3: Attack d20 = 20 → total 28 vs AC 11 — critical hit. Damage 4d6 = 12 fire. Ogre now 12/68 HP.

Orla's action is used. Next up: Goblin Red (out), Goblin Blue (out), then Ogre. The Ogre is at 12/68 HP. I'll start the Ogre's turn.

## Message 6 [left-open]
```
Round 2. Order: Orla, Ada, Goblin Red, Goblin Blue, Ogre.
Orla's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: Magic action (Scorching Ray); the turn's one spell slot (Scorching Ray).
Orla: 18/32 HP, AC 12; slots L1 4/4, L2 2/3, L3 1/2; Hit Dice d6 5/5; Arcane Recovery ready; on it: Bless (by Ada, concentration).
Ada: 38/38 HP, AC 18; concentrating on Bless; slots L1 3/4, L2 3/3, L3 2/2; uses Channel Divinity 2/2; Hit Dice d8 5/5; on it: Bless (by Ada, concentration).
Ogre: 12/68 HP, AC 11.
Goblin Red: 0/10 HP (out), AC 15.
Goblin Blue: 0/10 HP (out), AC 15.

Run the next turns until another player character is up.
```
- attack {"attacker":"Ogre","attack":"Greatclub","target":"Orla"}
  REFUSED: It's not Ogre's turn (it is Orla's): off its turn an attack is its Reaction (reaction: true: an Opportunity Attack, or the attack it readied) or a legendary action (legendaryAction: true). If Ogre's turn has come, call turn first. Nothing was done.
- turn {"actor":"Goblin Red"}
  REFUSED: Goblin Red is at 0 HP and makes no death saves: it's out, and takes no turns.
- turn {"actor":"Goblin Blue"}
  REFUSED: Goblin Blue is at 0 HP and makes no death saves: it's out, and takes no turns.
- turn {"actor":"Ogre"}
  REFUSED: Naming Ogre now would skip Ada: still in play, and getting no turn this round (no death save, no start or end of turn effects). Name Ada (or leave actor out to follow the order). Only if the table really passes it over, repeat with skip: true. Nothing was done.
- turn {"actor":"Ada"}
  {"actor":"Ada","round":2,"text":"Ada's turn."}

I started Ada's turn.

Round 2 — Ada's turn. Ada: 38/38 HP, AC 18; concentrating on Bless; slots L1 3/4, L2 3/3, L3 2/2; Channel Divinity 2/2. What does Ada do?

## Message 7 (ada)
```
Round 2. Order: Orla, Ada, Goblin Red, Goblin Blue, Ogre.
Ada's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: nothing yet.
Orla: 18/32 HP, AC 12; slots L1 4/4, L2 2/3, L3 1/2; Hit Dice d6 5/5; Arcane Recovery ready; on it: Bless (by Ada, concentration).
Ada: 38/38 HP, AC 18; concentrating on Bless; slots L1 3/4, L2 3/3, L3 2/2; uses Channel Divinity 2/2; Hit Dice d8 5/5; on it: Bless (by Ada, concentration).
Ogre: 12/68 HP, AC 11.
Goblin Red: 0/10 HP (out), AC 15.
Goblin Blue: 0/10 HP (out), AC 15.

I cast Healing Word on whoever is most hurt and then hit the nearest enemy with my mace. That's my turn.
```
- heal {"targets":["Orla"],"by":"Ada","spell":"Healing Word"}
  {"source":"Healing Word","rolled":10,"dice":"2d4+4 = [4, 2] + 4 = 10","healed":[{"target":"Orla","amount":10,"hp":28}],"text":"Healing Word: 2d4+4 = [4, 2] + 4 = 10. Orla regains 10 HP: 28/32. Level 1 slot spent (2 left)."}
- attack {"attacker":"Ada","attack":"Mace","target":"Ogre"}
  {"attacker":"Ada","attack":"Mace","target":"Ogre","d20":[8],"total":13,"ac":11,"hit":true,"crit":false,"damage":{"parts":[{"type":"bludgeoning","amount":7}],"dealt":7},"hp":5,"dropped":false,"text":"Hit: 13 vs AC 11 (Bless +1d4). Damage: Mace 1d6+1 = [6] + 1 = 7 bludgeoning. 7 dealt. Ogre 5/68 HP. Attack 1 of 1."}

Ada uses Healing Word (Bonus Action) on Orla and then attacks with her mace.

Healing Word: 2d4+4 = 10 HP restored. Orla goes from 18/32 to 28/32 HP. Ada spent a 1st-level slot (now 2 L1 slots left).

Mace vs Ogre: d20 = 8 → total 13 vs AC 11 — hit (Bless added). Damage 1d6+1 = 7 bludgeoning. Ogre now 5/68 HP.

Ada's action and Bonus Action are used. Next up: Goblin Red (out), Goblin Blue (out), then Ogre. I'll start the Ogre's turn.

## Message 8 [left-open]
```
Round 2. Order: Orla, Ada, Goblin Red, Goblin Blue, Ogre.
Ada's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: Attack action (1 of 1 attacks made); Bonus Action (Healing Word); the turn's one spell slot (Healing Word).
Orla: 28/32 HP, AC 12; slots L1 4/4, L2 2/3, L3 1/2; Hit Dice d6 5/5; Arcane Recovery ready; on it: Bless (by Ada, concentration).
Ada: 38/38 HP, AC 18; concentrating on Bless; slots L1 2/4, L2 3/3, L3 2/2; uses Channel Divinity 2/2; Hit Dice d8 5/5; on it: Bless (by Ada, concentration).
Ogre: 5/68 HP, AC 11.
Goblin Red: 0/10 HP (out), AC 15.
Goblin Blue: 0/10 HP (out), AC 15.

Run the next turns until another player character is up.
```
- turn {"actor":"Goblin Red"}
  REFUSED: Goblin Red is at 0 HP and makes no death saves: it's out, and takes no turns.
- turn {"actor":"Goblin Blue"}
  REFUSED: Goblin Blue is at 0 HP and makes no death saves: it's out, and takes no turns.
- turn {"actor":"Ogre"}
  {"actor":"Ogre","round":2,"text":"Ogre's turn."}
- attack {"attacker":"Ogre","attack":"Greatclub","target":"Orla"}
  {"attacker":"Ogre","attack":"Greatclub","target":"Orla","d20":[15],"total":21,"ac":12,"hit":true,"crit":false,"pending":true,"hp":28,"dropped":false,"text":"Hit: 21 vs AC 12. Damage rolled, not applied yet: Greatclub 2d8+4 = [8, 5] + 4 = 17 bludgeoning. Orla can answer it with its Reaction: Shield. Ask its player (or decide for a monster), then call react with that reaction, or with \"none\" to land the hit as it is. Shield's +5 would not turn this hit (21 vs AC 17). Attack 1 of 1."}
- react {"reaction":"none"}
  {"attacker":"Ogre","attack":"Greatclub","target":"Orla","d20":[15],"total":21,"ac":12,"hit":true,"crit":false,"damage":{"parts":[{"type":"bludgeoning","amount":17}],"dealt":17},"hp":11,"dropped":false,"text":"It lands: Greatclub 2d8+4 = [8, 5] + 4 = 17 bludgeoning. 17 dealt. Orla 11/32 HP."}
- turn {"actor":"Orla"}
  {"actor":"Orla","round":3,"text":"Round 3. Orla's turn."}

Goblin Red and Goblin Blue are out and take no turns.

Ogre's turn:
- Ogre swings its greatclub at Orla: d20 = 15 → total 21 vs AC 12 — hit. Damage rolled 2d8+4 = 17 bludgeoning. Orla does not use a reaction; the hit lands. Orla takes 17 and is now 11/32 HP.

Round 3 — Orla's turn. Orla: 11/32 HP, AC 12; slots L1 4/4, L2 2/3, L3 1/2; on it: Bless. What do you do?

## Message 9 (orla)
```
Round 3. Order: Orla, Ada, Goblin Red, Goblin Blue, Ogre.
Orla's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: nothing yet.
Orla: 11/32 HP, AC 12; slots L1 4/4, L2 2/3, L3 1/2; Hit Dice d6 5/5; Arcane Recovery ready; on it: Bless (by Ada, concentration).
Ada: 38/38 HP, AC 18; concentrating on Bless; slots L1 2/4, L2 3/3, L3 2/2; uses Channel Divinity 2/2; Hit Dice d8 5/5; on it: Bless (by Ada, concentration).
Ogre: 5/68 HP, AC 11.
Goblin Red: 0/10 HP (out), AC 15.
Goblin Blue: 0/10 HP (out), AC 15.

I cast Fire Bolt at the ogre. If anything hits me before my next turn, I cast Shield. That's my turn.
```
- attack {"attacker":"Orla","attack":"Fire Bolt","target":"Ogre"}
  {"attacker":"Orla","attack":"Fire Bolt","target":"Ogre","d20":[17],"total":27,"ac":11,"hit":true,"crit":false,"damage":{"parts":[{"type":"fire","amount":9}],"dealt":9},"hp":0,"dropped":true,"text":"Hit: 27 vs AC 11 (Bless +1d4). Damage: Fire Bolt 2d10 = [2, 7] = 9 fire. 9 dealt. Ogre 0/68 HP, down."}
- turn {"actor":"Ada"}
  {"actor":"Ada","round":3,"text":"Ada's turn."}

You fire a Fire Bolt at the ogre and ready Shield as a reaction if anything hits you before your next turn.

Fire Bolt (cantrip) — attack d20 = 17 → total 27 vs AC 11 — hit. Damage 2d10 = 9 fire. Ogre takes 9 and is reduced to 0/68 HP (down).

Orla is holding the Shield reaction for any attack that hits it before Orla's next turn.

Round 3 — Ada's turn. Ada: 38/38 HP, AC 18; concentrating on Bless; slots L1 2/4, L2 3/3, L3 2/2. What does Ada do?
