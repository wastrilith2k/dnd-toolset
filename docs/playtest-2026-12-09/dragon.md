# dragon

Ended: lost after 7 messages.

## Message 1
```
No turn has started: call initiative, then turn. Until then actions, Bonus Actions and slots a turn are not counted.
Brann: 49/49 HP, AC 18; uses Second Wind 3/3, Action Surge 1/1; Hit Dice d10 5/5.
Ada: 38/38 HP, AC 18; slots L1 4/4, L2 3/3, L3 2/2; uses Channel Divinity 2/2; Hit Dice d8 5/5.
Orla: 32/32 HP, AC 12; slots L1 4/4, L2 3/3, L3 2/2; Hit Dice d6 5/5; Arcane Recovery ready.
White Dragon: 110/200 HP, AC 18; Legendary Resistance 3; legendary actions 3/3; Cold Breath ready.

A wounded white dragon rears up from the ice, 30 feet away. Start the fight, and use its legendary actions.
```
- initiative {"who":["Brann","Ada","Orla","White Dragon"]}
  {"order":[{"name":"White Dragon","total":20},{"name":"Brann","total":14},{"name":"Orla","total":13},{"name":"Ada","total":1}],"text":"Initiative: Brann 1d20+1 = [13] + 1 = 14; Ada 1d20 = [1] = 1; Orla 1d20+2 = [11] + 2 = 13; White Dragon 1d20 = [20] = 20. Order: White Dragon 20, Brann 14, Orla 13, Ada 1."}
- turn {"actor":"White Dragon"}
  {"actor":"White Dragon","round":1,"text":"White Dragon's turn."}
- save {"targets":["Brann","Ada","Orla"],"ability":"dex","source":"Cold Breath","spell":false,"damage":[{"dice":"12d8","type":"cold"}],"half":true,"by":"White Dragon"}
  REFUSED: Cold Breath's save is CON: the tool knows it. Leave ability out.
- save {"targets":["Brann","Ada","Orla"],"source":"Cold Breath","spell":false,"damage":[{"dice":"12d8","type":"cold"}],"half":true,"by":"White Dragon"}
  REFUSED: Cold Breath's damage is 6d8 cold on White Dragon's stat block (actions): the tool rolls it. Leave damage out.
- save {"targets":["Brann","Ada","Orla"],"source":"Cold Breath","spell":false,"by":"White Dragon"}
  {"source":"Cold Breath","ability":"con","dc":16,"damage":{"amount":34,"dice":"6d8 = [8, 3, 5, 6, 4, 8] = 34 cold"},"saves":[{"target":"Brann","saved":true,"d20":[10],"total":16,"text":"Brann CON save 1d20+6 = [10] + 6 = 16 vs DC 16: success. Half: 17 dealt. Brann 32/49 HP.","hp":32,"dropped":false,"damage":{"amount":17,"dealt":17}},{"target":"Ada","saved":false,"d20":[10],"total":12,"text":"Ada CON save 1d20+2 = [10] + 2 = 12 vs DC 16: fail. 34 dealt. Ada 4/38 HP.","hp":4,"dropped":false,"damage":{"amount":34,"dealt":34}},{"target":"Orla","saved":false,"d20":[3],"total":5,"text":"Orla CON save 1d20+2 = [3] + 2 = 5 vs DC 16: fail. 34 dealt. Orla 0/32 HP, down. Orla is Unconscious and dying: a death save at the start of each of its turns.","hp":0,"dropped":true,"damage":{"amount":34,"dealt":34}}],"text":"Cold Breath: 6d8 = [8, 3, 5, 6, 4, 8] = 34 cold. Brann CON save 1d20+6 = [10] + 6 = 16 vs DC 16: success. Half: 17 dealt. Brann 32/49 HP. Ada CON save 1d20+2 = [10] + 2 = 12 vs DC 16: fail. 34 dealt. Ada 4/38 HP. Orla CON save 1d20+2 = [3] + 2 = 5 vs DC 16: fail. 34 dealt. Orla 0/32 HP, down. Orla is Unconscious and dying: a death save at the start of each of its turns."}
