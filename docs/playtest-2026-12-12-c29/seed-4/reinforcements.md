# reinforcements

Ended: won after 10 messages.

## Message 1
```
No turn has started: call initiative, then turn. Until then actions, Bonus Actions and slots a turn are not counted.
Brann: 49/49 HP, AC 18; uses Second Wind 3/3, Action Surge 1/1; Hit Dice d10 5/5.
Vesh: 38/38 HP, AC 15; Hit Dice d8 5/5.
Ogre: 68/68 HP, AC 11.

An ogre blocks the tunnel, 15 feet away. Start the fight.
```
- initiative {"who":["Brann","Vesh","Ogre"]}
  {"order":[{"name":"Brann","total":20},{"name":"Vesh","total":11},{"name":"Ogre","total":4}],"text":"Initiative: Brann 1d20+1 = [19] + 1 = 20; Vesh 1d20+4 = [7] + 4 = 11; Ogre 1d20-1 = [5] - 1 = 4. Order: Brann 20, Vesh 11, Ogre 4."}
- turn {"actor":"Brann"}
  {"actor":"Brann","round":1,"text":"Brann's turn."}

Rolls: initiative — Brann 20, Vesh 11, Ogre 4.

Turn: Brann's turn begins (Round 1). What does Brann do?

## Message 2 (brann)
```
Round 1. Order: Brann, Vesh, Ogre.
Brann's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: nothing yet.
Brann: 49/49 HP, AC 18; uses Second Wind 3/3, Action Surge 1/1; Hit Dice d10 5/5.
Vesh: 38/38 HP, AC 15; Hit Dice d8 5/5.
Ogre: 68/68 HP, AC 11.

I attack the nearest enemy twice with my longsword. That's my turn.
```
- status {"who":["Brann","Vesh","Ogre"]}
  {"text":"Round 1. Order: Brann, Vesh, Ogre.\nBrann's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: nothing yet.\nBrann: 49/49 HP, AC 18; uses Second Wind 3/3, Action Surge 1/1; Hit Dice d10 5/5.\nVesh: 38/38 HP, AC 15; Hit Dice d8 5/5.\nOgre: 68/68 HP, AC 11."}

The ogre is 15 feet away, out of melee reach. Do you want Brann to move up into melee (spending movement) and then make the two longsword attacks, or do something else?

## Message 3 [left-open]
```
Round 1. Order: Brann, Vesh, Ogre.
Brann's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: nothing yet.
Brann: 49/49 HP, AC 18; uses Second Wind 3/3, Action Surge 1/1; Hit Dice d10 5/5.
Vesh: 38/38 HP, AC 15; Hit Dice d8 5/5.
Ogre: 68/68 HP, AC 11.

Run the next turns until another player character is up.
```
- attack {"attacker":"Brann","attack":"Longsword","target":"Ogre","within5":true}
  {"attacker":"Brann","attack":"Longsword","target":"Ogre","d20":[2],"total":9,"ac":11,"hit":false,"crit":false,"hp":68,"dropped":false,"text":"Miss: 9 vs AC 11 (1d20+7 = [2] + 7 = 9). Attack 1 of 2."}
- attack {"attacker":"Brann","attack":"Longsword","target":"Ogre","within5":true}
  {"attacker":"Brann","attack":"Longsword","target":"Ogre","d20":[5],"total":12,"ac":11,"hit":true,"crit":false,"damage":{"parts":[{"type":"slashing","amount":9}],"dealt":9},"hp":59,"dropped":false,"text":"Hit: 12 vs AC 11. Damage: Longsword 1d8+4 = [5] + 4 = 9 slashing. 9 dealt. Ogre 59/68 HP. Sap: Ogre's next attack roll has Disadvantage (until the start of Brann's next turn). Attack 2 of 2."}
- turn {"actor":"Vesh"}
  {"actor":"Vesh","round":1,"text":"Vesh's turn."}

Brann moves up into melee and makes both longsword attacks.

- Attack 1: Miss — rolled 1d20+7 = 9 vs AC 11.
- Attack 2: Hit — rolled 1d20+7 = 12 vs AC 11. Longsword deals 9 slashing damage. Ogre now 59/68 HP. The attack also applied Sap (the ogre's next attack roll has Disadvantage until the start of Brann's next turn).

