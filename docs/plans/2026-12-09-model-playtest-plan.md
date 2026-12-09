# Real-Model Playtest Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** `npm run playtest:model` has `openai/gpt-5-mini` (OpenRouter) run five scripted-player fights through `dndTools` and writes transcripts and counts.

**Architecture:** `playtest/model/` holds scenarios (data), a turn loop around `generateText`, pure checks, a budget, and a CLI. Tests drive the loop with the AI SDK's `MockLanguageModelV4`, with no network.

**Tech Stack:** TypeScript run by Node 22.18+, `ai` 7, `@openrouter/ai-sdk-provider` 3.1.0 (dev), `node:test`.

**Spec:** `docs/plans/2026-12-09-model-playtest-design.md`

## Global Constraints

- A run stops at **$2** (`--cap` overrides). Default model `openai/gpt-5-mini`.
- At most **12** tool steps per turn.
- Never part of `npm test`; no test touches the network.
- `OPENROUTER_API_KEY` is read from the environment (`.env`), never printed or written. `.env` is ignored by git before anything else is built.
- Only game content is sent to OpenRouter.
- Dice are seeded; the scene is stored as JSON between calls.
- No change under `src/`. A library problem found is reported, not fixed.

## Review Focus

1. Input the AI SDK rejects before `execute` runs (a schema error, an unknown tool) is counted as a refusal, not lost. Task 2.
2. A step with no reported cost stops the run: no spending that can't be counted. Task 2.
3. An API error mid-run (bad key, rate limit) keeps the transcript so far and shows no key. Tasks 4, 5.
4. A model that never calls `turn` cannot loop the script: the script advances, records it, and the message cap ends the fight. Task 4.
5. A player character at 0 HP gets a death-save message, not an attack line. Task 4.

---

### Task 1: Ignore rules and dependency

**Files:** Modify `.gitignore`, `package.json`, `package-lock.json`.

- [ ] Append `.env`, `.env.*` and `playtest/model/runs/` to `.gitignore`.
- [ ] Run `git check-ignore .env .env.local playtest/model/runs/x`. Expected: all three printed.
- [ ] `npm install -D @openrouter/ai-sdk-provider@3.1.0`; add script `"playtest:model": "node --env-file-if-exists=.env playtest/model/run.ts"`.
- [ ] `npm test && npm run typecheck`: pass. Commit.

### Task 2: Budget and checks

**Files:** Create `playtest/model/log.ts`, `budget.ts`, `checks.ts`; Test `test/model-checks.test.ts`.

**Produces:**
```ts
// log.ts
export interface Call { tool: string; input: unknown; output: unknown; refused?: string; unrun?: true }
export interface TurnLog { message: string; text: string; calls: Call[]; capped: boolean; player?: string; script?: "left-open" | "forced"; broken: string[] }
export interface ScenarioLog { name: string; turns: TurnLog[]; ended: "won" | "lost" | "message-cap" | "budget" | "error"; error?: string }
// budget.ts
export class Budget { constructor(cap: number); spent: number; blind: boolean; add(meta: unknown): void; get stop(): boolean }
export function callsOf(content: unknown[]): Call[]   // a step's content parts: tool-result (output.error => refused), tool-error and invalid tool-call => refused + unrun
// checks.ts
export interface Finding { kind: "refused" | "unrun" | "repeat" | "capped" | "no-call" | "number" | "rule" | "left-open" | "forced"; turn: number; detail: string }
export function unsupportedNumbers(text: string, evidence: string): number[]
export function findings(log: ScenarioLog): Finding[]
```
`add` reads `meta.openrouter.usage.cost`; missing sets `blind`. `stop` is `blind || spent >= cap`.

- [ ] Write failing tests:
  - `new Budget(2)`: two adds of cost 1 give `spent === 2`, `stop`; `add(undefined)` sets `blind` and `stop`.
  - `unsupportedNumbers("The orc takes 9 slashing damage and has 6 HP left.", '{"damage":9,"hp":6}')` is `[]`; `("It takes 12 damage.", '{"damage":9}')` is `[12]`; `("Two goblins, 30 feet away.", "")` is `[]` (only damage and Hit Point numbers).
  - `callsOf` on a `tool-result` with `{error:"x"}` gives `refused: "x"`; on a `tool-error` part gives `refused` and `unrun: true`.
  - `findings`: the same tool and input refused twice in a turn gives one `repeat`; a turn with `player` and no calls gives `no-call`; `capped`, `broken` and `script` map to `capped`, `rule`, `left-open`/`forced`.
- [ ] Run `node --test test/model-checks.test.ts`: fails (modules missing). Implement. Passes. Commit.

### Task 3: Scenarios

**Files:** Create `playtest/model/scenarios.ts` (split sheets into `sheets.ts` if long); Test `test/model-scenarios.test.ts`.

**Produces:**
```ts
export interface Scenario { name: string; scene: () => Scene; open: string; lines: Record<string, string[]>; maxMessages: number;
  arrive?: { round: number; who: () => Combatant[]; say: string }; second?: { rest: string; who: () => Combatant[]; open: string } }
export const SCENARIOS: Scenario[]  // names: melee, casters, dragon, rest, reinforcements
```
Sheets start from `examplePc`/`exampleMonster` (`src/example.ts`) and `playtest/party.ts`. `casters` has a concentration spell, an area spell and a reaction spell; `dragon` has legendary actions and a recharge breath; `rest` has a Barbarian whose first line rages.

