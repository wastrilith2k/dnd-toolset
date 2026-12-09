// The model playtest's money and finding rules (playtest/model): no network.
import { test } from "node:test";
import assert from "node:assert/strict";
import { Budget } from "../playtest/model/budget.ts";
import { findings, unsupportedNumbers } from "../playtest/model/checks.ts";
import { callsOf, type TurnLog } from "../playtest/model/log.ts";

const cost = (c: number) => ({ openrouter: { usage: { cost: c } } });
const turn = (t: Partial<TurnLog>): TurnLog => ({ message: "m", text: "", calls: [], capped: false, broken: [], ...t });
const kinds = (...turns: TurnLog[]) => findings({ name: "s", turns, ended: "won" }).map((f) => `${f.turn} ${f.kind}`);

test("a budget adds up the reported cost and stops at the cap", () => {
  const b = new Budget(2);
  b.add(cost(1));
  assert.equal(b.stop, false);
  b.add(cost(1));
  assert.equal(b.spent, 2);
  assert.equal(b.stop, true);
});

test("a step with no reported cost stops the budget: nothing is spent that can't be counted", () => {
  for (const meta of [undefined, {}, { openrouter: { usage: {} } }]) {
    const b = new Budget(2);
    b.add(meta);
    assert.equal(b.blind, true);
    assert.equal(b.stop, true);
  }
});

test("only damage and Hit Point numbers the tools never reported are listed", () => {
  assert.deepEqual(unsupportedNumbers("The orc takes 9 slashing damage and has 6 HP left.", '{"damage":9,"hp":6}'), []);
  assert.deepEqual(unsupportedNumbers("It takes 12 damage.", '{"damage":9}'), [12]);
  assert.deepEqual(unsupportedNumbers("Two goblins, 30 feet away, DC 15.", ""), []);
  assert.deepEqual(unsupportedNumbers("Its HP drops to 4. You heal 7 hit points.", '"Orc: 8/15 HP"'), [4, 7]);
});

test("a step's parts become calls: an {error} result is refused, and one the SDK never ran is marked unrun", () => {
  const calls = callsOf([
    { type: "text", text: "ok" },
    { type: "tool-call", toolCallId: "a", toolName: "attack", input: { attacker: "A" } },
    { type: "tool-result", toolCallId: "a", toolName: "attack", input: { attacker: "A" }, output: { error: "No such attacker" } },
    { type: "tool-call", toolCallId: "b", toolName: "heal", input: {} },
    { type: "tool-result", toolCallId: "b", toolName: "heal", input: {}, output: { hp: 3 } },
    { type: "tool-call", toolCallId: "c", toolName: "atack", input: {}, invalid: true },
    { type: "tool-error", toolCallId: "c", toolName: "atack", input: {}, error: new Error("unavailable tool 'atack'") },
  ]);
  assert.deepEqual(calls.map((c) => [c.tool, c.refused, c.unrun]), [
    ["attack", "No such attacker", undefined],
    ["heal", undefined, undefined],
    ["atack", "unavailable tool 'atack'", true],
  ]);
});

test("findings: refusals, a repeated refusal once, and a player's line that led to no call", () => {
  const bad = { tool: "attack", input: { a: 1 }, output: { error: "x" }, refused: "x" };
  assert.deepEqual(kinds(turn({ calls: [bad, bad, bad] })), ["1 refused", "1 refused", "1 refused", "1 repeat"]);
  assert.deepEqual(kinds(turn({ player: "tomas" })), ["1 no-call"]);
  assert.deepEqual(kinds(turn({ calls: [{ tool: "x", input: {}, output: "e", refused: "e", unrun: true }] })), ["1 unrun"]);
});

test("findings: a library crash is not an ordinary refusal", () => {
  const crash = { tool: "attack", input: {}, output: { error: "x" }, refused: "Internal error in attack (a fault in the rules library): boom" };
  assert.deepEqual(kinds(turn({ calls: [crash] })), ["1 crash"]);
});

test("findings: the step cap, a broken rule, a turn the script had to move, an unsupported number", () => {
  assert.deepEqual(kinds(turn({}), turn({ capped: true, broken: ["Orc: HP -1 of 15"], script: "left-open" }), turn({ script: "forced", text: "It takes 50 damage." })),
    ["2 capped", "2 rule", "2 left-open", "3 number", "3 forced"]);
});

test("a number the state in the turn's message already showed is supported", () => {
  assert.deepEqual(kinds(turn({ message: "Orc: 8/15 HP.", text: "The orc still has 8 HP." })), []);
});
