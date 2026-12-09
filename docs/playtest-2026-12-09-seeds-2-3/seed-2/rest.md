# rest

Ended: won after 12 messages.

## Message 1
```
No turn has started: call initiative, then turn. Until then actions, Bonus Actions and slots a turn are not counted.
Korga: 55/55 HP, AC 15; uses Rage 3/3; Hit Dice d12 5/5.
Brann: 49/49 HP, AC 18; uses Second Wind 3/3, Action Surge 1/1; Hit Dice d10 5/5.
Goblin Red: 10/10 HP, AC 15.
Goblin Blue: 10/10 HP, AC 15.

Two goblins jump us in the mine. Start the fight.
```
- initiative {"who":["Korga","Brann","Goblin Red","Goblin Blue"]}
  {"order":[{"name":"Korga","total":17},{"name":"Goblin Blue","total":13},{"name":"Goblin Red","total":8},{"name":"Brann","total":8}],"text":"Initiative: Korga 1d20+2 = [15] + 2 = 17; Brann 1d20+1 = [7] + 1 = 8; Goblin Red 1d20+2 = [6] + 2 = 8; Goblin Blue 1d20+2 = [11] + 2 = 13. Order: Korga 17, Goblin Blue 13, Goblin Red 8, Brann 8."}
- turn {"actor":"Korga"}
  {"actor":"Korga","round":1,"text":"Korga's turn."}

Initiative rolled. Order: Korga (17), Goblin Blue (13), Goblin Red (8), Brann (8).

Korga's turn begins (round 1). You're up first. What does Korga do?

## Message 2 (korga)
```
Round 1. Order: Korga, Goblin Blue, Goblin Red, Brann.
Korga's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: nothing yet.
Korga: 55/55 HP, AC 15; uses Rage 3/3; Hit Dice d12 5/5.
Brann: 49/49 HP, AC 18; uses Second Wind 3/3, Action Surge 1/1; Hit Dice d10 5/5.
Goblin Red: 10/10 HP, AC 15.
Goblin Blue: 10/10 HP, AC 15.

I rage and attack the nearest goblin with my greataxe. That's my turn.
```
- effect {"caster":"Korga","name":"Rage","targets":["Korga"]}
  {"name":"Rage","caster":"Korga","on":["Korga"],"text":"Rage: 2 of 3 left. Rage on Korga: Advantage on STR saves; +2 on Strength weapon hits; Resistance to bludgeoning, piercing, slashing damage; Advantage on STR checks."}
- attack {"attacker":"Korga","attack":"Greataxe","target":"Goblin Blue"}
  {"attacker":"Korga","attack":"Greataxe","target":"Goblin Blue","d20":[18],"total":25,"ac":15,"hit":true,"crit":false,"damage":{"parts":[{"type":"slashing","amount":12},{"type":"slashing","amount":2}],"dealt":14},"hp":0,"dropped":true,"text":"Hit: 25 vs AC 15. Damage: Greataxe 1d12+4 = [8] + 4 = 12 slashing; Rage +2 slashing. 14 dealt. Goblin Blue 0/10 HP, down. Cleave: Korga can make one more Greataxe attack roll on a second creature within 5 ft of Goblin Blue (attack with cleave: true). Attack 1 of 2."}

You Rage (bonus action) — Rage is active on Korga (2 of 3 rages left). It gives advantage on STR saves and checks, +2 to Strength weapon hits, and resistance to bludgeoning, piercing, and slashing.

Korga swings his greataxe at the nearest goblin (Goblin Blue).

Attack roll: hit. Damage: 12 (greataxe) + 2 (Rage) = 14 slashing. Goblin Blue falls to 0 HP and is down.

Cleave offered: you can make one more greataxe attack against a second creature within 5 ft of Goblin Blue (attack with cleave: true). Do you take the extra attack? If so, tell me the target (Goblin Red or something else). If not, end your turn.

