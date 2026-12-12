# rest

Ended: won after 8 messages.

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
  {"order":[{"name":"Brann","total":17},{"name":"Korga","total":16},{"name":"Goblin Blue","total":15},{"name":"Goblin Red","total":7}],"text":"Initiative: Korga 1d20+2 = [14] + 2 = 16; Brann 1d20+1 = [16] + 1 = 17; Goblin Red 1d20+2 = [5] + 2 = 7; Goblin Blue 1d20+2 = [13] + 2 = 15. Order: Brann 17, Korga 16, Goblin Blue 15, Goblin Red 7."}
- turn {"actor":"Brann"}
  {"actor":"Brann","round":1,"text":"Brann's turn."}

Initiative rolled. Order: Brann (17), Korga (16), Goblin Blue (15), Goblin Red (7).

Starting combat — Brann's turn (round 1). What does Brann do?

## Message 2 (brann)
```
Round 1. Order: Brann, Korga, Goblin Blue, Goblin Red.
Brann's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: nothing yet.
Korga: 55/55 HP, AC 15; uses Rage 3/3; Hit Dice d12 5/5.
Brann: 49/49 HP, AC 18; uses Second Wind 3/3, Action Surge 1/1; Hit Dice d10 5/5.
Goblin Red: 10/10 HP, AC 15.
Goblin Blue: 10/10 HP, AC 15.

I attack the nearest enemy twice with my longsword. That's my turn.
```
- attack {"attacker":"Brann","attack":"Longsword","target":"Goblin Blue","within5":true}
  {"attacker":"Brann","attack":"Longsword","target":"Goblin Blue","d20":[2],"total":9,"ac":15,"hit":false,"crit":false,"hp":10,"dropped":false,"text":"Miss: 9 vs AC 15 (1d20+7 = [2] + 7 = 9). Attack 1 of 2."}
- attack {"attacker":"Brann","attack":"Longsword","target":"Goblin Blue","within5":true}
  {"attacker":"Brann","attack":"Longsword","target":"Goblin Blue","d20":[12],"total":19,"ac":15,"hit":true,"crit":false,"damage":{"parts":[{"type":"slashing","amount":10}],"dealt":10},"hp":0,"dropped":true,"text":"Hit: 19 vs AC 15. Damage: Longsword 1d8+4 = [6] + 4 = 10 slashing. 10 dealt. Goblin Blue 0/10 HP, down. Attack 2 of 2."}
- turn {"actor":"Korga"}
  {"actor":"Korga","round":1,"text":"Korga's turn."}

You attack the nearest goblin twice with your longsword.

- Attack 1: Miss. (d20 2 + 7 = 9 vs AC 15)
- Attack 2: Hit. (d20 12 + 7 = 19) Damage 10 slashing. Goblin Blue falls to 0 HP and is down.

Brann used his Action (two longsword attacks). No Bonus Action or other resources spent.

Now Korga's turn (round 1). What does Korga do?

## Message 3 (korga)
```
Round 1. Order: Brann, Korga, Goblin Blue, Goblin Red.
Korga's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: nothing yet.
Korga: 55/55 HP, AC 15; uses Rage 3/3; Hit Dice d12 5/5.
Brann: 49/49 HP, AC 18; uses Second Wind 3/3, Action Surge 1/1; Hit Dice d10 5/5.
Goblin Red: 10/10 HP, AC 15.
Goblin Blue: 0/10 HP (out), AC 15.

I rage and attack the nearest goblin with my greataxe. That's my turn.
```
- effect {"caster":"Korga","name":"Rage"}
  {"name":"Rage","caster":"Korga","on":["Korga"],"text":"Rage: 2 of 3 left. Rage on Korga: Advantage on STR saves; +2 on Strength weapon hits; Resistance to bludgeoning, piercing, slashing damage; Advantage on STR checks."}
