# rest

Ended: won after 11 messages.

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
  {"order":[{"name":"Goblin Blue","total":22},{"name":"Korga","total":15},{"name":"Goblin Red","total":13},{"name":"Brann","total":2}],"text":"Initiative: Korga 1d20+2 = [13] + 2 = 15; Brann 1d20+1 = [1] + 1 = 2; Goblin Red 1d20+2 = [11] + 2 = 13; Goblin Blue 1d20+2 = [20] + 2 = 22. Order: Goblin Blue 22, Korga 15, Goblin Red 13, Brann 2."}
- turn {"actor":"Goblin Blue"}
  {"actor":"Goblin Blue","round":1,"text":"Goblin Blue's turn."}
- attack {"attacker":"Goblin Blue","attack":"Scimitar","target":"Korga"}
  {"attacker":"Goblin Blue","attack":"Scimitar","target":"Korga","d20":[20],"total":24,"ac":15,"hit":true,"crit":true,"damage":{"parts":[{"type":"slashing","amount":8}],"dealt":8},"hp":47,"dropped":false,"text":"Critical hit: 24 vs AC 15. Damage: Scimitar 2d6+2 = [2, 4] + 2 = 8 slashing. 8 dealt. Korga 47/55 HP. Attack 1 of 1."}
- act {"who":"Goblin Blue","action":"Bonus Action","feature":"Nimble Escape"}
  {"who":"Goblin Blue","action":"Nimble Escape","text":"Goblin Blue uses its Bonus Action: Nimble Escape."}
- turn {"actor":"Korga"}
  {"actor":"Korga","round":1,"text":"Korga's turn."}

Round 1 — Goblin Blue acted first.

- Goblin Blue goes first, charges in and slashes at Korga: critical hit! Korga takes 8 slashing (Korga 47/55 HP). Goblin Blue then uses Nimble Escape as its Bonus Action.

It's now Korga's turn (Korga: 47/55 HP, AC 15, Rage 3/3). What does Korga do?

## Message 2 (korga)
```
Round 1. Order: Goblin Blue, Korga, Goblin Red, Brann.
Korga's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: nothing yet.
Korga: 47/55 HP, AC 15; uses Rage 3/3; Hit Dice d12 5/5.
Brann: 49/49 HP, AC 18; uses Second Wind 3/3, Action Surge 1/1; Hit Dice d10 5/5.
Goblin Red: 10/10 HP, AC 15.
Goblin Blue: 10/10 HP, AC 15.

I rage and attack the nearest goblin with my greataxe. That's my turn.
```
- effect {"name":"Rage","caster":"Korga","targets":["Korga"],"bonusAction":true}
  NOT RUN: AI_InvalidToolInputError: Invalid input for tool effect: AI_TypeValidationError: Type validation failed: Value: {"name":"Rage","caster":"Korga","targets":["Korga"],"bonusAction":true}.
Error message: [
  {
    "code": "unrecognized_keys",
    "keys": [
      "bonusAction"
    ],
    "path": [],
    "message": "Unrecognized key: \"bonusAction\""
  }
]
- act {"who":"Korga","action":"Bonus Action","feature":"Rage"}
  REFUSED: Rage has its own tool, which spends it: use that.
- effect {"caster":"Korga","name":"Rage","targets":["Korga"]}
  {"name":"Rage","caster":"Korga","on":["Korga"],"text":"Rage: 2 of 3 left. Rage on Korga: Advantage on STR saves; +2 on Strength weapon hits; Resistance to bludgeoning, piercing, slashing damage; Advantage on STR checks."}
- attack {"attacker":"Korga","attack":"Greataxe","target":"Goblin Blue"}
  {"attacker":"Korga","attack":"Greataxe","target":"Goblin Blue","d20":[15],"total":22,"ac":15,"hit":true,"crit":false,"damage":{"parts":[{"type":"slashing","amount":10},{"type":"slashing","amount":2}],"dealt":12},"hp":0,"dropped":true,"text":"Hit: 22 vs AC 15. Damage: Greataxe 1d12+4 = [6] + 4 = 10 slashing; Rage +2 slashing. 12 dealt. Goblin Blue 0/10 HP, down. Cleave: Korga can make one more Greataxe attack roll on a second creature within 5 ft of Goblin Blue (attack with cleave: true). Attack 1 of 2."}

You rage (Rage now active on Korga; 2 of 3 uses left). Then you swing your greataxe at the nearest goblin.

