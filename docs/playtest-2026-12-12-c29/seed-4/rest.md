# rest

Ended: won after 13 messages.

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
  {"order":[{"name":"Korga","total":21},{"name":"Brann","total":8},{"name":"Goblin Red","total":7},{"name":"Goblin Blue","total":4}],"text":"Initiative: Korga 1d20+2 = [19] + 2 = 21; Brann 1d20+1 = [7] + 1 = 8; Goblin Red 1d20+2 = [5] + 2 = 7; Goblin Blue 1d20+2 = [2] + 2 = 4. Order: Korga 21, Brann 8, Goblin Red 7, Goblin Blue 4."}
- turn {"actor":"Korga"}
  {"actor":"Korga","round":1,"text":"Korga's turn."}

Rolls are in — initiative order: Korga (21), Brann (8), Goblin Red (7), Goblin Blue (4).

Korga's turn begins (round 1). You're up first. State: Korga 55/55 HP, AC 15, Rage 3/3. The two goblins (Red and Blue) are each 10/10 HP, AC 15, standing in the tunnel a few feet away, clearly ready to attack.

What does Korga do? (Declare movement, Attack/Spell, Bonus Action, Reaction options if you want to ready, and any Rage or other feature usage.)

## Message 2 (korga)
```
Round 1. Order: Korga, Brann, Goblin Red, Goblin Blue.
Korga's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: nothing yet.
Korga: 55/55 HP, AC 15; uses Rage 3/3; Hit Dice d12 5/5.
Brann: 49/49 HP, AC 18; uses Second Wind 3/3, Action Surge 1/1; Hit Dice d10 5/5.
Goblin Red: 10/10 HP, AC 15.
Goblin Blue: 10/10 HP, AC 15.

I rage and attack the nearest goblin with my greataxe. That's my turn.
```
- effect {"caster":"Korga","name":"Rage"}
  {"name":"Rage","caster":"Korga","on":["Korga"],"text":"Rage: 2 of 3 left. Rage on Korga: Advantage on STR saves; +2 on Strength weapon hits; Resistance to bludgeoning, piercing, slashing damage; Advantage on STR checks."}
- attack {"attacker":"Korga","attack":"Greataxe","target":"Goblin Red"}
  {"attacker":"Korga","attack":"Greataxe","target":"Goblin Red","d20":[5],"total":12,"ac":15,"hit":false,"crit":false,"hp":10,"dropped":false,"text":"Miss: 12 vs AC 15 (1d20+7 = [5] + 7 = 12). Attack 1 of 2."}

Korga uses his Bonus Action to Rage (Rage: 2/3 left). Rage: advantage on STR saves, +2 to Strength weapon hits, and resistance to bludgeoning/piercing/slashing.

Korga attacks Goblin Red with his greataxe and misses. Attack roll 1: 1d20+7 = 12 vs AC 15 — miss.

Korga's turn ends. Next: Brann.

## Message 3 [left-open]
```
Round 1. Order: Korga, Brann, Goblin Red, Goblin Blue.
Korga's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: Attack action (1 of 2 attacks made); Bonus Action (Rage).
Korga: 55/55 HP, AC 15; uses Rage 2/3; Hit Dice d12 5/5; on it: Rage.
Brann: 49/49 HP, AC 18; uses Second Wind 3/3, Action Surge 1/1; Hit Dice d10 5/5.
Goblin Red: 10/10 HP, AC 15.
Goblin Blue: 10/10 HP, AC 15.

Run the next turns until another player character is up.
```
- turn {"actor":"Brann"}
  {"actor":"Brann","round":1,"text":"Brann's turn."}

Brann's turn begins (round 1). It's Brann's turn now.

State: Korga 55/55 HP (Rage 2/3), Brann 49/49 HP, Goblin Red 10/10 HP, Goblin Blue 10/10 HP.

What does Brann do? (Declare movement, Action, Bonus Action, Reaction/readied actions if any.)

