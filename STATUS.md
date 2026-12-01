---
status: active
runs: library only (no service); not adopted further until complete (owner's call, 2026-12-01). solo-adventuring's branch dnd-toolset-attack pins 4564858 and is unmerged; om_runner doesn't use it
prod: none
dev: npm ci && npm test (Node 22.18+); npm run typecheck; npm run playtest
---
# dnd-toolset

Shared D&D 2024 (SRD 5.2.1) rules library: pure functions plus LLM tools in the AI SDK shape.

## Now
- The completion run (`docs/completion.md`): C1 to C6 are on main (rules gaps, the turn's actions, spell slots, limited uses, a seeded playtest in `npm test`, a docs audit). C7 and C8 (class features, Metamagic and core combat against the SRD 5.2.1 text) too; C9, spells and stat blocks (`docs/srd-audit.md`), is next.

## Next
- The owner reviews the questions and guesses in `docs/completion.md`.
- Left out on purpose (say if wanted): distances and positions (so Repelling Blast), magic items beyond healing potions, narration and judgement features, a model-driven playtest of adventures.
- Adoption (parked): solo-adventuring's `dnd-toolset-attack` needs its pin moved past 4564858 and its combat tested against the action and Bonus Action limits; its first deploy is not a plain pull (`docs/deploy-dnd-toolset.md` on that branch).

## Notes
- Roadmap and decisions: `docs/design.md`. Setup on a new machine: `docs/setup.md`.
- Private repo wastrilith2k/dnd-toolset. Apps pin a commit; push before moving a pin.
- Work slice by slice: plan, tests first, implement, README + design roadmap, a fresh subagent's review, merge on approval.
- Each simplification is a `ponytail:` comment in the code, and each plan in `docs/plans/` lists its own.