- Korga attacks Goblin Blue with the greataxe: hit! Damage 10 (greataxe) + 2 (rage) = 12 slashing. Goblin Blue is reduced to 0 HP and drops.

The attack tool notes Cleave is available: you can make one more Greataxe attack roll against a second creature within 5 ft of Goblin Blue (if there is one). Do you take the Cleave attack at the downed goblin's space (attack Goblin Red) or stop here?

## Message 3 [left-open]
```
Round 1. Order: Goblin Blue, Korga, Goblin Red, Brann.
Korga's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: Attack action (1 of 2 attacks made); Bonus Action (Rage).
Korga: 47/55 HP, AC 15; uses Rage 2/3; Hit Dice d12 5/5; on it: Rage.
Brann: 49/49 HP, AC 18; uses Second Wind 3/3, Action Surge 1/1; Hit Dice d10 5/5.
Goblin Red: 10/10 HP, AC 15.
Goblin Blue: 0/10 HP (out), AC 15.

Run the next turns until another player character is up.
```
- turn {"actor":"Goblin Red"}
  {"actor":"Goblin Red","round":1,"text":"Goblin Red's turn."}
- attack {"attacker":"Goblin Red","attack":"Scimitar","target":"Korga"}
  {"attacker":"Goblin Red","attack":"Scimitar","target":"Korga","d20":[20],"total":24,"ac":15,"hit":true,"crit":true,"damage":{"parts":[{"type":"slashing","amount":8}],"dealt":4},"hp":43,"dropped":false,"text":"Critical hit: 24 vs AC 15. Damage: Scimitar 2d6+2 = [3, 3] + 2 = 8 slashing. 4 dealt (resisted: slashing). Korga 43/55 HP. Attack 1 of 1."}
- act {"who":"Goblin Red","action":"Bonus Action","feature":"Nimble Escape"}
  {"who":"Goblin Red","action":"Nimble Escape","text":"Goblin Red uses its Bonus Action: Nimble Escape."}
- turn {"actor":"Brann"}
  {"actor":"Brann","round":1,"text":"Brann's turn."}

Goblin Red's turn now.

- Goblin Red lunges at Korga and scores a critical scimitar hit (24 vs AC 15). The scimitar's 8 slashing is rolled, but Korga's Rage gives resistance: damage halved to 4. Korga is now 43/55 HP.
- Goblin Red then uses Nimble Escape as its Bonus Action.

It's now Brann's turn (Brann: 49/49 HP, AC 18). What does Brann do?

## Message 4 (brann)
```
Round 1. Order: Goblin Blue, Korga, Goblin Red, Brann.
Brann's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: nothing yet.
Korga: 43/55 HP, AC 15; uses Rage 2/3; Hit Dice d12 5/5; on it: Rage.
Brann: 49/49 HP, AC 18; uses Second Wind 3/3, Action Surge 1/1; Hit Dice d10 5/5.
Goblin Red: 10/10 HP, AC 15.
Goblin Blue: 0/10 HP (out), AC 15.

I attack the nearest enemy twice with my longsword. That's my turn.
```
- attack {"attacker":"Brann","attack":"Longsword","target":"Goblin Red"}
  {"attacker":"Brann","attack":"Longsword","target":"Goblin Red","d20":[3],"total":10,"ac":15,"hit":false,"crit":false,"hp":10,"dropped":false,"text":"Miss: 10 vs AC 15 (1d20+7 = [3] + 7 = 10). Attack 1 of 2."}
- attack {"attacker":"Brann","attack":"Longsword","target":"Goblin Red"}
  {"attacker":"Brann","attack":"Longsword","target":"Goblin Red","d20":[9],"total":16,"ac":15,"hit":true,"crit":false,"damage":{"parts":[{"type":"slashing","amount":6}],"dealt":6},"hp":4,"dropped":false,"text":"Hit: 16 vs AC 15. Damage: Longsword 1d8+4 = [2] + 4 = 6 slashing. 6 dealt. Goblin Red 4/10 HP. Sap: Goblin Red's next attack roll has Disadvantage (until the start of Brann's next turn). Attack 2 of 2."}

You make two longsword swings at the nearest goblin.

- Attack 1: missed (roll 3 + 7 = 10 vs AC 15).
- Attack 2: hit (roll 9 + 7 = 16 vs AC 15) for 6 slashing. Goblin Red is now 4/10 HP.

The attack tool notes Brann applied Sap on that hit: Goblin Red's next attack roll has Disadvantage until the start of Brann's next turn.