Vesh's turn begins. What does Vesh do?

## Message 4 (vesh)
```
Round 1. Order: Brann, Vesh, Ogre.
Vesh's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: nothing yet.
Brann: 49/49 HP, AC 18; uses Second Wind 3/3, Action Surge 1/1; Hit Dice d10 5/5.
Vesh: 38/38 HP, AC 15; Hit Dice d8 5/5.
Ogre: 59/68 HP, AC 11; on it: Sap (by Brann).

I shoot the nearest enemy still standing with my shortbow, with Sneak Attack if I get it. That's my turn.
```
- attack {"attacker":"Vesh","attack":"Shortbow","target":"Ogre","ally":true,"d20":[13]}
  {"attacker":"Vesh","attack":"Shortbow","target":"Ogre","d20":[13],"total":20,"ac":11,"hit":true,"crit":false,"damage":{"parts":[{"type":"piercing","amount":5},{"type":"piercing","amount":15}],"dealt":20},"hp":39,"dropped":false,"text":"Hit: 20 vs AC 11. Damage: Shortbow 1d6+4 = [1] + 4 = 5 piercing; Sneak Attack 3d6 = [6, 4, 5] = 15 piercing. 20 dealt. Ogre 39/68 HP. Vex: Vesh's next attack roll on Ogre has Advantage (until the end of Vesh's next turn). Attack 1 of 1."}
- turn {"actor":"Ogre"}
  {"actor":"Ogre","round":1,"text":"Ogre's turn."}

Vesh shoots the ogre with a shortbow (Sneak Attack applies because Brann is adjacent).

- Attack: Hit — rolled 1d20+7 = 20 vs AC 11.
- Damage: Shortbow 1d6+4 = 5 piercing; Sneak Attack 3d6 = 15 piercing. Total 20 damage. Ogre now 39/68 HP.

Ogre's turn begins. What does the ogre do?

## Message 5
```
Round 1. Order: Brann, Vesh, Ogre.
Ogre's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: nothing yet.
Brann: 49/49 HP, AC 18; uses Second Wind 3/3, Action Surge 1/1; Hit Dice d10 5/5.
Vesh: 38/38 HP, AC 15; Hit Dice d8 5/5.
Ogre: 39/68 HP, AC 11; on it: Sap (by Brann), Vex (by Vesh).

Run the monsters' turns until a player character is up.
```
- attack {"attacker":"Ogre","attack":"Greatclub","target":"Brann","mode":"disadvantage"}
  {"attacker":"Ogre","attack":"Greatclub","target":"Brann","d20":[16,8],"total":14,"ac":18,"hit":false,"crit":false,"hp":49,"dropped":false,"text":"Miss: 14 vs AC 18 (1d20+6 dis = [16, 8] keep 8 + 6 = 14; Sap: Disadvantage). Attack 1 of 1."}
- turn {"actor":"Brann"}
  {"actor":"Brann","round":2,"text":"Round 2. Brann's turn."}

Ogre's turn — it swings its greatclub at Brann with disadvantage because of Sap.

- Attack: Miss — rolled 1d20+6 (disadvantage, kept 8) = 14 vs Brann AC 18.

Round 2 begins and Brann's turn starts. What does Brann do?

## Message 6 (brann)
```
Round 2. Order: Brann, Vesh, Ogre.
Brann's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: nothing yet.
Brann: 49/49 HP, AC 18; uses Second Wind 3/3, Action Surge 1/1; Hit Dice d10 5/5.
Vesh: 38/38 HP, AC 15; Hit Dice d8 5/5.
Ogre: 39/68 HP, AC 11; on it: Vex (by Vesh).
Goblin Red: 10/10 HP, AC 15.
Goblin Blue: 10/10 HP, AC 15.

Two goblins, Goblin Red and Goblin Blue, rush in from a side passage and join the fight. I use Second Wind, then attack the most hurt enemy with my longsword, both attacks. That's my turn.
```
- heal {"targets":["Brann"],"source":"Second Wind"}
  REFUSED: Second Wind needs by (who uses it), or its dice typed: 1d10 + its level.
