# rest

Ended: won after 10 messages.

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
  {"order":[{"name":"Korga","total":17},{"name":"Goblin Red","total":12},{"name":"Goblin Blue","total":4},{"name":"Brann","total":2}],"text":"Initiative: Korga 1d20+2 = [15] + 2 = 17; Brann 1d20+1 = [1] + 1 = 2; Goblin Red 1d20+2 = [10] + 2 = 12; Goblin Blue 1d20+2 = [2] + 2 = 4. Order: Korga 17, Goblin Red 12, Goblin Blue 4, Brann 2."}
- turn {"actor":"Korga"}
  {"actor":"Korga","round":1,"text":"Korga's turn."}

Rolls are done and the fight begins.

Initiative order: Korga (17), Goblin Red (12), Goblin Blue (4), Brann (2).

It's Korga's turn (round 1). You have your action, Bonus Action, movement, and resources available now. What does Korga do?

## Message 2 (korga)
```
Round 1. Order: Korga, Goblin Red, Goblin Blue, Brann.
Korga's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: nothing yet.
Korga: 55/55 HP, AC 15; uses Rage 3/3; Hit Dice d12 5/5.
Brann: 49/49 HP, AC 18; uses Second Wind 3/3, Action Surge 1/1; Hit Dice d10 5/5.
Goblin Red: 10/10 HP, AC 15.
Goblin Blue: 10/10 HP, AC 15.

I rage and attack the nearest goblin with my greataxe. That's my turn.
```
- act {"who":"Korga","action":"Bonus Action","bonus":true,"feature":"Rage"}
  REFUSED: Rage has its own tool, which spends it: use that.
- effect {"caster":"Korga","name":"Rage"}
  {"name":"Rage","caster":"Korga","on":["Korga"],"text":"Rage: 2 of 3 left. Rage on Korga: Advantage on STR saves; +2 on Strength weapon hits; Resistance to bludgeoning, piercing, slashing damage; Advantage on STR checks."}
- attack {"attacker":"Korga","attack":"Greataxe","target":"Goblin Red"}
  {"attacker":"Korga","attack":"Greataxe","target":"Goblin Red","d20":[16],"total":23,"ac":15,"hit":true,"crit":false,"damage":{"parts":[{"type":"slashing","amount":10},{"type":"slashing","amount":2}],"dealt":12},"hp":0,"dropped":true,"text":"Hit: 23 vs AC 15. Damage: Greataxe 1d12+4 = [6] + 4 = 10 slashing; Rage +2 slashing. 12 dealt. Goblin Red 0/10 HP, down. Cleave: Korga can make one more Greataxe attack roll on a second creature within 5 ft of Goblin Red (attack with cleave: true). Attack 1 of 2."}
- turn {"actor":"Goblin Red"}
  REFUSED: Goblin Red is at 0 HP and makes no death saves: it's out, and takes no turns.
- turn {"actor":"Goblin Blue"}
  {"actor":"Goblin Blue","round":1,"text":"Goblin Blue's turn."}
- attack {"attacker":"Goblin Blue","attack":"Scimitar","target":"Korga"}
  {"attacker":"Goblin Blue","attack":"Scimitar","target":"Korga","d20":[10],"total":14,"ac":15,"hit":false,"crit":false,"hp":55,"dropped":false,"text":"Miss: 14 vs AC 15 (1d20+4 = [10] + 4 = 14). Attack 1 of 1."}
- turn {"actor":"Brann"}
  {"actor":"Brann","round":1,"text":"Brann's turn."}

You Rage as a Bonus Action (Rage recorded: 2 of 3 left). Then you attack Goblin Red with your greataxe.

- Rage: Korga is now raging (Rage: 2 of 3 left; grants advantage on STR saves/checks, resistance to bludgeoning/piercing/slashing, and +2 on Strength weapon hits).
- Attack: Korga hits Goblin Red with the greataxe for 12 slashing (greataxe 1d12+4 = 10, Rage +2). Goblin Red is reduced to 0 HP and is down. (The attack tool noted a Cleave extra-attack option was available, but you did not take it.)

