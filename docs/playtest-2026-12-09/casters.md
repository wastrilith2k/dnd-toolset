# casters

Ended: message-cap after 16 messages.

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
  {"order":[{"name":"Goblin Red","total":22},{"name":"Goblin Blue","total":22},{"name":"Orla","total":15},{"name":"Ogre","total":10},{"name":"Ada","total":1}],"text":"Initiative: Orla 1d20+2 = [13] + 2 = 15; Ada 1d20 = [1] = 1; Ogre 1d20-1 = [11] - 1 = 10; Goblin Red 1d20+2 = [20] + 2 = 22; Goblin Blue 1d20+2 = [20] + 2 = 22. Order: Goblin Red 22, Goblin Blue 22, Orla 15, Ogre 10, Ada 1."}
- turn {}
  {"actor":"Goblin Red","round":1,"text":"Goblin Red's turn."}

Rolls for initiative: Goblin Red 22, Goblin Blue 22, Orla 15, Ogre 10, Ada 1. Order: Goblin Red, Goblin Blue, Orla, Ogre, Ada.

Starting round 1 — Goblin Red's turn. Your move.

## Message 2
```
Round 1. Order: Goblin Red, Goblin Blue, Orla, Ogre, Ada.
Goblin Red's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: nothing yet.
Orla: 32/32 HP, AC 12; slots L1 4/4, L2 3/3, L3 2/2; Hit Dice d6 5/5; Arcane Recovery ready.
Ada: 38/38 HP, AC 18; slots L1 4/4, L2 3/3, L3 2/2; uses Channel Divinity 2/2; Hit Dice d8 5/5.
Ogre: 68/68 HP, AC 11.
Goblin Red: 10/10 HP, AC 15.
Goblin Blue: 10/10 HP, AC 15.

Run the monsters' turns until a player character is up.
```
- attack {"attacker":"Goblin Red","attack":"Shortbow","target":"Orla"}
  {"attacker":"Goblin Red","attack":"Shortbow","target":"Orla","d20":[6],"total":10,"ac":12,"hit":false,"crit":false,"hp":32,"dropped":false,"text":"Miss: 10 vs AC 12 (1d20+4 = [6] + 4 = 10). Attack 1 of 1."}
- act {"who":"Goblin Red","action":"Bonus Action","feature":"Nimble Escape"}
  {"who":"Goblin Red","action":"Nimble Escape","text":"Goblin Red uses its Bonus Action: Nimble Escape."}
- turn {}
  {"actor":"Goblin Blue","round":1,"text":"Goblin Blue's turn."}
- attack {"attacker":"Goblin Blue","attack":"Shortbow","target":"Orla"}
  {"attacker":"Goblin Blue","attack":"Shortbow","target":"Orla","d20":[13],"total":17,"ac":12,"hit":true,"crit":false,"pending":true,"hp":32,"dropped":false,"text":"Hit: 17 vs AC 12. Damage rolled, not applied yet: Shortbow 1d6+2 = [5] + 2 = 7 piercing. Orla can answer it with its Reaction: Shield. Ask its player (or decide for a monster), then call react with that reaction, or with \"none\" to land the hit as it is. Shield's +5 would not turn this hit (17 vs AC 17). Attack 1 of 1."}
- react {"reaction":"none"}
  {"attacker":"Goblin Blue","attack":"Shortbow","target":"Orla","d20":[13],"total":17,"ac":12,"hit":true,"crit":false,"damage":{"parts":[{"type":"piercing","amount":7}],"dealt":7},"hp":25,"dropped":false,"text":"It lands: Shortbow 1d6+2 = [5] + 2 = 7 piercing. 7 dealt. Orla 25/32 HP."}
- act {"who":"Goblin Blue","action":"Bonus Action","feature":"Nimble Escape"}
  {"who":"Goblin Blue","action":"Nimble Escape","text":"Goblin Blue uses its Bonus Action: Nimble Escape."}
- turn {"actor":"Orla"}
  {"actor":"Orla","round":1,"text":"Orla's turn."}

Goblin Red moves up and fires a shortbow at Orla but misses (attack 10 vs AC 12). It uses Nimble Escape as its Bonus Action.

Goblin Blue moves and fires a shortbow at Orla, hitting for 7 piercing. Orla is now 25/32 HP. Goblin Blue uses Nimble Escape as its Bonus Action.

Now it’s Orla’s turn.

