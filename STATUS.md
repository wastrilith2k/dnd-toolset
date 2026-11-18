---
status: active
runs: library only (no service); consumed by solo-adventuring (pinned by commit, branch dnd-toolset-attack); om_runner not yet
prod: none
dev: npm ci && npm test (Node 22.18+); npm run typecheck
---
# dnd-toolset

Shared D&D 2024 (SRD 5.2.1) rules library: pure functions plus LLM tools in the AI SDK shape.

## Now
- Slices 15-19 (Metamagic, Wild Shape, Devious Strikes, Deflect Attacks / Feral Instinct / Aura of Protection, Mage Armor) are on main. Slices 15-18 were reviewed and pushed; slice 19 is merged, not reviewed by an agent, and not yet pushed.

## Next
- Slice 8 remainder: Nick, bonus actions (Hex's move, Healing Word, Wild Shape's Bonus Action), Monk Focus Points (Flurry, Patient Defense, Step of the Wind), spell action vs Attack action.
- Slice 4 leftovers: closed (Mage Armor done in slice 19, repeat saves were already in).
- om_runner adoption (cheap swaps vs full migration): waiting on the owner's call.
- solo-adventuring: branch dnd-toolset-attack unmerged; its pin moved to 4564858 on that branch (see its package.json).
- Slice 7: automatic playtest (later; library stays headless and seedable).

## Notes
- Roadmap and decisions: `docs/design.md`. Setup on a new machine: `docs/setup.md`.
- Private repo wastrilith2k/dnd-toolset. Apps pin a commit; push before moving a pin.
- Work slice by slice: plan, tests first, implement, README + design roadmap, commit, review commit.
- Known ponytails from review: beam spells pay Metamagic per call; Wild Shape's Bonus Action isn't counted.