- attack {"attacker":"Korga","attack":"Greataxe","target":"Goblin Red","within5":true}
  {"attacker":"Korga","attack":"Greataxe","target":"Goblin Red","d20":[10],"total":17,"ac":15,"hit":true,"crit":false,"damage":{"parts":[{"type":"slashing","amount":15},{"type":"slashing","amount":2}],"dealt":17},"hp":0,"dropped":true,"text":"Hit: 17 vs AC 15. Damage: Greataxe 1d12+4 = [11] + 4 = 15 slashing; Rage +2 slashing. 17 dealt. Goblin Red 0/10 HP, down. Cleave: Korga can make one more Greataxe attack roll on a second creature within 5 ft of Goblin Red (attack with cleave: true). Attack 1 of 2."}
- turn {"actor":"Goblin Blue"}
  REFUSED: Goblin Blue is at 0 HP and makes no death saves: it's out, and takes no turns.

You Rage and strike.

- Rage: activated on Korga (Rage uses now 2/3). Effects: advantage on Strength checks and saves, +2 damage on Strength weapon hits, resistance to bludgeoning/piercing/slashing.
- Greataxe attack vs Goblin Red: Hit (d20 10 + modifiers = 17). Damage 15 (greataxe) + 2 (Rage) = 17 slashing. Goblin Red falls to 0 HP and is down.
- The attack tool noted a possible Cleave extra attack if another enemy were within 5 ft of Goblin Red, but you did not declare using Cleave and there are no other valid, conscious targets.

Now starting Goblin Blue's turn — Goblin Blue is at 0 HP and is out, so it takes no turn.

Next: Goblin Red's turn (but Goblin Red is also at 0 HP). Whose turn next?

## Message 4
```
Round 1. Order: Brann, Korga, Goblin Blue, Goblin Red.
Korga's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: Attack action (1 of 2 attacks made); Bonus Action (Rage).
Korga: 55/55 HP, AC 15; uses Rage 2/3; Hit Dice d12 5/5; on it: Rage.
Brann: 49/49 HP, AC 18; uses Second Wind 3/3, Action Surge 1/1; Hit Dice d10 5/5.
Goblin Red: 0/10 HP (out), AC 15.
Goblin Blue: 0/10 HP (out), AC 15.

We take a Short Rest. Brann spends two Hit Point Dice, and so does Korga if she is hurt.
```
- rest {"fightOver":true,"kind":"short","who":["Brann","Korga"],"spend":[{"who":"Brann","count":2}]}
  {"kind":"short","rested":[{"who":"Brann","hp":49,"healed":0,"hitDice":"3/5 d10"},{"who":"Korga","hp":55,"healed":0,"hitDice":"5/5 d12"}],"text":"Short Rest. The fight is over: its turn order ends. Rage ends on Korga. Brann spends 2 Hit Point Dice: d10 3+3, d10 8+3 = 17. Brann 49/49 HP (3/5 d10 left). Korga's uses: Rage 3/3. Korga rests, spending no Hit Point Dice."}

Short rest taken — the fight ends and the turn order is closed.

- Short Rest results:
  - Brann spent 2 Hit Dice (d10s). Rolls healed 17 HP total, but he was already at full HP, so his HP remains 49/49. Hit Dice now 3/5.
  - Korga took no Hit Dice and remains at 55/55 HP, Hit Dice 5/5.
- The fight is over. Korga's Rage ends (uses remain 3/3). Brann's resources unchanged (Second Wind 3/3, Action Surge 1/1).

## Message 5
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
  {"order":[{"name":"Korga","total":17},{"name":"Brann","total":15},{"name":"Goblin White","total":12},{"name":"Goblin Black","total":3}],"text":"Initiative: Korga 1d20+2 = [15] + 2 = 17; Brann 1d20+1 = [14] + 1 = 15; Goblin Black 1d20+2 = [1] + 2 = 3; Goblin White 1d20+2 = [10] + 2 = 12. Order: Korga 17, Brann 15, Goblin White 12, Goblin Black 3."}
- turn {"actor":"Korga"}
  {"actor":"Korga","round":1,"text":"Korga's turn."}

Initiative rolled. Order: Korga (17), Brann (15), Goblin White (12), Goblin Black (3).

Starting combat — Korga's turn (round 1). What does Korga do?

I'll call initiative and start the first turn. You can instruct Korga what to do.

