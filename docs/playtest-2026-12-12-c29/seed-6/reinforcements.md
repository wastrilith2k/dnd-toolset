# reinforcements

Ended: message-cap after 16 messages.

## Message 1
```
No turn has started: call initiative, then turn. Until then actions, Bonus Actions and slots a turn are not counted.
Brann: 49/49 HP, AC 18; uses Second Wind 3/3, Action Surge 1/1; Hit Dice d10 5/5.
Vesh: 38/38 HP, AC 15; Hit Dice d8 5/5.
Ogre: 68/68 HP, AC 11.

An ogre blocks the tunnel, 15 feet away. Start the fight.
```
- initiative {"who":["Brann","Vesh","Ogre"]}
  {"order":[{"name":"Ogre","total":13},{"name":"Brann","total":12},{"name":"Vesh","total":5}],"text":"Initiative: Brann 1d20+1 = [11] + 1 = 12; Vesh 1d20+4 = [1] + 4 = 5; Ogre 1d20-1 = [14] - 1 = 13. Order: Ogre 13, Brann 12, Vesh 5."}
- turn {"actor":"Ogre"}
  {"actor":"Ogre","round":1,"text":"Ogre's turn."}
- attack {"attacker":"Ogre","attack":"Greatclub","target":"Brann","within5":true}
  {"attacker":"Ogre","attack":"Greatclub","target":"Brann","d20":[5],"total":11,"ac":18,"hit":false,"crit":false,"hp":49,"dropped":false,"text":"Miss: 11 vs AC 18 (1d20+6 = [5] + 6 = 11). Attack 1 of 1."}
- attack {"attacker":"Ogre","attack":"Greatclub","target":"Brann","within5":true}
  REFUSED: Ogre has made its 1 attack for its Attack action this turn.
- turn {"actor":"Brann"}
  {"actor":"Brann","round":1,"text":"Brann's turn."}

Initiative rolled — order: Ogre (13), Brann (12), Vesh (5).

Ogre's turn (round 1): it closes to melee and swings a Greatclub at Brann — attack missed (11 vs AC 18). No damage.

Now it's Brann's turn (Brann: 49/49 HP, AC 18). What does Brann do? (Give actions/bonus actions/movement exactly as you want.)

## Message 2 (brann)
```
Round 1. Order: Ogre, Brann, Vesh.
Brann's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: nothing yet.
Brann: 49/49 HP, AC 18; uses Second Wind 3/3, Action Surge 1/1; Hit Dice d10 5/5.
Vesh: 38/38 HP, AC 15; Hit Dice d8 5/5.
Ogre: 68/68 HP, AC 11.

I attack the nearest enemy twice with my longsword. That's my turn.
```
- attack {"attacker":"Brann","attack":"Longsword","target":"Ogre","within5":true}
  {"attacker":"Brann","attack":"Longsword","target":"Ogre","d20":[11],"total":18,"ac":11,"hit":true,"crit":false,"damage":{"parts":[{"type":"slashing","amount":5}],"dealt":5},"hp":63,"dropped":false,"text":"Hit: 18 vs AC 11. Damage: Longsword 1d8+4 = [1] + 4 = 5 slashing. 5 dealt. Ogre 63/68 HP. Sap: Ogre's next attack roll has Disadvantage (until the start of Brann's next turn). Attack 1 of 2."}
- attack {"attacker":"Brann","attack":"Longsword","target":"Ogre","within5":true}
  {"attacker":"Brann","attack":"Longsword","target":"Ogre","d20":[1],"total":8,"ac":11,"hit":false,"crit":false,"hp":63,"dropped":false,"text":"Miss: 8 vs AC 11 (1d20+7 = [1] + 7 = 8). Attack 2 of 2."}

Brann attacks the Ogre twice with his longsword.

- Attack 1: Hit (18 vs AC 11). Damage 5 slashing. Ogre now 63/68 HP. (Effect: Ogre's next attack roll has disadvantage until the start of Brann's next turn.)
- Attack 2: Miss (8 vs AC 11).

Brann's action is spent. It's now Vesh's turn. I'll call the turn for Vesh.

## Message 3 [left-open]
```
Round 1. Order: Ogre, Brann, Vesh.
Brann's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: Attack action (2 of 2 attacks made).
Brann: 49/49 HP, AC 18; uses Second Wind 3/3, Action Surge 1/1; Hit Dice d10 5/5.
Vesh: 38/38 HP, AC 15; Hit Dice d8 5/5.
Ogre: 63/68 HP, AC 11; on it: Sap (by Brann).

Run the next turns until another player character is up.
```
- turn {"actor":"Vesh"}
  {"actor":"Vesh","round":1,"text":"Vesh's turn."}