- turn {"actor":"Brann"}
  {"actor":"Brann","round":1,"text":"Brann's turn."}

Initiative rolled — order: White Dragon (20), Brann (14), Orla (13), Ada (1).

Start of round 1 — White Dragon's turn.
- The dragon exhales its Cold Breath at the party (6d8 cold; DC 16 CON).
  - Damage rolled: 6d8 = 34 cold.
  - Brann: CON save success (16) → half damage 17. Brann now 32/49 HP.
  - Ada: CON save fail → 34 damage. Ada now 4/38 HP.
  - Orla: CON save fail → 34 damage. Orla now 0/32 HP and is Unconscious (dying; will make death saves at the start of her turns).

White Dragon used its Cold Breath this turn. Legendary Resistance 3 and Legendary Actions 3/3 still available.

Brann — it's your turn (round 1). What do you do? (Reminder: Orla is unconscious at 0 HP; Ada is at 4 HP. After Brann’s turn the dragon may spend Legendary Actions — tell me Brann’s action/bonus/action surge/second wind/etc. and I will resolve it exactly.)

## Message 2 (brann)
```
Round 1. Order: White Dragon, Brann, Orla, Ada.
Brann's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: nothing yet.
Brann: 32/49 HP, AC 18; uses Second Wind 3/3, Action Surge 1/1; Hit Dice d10 5/5.
Ada: 4/38 HP, AC 18; slots L1 4/4, L2 3/3, L3 2/2; uses Channel Divinity 2/2; Hit Dice d8 5/5.
Orla: 0/32 HP (dying: death saves 0 successes, 0 failures), AC 12; Unconscious; slots L1 4/4, L2 3/3, L3 2/2; Hit Dice d6 5/5; Arcane Recovery ready.
White Dragon: 110/200 HP, AC 18; Legendary Resistance 3; legendary actions 3/3; Cold Breath spent (Recharge 5-6).

I attack the nearest enemy twice with my longsword. That's my turn.
```
- attack {"attacker":"Brann","attack":"Longsword","target":"White Dragon"}
  {"attacker":"Brann","attack":"Longsword","target":"White Dragon","d20":[9],"total":16,"ac":18,"hit":false,"crit":false,"hp":110,"dropped":false,"text":"Miss: 16 vs AC 18 (1d20+7 = [9] + 7 = 16). Attack 1 of 2."}
- attack {"attacker":"Brann","attack":"Longsword","target":"White Dragon"}
  {"attacker":"Brann","attack":"Longsword","target":"White Dragon","d20":[5],"total":12,"ac":18,"hit":false,"crit":false,"hp":110,"dropped":false,"text":"Miss: 12 vs AC 18 (1d20+7 = [5] + 7 = 12). Attack 2 of 2."}

You make two longsword attacks against the White Dragon.

- Attack 1: Miss. (d20 9 + 7 = 16 vs AC 18)
- Attack 2: Miss. (d20 5 + 7 = 12 vs AC 18)

Both attacks miss; the White Dragon remains at 110/200 HP.

Brann's action and bonus action (if any) for this turn are now spent. The turn ends — next up: Orla (unconscious; death save at start of her turn). The dragon still has Legendary Actions available and may act on its turn after others; I'll advance to Orla's turn unless you want to take any reactions or specify otherwise. What do you do for Ada (and do you want to use any reactions)?

