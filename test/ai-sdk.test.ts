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