## Message 3 (orla)
```
Round 1. Order: Goblin Red, Goblin Blue, Orla, Ogre, Ada.
Orla's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: nothing yet.
Orla: 25/32 HP, AC 12; slots L1 4/4, L2 3/3, L3 2/2; Hit Dice d6 5/5; Arcane Recovery ready.
Ada: 38/38 HP, AC 18; slots L1 4/4, L2 3/3, L3 2/2; uses Channel Divinity 2/2; Hit Dice d8 5/5.
Ogre: 68/68 HP, AC 11.
Goblin Red: 10/10 HP, AC 15.
Goblin Blue: 10/10 HP, AC 15.

I cast Fireball so that it catches both goblins and the ogre. That's my turn.
```
- save {"targets":["Goblin Red","Goblin Blue","Ogre"],"level":3,"spell":true,"by":"Orla"}
  REFUSED: Give the save's ability (ability), or a spell this tool knows by name as source: Acid Splash, Sacred Flame, Vicious Mockery, Burning Hands, Dissonant Whispers, Entangle, Counterspell, Hellish Rebuke, Ice Knife, Inflict Wounds, Thunderwave, Flaming Sphere, Mind Spike, Moonbeam, Sleep, Stunning Strike, Shatter, Web, Call Lightning, Fireball, Hypnotic Pattern, Lightning Bolt, Spirit Guardians, Blight, Ice Storm, Vitriolic Sphere, Cone of Cold, Flame Strike, Chain Lightning, Circle of Death, Disintegrate, Harm, Sunbeam, Finger of Death, Fire Storm, Sunburst, Meteor Swarm, Quivering Palm, Acid, Alchemist's Fire, Holy Water, Net, Oil.
- save {"targets":["Goblin Red","Goblin Blue","Ogre"],"source":"Fireball","level":3,"by":"Orla"}
  {"source":"Fireball","ability":"dex","dc":15,"damage":{"amount":22,"dice":"8d6 = [3, 6, 3, 3, 1, 3, 2, 1] = 22 fire"},"saves":[{"target":"Goblin Red","saved":false,"d20":[10],"total":12,"text":"Goblin Red DEX save 1d20+2 = [10] + 2 = 12 vs DC 15: fail. 22 dealt. Goblin Red 0/10 HP, down.","hp":0,"dropped":true,"damage":{"amount":22,"dealt":22}},{"target":"Goblin Blue","saved":false,"d20":[2],"total":4,"text":"Goblin Blue DEX save 1d20+2 = [2] + 2 = 4 vs DC 15: fail. 22 dealt. Goblin Blue 0/10 HP, down.","hp":0,"dropped":true,"damage":{"amount":22,"dealt":22}},{"target":"Ogre","saved":false,"d20":[8],"total":7,"text":"Ogre DEX save 1d20-1 = [8] - 1 = 7 vs DC 15: fail. 22 dealt. Ogre 46/68 HP.","hp":46,"dropped":false,"damage":{"amount":22,"dealt":22}}],"text":"Fireball: 8d6 = [3, 6, 3, 3, 1, 3, 2, 1] = 22 fire. Level 3 slot spent (1 left). Goblin Red DEX save 1d20+2 = [10] + 2 = 12 vs DC 15: fail. 22 dealt. Goblin Red 0/10 HP, down. Goblin Blue DEX save 1d20+2 = [2] + 2 = 4 vs DC 15: fail. 22 dealt. Goblin Blue 0/10 HP, down. Ogre DEX save 1d20-1 = [8] - 1 = 7 vs DC 15: fail. 22 dealt. Ogre 46/68 HP."}

You cast fireball (3rd level). The spell explodes — save DC 15, 8d6 fire (rolled 22).

- Goblin Red failed its Dex save and takes 22 fire: it drops to 0/10 HP and is down.
- Goblin Blue failed its Dex save and takes 22 fire: it drops to 0/10 HP and is down.
- Ogre failed its Dex save and takes 22 fire: it is reduced to 46/68 HP.

Orla used one 3rd-level slot (now 1/2). Your turn is complete. Next: Ogre's turn.

## Message 4 [left-open]
```
Round 1. Order: Goblin Red, Goblin Blue, Orla, Ogre, Ada.
Orla's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: Magic action (Fireball); the turn's one spell slot (Fireball).
Orla: 25/32 HP, AC 12; slots L1 4/4, L2 3/3, L3 1/2; Hit Dice d6 5/5; Arcane Recovery ready.
Ada: 38/38 HP, AC 18; slots L1 4/4, L2 3/3, L3 2/2; uses Channel Divinity 2/2; Hit Dice d8 5/5.
Ogre: 46/68 HP, AC 11.
Goblin Red: 0/10 HP (out), AC 15.
Goblin Blue: 0/10 HP (out), AC 15.

Run the next turns until another player character is up.
```
- turn {"actor":"Ogre"}
  {"actor":"Ogre","round":1,"text":"Ogre's turn."}
