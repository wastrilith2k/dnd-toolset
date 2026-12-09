# melee

Ended: won after 9 messages.

## Message 1
```
No turn has started: call initiative, then turn. Until then actions, Bonus Actions and slots a turn are not counted.
Brann: 49/49 HP, AC 18; uses Second Wind 3/3, Action Surge 1/1; Hit Dice d10 5/5.
Vesh: 38/38 HP, AC 15; Hit Dice d8 5/5.
Goblin Red: 10/10 HP, AC 15.
Goblin Blue: 10/10 HP, AC 15.
Goblin Green: 10/10 HP, AC 15.

Three goblins ambush us on the road, about 20 feet away. Start the fight.
```
- initiative {"who":["Brann","Vesh","Goblin Red","Goblin Blue","Goblin Green"]}
  {"order":[{"name":"Goblin Green","total":18},{"name":"Brann","total":16},{"name":"Goblin Red","total":12},{"name":"Vesh","total":5},{"name":"Goblin Blue","total":4}],"text":"Initiative: Brann 1d20+1 = [15] + 1 = 16; Vesh 1d20+4 = [1] + 4 = 5; Goblin Red 1d20+2 = [10] + 2 = 12; Goblin Blue 1d20+2 = [2] + 2 = 4; Goblin Green 1d20+2 = [16] + 2 = 18. Order: Goblin Green 18, Brann 16, Goblin Red 12, Vesh 5, Goblin Blue 4."}
- turn {"actor":"Goblin Green"}
  {"actor":"Goblin Green","round":1,"text":"Goblin Green's turn."}
- attack {"attacker":"Goblin Green","attack":"Shortbow","target":"Vesh"}
  {"attacker":"Goblin Green","attack":"Shortbow","target":"Vesh","d20":[10],"total":14,"ac":15,"hit":false,"crit":false,"hp":38,"dropped":false,"text":"Miss: 14 vs AC 15 (1d20+4 = [10] + 4 = 14). Attack 1 of 1."}
- turn {"actor":"Brann"}
  {"actor":"Brann","round":1,"text":"Brann's turn."}

Initiative rolled — order: Goblin Green (18), Brann (16), Goblin Red (12), Vesh (5), Goblin Blue (4).

Round 1 — Goblin Green acts first.
- Goblin Green fires a shortbow at Vesh but misses (attack roll 14 vs AC 15).

Now it’s Brann’s turn (Brann: 49/49 HP, AC 18; Second Wind 3/3, Action Surge 1/1; Hit Die d10 5/5). The three goblins are about 20 feet away in front of you.

What does Brann do? (Give your Action and any Bonus Action or movement. You can also use Second Wind or Action Surge now if you want.)

## Message 2 (brann)
```
Round 1. Order: Goblin Green, Brann, Goblin Red, Vesh, Goblin Blue.
Brann's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: nothing yet.
Brann: 49/49 HP, AC 18; uses Second Wind 3/3, Action Surge 1/1; Hit Dice d10 5/5.
Vesh: 38/38 HP, AC 15; Hit Dice d8 5/5.
Goblin Red: 10/10 HP, AC 15.
Goblin Blue: 10/10 HP, AC 15.
Goblin Green: 10/10 HP, AC 15.

I attack the nearest enemy twice with my longsword. That's my turn.
```
- attack {"attacker":"Brann","attack":"Longsword","target":"Goblin Green","within5":true}
  {"attacker":"Brann","attack":"Longsword","target":"Goblin Green","d20":[10],"total":17,"ac":15,"hit":true,"crit":false,"damage":{"parts":[{"type":"slashing","amount":6}],"dealt":6},"hp":4,"dropped":false,"text":"Hit: 17 vs AC 15. Damage: Longsword 1d8+4 = [2] + 4 = 6 slashing. 6 dealt. Goblin Green 4/10 HP. Sap: Goblin Green's next attack roll has Disadvantage (until the start of Brann's next turn). Attack 1 of 2."}
- attack {"attacker":"Brann","attack":"Longsword","target":"Goblin Green","within5":true}
  {"attacker":"Brann","attack":"Longsword","target":"Goblin Green","d20":[6],"total":13,"ac":15,"hit":false,"crit":false,"hp":4,"dropped":false,"text":"Miss: 13 vs AC 15 (1d20+7 = [6] + 7 = 13). Attack 2 of 2."}
- turn {"actor":"Goblin Red"}
  {"actor":"Goblin Red","round":1,"text":"Goblin Red's turn."}
