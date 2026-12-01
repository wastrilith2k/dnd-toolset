# C1: close known rules gaps

**Why:** each is a `ponytail:` where the rules fix the answer and the tools get it wrong or leave it to the model.

## Changes

1. **Metamagic once a casting on a beam spell** (Eldritch Blast, Scorching Ray: one `attack` call a beam). The options chosen on a casting's first beam carry to its later beams free (Transmuted keeps changing the type). A later beam may add Empowered or Seeking if the casting hasn't used it, and may not add any other option. Empowered and Seeking are each used once a casting. `Turn.beamMeta` keeps them. Repeating a carried option on a later beam costs nothing.
2. **Two auras:** among same-named effects, `bearing` takes the larger `saveAll`, not the first.
3. **Improved Cunning Strike** (Rogue level 11): `attack`'s `cunningAlso` adds a second, different option; both costs come off the Sneak Attack; Devious ones still need 14.
4. **Patient Defense** at Monk level 10, with a point: temporary HP equal to two Martial Arts dice (1d8; 1d10 at 11; 1d12 at 17), the higher temporary HP staying.
5. **Flaming Sphere's** later call (its caster already concentrating on it) takes the Bonus Action on its tracked turn.
6. **Light:** `Attack.light`. When the off-hand weapon says `light: false` it is refused; when it says `light: true`, a tracked turn needs an earlier attack with a Light weapon (`Turn.light`). Unset: not checked, as before.
7. **A dead creature's counted effects:** `nextTurn` skips the dead, so effects timed on their turns never ran out. Passing a dead creature's place in the order now counts its effects down (`countDown`, shared with `beginTurn`). Its spells aren't ended just because it died.

## Tests (`test/rules-gaps.test.ts`)

Each change, including the refusals, with errors changing nothing.