## Message 4 (brann)
```
Round 1. Order: Korga, Brann, Goblin Red, Goblin Blue.
Brann's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: nothing yet.
Korga: 55/55 HP, AC 15; uses Rage 2/3; Hit Dice d12 5/5; on it: Rage.
Brann: 49/49 HP, AC 18; uses Second Wind 3/3, Action Surge 1/1; Hit Dice d10 5/5.
Goblin Red: 10/10 HP, AC 15.
Goblin Blue: 10/10 HP, AC 15.

I attack the nearest enemy twice with my longsword. That's my turn.
```
- attack {"attacker":"Brann","attack":"Longsword","target":"Goblin Red"}
  {"attacker":"Brann","attack":"Longsword","target":"Goblin Red","d20":[11],"total":18,"ac":15,"hit":true,"crit":false,"damage":{"parts":[{"type":"slashing","amount":5}],"dealt":5},"hp":5,"dropped":false,"text":"Hit: 18 vs AC 15. Damage: Longsword 1d8+4 = [1] + 4 = 5 slashing. 5 dealt. Goblin Red 5/10 HP. Sap: Goblin Red's next attack roll has Disadvantage (until the start of Brann's next turn). Attack 1 of 2."}
- attack {"attacker":"Brann","attack":"Longsword","target":"Goblin Red"}
  {"attacker":"Brann","attack":"Longsword","target":"Goblin Red","d20":[20],"total":27,"ac":15,"hit":true,"crit":true,"damage":{"parts":[{"type":"slashing","amount":15}],"dealt":15},"hp":0,"dropped":true,"text":"Critical hit: 27 vs AC 15. Damage: Longsword 2d8+4 = [5, 6] + 4 = 15 slashing. 15 dealt. Goblin Red 0/10 HP, down. Attack 2 of 2."}
- turn {"actor":"Goblin Red"}
  REFUSED: Goblin Red is at 0 HP and makes no death saves: it's out, and takes no turns.
- turn {"actor":"Goblin Blue"}
  {"actor":"Goblin Blue","round":1,"text":"Goblin Blue's turn."}
- attack {"attacker":"Goblin Blue","hold":false,"attack":"Scimitar","target":"Korga","reaction":false}
  {"attacker":"Goblin Blue","attack":"Scimitar","target":"Korga","d20":[16],"total":20,"ac":15,"hit":true,"crit":false,"damage":{"parts":[{"type":"slashing","amount":5}],"dealt":2},"hp":53,"dropped":false,"text":"Hit: 20 vs AC 15. Damage: Scimitar 1d6+2 = [3] + 2 = 5 slashing. 2 dealt (resisted: slashing). Korga 53/55 HP. Attack 1 of 1."}
- turn {"actor":"Korga"}
  {"actor":"Korga","round":2,"text":"Round 2. Korga's turn."}

Brann attacks twice and finishes Goblin Red; Goblin Blue strikes back once — then Korga's turn starts.

Summary of what happened:
- Brann (on his turn) attacked Goblin Red twice with his longsword.
  - Attack 1: Hit (18 vs AC 15). Damage 5 slashing. Goblin Red 5/10 HP remaining. (Sap effect: Goblin Red's next attack roll has Disadvantage until the start of Brann's next turn.)
  - Attack 2: Critical hit (20). Damage 15 slashing. Goblin Red falls to 0 HP and is out.
- Goblin Red is at 0 HP and takes no turn.
- Goblin Blue (its turn) attacked Korga with a scimitar:
  - Hit (20 vs AC 15). Scimitar damage 5 slashing, halved to 2 because Korga is raging. Korga now 53/55 HP.

Now it's Korga's turn (start of round 2). Current state:
- Korga: 53/55 HP, AC 15, Rage 2/3 (active).
- Brann: 49/49 HP, AC 18.
- Goblin Red: 0/10 HP (down/out).
- Goblin Blue: 10/10 HP, AC 15.

What does Korga do on round 2? (Declare movement, Attack/Bonus Action, etc.)