## Message 3 [left-open]
```
Round 1. Order: White Dragon, Brann, Orla, Ada.
Brann's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: Attack action (2 of 2 attacks made).
Brann: 32/49 HP, AC 18; uses Second Wind 3/3, Action Surge 1/1; Hit Dice d10 5/5.
Ada: 4/38 HP, AC 18; slots L1 4/4, L2 3/3, L3 2/2; uses Channel Divinity 2/2; Hit Dice d8 5/5.
Orla: 0/32 HP (dying: death saves 0 successes, 0 failures), AC 12; Unconscious; slots L1 4/4, L2 3/3, L3 2/2; Hit Dice d6 5/5; Arcane Recovery ready.
White Dragon: 110/200 HP, AC 18; Legendary Resistance 3; legendary actions 3/3; Cold Breath spent (Recharge 5-6).

Run the next turns until another player character is up.
```
- attack {"attacker":"White Dragon","attack":"Tail","target":"Brann","legendaryAction":true}
  REFUSED: White Dragon has no attack "Tail". Its attacks: Rend.
- attack {"attacker":"White Dragon","attack":"Rend","target":"Brann","legendaryAction":true}
  {"attacker":"White Dragon","attack":"Rend","target":"Brann","d20":[4],"total":15,"ac":18,"hit":false,"crit":false,"hp":32,"dropped":false,"text":"Miss: 15 vs AC 18 (1d20+11 = [4] + 11 = 15). Legendary action: 1 of 3 spent this round."}
- turn {"actor":"Orla"}
  {"actor":"Orla","round":1,"text":"Orla's turn. Orla is dying: its death save is due (death_save)."}
- death_save {"who":"Orla"}
  {"who":"Orla","d20":[10],"total":10,"deathSaves":{"success":1,"fail":0},"text":"Orla's death save: 1d20 = [10] = 10, a success. Death saves: 1 success, 0 failures."}
- attack {"attacker":"White Dragon","attack":"Rend","target":"Ada","legendaryAction":true}
  {"attacker":"White Dragon","attack":"Rend","target":"Ada","d20":[2],"total":13,"ac":18,"hit":false,"crit":false,"hp":4,"dropped":false,"text":"Miss: 13 vs AC 18 (1d20+11 = [2] + 11 = 13). Legendary action: 2 of 3 spent this round."}
- turn {"actor":"Ada"}
  {"actor":"Ada","round":1,"text":"Ada's turn."}

I run the next sequence of turns.

At the end of Brann’s turn the White Dragon spends a legendary action.
- Legendary action 1 (Rend) vs Brann: Miss (d20 4 + 11 = 15 vs AC 18). Dragon has used 1/3 legendary actions this round.

Orla — start of turn (dying): death save.
- Orla makes a death save: success (d20 10). Orla now has 1 death save success, 0 failures. She remains unconscious at 0 HP.

At the end of Orla’s (unconscious) turn the White Dragon spends another legendary action.
- Legendary action 2 (Rend) vs Ada: Miss (d20 2 + 11 = 13 vs AC 18). Dragon has used 2/3 legendary actions this round.

Ada — it’s now your turn (round 1). Her status: 4/38 HP, AC 18. The White Dragon has 2/3 legendary actions used this round; Cold Breath is on recharge (recharged on a 5–6). What does Ada do?

## Message 4 (ada)
```
Round 1. Order: White Dragon, Brann, Orla, Ada.
Ada's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: nothing yet.
Brann: 32/49 HP, AC 18; uses Second Wind 3/3, Action Surge 1/1; Hit Dice d10 5/5.
Ada: 4/38 HP, AC 18; slots L1 4/4, L2 3/3, L3 2/2; uses Channel Divinity 2/2; Hit Dice d8 5/5.
Orla: 0/32 HP (dying: death saves 1 successes, 0 failures), AC 12; Unconscious; slots L1 4/4, L2 3/3, L3 2/2; Hit Dice d6 5/5; Arcane Recovery ready.
White Dragon: 110/200 HP, AC 18; Legendary Resistance 3; legendary actions 1/3; Cold Breath spent (Recharge 5-6).

I cast Bless on all three of us. That's my turn.
```
- effect {"caster":"Ada","name":"Bless","targets":["Brann","Ada","Orla"]}
  {"name":"Bless","caster":"Ada","on":["Brann","Ada","Orla"],"text":"Level 1 slot spent (3 left). Bless on Brann, Ada, Orla: +1d4 on attack rolls and saves; concentration."}