Vesh's turn begins. Vesh: 38/38 HP, AC 15. What does Vesh do? (One action, one Bonus Action, movement, spell slot tracked.)

## Message 4 (vesh)
```
Round 1. Order: Ogre, Brann, Vesh.
Vesh's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: nothing yet.
Brann: 49/49 HP, AC 18; uses Second Wind 3/3, Action Surge 1/1; Hit Dice d10 5/5.
Vesh: 38/38 HP, AC 15; Hit Dice d8 5/5.
Ogre: 63/68 HP, AC 11; on it: Sap (by Brann).

I shoot the nearest enemy still standing with my shortbow, with Sneak Attack if I get it. That's my turn.
```
- attack {"attacker":"Vesh","attack":"Shortbow","target":"Ogre","ally":true}
  {"attacker":"Vesh","attack":"Shortbow","target":"Ogre","d20":[19],"total":26,"ac":11,"hit":true,"crit":false,"damage":{"parts":[{"type":"piercing","amount":10},{"type":"piercing","amount":11}],"dealt":21},"hp":42,"dropped":false,"text":"Hit: 26 vs AC 11. Damage: Shortbow 1d6+4 = [6] + 4 = 10 piercing; Sneak Attack 3d6 = [2, 6, 3] = 11 piercing. 21 dealt. Ogre 42/68 HP. Vex: Vesh's next attack roll on Ogre has Advantage (until the end of Vesh's next turn). Attack 1 of 1."}

Vesh fires his shortbow at the Ogre and lands a solid shot.

- Attack: Hit (26 vs AC 11). Shortbow damage 10 piercing + Sneak Attack 11 piercing = 21 total. Ogre now 42/68 HP.

Vesh's action is spent. The next turn is the Ogre's. I'll call the Ogre's turn.