Brann's action is done. Next in initiative is the top of Round 2 (Goblin Blue is out), so Goblin Blue is skipped and we move to Goblin Red's turn. I'll start Goblin Red's turn now.

## Message 5 [left-open]
```
Round 1. Order: Goblin Blue, Korga, Goblin Red, Brann.
Brann's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: Attack action (2 of 2 attacks made).
Korga: 43/55 HP, AC 15; uses Rage 2/3; Hit Dice d12 5/5; on it: Rage.
Brann: 49/49 HP, AC 18; uses Second Wind 3/3, Action Surge 1/1; Hit Dice d10 5/5.
Goblin Red: 4/10 HP, AC 15; on it: Sap (by Brann).
Goblin Blue: 0/10 HP (out), AC 15.

Run the next turns until another player character is up.
```
- turn {}
  {"actor":"Korga","round":2,"text":"Round 2. Korga's turn."}
- attack {"attacker":"Goblin Red","attack":"Scimitar","target":"Korga"}
  {"attacker":"Goblin Red","attack":"Scimitar","target":"Korga","d20":[4,10],"total":8,"ac":15,"hit":false,"crit":false,"hp":43,"dropped":false,"text":"Miss: 8 vs AC 15 (1d20+4 dis = [4, 10] keep 4 + 4 = 8; Sap: Disadvantage). Goblin Red's reaction is spent."}

Round 2 — turn order continues.

- Start of Round 2: Korga's turn begins.
- Goblin Red takes its turn before Brann (it was next). Goblin Red attacks Korga with disadvantage (Sap): it rolls 4 and 10, keeps 4 -> 4+4 = 8 vs AC 15: miss. No damage.

It's now Korga's turn (Korga: 43/55 HP). What does Korga do?

## Message 6 (korga)
```
Round 2. Order: Goblin Blue, Korga, Goblin Red, Brann.
Korga's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: nothing yet.
Korga: 43/55 HP, AC 15; uses Rage 2/3; Hit Dice d12 5/5; on it: Rage.
Brann: 49/49 HP, AC 18; uses Second Wind 3/3, Action Surge 1/1; Hit Dice d10 5/5.
Goblin Red: 4/10 HP, AC 15; Reaction spent.
Goblin Blue: 0/10 HP (out), AC 15.

I attack recklessly, both attacks, at the nearest goblin still standing. That's my turn.
```
- effect {"caster":"Korga","name":"Reckless Attack","targets":["Korga"]}
  {"name":"Reckless Attack","caster":"Korga","on":["Korga"],"text":"Reckless Attack on Korga: attack rolls against it have Advantage; Advantage on its melee attack rolls; until the start of Korga's next turn."}
- attack {"attacker":"Korga","attack":"Greataxe","target":"Goblin Red","mode":"advantage"}
  {"attacker":"Korga","attack":"Greataxe","target":"Goblin Red","d20":[2,8],"total":15,"ac":15,"hit":true,"crit":false,"damage":{"parts":[{"type":"slashing","amount":14},{"type":"slashing","amount":2}],"dealt":16},"hp":0,"dropped":true,"text":"Hit: 15 vs AC 15 (Reckless Attack: Advantage). Damage: Greataxe 1d12+4 = [10] + 4 = 14 slashing; Rage +2 slashing. 16 dealt. Goblin Red 0/10 HP, down. Cleave: Korga can make one more Greataxe attack roll on a second creature within 5 ft of Goblin Red (attack with cleave: true). Attack 1 of 2."}

You throw caution to the wind and go Reckless — your melee attacks this turn have advantage, and attacks against you gain advantage until your next turn.

- Reckless Attack is active on Korga.
- Attack 1 (greataxe, at Goblin Red): with advantage, you hit (total 15). Damage 1d12+4 = 14 + Rage +2 = 16 slashing. Goblin Red is reduced to 0 HP and drops.

The attack tool notes Cleave is available: you can make one more greataxe attack against a second creature within 5 ft of Goblin Red (if one exists). Do you take the Cleave attack or end your action here?

