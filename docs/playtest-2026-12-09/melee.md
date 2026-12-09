# melee

Ended: won after 11 messages.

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
  {"order":[{"name":"Goblin Blue","total":22},{"name":"Goblin Green","total":22},{"name":"Brann","total":14},{"name":"Goblin Red","total":13},{"name":"Vesh","total":5}],"text":"Initiative: Brann 1d20+1 = [13] + 1 = 14; Vesh 1d20+4 = [1] + 4 = 5; Goblin Red 1d20+2 = [11] + 2 = 13; Goblin Blue 1d20+2 = [20] + 2 = 22; Goblin Green 1d20+2 = [20] + 2 = 22. Order: Goblin Blue 22, Goblin Green 22, Brann 14, Goblin Red 13, Vesh 5."}
- turn {}
  {"actor":"Goblin Blue","round":1,"text":"Goblin Blue's turn."}

Rolls are in.

Initiative order (highest to lowest): Goblin Blue (22), Goblin Green (22), Brann (14), Goblin Red (13), Vesh (5).

Starting combat — it is Goblin Blue's turn (round 1). The goblins are about 20 feet away from you. Tell me what you want your character(s) to do on their turns when they come up.

## Message 2
```
Round 1. Order: Goblin Blue, Goblin Green, Brann, Goblin Red, Vesh.
Goblin Blue's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: nothing yet.
Brann: 49/49 HP, AC 18; uses Second Wind 3/3, Action Surge 1/1; Hit Dice d10 5/5.
Vesh: 38/38 HP, AC 15; Hit Dice d8 5/5.
Goblin Red: 10/10 HP, AC 15.
Goblin Blue: 10/10 HP, AC 15.
Goblin Green: 10/10 HP, AC 15.

Run the monsters' turns until a player character is up.
```
- attack {"attacker":"Goblin Blue","attack":"Shortbow","target":"Brann"}
  {"attacker":"Goblin Blue","attack":"Shortbow","target":"Brann","d20":[6],"total":10,"ac":18,"hit":false,"crit":false,"hp":49,"dropped":false,"text":"Miss: 10 vs AC 18 (1d20+4 = [6] + 4 = 10). Attack 1 of 1."}
- turn {"actor":"Goblin Green"}
  {"actor":"Goblin Green","round":1,"text":"Goblin Green's turn."}
- attack {"attacker":"Goblin Green","attack":"Shortbow","target":"Brann"}
  {"attacker":"Goblin Green","attack":"Shortbow","target":"Brann","d20":[13],"total":17,"ac":18,"hit":false,"crit":false,"hp":49,"dropped":false,"text":"Miss: 17 vs AC 18 (1d20+4 = [13] + 4 = 17). Attack 1 of 1."}
- turn {"actor":"Brann"}
  {"actor":"Brann","round":1,"text":"Brann's turn."}

Goblin Blue moves up (20 feet away) and fires a shortbow at Brann — the arrow misses (attack roll 1d20+4 = 10 vs AC 18).

Goblin Green also fires its shortbow at Brann — that arrow just misses as well (attack roll 1d20+4 = 17 vs AC 18).

It’s now Brann’s turn. What does Brann do?

## Message 3 (brann)
```
Round 1. Order: Goblin Blue, Goblin Green, Brann, Goblin Red, Vesh.
Brann's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: nothing yet.
Brann: 49/49 HP, AC 18; uses Second Wind 3/3, Action Surge 1/1; Hit Dice d10 5/5.
Vesh: 38/38 HP, AC 15; Hit Dice d8 5/5.
Goblin Red: 10/10 HP, AC 15.
Goblin Blue: 10/10 HP, AC 15.
Goblin Green: 10/10 HP, AC 15.

I attack the nearest enemy twice with my longsword. That's my turn.
```
- status {"who":["Brann","Vesh","Goblin Red","Goblin Blue","Goblin Green"]}
  {"text":"Round 1. Order: Goblin Blue, Goblin Green, Brann, Goblin Red, Vesh.\nBrann's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: nothing yet.\nBrann: 49/49 HP, AC 18; uses Second Wind 3/3, Action Surge 1/1; Hit Dice d10 5/5.\nVesh: 38/38 HP, AC 15; Hit Dice d8 5/5.\nGoblin Red: 10/10 HP, AC 15.\nGoblin Blue: 10/10 HP, AC 15.\nGoblin Green: 10/10 HP, AC 15."}
