# dnd-toolset: design

## Why

Testing obvious_mimic_runner (om_runner) showed that an LLM DM holding the rules itself gets them wrong. It cast Eldritch Blast, one beam hit and one missed, and it applied damage as if both hit. It also had no idea how to handle Weapon Mastery. Moving those rules into server tools fixed them. solo-adventuring is still where om_runner was: `attack_roll` and `damage_roll` are separate calls, and Hex dice, smites, masteries and Bless are prompt text the model has to remember.

User direction (2026-10-29): "a D&D toolset library for running them that I can have in solo-adventuring, om_runner, and potentially in a automatic playtest for adventures (in the future)", "so it can be plugged into Mastra or any other similar TS libraries that consume tool definitions (probably ai-sdk in general)".

## Principle

Whenever the rules fix an answer, a tool computes and applies it. The model declares intent ("I attack the goblin with Eldritch Blast") and narrates the result. It never adds dice, decides hits or applies damage.

## Goals

- Pure rule functions over the library's own types: no storage, no LLM, no HTTP.
- Injectable dice (`Rng`), so a playtest can be seeded and repeated exactly.
- Tool definitions in the AI SDK shape (`{ description, inputSchema, execute }`, with zod 4 schemas). The AI SDK takes this shape as is, Mastra's agents take it too, and Mastra's `createTool` takes the same fields.
- Each app keeps its own storage and maps it to and from the library's `Scene` through a `Session` it supplies.
- 2024 rules, SRD 5.2.1 (CC-BY-4.0), attributed wherever the rules are paraphrased.

## Non-goals

- om_runner's gamebook parts (sections, the book's special rules) and its distance system. solo-adventuring has its own range bands.
- Narration, prompts and memory.
- A UI.

## Architecture calls

