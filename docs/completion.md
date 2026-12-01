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
| C9 | **SRD check, spells and stat blocks** | in review |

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
| Q13 | The playtest gate adds about 12 s to `npm test`. Keep it there? | **Yes:** tests and eval gates are mandatory in your instructions; 60 fights is the fewest that plays every rule path | Move it to its own script |
| Q14 | Twinned Spell was built to the 2014 rule (cost: the spell's level; a second creature for any one-target spell). SRD 5.2.1 says 1 point, one effective level higher, only for spells that gain a target from a higher slot. Which one? | **The SRD 5.2.1 text**, the library's stated source. Shield of Faith, Mage Armor and attack spells can no longer be Twinned | Say if your table plays the 2014 version |
| Q15 | That error means "tests pass" didn't show the rules are right: the tests said the same wrong thing. Add an item to check the rules against the source text? | **Yes, as C7.** It is within "complete" (Q2), and the official PDF can be read locally | Say to drop it or narrow it |