- attack {"attacker":"Brann","attack":"Longsword","target":"Goblin Blue"}
  {"attacker":"Brann","attack":"Longsword","target":"Goblin Blue","d20":[15],"total":22,"ac":15,"hit":true,"crit":false,"damage":{"parts":[{"type":"slashing","amount":8}],"dealt":8},"hp":2,"dropped":false,"text":"Hit: 22 vs AC 15. Damage: Longsword 1d8+4 = [4] + 4 = 8 slashing. 8 dealt. Goblin Blue 2/10 HP. Sap: Goblin Blue's next attack roll has Disadvantage (until the start of Brann's next turn). Attack 1 of 2."}
- attack {"attacker":"Brann","attack":"Longsword","target":"Goblin Blue","flurry":false}
  {"attacker":"Brann","attack":"Longsword","target":"Goblin Blue","d20":[20],"total":27,"ac":15,"hit":true,"crit":true,"damage":{"parts":[{"type":"slashing","amount":12}],"dealt":12},"hp":0,"dropped":true,"text":"Critical hit: 27 vs AC 15. Damage: Longsword 2d8+4 = [4, 4] + 4 = 12 slashing. 12 dealt. Goblin Blue 0/10 HP, down. Attack 2 of 2."}

You attack the nearest enemy twice with your longsword.

First attack: Hit. Attack roll 1d20+? = 22 vs AC 15. Damage 1d8+4 = 8 slashing. Goblin Blue at 2/10 HP. (Sap applied: Goblin Blue's next attack roll has Disadvantage until the start of Brann's next turn.)

Second attack: Critical hit. Attack roll = 27 vs AC 15. Critical damage 2d8+4 = 12 slashing. Goblin Blue reduced to 0 HP and is down.

Brann's action is used. Next up: Goblin Red.

## Message 4 [left-open]
```
Round 1. Order: Goblin Blue, Goblin Green, Brann, Goblin Red, Vesh.
Brann's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: Attack action (2 of 2 attacks made).
Brann: 49/49 HP, AC 18; uses Second Wind 3/3, Action Surge 1/1; Hit Dice d10 5/5.
Vesh: 38/38 HP, AC 15; Hit Dice d8 5/5.
Goblin Red: 10/10 HP, AC 15.
Goblin Blue: 0/10 HP (out), AC 15; on it: Sap (by Brann).
Goblin Green: 10/10 HP, AC 15.

Run the next turns until another player character is up.
```
- turn {"actor":"Goblin Red"}
  {"actor":"Goblin Red","round":1,"text":"Goblin Red's turn."}
- attack {"attacker":"Goblin Red","attack":"Scimitar","target":"Brann","within5":true}
  {"attacker":"Goblin Red","attack":"Scimitar","target":"Brann","d20":[3],"total":7,"ac":18,"hit":false,"crit":false,"hp":49,"dropped":false,"text":"Miss: 7 vs AC 18 (1d20+4 = [3] + 4 = 7). Attack 1 of 1."}
- turn {"actor":"Vesh"}
  {"actor":"Vesh","round":1,"text":"Vesh's turn."}

Goblin Red moves toward the party and swings a scimitar at Brann but misses (attack roll 1d20+4 = 7 vs AC 18).

It’s now Vesh’s turn. What does Vesh do?

