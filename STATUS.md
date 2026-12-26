---
status: active
runs: library only (no service); release 1.0.0 (tag v1.0.0, 10beb38). om_runner has it installed (unused by src/play); solo-adventuring's draft PR #241 moves it to 1.0.0 (unmerged)
prod: none
dev: npm ci && npm test (Node 22.18+); npm run typecheck; npm run playtest; npm run playtest:model (costs money; key in .env)
---
# dnd-toolset

Shared D&D 2024 (SRD 5.2.1) rules library: pure functions plus LLM tools in the AI SDK shape.

## Now
- 1.0.0 released 2026-12-24 (tag `v1.0.0` at 10beb38, GitHub release names the sha). Installed in obvious_mimic_runner (main 7dce74d; no src/play module moved yet). Solo: draft PR #241 (wastrilith2k/solo-adventuring) moves its adoption branch to 1.0.0 with prompt v65 (4 review rounds, canaries run); NOT merged: merging deploys within 2 minutes (autodeploy cron), so back up and pick a quiet window first
- The completion run (`docs/completion.md`, C1 to C24; nothing left `deferred` or `gap`) is on main: rules gaps, the turn's actions, spell slots, limited uses, a seeded playtest in `npm test`, a docs audit, the built rules checked against the SRD 5.2.1 text (`docs/srd-audit.md`), and the independent evaluation's findings (`docs/evaluation-2026-12-02.md`): reactions as tools, a generic lasting effect, Haste/Rage/Faerie Fire, crit range and reroll traits, legendary saves, knock-out, a `restore` tool, a `player` marker. `docs/coverage/` says rule by rule what is a tool, generic, the app's, excluded or still a gap.