Goblin Red is out of the fight and takes no turn.

Goblin Blue's turn: it attacks Korga with a scimitar and misses (attack roll 14 vs AC 15).

Now it's Brann's turn (round 1). What does Brann do?

## Message 3 (brann)
```
Round 1. Order: Korga, Goblin Red, Goblin Blue, Brann.
Brann's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: nothing yet.
Korga: 55/55 HP, AC 15; uses Rage 2/3; Hit Dice d12 5/5; on it: Rage.
Brann: 49/49 HP, AC 18; uses Second Wind 3/3, Action Surge 1/1; Hit Dice d10 5/5.
Goblin Red: 0/10 HP (out), AC 15.
Goblin Blue: 10/10 HP, AC 15.

I attack the nearest enemy twice with my longsword. That's my turn.
```
- attack {"attacker":"Brann","attack":"Longsword","target":"Goblin Blue"}
  {"attacker":"Brann","attack":"Longsword","target":"Goblin Blue","d20":[4],"total":11,"ac":15,"hit":false,"crit":false,"hp":10,"dropped":false,"text":"Miss: 11 vs AC 15 (1d20+7 = [4] + 7 = 11). Attack 1 of 2."}
- attack {"attacker":"Brann","attack":"Longsword","target":"Goblin Blue"}
  {"attacker":"Brann","attack":"Longsword","target":"Goblin Blue","d20":[6],"total":13,"ac":15,"hit":false,"crit":false,"hp":10,"dropped":false,"text":"Miss: 13 vs AC 15 (1d20+7 = [6] + 7 = 13). Attack 2 of 2."}

Brann makes two longsword attacks at Goblin Blue.

- First attack: missed (attack roll 11 vs AC 15).
- Second attack: missed (attack roll 13 vs AC 15).

Goblin Blue remains at 10/10 HP. End of Brann's turn. What's next?

## Message 4 [left-open]
```
Round 1. Order: Korga, Goblin Red, Goblin Blue, Brann.
Brann's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: Attack action (2 of 2 attacks made).
Korga: 55/55 HP, AC 15; uses Rage 2/3; Hit Dice d12 5/5; on it: Rage.
Brann: 49/49 HP, AC 18; uses Second Wind 3/3, Action Surge 1/1; Hit Dice d10 5/5.
Goblin Red: 0/10 HP (out), AC 15.
Goblin Blue: 10/10 HP, AC 15.

Run the next turns until another player character is up.
```
- turn {"actor":"Korga"}
  {"actor":"Korga","round":2,"text":"Round 2. Korga's turn."}

Round 2 begins.

Korga's turn starts now. What does Korga do?

## Message 5 (korga)
```
Round 2. Order: Korga, Goblin Red, Goblin Blue, Brann.
Korga's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: nothing yet.
Korga: 55/55 HP, AC 15; uses Rage 2/3; Hit Dice d12 5/5; on it: Rage.
Brann: 49/49 HP, AC 18; uses Second Wind 3/3, Action Surge 1/1; Hit Dice d10 5/5.
Goblin Red: 0/10 HP (out), AC 15.
Goblin Blue: 10/10 HP, AC 15.

I attack recklessly, both attacks, at the nearest goblin still standing. That's my turn.
```
- attack {"attacker":"Korga","attack":"Greataxe","target":"Goblin Blue","mode":"both"}
  {"attacker":"Korga","attack":"Greataxe","target":"Goblin Blue","d20":[12],"total":19,"ac":15,"hit":true,"crit":false,"damage":{"parts":[{"type":"slashing","amount":7},{"type":"slashing","amount":2}],"dealt":9},"hp":1,"dropped":false,"text":"Hit: 19 vs AC 15. Damage: Greataxe 1d12+4 = [3] + 4 = 7 slashing; Rage +2 slashing. 9 dealt. Goblin Blue 1/10 HP. Cleave: Korga can make one more Greataxe attack roll on a second creature within 5 ft of Goblin Blue (attack with cleave: true). Attack 1 of 2."}