## Message 5 (vesh)
```
Round 1. Order: Goblin Blue, Goblin Green, Brann, Goblin Red, Vesh.
Vesh's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: nothing yet.
Brann: 49/49 HP, AC 18; uses Second Wind 3/3, Action Surge 1/1; Hit Dice d10 5/5.
Vesh: 38/38 HP, AC 15; Hit Dice d8 5/5.
Goblin Red: 10/10 HP, AC 15.
Goblin Blue: 0/10 HP (out), AC 15; on it: Sap (by Brann).
Goblin Green: 10/10 HP, AC 15.

I shoot the nearest goblin still standing with my shortbow. If Brann is next to it, I get Sneak Attack. That's my turn.
```
- attack {"attacker":"Vesh","attack":"Shortbow","target":"Goblin Red","ally":true}
  {"attacker":"Vesh","attack":"Shortbow","target":"Goblin Red","d20":[9],"total":16,"ac":15,"hit":true,"crit":false,"damage":{"parts":[{"type":"piercing","amount":6},{"type":"piercing","amount":5}],"dealt":11},"hp":0,"dropped":true,"text":"Hit: 16 vs AC 15. Damage: Shortbow 1d6+4 = [2] + 4 = 6 piercing; Sneak Attack 3d6 = [1, 3, 1] = 5 piercing. 11 dealt. Goblin Red 0/10 HP, down. Attack 1 of 1."}

Vesh fires a shortbow at the nearest goblin (Goblin Red). Attack hits (1d20+? = 16 vs AC 15). Damage: shortbow 1d6+4 = 6 piercing, plus Sneak Attack 3d6 = 5 piercing, total 11. Goblin Red drops to 0 HP and is down.

Vesh's action is used. Next up in initiative: end of round unless you want anything else — Goblin Blue is out, Goblin Red is out, Goblin Green remains. It's now Goblin Blue's turn on the next round. Do you want to take any reactions or Ready actions?

## Message 6 [left-open]
```
Round 1. Order: Goblin Blue, Goblin Green, Brann, Goblin Red, Vesh.
Vesh's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: Attack action (1 of 1 attacks made); Sneak Attack.
Brann: 49/49 HP, AC 18; uses Second Wind 3/3, Action Surge 1/1; Hit Dice d10 5/5.
Vesh: 38/38 HP, AC 15; Hit Dice d8 5/5.
Goblin Red: 0/10 HP (out), AC 15.
Goblin Blue: 0/10 HP (out), AC 15; on it: Sap (by Brann).
Goblin Green: 10/10 HP, AC 15.

Run the next turns until another player character is up.
```
- turn {"actor":"Goblin Blue"}
  REFUSED: Goblin Blue is at 0 HP and makes no death saves: it's out, and takes no turns.
- turn {"actor":"Goblin Green"}
  {"actor":"Goblin Green","round":2,"text":"Round 2. Goblin Green's turn."}
- attack {"attacker":"Goblin Green","attack":"Shortbow","target":"Brann"}
  {"attacker":"Goblin Green","attack":"Shortbow","target":"Brann","d20":[8],"total":12,"ac":18,"hit":false,"crit":false,"hp":49,"dropped":false,"text":"Miss: 12 vs AC 18 (1d20+4 = [8] + 4 = 12). Attack 1 of 1."}
- turn {"actor":"Brann"}
  {"actor":"Brann","round":2,"text":"Brann's turn."}

Goblin Blue is out and takes no turn.

Round 2 — Goblin Green moves and shoots a shortbow at Brann but misses (attack roll 1d20+4 = 12 vs AC 18).

It’s now Brann’s turn. What does Brann do?

## Message 7 (brann)
```
Round 2. Order: Goblin Blue, Goblin Green, Brann, Goblin Red, Vesh.
Brann's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: nothing yet.
Brann: 49/49 HP, AC 18; uses Second Wind 3/3, Action Surge 1/1; Hit Dice d10 5/5.
Vesh: 38/38 HP, AC 15; Hit Dice d8 5/5.
Goblin Red: 0/10 HP (out), AC 15.
Goblin Blue: 0/10 HP (out), AC 15.
Goblin Green: 10/10 HP, AC 15.

I use Second Wind, then attack the most hurt enemy with my longsword, both attacks. That's my turn.
```
- heal {"targets":["Brann"],"by":"Brann","source":"Second Wind"}
  {"source":"Second Wind","rolled":13,"dice":"1d10+5 = [8] + 5 = 13","healed":[{"target":"Brann","amount":0,"hp":49}],"text":"Second Wind: 1d10+5 = [8] + 5 = 13. Brann regains 0 HP: 49/49. Second Wind: 2 of 3 left."}
