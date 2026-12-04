# C23b: the `generic` rows that aren't spells become the tools'

The fourth batch for `docs/evaluation-2026-12-04.md`, finding 4: the 66 `generic` rows of `classes.md` (32), `monsters.md` (11), `rules.md` (9), `species-feats.md` (9) and `equipment.md` (5), plus the review notes C21 and C22 left open. C23a (the `generic` spell rows) is built at the same time in another branch, so nothing here touches `spells.ts`, and the edits to shared files (`saves.ts`, `lasting.ts`, `attack.ts`, `heal.ts`, `direct.ts`, `tools.ts`) are a few lines each: the rules live in new modules. Tests first (`test/c23b-*.test.ts`), each through `dndTools` with the input schema parsed. SRD lines are `srd-flow.txt`'s.

Rules quoted and paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).

## 1. The policy (C22's, carried on)

A number the rules fix is read from the sheet or a table, by the feature's, item's or trait's name; a typed one that contradicts it is refused. Where a part is positional (who is in an aura, whether it is in sunlight) the model names the creatures and the tool computes the rest, and the result text says what is left.

## 2. The mechanisms

| Mechanism | What it is | Rows it closes |
|---|---|---|
| `Combatant.actions` (`StatAction`) | A stat block's own save or damage action by name, as `attacks` holds its attack rolls: ability, DC, dice, half, conditions, repeat, rounds, escape DC, size limit, `needs` (a condition the target must have), `then` (a second failure), `each` (damage at the start of each of its turns while it holds: a Swallow), `touch` (a melee attacker who hits it takes the damage), `passive` (it works when its creature can't act: a Death Burst). `save` and `damage` by `source` and `by` read it; typed numbers that differ are refused. An own action wins over a spell of the same name (a Giant Spider's Web) | monsters: the save notation, condition breaths, Frightful Presence, Swallow and Engulf (save, conditions, acid), Constrict, Trample, Death Burst, Fire Aura, spell-like actions |
| `free` names a payer | `free: "Divine Intervention"`, `"Natural Recovery"`, `"Ritual"`, `"Spell Scroll"`, or any entry in the caster's `uses` (a stat block's "Divine Aid (2/Day)"): the tool checks the feature's own limits and spends the use; the casting's action is still taken. A scroll sets its own DC and attack bonus by the spell's level. `Combatant.atWill` lists the spells a creature casts at their lowest level with no slot (Spell Mastery, an imp's Invisibility) | Divine Intervention, Natural Recovery (its casting), Ritual Adept, Spell Mastery, Spell Scroll, Invisibility as an action, spell-like actions |
| Strikes by trait (`strikes.ts`) | Extra damage on a hit, from the trait and the sheet's level: Frenzy, Divine Strike, Primal Strike, Radiant Strikes, Lifedrinker; `attack` `strikeType` is the type where the rule gives a choice. Multiattack Defense and Escape the Horde are read on the roll | Frenzy, Divine Strike, Improved Blessed Strikes, Primal Strike, Radiant Strikes, Lifedrinker, Defensive Tactics |
| Feature effects (`feature-effects.ts`) | `effect` by name, with the trait, the cost and the numbers from the sheet: Sacred Weapon, Superior Defense, Nature's Veil, Large Form, Nature's Sanctuary, Holy Nimbus, Merge with Shadows, Shadowy Form, Gift of the Protectors, Basic Poison, Antitoxin, Sunlight, Burning, Suffocating. Mindless Rage rides Rage, and Aura of Courage and Aura of Devotion ride Aura of Protection, by the trait | those rows; Sunlight Sensitivity; Burning and Suffocation |
| Feature saves, heals, damage and conditions (`fixed.ts`, `features.ts`) | `save` by `source`: Abjure Foes, Land's Aid, Caltrops, Ball Bearings, Hunting Trap, Malnutrition, the 14 sample poisons. `heal`: Fiendish Vigor, Land's Aid, Improved Blessed Strikes, Lifedrinker (a Hit Point Die). `damage`: Fire's Burn, Frost's Chill, Storm's Thunder, Superior Hunter's Prey, Holy Nimbus. `condition`: Hill's Tumble, Dropping Prone, Dehydration | those rows |
| Traits read where the rule applies | Gnomish Cunning (saves), Powerful Build (`check` `ends: "Grappled"`), Resourceful (`rest`), Relentless Endurance (0 HP), Heroic Warrior (turn start), Self-Restoration (`end`), Blessed Healer (`heal`), Smite of Protection (`smite`), Sculpt Spells (`save` `sculpt`), Fast Hands (`act`) | those rows |
| `check` | `gear` (Manacles, Chain, Rope, Lock, Hunting Trap: the ability, skill and DC, the precondition, what a success does), `influence` with `attitude` (DC 15 or the creature's Intelligence score, Advantage against a Friendly creature or one it has Charmed, Disadvantage against a Hostile one) | Manacles and the rest; Influence; the charmer's Advantage |
| `act` | Search and Study with `skill` roll their Wisdom or Intelligence check; Ready with no spell is remembered, so `attack` `reaction: true` knows a readied attack from an Opportunity Attack | Search, Study, Utilize; a readied attack; Help (built in C14: the row was stale) |
| `Combatant.levels` | Class levels by class name (`{ fighter: 2, wizard: 5 }`): a class feature reads its own class's, `level` staying the character's | review note (Q102) |

## 3. Row by row

`tool` unless said. Rows that stay `generic`, and why:

- **rules: a condition put on directly, timed or held** (33002): the route itself. Every SRD rule that gives a condition has its own row and tool; this one is for a rule from outside the SRD's tables (an adventure's own hazard), whose duration and escape DC only its text has.
- **rules: traps** (split from "Poison, traps", 35449): the eight sample traps each carry an "At Higher Levels" table of DC and dice by level band. Bounded (a table), not built in this batch; the poisons are.
- **monsters: a Swallow's regurgitation** (split from "Swallow, Engulf", 44823): "takes 30 damage or more on a single turn from the swallowed creature" needs a tally of damage by dealer and turn that `Turn` doesn't keep. The save, the conditions and the acid each turn are the tool's.

