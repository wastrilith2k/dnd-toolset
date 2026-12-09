// What a model playtest run writes (playtest/model/report.ts) and how its command refuses a bad start (run.ts): no network.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { Budget } from "../playtest/model/budget.ts";
import type { ScenarioLog } from "../playtest/model/log.ts";
import { redact, summary, transcript } from "../playtest/model/report.ts";

const log: ScenarioLog = {
  name: "melee", ended: "error", error: "401 no auth for sk-123",
  turns: [{ message: "State.\n\nI attack.", text: "The goblin takes 50 damage.", capped: false, player: "brann", broken: [],
    calls: [{ tool: "attack", input: { attacker: "Brann" }, output: { error: "No such target" }, refused: "No such target" }, { tool: "status", input: {}, output: { text: "ok" } }] }],
};

test("the key never reaches what is written", () => {
  assert.equal(redact("a sk-123 b sk-123", "sk-123"), "a [key] b [key]");
  assert.equal(redact("plain", undefined), "plain");
  assert.equal(redact("plain", ""), "plain");
});

test("a transcript shows the message, each call with its refusal, the narration and how it ended", () => {
  const t = transcript(log);
  for (const part of ["I attack.", 'attack {"attacker":"Brann"}', "REFUSED: No such target", "status {}", "The goblin takes 50 damage.", "error", "401 no auth"]) assert.ok(t.includes(part), part);
});

test("a transcript shows a long result whole: the outcomes are what is being read for", () => {
  const long = "x".repeat(3000);
  const t = transcript({ name: "m", ended: "won", turns: [{ message: "m", text: "", capped: false, broken: [], calls: [{ tool: "save", input: {}, output: { text: long } }] }] });
  assert.ok(t.includes(long));
});

test("a summary counts each kind of finding and the money spent", () => {
  const budget = new Budget(2);
  budget.add({ openrouter: { usage: { cost: 0.1234 } } });
  const s = summary([log], budget, "openai/gpt-5-mini");
  for (const part of ["openai/gpt-5-mini", "$0.1234", "$2", "melee", "refused 1", "number 1", "attack: No such target"]) assert.ok(s.includes(part), part);
});

test("a summary says when a run stopped because no cost was reported", () => {
  const budget = new Budget(2);
  budget.add(undefined);
  assert.match(summary([], budget, "m"), /no cost/i);
});

const run = (args: string[], key?: string) => {
  const env = { ...process.env };
  delete env.OPENROUTER_API_KEY;
  if (key) env.OPENROUTER_API_KEY = key;
  return spawnSync(process.execPath, ["playtest/model/run.ts", ...args], { env, encoding: "utf8", timeout: 60000 });
};

test("the command refuses to start without a key, with an unknown fight, or with a cap that is no amount", () => {
  const none = run([]);
  assert.equal(none.status, 1);
  assert.match(none.stderr, /OPENROUTER_API_KEY is not set/);
  for (const [args, what] of [[["nosuch"], /melee, casters, dragon, rest, reinforcements/], [["--cap", "lots"], /--cap/], [["--cap", "0"], /--cap/], [["--cap", "Infinity"], /--cap/], [["--seed", "x"], /--seed/]] as const) {
    const r = run([...args], "not-a-real-key");
    assert.equal(r.status, 1, args.join(" "));
    assert.match(r.stderr, what);
  }
});