- **Seed:** om_runner's `src/play` is the reference implementation. It's tested and it went through the user's testing. Its modules import each other and its gamebook state (`resolve.ts` imports almost everything, `rolls.ts` imports `turn.ts` and `ai.ts`), so they get **ported** one at a time onto neutral types, with tests, not copied.
- **State:** a `Scene` holds the combatants, the marks (Hex, Hunter's Mark) and the current turn. A handler takes `(input, scene, rng)`, clones the scene and returns `{ scene, result }` or `{ error }`, so a refused call changes nothing.
- **Binding:** `dndTools(getSession)` returns the tools. `getSession(ctx)` gets the framework's second `execute` argument:
  - Wrapped in Mastra's `createTool`, that's Mastra's context, with `requestContext`. When Mastra runs an AI SDK tool directly it passes only the AI SDK options, so solo-adventuring wraps them.
  - In the AI SDK, it's the tool call's options (`experimental_context`).
- **Packaging:**
  - TypeScript in `src/`, built to `dist/` (`.js` and `.d.ts`), because Node won't strip types inside `node_modules`.
  - `prepare` builds it, so a git dependency pinned to a commit installs in both apps' Dockerfiles. The repository is private, so a Docker build needs git and a token (README, Install).
  - zod is a peer dependency, so the app's zod copy is the only one.
- **Turns:**
  - Per-turn limits (Eldritch Blast's beams, Cleave, Sneak Attack, the smite) live in `scene.turn`.
  - Effects that run to the start or the end of someone's next turn (Vex, Sap, Slow) live in `scene.effects`. Each one counts down on its author's turn starts.
  - Spells' and features' lasting effects live in `scene.lasting`, one per creature they're on, with their mods copied in (an app can add its own). Those with a count (`left`: Dodge, Shield, Divine Favor) count down on their author's turn starts; a concentration spell's last until its concentration ends.
  - A spell cast with the Ready action is a Lasting on its caster (`held`, with `conc` and `left: 0`), so whatever ends an effect ends the hold; the spell's own tool releases it, because every casting passes `takeMagic` and `castSlot`, which find it held (`src/ready.ts`).
  - The app calls `nextTurn(scene, actorId, rng)` (or `startTurn`, which rolls nothing) from its initiative tool. That turn is tracked: an attack by anyone else is off-turn (an opportunity attack), so the model needn't say so.
  - Without `startTurn`, an attack by a different actor starts that actor's turn, unless the model marks it `reaction`. This is a fallback; it misses a turn with no attack in it.

## Roadmap (one plan per slice)

1. **Slice 1: attacks** (done).
   - Seeded dice.
   - Damage defenses.
   - One `attack` tool that rolls to hit, then rolls and applies damage only on a hit, doubling dice on a crit.
   - Eldritch Blast: one call per beam, with the server counting the beams.
   - Hex and Hunter's Mark riders, plus a `mark` tool to place and move them.
   - The AI SDK contract test.
2. **Slice 2: weapon masteries** (done): Vex, Topple, Sap, Slow, Push, Graze and Cleave (om_runner `masteries.ts`). Push and Slow are reported, not moved, because the library has no distances. Nick moves to the action economy (8).
3. **Per-hit riders and 0 HP:**
   - Slice 3a (done 2026-11-01, plan `docs/plans/2026-11-01-slice-3a-riders.md`): Sneak Attack (once per turn) and Divine, Searing and Shining Smite. Cunning Strike: done 2026-11-06 (Poison, Trip, Withdraw), Devious Strikes in slice 17. Paladin's Smite's free cast is a listed use (C4).
   - With solo's phase 2 (library side done 2026-11-03, plan `docs/plans/2026-11-03-solo-phase-2-foes.md`): a `dying` creature can be attacked (Unconscious makes a melee hit a crit), and `hold`/`resolvePending` land a hit after the target's reaction (Shield, Uncanny Dodge). The app counts the death save failures.
   - Slice 3b (done 2026-11-06, plan `docs/plans/2026-11-06-slice-3b-death-healing.md`): 0 HP and death saves for a creature with `deathSaves` (dying, failures from damage, massive damage, Stable), the `death_save` and `heal` tools. A creature without `deathSaves` is out at 0 HP, and an app may still count death saves itself.
4. **Conditions and spell effects on rolls and AC:** (4a, the conditions on attack rolls: done 2026-11-03, plan `docs/plans/2026-11-03-slice-4a-conditions.md`; 4b, saving throws: done 2026-11-06, plan `docs/plans/2026-11-06-slice-4b-saves.md`)
   - Saving throws (4b): a `save` tool for one creature or many, the damage rolled once, half or none on a success, conditions on a failure; auto-fails, Evasion, Magic Resistance, Danger Sense, Legendary Resistance; cover on attacks and DEX saves.
   - Lasting effects and concentration (4c, done 2026-11-06, plan `docs/plans/2026-11-06-slice-4c-lasting.md`): `Scene.lasting`, the `effect` tool's curated table (Bless, Bane, Shield of Faith, Faerie Fire, Haste, Hold Person and the rest, plus Dodge, Rage and Reckless Attack), read by `attack` and `save`; concentration kept by the library, with its CON save in `land`; the `end` tool; `save`'s lasting failures.
   - The turn's clock (4d, done 2026-11-06, plan `docs/plans/2026-11-06-slice-4d-turns.md`): `nextTurn` and the `turn` tool: the ending turn's repeat saves, then the new turn's expiries, Heroism's temporary HP and Searing Smite's burn.
   - Checks, direct damage, conditions, initiative (4e, done 2026-11-06, plan `docs/plans/2026-11-06-slice-4e-checks-damage-conditions.md`): the `check`, `damage`, `condition` and `initiative` tools; `turn` follows the rolled order and counts rounds.
   - Conditions' Advantage and Disadvantage: Prone (Topple's), Blinded, Invisible, Restrained, Poisoned. Paralyzed's and Unconscious's crits. A tool to end a condition (standing up from Prone).
   - Bless, Bane, Shield of Faith, Faerie Fire, Haste, Mage Armor (slice 19) and the rest of om_runner Phase 5.
   - Save spells' conditions, with repeat saves: done (Sleep, Sunburst, Hold Person, save's repeat).