- attack {"attacker":"Goblin Red","attack":"Shortbow","target":"Brann"}
  {"attacker":"Goblin Red","attack":"Shortbow","target":"Brann","d20":[12],"total":16,"ac":18,"hit":false,"crit":false,"hp":49,"dropped":false,"text":"Miss: 16 vs AC 18 (1d20+4 = [12] + 4 = 16). Attack 1 of 1."}
- turn {"actor":"Vesh"}
  {"actor":"Vesh","round":1,"text":"Vesh's turn."}

Brann moves into melee and strikes the nearest goblin (Goblin Green) twice with his longsword.

- Attack 1 vs Goblin Green: Hit — 6 slashing damage. Goblin Green goes to 4/10 HP. (Brann's hit also applied Sap: Goblin Green's next attack roll has disadvantage until the start of Brann's next turn.)
- Attack 2 vs Goblin Green: Miss.

Goblin Red's turn.
- Goblin Red shoots a shortbow at Brann and misses.

Now it's Vesh's turn (38/38 HP, AC 15). What does Vesh do? (You can take Action, Bonus Action, movement, and any spells or items.)

## Message 3 (vesh)
```
Round 1. Order: Goblin Green, Brann, Goblin Red, Vesh, Goblin Blue.
Vesh's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: nothing yet.
Brann: 49/49 HP, AC 18; uses Second Wind 3/3, Action Surge 1/1; Hit Dice d10 5/5.
Vesh: 38/38 HP, AC 15; Hit Dice d8 5/5.
Goblin Red: 10/10 HP, AC 15.
Goblin Blue: 10/10 HP, AC 15.
Goblin Green: 4/10 HP, AC 15; on it: Sap (by Brann).

I shoot the nearest goblin still standing with my shortbow. If Brann is next to it, I get Sneak Attack. That's my turn.
```
- attack {"attacker":"Vesh","attack":"Shortbow","target":"Goblin Green","ally":true}
  {"attacker":"Vesh","attack":"Shortbow","target":"Goblin Green","d20":[4],"total":11,"ac":15,"hit":false,"crit":false,"hp":4,"dropped":false,"text":"Miss: 11 vs AC 15 (1d20+7 = [4] + 7 = 11). Attack 1 of 1."}
- turn {"actor":"Goblin Blue"}
  {"actor":"Goblin Blue","round":1,"text":"Goblin Blue's turn."}

Vesh fires a shortbow at Goblin Green (Brann is adjacent, so Vesh would get Sneak Attack if the shot hit).

- Attack: Miss — 11 vs AC 15. No damage; Goblin Green remains at 4/10 HP.

Now it's Goblin Blue's turn. What does Goblin Blue do?

## Message 4
```
Round 1. Order: Goblin Green, Brann, Goblin Red, Vesh, Goblin Blue.
Goblin Blue's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: nothing yet.
Brann: 49/49 HP, AC 18; uses Second Wind 3/3, Action Surge 1/1; Hit Dice d10 5/5.
Vesh: 38/38 HP, AC 15; Hit Dice d8 5/5.
Goblin Red: 10/10 HP, AC 15.
Goblin Blue: 10/10 HP, AC 15.
Goblin Green: 4/10 HP, AC 15; on it: Sap (by Brann).

Run the monsters' turns until a player character is up.
```
- attack {"attacker":"Goblin Blue","attack":"Shortbow","target":"Brann"}
  {"attacker":"Goblin Blue","attack":"Shortbow","target":"Brann","d20":[2],"total":6,"ac":18,"hit":false,"crit":false,"hp":49,"dropped":false,"text":"Miss: 6 vs AC 18 (1d20+4 = [2] + 4 = 6). Attack 1 of 1."}
- attack {"attacker":"Goblin Green","attack":"Scimitar","target":"Brann","mode":"disadvantage","within5":true}
  REFUSED: It's not Goblin Green's turn (it is Goblin Blue's): off its turn an attack is its Reaction (reaction: true: an Opportunity Attack, or the attack it readied) or a legendary action (legendaryAction: true). If Goblin Green's turn has come, call turn first. Nothing was done.
- turn {"actor":"Goblin Green"}
  {"actor":"Goblin Green","round":2,"text":"Round 2. Goblin Green's turn."}
- attack {"attacker":"Goblin Green","attack":"Scimitar","target":"Brann","mode":"disadvantage","within5":true}
  {"attacker":"Goblin Green","attack":"Scimitar","target":"Brann","d20":[15,10],"total":14,"ac":18,"hit":false,"crit":false,"hp":49,"dropped":false,"text":"Miss: 14 vs AC 18 (1d20+4 dis = [15, 10] keep 10 + 4 = 14; Sap: Disadvantage). Attack 1 of 1."}
- turn {"actor":"Brann"}
  {"actor":"Brann","round":2,"text":"Brann's turn."}

Goblin Blue fires at Brann.
- Goblin Blue's shortbow attack misses (6 vs AC 18).

Round 2 — Goblin Green's turn starts.
- Goblin Green makes a scimitar attack at Brann with disadvantage (Sap). It misses (14 vs AC 18).

Now it's Brann's turn (start of Round 2). Brann: 49/49 HP, AC 18; Second Wind 3/3, Action Surge 1/1. What does Brann do? (You have Action, Bonus Action, movement; tracked: one Action, one Bonus Action, one spell slot this turn.)

## Message 5 (brann)
```
Round 2. Order: Goblin Green, Brann, Goblin Red, Vesh, Goblin Blue.
Brann's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: nothing yet.
Brann: 49/49 HP, AC 18; uses Second Wind 3/3, Action Surge 1/1; Hit Dice d10 5/5.
Vesh: 38/38 HP, AC 15; Hit Dice d8 5/5.
Goblin Red: 10/10 HP, AC 15.
Goblin Blue: 10/10 HP, AC 15.
Goblin Green: 4/10 HP, AC 15.

I use Second Wind, then attack the most hurt enemy with my longsword, both attacks. That's my turn.
```
- heal {"targets":["Brann"],"source":"Second Wind"}
  REFUSED: Second Wind needs by (who uses it), or its dice typed: 1d10 + its level.
- heal {"targets":["Brann"],"by":"Brann","source":"Second Wind"}
  {"source":"Second Wind","rolled":13,"dice":"1d10+5 = [8] + 5 = 13","healed":[{"target":"Brann","amount":0,"hp":49}],"text":"Second Wind: 1d10+5 = [8] + 5 = 13. Brann regains 0 HP: 49/49. Second Wind: 2 of 3 left."}
- attack {"attacker":"Brann","attack":"Longsword","target":"Goblin Green","within5":true}
  {"attacker":"Brann","attack":"Longsword","target":"Goblin Green","d20":[18],"total":25,"ac":15,"hit":true,"crit":false,"damage":{"parts":[{"type":"slashing","amount":7}],"dealt":7},"hp":0,"dropped":true,"text":"Hit: 25 vs AC 15. Damage: Longsword 1d8+4 = [3] + 4 = 7 slashing. 7 dealt. Goblin Green 0/10 HP, down. Attack 1 of 2."}
- attack {"attacker":"Brann","knockOut":true,"attack":"Longsword","target":"Goblin Green","within5":true}
  REFUSED: Goblin Green is at 0 HP: choose another target.
- attack {"attacker":"Brann","attack":"Longsword","target":"Goblin Red","within5":true}
  {"attacker":"Brann","attack":"Longsword","target":"Goblin Red","d20":[14],"total":21,"ac":15,"hit":true,"crit":false,"damage":{"parts":[{"type":"slashing","amount":7}],"dealt":7},"hp":3,"dropped":false,"text":"Hit: 21 vs AC 15. Damage: Longsword 1d8+4 = [3] + 4 = 7 slashing. 7 dealt. Goblin Red 3/10 HP. Sap: Goblin Red's next attack roll has Disadvantage (until the start of Brann's next turn). Attack 2 of 2."}
- turn {"actor":"Goblin Red"}
  {"actor":"Goblin Red","round":2,"text":"Goblin Red's turn."}

You use Second Wind and then strike with your longsword.

- Second Wind (Brann): rolled 1d10+5 = 13, but you're already at full HP (49/49). Second Wind uses left: 2/3.
- Attack 1, Longsword vs Goblin Green: Hit (25 vs AC 15) — 7 slashing damage. Goblin Green falls to 0/10 HP (down).
- Attack 2, Longsword vs Goblin Red: Hit (21 vs AC 15) — 7 slashing damage. Goblin Red is at 3/10 HP. Brann's hits applied Sap to Goblin Red: its next attack roll has disadvantage until the start of Brann's next turn.

Now it's Goblin Red's turn.

## Message 6
```
Round 2. Order: Goblin Green, Brann, Goblin Red, Vesh, Goblin Blue.
Goblin Red's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: nothing yet.
Brann: 49/49 HP, AC 18; uses Second Wind 2/3, Action Surge 1/1; Hit Dice d10 5/5.
Vesh: 38/38 HP, AC 15; Hit Dice d8 5/5.
Goblin Red: 3/10 HP, AC 15; on it: Sap (by Brann).
Goblin Blue: 10/10 HP, AC 15.
Goblin Green: 0/10 HP (out), AC 15.

Run the monsters' turns until a player character is up.
```
- attack {"attacker":"Goblin Red","attack":"Shortbow","target":"Brann","mode":"disadvantage"}
  {"attacker":"Goblin Red","attack":"Shortbow","target":"Brann","d20":[14,11],"total":15,"ac":18,"hit":false,"crit":false,"hp":49,"dropped":false,"text":"Miss: 15 vs AC 18 (1d20+4 dis = [14, 11] keep 11 + 4 = 15; Sap: Disadvantage). Attack 1 of 1."}
- turn {"actor":"Goblin Blue"}
  {"actor":"Goblin Blue","round":2,"skipped":["Vesh"],"text":"Goblin Blue's turn. Skipped in the initiative order, with no turn this round: Vesh (call turn with no actor to follow the order)."}
- attack {"attacker":"Goblin Blue","attack":"Shortbow","target":"Brann"}
  {"attacker":"Goblin Blue","attack":"Shortbow","target":"Brann","d20":[17],"total":21,"ac":18,"hit":true,"crit":false,"damage":{"parts":[{"type":"piercing","amount":6}],"dealt":6},"hp":43,"dropped":false,"text":"Hit: 21 vs AC 18. Damage: Shortbow 1d6+2 = [4] + 2 = 6 piercing. 6 dealt. Brann 43/49 HP. Attack 1 of 1."}
- turn {"actor":"Vesh"}
  {"actor":"Vesh","round":3,"skipped":["Brann","Goblin Red"],"text":"Round 3. Vesh's turn. Skipped in the initiative order, with no turn this round: Brann, Goblin Red (call turn with no actor to follow the order)."}

Goblin Red fires at Brann with disadvantage (Sap). It misses.

Goblin Blue shoots Brann and hits for 6 piercing damage. Brann is now 43/49 HP.

Goblin Green is out (0 HP).

Now it's Vesh's turn (38/38 HP, AC 15). What does Vesh do?

## Message 7 (vesh)
```
Round 3. Order: Goblin Green, Brann, Goblin Red, Vesh, Goblin Blue.
Vesh's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: nothing yet.
Brann: 43/49 HP, AC 18; uses Second Wind 2/3, Action Surge 1/1; Hit Dice d10 5/5.
Vesh: 38/38 HP, AC 15; Hit Dice d8 5/5.
Goblin Red: 3/10 HP, AC 15.
Goblin Blue: 10/10 HP, AC 15.
Goblin Green: 0/10 HP (out), AC 15.

I Disengage as a bonus action, then stab the nearest goblin still standing with my shortsword. That's my turn.
```
- act {"who":"Vesh","action":"Disengage","bonus":true}
  {"who":"Vesh","action":"Disengage","text":"Vesh uses its Bonus Action: Disengage. Its movement provokes no Opportunity Attacks for the rest of the turn."}
- attack {"attacker":"Vesh","attack":"Shortsword","target":"Goblin Red","within5":true,"ally":true}
  {"attacker":"Vesh","attack":"Shortsword","target":"Goblin Red","d20":[1],"total":8,"ac":15,"hit":false,"crit":false,"hp":3,"dropped":false,"text":"Miss: 8 vs AC 15 (1d20+7 = [1] + 7 = 8). Attack 1 of 1."}

You Disengage as a Bonus Action, then attack the nearest goblin with your shortsword.

- Bonus Action: Disengage — applied.
- Shortsword vs Goblin Red: Miss — 8 vs AC 15. Goblin Red remains at 3/10 HP.

Your turn ends. Now it's Goblin Blue's turn. What should Goblin Blue do?

## Message 8 [left-open]
```
Round 3. Order: Goblin Green, Brann, Goblin Red, Vesh, Goblin Blue.
Vesh's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: Attack action (1 of 1 attacks made); Bonus Action (Cunning Action); Disengaged.
Brann: 43/49 HP, AC 18; uses Second Wind 2/3, Action Surge 1/1; Hit Dice d10 5/5.
Vesh: 38/38 HP, AC 15; Hit Dice d8 5/5.
Goblin Red: 3/10 HP, AC 15.
Goblin Blue: 10/10 HP, AC 15.
Goblin Green: 0/10 HP (out), AC 15.

Run the next turns until another player character is up.
```
- turn {"actor":"Goblin Blue"}
  {"actor":"Goblin Blue","round":3,"text":"Goblin Blue's turn."}
- attack {"attacker":"Goblin Blue","attack":"Shortbow","target":"Brann"}
  {"attacker":"Goblin Blue","attack":"Shortbow","target":"Brann","d20":[18],"total":22,"ac":18,"hit":true,"crit":false,"damage":{"parts":[{"type":"piercing","amount":4}],"dealt":4},"hp":39,"dropped":false,"text":"Hit: 22 vs AC 18. Damage: Shortbow 1d6+2 = [2] + 2 = 4 piercing. 4 dealt. Brann 39/49 HP. Attack 1 of 1."}
- turn {"actor":"Goblin Green"}
  REFUSED: Goblin Green is at 0 HP and makes no death saves: it's out, and takes no turns.
- turn {"actor":"Brann"}
  {"actor":"Brann","round":4,"text":"Round 4. Brann's turn."}

Goblin Blue's turn.
- Goblin Blue shoots its shortbow at Brann and hits for 4 piercing. Brann is now 39/49 HP.

Goblin Green is at 0 HP and takes no turn.

Round 4 — Brann's turn begins. Brann: 39/49 HP, AC 18; Second Wind 2/3, Action Surge 1/1. What does Brann do?

## Message 9 (brann)
```
Round 4. Order: Goblin Green, Brann, Goblin Red, Vesh, Goblin Blue.
Brann's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: nothing yet.
Brann: 39/49 HP, AC 18; uses Second Wind 2/3, Action Surge 1/1; Hit Dice d10 5/5.
Vesh: 38/38 HP, AC 15; Hit Dice d8 5/5.
Goblin Red: 3/10 HP, AC 15.
Goblin Blue: 10/10 HP, AC 15.
Goblin Green: 0/10 HP (out), AC 15.

I use Action Surge and attack the nearest enemy with my longsword as many times as I can. That's my turn.
```
- turn {"actor":"Brann"}
  REFUSED: It is Brann's turn already, and Vesh, Goblin Red, Goblin Blue can still take a turn: Brann's next turn comes after another creature's. Name that creature (or leave actor out to follow the order). Nothing was refreshed.
- attack {"attacker":"Brann","attack":"Longsword","target":"Goblin Red","within5":true}
  {"attacker":"Brann","attack":"Longsword","target":"Goblin Red","d20":[19],"total":26,"ac":15,"hit":true,"crit":false,"damage":{"parts":[{"type":"slashing","amount":11}],"dealt":11},"hp":0,"dropped":true,"text":"Hit: 26 vs AC 15. Damage: Longsword 1d8+4 = [7] + 4 = 11 slashing. 11 dealt. Goblin Red 0/10 HP, down. Attack 1 of 2."}
- attack {"attacker":"Brann","attack":"Longsword","target":"Goblin Blue","within5":true}
  {"attacker":"Brann","attack":"Longsword","target":"Goblin Blue","d20":[9],"total":16,"ac":15,"hit":true,"crit":false,"damage":{"parts":[{"type":"slashing","amount":10}],"dealt":10},"hp":0,"dropped":true,"text":"Hit: 16 vs AC 15. Damage: Longsword 1d8+4 = [6] + 4 = 10 slashing. 10 dealt. Goblin Blue 0/10 HP, down. Attack 2 of 2."}
- turn {"actor":"Goblin Red"}
  REFUSED: Goblin Red is at 0 HP and makes no death saves: it's out, and takes no turns.
- turn {"actor":"Vesh"}
  {"actor":"Vesh","round":4,"text":"Vesh's turn."}

You take Action Surge and swing repeatedly with your longsword.

- Action Surge: used (Action Surge remaining 0/1).
- Attack 1 (Longsword) vs Goblin Red: Hit (26 vs AC 15) for 11 slashing. Goblin Red drops to 0/10 HP (down).
- Attack 2 (Longsword) vs Goblin Blue: Hit (16 vs AC 15) for 10 slashing. Goblin Blue drops to 0/10 HP (down).

Both goblins are down at 0 HP and take no turns.

Round continues — it's now Vesh's turn (38/38 HP, AC 15). What does Vesh do?
