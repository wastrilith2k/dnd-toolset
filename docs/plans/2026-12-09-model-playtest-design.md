# Design: a real-model playtest

Date: 2026-12-09. Status: approved by the owner 2026-12-09. Build plan: 2026-12-09-model-playtest-plan.md.

## Why

No real model has played with these tools. Every test so far is scripts, random calls, or agents probing the code. Before an app depends on the library, find what trips the model an app would use.

## Goals

- `openai/gpt-5-mini` through OpenRouter (solo-adventuring's default DM) runs fights as Dungeon Master through `dndTools`.
- A ranked list of what went wrong, each item pointing at a transcript.
- Cheap enough to run again after a fix.

## Non-goals

- Judging the model's storytelling.
- Mastra's wiring (solo-adventuring uses Mastra; this uses the AI SDK directly).
- Fixing anything found. The report comes to the owner first.

## Anti-goals

- A DM prompt tuned until library problems disappear. The prompt stays short and app-like. If a prompt line fixes something, that is recorded as advice apps need.
- Spending more than the cap, or a run that happens without being asked for (it is never part of `npm test`).

## Approaches

| Approach | Trade-off |
|---|---|
| **A. Scripted player, transcripts read here (chosen by the owner)** | cheapest, roughly comparable between runs; a script surprises the DM less than a person |
| B. A second model as the player | finds odder cases; about double the cost, runs not comparable |
| C. A paid model grading each transcript | no waiting; extra cost for work this session can do |

## Design

**One turn.** The script reads whose turn it is. For a player character it sends that character's next scripted line ("I fireball both goblins"). Otherwise it sends "Run the monsters until a player is up." The message carries `statusText(scene)`, as an app's prompt would. The model calls tools (capped at 12 steps a turn) and answers with narration. The scene is stored as JSON between calls, dice are seeded.

**Five scenarios**, each starting from sheets `auditScene` passes:

1. Melee party against goblins.
2. Casters: concentration, an area spell, a reaction spell.
3. A dragon with legendary actions and breath.
4. Two fights with a Short Rest between (Rage must not carry over).
5. Reinforcements arriving mid-fight.

**What the script counts**

- Refused calls, grouped by tool and message.
- The same refused call repeated (a retry loop).
- Turns that hit the step cap, or where a player's line led to no call.
- Calls to `help` and `status`.
- Numbers in the narration (damage, Hit Points) that no tool result of that turn contains. A rough filter, to be read by hand.
- The rule checks in `playtest/invariants.ts` after every call.

**What reading the transcripts adds:** wrong tool or wrong input for the stated intent, rules decided by hand, outcomes narrated that were never applied.

**Money.** At OpenRouter's listed price today ($0.25 per million input tokens, $2 per million output, cached input $0.025) a fight is estimated at $0.20 to $0.50. The run adds up the cost OpenRouter reports and stops at **$2**. The first run is scenario 1 alone, to replace the estimate with a measurement.

**Key.** `OPENROUTER_API_KEY` in `.env` at the repository root, read with `node --env-file`. `.env` is added to `.gitignore` before the key goes in (it is not ignored today). The key is never printed or written to a transcript. Only game content is sent to OpenRouter.

**Dependency.** `@openrouter/ai-sdk-provider` (3.1.0, works with `ai` 7) as a dev dependency. Apps installing the library don't get it.

**Where it lives.** `playtest/model/` in small files (scenarios, the turn loop, checks, cost, runner). `npm run playtest:model -- [scenario] [--model id] [--cap dollars]`. Transcripts go to `playtest/model/runs/`, ignored by git. The findings are written to `docs/playtest-<date>.md`.

**Tests.** The loop, the checks and the cap are tested with the AI SDK's mock model: no network, no cost.

## Left to the builder

File names inside `playtest/model/`, the exact scripted lines and monster numbers, the transcript format.
