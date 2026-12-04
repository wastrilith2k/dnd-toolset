// Contract: the tools work in the AI SDK as they are (generateText runs them from a model's tool call; v7's toolsContext, keyed by tool name, reaches getSession).
import { test } from "node:test";
import assert from "node:assert/strict";
import { generateText, isStepCount } from "ai";
import { MockLanguageModelV4 } from "ai/test";
import { dndTools } from "../src/tools.ts";
import { faces, memory, scene } from "./helpers.ts";

const usage = { inputTokens: { total: 1, noCache: 1, cacheRead: 0, cacheWrite: 0 }, outputTokens: { total: 1, text: 1, reasoning: 0 } };

test("generateText runs attack from a model's tool call", async () => {
  const m = memory(scene(), faces([15, 20], [4, 8]));
  let seen: unknown;
  const model = new MockLanguageModelV4({ doGenerate: [
    { content: [{ type: "tool-call", toolCallId: "c1", toolName: "attack", input: JSON.stringify({ attacker: "Tomas", attack: "Rapier", target: "Orc" }) }],
      finishReason: { unified: "tool-calls", raw: undefined }, usage, warnings: [] },
    { content: [{ type: "text", text: "Your rapier bites." }], finishReason: { unified: "stop", raw: undefined }, usage, warnings: [] },
  ] });
  const r = await generateText({
    model, prompt: "I stab the orc.", stopWhen: isStepCount(2),
    tools: dndTools((ctx: { context?: unknown }) => { seen = ctx.context; return m.session; }),
    // v7 types toolsContext only for tools with a contextSchema; at run time it reaches execute as options.context
    toolsContext: { attack: { user: "james" } } as never,
  });
  const out = r.steps[0]!.toolResults[0]!.output as { hit: boolean; hp: number };
  assert.equal(out.hit, true);
  assert.equal(out.hp, 15 - 7);
  assert.equal(m.scene.combatants[2]!.hp, 8);
  assert.deepEqual(seen, { user: "james" });
  assert.equal(r.text, "Your rapier bites.");
});

test("every tool's input schema converts to JSON Schema (what a provider receives), an object with described properties", async () => {
  const { z } = await import("zod");
  const tools = dndTools(() => memory(scene()).session);
  assert.deepEqual(Object.keys(tools).sort(), ["act", "attack", "check", "condition", "damage", "death_save", "effect", "end", "focus", "font_of_magic", "grapple", "heal", "help", "hide", "initiative", "inspire", "mark", "react", "regain", "rest", "restore", "roll", "save", "shove", "smite", "status", "turn", "wild_shape"].sort()); // (C24) help and status
  for (const [name, t] of Object.entries(tools)) {
    const js = z.toJSONSchema(t.inputSchema) as { type: string; properties: Record<string, { description?: string }> };
    assert.equal(js.type, "object", name);
    assert.ok(Object.keys(js.properties).length > 0, name);
    assert.ok(t.description.includes("{error} changed nothing"), `${name}: says an error changed nothing`);
  }
});

test("a fight through generateText: initiative, turn, effect, attack, save and heal from a model's tool calls, each result saved", async () => {
  const s = scene();
  Object.assign(s.combatants[0]!, { saves: { dex: 3, wis: 1 }, checks: { dex: 3 } });
  Object.assign(s.combatants[2]!, { saves: { dex: 1, cha: 0 }, checks: { dex: 1 } });
  // Initiative (Tomas first), Bane's CHA save, the Rapier with Advantage, Burning Hands' damage and the Orc's DEX save (Bane's d4 in it), Healing Word
  const m = memory(s, faces([15, 20], [10, 20], [5, 20], [15, 20], [3, 20], [4, 8], [3, 6], [3, 6], [3, 6], [2, 20], [1, 4], [3, 4], [3, 4])); // (C22) Burning Hands' own 3d6
  const call = (id: string, toolName: string, input: unknown) => ({ type: "tool-call" as const, toolCallId: id, toolName, input: JSON.stringify(input) });
  const step = (...content: ReturnType<typeof call>[]) => ({ content, finishReason: { unified: "tool-calls" as const, raw: undefined }, usage, warnings: [] });
  const model = new MockLanguageModelV4({ doGenerate: [
    step(call("a", "initiative", { who: ["Tomas", "Orc"] })),
    step(call("b", "turn", {})),
    step(call("c", "effect", { caster: "Tomas", name: "Bane", targets: ["Orc"], dc: 13 })),
    step(call("c2", "turn", {})), step(call("c3", "turn", {})), // (C20) a turn has one action: the Rapier is Tomas's next turn's
    step(call("d", "attack", { attacker: "Tomas", attack: "Rapier", target: "Orc", mode: "advantage" })),
    step(call("d2", "turn", {})), step(call("d3", "turn", {})), // and Burning Hands the one after
    step(call("e", "save", { targets: ["Orc"], ability: "dex", dc: 13, source: "Burning Hands", spell: true })), // (C22) its dice are the tool's: typed ones are refused
    step(call("f", "heal", { targets: ["Tomas"], spell: "Healing Word", mod: 3 })),
    { content: [{ type: "text", text: "The orc reels." }], finishReason: { unified: "stop", raw: undefined }, usage, warnings: [] },
  ] });
  const r = await generateText({ model, prompt: "Fight.", stopWhen: isStepCount(11), tools: dndTools(() => m.session) });
  const outs = r.steps.flatMap((x) => x.toolResults.map((t) => t.output as { error?: string; text?: string }));
  assert.equal(outs.length, 10);
  for (const o of outs) assert.equal(o.error, undefined, o.error);
  assert.equal(m.saves, 10);
  assert.deepEqual(m.scene.order, ["pc", "orc"]);
  assert.equal(m.scene.combatants[0]!.reacted, undefined, "Tomas attacked on his own turn");
  assert.equal(m.scene.lasting?.[0]?.name, "Bane");
  assert.ok(m.scene.combatants[2]!.hp < 15);
  assert.equal(r.text, "The orc reels.");
});