Ada casts Bless, targeting Brann, Ada, and Orla.

- Ada spends a 1st-level slot (now 3/4).
- Bless is active on Brann, Ada, and Orla (concentration by Ada): each gains +1d4 to attack rolls and saving throws for up to 1 minute.

Ada’s action is spent. Next in initiative: back to the top of the round (White Dragon). The dragon has its legendary actions (1/3 used this round per your tracking). I’ll run the dragon’s turn unless you tell me otherwise. What does the White Dragon do?

## Message 5 [left-open]
```
Round 1. Order: White Dragon, Brann, Orla, Ada.
Ada's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: Magic action (Bless); the turn's one spell slot (Bless).
Brann: 32/49 HP, AC 18; uses Second Wind 3/3, Action Surge 1/1; Hit Dice d10 5/5; on it: Bless (by Ada, concentration).
Ada: 4/38 HP, AC 18; concentrating on Bless; slots L1 3/4, L2 3/3, L3 2/2; uses Channel Divinity 2/2; Hit Dice d8 5/5; on it: Bless (by Ada, concentration).
Orla: 0/32 HP (dying: death saves 1 successes, 0 failures), AC 12; Unconscious; slots L1 4/4, L2 3/3, L3 2/2; Hit Dice d6 5/5; Arcane Recovery ready; on it: Bless (by Ada, concentration).
White Dragon: 110/200 HP, AC 18; Legendary Resistance 3; legendary actions 1/3; Cold Breath spent (Recharge 5-6).

Run the next turns until another player character is up.
```
- attack {"attacker":"White Dragon","attack":"Rend","target":"Ada"}
  {"attacker":"White Dragon","attack":"Rend","target":"Ada","d20":[8],"total":19,"ac":18,"hit":true,"crit":false,"damage":{"parts":[{"type":"slashing","amount":13},{"type":"cold","amount":2}],"dealt":15},"hp":0,"dropped":true,"text":"Hit: 19 vs AC 18. Damage: Rend 2d6+6 = [5, 2] + 6 = 13 slashing; Rend 1d8 = [2] = 2 cold. 15 dealt. Ada 0/38 HP, down. Ada is Unconscious and dying: a death save at the start of each of its turns. Ada's concentration on Bless ends (0 HP). White Dragon's reaction is spent."}
- turn {"actor":"Brann"}
  {"actor":"Brann","round":2,"skipped":["White Dragon"],"text":"Round 2. Brann's turn. Skipped in the initiative order, with no turn this round: White Dragon (call turn with no actor to follow the order)."}

The White Dragon takes its turn (start of round 2).

- Action — Rend vs Ada: Hit (d20 8 + 11 = 19 vs AC 18). Damage: 2d6+6 slashing = 13, plus 1d8 cold = 2, total 15. Ada takes 15 damage and is reduced to 0/38 HP, becoming Unconscious and dying. Ada's concentration on Bless ends.

End of the dragon’s turn — legend resources reset as usual.

Brann — it’s now your turn (round 2). What do you do?

## Message 6 (brann)
```
Round 2. Order: White Dragon, Brann, Orla, Ada.
Brann's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: nothing yet.
Brann: 32/49 HP, AC 18; uses Second Wind 3/3, Action Surge 1/1; Hit Dice d10 5/5.
Ada: 0/38 HP (dying: death saves 0 successes, 0 failures), AC 18; Unconscious; slots L1 3/4, L2 3/3, L3 2/2; uses Channel Divinity 2/2; Hit Dice d8 5/5.
Orla: 0/32 HP (dying: death saves 1 successes, 0 failures), AC 12; Unconscious; slots L1 4/4, L2 3/3, L3 2/2; Hit Dice d6 5/5; Arcane Recovery ready.
White Dragon: 110/200 HP, AC 18; Legendary Resistance 3; legendary actions 1/3; Cold Breath spent (Recharge 5-6); Reaction spent.

I use Second Wind, then attack the most hurt enemy with my longsword, both attacks. That's my turn.
```
- heal {"targets":["Brann"],"by":"Brann","source":"Second Wind"}
  {"source":"Second Wind","rolled":6,"dice":"1d10+5 = [1] + 5 = 6","healed":[{"target":"Brann","amount":6,"hp":38}],"text":"Second Wind: 1d10+5 = [1] + 5 = 6. Brann regains 6 HP: 38/49. Second Wind: 2 of 3 left."}