- [ ] Write failing test: the five names in order; for each, `auditScene` of the scene, and of the scene with `arrive.who()` / `second.who()` added, is `[]`; every `player: true` combatant has non-empty `lines`; ids are unique.
- [ ] Run: fails. Implement. Passes. Commit.

### Task 4: Turn loop

**Files:** Create `playtest/model/turn.ts`, `play.ts`; Modify `playtest/invariants.ts:22` (`broken(s: Scene, base: Scene = home)`, used wherever `home` is read); Test `test/model-play.test.ts`.

**Consumes:** Tasks 2 and 3.

**Produces:**
```ts
export const SYSTEM: string
export async function playTurn(o: { model: LanguageModel; tools: ToolSet; history: ModelMessage[][]; message: string; budget: Budget }): Promise<{ text: string; calls: Call[]; capped: boolean; messages: ModelMessage[] }>
export async function playScenario(s: Scenario, o: { model: LanguageModel; seed: number; budget: Budget }): Promise<ScenarioLog>
```
`SYSTEM`, verbatim:
> You are the Dungeon Master running a D&D 2024 fight. The tools are the rules: use them for every roll, attack, spell, damage and condition, and never decide an outcome yourself. Call turn at the start of every creature's turn. Run the monsters yourself. When a player says what they do, do exactly that. Then narrate briefly what the tools reported. An {error} means nothing happened.

- `playTurn`: `generateText` with `stopWhen: [isStepCount(12), () => budget.stop]`, `maxOutputTokens: 8000`; each step's cost is added as the step ends (so a later throw still counts).
- Each message is `statusText(summarize(scene))`, a blank line, then the line. History is the last 4 turns, whole.
- Line: before a turn exists, `open`. Player up: its next line plus " That's my turn." Player up at 0 HP: "<name> is down. Handle their turn." Monster up: "Run the monsters' turns until a player character is up."
- Same player still up afterwards: send "Run the next turns until another player character is up." (`left-open`); still the same: the script calls `tools.turn.execute({})` (`forced`).
- Over when every non-player is at 0 HP or dead (`won`, or go on to `second` once) or every player is (`lost`).
- `arrive`: at that round, add the combatants to the stored scene and prefix `say`.
- `broken(scene, base)` runs in the session's `save`; `base` holds every combatant the scenario ever adds.
- A throw from the model ends the scenario `error`, keeping earlier turns.

- [ ] Write failing tests with `MockLanguageModelV4` (see `test/ai-sdk.test.ts`; give results `providerMetadata: { openrouter: { usage: { cost: 0.01 } } }`):
  - one tool call then text: the call is in `calls`, `budget.spent === 0.02`;
  - a model that always calls `status`: 12 steps, `capped`;
  - cap `0.005`: one step only; `playScenario` ends `budget`;
  - no `providerMetadata`: ends `budget` after one step, `budget.blind`;
  - input failing the schema: a `Call` with `unrun`;
  - a model that only ever says text: terminates `message-cap`, no more than `maxMessages` model messages;
  - a player at 0 HP gets the "is down" message;
  - a model that throws on its second message: `ended === "error"`, one turn kept.
- [ ] Run: fails. Implement. Passes. `npm run playtest -- 50 200 541000`: no broken rule. Commit.

### Task 5: Runner, transcripts, docs

**Files:** Create `playtest/model/report.ts`, `run.ts`; Test `test/model-report.test.ts`; Modify `README.md`, `STATUS.md`, `docs/design.md:80`, the design doc's status line.

**Produces:** `transcript(log: ScenarioLog): string` (markdown), `summary(logs: ScenarioLog[], budget: Budget, model: string): string`, `redact(text: string, key: string | undefined): string`.

- `npm run playtest:model -- [scenario...] [--model id] [--cap dollars] [--seed n]` (`node:util` `parseArgs`). Unknown scenario or a cap that is not a positive number: exit 1 before any call.
- Writes `playtest/model/runs/<timestamp>/<scenario>.md` after each scenario, then `summary.md`; every write and console line goes through `redact`. Stops starting scenarios once `budget.stop`.

- [ ] Write failing tests: `redact("a sk-123 b", "sk-123")` is `"a [key] b"`; `transcript` shows message, each call with its refusal, narration; `summary` shows each finding kind's count and the dollars spent.
- [ ] Implement. `env -u OPENROUTER_API_KEY node playtest/model/run.ts`: exit 1, "OPENROUTER_API_KEY is not set". `... run.ts nosuch`: exit 1 naming the five scenarios.
- [ ] `npm test && npm run typecheck && npm run build`: pass. Docs updated. Commit.

## After the build

A fresh reviewer checks the branch; merge once approved. Then, with the owner's key in `.env`: `npm run playtest:model -- melee`, report the measured cost, then the other four. Findings go to `docs/playtest-<date>.md`.
