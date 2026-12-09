// The model playtest's turn loop (playtest/model/turn.ts, play.ts), driven by the AI SDK's mock model: no network, no cost.
import { test } from "node:test";
import assert from "node:assert/strict";
import { MockLanguageModelV4 } from "ai/test";
import { dndTools } from "../src/tools.ts";
import { Budget } from "../playtest/model/budget.ts";
import { playTurn } from "../playtest/model/turn.ts";
import { playScenario } from "../playtest/model/play.ts";
import { SCENARIOS, type Scenario } from "../playtest/model/scenarios.ts";
import { fighter, goblin } from "../playtest/model/sheets.ts";
import { memory, scene } from "./helpers.ts";

const usage = { inputTokens: { total: 1, noCache: 1, cacheRead: 0, cacheWrite: 0 }, outputTokens: { total: 1, text: 1, reasoning: 0 } };
const paid = { openrouter: { usage: { cost: 0.01 } } };
const say = (text = "Done.", providerMetadata: any = paid) => ({ content: [{ type: "text" as const, text }], finishReason: { unified: "stop" as const, raw: undefined }, usage, warnings: [], providerMetadata });
let id = 0;
const use = (toolName: string, input: unknown, providerMetadata: any = paid) => ({ content: [{ type: "tool-call" as const, toolCallId: `c${id++}`, toolName, input: JSON.stringify(input) }], finishReason: { unified: "tool-calls" as const, raw: undefined }, usage, warnings: [], providerMetadata });
/** a model that answers each request with the next of these, then "Done." */
const model = (...steps: any[]) => new MockLanguageModelV4({ doGenerate: async () => steps.shift() ?? say() });
const turnOnce = (m: any, budget = new Budget(2)) => playTurn({ model: m, tools: dndTools(() => memory(scene()).session), history: [], message: "go", budget });
/** the user message of each request the model got that was a new turn's */
const asked = (m: MockLanguageModelV4) => m.doGenerateCalls.filter((c) => c.prompt.at(-1)!.role === "user").map((c) => (c.prompt.at(-1)!.content as { text: string }[])[0]!.text);
const duel = (more: Partial<Scenario> = {}): Scenario => ({ name: "duel", scene: () => ({ combatants: [fighter(), goblin("g", "Goblin")] }), open: "Fight!", lines: { brann: ["I attack the goblin."] }, maxMessages: 8, ...more });
const play = (s: Scenario, m: any, budget = new Budget(2)) => playScenario(s, { model: m, seed: 1, budget });

test("a turn runs the model's tool call and counts every step's cost", async () => {
  const budget = new Budget(2);
  const r = await turnOnce(model(use("status", {}), say("All quiet.")), budget);
  assert.deepEqual(r.calls.map((c) => c.tool), ["status"]);
  assert.equal(r.text, "All quiet.");
  assert.equal(r.capped, false);
  assert.equal(budget.spent, 0.02);
  assert.equal(r.messages[0]!.role, "user");
  assert.ok(r.messages.length >= 3, "the user message, the call, its result, the answer");
});

test("a turn ends at 12 tool steps", async () => {
  const m = new MockLanguageModelV4({ doGenerate: async () => use("status", {}) });
  const r = await turnOnce(m);
  assert.equal(r.calls.length, 12);
  assert.equal(r.capped, true);
});

test("a turn stops at the cap", async () => {
  const budget = new Budget(0.005);
  const r = await turnOnce(model(use("status", {}), use("status", {})), budget);
  assert.equal(r.calls.length, 1);
  assert.equal(r.capped, false);
  const log = await play(duel(), model(use("status", {}), use("status", {})), new Budget(0.005));
  assert.equal(log.ended, "budget");
  assert.equal(log.turns.length, 1);
});

test("a step with no reported cost ends the run after that step", async () => {
  const budget = new Budget(2);
  const m = model(use("status", {}, {}), use("status", {}));
  const log = await play(duel(), m, budget);
  assert.equal(budget.blind, true);
  assert.equal(log.ended, "budget");
  assert.equal(m.doGenerateCalls.length, 1);
});

test("input the AI SDK rejects before the tool runs is still recorded", async () => {
  const r = await turnOnce(model(use("attack", { nonsense: 1 }), use("no_such_tool", {})));
  assert.deepEqual(r.calls.map((c) => [c.tool, c.unrun]), [["attack", true], ["no_such_tool", true]]);
});