- attack {"attacker":"Brann","attack":"Longsword","target":"Goblin Green"}
  {"attacker":"Brann","attack":"Longsword","target":"Goblin Green","d20":[6],"total":13,"ac":15,"hit":false,"crit":false,"hp":10,"dropped":false,"text":"Miss: 13 vs AC 15 (1d20+7 = [6] + 7 = 13). Attack 1 of 2."}
- attack {"attacker":"Brann","attack":"Longsword","target":"Goblin Green"}
  {"attacker":"Brann","attack":"Longsword","target":"Goblin Green","d20":[4],"total":11,"ac":15,"hit":false,"crit":false,"hp":10,"dropped":false,"text":"Miss: 11 vs AC 15 (1d20+7 = [4] + 7 = 11). Attack 2 of 2."}

You use Second Wind, then attack the most hurt enemy (Goblin Green) twice with your longsword.

Second Wind (Bonus Action): 1d10+5 = 13, but you're already at full HP so you regain 0 HP. (Second Wind uses remaining: 2 of 3 left.)

First longsword attack: Miss. Attack roll 1d20+7 = 13 vs AC 15.

Second longsword attack: Miss. Attack roll 1d20+7 = 11 vs AC 15.

Brann's action and Bonus Action are used. Next up: Goblin Red is out, so Goblin Blue is out, Goblin Green remains — next creature to act is Goblin Red's position already passed this round; following initiative order, it's Goblin Red then Vesh, but since it's still the same round and we already started at Goblin Blue then Goblin Green then Brann then Goblin Red then Vesh, after Brann we've passed Goblin Red (out) and now Vesh is next. It’s Vesh’s turn. What does Vesh do?

## Message 8 [left-open]
```
Round 2. Order: Goblin Blue, Goblin Green, Brann, Goblin Red, Vesh.
Brann's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: Attack action (2 of 2 attacks made); Bonus Action (Second Wind).
Brann: 49/49 HP, AC 18; uses Second Wind 2/3, Action Surge 1/1; Hit Dice d10 5/5.
Vesh: 38/38 HP, AC 15; Hit Dice d8 5/5.
Goblin Red: 0/10 HP (out), AC 15.
Goblin Blue: 0/10 HP (out), AC 15.
Goblin Green: 10/10 HP, AC 15.

Run the next turns until another player character is up.
```
- turn {"actor":"Goblin Red"}
  REFUSED: Goblin Red is at 0 HP and makes no death saves: it's out, and takes no turns.
- turn {"actor":"Vesh"}
  {"actor":"Vesh","round":2,"text":"Vesh's turn."}

Goblin Red is at 0 HP and takes no turn.

It’s now Vesh’s turn (Round 2). What does Vesh do?

## Message 9 (vesh)
```
Round 2. Order: Goblin Blue, Goblin Green, Brann, Goblin Red, Vesh.
Vesh's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: nothing yet.
Brann: 49/49 HP, AC 18; uses Second Wind 2/3, Action Surge 1/1; Hit Dice d10 5/5.
Vesh: 38/38 HP, AC 15; Hit Dice d8 5/5.
Goblin Red: 0/10 HP (out), AC 15.
Goblin Blue: 0/10 HP (out), AC 15.
Goblin Green: 10/10 HP, AC 15.

I Disengage as a bonus action, then stab the nearest goblin still standing with my shortsword. That's my turn.
```
- act {"who":"Vesh","action":"Disengage","bonus":true}
  {"who":"Vesh","action":"Disengage","text":"Vesh uses its Bonus Action: Disengage. Its movement provokes no Opportunity Attacks for the rest of the turn."}
- attack {"attacker":"Vesh","attack":"Shortsword","target":"Goblin Green","ally":true}
  {"attacker":"Vesh","attack":"Shortsword","target":"Goblin Green","d20":[1],"total":8,"ac":15,"hit":false,"crit":false,"hp":10,"dropped":false,"text":"Miss: 8 vs AC 15 (1d20+7 = [1] + 7 = 8). Attack 1 of 1."}

You use your Bonus Action to Disengage (no opportunity attacks for your movement this turn), then make a shortsword attack against the nearest goblin (Goblin Green).

Shortsword attack: Miss. Attack roll 1d20+7 = 8 vs AC 15. No damage, no Sneak Attack this turn.

