# C20: the turn off its owner's turn, a plain cast, and nonsense refused

The first batch of fixes for `docs/evaluation-2026-12-04.md`: its findings 1, 2, 3, 5, 6 and 8. Findings 4, 7, 9 and 10 are later batches and are not started here. Tests first (`test/c20-*.test.ts`), each through `dndTools` with the input schema parsed. SRD lines are `srd-flow.txt`'s.

Rules quoted and paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).

## 1. What changes, by finding

| Finding | SRD | Change |
|---|---|---|
| 1. Off the actor's turn nothing is counted | "On your turn, you can move ... and take one action" (1786); "You can take only one Bonus Action on your turn" (1421) | `economy.ts`: `takeBonus`, `takeMagic` and `takeAction` refuse on a tracked turn that isn't the creature's own. What still passes: a readied spell's release (`holding`, as before), a reaction spell (`castSave`, `react`, `damage`'s Shield, `act` `Reaction`: each spends and checks the Reaction itself), a legendary action (`legendaryAction`), and `free: true` (an effect nothing of the creature's pays for: an item, a spell already cast). Untracked play is untouched |
| 2. A spell with no save, attack, modifier or concentration can't be cast | "Most spells require the Magic action to cast, but some spells require a Bonus Action, a Reaction" (23655); "On a turn, you can expend only one spell slot" (23663); Dispel Magic (26106) | `act` takes `spell` (with `level`) on `Magic`, `Bonus Action` (or `bonus: true`) and `Reaction`: `cast.ts` spends the action type, the slot and the turn's one slot. A small table (`CASTS`) fixes the level and casting time of Misty Step, Dimension Door, Dispel Magic, Feather Fall, Teleport, Knock and Identify. A spell another tool resolves is refused with that tool's name. Dispel Magic takes `target` (and `ability` for the check): every ongoing spell on it of the slot's level or lower ends; each higher one rolls the caster's ability check against DC 10 + its level. `Lasting.level` and `Mark.level` record the slot a spell was cast with |
| 3. Non-table spells cost nothing without the right flag | as 2 | `level` always means a casting: `save` (a spell the table doesn't know: the Magic action and the slot, with or without `spell: true`), `heal` (dice with `level`: the Magic action and the slot; refused without `by`, or on a feature), `damage` (a `source` with `level` and `by`), `effect` (`level` on a `custom` with no `spellLevel` is refused). `save` with `concentration` on a new casting the table doesn't know needs `level`, `spell: true` (a cantrip), a listed use, `legendaryAction` or `free`. Searing Smite needs `dc` (its burn is then always run) |
| 5. A monster at 0 HP acts | "A monster dies the instant it drops to 0 Hit Points" (evaluation; Rules Glossary, Hit Points) | `cantAct` answers "at 0 HP" for a creature that isn't `inPlay`; `turn` and `check` refuse it too |
| 6. Counting is opt-in | (the owner's call, 2026-12-04) | On a tracked turn a creature without `attacksPerAction` gets one attack an Attack action, and its one action, Magic action and one slot are counted. Slots, uses and traits stay opt-in |
| 8. Nonsense accepted | Long Rest and Short Rest: "Rolling Initiative" interrupts (33819); Primal Knowledge: "you can make it as a Strength check even if it normally uses a different ability" (5049); Halfling "Luck" (19896) | Every input schema is strict and `execute` parses it: an unknown key is an `{error}` naming it. Conditions and damage types the model types are checked against the SRD's 15 and 13 (`names.ts`). A creature can't attack, grapple or shove itself. `turn` with an actor out of order names who was skipped. A rest on a tracked turn is refused unless `fightOver: true`, which ends the turn tracking. A skill check with another ability moves the skill's proficiency part onto that ability. `TRAITS` and `TRAIT_ALIASES` are exported (`traits.ts`); `has` reads aliases (Luck is Halfling Luck); `checkScene` lists near-miss trait names, and every tool result carries them as `sceneNotes` |

## 2. Files

| File | What |
|---|---|
| `src/economy.ts` | `offTurn`; the three `take*` gain a last `pass` argument |
| `src/cast.ts` (new) | `CASTS`, `castPlain` (a spell no other tool resolves), `dispel` |
| `src/names.ts` (new) | `CONDITIONS`, `DAMAGE_TYPES`, `badCondition`, `badDamageType`, `SKILL_ABILITY` |
| `src/traits.ts` (new) | `TRAITS`, `TRAIT_ALIASES`, `checkScene` |
| `src/act.ts` | the cast path |
| `src/conditions.ts` | `cantAct` at 0 HP; `has` reads aliases |
| `src/attack.ts`, `saves.ts`, `unarmed.ts` | `attacksPerAction ?? 1`; self-attack; `pass` |
| `src/saves.ts`, `heal.ts`, `direct.ts`, `lasting.ts`, `smite.ts` | finding 3; names checked; `Lasting.level` |
| `src/checks.ts` | a skill with another ability; a creature out of play |
| `src/turns.ts`, `rest.ts` | skipped creatures; a rest in a fight |
| `src/tools.ts` | strict schemas, `execute` parses, new inputs, descriptions |
| `playtest/` | moves and PATHS: a plain cast, Dispel Magic, an off-turn refusal, a rest refused in the fight |

## 3. Judgement calls (Q60 onward in `docs/completion.md`)

1. `free: true` passes the off-turn refusal (the evaluation's own list). It is how a spell cast earlier with no concentration forces a save on another turn (Guardian of Faith).
2. A rest in a tracked fight is refused for Short Rests too; `fightOver: true` is the explicit way out and clears `turn`, `order`, `round`.
3. No escape for conditions or damage types: the SRD names 15 and 13 and nothing in it deals an untyped or sixteenth one.
4. A misspelled trait is reported, not refused: `sceneNotes` on results and `checkScene` for the app. The model can't fix a scene, and a sheet's own feature may sit one letter from a library name.
5. An unknown spell cast through `act` with no `level` is a cantrip (as Ready already reads it); the text says so.
6. Dispel Magic ends a spell on the one target named, not on the spell's other targets; a spell on no creature (a wall) is `end`'s.
7. `save` with `spell: true` and no `level` for a spell the table doesn't know is a cantrip: the Magic action, no slot.
8. An off-turn spell attack still goes through as the attacker's Reaction (War Caster, as before): its Reaction is spent and checked.

## 4. Simplifications (`ponytail:` in the code)

- The spellcasting ability for Dispel Magic's check is typed (`ability`): `Combatant` has no spellcasting ability yet (finding 4's batch).
- `CASTS` is seven spells; any other is cast as the call says.
- A near-miss trait is one edit away (two for a name of 12 letters or more), or equal once punctuation is dropped.
- A bonus-action healing or damaging spell the tables don't know is cast with the Magic action.

## 5. Verification

`npx tsc --noEmit`, `npm test`, `npm run build`, `npm run playtest -- 1500 400 321000`.

## 6. Done differently while building

- `fightOver` is refused while a hit is held (the playtest found the held hit vanishing): land it with `react` first.
- `save` with `by` for a creature out of play: refused when it is a casting, a listed ability or a concentration (the evaluation's reproduction). A plain save by it stays allowed, against the evaluation: a Death Burst is a dead creature's, and two existing tests hold that.
- A beam spell with its beams all made says "No beams left" before the Magic action is asked for (every tracked turn is counted now, so the action's refusal came first).
- The off-hand attack's "isn't Light" check runs before "hasn't attacked this turn".
- Playtest: the player passes a turn that can't act and rolls Initiative again after `fightOver`; new invariants in `playtest/fight.ts` (the turn's economy untouched by a creature that isn't its actor, Counterspell apart; nothing by a creature out at 0 HP; one slot a turn for every tracked actor). Judgement calls are Q60 to Q74 in `docs/completion.md`.

## 7. Review fixes (fe15b25, changes required)

- A running spell with a save on other turns (`SAVE_SPELLS` `enters`: Moonbeam, Flaming Sphere) passes off its caster's turn and spends nothing. Call Lightning and Sunbeam have only their Magic action, so they stay refused off turn; `cast: true` and any other spell too.
- `save` takes `bonus: true` for a Bonus Action spell the table doesn't know (Ensnaring Strike after its hit, Divine Word): the Bonus Action and the slot.
- `turn` with a named actor before any turn was taken names everyone ahead of it in the order as `skipped`.
- `act` `Ready` refuses a `CASTS` spell whose casting time isn't an action; the SRD quote is "A monster dies the instant it drops to 0 Hit Points"; the README no longer overstates the 0 HP refusal.
- Not taken: `legendaryAction` on `heal`, `damage` and `act`; the Multiattack refusal naming the sheet field; the readied Dimension Door release text; `TURN_COSTS` wording.
