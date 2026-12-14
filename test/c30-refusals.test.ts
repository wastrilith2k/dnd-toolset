// C30 (docs/plans/2026-12-14-c30-open-items.md), items 2 and 3: the library's own refusal of an unknown input, with a hint for the mix-ups the
// real-model playtests saw, is what the AI SDK hands the model (it checks the input before execute does). Rules paraphrased from the System
// Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0
// (https://creativecommons.org/licenses/by/4.0/legalcode).
import { test } from "node:test";
import assert from "node:assert/strict";
import { generateText, isStepCount } from "ai";
import { MockLanguageModelV4 } from "ai/test";
import { z } from "zod";
import { dndTools } from "../src/tools.ts";
import { memory, scene } from "./helpers.ts";

const usage = { inputTokens: { total: 1, noCache: 1, cacheRead: 0, cacheWrite: 0 }, outputTokens: { total: 1, text: 1, reasoning: 0 } };

/** what the model is told about its tool call: the tool result in the next step's prompt. Nothing may be saved */
const told = async (toolName: string, input: unknown): Promise<string> => {
  const m = memory(scene());
  const model = new MockLanguageModelV4({ doGenerate: [
    { content: [{ type: "tool-call", toolCallId: "c1", toolName, input: JSON.stringify(input) }], finishReason: { unified: "tool-calls", raw: undefined }, usage, warnings: [] },
    { content: [{ type: "text", text: "ok" }], finishReason: { unified: "stop", raw: undefined }, usage, warnings: [] },
  ] });
  await generateText({ model, prompt: "go", stopWhen: isStepCount(2), tools: dndTools(() => m.session) });
  assert.equal(m.saves, 0);
  const part = model.doGenerateCalls[1]!.prompt.find((x) => x.role === "tool")!.content[0] as { output: { type: string; value: unknown } };
  assert.equal(part.output.type, "error-text");
  return String(part.output.value).replaceAll('\\"', '"');
};

/** the same call with no SDK check in front: execute's own refusal */
const direct = async (toolName: string, input: unknown): Promise<string> => {
  const m = memory(scene());
  const tool = (dndTools(() => m.session) as unknown as Record<string, { execute(i: unknown, c: unknown): Promise<{ error?: string }> }>)[toolName]!;
  const out = await tool.execute(input, undefined);
  assert.equal(m.saves, 0);
  return String(out.error);
};

const both = async (tool: string, input: unknown, ...res: RegExp[]) => {
  for (const text of [await told(tool, input), await direct(tool, input)]) for (const re of res) assert.match(text, re, text);
};

test("an unknown key: the model is told the library's sentence, not only zod's", async () => {
  await both("turn", { actors: "Orc" }, /turn doesn't take "actors": nothing was done \(an unknown input is never ignored\)\. It takes: actor, skip\./, /help with topic "turn" explains each input\./);
});

test("heal with who: give the healer in by and the healed in targets", async () => {
  await both("heal", { who: "Tomas", targets: ["Tomas"], source: "Second Wind" }, /heal doesn't take "who"/, /the healer is by, the healed are targets/);
});

test("react with who: the held hit says who reacts", async () => {
  await both("react", { reaction: "Uncanny Dodge", who: "Tomas" }, /react doesn't take "who"/, /the held hit's target is the one reacting/);
});

test("effect with concentration, rounds or until: the tool sets them", async () => {
  await both("effect", { caster: "Tomas", name: "Bless", targets: ["Tomas"], concentration: true, rounds: 10 }, /effect doesn't take "concentration", "rounds"/, /the tool sets concentration and how long it lasts itself/);
  await both("effect", { caster: "Tomas", name: "Bless", until: "end" }, /the tool sets concentration and how long it lasts itself/);
});

test("effect: a custom effect's concentration, rounds and Bonus Action go inside custom", async () => {
  await both("effect", { caster: "Tomas", name: "Ward of Thorns", custom: { ac: 1 }, rounds: 3, concentration: true }, /custom\.concentration/, /custom\.rounds/);
  await both("effect", { caster: "Tomas", name: "Ward of Thorns", custom: { ac: 1 }, bonusAction: true }, /custom\.bonusAction/);
});

test("several wrong keys or nested objects: each sentence once, one help line", async () => {
  const bolt = { dice: "1d6", type: "fire", half: true }, save = { targets: ["Orc"], ability: "dex", dc: 12 };
  const count = (text: string, what: string) => text.split(what).length - 1;
  const same = await direct("save", { ...save, damage: [bolt, bolt] });
  assert.deepEqual([count(same, "doesn't take"), count(same, "explains each input")], [1, 1], same);
  const two = await direct("save", { ...save, damage: [bolt], colour: "red" });
  assert.deepEqual([count(two, "doesn't take"), count(two, "explains each input")], [2, 1], two);
});

test("attack with result fields pasted back, or held: said what to send instead", async () => {
  await both("attack", { attacker: "Tomas", attack: "Rapier", target: "Orc", total: 12, hit: true, ac: 13 }, /attack doesn't take "total", "hit", "ac"/, /Those are a result's: send attacker, attack and target/);
  await both("attack", { attacker: "Tomas", attack: "Rapier", target: "Orc", held: false }, /the tool holds a hit itself/);
});

test("a key with no hint gets none, and a wrong value says nothing about unknown keys", async () => {
  assert.doesNotMatch(await told("attack", { attacker: "Tomas", attack: "Rapier", target: "Orc", colour: "red" }), /a result's|holds a hit/);
  assert.doesNotMatch(await direct("turn", { skip: "yes" }), /doesn't take/);
  assert.match(await direct("turn", { skip: "yes" }), /turn's input is wrong \(skip: .*help with topic "turn"/);
});

test("a nested object's unknown key is the library's sentence too", async () => {
  await both("save", { targets: ["Orc"], ability: "dex", dc: 12, damage: [{ dice: "1d6", type: "fire", half: true }] }, /save doesn't take "damage[^"]*half": nothing was done/);
});

test("the JSON Schema a provider gets is unchanged by the refusal's wording: still strict, no new keys", () => {
  for (const [name, t] of Object.entries(dndTools(() => memory(scene()).session))) {
    const js = z.toJSONSchema(t.inputSchema) as { additionalProperties?: boolean };
    assert.equal(js.additionalProperties, false, name);
    assert.doesNotMatch(JSON.stringify(js), /doesn't take/, name);
  }
});