Your Bonus Action and Attack are used. Next in initiative: Goblin Red (out) then back to Goblin Blue (out) then Goblin Green — do you want anything else before I run the monsters' turns?

## Message 10 [left-open]
```
Round 2. Order: Goblin Blue, Goblin Green, Brann, Goblin Red, Vesh.
Vesh's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: Attack action (1 of 1 attacks made); Bonus Action (Cunning Action); Disengaged.
Brann: 49/49 HP, AC 18; uses Second Wind 2/3, Action Surge 1/1; Hit Dice d10 5/5.
Vesh: 38/38 HP, AC 15; Hit Dice d8 5/5.
Goblin Red: 0/10 HP (out), AC 15.
Goblin Blue: 0/10 HP (out), AC 15.
Goblin Green: 10/10 HP, AC 15.

Run the next turns until another player character is up.
```
- turn {"actor":"Goblin Blue"}
  REFUSED: Goblin Blue is at 0 HP and makes no death saves: it's out, and takes no turns.
- turn {"actor":"Goblin Green"}
  {"actor":"Goblin Green","round":3,"text":"Round 3. Goblin Green's turn."}
- attack {"attacker":"Goblin Green","attack":"Shortbow","target":"Brann"}
  {"attacker":"Goblin Green","attack":"Shortbow","target":"Brann","d20":[9],"total":13,"ac":18,"hit":false,"crit":false,"hp":49,"dropped":false,"text":"Miss: 13 vs AC 18 (1d20+4 = [9] + 4 = 13). Attack 1 of 1."}
- turn {"actor":"Brann"}
  {"actor":"Brann","round":3,"text":"Brann's turn."}

Goblin Blue is out and takes no turn.

Round 3 — Goblin Green's turn: it shoots a shortbow at Brann and misses (attack roll 1d20+4 = 13 vs AC 18).

It’s now Brann’s turn. What does Brann do?

## Message 11 (brann)
```
Round 3. Order: Goblin Blue, Goblin Green, Brann, Goblin Red, Vesh.
Brann's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: nothing yet.
Brann: 49/49 HP, AC 18; uses Second Wind 2/3, Action Surge 1/1; Hit Dice d10 5/5.
Vesh: 38/38 HP, AC 15; Hit Dice d8 5/5.
Goblin Red: 0/10 HP (out), AC 15.
Goblin Blue: 0/10 HP (out), AC 15.
Goblin Green: 10/10 HP, AC 15.

I use Action Surge and attack with my longsword as many times as I can. That's my turn.
```
- turn {"actor":"Brann"}
  REFUSED: It is Brann's turn already, and Vesh, Goblin Green can still take a turn: Brann's next turn comes after another creature's. Name that creature (or leave actor out to follow the order). Nothing was refreshed.
- attack {"attacker":"Brann","attack":"Longsword","target":"Goblin Green"}
  {"attacker":"Brann","attack":"Longsword","target":"Goblin Green","d20":[12],"total":19,"ac":15,"hit":true,"crit":false,"damage":{"parts":[{"type":"slashing","amount":11}],"dealt":11},"hp":0,"dropped":true,"text":"Hit: 19 vs AC 15. Damage: Longsword 1d8+4 = [7] + 4 = 11 slashing. 11 dealt. Goblin Green 0/10 HP, down. Attack 1 of 2."}
- attack {"attacker":"Brann","attack":"Longsword","target":"Goblin Green"}
  REFUSED: Goblin Green is at 0 HP: choose another target.
- turn {"actor":"Vesh"}
  {"actor":"Vesh","round":3,"text":"Vesh's turn."}

You use Action Surge and strike with your longsword as many times as you can.

Action Surge: you expend it to gain another Action this turn.

Longsword attack 1: Hit. 1d20+7 = 19 vs AC 15. Damage 1d8+4 = 11 slashing — Goblin Green drops to 0 HP and is down.

There are no other living enemies to attack, so your remaining Attack action attacks (and the extra Action's attacks) have no valid targets and are not made. Action Surge is now spent.

Round 3 — Goblin Red is out and takes no turn. It’s now Vesh’s turn. What does Vesh do?