## Message 5 (korga)
```
Round 2. Order: Korga, Brann, Goblin Red, Goblin Blue.
Korga's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: nothing yet.
Korga: 53/55 HP, AC 15; uses Rage 2/3; Hit Dice d12 5/5; on it: Rage.
Brann: 49/49 HP, AC 18; uses Second Wind 3/3, Action Surge 1/1; Hit Dice d10 5/5.
Goblin Red: 0/10 HP (out), AC 15; on it: Sap (by Brann).
Goblin Blue: 10/10 HP, AC 15.

I attack recklessly, both attacks, at the nearest goblin still standing. That's my turn.
```
- attack {"attacker":"Korga","attack":"Greataxe","target":"Goblin Blue","mode":"advantage"}
  {"attacker":"Korga","attack":"Greataxe","target":"Goblin Blue","d20":[15,18],"total":25,"ac":15,"hit":true,"crit":false,"damage":{"parts":[{"type":"slashing","amount":11},{"type":"slashing","amount":2}],"dealt":13},"hp":0,"dropped":true,"text":"Hit: 25 vs AC 15. Damage: Greataxe 1d12+4 = [7] + 4 = 11 slashing; Rage +2 slashing. 13 dealt. Goblin Blue 0/10 HP, down. Cleave: Korga can make one more Greataxe attack roll on a second creature within 5 ft of Goblin Blue (attack with cleave: true). Attack 1 of 2."}
- attack {"attacker":"Korga","attack":"Greataxe","target":"Goblin Blue","mode":"advantage"}
  REFUSED: Goblin Blue is at 0 HP: choose another target.
- turn {"actor":"Brann"}
  {"actor":"Brann","round":2,"text":"Brann's turn."}

Korga charges in, fights recklessly.

- Reckless Attack (advantage) — Greataxe vs Goblin Blue:
  - Attack 1 (advantage): Hit 25 vs AC 15. Greataxe 1d12+4 = 11 + Rage +2 = 13 slashing; Goblin Blue falls to 0 HP and is out.
  - Attack 2: No valid living target remains (Goblin Red and Goblin Blue are both at 0 HP), so the second attack cannot be made.

Korga's Rage remains active (2/3). Korga's turn ends.

Brann's turn begins (round 2). What does Brann do?

## Message 6
```
Round 2. Order: Korga, Brann, Goblin Red, Goblin Blue.
Brann's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: nothing yet.
Korga: 53/55 HP, AC 15; uses Rage 2/3; Hit Dice d12 5/5; on it: Rage.
Brann: 49/49 HP, AC 18; uses Second Wind 3/3, Action Surge 1/1; Hit Dice d10 5/5.
Goblin Red: 0/10 HP (out), AC 15.
Goblin Blue: 0/10 HP (out), AC 15.

We take a Short Rest. Brann spends two Hit Point Dice, and so does Korga if she is hurt.
```
- rest {"fightOver":true,"kind":"short","who":["Brann","Korga"],"spend":[{"who":"Brann","count":2},{"who":"Korga","count":2}]}
  {"kind":"short","rested":[{"who":"Brann","hp":49,"healed":0,"hitDice":"3/5 d10"},{"who":"Korga","hp":55,"healed":2,"hitDice":"3/5 d12"}],"text":"Short Rest. The fight is over: its turn order ends. Rage ends on Korga. Brann spends 2 Hit Point Dice: d10 8+3, d10 5+3 = 19. Brann 49/49 HP (3/5 d10 left). Korga's uses: Rage 3/3. Korga spends 2 Hit Point Dice: d12 6+3, d12 9+3 = 21. Korga 55/55 HP (3/5 d12 left)."}

You take a short rest and end the fight (turn order ends).

Rest results:
- Brann spent 2 Hit Dice. Rolls: d10 8+3 and d10 5+3 = 19 total, but Brann was already at full HP, so he heals 0 and ends at 49/49 HP. Hit Dice remaining: 3/5 d10.
- Korga spent 2 Hit Dice. Rolls: d12 6+3 and d12 9+3 = 21 total; Korga heals 2 HP back to full, now 55/55 HP. Hit Dice remaining: 3/5 d12.
- The fight is over; its turn order ends. Korga's Rage ends (now 3/3 uses remaining).

## Message 7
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
  {"order":[{"name":"Korga","total":21},{"name":"Brann","total":21},{"name":"Goblin Black","total":12},{"name":"Goblin White","total":9}],"text":"Initiative: Korga 1d20+2 = [19] + 2 = 21; Brann 1d20+1 = [20] + 1 = 21; Goblin Black 1d20+2 = [10] + 2 = 12; Goblin White 1d20+2 = [7] + 2 = 9. Order: Korga 21, Brann 21, Goblin Black 12, Goblin White 9."}

