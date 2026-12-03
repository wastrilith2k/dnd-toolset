# Completion run (started 2026-12-01)

**Goal:** finish dnd-toolset before any app adopts more of it. "Complete" here means: every combat and rest rule with a fixed answer, that the library's state can hold, is the tools' job; the roadmap's open items are closed; and a seeded playtest proves the tools hold together.

**How each item runs:** plan in `docs/plans/`, tests with the implementation, a review by a fresh subagent that ends in APPROVE or CHANGES REQUIRED, fixes and a re-check, merge into `main` only on APPROVE, push.

## Next actions

| # | Item | State |
|---|---|---|
| C1 | **Close known rules gaps** in what's built: Metamagic charged once a casting on a beam spell; the better of two Paladins' auras; Improved Cunning Strike (two effects, Rogue 11); Patient Defense's temporary HP (Monk 10); Flaming Sphere's later call is a Bonus Action; the off-hand attack needs Light weapons when the scene says which are; a dead creature's lasting effects don't linger | merged 2026-12-01 (approved on the second pass) |
| C2 | **A spell's action against the Attack action** (the last of roadmap slice 8), and one spell slot a turn | merged 2026-12-01 (approved on the second pass) |
| C3 | **Spell slots**, opt-in: casting spends one, rests restore them, Arcane Recovery, Sorcery Points to and from slots | merged 2026-12-01 (approved on the fourth pass) |
| C4 | **Limited-use features**, opt-in: Rage, Action Surge, Second Wind, Lay on Hands, Channel Divinity, Bardic Inspiration, a monster's X/Day; Cunning Action | merged 2026-12-01 (approved on the third pass) |
| C5 | **Seeded headless playtest** (roadmap slice 7, minimal): random fights through the tools, with invariants checked after every call, as an eval gate | merged 2026-12-01 (approved on the third pass) |
| C6 | **Audit**: tool descriptions, README, design.md and STATUS.md against what the code does | merged 2026-12-01 (approved on the third pass); it also corrected Twinned Spell |
| C7 | **SRD check, features**: three reviewers compared the built rules with the SRD 5.2.1 PDF (`docs/srd-audit.md`); class features, traits and Metamagic fixed | merged 2026-12-01 (approved on the second pass) |
| C8 | **SRD check, core combat**: conditions, grapple escape, 0 HP with temporary HP, Vex, Charmed | merged 2026-12-01 (approved on the second pass) |
| C9 | **SRD check, spells and stat blocks** | merged 2026-12-01 (approved on the second pass) |
| C10 | **Reactions as tools** (`docs/evaluation-2026-12-02.md`, E1): `hold` on `attack`, a `react` tool | merged 2026-12-02 (approved on the second pass) |
| C11 | **Generic lasting effects and the buffs done wrong** (E2, E3, E5, E6): Haste, Rage's clock and Strength test, Faerie Fire against Invisible, an `effect` that takes any mods | merged 2026-12-02 (approved on the second pass) |
| C12 | **What the tool rolls that the model can't change** (E4, E7): a crit range, reroll traits, once-a-turn rider dice, the turn's action for save-based and breath actions and legendary actions | merged 2026-12-02 (approved on the second pass) |
| C13 | **Knock-out, revive, remove Exhaustion, a `player` marker for `d20`, and the coverage table** (E8, E9, E10) | merged 2026-12-02 (approved on the second pass) |
| C14 | **Counted actions and reactions** (coverage gaps): Dash, Disengage, Help, Ready and the other actions with no tool, a monster's Bonus Action, reactions beyond `react`'s four (Counterspell, a monster's own), concentration on a spell with no condition or modifier | merged 2026-12-03 (approved on the second pass) |
| C15 | **Roll modifiers**: seeing Invisible, Great Weapon and Two-Weapon Fighting, Advantage that belongs to a creature, armor training, damage-die mods, a bare die, Life Drain, Swarm | merged 2026-12-03 (approved on the third pass) |
| C16 | **Class features and resource trades**: Brutal Strike, Tactical Mind, Horde Breaker, Potent Cantrip, the Life domain's healing, Restoring Touch, Eldritch Smite, resources off a rest, reactions on others' rolls | merged 2026-12-03 (approved on the third pass) |

**Not on the list** (see Q3): distances and positions, magic items and potion effects beyond healing, class features that are narration or judgement, and moving any app onto the library.

## Questions, with the guess I acted on

| # | Question | My guess (implemented) | To change it |
|---|---|---|---|
| Q1 | "I'm fine meeting the stack branch into main": merge solo's `dnd-toolset-attack` now? | **No: left unmerged.** I read it as "merging the attack branch is fine by you", but you then said you don't want the library used in another project until it's complete, and merging is what puts it into solo's `main` (and risks production if it pulls on its own). Leaving it is the choice that can be undone. | Say "merge it": a PR, then `docs/deploy-dnd-toolset.md` on that branch for the server |
| Q2 | What does "complete" mean? | The goal paragraph above | Name what to add or drop |
| Q3 | Distances, magic items, narration features: in or out? | **Out.** `docs/design.md` already makes distances and the gamebook's parts non-goals | Ask for any of them as a new item |
| Q4 | Does "merge it in if the subagent approves" include pushing? | **Yes**, push `main` after each approved merge (you asked for everything merged in) | Say to keep merges local |
| Q5 | Must a re-check after fixes also be a fresh subagent? | **No.** The first review of each item is a fresh subagent; the same one re-checks its own findings | Ask for a fresh one each pass |
| Q6 | Which worktrees were "stale orphaned"? | The library's three merged ones with their local and remote branches, and solo's merged `long-rest` one. **Left:** solo's attack worktree (unmerged work) and an om_runner entry pointing at a deleted `/tmp` folder (another project's; `git worktree prune` there clears it) | Say to prune om_runner's |
| Q7 | Counting actions and the one-slot rule could break an app that doesn't expect it. Always on, or opt-in? | **Opt-in:** only on a tracked turn, for a creature with `attacksPerAction` (the switch that already turned on attack counting). A caster with no Extra Attack sets 1 | Make it always on for tracked turns |
| Q8 | Should the library track spell slots at all? Its descriptions used to say "spend the slot yourself" | **Yes, opt-in:** only for a creature with `slots`. A feature or item that pays uses `free: true` | Drop `slots` from the scene and the app keeps its own |
| Q9 | An older test let a later Spirit Guardians call upcast (cast at 3, called at 4) at no cost. Keep that? | **No:** a running spell is called at the level it was cast with; a new casting says `cast: true`. I changed that test | Say if your tables allow it |
| Q10 | Sorcerous Restoration is a choice in the rules. Apply it automatically? | **Yes:** a Short Rest applies it whenever points are missing and it is listed with a use | Ask for a flag on `rest` |
| Q11 | The new rules checks apply to apps that opt into nothing: `inspire` takes the Bard's Bonus Action on a tracked turn, and Hide on a counted turn takes the action. Acceptable? | **Yes:** both are the rules, and only tracked turns are affected | Ask for them to be gated on listed uses |
| Q12 | May a creature that can't act (or is dead) still force a save? | **Only for effects that outlive it** (a death burst, a lingering aura). Spells, concentration, Channel Divinity, table features and grapples need a creature that can act. A monster's own ability while it is Stunned is the app's to refuse | Ask for a flag that marks lingering effects, refusing the rest |
| Q13 | The playtest gate adds about 17 s to `npm test`. Keep it there? | **Yes:** tests and eval gates are mandatory in your instructions; it plays fights until every rule path has been played (about 60 to 100 today, at most 400), so a new rule can't quietly lose its coverage | Move it to its own script |
| Q14 | Twinned Spell was built to the 2014 rule (cost: the spell's level; a second creature for any one-target spell). SRD 5.2.1 says 1 point, one effective level higher, only for spells that gain a target from a higher slot. Which one? | **The SRD 5.2.1 text**, the library's stated source. Shield of Faith, Mage Armor and attack spells can no longer be Twinned | Say if your table plays the 2014 version |
| Q15 | That error means "tests pass" didn't show the rules are right: the tests said the same wrong thing. Add an item to check the rules against the source text? | **Yes, as C7.** It is within "complete" (Q2), and the official PDF can be read locally | Say to drop it or narrow it |
| Q16 | To check the rules I fetched the official SRD 5.2.1 PDF from dndbeyond and read it as text. Keep a copy in the repo? | **No.** The PDF and its text stay in the job's temporary folder; `docs/srd-audit.md` records each finding | Ask for the PDF or a link in `docs/` |
| Q17 | The SRD check listed 49 findings. One change or several? | **Three** (C7 features, C8 core combat, C9 spells), each with its own plan, tests and review | Nothing to change |
| Q18 | Some fixes change what a call accepts: `attack` lost `cost` (2024 legendary actions use one each); a check that ends a condition now takes the creature's action on its own turn and uses the grapple's DC; Cunning Strike needs level 5 when the level is known; Divine Spark and False Life refuse the wrong target; a magical non-spell save uses `magical`, not `spell`. Acceptable, with no app on these yet? | **Yes:** the SRD wins over the old inputs. No app is on a commit that has them | Say which to loosen |
| Q19 | When a call doesn't say how far the attacker is, what counts as within 5 ft? | **Melee weapons and the touch spells the tool knows.** Ranged attacks and other spells don't; `within5` says otherwise | Ask for `within5` to be required |
| Q20 | Prayer of Healing takes 10 minutes. Refuse it during a fight? | **No, say it:** a tracked turn outlasts its fight, so the library can't tell when one is over | Ask for a call that ends turn tracking; then it can be refused |
| Q21 | Calling Hex or Hunter's Mark on a new creature while the old one is up used to be refused. Now? | **A new casting** (the SRD allows it): it takes the Bonus Action and a slot | Ask for a flag that must say it is a new casting |
| Q22 | Some rules need what the library doesn't hold: Slow's 25% failure needs to know a spell has a Somatic component; Moonbeam's no shape-shifting inside it needs positions; Indomitable on saves the library rolls by itself needs the player's answer mid-call. How far to go? | **Told, not modelled:** each is a `ponytail:` ceiling or a line the model reads | Name the ones worth new state |
| Q23 | Prayer of Healing also gives a Short Rest's benefits. Apply them automatically? | **No:** the result says to call `rest` (spending Hit Point Dice is each player's choice) | Ask for `heal` to take the dice to spend |
| Q24 | An independent evaluator (another model) found the run not yet complete after C9. How far to go? | **All of its list**, as C10 to C13, each with a plan, tests and a fresh review; "complete" now also means a rule-by-rule coverage table | Say which of its findings to drop |
| Q25 | Held hits: a second attack and the `turn` tool are refused while a hit waits for its reaction (a new turn used to drop it silently). Too strict for an app? | **Refuse:** a forgotten reaction is a lost hit; `react` with `none` lands it | Ask for `turn` to land it as `none` instead |
| Q26 | The coverage table listed 78 rules with a fixed answer that weren't built. Are those part of "complete"? | **Answered (2026-12-03): the recommended scope.** The top gaps and the small ones are built as C14 to C16; the rest are `deferred` and written down (`docs/coverage/deferred.md`) | Ask for any deferred row |