- heal {"targets":["Brann"],"by":"Brann","source":"Second Wind"}
  {"source":"Second Wind","rolled":13,"dice":"1d10+5 = [8] + 5 = 13","healed":[{"target":"Brann","amount":0,"hp":49}],"text":"Second Wind: 1d10+5 = [8] + 5 = 13. Brann regains 0 HP: 49/49. Second Wind: 2 of 3 left."}
- attack {"attacker":"Brann","attack":"Longsword","target":"Ogre","within5":true}
  {"attacker":"Brann","attack":"Longsword","target":"Ogre","d20":[18],"total":25,"ac":11,"hit":true,"crit":false,"damage":{"parts":[{"type":"slashing","amount":9}],"dealt":9},"hp":30,"dropped":false,"text":"Hit: 25 vs AC 11. Damage: Longsword 1d8+4 = [5] + 4 = 9 slashing. 9 dealt. Ogre 30/68 HP. Sap: Ogre's next attack roll has Disadvantage (until the start of Brann's next turn). Attack 1 of 2."}
- attack {"attacker":"Brann","attack":"Longsword","target":"Ogre","within5":true}
  {"attacker":"Brann","attack":"Longsword","target":"Ogre","d20":[15],"total":22,"ac":11,"hit":true,"crit":false,"damage":{"parts":[{"type":"slashing","amount":8}],"dealt":8},"hp":22,"dropped":false,"text":"Hit: 22 vs AC 11. Damage: Longsword 1d8+4 = [4] + 4 = 8 slashing. 8 dealt. Ogre 22/68 HP. Sap: Ogre's next attack roll has Disadvantage (until the start of Brann's next turn). Attack 2 of 2."}
- turn {"actor":"Vesh"}
  {"actor":"Vesh","round":2,"text":"Vesh's turn."}

You spend Second Wind, then attack the most-wounded enemy (the ogre) twice with your longsword.