New fight — initiative rolled.

Initiative order:
1) Korga (21)
2) Brann (21) — same total; Korga goes first per tiebreaker.
3) Goblin Black (12)
4) Goblin White (9)

Korga's turn is up. Track full turn resources now (action, Bonus Action, movement, reactions, and spell slots). Korga: 55/55 HP, Rage 3/3 uses, Hit Dice 3/5. Brann: 49/49 HP, Second Wind 3/3, Action Surge 1/1, Hit Dice 3/5.

What does Korga do? (Declare movement, Action, Bonus Action, etc.)

It's Korga's turn. What does Korga do?

## Message 8
```
Round 1. Order: Korga, Brann, Goblin Black, Goblin White.
No turn has started: call initiative, then turn. Until then actions, Bonus Actions and slots a turn are not counted.
Korga: 55/55 HP, AC 15; uses Rage 3/3; Hit Dice d12 3/5.
Brann: 49/49 HP, AC 18; uses Second Wind 3/3, Action Surge 1/1; Hit Dice d10 3/5.
Goblin Red: 0/10 HP (out), AC 15.
Goblin Blue: 0/10 HP (out), AC 15.
Goblin Black: 10/10 HP, AC 15.
Goblin White: 10/10 HP, AC 15.

Start the first turn.
```
- turn {"actor":"Korga"}
  {"actor":"Korga","round":1,"text":"Korga's turn."}

Korga's turn begins (Round 1).

State recap:
- Korga: 55/55 HP, AC 15, Rage 3/3 uses, Hit Dice 3/5. Full action, Bonus Action and movement available.
- Brann: 49/49 HP, AC 18, Second Wind 3/3, Action Surge 1/1, Hit Dice 3/5.
- Goblin Black: 10/10 HP, AC 15.
- Goblin White: 10/10 HP, AC 15.
- Goblin Red & Blue: out.

What does Korga do on her turn? (Declare movement, Action, Bonus Action, etc.)

## Message 9 (korga)
```
Round 1. Order: Korga, Brann, Goblin Black, Goblin White.
Korga's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: nothing yet.
Korga: 55/55 HP, AC 15; uses Rage 3/3; Hit Dice d12 3/5.
Brann: 49/49 HP, AC 18; uses Second Wind 3/3, Action Surge 1/1; Hit Dice d10 3/5.
Goblin Red: 0/10 HP (out), AC 15.
Goblin Blue: 0/10 HP (out), AC 15.
Goblin Black: 10/10 HP, AC 15.
Goblin White: 10/10 HP, AC 15.

I rage and attack the nearest goblin with my greataxe. That's my turn.
```
- effect {"caster":"Korga","name":"Rage","targets":["Korga"]}
  {"name":"Rage","caster":"Korga","on":["Korga"],"text":"Rage: 2 of 3 left. Rage on Korga: Advantage on STR saves; +2 on Strength weapon hits; Resistance to bludgeoning, piercing, slashing damage; Advantage on STR checks."}
- attack {"attacker":"Korga","attack":"Greataxe","target":"Goblin Black"}
  {"attacker":"Korga","attack":"Greataxe","target":"Goblin Black","d20":[16],"total":23,"ac":15,"hit":true,"crit":false,"damage":{"parts":[{"type":"slashing","amount":8},{"type":"slashing","amount":2}],"dealt":10},"hp":0,"dropped":true,"text":"Hit: 23 vs AC 15. Damage: Greataxe 1d12+4 = [4] + 4 = 8 slashing; Rage +2 slashing. 10 dealt. Goblin Black 0/10 HP, down. Cleave: Korga can make one more Greataxe attack roll on a second creature within 5 ft of Goblin Black (attack with cleave: true). Attack 1 of 2."}

You use your Bonus Action to rage.

- Rage — Korga rages (Rage active; 2/3 uses remaining).

Then you strike with your greataxe at the nearest goblin (Goblin Black):