- attack {"attacker":"Ogre","attack":"Greatclub","target":"Orla","within5":true}
  {"attacker":"Ogre","attack":"Greatclub","target":"Orla","d20":[16],"total":22,"ac":12,"hit":true,"crit":false,"pending":true,"hp":25,"dropped":false,"text":"Hit: 22 vs AC 12. Damage rolled, not applied yet: Greatclub 2d8+4 = [3, 2] + 4 = 9 bludgeoning. Orla can answer it with its Reaction: Shield. Ask its player (or decide for a monster), then call react with that reaction, or with \"none\" to land the hit as it is. Shield's +5 would not turn this hit (22 vs AC 17). Attack 1 of 1."}
- react {"reaction":"none"}
  {"attacker":"Ogre","attack":"Greatclub","target":"Orla","d20":[16],"total":22,"ac":12,"hit":true,"crit":false,"damage":{"parts":[{"type":"bludgeoning","amount":9}],"dealt":9},"hp":16,"dropped":false,"text":"It lands: Greatclub 2d8+4 = [3, 2] + 4 = 9 bludgeoning. 9 dealt. Orla 16/32 HP."}
- turn {}
  {"actor":"Ada","round":1,"text":"Ada's turn."}

The ogre lashes out and hits Orla with its greatclub for 9 bludgeoning. Orla is now 16/32 HP.

Now it’s Ada’s turn. What does Ada do? (Order: Goblin Red, Goblin Blue, Orla, Ogre, Ada.)

## Message 5 (ada)
```
Round 1. Order: Goblin Red, Goblin Blue, Orla, Ogre, Ada.
Ada's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: nothing yet.
Orla: 16/32 HP, AC 12; slots L1 4/4, L2 3/3, L3 1/2; Hit Dice d6 5/5; Arcane Recovery ready.
Ada: 38/38 HP, AC 18; slots L1 4/4, L2 3/3, L3 2/2; uses Channel Divinity 2/2; Hit Dice d8 5/5.
Ogre: 46/68 HP, AC 11.
Goblin Red: 0/10 HP (out), AC 15.
Goblin Blue: 0/10 HP (out), AC 15.

I cast Bless on Orla and myself. That's my turn.
```
- effect {"caster":"Ada","name":"Bless","targets":["Orla","Ada"]}
  {"name":"Bless","caster":"Ada","on":["Orla","Ada"],"text":"Level 1 slot spent (3 left). Bless on Orla, Ada: +1d4 on attack rolls and saves; concentration."}

You cast bless on Orla and yourself (Ada). Ada spends a 1st-level slot (now 3/4). Orla and Ada each gain a blessed 1d4 to add to attack rolls and saving throws while Ada concentrates. Your turn is complete. Next: round 2 begins with Goblin Red's turn (the two goblins are down).

## Message 6 [left-open]
```
Round 1. Order: Goblin Red, Goblin Blue, Orla, Ogre, Ada.
Ada's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: Magic action (Bless); the turn's one spell slot (Bless).
Orla: 16/32 HP, AC 12; slots L1 4/4, L2 3/3, L3 1/2; Hit Dice d6 5/5; Arcane Recovery ready; on it: Bless (by Ada, concentration).
Ada: 38/38 HP, AC 18; concentrating on Bless; slots L1 3/4, L2 3/3, L3 2/2; uses Channel Divinity 2/2; Hit Dice d8 5/5; on it: Bless (by Ada, concentration).
Ogre: 46/68 HP, AC 11.
Goblin Red: 0/10 HP (out), AC 15.
Goblin Blue: 0/10 HP (out), AC 15.

Run the next turns until another player character is up.
```
- turn {"actor":"Goblin Red"}
  REFUSED: Goblin Red is at 0 HP and makes no death saves: it's out, and takes no turns.
- turn {"actor":"Goblin Blue"}
  REFUSED: Goblin Blue is at 0 HP and makes no death saves: it's out, and takes no turns.
- turn {"actor":"Orla"}
  {"actor":"Orla","round":2,"text":"Round 2. Orla's turn."}

Goblin Red is at 0 HP and takes no turn.

Goblin Blue is at 0 HP and takes no turn.

Round 2 begins and it’s now Orla’s turn. What does Orla do?