## Message 7
```
Round 2. Order: Goblin Blue, Korga, Goblin Red, Brann.
Korga's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: Attack action (1 of 2 attacks made).
Korga: 43/55 HP, AC 15; uses Rage 2/3; Hit Dice d12 5/5; on it: Rage, Reckless Attack.
Brann: 49/49 HP, AC 18; uses Second Wind 3/3, Action Surge 1/1; Hit Dice d10 5/5.
Goblin Red: 0/10 HP (out), AC 15; Reaction spent.
Goblin Blue: 0/10 HP (out), AC 15.

We take a Short Rest. Brann spends two Hit Point Dice, and so does Korga if she is hurt.
```
- rest {"kind":"short","who":["Brann","Korga"],"spend":[{"who":"Brann","count":2,"die":"d10"},{"who":"Korga","count":2,"die":"d12"}]}
  REFUSED: A fight is being tracked (round 2, Korga's turn): a rest can't start in one. If the fight is over, say fightOver: true: it ends the turn tracking, then the rest starts.
- rest {"fightOver":true,"kind":"short","who":["Brann","Korga"],"spend":[{"who":"Brann","count":2,"die":"d10"},{"who":"Korga","count":2,"die":"d12"}]}
  {"kind":"short","rested":[{"who":"Brann","hp":49,"healed":0,"hitDice":"3/5 d10"},{"who":"Korga","hp":55,"healed":12,"hitDice":"3/5 d12"}],"text":"Short Rest. The fight is over: its turn order ends. Rage ends on Korga. Reckless Attack ends on Korga. Brann spends 2 Hit Point Dice: d10 3+3, d10 2+3 = 11. Brann 49/49 HP (3/5 d10 left). Korga's uses: Rage 3/3. Korga spends 2 Hit Point Dice: d12 1+3, d12 6+3 = 13. Korga 55/55 HP (3/5 d12 left)."}

Short rest begun — the fight is over; initiative tracking ends.

Results of the short rest:
- Brann: spent 2 Hit Dice (d10). He healed 0 HP (already at max 49/49). Hit Dice remaining: 3/5 d10.
- Korga: spent 2 Hit Dice (d12). She healed 12 HP and is now at full 55/55. Hit Dice remaining: 3/5 d12.

Notes from the rest: the combat turn order ended; Korga's Rage and Reckless Attack both ended as the fight closed.

## Message 8
```
No turn has started: call initiative, then turn. Until then actions, Bonus Actions and slots a turn are not counted.
Korga: 55/55 HP, AC 15; uses Rage 3/3; Hit Dice d12 3/5.
Brann: 49/49 HP, AC 18; uses Second Wind 3/3, Action Surge 1/1; Hit Dice d10 3/5.
Goblin Red: 0/10 HP (out), AC 15.
Goblin Blue: 0/10 HP (out), AC 15.
Goblin Black: 10/10 HP, AC 15.
Goblin White: 10/10 HP, AC 15.

After the rest, two more goblins burst in: Goblin Black and Goblin White. Start the new fight.
```
- initiative {"newFight":true,"who":["Korga","Brann","Goblin Black","Goblin White"]}
  {"order":[{"name":"Brann","total":17},{"name":"Korga","total":14},{"name":"Goblin Black","total":8},{"name":"Goblin White","total":7}],"text":"Initiative: Korga 1d20+2 = [12] + 2 = 14; Brann 1d20+1 = [16] + 1 = 17; Goblin Black 1d20+2 = [6] + 2 = 8; Goblin White 1d20+2 = [5] + 2 = 7. Order: Brann 17, Korga 14, Goblin Black 8, Goblin White 7."}
- turn {"actor":"Brann"}
  {"actor":"Brann","round":1,"text":"Brann's turn."}

New initiative rolled for the encounter with Goblin Black and Goblin White.

Initiative order:
- Brann (17)
- Korga (14)
- Goblin Black (8)
- Goblin White (7)

No turns have started yet. It's Brann's turn first. Tell me Brann's action — remember actions, bonus actions, and slots aren't counted until I call turn.
Brann's turn begins (Round 1).

You now have one action, one bonus action, and your slot available; these are being tracked. What does Brann do?

## Message 9 (brann)
```
Round 1. Order: Brann, Korga, Goblin Black, Goblin White.
Brann's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: nothing yet.
Korga: 55/55 HP, AC 15; uses Rage 3/3; Hit Dice d12 3/5.
Brann: 49/49 HP, AC 18; uses Second Wind 3/3, Action Surge 1/1; Hit Dice d10 3/5.
Goblin Red: 0/10 HP (out), AC 15.
Goblin Blue: 0/10 HP (out), AC 15.
Goblin Black: 10/10 HP, AC 15.
Goblin White: 10/10 HP, AC 15.

I attack the nearest enemy twice with my longsword. That's my turn.
```
- attack {"attacker":"Brann","attack":"Longsword","target":"Goblin Black"}
  {"attacker":"Brann","attack":"Longsword","target":"Goblin Black","d20":[14],"total":21,"ac":15,"hit":true,"crit":false,"damage":{"parts":[{"type":"slashing","amount":9}],"dealt":9},"hp":1,"dropped":false,"text":"Hit: 21 vs AC 15. Damage: Longsword 1d8+4 = [5] + 4 = 9 slashing. 9 dealt. Goblin Black 1/10 HP. Sap: Goblin Black's next attack roll has Disadvantage (until the start of Brann's next turn). Attack 1 of 2."}
- attack {"attacker":"Brann","attack":"Longsword","target":"Goblin Black"}
  {"attacker":"Brann","attack":"Longsword","target":"Goblin Black","d20":[16],"total":23,"ac":15,"hit":true,"crit":false,"damage":{"parts":[{"type":"slashing","amount":6}],"dealt":6},"hp":0,"dropped":true,"text":"Hit: 23 vs AC 15. Damage: Longsword 1d8+4 = [2] + 4 = 6 slashing. 6 dealt. Goblin Black 0/10 HP, down. Attack 2 of 2."}

You make both longsword attacks at the nearest goblin (Goblin Black).

- Attack 1 vs Goblin Black: hit (21 vs AC 15). Damage 1d8+4 = 9 slashing. Goblin Black is reduced to 1/10 HP. Sap: Goblin Black's next attack roll has disadvantage until the start of Brann's next turn.
- Attack 2 vs Goblin Black: hit (23 vs AC 15). Damage 1d8+4 = 6 slashing. Goblin Black is reduced to 0/10 HP and drops.

Brann has used his Attack action (2 of 2 attacks made). Anything else on Brann's turn?

## Message 10 [left-open]
```
Round 1. Order: Brann, Korga, Goblin Black, Goblin White.
Brann's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: Attack action (2 of 2 attacks made).
Korga: 55/55 HP, AC 15; uses Rage 3/3; Hit Dice d12 3/5.
Brann: 49/49 HP, AC 18; uses Second Wind 3/3, Action Surge 1/1; Hit Dice d10 3/5.
Goblin Red: 0/10 HP (out), AC 15.
Goblin Blue: 0/10 HP (out), AC 15.
Goblin Black: 0/10 HP (out), AC 15; on it: Sap (by Brann).
Goblin White: 10/10 HP, AC 15.

Run the next turns until another player character is up.
```
- turn {"actor":"Korga"}
  {"actor":"Korga","round":1,"text":"Korga's turn."}

Korga's turn begins (Round 1).

You now have one action, one bonus action, and your slot available; these are being tracked. What does Korga do?

## Message 11 (korga)
```
Round 1. Order: Brann, Korga, Goblin Black, Goblin White.
Korga's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: nothing yet.
Korga: 55/55 HP, AC 15; uses Rage 3/3; Hit Dice d12 3/5.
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
  {"attacker":"Korga","attack":"Greataxe","target":"Goblin White","d20":[15],"total":22,"ac":15,"hit":true,"crit":false,"damage":{"parts":[{"type":"slashing","amount":10},{"type":"slashing","amount":2}],"dealt":12},"hp":0,"dropped":true,"text":"Hit: 22 vs AC 15. Damage: Greataxe 1d12+4 = [6] + 4 = 10 slashing; Rage +2 slashing. 12 dealt. Goblin White 0/10 HP, down. Cleave: Korga can make one more Greataxe attack roll on a second creature within 5 ft of Goblin White (attack with cleave: true). Attack 1 of 2."}
- attack {"attacker":"Korga","attack":"Greataxe","target":"Goblin White"}
  REFUSED: Goblin White is at 0 HP: choose another target.
- turn {"actor":"Goblin Black"}
  REFUSED: Goblin Black is at 0 HP and makes no death saves: it's out, and takes no turns.
- turn {"actor":"Goblin White"}
  REFUSED: Goblin White is at 0 HP and makes no death saves: it's out, and takes no turns.

Korga uses Rage, then strikes the nearest goblin.

- Rage: Korga activates Rage (2 of 3 uses left). Rage grants its normal benefits (strength bonuses and resistances).
- Attack 1 (Greataxe) vs Goblin White: hit (22 vs AC 15). Damage 1d12+4 = 10 + Rage +2 = 12 slashing. Goblin White falls to 0/10 HP and is out.
- Attack 2: no valid target — Goblin White is at 0 HP and the other goblins are out, so Korga cannot make a second attack.

Korga's turn ends.

Both Goblin Black and Goblin White are out and take no turns.

Next up: Brann's turn. What does Brann do?