Moved to `app`, with the sentence:

- **rules: Dehydration and Malnutrition's clock** stays in the hazards row as the app's part: "at the day's end" (33294, 33858) is a day count, which the Scene doesn't hold; the save and the Exhaustion level are the tool's.

Corrected against the SRD (the old row was wrong): **Poison, Basic** has no save in SRD 5.2.1 ("takes an extra 1d4 Poison damage", 22468), and the Bonus Action coats the weapon for 1 minute or one hit.

## 4. Review notes closed

1. Empowered Evocation and Sculpt Spells check the spell's school (`schools.ts`, the SRD's Evocation spells); Elemental Affinity checks `Combatant.affinity` when the sheet has it.
2. A grapple a form's attack made ends with the form.
3. `Combatant.levels` (above).
4. An own action wins over a spell of its name.
5. Channel Divinity refuses `notSheet`.
6. `smite` takes `notSheet`.
7. A held hit's text says when Shield's +5 can't turn it.
8. An unlisted Unarmed Strike of a creature with Martial Arts is the Monk's (the higher of STR and DEX, its Martial Arts die), or refused naming the level it lacks.
9. Thrown gear with no `by` says that no throw was counted.

## 5. Sheet fields added

`Combatant.actions`, `levels`, `atWill`, `affinity`, `spent`; `Attack.pact`; `Scene.freeCast` (transient: the payer named by `free`, consumed by the casting).

## 6. Judgement calls (Q150 onward in `docs/completion.md`)

Listed there: the aura's immunity ends a condition it should only suspend; Fire's Burn isn't doubled on a Critical Hit; a strike's "you can" is always taken; Divine Intervention keeps the spell's own casting time; one trait-effect applies to every weapon where the rule names one; the Ready marker; Relentless Endurance and Heroic Warrior are applied by themselves.

## 7. Simplifications (`ponytail:` in the code)

Each is marked where it lives; the plan's "Done differently" lists what changed while building.

## 8. Verification

`npx tsc --noEmit`, `npm test`, `npm run build`, `npm run playtest -- 1500 400 391000`.

## 9. Done differently

- No `schools.ts`: the Evocation and Ritual lists live in `freecast.ts` with the payers that read them.
- Open Hand Technique goes through `save` (`source: "Open Hand Technique: Topple"` or `": Push"`) and `effect` (`name: "Addle"`), not the `focus` tool: it costs no Focus Point of its own.
- A Chain or Rope bind records the bind and tells the model to add Restrained when the legs are bound (Q158), instead of adding it: the rule's "if".
- A Spell Scroll can hold a cantrip (the SRD's table has a cantrip row): `free: "Spell Scroll"` is the one payer a cantrip takes.
- Natural Recovery's slots go through `rest` `recover` (Arcane Recovery's input), tracked in `spent`.
- `sheetLevel` takes a class, so Rage reads `levels.barbarian`.
- Help's row was stale (built in C14), and so was the Beast attack rider's (built in C22): both are `tool` with no new code beyond a form's grapple ending with the form.
- Existing tests changed: none. New test files: `test/c23b-actions.test.ts`, `c23b-effects.test.ts`, `c23b-traits.test.ts`, `c23b-checks.test.ts`, `c23b-more.test.ts`.
- The playtest plays the new routes (`playtest/moves.ts`) and insists on 15 new rule paths (`playtest/paths.ts`).

## 10. Review (of 3fc413a)

Fixed, each with a test in `test/c23b-review.test.ts`:

1. A named payer (Divine Intervention, Natural Recovery, a `uses` entry) casts at the spell's own level, as a ritual does: no free upcast.
2. Open Hand Technique needs a Flurry of Blows hit (`Turn.flurried`, set by `attack` `flurry: true`) and consumes it: one effect for each hit. `test/c23b-more.test.ts` (this batch's own) now makes its strikes with Flurry.
3. A Swallow ends when its swallower dies (`release`).
4. Gift of the Protectors, once triggered, is on its Warlock's `spent` until a Long Rest.
5. Animal Messenger is in the Ritual list (29 spells).
6. `check` with an empty `gear` and `save` with a `by` that isn't in the scene are refused instead of throwing.
7. Large Form and Holy Nimbus are once a Long Rest with no `uses` entry too (`spent`).

Also: the bind text says how to add Restrained. Not taken: a `uses` entry of any name still pays for any spell (the tool can't tell a wand's entry from Second Wind's: the model's to name the right one); a passive action can be repeated while its creature lives; the Hunting Trap, Nature's Veil and Spider's Sting text points.

## 11. Re-check and the merge of C23a (af4c2ba)

- A held Flurry hit that lands marks `Turn.flurried` too (`PendingHit.flurry`), and `flurried` is a list: one effect for each hit.
- C23a merged in: `rollDice` takes both the weapon (Sacred Weapon) and the spell flag (Magic Weapon); a spell of a stat action's name is looked up through `saveSpell` only when the creature has no such action; `effect` reads `effectDef`, then the feature effects; `Mods.advVs` was added by both batches with the same meaning, and one of the two identical loops in `saveThrow` was dropped. The playtest got one move for Font of Inspiration, which the merged move order no longer reached within the gate's 400 fights. No test of either batch was changed for the merge.