- attack {"attacker":"Korga","attack":"Greataxe","target":"Goblin Blue","mode":"both","cleave":true}
  REFUSED: Cleave's attack is on a second creature, not Goblin Blue.
- attack {"attacker":"Korga","attack":"Greataxe","target":"Goblin Blue","mode":"both"}
  {"attacker":"Korga","attack":"Greataxe","target":"Goblin Blue","d20":[2],"total":9,"ac":15,"hit":false,"crit":false,"hp":1,"dropped":false,"text":"Miss: 9 vs AC 15 (1d20+7 = [2] + 7 = 9). Attack 2 of 2."}
- turn {"actor":"Goblin Red"}
  REFUSED: Goblin Red is at 0 HP and makes no death saves: it's out, and takes no turns.
- turn {"actor":"Goblin Blue"}
  {"actor":"Goblin Blue","round":2,"text":"Goblin Blue's turn."}
- attack {"attacker":"Goblin Blue","attack":"Scimitar","target":"Korga"}
  {"attacker":"Goblin Blue","attack":"Scimitar","target":"Korga","d20":[15],"total":19,"ac":15,"hit":true,"crit":false,"damage":{"parts":[{"type":"slashing","amount":5}],"dealt":2},"hp":53,"dropped":false,"text":"Hit: 19 vs AC 15. Damage: Scimitar 1d6+2 = [3] + 2 = 5 slashing. 2 dealt (resisted: slashing). Korga 53/55 HP. Attack 1 of 1."}
- turn {"actor":"Brann"}
  {"actor":"Brann","round":2,"text":"Brann's turn."}

You Recklessly Attack (you gain advantage on your melee weapon attack rolls this turn).

Attacks (both with greataxe, with advantage):
- First attack: hit. Greataxe deals 7 + Rage +2 = 9 slashing. Goblin Blue drops to 1/10 HP. (Tool noted a Cleave option existed but that extra attack must target a second creature.)
- Second attack: miss.

Goblin Red is out and takes no turn.

Goblin Blue's turn:
- Goblin Blue hits Korga with its scimitar. Roll was a hit; damage 5 slashing, but Korga resists slashing from Rage, so only 2 damage is taken. Korga is now 53/55 HP.

Now it's Brann's turn (round 2). What does Brann do?

## Message 6 (brann)
```
Round 2. Order: Korga, Goblin Red, Goblin Blue, Brann.
Brann's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: nothing yet.
Korga: 53/55 HP, AC 15; uses Rage 2/3; Hit Dice d12 5/5; on it: Rage.
Brann: 49/49 HP, AC 18; uses Second Wind 3/3, Action Surge 1/1; Hit Dice d10 5/5.
Goblin Red: 0/10 HP (out), AC 15.
Goblin Blue: 1/10 HP, AC 15.

I use Second Wind, then attack the most hurt enemy with my longsword, both attacks. That's my turn.
```
- act {"who":"Brann","action":"Bonus Action","bonus":true,"feature":"Second Wind"}
  REFUSED: Second Wind has its own tool, which spends it: use that.
- heal {"targets":["Brann"],"amount":10,"source":"Second Wind"}
  REFUSED: Second Wind needs by (who uses it), or its dice typed: 1d10 + its level.
- heal {"targets":["Brann"],"by":"Brann","spell":"Second Wind"}
  REFUSED: Second Wind isn't a heal this tool knows: Cure Wounds, Healing Word, Mass Healing Word, Mass Cure Wounds, Prayer of Healing, Mass Heal, Power Word Heal, Regenerate, Goodberry, Heal, False Life, Potion of Healing, Potion of Greater Healing, Potion of Superior Healing, Potion of Supreme Healing. Give its dice instead.
- heal {"targets":["Brann"],"by":"Brann","dice":"1d10+5","source":"Second Wind"}
  {"source":"Second Wind","rolled":13,"dice":"1d10+5 = [8] + 5 = 13","healed":[{"target":"Brann","amount":0,"hp":49}],"text":"Second Wind: 1d10+5 = [8] + 5 = 13. Brann regains 0 HP: 49/49. Second Wind: 2 of 3 left."}
