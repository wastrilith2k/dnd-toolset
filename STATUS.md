---
status: active
runs: library only (no service); consumed by solo-adventuring (pinned by commit, branch dnd-toolset-attack); om_runner not yet
prod: none
dev: npm ci && npm test (Node 22.18+); npm run typecheck
---
# dnd-toolset

Shared D&D 2024 (SRD 5.2.1) rules library: pure functions plus LLM tools in the AI SDK shape.

## Now
- Slice 5 (class and monster features): Metamagic, Wild Shape, Devious Strikes. Plans in `docs/plans/`, one per slice. Branch worktree-slice-5.

## Next
- Slice 8 remainder: Nick, bonus actions (Hex's move, Healing Word), spell action vs Attack action.
- Slice 4 leftovers to verify: Mage Armor, save spells' repeat saves.
- om_runner adoption (cheap swaps vs full migration): waiting on the owner's call.
- solo-adventuring: branch dnd-toolset-attack (pinned 3e8357f) unmerged.
- Slice 7: automatic playtest (later; library stays headless and seedable).

## Notes
- Roadmap and decisions: `docs/design.md`. Setup on a new machine: `docs/setup.md`.
- Private repo wastrilith2k/dnd-toolset. Apps pin a commit; push before moving a pin.
- Work slice by slice: plan, tests first, implement, README + design roadmap, commit, review commit.