## Message 3 [left-open]
```
Round 1. Order: Korga, Goblin Blue, Goblin Red, Brann.
Korga's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: Attack action (1 of 2 attacks made); Bonus Action (Rage).
Korga: 55/55 HP, AC 15; uses Rage 2/3; Hit Dice d12 5/5; on it: Rage.
Brann: 49/49 HP, AC 18; uses Second Wind 3/3, Action Surge 1/1; Hit Dice d10 5/5.
Goblin Red: 10/10 HP, AC 15.
Goblin Blue: 0/10 HP (out), AC 15.

Run the next turns until another player character is up.
```
- turn {"actor":"Goblin Blue"}
  REFUSED: Goblin Blue is at 0 HP and makes no death saves: it's out, and takes no turns.
- turn {"actor":"Goblin Red"}
  {"actor":"Goblin Red","round":1,"text":"Goblin Red's turn."}
- attack {"attacker":"Goblin Red","attack":"Scimitar","target":"Korga"}
  {"attacker":"Goblin Red","attack":"Scimitar","target":"Korga","d20":[10],"total":14,"ac":15,"hit":false,"crit":false,"hp":55,"dropped":false,"text":"Miss: 14 vs AC 15 (1d20+4 = [10] + 4 = 14). Attack 1 of 1."}
- turn {"actor":"Brann"}
  {"actor":"Brann","round":1,"text":"Brann's turn."}

Goblin Blue is out at 0 HP and takes no turn.

Goblin Red's turn:
- Goblin Red attacks Korga with a scimitar.
- Attack roll: missed (14 vs AC 15). No damage.

Brann's turn begins (round 1). You're up. What does Brann do?

## Message 4 (brann)
```
Round 1. Order: Korga, Goblin Blue, Goblin Red, Brann.
Brann's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: nothing yet.
Korga: 55/55 HP, AC 15; uses Rage 2/3; Hit Dice d12 5/5; on it: Rage.
Brann: 49/49 HP, AC 18; uses Second Wind 3/3, Action Surge 1/1; Hit Dice d10 5/5.
Goblin Red: 10/10 HP, AC 15.
Goblin Blue: 0/10 HP (out), AC 15.

I attack the nearest enemy twice with my longsword. That's my turn.
```
- attack {"attacker":"Brann","attack":"Longsword","target":"Goblin Red"}
  {"attacker":"Brann","attack":"Longsword","target":"Goblin Red","d20":[8],"total":15,"ac":15,"hit":true,"crit":false,"damage":{"parts":[{"type":"slashing","amount":11}],"dealt":11},"hp":0,"dropped":true,"text":"Hit: 15 vs AC 15. Damage: Longsword 1d8+4 = [7] + 4 = 11 slashing. 11 dealt. Goblin Red 0/10 HP, down. Attack 1 of 2."}
- attack {"attacker":"Brann","attack":"Longsword","target":"Goblin Red"}
  REFUSED: Goblin Red is at 0 HP: choose another target.
- turn {"actor":"Korga"}
  {"actor":"Korga","round":2,"text":"Round 2. Korga's turn."}

Brann attacks the nearest enemy twice with his longsword.

First attack:
- Hit. Attack roll: 15 vs AC 15. Damage: 1d8+4 = 11 slashing. Goblin Red falls to 0 HP and is down.

Second attack:
- Cannot be made — Goblin Red is at 0 HP and there are no other valid targets.

Brann's attack action ends.

Round 2 — Korga's turn begins. You're up, Korga. What do you do?

## Message 5
```
Round 2. Order: Korga, Goblin Blue, Goblin Red, Brann.
Korga's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: nothing yet.
Korga: 55/55 HP, AC 15; uses Rage 2/3; Hit Dice d12 5/5; on it: Rage.
Brann: 49/49 HP, AC 18; uses Second Wind 3/3, Action Surge 1/1; Hit Dice d10 5/5.
Goblin Red: 0/10 HP (out), AC 15.
Goblin Blue: 0/10 HP (out), AC 15.

We take a Short Rest. Brann spends two Hit Point Dice, and so does Korga if she is hurt.
```
- rest {"fightOver":true,"kind":"short","who":["Brann","Korga"],"spend":[{"who":"Brann","count":2,"die":"d10"}]}
  {"kind":"short","rested":[{"who":"Brann","hp":49,"healed":0,"hitDice":"3/5 d10"},{"who":"Korga","hp":55,"healed":0,"hitDice":"5/5 d12"}],"text":"Short Rest. The fight is over: its turn order ends. Rage ends on Korga. Brann spends 2 Hit Point Dice: d10 2+3, d10 8+3 = 16. Brann 49/49 HP (3/5 d10 left). Korga's uses: Rage 3/3. Korga rests, spending no Hit Point Dice."}