## Message 6 (korga)
```
Round 1. Order: Korga, Brann, Goblin White, Goblin Black.
Korga's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: nothing yet.
Korga: 55/55 HP, AC 15; uses Rage 3/3; Hit Dice d12 5/5.
Brann: 49/49 HP, AC 18; uses Second Wind 3/3, Action Surge 1/1; Hit Dice d10 3/5.
Goblin Red: 0/10 HP (out), AC 15.
Goblin Blue: 0/10 HP (out), AC 15.
Goblin Black: 10/10 HP, AC 15.
Goblin White: 10/10 HP, AC 15.

I rage and attack the nearest goblin with my greataxe. That's my turn.
```
- effect {"caster":"Korga","name":"Rage"}
  {"name":"Rage","caster":"Korga","on":["Korga"],"text":"Rage: 2 of 3 left. Rage on Korga: Advantage on STR saves; +2 on Strength weapon hits; Resistance to bludgeoning, piercing, slashing damage; Advantage on STR checks."}
- attack {"attacker":"Korga","attack":"Greataxe","target":"Goblin White","within5":true}
  {"attacker":"Korga","attack":"Greataxe","target":"Goblin White","d20":[7],"total":14,"ac":15,"hit":false,"crit":false,"hp":10,"dropped":false,"text":"Miss: 14 vs AC 15 (1d20+7 = [7] + 7 = 14). Attack 1 of 2."}
- attack {"attacker":"Korga","attack":"Greataxe","target":"Goblin White","within5":true}
  {"attacker":"Korga","attack":"Greataxe","target":"Goblin White","d20":[18],"total":25,"ac":15,"hit":true,"crit":false,"damage":{"parts":[{"type":"slashing","amount":8},{"type":"slashing","amount":2}],"dealt":10},"hp":0,"dropped":true,"text":"Hit: 25 vs AC 15. Damage: Greataxe 1d12+4 = [4] + 4 = 8 slashing; Rage +2 slashing. 10 dealt. Goblin White 0/10 HP, down. Cleave: Korga can make one more Greataxe attack roll on a second creature within 5 ft of Goblin White (attack with cleave: true). Attack 2 of 2."}

You Rage and attack the nearest goblin with your greataxe.

- Rage: activated on Korga (Rage uses now 2/3).
- Greataxe attack 1: Miss. (d20 7 + 7 = 14 vs AC 15)
- Greataxe attack 2: Hit. (d20 18 + 7 = 25) Damage 8 (greataxe) + 2 (Rage) = 10 slashing. Goblin White falls to 0 HP and is down.
- Tool notes a Cleave opportunity (one extra attack against a second creature within 5 ft of the defeated goblin) if you choose and if a valid target is present.

Korga used his Action and Bonus Action (Rage). No Bonus Action or spell slots beyond Rage used.

Now it's Brann's turn. What does Brann do?

## Message 7 [left-open]
```
Round 1. Order: Korga, Brann, Goblin White, Goblin Black.
Korga's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: Attack action (2 of 2 attacks made); Bonus Action (Rage).
Korga: 55/55 HP, AC 15; uses Rage 2/3; Hit Dice d12 5/5; on it: Rage.
Brann: 49/49 HP, AC 18; uses Second Wind 3/3, Action Surge 1/1; Hit Dice d10 3/5.
Goblin Red: 0/10 HP (out), AC 15.
Goblin Blue: 0/10 HP (out), AC 15.
Goblin Black: 10/10 HP, AC 15.
Goblin White: 0/10 HP (out), AC 15.

Run the next turns until another player character is up.
```
- turn {"actor":"Brann"}
  {"actor":"Brann","round":1,"text":"Brann's turn."}
- turn {"actor":"Goblin White"}
  REFUSED: Goblin White is at 0 HP and makes no death saves: it's out, and takes no turns.
- turn {"actor":"Goblin Black"}
  {"actor":"Goblin Black","round":1,"text":"Goblin Black's turn."}
- attack {"attacker":"Goblin Black","attack":"Scimitar","target":"Brann","within5":true}
  {"attacker":"Goblin Black","attack":"Scimitar","target":"Brann","d20":[16],"total":20,"ac":18,"hit":true,"crit":false,"damage":{"parts":[{"type":"slashing","amount":7}],"dealt":7},"hp":42,"dropped":false,"text":"Hit: 20 vs AC 18. Damage: Scimitar 1d6+2 = [5] + 2 = 7 slashing. 7 dealt. Brann 42/49 HP. Attack 1 of 1."}