- Greataxe attack: Hit 23 vs AC 15. Damage: 1d12+4 = 8 slashing, plus Rage +2 = 10 slashing. Goblin Black falls to 0 HP and is down.
- Cleave: because that attack dropped a creature, Korga can make one more Greataxe attack against a second creature within 5 ft of the fallen goblin (the tool offers a cleave attack). 

What's Korga's next action — take the cleave attack at Goblin White or end your turn?

## Message 10 [left-open]
```
Round 1. Order: Korga, Brann, Goblin Black, Goblin White.
Korga's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: Attack action (1 of 2 attacks made); Bonus Action (Rage).
Korga: 55/55 HP, AC 15; uses Rage 2/3; Hit Dice d12 3/5; on it: Rage.
Brann: 49/49 HP, AC 18; uses Second Wind 3/3, Action Surge 1/1; Hit Dice d10 3/5.
Goblin Red: 0/10 HP (out), AC 15.
Goblin Blue: 0/10 HP (out), AC 15.
Goblin Black: 0/10 HP (out), AC 15.
Goblin White: 10/10 HP, AC 15.

Run the next turns until another player character is up.
```
- turn {"actor":"Brann"}
  {"actor":"Brann","round":1,"text":"Brann's turn."}

Brann's turn begins (Round 1).

State recap:
- Korga: 55/55 HP, AC 15; Rage active (2/3 uses remaining).
- Brann: 49/49 HP, AC 18; Second Wind 3/3, Action Surge 1/1.
- Goblin Black: 0/10 HP (out).
- Goblin White: 10/10 HP, AC 15.

Brann has a full action, Bonus Action and reaction available. What does Brann do?

## Message 11 (brann)
```
Round 1. Order: Korga, Brann, Goblin Black, Goblin White.
Brann's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: nothing yet.
Korga: 55/55 HP, AC 15; uses Rage 2/3; Hit Dice d12 3/5; on it: Rage.
Brann: 49/49 HP, AC 18; uses Second Wind 3/3, Action Surge 1/1; Hit Dice d10 3/5.
Goblin Red: 0/10 HP (out), AC 15.
Goblin Blue: 0/10 HP (out), AC 15.
Goblin Black: 0/10 HP (out), AC 15.
Goblin White: 10/10 HP, AC 15.

I attack the nearest enemy twice with my longsword. That's my turn.
```
- attack {"attacker":"Brann","attack":"Longsword","target":"Goblin White"}
  {"attacker":"Brann","attack":"Longsword","target":"Goblin White","d20":[16],"total":23,"ac":15,"hit":true,"crit":false,"damage":{"parts":[{"type":"slashing","amount":9}],"dealt":9},"hp":1,"dropped":false,"text":"Hit: 23 vs AC 15. Damage: Longsword 1d8+4 = [5] + 4 = 9 slashing. 9 dealt. Goblin White 1/10 HP. Sap: Goblin White's next attack roll has Disadvantage (until the start of Brann's next turn). Attack 1 of 2."}
- attack {"attacker":"Brann","attack":"Longsword","target":"Goblin White"}
  {"attacker":"Brann","attack":"Longsword","target":"Goblin White","d20":[7],"total":14,"ac":15,"hit":false,"crit":false,"hp":1,"dropped":false,"text":"Miss: 14 vs AC 15 (1d20+7 = [7] + 7 = 14). Attack 2 of 2."}
- turn {"actor":"Goblin Black"}
  REFUSED: Goblin Black is at 0 HP and makes no death saves: it's out, and takes no turns.
- turn {"actor":"Goblin White"}
  {"actor":"Goblin White","round":1,"text":"Goblin White's turn."}
- attack {"attacker":"Goblin White","attack":"Scimitar","target":"Korga","within5":true,"d20":[7]}
  REFUSED: Goblin White isn't a player character: the tool rolls its dice (d20 is a player's own).
- attack {"attacker":"Goblin White","attack":"Scimitar","target":"Korga","within5":true}
  {"attacker":"Goblin White","attack":"Scimitar","target":"Korga","d20":[10,1],"total":5,"ac":15,"hit":false,"crit":false,"hp":55,"dropped":false,"text":"Miss: 5 vs AC 15 (1d20+4 dis = [10, 1] keep 1 + 4 = 5; Sap: Disadvantage). Attack 1 of 1."}

