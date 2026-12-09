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
  assert.equal(log.turns.length, 2, "the message that failed is kept too");
  assert.deepEqual(log.turns[1]!.calls, []);
});

test("an error in a later step keeps that message, the calls it paid for and the text it wrote", async () => {
  const noted = { content: [{ type: "text" as const, text: "Brann swings: 99 damage!" }, { type: "tool-call" as const, toolCallId: "n1", toolName: "status", input: "{}" }], finishReason: { unified: "tool-calls" as const, raw: undefined }, usage, warnings: [], providerMetadata: paid };
  let n = 0;
  const budget = new Budget(2);
  const log = await play(duel(), new MockLanguageModelV4({ doGenerate: async () => { if (n++) throw new Error("429 rate limited"); return noted; } }), budget);
  assert.equal(log.ended, "error");
  assert.equal(log.turns.length, 1);
  assert.deepEqual(log.turns[0]!.calls.map((c) => c.tool), ["status"]);
  assert.match(log.turns[0]!.text, /99 damage/);
  assert.equal(budget.spent, 0.01);
});

test("the text a model writes beside its tool calls is kept, every step's", async () => {
  const noted = { content: [{ type: "text" as const, text: "First note." }, { type: "tool-call" as const, toolCallId: "n2", toolName: "status", input: "{}" }], finishReason: { unified: "tool-calls" as const, raw: undefined }, usage, warnings: [], providerMetadata: paid };
  const r = await turnOnce(model(noted, say("Final words.")));
  assert.match(r.text, /First note\.[\s\S]*Final words\./);
});

test("the turn the script forces is a call in the log, with its result", async () => {
  const log = await play(duel(), model(use("initiative", {}), use("turn", {}), say()));
  const forced = log.turns.find((t) => t.script === "forced")!;
  assert.ok(forced.calls.some((c) => c.tool === "turn" && !c.refused && c.output), "the forced turn's result is in the transcript");
});

test("a hit held on a player gets that player's scripted answer, 'No reaction.' when the scenario has none", async () => {
  const held = (reactions?: Record<string, string>) => duel({ maxMessages: 2, ...(reactions ? { reactions } : {}), scene: () => ({ combatants: [fighter(), goblin("g", "Goblin")], turn: { actor: "g", tracked: true }, pending: { by: "g", on: "brann", attack: "Scimitar", parts: [{ amount: 5, type: "slashing" }] } as never }) });
  const plain = await play(held(), model());
  assert.match(plain.turns[1]!.message, /No reaction\.$/);
  assert.equal(plain.turns[1]!.player, "brann");
  const said = await play(held({ brann: "I cast Shield." }), model());
  assert.match(said.turns[1]!.message, /I cast Shield\.$/);
});

test("each message is reported as it ends", async () => {
  const seen: number[] = [];
  const log = await playScenario(duel({ maxMessages: 3 }), { model: model(), seed: 1, budget: new Budget(2), onTurn: (l) => seen.push(l.turns.length) });
  assert.deepEqual(seen, [1, 2, 3]);
  assert.equal(log.turns.length, 3);
});