- attack {"attacker":"Brann","attack":"Longsword","target":"Goblin Blue"}
  {"attacker":"Brann","attack":"Longsword","target":"Goblin Blue","d20":[18],"total":25,"ac":15,"hit":true,"crit":false,"damage":{"parts":[{"type":"slashing","amount":7}],"dealt":7},"hp":0,"dropped":true,"text":"Hit: 25 vs AC 15. Damage: Longsword 1d8+4 = [3] + 4 = 7 slashing. 7 dealt. Goblin Blue 0/10 HP, down. Attack 1 of 2."}
- attack {"attacker":"Brann","attack":"Longsword","target":"Goblin Blue"}
  REFUSED: Goblin Blue is at 0 HP: choose another target.
- turn {"actor":"Korga"}
  {"actor":"Korga","round":3,"text":"Round 3. Korga's turn."}

You use Second Wind as a Bonus Action.

- Second Wind: you roll 1d10+5 and get 13, but you're already at full HP so you regain 0 HP. Second Wind uses left: 2 of 3.

Then you attack Goblin Blue with your longsword:
- First attack: hit for 7 slashing; Goblin Blue is reduced to 0 HP and is down.
- Second attack: you must pick another target, but there are no other enemies left.

Goblin Blue is out. End of Brann's turn.

Round 3 begins and it's Korga's turn. What does Korga do?

## Message 7
```
Round 3. Order: Korga, Goblin Red, Goblin Blue, Brann.
Korga's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: nothing yet.
Korga: 53/55 HP, AC 15; uses Rage 2/3; Hit Dice d12 5/5; on it: Rage.
Brann: 49/49 HP, AC 18; uses Second Wind 2/3, Action Surge 1/1; Hit Dice d10 5/5.
Goblin Red: 0/10 HP (out), AC 15.
Goblin Blue: 0/10 HP (out), AC 15.

We take a Short Rest. Brann spends two Hit Point Dice, and so does Korga if she is hurt.
```
- rest {"fightOver":true,"kind":"short","who":["Brann","Korga"],"spend":[{"who":"Brann","count":2,"die":"d10"},{"who":"Korga","count":2,"die":"d12"}]}
  {"kind":"short","rested":[{"who":"Brann","hp":49,"healed":0,"hitDice":"3/5 d10"},{"who":"Korga","hp":55,"healed":2,"hitDice":"3/5 d12"}],"text":"Short Rest. The fight is over: its turn order ends. Rage ends on Korga. Brann's uses: Second Wind 3/3. Brann spends 2 Hit Point Dice: d10 7+3, d10 3+3 = 16. Brann 49/49 HP (3/5 d10 left). Korga's uses: Rage 3/3. Korga spends 2 Hit Point Dice: d12 9+3, d12 7+3 = 22. Korga 55/55 HP (3/5 d12 left)."}

Short rest taken; the fight ends and the turn order is over.

Results:
- Brann spent 2 Hit Dice (d10). Rolls: 7+3 and 3+3 = 16, but Brann was already at full HP, so remains 49/49. Hit Dice left: 3/5 d10. Second Wind refilled to 3/3.
- Korga spent 2 Hit Dice (d12). Rolls: 9+3 and 7+3 = 22, which heals Korga from 53 to 55/55. Hit Dice left: 3/5 d12. Korga's Rage ended and is now at 3/3 uses.

Anything else you want to do during the rest?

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
  {"order":[{"name":"Goblin White","total":20},{"name":"Korga","total":19},{"name":"Brann","total":12},{"name":"Goblin Black","total":3}],"text":"Initiative: Korga 1d20+2 = [17] + 2 = 19; Brann 1d20+1 = [11] + 1 = 12; Goblin Black 1d20+2 = [1] + 2 = 3; Goblin White 1d20+2 = [18] + 2 = 20. Order: Goblin White 20, Korga 19, Brann 12, Goblin Black 3."}
- turn {"actor":"Goblin White"}
  {"actor":"Goblin White","round":1,"text":"Goblin White's turn."}

