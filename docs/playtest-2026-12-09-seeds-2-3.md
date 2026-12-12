# Real-model playtest, seeds 2 and 3, after C28 (2026-12-09)

The same five fights and the same model (`openai/gpt-5-mini` through OpenRouter) as `docs/playtest-2026-12-09.md`, run on the library at 2a02c4f (C28 merged), with the harness's three clearer scripted lines. Transcripts: `docs/playtest-2026-12-09-seeds-2-3/seed-2/` and `seed-3/`. Cost: **$0.26 and $0.22** ($0.48 for the two), plus $0.22 for seed 1: $0.71 all together.

| Fight | Seed 2 | Seed 3 |
|---|---|---|
| melee | won, 9 messages, 7 refused | won, 9, 6 refused |
| casters | won, 14, 8 refused | won, 14, 7 refused |
| dragon | lost (party down), 15, 7 refused | message cap (16), 5 refused |
| rest | won both fights, 12, 6 refused | won both fights, 10, 9 refused |
| reinforcements | won, 11, 4 refused | won, 13, 7 refused |

123 messages in all. **No library crash and no broken rule flagged**, again. (The rule checks don't cover turn order: see finding 1.)

## What C28 fixed, seen in the transcripts

- **The off-turn attack booked as a Reaction (finding 1 of the first run) is gone.** The model tried it five times in ten fights (a monster's attack sent while another creature's turn was up). Each time, the new refusal ("It's not Goblin Red's turn (it is Vesh's) ... call turn first. Nothing was done.") was followed by a `turn` call (all five, checked) and then the same attack: no free attack landed. Example: seed 2, melee 8.
- **Action Surge now works.** Both seeds spent it with `extraAction: true`. In seed 2 the refusal "Brann has made its 2 attacks ... Only Action Surge (once a turn) gives another: extraAction: true" told the model what to send; in seed 3 it sent it unprompted. The narrated-but-not-spent outcome did not recur.
- Held hits cost one `react` call each; the model answered them itself, as before.

## Findings, ranked

**1. A named `turn` still skips creatures in play, and now players too: 8 times in 10 fights. (Decided 2026-12-12: refuse unless `skip: true`: C29.)** (Seed 2: dragon twice, reinforcements once. Seed 3: melee twice, dragon once, reinforcements twice, one of them skipping three creatures.) The result carries `skipped: [...]` and the model does not act on it. Worst case: seed 3 melee 6, where `turn {"actor":"Goblin Blue"}` then `turn {"actor":"Vesh"}` moved round 2 to round 3 and Brann, a player character, and Goblin Red never had their round-2 turns. The model narrated a normal sequence ("Now it's Vesh's turn"). Seed 3 reinforcements, round 4: Vesh, Goblin Blue and Goblin Red skipped. Effects the skip costs: a monster's recharge roll and legendary action reset, a dying character's death save, start-of-turn effects, and a player's whole turn. Library code: `src/turns.ts:151-157,168`. **The decision is the owner's** (not started): (a) refuse a named actor who would skip a creature still in play unless the call says `skip: true`, or (b) keep skipping and put the notice first in the result text. Given 8 in 10 fights and the model never reading the notice, (a) is the one I'd pick. The harness doesn't detect it yet; a check that every creature in the order got a `turn` each round would.

**2. `heal` takes `by`; `act`, `status`, `death_save`, `rest` and others take `who`.** The model leaves `by` out or sends `who`: two refusals in seed 2 and three in seed 3 ("Second Wind needs by (who uses it), or its dice typed: 1d10 + its level"), and once `who` was rejected by the schema (seed 3 dragon 16), so the library's own message never reached it. Each costs a retry. Option: accept `who` as a synonym of `by` on `heal`, or rename (a change to the tool input contract). Same pattern: `react` sent `who` and `reduce` (seed 2 melee 2, schema-rejected).

**3. Schema-rejected inputs (`unrun`, 7 in 10 fights).** The AI SDK checks the input before the library does, so the model sees `AI_TypeValidationError ... Unrecognized key` instead of the library's helpful message. Keys the model reached for: `concentration: true, rounds: 10` on `effect` for Bless (twice, seed 2 casters and dragon), `held` on `attack` (seed 3 dragon 6), `who` and `reduce` on `react` (seed 2 melee 2), `who` on `heal`, a made-up `until`/`against` on `effect` for Guiding Bolt (seed 3 casters 13), and result fields pasted back into an `attack` call (seed 3 casters 14: it echoed `d20`, `total`, `hit`). The library's own message for unknown keys is better than the SDK's; making the tool schemas non-strict at the SDK boundary while the library still refuses (it already parses strictly in `execute`) would let the helpful text through. An owner decision (touches the contract between the SDK and the library).

**4. Still open from the first run (not in C28):**
- `act` says "Second Wind / Rage has its own tool, which spends it: use that" without naming it (seed 2 and 3, 3 times).
- The model calls `turn` on creatures at 0 HP by name: 20 of the 66 refused calls (9 and 11). Recovers each time.
- The model invents attacks from memory ("Bite", "Tail" for the dragon, "Scorching Ray (ray 1)" for Orla): 5 refusals, one retry each.
- A hit's result text omits the roll breakdown a miss shows.

**5. Harness.** One "number" finding (seed 2 dragon: "narrated 70") is a false positive: the model computed 76 − 6 = 70 itself, correctly. The filter counts any number the tools didn't print. The dragon in seed 3 ended at the message cap with both sides still up after 16 messages.

## Overall

Across 15 fights (three seeds) the model has never produced a library crash or a broken rule, and the one bad pattern the library could stop (finding 1 of the first run) is now stopped. The pattern left is turn order: the library lets the model walk the initiative order wrongly, and gpt-5-mini does. That is the next fix. Seeds 2 and 3 used the same model; a stronger one would not be a fair test of this, since an app would pick a cheap one.