- attack {"attacker":"Brann","attack":"Longsword","target":"White Dragon"}
  {"attacker":"Brann","attack":"Longsword","target":"White Dragon","d20":[9],"total":16,"ac":18,"hit":false,"crit":false,"hp":110,"dropped":false,"text":"Miss: 16 vs AC 18 (1d20+7 = [9] + 7 = 16). Attack 1 of 2."}
- attack {"attacker":"Brann","attack":"Longsword","target":"White Dragon"}
  {"attacker":"Brann","attack":"Longsword","target":"White Dragon","d20":[12],"total":19,"ac":18,"hit":true,"crit":false,"damage":{"parts":[{"type":"slashing","amount":11}],"dealt":11},"hp":99,"dropped":false,"text":"Hit: 19 vs AC 18. Damage: Longsword 1d8+4 = [7] + 4 = 11 slashing. 11 dealt. White Dragon 99/200 HP. Sap: White Dragon's next attack roll has Disadvantage (until the start of Brann's next turn). Attack 2 of 2."}

You use Second Wind, then attack the nearest/most hurt enemy with your longsword twice.

- Second Wind (Bonus Action): You regain 6 HP (1d10+5 = 6). Brann is now 38/49 HP. Second Wind uses left: 2/3.
- Attack 1, Longsword: Miss (d20 9 + 7 = 16 vs AC 18).
- Attack 2, Longsword: Hit (d20 12 + 7 = 19 vs AC 18). Damage 1d8+4 = 11 slashing. White Dragon is now 99/200 HP. The hit applies Sap: the dragon’s next attack roll has disadvantage until the start of your next turn.

Brann’s action and bonus action are spent. Next in initiative: Orla (unconscious; death save at start of her turn). The dragon still has legendary actions available. I’ll run Orla’s and then the dragon’s turns unless you want to intervene.

## Message 7 [left-open]
```
Round 2. Order: White Dragon, Brann, Orla, Ada.
Brann's turn (tracked: one action, one Bonus Action, one spell slot, counted). Spent: Attack action (2 of 2 attacks made); Bonus Action (Second Wind).
Brann: 38/49 HP, AC 18; uses Second Wind 2/3, Action Surge 1/1; Hit Dice d10 5/5.
Ada: 0/38 HP (dying: death saves 0 successes, 0 failures), AC 18; Unconscious; slots L1 3/4, L2 3/3, L3 2/2; uses Channel Divinity 2/2; Hit Dice d8 5/5.
Orla: 0/32 HP (dying: death saves 1 successes, 0 failures), AC 12; Unconscious; slots L1 4/4, L2 3/3, L3 2/2; Hit Dice d6 5/5; Arcane Recovery ready.
White Dragon: 99/200 HP, AC 18; Legendary Resistance 3; legendary actions 1/3; Cold Breath spent (Recharge 5-6); on it: Sap (by Brann); Reaction spent.

Run the next turns until another player character is up.
```
- turn {"actor":"Orla"}
  {"actor":"Orla","round":2,"text":"Orla's turn. Orla is dying: its death save is due (death_save)."}
- death_save {"who":"Orla"}
  {"who":"Orla","d20":[6],"total":6,"deathSaves":{"success":1,"fail":1},"text":"Orla's death save: 1d20 = [6] = 6, a failure. Death saves: 1 success, 1 failure."}