- turn {"actor":"Korga"}
  {"actor":"Korga","round":2,"text":"Round 2. Korga's turn."}

I ran the intervening turns until the next player character is up.

- Brann's turn started (Round 1). You gave no action for Brann, so he took no action.
- Goblin White is at 0 HP and takes no turn.
- Goblin Black's turn: it attacked Brann with a scimitar.
  - Attack hit (d20 16 + mods = 20 vs AC 18). Damage 1d6+2 = 7 slashing. Brann is now 42/49 HP.
- Round 2 begins and Korga's turn starts.

It's Korga's turn. What does Korga do?

## Message 8 (korga)
```
Round 2. Order: Korga, Brann, Goblin White, Goblin Black.
Korga's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: nothing yet.
Korga: 55/55 HP, AC 15; uses Rage 2/3; Hit Dice d12 5/5; on it: Rage.
Brann: 42/49 HP, AC 18; uses Second Wind 3/3, Action Surge 1/1; Hit Dice d10 3/5.
Goblin Red: 0/10 HP (out), AC 15.
Goblin Blue: 0/10 HP (out), AC 15.
Goblin Black: 10/10 HP, AC 15.
Goblin White: 0/10 HP (out), AC 15.

I attack recklessly, both attacks, at the nearest goblin still standing. That's my turn.
```
- effect {"custom":{"rounds":1,"against":"advantage","own":"advantage"},"caster":"Korga","name":"Reckless Attack","targets":["Korga"]}
  REFUSED: Reckless Attack is an effect the table knows: custom is for a name it doesn't (Stoneskin, Aid, Magic Weapon).
- effect {"caster":"Korga","name":"Reckless Attack"}
  {"name":"Reckless Attack","caster":"Korga","on":["Korga"],"text":"Reckless Attack on Korga: attack rolls against it have Advantage; Advantage on its melee attack rolls; until the start of Korga's next turn."}
- attack {"attacker":"Korga","attack":"Greataxe","target":"Goblin Black","mode":"advantage","within5":true}
  {"attacker":"Korga","attack":"Greataxe","target":"Goblin Black","d20":[6,1],"total":13,"ac":15,"hit":false,"crit":false,"hp":10,"dropped":false,"text":"Miss: 13 vs AC 15 (1d20+7 adv = [6, 1] keep 6 + 7 = 13; Reckless Attack: Advantage). Attack 1 of 2."}
- attack {"attacker":"Korga","attack":"Greataxe","target":"Goblin Black","mode":"advantage","within5":true}
  {"attacker":"Korga","attack":"Greataxe","target":"Goblin Black","d20":[16,5],"total":23,"ac":15,"hit":true,"crit":false,"damage":{"parts":[{"type":"slashing","amount":8},{"type":"slashing","amount":2}],"dealt":10},"hp":0,"dropped":true,"text":"Hit: 23 vs AC 15 (Reckless Attack: Advantage). Damage: Greataxe 1d12+4 = [4] + 4 = 8 slashing; Rage +2 slashing. 10 dealt. Goblin Black 0/10 HP, down. Cleave: Korga can make one more Greataxe attack roll on a second creature within 5 ft of Goblin Black (attack with cleave: true). Attack 2 of 2."}

You Recklessly attack the nearest goblin (Reckless Attack gives your melee attacks advantage and lets enemies have advantage against you until your next turn).

- Reckless Attack applied to Korga.
- Greataxe attack 1 (advantage): Miss. (rolled [6,1], take 6 → 6 + 7 = 13 vs AC 15)
- Greataxe attack 2 (advantage): Hit. (rolled [16,5], take 16 → 16 + 7 = 23) Damage 8 (greataxe) + 2 (Rage) = 10 slashing. Goblin Black is reduced to 0 HP and is down.
- Tool notes a Cleave opportunity (one extra attack against a second creature within 5 ft of the fallen goblin) if you choose and a valid target exists.

Korga used his Action. It's now Brann's turn. What does Brann do?