## Message 7 (orla)
```
Round 2. Order: Goblin Red, Goblin Blue, Orla, Ogre, Ada.
Orla's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: nothing yet.
Orla: 16/32 HP, AC 12; slots L1 4/4, L2 3/3, L3 1/2; Hit Dice d6 5/5; Arcane Recovery ready; on it: Bless (by Ada, concentration).
Ada: 38/38 HP, AC 18; concentrating on Bless; slots L1 3/4, L2 3/3, L3 2/2; uses Channel Divinity 2/2; Hit Dice d8 5/5; on it: Bless (by Ada, concentration).
Ogre: 46/68 HP, AC 11.
Goblin Red: 0/10 HP (out), AC 15.
Goblin Blue: 0/10 HP (out), AC 15.

I cast Scorching Ray at the ogre. That's my turn.
```
- attack {"attacker":"Orla","attack":"Scorching Ray","target":"Ogre","level":2}
  {"attacker":"Orla","attack":"Scorching Ray","target":"Ogre","d20":[1],"total":10,"ac":11,"hit":false,"crit":false,"beam":{"n":1,"of":3},"hp":46,"dropped":false,"text":"Miss: 10 vs AC 11 (1d20+1d4+7 = [1] + [2] + 7 = 10; Bless +1d4). Beam 1 of 3. Level 2 slot spent (2 left)."}
- attack {"attacker":"Orla","attack":"Scorching Ray","target":"Ogre","level":2}
  {"attacker":"Orla","attack":"Scorching Ray","target":"Ogre","d20":[12],"total":23,"ac":11,"hit":true,"crit":false,"beam":{"n":2,"of":3},"damage":{"parts":[{"type":"fire","amount":4}],"dealt":4},"hp":42,"dropped":false,"text":"Hit: 23 vs AC 11 (Bless +1d4). Damage: Scorching Ray 2d6 = [2, 2] = 4 fire. 4 dealt. Ogre 42/68 HP. Beam 2 of 3."}
- attack {"attacker":"Orla","attack":"Scorching Ray","target":"Ogre","level":2}
  {"attacker":"Orla","attack":"Scorching Ray","target":"Ogre","d20":[14],"total":24,"ac":11,"hit":true,"crit":false,"beam":{"n":3,"of":3},"damage":{"parts":[{"type":"fire","amount":7}],"dealt":7},"hp":35,"dropped":false,"text":"Hit: 24 vs AC 11 (Bless +1d4). Damage: Scorching Ray 2d6 = [5, 2] = 7 fire. 7 dealt. Ogre 35/68 HP. Beam 3 of 3."}

You cast Scorching Ray at the ogre, using a 2nd-level slot (now 2/3 L2).

- Ray 1: Attack roll 1 + modifiers = 10 vs AC 11 — miss.
- Ray 2: Attack roll hits (total 23). Ray deals 4 fire. Ogre drops from 46 to 42 HP.
- Ray 3: Attack roll hits (total 24). Ray deals 7 fire. Ogre drops from 42 to 35 HP.

Orla has spent a 2nd-level slot. Your turn is complete. Next: Ogre's turn.

## Message 8 [left-open]
```
Round 2. Order: Goblin Red, Goblin Blue, Orla, Ogre, Ada.
Orla's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: Magic action (Scorching Ray); the turn's one spell slot (Scorching Ray).
Orla: 16/32 HP, AC 12; slots L1 4/4, L2 2/3, L3 1/2; Hit Dice d6 5/5; Arcane Recovery ready; on it: Bless (by Ada, concentration).
Ada: 38/38 HP, AC 18; concentrating on Bless; slots L1 3/4, L2 3/3, L3 2/2; uses Channel Divinity 2/2; Hit Dice d8 5/5; on it: Bless (by Ada, concentration).
Ogre: 35/68 HP, AC 11.
Goblin Red: 0/10 HP (out), AC 15.
Goblin Blue: 0/10 HP (out), AC 15.

Run the next turns until another player character is up.
```
- turn {"actor":"Ogre"}
  {"actor":"Ogre","round":2,"text":"Ogre's turn."}
- attack {"attacker":"Ogre","attack":"Greatclub","target":"Orla","within5":true}
  {"attacker":"Ogre","attack":"Greatclub","target":"Orla","d20":[15],"total":21,"ac":12,"hit":true,"crit":false,"pending":true,"hp":16,"dropped":false,"text":"Hit: 21 vs AC 12. Damage rolled, not applied yet: Greatclub 2d8+4 = [4, 7] + 4 = 15 bludgeoning. Orla can answer it with its Reaction: Shield. Ask its player (or decide for a monster), then call react with that reaction, or with \"none\" to land the hit as it is. Shield's +5 would not turn this hit (21 vs AC 17). Attack 1 of 1."}