## Next
- C30 (untracked turn order, the library's refusals through the AI SDK with key hints, `act` naming the tool, Halt and Confusion enforced; plan `docs/plans/2026-12-14-c30-open-items.md`) merged 2026-12-14, reviewed and fixed; its guesses are Q225 to Q228.
- C29 (a named `turn` that skips a creature in play is refused unless `skip: true`; plan `docs/plans/2026-12-10-c29-turn-skip.md`) merged 2026-12-12, reviewed and fixed. Three real-model runs after it (`docs/playtest-2026-12-12-c29.md`, $0.72): 4 refused skips, each fixed on the next call, none sent `skip: true`. Adoption by apps is the owner's call.
- Playtest seeds 2 and 3 after C28 (`docs/playtest-2026-12-09-seeds-2-3.md`, $0.48, no crash or broken rule; C28's off-turn fix and Action Surge confirmed): a named `turn` skipped creatures in play 8 times in 10 fights (the owner chose to refuse it: C29). (Its `heal`/`who` and hidden-message findings: C30.)
- C28 (what the 2026-12-09 review of Q27 to Q214 found wrong against the SRD: forms at a rest, off-turn and out-of-order attacks, suppressed conditions, Aura of Protection's CHA, Conjure Minor Elementals, Magic Weapon, Beacon of Hope, Divine Intervention, Jack of All Trades, class levels, `save` True Polymorph; plan `docs/plans/2026-12-09-c28-srd-wrong.md`) merged 2026-12-09 (reviewed "with fixes", fixes made). Its guesses are Q215 to Q223. Left from that review: Q180, Q129, the owner-decision list.
- Model playtest (`playtest/model/`, plan `docs/plans/2026-12-09-model-playtest-plan.md`) built and run 2026-12-09 (gpt-5-mini, five fights, $0.22): findings in `docs/playtest-2026-12-09.md` (an off-turn attack booked as a Reaction, a named `turn` skipping creatures in play, Action Surge narrated but not spent; fix batch C28 covers the first). A review of completion.md Q27 to Q214 is in `docs/completion-review-2026-12-09.md`: 7 SRD-wrong entries, 11 owner decisions.
- Independent evaluation of 24edeb0 (2026-12-04, `docs/evaluation-2026-12-04.md`): not complete. C20 (merged 2026-12-04; plan `docs/plans/2026-12-04-c20-economy-and-nonsense.md`) fixes findings 1, 2, 3, 5, 6 and 8: off-turn actions refused, `act` casts Misty Step and the like and Dispel Magic, a `level` always spends, a creature at 0 HP can't act, one attack an action by default, strict inputs and known names. Its 15 guesses are Q60 to Q74. C21 (merged 2026-12-04; plan `docs/plans/2026-12-04-c21-remembered-rules.md`) does findings 7 and 10: a hit held by itself, the redirect, once-a-turn saves, later acid, the Orb's leap, cantrip dice, Quivering Palm, thrown gear, `keepLegendary`; its 15 guesses are Q75 to Q89. C23a and C23b (the `generic` rows) are merged. C24 is merged. The second evaluation of c6a2f89 (`docs/evaluation-2026-12-04-second.md`) says not complete, close. C25 (its findings) is merged. C26 (what C25's review left: `slots` on every sheet, what a named `free` pays for, the leftovers; plan `docs/plans/2026-12-04-c26-review-notes.md`) merged 2026-12-05, its guesses Q189 to Q200. Third independent evaluation (`docs/evaluation-2026-12-05.md`): not complete, close; its findings 1 to 5 are fixed by C27. An app can adopt now if the owner agrees; the rest (6 to 9) are fix-as-found.
- C22 (finding 4 apart from the generic spell rows: sheet spell numbers and level, fixed dice refused, computed features, hit riders and the Beast tables' riders, four healing spells; plan `docs/plans/2026-12-04-c22-fixed-numbers.md`) merged 2026-12-04; its guesses are Q100 to Q114.
- C27 (the third evaluation's findings 1 to 5 and the `rest` crash; plan `docs/plans/2026-12-06-c27-third-evaluation.md`) merged 2026-12-06: calls run one at a time per `dndTools` value, rests end what they outlast, Multiattack "and uses", `save` no longer casts free, `initiative` mid-fight joins newcomers. Its guesses are Q201 to Q212. Left from that evaluation: findings 6 to 9 (Shapechange's casting, Wholeness of Body's action, the Wild Shape pools).
- C23a (finding 4's spell rows: 66 of the 72 `generic` rows of `docs/coverage/spells.md` by name through `MORE_SAVES`, `RUNS`, `MORE_EFFECTS`; plan `docs/plans/2026-12-04-c23a-generic-spells.md`) merged 2026-12-04; Q120 to Q131 are unreviewed.
- C23b (finding 4, the `generic` rows that aren't spells: 65 of 66 now `tool`; stat block actions, `free` naming its payer, strikes by trait, feature effects, gear and Influence checks; plan `docs/plans/2026-12-04-c23b-generic-features.md`) merged 2026-12-04; its guesses are Q150 to Q159. 9 rows stay `generic`.
- C24 (findings 6 and 9 and adoption readiness: `status`, `help`, `auditScene`, `examplePc`/`exampleMonster`, tool definitions 44,990 characters from 103,835; plan `docs/plans/2026-12-04-c24-usable.md`) merged 2026-12-04; its guesses are Q160 to Q168.
- Second independent evaluation (`docs/evaluation-2026-12-04-second.md`): not complete, close. C25 (its findings: features need an owner, a stat block's spell in its Multiattack and as a legendary action, `act` and concentration, `free` says nothing paid, Command recorded, attack spells built, the small points; plan `docs/plans/2026-12-04-c25-second-evaluation.md`) merged 2026-12-04; its guesses are Q169 to Q188.
- C17's 12 guesses are Q27 to Q38 in `docs/completion.md`.
- C18's 9 guesses are Q39 to Q47 in `docs/completion.md`.
- C19 (the shape-changing spells: Polymorph, Animal Shapes, Shapechange, True Polymorph through `effect` `form`; `Scene.forms`, `Combatant.cr`, `HIGH_BEASTS`): its 10 guesses are Q50 to Q59.
- The owner reviews the questions and guesses in `docs/completion.md` (Q26 answered 2026-12-03; the review's eleven owner decisions answered "keep" 2026-12-10).
- Left out on purpose (say if wanted): distances and positions (so Repelling Blast), magic items beyond healing potions, narration and judgement features, a model-driven playtest of whole adventures.
- Adoption: see Now (merging solo's PR #241 is the owner's call: it deploys; runbook `docs/deploy-dnd-toolset.md` in solo)

## Notes
- Git hooks (husky, installed by `npm ci`): pre-commit blocks skipped tests, suppressions and TODO comments; pre-push runs typecheck and the tests (~3 min). Never `--no-verify`.
- Integrating into an app: `docs/integration.md`.
- Roadmap and decisions: `docs/design.md`. Setup on a new machine: `docs/setup.md`.
- Public repo wastrilith2k/dnd-toolset (MIT code, SRD material CC-BY-4.0); `main` is protected (pull request required, 0 approvals; no force push, no deletion; admins too): work on a branch, open a PR, merge it. Apps pin a commit; merge before moving a pin.
- A new rule starts from its SRD 5.2.1 sentence: the check found passing tests built on 2014 rules.
- Work slice by slice: plan, tests first, implement, README + design roadmap, a fresh subagent's review, merge on approval.
- Each simplification is a `ponytail:` comment in the code, and each plan in `docs/plans/` lists its own.