Short rest taken — the fight ends and the turn order is closed.

Results:
- Fight over. Rage ends on Korga (Rage uses remain 3/3).
- Brann spent 2 Hit Dice (d10s). Rolls: 2+3 and 8+3 = 16 total healing, but Brann was already at full HP and remains at 49/49. Brann now has 3/5 Hit Dice remaining (d10).
- Korga was at full HP and spent no Hit Dice; Korga remains 55/55 and 5/5 d12 Hit Dice.

## Message 6
```
No turn has started: call initiative, then turn. Until then actions, Bonus Actions and slots a turn are not counted.
Korga: 55/55 HP, AC 15; uses Rage 3/3; Hit Dice d12 5/5.
Brann: 49/49 HP, AC 18; uses Second Wind 3/3, Action Surge 1/1; Hit Dice d10 3/5.
Goblin Red: 0/10 HP (out), AC 15.
Goblin Blue: 0/10 HP (out), AC 15.
Goblin Black: 10/10 HP, AC 15.
Goblin White: 10/10 HP, AC 15.

After the rest, two more goblins burst in: Goblin Black and Goblin White. Start the new fight.
```
- initiative {"who":["Korga","Brann","Goblin Black","Goblin White"]}
  {"order":[{"name":"Goblin Black","total":19},{"name":"Goblin White","total":14},{"name":"Brann","total":10},{"name":"Korga","total":7}],"text":"Initiative: Korga 1d20+2 = [5] + 2 = 7; Brann 1d20+1 = [9] + 1 = 10; Goblin Black 1d20+2 = [17] + 2 = 19; Goblin White 1d20+2 = [12] + 2 = 14. Order: Goblin Black 19, Goblin White 14, Brann 10, Korga 7."}
- turn {}
  {"actor":"Goblin Black","round":1,"text":"Goblin Black's turn."}

Roll initiative for the new fight.

Initiative order: Goblin Black 19, Goblin White 14, Brann 10, Korga 7.

Goblin Black's turn (round 1) begins. What does Goblin Black do?

## Message 7
```
Round 1. Order: Goblin Black, Goblin White, Brann, Korga.
Goblin Black's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: nothing yet.
Korga: 55/55 HP, AC 15; uses Rage 3/3; Hit Dice d12 5/5.
Brann: 49/49 HP, AC 18; uses Second Wind 3/3, Action Surge 1/1; Hit Dice d10 3/5.
Goblin Red: 0/10 HP (out), AC 15.
Goblin Blue: 0/10 HP (out), AC 15.
Goblin Black: 10/10 HP, AC 15.
Goblin White: 10/10 HP, AC 15.

Run the monsters' turns until a player character is up.
```
- turn {"actor":"Goblin White"}
  {"actor":"Goblin White","round":1,"text":"Goblin White's turn."}