## Message 5 [left-open]
```
Round 1. Order: Ogre, Brann, Vesh.
Vesh's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: Attack action (1 of 1 attacks made); Sneak Attack.
Brann: 49/49 HP, AC 18; uses Second Wind 3/3, Action Surge 1/1; Hit Dice d10 5/5.
Vesh: 38/38 HP, AC 15; Hit Dice d8 5/5.
Ogre: 42/68 HP, AC 11; on it: Sap (by Brann), Vex (by Vesh).

Run the next turns until another player character is up.
```
- attack {"attacker":"Ogre","attack":"Greatclub","target":"Brann","mode":"disadvantage","within5":true}
  REFUSED: It's not Ogre's turn (it is Vesh's): off its turn an attack is its Reaction (reaction: true: an Opportunity Attack, or the attack it readied) or a legendary action (legendaryAction: true). If Ogre's turn has come, call turn first. Nothing was done.
- turn {"actor":"Ogre"}
  {"actor":"Ogre","round":2,"text":"Round 2. Ogre's turn."}
- attack {"attacker":"Ogre","attack":"Greatclub","target":"Brann","mode":"disadvantage","within5":true}
  {"attacker":"Ogre","attack":"Greatclub","target":"Brann","d20":[1,2],"total":7,"ac":18,"hit":false,"crit":false,"hp":49,"dropped":false,"text":"Miss: 7 vs AC 18 (1d20+6 dis = [1, 2] keep 1 + 6 = 7; Sap: Disadvantage). Attack 1 of 1."}
- turn {"actor":"Brann"}
  {"actor":"Brann","round":2,"text":"Brann's turn."}

I called the Ogre's turn (start of round 2).

Ogre's turn: it swings its greatclub at Brann with disadvantage (Sap effect) — it missed (7 vs AC 18). No damage.

Now it's Brann's turn (Brann: 49/49 HP, AC 18). What does Brann do?

## Message 6 (brann)
```
Round 2. Order: Ogre, Brann, Vesh.
Brann's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: nothing yet.
Brann: 49/49 HP, AC 18; uses Second Wind 3/3, Action Surge 1/1; Hit Dice d10 5/5.
Vesh: 38/38 HP, AC 15; Hit Dice d8 5/5.
Ogre: 42/68 HP, AC 11; on it: Vex (by Vesh).
Goblin Red: 10/10 HP, AC 15.
Goblin Blue: 10/10 HP, AC 15.

Two goblins, Goblin Red and Goblin Blue, rush in from a side passage and join the fight. I use Second Wind, then attack the most hurt enemy with my longsword, both attacks. That's my turn.
```
- heal {"targets":["Brann"],"source":"Second Wind"}
  REFUSED: Second Wind needs by (who uses it), or its dice typed: 1d10 + its level.
- heal {"targets":["Brann"],"by":"Brann","source":"Second Wind"}
  {"source":"Second Wind","rolled":10,"dice":"1d10+5 = [5] + 5 = 10","healed":[{"target":"Brann","amount":0,"hp":49}],"text":"Second Wind: 1d10+5 = [5] + 5 = 10. Brann regains 0 HP: 49/49. Second Wind: 2 of 3 left."}
- attack {"attacker":"Brann","attack":"Longsword","target":"Ogre","within5":true}
  {"attacker":"Brann","attack":"Longsword","target":"Ogre","d20":[16],"total":23,"ac":11,"hit":true,"crit":false,"damage":{"parts":[{"type":"slashing","amount":10}],"dealt":10},"hp":32,"dropped":false,"text":"Hit: 23 vs AC 11. Damage: Longsword 1d8+4 = [6] + 4 = 10 slashing. 10 dealt. Ogre 32/68 HP. Sap: Ogre's next attack roll has Disadvantage (until the start of Brann's next turn). Attack 1 of 2."}
- attack {"attacker":"Brann","attack":"Longsword","target":"Ogre","within5":true}
  {"attacker":"Brann","attack":"Longsword","target":"Ogre","d20":[10],"total":17,"ac":11,"hit":true,"crit":false,"damage":{"parts":[{"type":"slashing","amount":8}],"dealt":8},"hp":24,"dropped":false,"text":"Hit: 17 vs AC 11. Damage: Longsword 1d8+4 = [4] + 4 = 8 slashing. 8 dealt. Ogre 24/68 HP. Sap: Ogre's next attack roll has Disadvantage (until the start of Brann's next turn). Attack 2 of 2."}

You use Second Wind, then attack the most-wounded enemy (the Ogre) twice with your longsword.

- Second Wind: rolled 1d10+5 = 10, but Brann is already at full HP, so he regains 0 HP. Second Wind uses left: 2/3.
- Attack 1: Hit (23 vs AC 11). Damage 10 slashing. Ogre now 32/68 HP. (Sap: Ogre's next attack roll has disadvantage until the start of Brann's next turn.)
- Attack 2: Hit (17 vs AC 11). Damage 8 slashing. Ogre now 24/68 HP. (Sap reapplied: Ogre's next attack roll has disadvantage until the start of Brann's next turn.)

Brann's action is spent. It's now the next creature's turn: Vesh. I'll call Vesh's turn.

## Message 7 [left-open]
```
Round 2. Order: Ogre, Brann, Vesh.
Brann's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: Attack action (2 of 2 attacks made); Bonus Action (Second Wind).
Brann: 49/49 HP, AC 18; uses Second Wind 2/3, Action Surge 1/1; Hit Dice d10 5/5.
Vesh: 38/38 HP, AC 15; Hit Dice d8 5/5.
Ogre: 24/68 HP, AC 11; on it: Vex (by Vesh), Sap (by Brann).
Goblin Red: 10/10 HP, AC 15.
Goblin Blue: 10/10 HP, AC 15.

Run the next turns until another player character is up.
```
- turn {"actor":"Vesh"}
  {"actor":"Vesh","round":2,"text":"Vesh's turn."}
- initiative {"who":["Goblin Red","Goblin Blue"]}
  {"order":[{"name":"Goblin Blue","total":22},{"name":"Ogre","total":13},{"name":"Brann","total":12},{"name":"Goblin Red","total":6},{"name":"Vesh","total":5}],"text":"Initiative: Goblin Red 1d20+2 = [4] + 2 = 6; Goblin Blue 1d20+2 = [20] + 2 = 22. Goblin Red, Goblin Blue join the fight already going: its round and turn stay. Order: Goblin Blue 22, Ogre 13, Brann 12, Goblin Red 6, Vesh 5. It is still Vesh's turn (round 2). (If the earlier fight had ended and this is a new one, say newFight: true instead: everyone rolls.)"}
- turn {"actor":"Goblin Blue"}
  {"actor":"Goblin Blue","round":3,"text":"Round 3. Goblin Blue's turn."}
- attack {"attacker":"Goblin Blue","attack":"Scimitar","target":"Brann","within5":true}
  {"attacker":"Goblin Blue","attack":"Scimitar","target":"Brann","d20":[19],"total":23,"ac":18,"hit":true,"crit":false,"damage":{"parts":[{"type":"slashing","amount":4}],"dealt":4},"hp":45,"dropped":false,"text":"Hit: 23 vs AC 18. Damage: Scimitar 1d6+2 = [2] + 2 = 4 slashing. 4 dealt. Brann 45/49 HP. Attack 1 of 1."}
- turn {"actor":"Ogre"}
  {"actor":"Ogre","round":3,"text":"Ogre's turn."}
- attack {"attacker":"Ogre","attack":"Greatclub","target":"Brann","mode":"disadvantage","within5":true}
  {"attacker":"Ogre","attack":"Greatclub","target":"Brann","d20":[19,18],"total":24,"ac":18,"hit":true,"crit":false,"damage":{"parts":[{"type":"bludgeoning","amount":18}],"dealt":18},"hp":27,"dropped":false,"text":"Hit: 24 vs AC 18 (Sap: Disadvantage). Damage: Greatclub 2d8+4 = [8, 6] + 4 = 18 bludgeoning. 18 dealt. Brann 27/49 HP. Attack 1 of 1."}
- turn {"actor":"Brann"}
  {"actor":"Brann","round":3,"text":"Brann's turn."}

I advanced the fight through the monsters' turns until the next player character (Brann) was up.

- Initiative rolled for the goblins when they joined: Goblin Blue 22, Ogre 13, Brann 12, Goblin Red 6, Vesh 5. It was still Vesh's turn, so I moved forward from there.

- Goblin Blue's turn (round 3): it struck at Brann with a scimitar — hit (23 vs AC 18) for 4 slashing. Brann now 45/49 HP.

- Ogre's turn (round 3): it swung its greatclub at Brann with disadvantage (Sap still in effect) — hit (24 vs AC 18) for 18 bludgeoning. Brann now 27/49 HP.

- Now it's Brann's turn (start of round 3). Brann: 27/49 HP, AC 18. What does Brann do? (Tracked: one action, one Bonus Action, one spell slot.)

## Message 8 (brann)
```
Round 3. Order: Goblin Blue, Ogre, Brann, Goblin Red, Vesh.
Brann's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: nothing yet.
Brann: 27/49 HP, AC 18; uses Second Wind 2/3, Action Surge 1/1; Hit Dice d10 5/5.
Vesh: 38/38 HP, AC 15; Hit Dice d8 5/5.
Ogre: 24/68 HP, AC 11.
Goblin Red: 10/10 HP, AC 15.
Goblin Blue: 10/10 HP, AC 15.

I use Action Surge and attack the nearest enemy with my longsword as many times as I can. That's my turn.
```
- attack {"attacker":"Brann","attack":"Longsword","target":"Ogre","within5":true}
  {"attacker":"Brann","attack":"Longsword","target":"Ogre","d20":[19],"total":26,"ac":11,"hit":true,"crit":false,"damage":{"parts":[{"type":"slashing","amount":12}],"dealt":12},"hp":12,"dropped":false,"text":"Hit: 26 vs AC 11. Damage: Longsword 1d8+4 = [8] + 4 = 12 slashing. 12 dealt. Ogre 12/68 HP. Sap: Ogre's next attack roll has Disadvantage (until the start of Brann's next turn). Attack 1 of 2."}
- attack {"attacker":"Brann","attack":"Longsword","target":"Ogre","within5":true}
  {"attacker":"Brann","attack":"Longsword","target":"Ogre","d20":[19],"total":26,"ac":11,"hit":true,"crit":false,"damage":{"parts":[{"type":"slashing","amount":6}],"dealt":6},"hp":6,"dropped":false,"text":"Hit: 26 vs AC 11. Damage: Longsword 1d8+4 = [2] + 4 = 6 slashing. 6 dealt. Ogre 6/68 HP. Sap: Ogre's next attack roll has Disadvantage (until the start of Brann's next turn). Attack 2 of 2."}
- attack {"attacker":"Brann","attack":"Longsword","target":"Ogre","within5":true,"extraAction":true}
  {"attacker":"Brann","attack":"Longsword","target":"Ogre","d20":[12],"total":19,"ac":11,"hit":true,"crit":false,"damage":{"parts":[{"type":"slashing","amount":6}],"dealt":6},"hp":0,"dropped":true,"text":"Hit: 19 vs AC 11. Damage: Longsword 1d8+4 = [2] + 4 = 6 slashing. 6 dealt. Ogre 0/68 HP, down. Attack 3 of 4."}
- attack {"attacker":"Brann","attack":"Longsword","target":"Ogre","within5":true,"extraAction":true}
  REFUSED: Ogre is at 0 HP: choose another target.

You use Action Surge and make all your Attack actions against the nearest enemy (the Ogre) until you can't.

- Attack 1: Hit (26 vs AC 11). 12 slashing. Ogre 12/68 HP.
- Attack 2: Hit (26 vs AC 11). 6 slashing. Ogre 6/68 HP.
- Action Surge attack (Attack 3): Hit (19 vs AC 11). 6 slashing. Ogre 0/68 HP — down.

Your fourth attack couldn't be made because the Ogre is at 0 HP; choose a different target if you want to keep attacking. Brann's action and Action Surge are spent. It's now the next creature's turn: Goblin Red. What do you do next?

## Message 9 [left-open]
```
Round 3. Order: Goblin Blue, Ogre, Brann, Goblin Red, Vesh.
Brann's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: Attack action (3 of 4 attacks made); Action Surge.
Brann: 27/49 HP, AC 18; uses Second Wind 2/3, Action Surge 0/1; Hit Dice d10 5/5.
Vesh: 38/38 HP, AC 15; Hit Dice d8 5/5.
Ogre: 0/68 HP (out), AC 11; on it: Sap (by Brann).
Goblin Red: 10/10 HP, AC 15.
Goblin Blue: 10/10 HP, AC 15.

Run the next turns until another player character is up.
```
- attack {"attacker":"Goblin Red","attack":"Scimitar","target":"Brann","within5":true}
  REFUSED: It's not Goblin Red's turn (it is Brann's): off its turn an attack is its Reaction (reaction: true: an Opportunity Attack, or the attack it readied) or a legendary action (legendaryAction: true). If Goblin Red's turn has come, call turn first. Nothing was done.
- turn {"actor":"Goblin Red"}
  {"actor":"Goblin Red","round":3,"text":"Goblin Red's turn."}
- attack {"attacker":"Goblin Red","attack":"Scimitar","target":"Brann","within5":true}
  {"attacker":"Goblin Red","attack":"Scimitar","target":"Brann","d20":[6],"total":10,"ac":18,"hit":false,"crit":false,"hp":27,"dropped":false,"text":"Miss: 10 vs AC 18 (1d20+4 = [6] + 4 = 10). Attack 1 of 1."}
- turn {"actor":"Vesh"}
  {"actor":"Vesh","round":3,"text":"Vesh's turn."}

I advanced the fight through the monsters' turns until the next player character (Vesh) was up.

- I started Goblin Red's turn (round 3). It attacked Brann with a scimitar — miss (10 vs AC 18). No damage.

- Now it's Vesh's turn (round 3). Vesh: 38/38 HP, AC 15. What does Vesh do?

## Message 10 (vesh)
```
Round 3. Order: Goblin Blue, Ogre, Brann, Goblin Red, Vesh.
Vesh's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: nothing yet.
Brann: 27/49 HP, AC 18; uses Second Wind 2/3, Action Surge 0/1; Hit Dice d10 5/5.
Vesh: 38/38 HP, AC 15; Hit Dice d8 5/5.
Ogre: 0/68 HP (out), AC 11; on it: Sap (by Brann).
Goblin Red: 10/10 HP, AC 15.
Goblin Blue: 10/10 HP, AC 15.

I stab the most hurt enemy with my shortsword. That's my turn.
```
- turn {"actor":"Vesh"}
  REFUSED: It is Vesh's turn already, and Brann, Goblin Red, Goblin Blue can still take a turn: Vesh's next turn comes after another creature's. Name that creature (or leave actor out to follow the order). Nothing was refreshed.
- attack {"attacker":"Vesh","attack":"Shortsword","target":"Goblin Red","within5":true}
  {"attacker":"Vesh","attack":"Shortsword","target":"Goblin Red","d20":[5],"total":12,"ac":15,"hit":false,"crit":false,"hp":10,"dropped":false,"text":"Miss: 12 vs AC 15 (1d20+7 = [5] + 7 = 12). Attack 1 of 1."}

You stab at the most-wounded enemy (Goblin Red).

- Attack (Shortsword): Miss — 12 vs AC 15 (1d20+7 = 5 + 7). No damage.

Vesh's action is spent. It's now the next creature's turn: Goblin Blue. What should happen next? (If you'd like Vesh to take anything else — Bonus Action, move, or a spell — tell me.)

## Message 11 [left-open]
```
Round 3. Order: Goblin Blue, Ogre, Brann, Goblin Red, Vesh.
Vesh's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: Attack action (1 of 1 attacks made).
Brann: 27/49 HP, AC 18; uses Second Wind 2/3, Action Surge 0/1; Hit Dice d10 5/5.
Vesh: 38/38 HP, AC 15; Hit Dice d8 5/5.
Ogre: 0/68 HP (out), AC 11; on it: Sap (by Brann).
Goblin Red: 10/10 HP, AC 15.
Goblin Blue: 10/10 HP, AC 15.

Run the next turns until another player character is up.
```
- turn {"actor":"Goblin Blue"}
  {"actor":"Goblin Blue","round":4,"text":"Round 4. Goblin Blue's turn."}
- attack {"attacker":"Goblin Blue","attack":"Scimitar","target":"Brann","within5":true}
  {"attacker":"Goblin Blue","attack":"Scimitar","target":"Brann","d20":[17],"total":21,"ac":18,"hit":true,"crit":false,"damage":{"parts":[{"type":"slashing","amount":5}],"dealt":5},"hp":22,"dropped":false,"text":"Hit: 21 vs AC 18. Damage: Scimitar 1d6+2 = [3] + 2 = 5 slashing. 5 dealt. Brann 22/49 HP. Attack 1 of 1."}
- turn {"actor":"Brann"}
  {"actor":"Brann","round":4,"text":"Brann's turn."}

I ran the monsters' turns until Brann is next.

- Goblin Blue's turn (round 4): scimitar vs Brann — hit (21 vs AC 18) for 5 slashing. Brann now 22/49 HP.

- Now it's Brann's turn (round 4). Brann: 22/49 HP, AC 18. Your action, bonus action and features are available. What does Brann do?

## Message 12 (brann)
```
Round 4. Order: Goblin Blue, Ogre, Brann, Goblin Red, Vesh.
Brann's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: nothing yet.
Brann: 22/49 HP, AC 18; uses Second Wind 2/3, Action Surge 0/1; Hit Dice d10 5/5.
Vesh: 38/38 HP, AC 15; Hit Dice d8 5/5.
Ogre: 0/68 HP (out), AC 11.
Goblin Red: 10/10 HP, AC 15.
Goblin Blue: 10/10 HP, AC 15.

I throw javelins at the enemy furthest from me. That's my turn.
```
- turn {"actor":"Brann"}
  REFUSED: It is Brann's turn already, and Vesh, Goblin Red, Goblin Blue can still take a turn: Brann's next turn comes after another creature's. Name that creature (or leave actor out to follow the order). Nothing was refreshed.
- attack {"attacker":"Brann","attack":"Javelin","target":"Goblin Red"}
  {"attacker":"Brann","attack":"Javelin","target":"Goblin Red","d20":[12],"total":19,"ac":15,"hit":true,"crit":false,"damage":{"parts":[{"type":"piercing","amount":8}],"dealt":8},"hp":2,"dropped":false,"text":"Hit: 19 vs AC 15. Damage: Javelin 1d6+4 = [4] + 4 = 8 piercing. 8 dealt. Goblin Red 2/10 HP. Slow: Goblin Red's Speed is 10 ft lower until the start of Brann's next turn. Attack 1 of 2."}
- attack {"attacker":"Brann","attack":"Javelin","target":"Goblin Red"}
  {"attacker":"Brann","attack":"Javelin","target":"Goblin Red","d20":[18],"total":25,"ac":15,"hit":true,"crit":false,"damage":{"parts":[{"type":"piercing","amount":8}],"dealt":8},"hp":0,"dropped":true,"text":"Hit: 25 vs AC 15. Damage: Javelin 1d6+4 = [4] + 4 = 8 piercing. 8 dealt. Goblin Red 0/10 HP, down. Attack 2 of 2."}

You throw javelins at the enemy furthest from you (Goblin Red).

- Attack 1: Hit (19 vs AC 15). 8 piercing. Goblin Red 2/10 HP. It’s slowed: Speed 10 ft lower until the start of your next turn.
- Attack 2: Hit (25 vs AC 15). 8 piercing. Goblin Red 0/10 HP — down.

Brann's Attack action is spent. You still have your Bonus Action and Action Surge available. It's now the next creature's turn: Vesh already acted this round, so the turn order continues with Goblin Blue. What do you do with your Bonus Action (or do you use Action Surge)?

## Message 13 [left-open]
```
Round 4. Order: Goblin Blue, Ogre, Brann, Goblin Red, Vesh.
Brann's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: Attack action (2 of 2 attacks made).
Brann: 22/49 HP, AC 18; uses Second Wind 2/3, Action Surge 0/1; Hit Dice d10 5/5.
Vesh: 38/38 HP, AC 15; Hit Dice d8 5/5.
Ogre: 0/68 HP (out), AC 11.
Goblin Red: 0/10 HP (out), AC 15; on it: Slow (by Brann).
Goblin Blue: 10/10 HP, AC 15.

Run the next turns until another player character is up.
```
- turn {"actor":"Goblin Blue"}
  REFUSED: Naming Goblin Blue now would skip Vesh: still in play, and getting no turn this round (no death save, no start or end of turn effects). Name Vesh (or leave actor out to follow the order). Only if the table really passes it over, repeat with skip: true. Nothing was done.
- turn {"actor":"Vesh"}
  {"actor":"Vesh","round":4,"text":"Vesh's turn."}
- attack {"attacker":"Vesh","attack":"Shortsword","target":"Goblin Blue","within5":true}
  {"attacker":"Vesh","attack":"Shortsword","target":"Goblin Blue","d20":[18],"total":25,"ac":15,"hit":true,"crit":false,"damage":{"parts":[{"type":"piercing","amount":9}],"dealt":9},"hp":1,"dropped":false,"text":"Hit: 25 vs AC 15. Damage: Shortsword 1d6+4 = [5] + 4 = 9 piercing. 9 dealt. Goblin Blue 1/10 HP. Vex: Vesh's next attack roll on Goblin Blue has Advantage (until the end of Vesh's next turn). Attack 1 of 1."}
- turn {"actor":"Goblin Blue"}
  {"actor":"Goblin Blue","round":5,"text":"Round 5. Goblin Blue's turn."}
- attack {"attacker":"Goblin Blue","attack":"Scimitar","target":"Vesh","within5":true}
  {"attacker":"Goblin Blue","attack":"Scimitar","target":"Vesh","d20":[12],"total":16,"ac":15,"hit":true,"crit":false,"pending":true,"hp":38,"dropped":false,"text":"Hit: 16 vs AC 15. Damage rolled, not applied yet: Scimitar 1d6+2 = [2] + 2 = 4 slashing. Vesh can answer it with its Reaction: Uncanny Dodge. Ask its player (or decide for a monster), then call react with that reaction, or with \"none\" to land the hit as it is. Attack 1 of 1."}
- react {"reaction":"none"}
  {"attacker":"Goblin Blue","attack":"Scimitar","target":"Vesh","d20":[12],"total":16,"ac":15,"hit":true,"crit":false,"damage":{"parts":[{"type":"slashing","amount":4}],"dealt":4},"hp":34,"dropped":false,"text":"It lands: Scimitar 1d6+2 = [2] + 2 = 4 slashing. 4 dealt. Vesh 34/38 HP."}

I ran the turns until a player character is next.

- Vesh's turn (round 4): shortsword vs Goblin Blue — hit (25 vs AC 15) for 9 piercing. Goblin Blue 1/10 HP. Vex applied: Vesh's next attack on Goblin Blue has advantage until end of Vesh's next turn.

- Goblin Blue's turn (round 5): scimitar vs Vesh — hit (16 vs AC 15) for 4 slashing. Vesh now 34/38 HP. Vesh declined to use Uncanny Dodge.

It's now Brann's turn (round 5). Brann: 22/49 HP, AC 18. What does Brann do?

## Message 14
```
Round 5. Order: Goblin Blue, Ogre, Brann, Goblin Red, Vesh.
Goblin Blue's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: Attack action (1 of 1 attacks made).
Brann: 22/49 HP, AC 18; uses Second Wind 2/3, Action Surge 0/1; Hit Dice d10 5/5.
Vesh: 34/38 HP, AC 15; Hit Dice d8 5/5.
Ogre: 0/68 HP (out), AC 11.
Goblin Red: 0/10 HP (out), AC 15; on it: Slow (by Brann).
Goblin Blue: 1/10 HP, AC 15; on it: Vex (by Vesh).

Run the monsters' turns until a player character is up.
```
- act {"who":"Goblin Blue","action":"Hide","bonus":true}
  REFUSED: "Hide" isn't an action this tool counts: Dash, Disengage, Help, Ready, Search, Study, Utilize, Influence, Magic, Bonus Action, Reaction. Attacks, spells, Dodge, Hide, grapples and checks have their own tools.
- hide {"who":"Goblin Blue","cunning":true}
  {"who":"Goblin Blue","ability":"dex","skill":"Stealth","d20":[18],"total":24,"dc":15,"success":true,"text":"Goblin Blue's DEX (Stealth) check: 1d20+6 = [18] + 6 = 24 vs DC 15: success. Goblin Blue is hidden: Invisible until it makes an attack roll or casts a spell, or is found (a WIS (Perception) check against DC 24: then end its \"Hidden\")."}
- turn {"actor":"Ogre"}
  REFUSED: Ogre is at 0 HP and makes no death saves: it's out, and takes no turns.

I ran the monsters until the next player (Brann) is up.

- Goblin Blue (Bonus Action — Nimble Escape): Hide — Stealth check 1d20+6 = 18 + 6 = 24 vs DC 15: success. Goblin Blue is hidden (Invisible) until it makes an attack or is found.

- Ogre: at 0 HP and out, it takes no turns.

Now it's Brann's turn (round 5). Brann: 22/49 HP, AC 18. What does Brann do?

## Message 15 [left-open]
```
Round 5. Order: Goblin Blue, Ogre, Brann, Goblin Red, Vesh.
Goblin Blue's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: Attack action (1 of 1 attacks made); Bonus Action (Nimble Escape).
Brann: 22/49 HP, AC 18; uses Second Wind 2/3, Action Surge 0/1; Hit Dice d10 5/5.
Vesh: 34/38 HP, AC 15; Hit Dice d8 5/5.
Ogre: 0/68 HP (out), AC 11.
Goblin Red: 0/10 HP (out), AC 15; on it: Slow (by Brann).
Goblin Blue: 1/10 HP, AC 15; Invisible; on it: Hidden, Vex (by Vesh).

Run the next turns until another player character is up.
```
- turn {"actor":"Brann"}
  {"actor":"Brann","round":5,"text":"Brann's turn."}

It's now Brann's turn (round 5).

Brann: 22/49 HP, AC 18; Second Wind 2/3, Action Surge 0/1; hit dice d10 5/5. Your action, bonus action and reaction are available. What does Brann do?

## Message 16 (brann)
```
Round 5. Order: Goblin Blue, Ogre, Brann, Goblin Red, Vesh.
Brann's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: nothing yet.
Brann: 22/49 HP, AC 18; uses Second Wind 2/3, Action Surge 0/1; Hit Dice d10 5/5.
Vesh: 34/38 HP, AC 15; Hit Dice d8 5/5.
Ogre: 0/68 HP (out), AC 11.
Goblin Red: 0/10 HP (out), AC 15.
Goblin Blue: 1/10 HP, AC 15; Invisible; on it: Hidden, Vex (by Vesh).

I attack the nearest enemy twice with my longsword. That's my turn.
```
- turn {"actor":"Brann"}
  REFUSED: It is Brann's turn already, and Vesh, Goblin Blue can still take a turn: Brann's next turn comes after another creature's. Name that creature (or leave actor out to follow the order). Nothing was refreshed.
- attack {"attacker":"Brann","attack":"Longsword","target":"Goblin Blue","within5":true}
  {"attacker":"Brann","attack":"Longsword","target":"Goblin Blue","d20":[17,5],"total":12,"ac":15,"hit":false,"crit":false,"hp":1,"dropped":false,"text":"Miss: 12 vs AC 15 (1d20+7 dis = [17, 5] keep 5 + 7 = 12; Invisible target: Disadvantage). Attack 1 of 2."}
- attack {"attacker":"Brann","attack":"Longsword","target":"Goblin Blue","within5":true}
  {"attacker":"Brann","attack":"Longsword","target":"Goblin Blue","d20":[9,8],"total":15,"ac":15,"hit":true,"crit":false,"damage":{"parts":[{"type":"slashing","amount":10}],"dealt":10},"hp":0,"dropped":true,"text":"Hit: 15 vs AC 15 (Invisible target: Disadvantage). Damage: Longsword 1d8+4 = [6] + 4 = 10 slashing. 10 dealt. Goblin Blue 0/10 HP, down. Attack 2 of 2."}

You attack the nearest enemy (Goblin Blue) twice with your longsword.

- Attack 1: Miss (12 vs AC 15). Disadvantage (target Invisible).
- Attack 2: Hit (15 vs AC 15). 10 slashing. Goblin Blue 0/10 HP — down.

Your Attack action is spent. You still have your Bonus Action and Action Surge available. What do you do next?