5. **Class features and monster features**, new in both apps:
   - 5a (done 2026-11-06, plan `docs/plans/2026-11-06-slice-5a-reactions-monsters.md`): reactions (one a round), legendary actions, Recharge, Pack Tactics; `save`'s timed failures (`until`, `rounds`, `hurtEnds`: Stunning Strike, Turn Undead). Lay on Hands and Second Wind are `heal`'s amount and dice; Rage, Reckless Attack, Dodge are `effect`'s; Uncanny Dodge is `resolvePending`'s halve.
   - 5b (done 2026-11-06, plan `docs/plans/2026-11-06-slice-5b-grapple-charm-fortitude.md`): conditions held by a creature (`condition`'s `by`: Grappled's Disadvantage and its end, Charmed's bar), Undead Fortitude, Exhaustion 6 from a save, surprise.
   - Bardic Inspiration (done 2026-11-06): the `inspire` tool and `inspired` on attack, save, check and death save.
   - Metamagic, Wild Shape, Devious Strikes and Deflect Attacks, Feral Instinct, Aura of Protection: done 2026-11-16 (slices 15-18). Monk Focus Points (slice 20) and Arcane Recovery (the completion run, C3) followed. Of om_runner's Phase 6 only Repelling Blast is left: it needs distances, which the library doesn't have. (Channel Divinity's Turn Undead and Divine Spark are `save` and `heal` calls.)
6. **App adoption:** parked 2026-12-01 until the library is complete (the owner's call); what had been done by then:
   - solo-adventuring maps its sheet and encounter tracker to a `Scene` and swaps `attack_roll`/`damage_roll` for `attack`.
     - Phase 1 (2026-11-01, solo branch `dnd-toolset-attack`, plan `docs/plans/2026-11-01-solo-attack.md`): the player's attacks on tracked creatures, with the player's own d20. Foes still use `attack_roll`, so Sap is a text cue for now.
     - Phase 2 (done 2026-11-06 on the same branch, main merged in): foes' attacks through `attack` (`attacker`; the PC's AC from D&D Beyond on its row, `encounter update ac`; a hit the player can react to waits for Shield or Uncanny Dodge, and `encounter next` lands it unanswered and ends Shield at the PC's turn). Solo's own `save` and `heal` tools wrap `resolveSave` and `resolveHeal` over the tracker and the sheet (DM prompt v64).
     - Still solo's own: checks, initiative, concentration checks, death saves, effects and conditions (its tracker and sheet keep them), and turns (`encounter next`).
     - The dependency (2026-11-06): the private repository `wastrilith2k/dnd-toolset`, pinned by commit; solo's image gets it with git and a token passed as a BuildKit secret (README, Install).
   - om_runner swaps its modules for the library's, one at a time, with its tests as the gate.
7. **Automatic playtest:** a minimal one done 2026-12-01 (plan `docs/plans/2026-12-01-c5-playtest.md`): `npm run playtest`, seeded random fights through the tools with invariants, and 40 of them in `npm test`. A model-driven playtest of adventures is still later.
8. **Action economy**, when an app needs it: the Attack action's attacks (Extra Attack), the Light extra attack and Nick, the Bonus Action, and reactions (om_runner `resolve.ts` attackEconomy).
   - Reactions: done in 5a. The Attack action's attacks, opt-in with `attacksPerAction`, Action Surge's `extraAction`, the off-hand attack once a turn after one: done 2026-11-06 (plan `docs/plans/2026-11-06-slice-8-attack-action.md`).
   - Nick and the Bonus Actions: done in slice 20. A spell's action against the Attack action, and one slot a turn: done 2026-12-01 (plan `docs/plans/2026-12-01-c2-actions.md`).
9. **The common spells by name** (done 2026-11-07, plan `docs/plans/2026-11-07-slice-9-spells.md`): `save`'s `source` brings a spell's ability, dice at its slot or its caster's `level`, targets and failure (Fireball, Sacred Flame, Spirit Guardians' concentration, Hypnotic Pattern); `attack`'s `level` upcasts a spell attack and applies its rider (Guiding Bolt, Chill Touch, Shocking Grasp, Ray of Sickness, Vampiric Touch, Scorching Ray's rays); `damage` knows Magic Missile's darts.
10. **Grapple and Shove** (done 2026-11-07, plan `docs/plans/2026-11-07-slice-10-grapple-shove.md`): the `grapple` and `shove` tools, an Unarmed Strike's options: the target's better STR or DEX save against 8 + STR + Proficiency Bonus, Grappled held by the attacker or Prone or a push, one of the Attack action's attacks.
11. **Rests and Hide** (done 2026-11-07, plan `docs/plans/2026-11-07-slice-11-rest-hide.md`): the `rest` tool (a Short Rest's Hit Point Dice, a Long Rest's full HP and Hit Point Dice, the 2024 rule) and the `hide` tool (DC 15 Stealth, Invisible until its attack roll or spell, found by Perception against its total).
12. **Every fight's features** (done 2026-11-07, plan `docs/plans/2026-11-07-slice-12-features.md`): Stunning Strike (both outcomes) and Sleep (its two saves) by name in `save`, Slow in `effect`, Indomitable on `save`, Relentless Rage in `land`.
13. **Heroic Inspiration and falling** (done 2026-11-07, plan `docs/plans/2026-11-07-slice-13-heroic-fall.md`): `heroic` rerolls a failed d20 on attack, save, check and death save; `inspire` gives it; `damage`'s `fall`.
14. **Regeneration and Protection from Evil and Good** (done 2026-11-07, plan `docs/plans/2026-11-07-slice-14-regeneration-protection.md`): `Combatant.regenerate` (the Troll's acid and fire, at 0 HP), Protection from Evil and Good's Disadvantage by creature type (`Mods.foes`).
15. **Metamagic** (done 2026-11-16, plan `docs/plans/2026-11-16-slice-15-metamagic.md`): `Combatant.sorcery` and `metamagic`; `metamagic` on `save`, spell `attack` and `effect` (Careful, Empowered, Extended, Heightened, Seeking, Transmuted applied; Distant and Subtle spent and said; Quickened takes the Bonus Action; Twinned, corrected 2026-12-01 to SRD 5.2.1: 1 point, one effective level higher, only for a spell that takes one more creature a level); a Long Rest restores the points. C7 (2026-12-01) corrected Quickened, Extended and Heightened to the SRD text (docs/srd-audit.md).
16. **Wild Shape** (done 2026-11-16, plan `docs/plans/2026-11-16-slice-16-wild-shape.md`): `Combatant.wild`, `BEASTS`, the `wild_shape` tool; the form is a lasting effect that `release` ends at 0 HP, death or Incapacitated.
17. **Devious Strikes** (done 2026-11-16, plan docs/plans/2026-11-16-slice-17-devious-strikes.md): attack cunning takes Daze, Obscure and Knock Out at Rogue level 14.
18. **Deflect Attacks, Feral Instinct, Aura of Protection** (done 2026-11-16, plan docs/plans/2026-11-16-slice-18-class-features.md): resolvePending deflect, a trait on initiative, an effect on saves. Monk Focus Points and Bonus Actions stay with slice 8.
19. **Mage Armor** (done 2026-11-18, plan docs/plans/2026-11-18-slice-19-mage-armor.md): Mods.base, effect "Mage Armor" (13 + the target's DEX modifier). The slice 4 leftovers are closed.
20. **Bonus Actions, Nick, Focus Points** (done 2026-11-29, plan docs/plans/2026-11-29-slice-20-bonus-actions.md): Turn.bonus (economy.ts), the focus tool, attack's flurry and martialArts. A spell's action against the Attack action: done in the completion run (C2).

The completion run (2026-12-01) is tracked in `docs/completion.md`.
Features of level 17 and higher and the epic boons (C17, built 2026-12-03, plan `docs/plans/2026-12-03-c17-high-level.md`): `Combatant.scores` (an ability score, set only where a rule reads one: `str` for Indomitable Might, `str` or `dex` for Overwhelming Strike), `Combatant.prowess`, `Turn.apotheosis`; `capstones.ts` and `boons.ts`; `strokeOfLuck`, `prowess`, `fate` on the rolls; `castSlot` takes the Rng (the Boon of Spell Recall's d4); `land` takes the dealer (`by`: Overcome Defenses).
Wards and a readied spell (C18, built 2026-12-03, plan `docs/plans/2026-12-03-c18-wards.md`): `Lasting.images`, `Lasting.sanctuary`, `Lasting.held`; `Mods.resist` may hold `"all"`; `wards.ts` (Mirror Image's d6s and Sanctuary's save in `attack`, the save in `save` and `damage`, Warding Bond's share last in `land`) and `ready.ts` (`act` `Ready` with `spell`); `attack` takes `instead` and answers `mirror` and `sanctuary`.
The shape-changing spells (C19, built 2026-12-03, plan `docs/plans/2026-12-03-c19-shapes.md`): Polymorph, Animal Shapes, Shapechange and True Polymorph are `EFFECTS` rows cast with `effect` (`form`, `permanent`); `forms.ts` swaps every Combatant key that isn't the creature's own state (`FormKept`) into `Lasting.was` and back; `Combatant.cr`, `Scene.forms` (the stat blocks the app supplies), `HIGH_BEASTS`; `release` ends only Wild Shape's form on Incapacitated or a drop to 0 HP, a spell's form once its bearer is out of play.
Turn economy for everyone, the plain cast and refused nonsense (C20, built 2026-12-04, plan `docs/plans/2026-12-04-c20-economy-and-nonsense.md`, from findings 1, 2, 3, 5, 6 and 8 of `docs/evaluation-2026-12-04.md`): on a tracked turn every creature is counted (one attack an Attack action unless `attacksPerAction` gives more, one action, one Magic action, one Bonus Action, one spell slot), and an action or Bonus Action off the creature's own turn is refused (`economy.ts` `notTurn`): off it a creature has its Reaction (a reaction spell, a readied spell's release, an Opportunity Attack), a legendary action, or `free`. `cast.ts`: `act` with `spell` on `Magic`, `Bonus Action` or `Reaction` casts a spell no other tool resolves (`CASTS`: Misty Step, Dimension Door, Dispel Magic, Feather Fall, Teleport, Knock, Identify; any other as the call says), and Dispel Magic ends the target's ongoing spells of its slot's level or lower, a higher one on the caster's check against DC 10 + its level (`Lasting.level`, `Mark.level` keep an upcast's slot). A `level` always means a casting (`save`, `heal`, `damage`); a custom effect's `level` needs `spellLevel`; Searing Smite needs `dc`. A creature at 0 HP with no death saves can't act, check or take a turn (`cantAct`). `names.ts` (`CONDITIONS`, `DAMAGE_TYPES`: anything else is refused), `traits.ts` (`TRAITS`, `TRAIT_ALIASES`, `checkScene`: a near-miss trait rides on every result as `sceneNotes`); every input schema is strict and `execute` parses it itself, so an unknown key is an `{error}`; a self-attack is refused; `turn` out of order returns `skipped`; `rest` in a tracked fight needs `fightOver`; a skill named with another ability moves its proficiency onto it.
The rules a model had to remember (C21, built 2026-12-04, plan `docs/plans/2026-12-04-c21-remembered-rules.md`, from findings 7 and 10 of `docs/evaluation-2026-12-04.md`): `reactions.ts` (`reactionsOf`: what a target could answer a hit with, so `attack` holds it), `PendingHit.after` (a held hit's mastery, Cunning and Brutal Strike, Cleave), `react` `redirect`, `Turn.saved` (once a turn), `later.ts` and `Lasting.tick.end` (damage at the end of a next turn), `Turn.leap` (Chromatic Orb), `gear.ts` (thrown gear and Quivering Palm: one attack, a computed DC), `Lasting.oil`, cantrip dice by level, `keepLegendary`, `legendaryAction` on `act`, `heal` and `damage`, the default `back`, the Initiative regains. Its guesses are Q75 to Q89.
The numbers the rules fix come from the sheet and the tables (C22, built 2026-12-04, plan `docs/plans/2026-12-04-c22-fixed-numbers.md`, from finding 4 of `docs/evaluation-2026-12-04.md`): `sheet.ts` reads the spell save DC, the spellcasting modifier and the level; `fixed.ts` holds the features that only did bookkeeping and refuses typed numbers a table contradicts; `riders.ts` applies a stat block's hit riders, which the Beast tables now carry. The generic spell rows are C23's. Guesses: Q100 to Q114 in `docs/completion.md`.
Usable by a model, adoptable by an app (C24, built 2026-12-04, in review, plan `docs/plans/2026-12-04-c24-usable.md`, from findings 6 and 9 and "Adoption readiness" of `docs/evaluation-2026-12-04.md`): `status.ts` (`summarize`, `statusText`, the `status` tool: a read that never saves), `audit.ts` (`auditScene`: what a mapping leaves uncounted, from the fields the handlers read), `example.ts` (a PC and a monster with every switch on), `brief.ts` (the short text a model is sent: 44,990 characters from 103,835, held under 45,000 by `test/c24-help.test.ts`) and `help.ts` (the `help` tool: the reference text of `tools.ts` on demand, the names each tool knows from its tables, and `nearName`, which refuses a misspelled known name where free text is allowed; `srd-spells.ts` keeps one SRD spell from being read as another). The descriptions in `tools.ts` are now the reference, not what is sent: edit both when a tool changes.
The second evaluation's findings (C25, built 2026-12-04, in review, plan `docs/plans/2026-12-04-c25-second-evaluation.md`, from `docs/evaluation-2026-12-04-second.md`): `owns.ts` (`GRANTS`, `owns`, `lacks`: a feature run by name needs its owner; once-a-rest features on `spent`; `Turn.hitters` for Stunning Strike's hit); `economy.ts` `swapOf` and `takeMagic` (a Multiattack's swap is one of its attacks), `slots.ts` `versionOf` and `pactLevel`, `Turn.rays` (a legendary action's beam spell); `srd-conc.ts` (the SRD's concentration spells, recorded by `cast.ts`); `spells.ts` `builtAttack`; a `told` marker for Command (`turns.ts`); `conditions.ts` `ownRow` for every table lookup by a given name.
Spell slots (opt-in), Arcane Recovery and Font of Magic: done 2026-12-01 (plan `docs/plans/2026-12-01-c3-spell-slots.md`).
Limited-use features (opt-in), Cunning Action, Hide and Dodge as actions: done 2026-12-01 (plan `docs/plans/2026-12-01-c4-limited-uses.md`).
