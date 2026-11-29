---
status: active
runs: library only (no service); consumed by solo-adventuring (pinned by commit, branch dnd-toolset-attack); om_runner not yet
prod: none
dev: npm ci && npm test (Node 22.18+); npm run typecheck
---
# dnd-toolset

Shared D&D 2024 (SRD 5.2.1) rules library: pure functions plus LLM tools in the AI SDK shape.

## Now
- Slices 15-19 (Metamagic, Wild Shape, Devious Strikes, Deflect Attacks / Feral Instinct / Aura of Protection, Mage Armor) are on main and reviewed.
- Slice 20 (Bonus Actions, Nick, Monk Focus Points) on branch worktree-slice-20: reviewed, tests green, not merged.

## Next
- Slice 8 leftover: a spell's action against the Attack action.
- om_runner adoption (cheap swaps vs full migration): waiting on the owner's call.
- solo-adventuring (2026-11-29): long-rest-2024 merged (solo PR #236). dnd-toolset-attack has main merged in and is pushed, pinned to 4564858, not merged: confirm how prod deploys first (it needs an image rebuild with GH_TOKEN; a bare pull would not install the library).
- Slice 7: automatic playtest (later; library stays headless and seedable).

## Notes
- Roadmap and decisions: `docs/design.md`. Setup on a new machine: `docs/setup.md`.
- Private repo wastrilith2k/dnd-toolset. Apps pin a commit; push before moving a pin.
- Work slice by slice: plan, tests first, implement, README + design roadmap, commit, review commit.
- Known ponytails from review: beam spells pay Metamagic per call; Wild Shape's Bonus Action isn't counted.