- react {"reaction":"none"}
  {"attacker":"Ogre","attack":"Greatclub","target":"Orla","d20":[15],"total":21,"ac":12,"hit":true,"crit":false,"damage":{"parts":[{"type":"bludgeoning","amount":15}],"dealt":15},"hp":1,"dropped":false,"text":"It lands: Greatclub 2d8+4 = [4, 7] + 4 = 15 bludgeoning. 15 dealt. Orla 1/32 HP."}
- turn {}
  {"actor":"Ada","round":2,"text":"Ada's turn."}

The ogre swings and crushes Orla for 15 bludgeoning damage. Orla is reduced to 1/32 HP.

Now it’s Ada’s turn. What does Ada do? (Ada: 38/38 HP, concentrating on Bless.)

## Message 9 (ada)
```
Round 2. Order: Goblin Red, Goblin Blue, Orla, Ogre, Ada.
Ada's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: nothing yet.
Orla: 1/32 HP, AC 12; slots L1 4/4, L2 2/3, L3 1/2; Hit Dice d6 5/5; Arcane Recovery ready; on it: Bless (by Ada, concentration).
Ada: 38/38 HP, AC 18; concentrating on Bless; slots L1 3/4, L2 3/3, L3 2/2; uses Channel Divinity 2/2; Hit Dice d8 5/5; on it: Bless (by Ada, concentration).
Ogre: 35/68 HP, AC 11.
Goblin Red: 0/10 HP (out), AC 15.
Goblin Blue: 0/10 HP (out), AC 15.

I cast Healing Word on whoever is most hurt and then hit the nearest enemy with my mace. That's my turn.
```
- heal {"targets":["Orla"],"by":"Ada","spell":"Healing Word","level":1}
  {"source":"Healing Word","rolled":9,"dice":"2d4+4 = [4, 1] + 4 = 9","healed":[{"target":"Orla","amount":9,"hp":10}],"text":"Healing Word: 2d4+4 = [4, 1] + 4 = 9. Orla regains 9 HP: 10/32. Level 1 slot spent (2 left)."}
- attack {"attacker":"Ada","attack":"Mace","target":"Ogre"}
  {"attacker":"Ada","attack":"Mace","target":"Ogre","d20":[16],"total":21,"ac":11,"hit":true,"crit":false,"damage":{"parts":[{"type":"bludgeoning","amount":3}],"dealt":3},"hp":32,"dropped":false,"text":"Hit: 21 vs AC 11 (Bless +1d4). Damage: Mace 1d6+1 = [2] + 1 = 3 bludgeoning. 3 dealt. Ogre 32/68 HP. Attack 1 of 1."}

You cast Healing Word (bonus action) on the most hurt creature, Orla, and then strike the ogre with your mace.

- Healing Word (1st-level): you spend a 1st-level slot (now 2/4). Healing Word heals 2d4+4 = 9 HP. Orla goes from 1 to 10/32 HP.
- Mace attack vs Ogre: attack roll hits (21 vs AC 11). Damage 1d6+1 = 3 bludgeoning. Ogre drops from 35 to 32/68 HP.