test("each message carries the state and the line, and only the last 4 turns of history", async () => {
  const m = model();
  await play(duel({ maxMessages: 7 }), m);
  const first = asked(m)[0]!;
  assert.match(first, /Brann: 49\/49 HP/);
  assert.match(first, /\n\nFight!$/);
  assert.equal(m.doGenerateCalls.at(-1)!.prompt.filter((p) => p.role === "user").length, 5);
});

test("a model that only talks ends at the message cap", async () => {
  const m = model();
  const log = await play(duel(), m);
  assert.equal(log.ended, "message-cap");
  assert.equal(log.turns.length, 8);
  assert.equal(m.doGenerateCalls.length, 8);
});

test("a turn the model leaves on the same creature is nudged once, then the script moves it on", async () => {
  const log = await play(duel(), model(use("initiative", {}), use("turn", {}), say()));
  const script = log.turns.map((t) => t.script ?? "-");
  assert.ok(script.includes("forced"), script.join(" "));
  assert.equal(log.turns.length, 8);
  assert.match(log.turns[2]!.message, /Run the next turns until another player character is up\.$/);
});

test("a player's turn carries their line; a monster's turn asks for the monsters", async () => {
  const log = await play(duel({ maxMessages: 2 }), model(use("turn", { actor: "Brann" }), say()));
  assert.equal(log.turns[1]!.player, "brann");
  assert.match(log.turns[1]!.message, /I attack the goblin\. That's my turn\.$/);
  const monster = await play(duel({ maxMessages: 2 }), model(use("turn", { actor: "Goblin" }), say()));
  assert.equal(monster.turns[1]!.player, undefined);
  assert.match(monster.turns[1]!.message, /Run the monsters' turns until a player character is up\.$/);
});

test("a player at 0 Hit Points gets the death-save message, not an attack line", async () => {
  const down = duel({ maxMessages: 2, scene: () => ({ combatants: [{ ...fighter(), hp: 0, conditions: ["Unconscious"] }, { ...fighter(), id: "b2", name: "Bree" }, goblin("g", "Goblin")] }), lines: { brann: ["I attack."], b2: ["I attack."] } });
  const log = await play(down, model(use("turn", { actor: "Brann" }), say()));
  assert.match(log.turns[1]!.message, /Brann is down\. Handle their turn\.$/);
});

test("the fight is won when no monster stands, and lost when no player does", async () => {
  const dead = (who: "g" | "brann"): Scenario => duel({ scene: () => ({ combatants: [fighter(), goblin("g", "Goblin")].map((c) => (c.id === who ? { ...c, hp: 0 } : c)) }) });
  assert.equal((await play(dead("g"), model())).ended, "won");
  assert.equal((await play(dead("brann"), model())).ended, "lost");
});

test("after the first fight: the rest, then the second fight's creatures and opening", async () => {
  const two = duel({
    scene: () => ({ combatants: [fighter(), { ...goblin("g", "Goblin"), hp: 0 }] }),
    second: { rest: "We rest.", who: () => [goblin("g2", "Goblin Two")], open: "Another one!" }, maxMessages: 4,
  });
  const log = await play(two, model());
  assert.match(log.turns[1]!.message, /We rest\.$/);
  assert.doesNotMatch(log.turns[1]!.message, /Goblin Two/);
  assert.match(log.turns[2]!.message, /Goblin Two[\s\S]*Another one!$/);
});

test("reinforcements join the stored scene at their round, announced", async () => {
  const late = duel({ arrive: { round: 1, who: () => [goblin("g2", "Goblin Two")], say: "Another joins." }, maxMessages: 3 });
  const log = await play(late, model(use("initiative", {}), use("turn", {}), say()));
  assert.match(log.turns[1]!.message, /Goblin Two[\s\S]*\n\nAnother joins\. /);
  assert.equal(log.turns[2]!.message.match(/Another joins\./), null);
});

test("an error from the model ends the fight and keeps the turns before it", async () => {
  let n = 0;
  const log = await play(duel(), new MockLanguageModelV4({ doGenerate: async () => { if (n++) throw new Error("429 rate limited"); return say(); } }));
  assert.equal(log.ended, "error");
  assert.match(log.error!, /rate limited/);
  assert.equal(log.turns.length, 1);
});

test("a real scenario opens through the tools without a broken rule", async () => {
  const log = await play({ ...SCENARIOS[0]!, maxMessages: 1 }, model(use("initiative", {}), use("turn", {})));
  assert.deepEqual(log.turns[0]!.calls.map((c) => c.refused), [undefined, undefined]);
  assert.deepEqual(log.turns[0]!.broken, []);
});