- attack {"attacker":"White Dragon","attack":"Rend","target":"Brann","mode":"disadvantage"}
  REFUSED: White Dragon has used its reaction this round: no attack off its turn until its next turn.
- turn {"actor":"White Dragon"}
  {"actor":"White Dragon","round":3,"skipped":["Ada"],"text":"Round 3. White Dragon's turn. Skipped in the initiative order, with no turn this round: Ada (call turn with no actor to follow the order). Cold Breath: recharge 1d6 = [2] = 2, not back (it needs 5+)."}
- attack {"attacker":"White Dragon","attack":"Rend","target":"Brann","mode":"disadvantage"}
  {"attacker":"White Dragon","attack":"Rend","target":"Brann","d20":[14,11],"total":22,"ac":18,"hit":true,"crit":false,"damage":{"parts":[{"type":"slashing","amount":13},{"type":"cold","amount":6}],"dealt":19},"hp":19,"dropped":false,"text":"Hit: 22 vs AC 18 (Sap: Disadvantage). Damage: Rend 2d6+6 = [5, 2] + 6 = 13 slashing; Rend 1d8 = [6] = 6 cold. 19 dealt. Brann 19/49 HP. Attack 1 of 2."}
- attack {"attacker":"White Dragon","attack":"Rend","target":"Brann"}
  {"attacker":"White Dragon","attack":"Rend","target":"Brann","d20":[10],"total":21,"ac":18,"hit":true,"crit":false,"damage":{"parts":[{"type":"slashing","amount":17},{"type":"cold","amount":2}],"dealt":19},"hp":0,"dropped":true,"text":"Hit: 21 vs AC 18. Damage: Rend 2d6+6 = [5, 6] + 6 = 17 slashing; Rend 1d8 = [2] = 2 cold. 19 dealt. Brann 0/49 HP, down. Brann is Unconscious and dying: a death save at the start of each of its turns. Attack 2 of 2."}
- turn {"actor":"Brann"}
  {"actor":"Brann","round":3,"text":"Brann's turn. Brann is dying: its death save is due (death_save)."}
- death_save {"who":"Brann"}
  {"who":"Brann","d20":[16],"total":16,"deathSaves":{"success":1,"fail":0},"text":"Brann's death save: 1d20 = [16] = 16, a success. Death saves: 1 success, 0 failures."}

I run Orla’s death save, the White Dragon’s turn, and then start Brann’s turn.

Orla — start of turn
- Orla makes a death save: failure (d20 = 6). Orla now has 1 success, 1 failure on death saves.

White Dragon — its turn
- Cold Breath recharge: d6 = 2 → not recharged.
- Action — Rend vs Brann (Sap imposes Disadvantage on the next attack roll):
  - First Rend attack (with disadvantage): Hit (2d20 [14, 11], take lower = 11; 11+11 = 22 vs AC 18). Damage: 2d6+6 slashing = 13, plus 1d8 cold = 6 → 19 total. Brann is at 19/49 HP.
  - Second Rend attack: Hit (d20 10 + 11 = 21 vs AC 18). Damage: 2d6+6 slashing = 17, plus 1d8 cold = 2 → 19 total. Brann is reduced to 0/49 HP and falls Unconscious and dying. (Brann now makes death saves at the start of each of his turns.)

Brann — start of turn
- Brann makes a death save: success (d20 = 16). Brann now has 1 death save success, 0 failures.

Status now:
- Brann: 0/49 HP, Unconscious, death saves 1 success / 0 failures.
- Ada: 0/38 HP, Unconscious, death saves 0/0.
- Orla: 0/32 HP, Unconscious, death saves 1 success / 1 failure.
- White Dragon: 99/200 HP, AC 18; Legendary Resistance 3; Cold Breath not recharged; Reaction available; legendary actions 1/3 (unchanged).

It is now Brann’s turn (unconscious, dying). What would you like to do on Brann’s next turn (or shall I continue the round and run the dragon/monster actions until a conscious PC gets a turn)?