Your turn is complete. Next: Goblin Red would act (it's out), then Goblin Blue (out), then Orla.

## Message 10 [left-open]
```
Round 2. Order: Goblin Red, Goblin Blue, Orla, Ogre, Ada.
Ada's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: Attack action (1 of 1 attacks made); Bonus Action (Healing Word); the turn's one spell slot (Healing Word).
Orla: 10/32 HP, AC 12; slots L1 4/4, L2 2/3, L3 1/2; Hit Dice d6 5/5; Arcane Recovery ready; on it: Bless (by Ada, concentration).
Ada: 38/38 HP, AC 18; concentrating on Bless; slots L1 2/4, L2 3/3, L3 2/2; uses Channel Divinity 2/2; Hit Dice d8 5/5; on it: Bless (by Ada, concentration).
Ogre: 32/68 HP, AC 11.
Goblin Red: 0/10 HP (out), AC 15.
Goblin Blue: 0/10 HP (out), AC 15.

Run the next turns until another player character is up.
```
- turn {"actor":"Goblin Red"}
  REFUSED: Goblin Red is at 0 HP and makes no death saves: it's out, and takes no turns.
- turn {"actor":"Goblin Blue"}
  REFUSED: Goblin Blue is at 0 HP and makes no death saves: it's out, and takes no turns.
- turn {"actor":"Orla"}
  {"actor":"Orla","round":3,"text":"Round 3. Orla's turn."}

Goblin Red and Goblin Blue are out and take no turns.

Round 3 begins. It’s Orla’s turn. What does Orla do?

## Message 11 (orla)
```
Round 3. Order: Goblin Red, Goblin Blue, Orla, Ogre, Ada.
Orla's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: nothing yet.
Orla: 10/32 HP, AC 12; slots L1 4/4, L2 2/3, L3 1/2; Hit Dice d6 5/5; Arcane Recovery ready; on it: Bless (by Ada, concentration).
Ada: 38/38 HP, AC 18; concentrating on Bless; slots L1 2/4, L2 3/3, L3 2/2; uses Channel Divinity 2/2; Hit Dice d8 5/5; on it: Bless (by Ada, concentration).
Ogre: 32/68 HP, AC 11.
Goblin Red: 0/10 HP (out), AC 15.
Goblin Blue: 0/10 HP (out), AC 15.

I cast Fire Bolt at the ogre. If anything hits me before my next turn, I cast Shield. That's my turn.
```
- attack {"attacker":"Orla","attack":"Fire Bolt","target":"Ogre"}
  {"attacker":"Orla","attack":"Fire Bolt","target":"Ogre","d20":[9],"total":17,"ac":11,"hit":true,"crit":false,"damage":{"parts":[{"type":"fire","amount":10}],"dealt":10},"hp":22,"dropped":false,"text":"Hit: 17 vs AC 11 (Bless +1d4). Damage: Fire Bolt 2d10 = [2, 8] = 10 fire. 10 dealt. Ogre 22/68 HP."}
- turn {"actor":"Ogre"}
  {"actor":"Ogre","round":3,"text":"Ogre's turn."}
- attack {"attacker":"Ogre","attack":"Greatclub","target":"Orla","within5":true}
  {"attacker":"Ogre","attack":"Greatclub","target":"Orla","d20":[12],"total":18,"ac":12,"hit":true,"crit":false,"pending":true,"hp":10,"dropped":false,"text":"Hit: 18 vs AC 12. Damage rolled, not applied yet: Greatclub 2d8+4 = [2, 3] + 4 = 9 bludgeoning. Orla can answer it with its Reaction: Shield. Ask its player (or decide for a monster), then call react with that reaction, or with \"none\" to land the hit as it is. Shield's +5 would not turn this hit (18 vs AC 17). Attack 1 of 1."}
- react {"reaction":"Shield"}
  {"attacker":"Ogre","attack":"Greatclub","target":"Orla","d20":[12],"total":18,"ac":12,"hit":true,"crit":false,"damage":{"parts":[{"type":"bludgeoning","amount":9}],"dealt":9},"hp":1,"dropped":false,"text":"It lands: Greatclub 2d8+4 = [2, 3] + 4 = 9 bludgeoning. 9 dealt. Orla 1/32 HP. Level 1 slot spent (3 left)."}

You cast Fire Bolt at the ogre.

- Fire Bolt: attack hits (17 vs AC 11). Damage 2d10 = 10 fire. Ogre drops from 32 to 22/68 HP.

Ogre's turn now — it swings its greatclub at you.

- Ogre greatclub: attack would hit; you use Shield as your Reaction.
- Shield is used but does not prevent the blow this time. Greatclub deals 2d8+4 = 9 bludgeoning. Orla is reduced from 10 to 1/32 HP.

Orla used Shield as a Reaction (slot/uses updated). Next: Ada’s turn. What does Ada do?

## Message 12
```
Round 3. Order: Goblin Red, Goblin Blue, Orla, Ogre, Ada.
Ogre's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: Attack action (1 of 1 attacks made).
Orla: 1/32 HP, AC 17; slots L1 3/4, L2 2/3, L3 1/2; Hit Dice d6 5/5; Arcane Recovery ready; on it: Bless (by Ada, concentration), Shield; Reaction spent.
Ada: 38/38 HP, AC 18; concentrating on Bless; slots L1 2/4, L2 3/3, L3 2/2; uses Channel Divinity 2/2; Hit Dice d8 5/5; on it: Bless (by Ada, concentration).
Ogre: 22/68 HP, AC 11.
Goblin Red: 0/10 HP (out), AC 15.
Goblin Blue: 0/10 HP (out), AC 15.

Run the monsters' turns until a player character is up.
```
- turn {"actor":"Ada"}
  {"actor":"Ada","round":3,"text":"Ada's turn."}

Ada's turn begins (round 3).

Status quick check:
- Orla: 1/32 HP, AC 17, Shield used (Reaction spent), Bless active.
- Ada: 38/38 HP, AC 18, concentrating on Bless.
- Ogre: 22/68 HP.

What does Ada do?

## Message 13 (ada)
```
Round 3. Order: Goblin Red, Goblin Blue, Orla, Ogre, Ada.
Ada's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: nothing yet.
Orla: 1/32 HP, AC 17; slots L1 3/4, L2 2/3, L3 1/2; Hit Dice d6 5/5; Arcane Recovery ready; on it: Bless (by Ada, concentration), Shield; Reaction spent.
Ada: 38/38 HP, AC 18; concentrating on Bless; slots L1 2/4, L2 3/3, L3 2/2; uses Channel Divinity 2/2; Hit Dice d8 5/5; on it: Bless (by Ada, concentration).
Ogre: 22/68 HP, AC 11.
Goblin Red: 0/10 HP (out), AC 15.
Goblin Blue: 0/10 HP (out), AC 15.

I cast Guiding Bolt at the ogre. That's my turn.
```
- attack {"attacker":"Ada","attack":"Guiding Bolt","target":"Ogre"}
  {"attacker":"Ada","attack":"Guiding Bolt","target":"Ogre","d20":[1],"total":11,"ac":11,"hit":false,"crit":false,"hp":22,"dropped":false,"text":"Miss: 11 vs AC 11 (1d20+1d4+7 = [1] + [3] + 7 = 11; Bless +1d4). Level 1 slot spent (1 left)."}
- turn {"actor":"Goblin Red"}
  REFUSED: Goblin Red is at 0 HP and makes no death saves: it's out, and takes no turns.
- turn {"actor":"Goblin Blue"}
  REFUSED: Goblin Blue is at 0 HP and makes no death saves: it's out, and takes no turns.
- turn {"actor":"Orla"}
  {"actor":"Orla","round":4,"text":"Round 4. Orla's turn. Shield ends on Orla."}

You cast Guiding Bolt at the ogre.

- Guiding Bolt (1st-level): attack roll misses (11 vs AC 11 after Bless). The 1st-level slot is spent (now 1/4). No damage, and the Guiding Bolt advantage effect does not apply because the attack missed.

Goblin Red and Goblin Blue are out and take no turns.

Round 4 begins. It's Orla's turn (Shield's bonus to AC has ended). What does Orla do?

## Message 14 (orla)
```
Round 4. Order: Goblin Red, Goblin Blue, Orla, Ogre, Ada.
Orla's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: nothing yet.
Orla: 1/32 HP, AC 12; slots L1 3/4, L2 2/3, L3 1/2; Hit Dice d6 5/5; Arcane Recovery ready; on it: Bless (by Ada, concentration).
Ada: 38/38 HP, AC 18; concentrating on Bless; slots L1 1/4, L2 3/3, L3 2/2; uses Channel Divinity 2/2; Hit Dice d8 5/5; on it: Bless (by Ada, concentration).
Ogre: 22/68 HP, AC 11.
Goblin Red: 0/10 HP (out), AC 15.
Goblin Blue: 0/10 HP (out), AC 15.

I cast Magic Missile at the most hurt enemy. That's my turn.
```
- damage {"targets":["Ogre"],"source":"Magic Missile","level":1,"by":"Orla"}
  REFUSED: Magic Missile at level 1 makes 3 darts: name a target for each (a creature twice for two darts), 1 named.
- damage {"targets":["Ogre","Ogre","Ogre"],"source":"Magic Missile","level":1,"by":"Orla"}
  {"source":"Magic Missile","amount":5,"dice":"1d4+1 = [4] + 1 = 5 force","hits":[{"target":"Ogre","dealt":5,"hp":17,"dropped":false},{"target":"Ogre","dealt":5,"hp":12,"dropped":false},{"target":"Ogre","dealt":5,"hp":7,"dropped":false}],"text":"Magic Missile: 1d4+1 = [4] + 1 = 5 force. 5 dealt. Ogre 17/68 HP. 5 dealt. Ogre 12/68 HP. 5 dealt. Ogre 7/68 HP. Level 1 slot spent (2 left)."}
- turn {"actor":"Ogre"}
  {"actor":"Ogre","round":4,"text":"Ogre's turn."}
- attack {"attacker":"Ogre","attack":"Greatclub","target":"Orla","within5":true}
  {"attacker":"Ogre","attack":"Greatclub","target":"Orla","d20":[5],"total":11,"ac":12,"hit":false,"crit":false,"hp":1,"dropped":false,"text":"Miss: 11 vs AC 12 (1d20+6 = [5] + 6 = 11). Attack 1 of 1."}

You cast Magic Missile at the most hurt enemy (the ogre).

- Magic Missile (1st level): three darts, each 1d4+1. Rolls resolved as 5 force per dart (1d4+1 = 5) — 5 + 5 + 5 = 15 force total. Ogre goes from 22 to 7/68 HP. Orla’s 1st-level slot is spent (now 2/4).

Ogre's turn:

- Ogre swings its greatclub at Orla and misses (11 vs AC 12). Orla remains at 1/32 HP.

Round 4: Ada’s turn now. What does Ada do?

## Message 15
```
Round 4. Order: Goblin Red, Goblin Blue, Orla, Ogre, Ada.
Ogre's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: Attack action (1 of 1 attacks made).
Orla: 1/32 HP, AC 12; slots L1 2/4, L2 2/3, L3 1/2; Hit Dice d6 5/5; Arcane Recovery ready; on it: Bless (by Ada, concentration).
Ada: 38/38 HP, AC 18; concentrating on Bless; slots L1 1/4, L2 3/3, L3 2/2; uses Channel Divinity 2/2; Hit Dice d8 5/5; on it: Bless (by Ada, concentration).
Ogre: 7/68 HP, AC 11.
Goblin Red: 0/10 HP (out), AC 15.
Goblin Blue: 0/10 HP (out), AC 15.

Run the monsters' turns until a player character is up.
```
- turn {"actor":"Ada"}
  {"actor":"Ada","round":4,"text":"Ada's turn."}

Ada's turn begins (round 4).

Quick status:
- Orla: 1/32 HP, AC 12; Bless (Ada) active; slots L1 2/4, L2 2/3, L3 1/2.
- Ada: 38/38 HP, AC 18; concentrating on Bless; slots L1 1/4, L2 3/3, L3 2/2.
- Ogre: 7/68 HP, AC 11.

What does Ada do?

## Message 16 (ada)
```
Round 4. Order: Goblin Red, Goblin Blue, Orla, Ogre, Ada.
Ada's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: nothing yet.
Orla: 1/32 HP, AC 12; slots L1 2/4, L2 2/3, L3 1/2; Hit Dice d6 5/5; Arcane Recovery ready; on it: Bless (by Ada, concentration).
Ada: 38/38 HP, AC 18; concentrating on Bless; slots L1 1/4, L2 3/3, L3 2/2; uses Channel Divinity 2/2; Hit Dice d8 5/5; on it: Bless (by Ada, concentration).
Ogre: 7/68 HP, AC 11.
Goblin Red: 0/10 HP (out), AC 15.
Goblin Blue: 0/10 HP (out), AC 15.

I use Turn Undead if there is anything undead; otherwise I cast Sacred Flame on the ogre. That's my turn.
```
- save {"targets":["Ogre"],"source":"Sacred Flame","spell":true,"by":"Ada"}
  {"source":"Sacred Flame","ability":"dex","dc":15,"damage":{"amount":14,"dice":"2d8 = [8, 6] = 14 radiant"},"saves":[{"target":"Ogre","saved":false,"d20":[9],"total":8,"text":"Ogre DEX save 1d20-1 = [9] - 1 = 8 vs DC 15: fail. 14 dealt. Ogre 0/68 HP, down.","hp":0,"dropped":true,"damage":{"amount":14,"dealt":14}}],"text":"Sacred Flame: 2d8 = [8, 6] = 14 radiant. Ogre DEX save 1d20-1 = [9] - 1 = 8 vs DC 15: fail. 14 dealt. Ogre 0/68 HP, down."}
- turn {"actor":"Goblin Red"}
  REFUSED: Goblin Red is at 0 HP and makes no death saves: it's out, and takes no turns.
- turn {"actor":"Goblin Blue"}
  REFUSED: Goblin Blue is at 0 HP and makes no death saves: it's out, and takes no turns.
- turn {"actor":"Orla"}
  {"actor":"Orla","round":5,"text":"Round 5. Orla's turn."}

You cast Sacred Flame at the ogre.

- Sacred Flame (cantrip): Ogre fails its Dexterity save (8 vs DC 15) and takes 14 radiant damage (2d8 = 14). Ogre drops to 0/68 HP and is down.

Goblin Red and Goblin Blue are out and take no turns.

Round 5 begins. It's Orla's turn. What does Orla do?