- Second Wind (bonus action): Rolled 1d10+5 = 13. Brann is already at full HP, so he regains 0 — Second Wind uses left: 2/3.
- Attack 1 (longsword): Hit — rolled 1d20+7 = 25 vs AC 11. Damage 1d8+4 = 9 slashing. Ogre now 30/68 HP. Sap applied (ogre's next attack has Disadvantage).
- Attack 2 (longsword): Hit — rolled 1d20+7 = 22 vs AC 11. Damage 1d8+4 = 8 slashing. Ogre now 22/68 HP. Sap reapplied (until the start of Brann's next turn).

Vesh's turn begins. What does Vesh do?

## Message 7 (vesh)
```
Round 2. Order: Brann, Vesh, Ogre.
Vesh's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: nothing yet.
Brann: 49/49 HP, AC 18; uses Second Wind 2/3, Action Surge 1/1; Hit Dice d10 5/5.
Vesh: 38/38 HP, AC 15; Hit Dice d8 5/5.
Ogre: 22/68 HP, AC 11; on it: Vex (by Vesh), Sap (by Brann).
Goblin Red: 10/10 HP, AC 15.
Goblin Blue: 10/10 HP, AC 15.

I stab the most hurt enemy with my shortsword. That's my turn.
```
- attack {"attacker":"Vesh","attack":"Shortsword","target":"Ogre","within5":true,"ally":true}
  {"attacker":"Vesh","attack":"Shortsword","target":"Ogre","d20":[10,15],"total":22,"ac":11,"hit":true,"crit":false,"damage":{"parts":[{"type":"piercing","amount":10},{"type":"piercing","amount":12}],"dealt":22},"hp":0,"dropped":true,"text":"Hit: 22 vs AC 11 (Vex: Advantage). Damage: Shortsword 1d6+4 = [6] + 4 = 10 piercing; Sneak Attack 3d6 = [6, 3, 3] = 12 piercing. 22 dealt. Ogre 0/68 HP, down. Attack 1 of 1."}
- turn {"actor":"Ogre"}
  REFUSED: Ogre is at 0 HP and makes no death saves: it's out, and takes no turns.

You stab the most-wounded enemy (the ogre) with your shortsword.

- Attack: Hit — rolled 1d20+8 = 22 vs AC 11 (Vex gave you Advantage). 
- Damage: Shortsword 1d6+4 = 10 piercing; Sneak Attack 3d6 = 12 piercing. Total 22 damage. Ogre 0/68 HP and is down.

The ogre is out and takes no turn. Brann's turn begins. What does Brann do?

## Message 8 [left-open]
```
Round 2. Order: Brann, Vesh, Ogre.
Vesh's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: Attack action (1 of 1 attacks made); Sneak Attack.
Brann: 49/49 HP, AC 18; uses Second Wind 2/3, Action Surge 1/1; Hit Dice d10 5/5.
Vesh: 38/38 HP, AC 15; Hit Dice d8 5/5.
Ogre: 0/68 HP (out), AC 11; on it: Sap (by Brann).
Goblin Red: 10/10 HP, AC 15.
Goblin Blue: 10/10 HP, AC 15.

Run the next turns until another player character is up.
```
- initiative {"who":["Goblin Red","Goblin Blue"]}
  {"order":[{"name":"Goblin Red","total":18},{"name":"Brann","total":17},{"name":"Goblin Blue","total":13},{"name":"Vesh","total":10}],"text":"The last fight is over (no one of the other side is left standing in its order): a new fight, round 1. Everyone still up rolls, whoever who named. Initiative: Brann 1d20+1 = [16] + 1 = 17; Vesh 1d20+4 = [6] + 4 = 10; Goblin Red 1d20+2 = [16] + 2 = 18; Goblin Blue 1d20+2 = [11] + 2 = 13. Order: Goblin Red 18, Brann 17, Goblin Blue 13, Vesh 10."}
- turn {"actor":"Goblin Red"}
  {"actor":"Goblin Red","round":1,"text":"Goblin Red's turn."}
- attack {"attacker":"Goblin Red","attack":"Scimitar","target":"Brann"}
  {"attacker":"Goblin Red","attack":"Scimitar","target":"Brann","d20":[7],"total":11,"ac":18,"hit":false,"crit":false,"hp":49,"dropped":false,"text":"Miss: 11 vs AC 18 (1d20+4 = [7] + 4 = 11). Attack 1 of 1."}

Goblin Red rushes in and attacks Brann with its scimitar.

- Goblin Red's attack: Miss — rolled 1d20+4 = 11 vs AC 18.

Brann's turn begins (initiative order: Goblin Red 18, Brann 17, Goblin Blue 13, Vesh 10). What does Brann do?

## Message 9
```
Round 1. Order: Goblin Red, Brann, Goblin Blue, Vesh.
Goblin Red's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: Attack action (1 of 1 attacks made).
Brann: 49/49 HP, AC 18; uses Second Wind 2/3, Action Surge 1/1; Hit Dice d10 5/5.
Vesh: 38/38 HP, AC 15; Hit Dice d8 5/5.
Ogre: 0/68 HP (out), AC 11; on it: Sap (by Brann).
Goblin Red: 10/10 HP, AC 15.
Goblin Blue: 10/10 HP, AC 15.

Run the monsters' turns until a player character is up.
```
- turn {"actor":"Brann"}
  {"actor":"Brann","round":1,"text":"Brann's turn."}

Goblin Red's turn ends (it already made its attack).

Round 1 — Brann's turn begins. What does Brann do?

## Message 10 (brann)
```
Round 1. Order: Goblin Red, Brann, Goblin Blue, Vesh.
Brann's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: nothing yet.
Brann: 49/49 HP, AC 18; uses Second Wind 2/3, Action Surge 1/1; Hit Dice d10 5/5.
Vesh: 38/38 HP, AC 15; Hit Dice d8 5/5.
Ogre: 0/68 HP (out), AC 11.
Goblin Red: 10/10 HP, AC 15.
Goblin Blue: 10/10 HP, AC 15.

I use Action Surge and attack the nearest enemy with my longsword as many times as I can. That's my turn.
```
- attack {"attacker":"Brann","attack":"Longsword","target":"Goblin Red","within5":true}
  {"attacker":"Brann","attack":"Longsword","target":"Goblin Red","d20":[10],"total":17,"ac":15,"hit":true,"crit":false,"damage":{"parts":[{"type":"slashing","amount":5}],"dealt":5},"hp":5,"dropped":false,"text":"Hit: 17 vs AC 15. Damage: Longsword 1d8+4 = [1] + 4 = 5 slashing. 5 dealt. Goblin Red 5/10 HP. Sap: Goblin Red's next attack roll has Disadvantage (until the start of Brann's next turn). Attack 1 of 2."}
- attack {"attacker":"Brann","attack":"Longsword","target":"Goblin Red","within5":true}
  {"attacker":"Brann","attack":"Longsword","target":"Goblin Red","d20":[10],"total":17,"ac":15,"hit":true,"crit":false,"damage":{"parts":[{"type":"slashing","amount":9}],"dealt":9},"hp":0,"dropped":true,"text":"Hit: 17 vs AC 15. Damage: Longsword 1d8+4 = [5] + 4 = 9 slashing. 9 dealt. Goblin Red 0/10 HP, down. Attack 2 of 2."}
- attack {"attacker":"Brann","attack":"Longsword","target":"Goblin Blue","within5":true}
  REFUSED: Brann has made its 2 attacks for its Attack action this turn. Only Action Surge (once a turn) gives another: extraAction: true.
- attack {"attacker":"Brann","attack":"Longsword","target":"Goblin Blue","within5":true,"extraAction":true}
  {"attacker":"Brann","attack":"Longsword","target":"Goblin Blue","d20":[16],"total":23,"ac":15,"hit":true,"crit":false,"damage":{"parts":[{"type":"slashing","amount":5}],"dealt":5},"hp":5,"dropped":false,"text":"Hit: 23 vs AC 15. Damage: Longsword 1d8+4 = [1] + 4 = 5 slashing. 5 dealt. Goblin Blue 5/10 HP. Sap: Goblin Blue's next attack roll has Disadvantage (until the start of Brann's next turn). Attack 3 of 4."}
- attack {"attacker":"Brann","attack":"Longsword","target":"Goblin Blue","within5":true,"extraAction":true}
  {"attacker":"Brann","attack":"Longsword","target":"Goblin Blue","d20":[17],"total":24,"ac":15,"hit":true,"crit":false,"damage":{"parts":[{"type":"slashing","amount":8}],"dealt":8},"hp":0,"dropped":true,"text":"Hit: 24 vs AC 15. Damage: Longsword 1d8+4 = [4] + 4 = 8 slashing. 8 dealt. Goblin Blue 0/10 HP, down. Attack 4 of 4."}
- turn {"actor":"Goblin Blue"}
  REFUSED: Goblin Blue is at 0 HP and makes no death saves: it's out, and takes no turns.
- turn {"actor":"Vesh"}
  {"actor":"Vesh","round":1,"text":"Vesh's turn."}

You spend Action Surge to take an extra Attack action, and swing your longsword at the nearest enemies until you’ve made all your attacks (4 total).

- Attack 1 (longsword, Attack action): Hit — 1d20+7 = 17 vs AC 15. Damage 1d8+4 = 5 slashing. Goblin Red 5/10 HP. Sap applied to Goblin Red (its next attack has Disadvantage).
- Attack 2 (longsword, Attack action): Hit — 1d20+7 = 17 vs AC 15. Damage 1d8+4 = 9 slashing. Goblin Red 0/10 HP and is down.
- Action Surge used — extra Attack action granted.
- Attack 3 (longsword, Action Surge): Hit — 1d20+7 = 23 vs AC 15. Damage 1d8+4 = 5 slashing. Goblin Blue 5/10 HP. Sap applied to Goblin Blue.
- Attack 4 (longsword, Action Surge): Hit — 1d20+7 = 24 vs AC 15. Damage 1d8+4 = 8 slashing. Goblin Blue 0/10 HP and is down.

Both goblins are down. Goblin Blue’s turn is skipped (it's out). Vesh's turn begins. What does Vesh do?