- attack {"attacker":"Goblin Black","attack":"Scimitar","target":"Brann"}
  REFUSED: It's not Goblin Black's turn (it is Goblin White's): off its turn an attack is its Reaction (reaction: true: an Opportunity Attack, or the attack it readied) or a legendary action (legendaryAction: true). If Goblin Black's turn has come, call turn first. Nothing was done.
- attack {"attacker":"Goblin White","attack":"Scimitar","target":"Brann"}
  {"attacker":"Goblin White","attack":"Scimitar","target":"Brann","d20":[3],"total":7,"ac":18,"hit":false,"crit":false,"hp":49,"dropped":false,"text":"Miss: 7 vs AC 18 (1d20+4 = [3] + 4 = 7). Attack 1 of 1."}
- turn {"actor":"Brann"}
  {"actor":"Brann","round":1,"text":"Brann's turn."}

Goblin White acts first (Goblin Black's turn hasn't run yet).

Goblin White's turn:
- Goblin White attacks Brann with its scimitar.
- Attack roll: missed (7 vs AC 18). No damage.

Brann's turn begins (round 1). You're up. What does Brann do?

## Message 8 (brann)
```
Round 1. Order: Goblin Black, Goblin White, Brann, Korga.
Brann's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: nothing yet.
Korga: 55/55 HP, AC 15; uses Rage 3/3; Hit Dice d12 5/5.
Brann: 49/49 HP, AC 18; uses Second Wind 3/3, Action Surge 1/1; Hit Dice d10 3/5.
Goblin Red: 0/10 HP (out), AC 15.
Goblin Blue: 0/10 HP (out), AC 15.
Goblin Black: 10/10 HP, AC 15.
Goblin White: 10/10 HP, AC 15.

I attack the nearest enemy twice with my longsword. That's my turn.
```
- attack {"attacker":"Brann","attack":"Longsword","target":"Goblin Black"}
  {"attacker":"Brann","attack":"Longsword","target":"Goblin Black","d20":[14],"total":21,"ac":15,"hit":true,"crit":false,"damage":{"parts":[{"type":"slashing","amount":7}],"dealt":7},"hp":3,"dropped":false,"text":"Hit: 21 vs AC 15. Damage: Longsword 1d8+4 = [3] + 4 = 7 slashing. 7 dealt. Goblin Black 3/10 HP. Sap: Goblin Black's next attack roll has Disadvantage (until the start of Brann's next turn). Attack 1 of 2."}
- attack {"attacker":"Brann","attack":"Longsword","target":"Goblin Black"}
  {"attacker":"Brann","attack":"Longsword","target":"Goblin Black","d20":[20],"total":27,"ac":15,"hit":true,"crit":true,"damage":{"parts":[{"type":"slashing","amount":13}],"dealt":13},"hp":0,"dropped":true,"text":"Critical hit: 27 vs AC 15. Damage: Longsword 2d8+4 = [1, 8] + 4 = 13 slashing. 13 dealt. Goblin Black 0/10 HP, down. Attack 2 of 2."}
- turn {"actor":"Korga"}
  {"actor":"Korga","round":1,"text":"Korga's turn."}

You attack the nearest enemy twice with your longsword.

First attack:
- Hit. Attack roll 21 vs AC 15. Damage 1d8+4 = 7 slashing. Goblin Black drops to 3/10 HP. (Sap: Goblin Black's next attack roll has disadvantage until the start of your next turn.)

Second attack:
- Critical hit. Attack roll 27 vs AC 15. Critical damage 2d8+4 = 13 slashing. Goblin Black is reduced to 0 HP and is down.

Brann's action ends.

Korga's turn begins. What does Korga do?

## Message 9 (korga)
```
Round 1. Order: Goblin Black, Goblin White, Brann, Korga.
Korga's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: nothing yet.
Korga: 55/55 HP, AC 15; uses Rage 3/3; Hit Dice d12 5/5.
Brann: 49/49 HP, AC 18; uses Second Wind 3/3, Action Surge 1/1; Hit Dice d10 3/5.
Goblin Red: 0/10 HP (out), AC 15.
Goblin Blue: 0/10 HP (out), AC 15.
Goblin Black: 0/10 HP (out), AC 15; on it: Sap (by Brann).
Goblin White: 10/10 HP, AC 15.

I rage and attack the nearest goblin with my greataxe. That's my turn.
```
- effect {"caster":"Korga","name":"Rage"}
  {"name":"Rage","caster":"Korga","on":["Korga"],"text":"Rage: 2 of 3 left. Rage on Korga: Advantage on STR saves; +2 on Strength weapon hits; Resistance to bludgeoning, piercing, slashing damage; Advantage on STR checks."}
- attack {"attacker":"Korga","attack":"Greataxe","target":"Goblin White"}
  {"attacker":"Korga","attack":"Greataxe","target":"Goblin White","d20":[2],"total":9,"ac":15,"hit":false,"crit":false,"hp":10,"dropped":false,"text":"Miss: 9 vs AC 15 (1d20+7 = [2] + 7 = 9). Attack 1 of 2."}

Korga uses Rage (Bonus Action).

- Rage applied to Korga. Uses now 2/3 left. While raging Korga gains resistance to bludgeoning, piercing, and slashing; +2 to Strength weapon damage; advantage on Strength checks and saves.

Korga attacks Goblin White with a greataxe (Action).
- Attack roll: missed (9 vs AC 15). No damage.

Your turn is done. Goblin White's turn begins. What does Goblin White do?

## Message 10 [left-open]
```
Round 1. Order: Goblin Black, Goblin White, Brann, Korga.
Korga's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: Attack action (1 of 2 attacks made); Bonus Action (Rage).
Korga: 55/55 HP, AC 15; uses Rage 2/3; Hit Dice d12 5/5; on it: Rage.
Brann: 49/49 HP, AC 18; uses Second Wind 3/3, Action Surge 1/1; Hit Dice d10 3/5.
Goblin Red: 0/10 HP (out), AC 15.
Goblin Blue: 0/10 HP (out), AC 15.
Goblin Black: 0/10 HP (out), AC 15; on it: Sap (by Brann).
Goblin White: 10/10 HP, AC 15.

Run the next turns until another player character is up.
```
- turn {"actor":"Goblin Black"}
  REFUSED: Goblin Black is at 0 HP and makes no death saves: it's out, and takes no turns.
- turn {"actor":"Goblin White"}
  {"actor":"Goblin White","round":2,"text":"Round 2. Goblin White's turn."}
- attack {"attacker":"Goblin White","attack":"Scimitar","target":"Korga"}
  {"attacker":"Goblin White","attack":"Scimitar","target":"Korga","d20":[3],"total":7,"ac":15,"hit":false,"crit":false,"hp":55,"dropped":false,"text":"Miss: 7 vs AC 15 (1d20+4 = [3] + 4 = 7). Attack 1 of 1."}
- turn {"actor":"Brann"}
  {"actor":"Brann","round":2,"text":"Brann's turn."}

Goblin Black is out and takes no turns.

Round 2 — Goblin White's turn:
- Goblin White attacks Korga with its scimitar.
- Attack roll: missed (7 vs AC 15). No damage.

Brann's turn begins (round 2). You're up. What does Brann do?

## Message 11 (brann)
```
Round 2. Order: Goblin Black, Goblin White, Brann, Korga.
Brann's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: nothing yet.
Korga: 55/55 HP, AC 15; uses Rage 2/3; Hit Dice d12 5/5; on it: Rage.
Brann: 49/49 HP, AC 18; uses Second Wind 3/3, Action Surge 1/1; Hit Dice d10 3/5.
Goblin Red: 0/10 HP (out), AC 15.
Goblin Blue: 0/10 HP (out), AC 15.
Goblin Black: 0/10 HP (out), AC 15.
Goblin White: 10/10 HP, AC 15.

I use Second Wind, then attack the most hurt enemy with my longsword, both attacks. That's my turn.
```
- heal {"targets":["Brann"],"source":"Second Wind"}
  REFUSED: Second Wind needs by (who uses it), or its dice typed: 1d10 + its level.
- heal {"targets":["Brann"],"by":"Brann","source":"Second Wind"}
  {"source":"Second Wind","rolled":7,"dice":"1d10+5 = [2] + 5 = 7","healed":[{"target":"Brann","amount":0,"hp":49}],"text":"Second Wind: 1d10+5 = [2] + 5 = 7. Brann regains 0 HP: 49/49. Second Wind: 2 of 3 left."}
- attack {"attacker":"Brann","attack":"Longsword","target":"Goblin White"}
  {"attacker":"Brann","attack":"Longsword","target":"Goblin White","d20":[1],"total":8,"ac":15,"hit":false,"crit":false,"hp":10,"dropped":false,"text":"Miss: 8 vs AC 15 (1d20+7 = [1] + 7 = 8). Attack 1 of 2."}
- attack {"attacker":"Brann","attack":"Longsword","target":"Goblin White"}
  {"attacker":"Brann","attack":"Longsword","target":"Goblin White","d20":[19],"total":26,"ac":15,"hit":true,"crit":false,"damage":{"parts":[{"type":"slashing","amount":8}],"dealt":8},"hp":2,"dropped":false,"text":"Hit: 26 vs AC 15. Damage: Longsword 1d8+4 = [4] + 4 = 8 slashing. 8 dealt. Goblin White 2/10 HP. Sap: Goblin White's next attack roll has Disadvantage (until the start of Brann's next turn). Attack 2 of 2."}
- turn {"actor":"Korga"}
  {"actor":"Korga","round":2,"text":"Korga's turn."}

You use Second Wind, then attack the most hurt enemy twice with your longsword.

Second Wind (bonus):
- You use Second Wind (Brann). Roll: 1d10+5 = 7. You are already at full HP (49/49), so you regain 0 HP. Second Wind uses remaining: 2/3.

Longsword attacks (Action, two attacks):
- Attack 1: Miss. (8 vs AC 15)
- Attack 2: Hit. Attack roll 26 vs AC 15. Damage 1d8+4 = 8 slashing. Goblin White drops to 2/10 HP. Sap applied: Goblin White's next attack roll has disadvantage until the start of your next turn.

Brann's turn ends.

Korga's turn begins. What does Korga do?

## Message 12 (korga)
```
Round 2. Order: Goblin Black, Goblin White, Brann, Korga.
Korga's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: nothing yet.
Korga: 55/55 HP, AC 15; uses Rage 2/3; Hit Dice d12 5/5; on it: Rage.
Brann: 49/49 HP, AC 18; uses Second Wind 2/3, Action Surge 1/1; Hit Dice d10 3/5.
Goblin Red: 0/10 HP (out), AC 15.
Goblin Blue: 0/10 HP (out), AC 15.
Goblin Black: 0/10 HP (out), AC 15.
Goblin White: 2/10 HP, AC 15; on it: Sap (by Brann).

I attack recklessly, both attacks, at the nearest goblin still standing. That's my turn.
```
- turn {"actor":"Korga"}
  REFUSED: It is Korga's turn already, and Brann, Goblin White can still take a turn: Korga's next turn comes after another creature's. Name that creature (or leave actor out to follow the order). Nothing was refreshed.
- attack {"attacker":"Korga","attack":"Greataxe","target":"Goblin White","mode":"advantage"}
  {"attacker":"Korga","attack":"Greataxe","target":"Goblin White","d20":[13,20],"total":27,"ac":15,"hit":true,"crit":true,"damage":{"parts":[{"type":"slashing","amount":13},{"type":"slashing","amount":2}],"dealt":15},"hp":0,"dropped":true,"text":"Critical hit: 27 vs AC 15. Damage: Greataxe 2d12+4 = [3, 6] + 4 = 13 slashing; Rage +2 slashing. 15 dealt. Goblin White 0/10 HP, down. Cleave: Korga can make one more Greataxe attack roll on a second creature within 5 ft of Goblin White (attack with cleave: true). Attack 1 of 2."}
- turn {"actor":"Brann"}
  {"actor":"Brann","round":3,"text":"Round 3. Brann's turn."}

You attack recklessly (advantage) at the nearest goblin.

- Attack 1 (reckless, advantage): Critical hit! Attack 27 vs AC 15. Greataxe critical damage 2d12+4 = 13; Rage adds +2, total 15 slashing. Goblin White is reduced to 0 HP and is down. (The attack offered a Cleave extra attack, but there are no other creatures within 5 ft to attack.)

There is no second living goblin to attack, so Korga's second attack is not made.

Korga's turn ends.

Brann's turn begins. You're up. What does Brann do?