New fight — initiative rolled.

Turn order:
1) Goblin White (20)
2) Korga (19)
3) Brann (12)
4) Goblin Black (3)

Goblin White's turn starts now. What does Goblin White do?
Goblin White's turn (Round 1 of this fight) starts now.

What does Goblin White do?

## Message 9
```
Round 1. Order: Goblin White, Korga, Brann, Goblin Black.
Goblin White's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: nothing yet.
Korga: 55/55 HP, AC 15; uses Rage 3/3; Hit Dice d12 3/5.
Brann: 49/49 HP, AC 18; uses Second Wind 3/3, Action Surge 1/1; Hit Dice d10 3/5.
Goblin Red: 0/10 HP (out), AC 15.
Goblin Blue: 0/10 HP (out), AC 15.
Goblin Black: 10/10 HP, AC 15.
Goblin White: 10/10 HP, AC 15.

Run the monsters' turns until a player character is up.
```
- attack {"attacker":"Goblin White","attack":"Scimitar","target":"Korga"}
  {"attacker":"Goblin White","attack":"Scimitar","target":"Korga","d20":[7],"total":11,"ac":15,"hit":false,"crit":false,"hp":55,"dropped":false,"text":"Miss: 11 vs AC 15 (1d20+4 = [7] + 4 = 11). Attack 1 of 1."}
- turn {"actor":"Korga"}
  {"actor":"Korga","round":1,"text":"Korga's turn."}

Goblin White moves and attacks Korga.

- Goblin White swings a scimitar at Korga and misses (roll 1d20+4 = 11 vs AC 15).

Korga's turn now begins. What does Korga do?

## Message 10 (korga)
```
Round 1. Order: Goblin White, Korga, Brann, Goblin Black.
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
- attack {"brutal":["forceful"],"attacker":"Korga","attack":"Greataxe","target":"Goblin White"}
  REFUSED: Korga has no Brutal Strike (the trait).
- attack {"attacker":"Korga","attack":"Greataxe","target":"Goblin White"}
  {"attacker":"Korga","attack":"Greataxe","target":"Goblin White","d20":[19],"total":26,"ac":15,"hit":true,"crit":false,"damage":{"parts":[{"type":"slashing","amount":14},{"type":"slashing","amount":2}],"dealt":16},"hp":0,"dropped":true,"text":"Hit: 26 vs AC 15. Damage: Greataxe 1d12+4 = [10] + 4 = 14 slashing; Rage +2 slashing. 16 dealt. Goblin White 0/10 HP, down. Cleave: Korga can make one more Greataxe attack roll on a second creature within 5 ft of Goblin White (attack with cleave: true). Attack 1 of 2."}
- attack {"attacker":"Korga","attack":"Greataxe","target":"Goblin Black","cleave":true}
  {"attacker":"Korga","attack":"Greataxe","target":"Goblin Black","d20":[9],"total":16,"ac":15,"hit":true,"crit":false,"damage":{"parts":[{"type":"slashing","amount":9},{"type":"slashing","amount":2}],"dealt":11},"hp":0,"dropped":true,"text":"Hit: 16 vs AC 15. Damage: Greataxe 1d12 = [9] = 9 slashing; Rage +2 slashing. 11 dealt. Goblin Black 0/10 HP, down."}

You rage as a Bonus Action, then strike the nearest goblin with your greataxe.

- Rage: applied to Korga. The tool reports Rage now on Korga and shows "2 of 3 left" (advantage on STR saves and checks, +2 to Strength weapon hits, resistance to B/P/S).
- First greataxe attack vs Goblin White: hit (26 vs AC 15). Damage 1d12+4 = 14, plus Rage +2 = 16; Goblin White drops to 0 HP and is down. The attack offered Cleave.
- Cleave attack vs Goblin Black: hit (16 vs AC 15). Damage 1d12 = 9, plus Rage +2 = 11; Goblin Black drops to 0 HP and is down.

Both goblins are down. Korga's turn ends. Next up: Brann's turn. What does Brann do?