Brann makes both attacks with his longsword at Goblin White.

- First attack: Hit 23 vs AC 15. Damage 1d8+4 = 9 slashing. Goblin White drops to 1/10 HP. (Sap effect: Goblin White’s next attack roll has disadvantage until the start of Brann’s next turn.)
- Second attack: Miss 14 vs AC 15.

Goblin Black is at 0 HP and is out — it takes no turn.

Goblin White's turn:
- Goblin White attacks Korga with its scimitar but has disadvantage (from Sap) and misses: 5 vs AC 15. No damage.

Turn order now moves back to Korga (the next player character). Korga's turn begins — what does Korga do?

## Message 12
```
Round 1. Order: Korga, Brann, Goblin Black, Goblin White.
Goblin White's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: Attack action (1 of 1 attacks made).
Korga: 55/55 HP, AC 15; uses Rage 2/3; Hit Dice d12 3/5; on it: Rage.
Brann: 49/49 HP, AC 18; uses Second Wind 3/3, Action Surge 1/1; Hit Dice d10 3/5.
Goblin Red: 0/10 HP (out), AC 15.
Goblin Blue: 0/10 HP (out), AC 15.
Goblin Black: 0/10 HP (out), AC 15.
Goblin White: 1/10 HP, AC 15.

Run the monsters' turns until a player character is up.
```
- turn {"actor":"Korga"}
  {"actor":"Korga","round":2,"text":"Round 2. Korga's turn."}

Round 2 — Korga's turn begins.

State recap:
- Korga: 55/55 HP, AC 15; Rage active (2/3 uses remaining).
- Brann: 49/49 HP, AC 18.
- Goblin White: 1/10 HP, AC 15.
- Goblin Black/Red/Blue: out.

No monster turns remained before the next player character; Korga's turn now starts. What does Korga do? (Declare movement, Action, Bonus Action, etc.)

## Message 13 (korga)
```
Round 2. Order: Korga, Brann, Goblin Black, Goblin White.
Korga's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: nothing yet.
Korga: 55/55 HP, AC 15; uses Rage 2/3; Hit Dice d12 3/5; on it: Rage.
Brann: 49/49 HP, AC 18; uses Second Wind 3/3, Action Surge 1/1; Hit Dice d10 3/5.
Goblin Red: 0/10 HP (out), AC 15.
Goblin Blue: 0/10 HP (out), AC 15.
Goblin Black: 0/10 HP (out), AC 15.
Goblin White: 1/10 HP, AC 15.

I attack recklessly, both attacks, at the nearest goblin still standing. That's my turn.
```
- attack {"attacker":"Korga","attack":"Greataxe","target":"Goblin White","mode":"advantage"}
  {"attacker":"Korga","attack":"Greataxe","target":"Goblin White","d20":[10,11],"total":18,"ac":15,"hit":true,"crit":false,"damage":{"parts":[{"type":"slashing","amount":14},{"type":"slashing","amount":2}],"dealt":16},"hp":0,"dropped":true,"text":"Hit: 18 vs AC 15. Damage: Greataxe 1d12+4 = [10] + 4 = 14 slashing; Rage +2 slashing. 16 dealt. Goblin White 0/10 HP, down. Cleave: Korga can make one more Greataxe attack roll on a second creature within 5 ft of Goblin White (attack with cleave: true). Attack 1 of 2."}
- turn {"actor":"Brann"}
  {"actor":"Brann","round":2,"text":"Brann's turn."}

You make a reckless two-handed attack with your greataxe.

- First greataxe attack (reckless, advantage): Hit 18 vs AC 15. Damage: 1d12+4 = 14 slashing, plus Rage +2 = 16 slashing. Goblin White falls to 0 HP and is down.
- Cleave was offered for a second attack because the strike dropped a creature, but there are no other creatures within 5 ft to target, and no other enemies remain standing. Your second Attack doesn't occur.

Korga's turn ends. Round 2 — Brann's turn begins. What does Brann do?
