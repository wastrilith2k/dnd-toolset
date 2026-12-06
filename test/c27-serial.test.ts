// C27 (docs/plans/2026-12-06-c27-third-evaluation.md), steps 1 and 2: the calls of one dndTools instance run one at a time (the AI SDK runs a
// step's tool calls together, and each loads, runs and saves), and a handler that throws is an {error} that saved nothing.
import { test } from "node:test";
import assert from "node:assert/strict";
import { generateText, isStepCount } from "ai";
import { MockLanguageModelV4 } from "ai/test";
import { INTERNAL_ERROR, dndTools } from "../src/tools.ts";
import { seeded } from "../src/dice.ts";
import { auditScene } from "../src/audit.ts";
import type { Session } from "../src/tools.ts";
import type { Scene } from "../src/types.ts";
import { scene } from "./helpers.ts";
import { crashed } from "../playtest/fight.ts";

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** a store that takes time: load and save each wait, as a database does */
const slow = (s: Scene, o: { failSave?: number; rng?: () => number } = {}) => {
  const m = { scene: s, saves: 0, session: {} as Session };
  m.session = {
    load: async () => { await wait(5); return structuredClone(m.scene); },
    save: async (x) => { await wait(5); if (++m.saves === o.failSave) throw new Error("the store is down"); m.scene = x; },
    rng: o.rng ?? (() => 0.99), // every d20 a 20, every die its highest
  };
  return m;
};
const ogre = (): Scene => ({ combatants: [{ ...scene().combatants[0]! }, { id: "ogre", name: "Ogre", ac: 11, hp: 68, maxHp: 68 }] });
const rapier = { attacker: "Tomas", attack: "Rapier", target: "Ogre" };
type Out = { text?: string; error?: string };

test("three attacks started together each see the one before: the damage of all three is kept", async () => {
  const m = slow(ogre()), tools = dndTools(() => m.session);
  const outs = await Promise.all([1, 2, 3].map(() => tools.attack.execute(rapier, undefined))) as Out[];
  assert.deepEqual(outs.map((o) => /Ogre (\d+)\/68/.exec(o.text ?? "")?.[1]), ["49", "30", "11"]); // a critical hit each: 2d8+3 = 19
  assert.equal(m.scene.combatants[1]!.hp, 11);
  assert.equal(m.saves, 3);
});

test("the queue is the instance's: status reads what the calls before it saved", async () => {
  const m = slow(ogre()), tools = dndTools(() => m.session);
  const [, st] = await Promise.all([tools.attack.execute(rapier, undefined), tools.status.execute({}, undefined)]) as Out[];
  assert.match(st!.text!, /Ogre: 49\/68/);
});

test("a failed save rejects its own call and loses no later one", async () => {
  const m = slow(ogre(), { failSave: 2 }), tools = dndTools(() => m.session);
  const outs = await Promise.allSettled([1, 2, 3].map(() => tools.attack.execute(rapier, undefined)));
  assert.deepEqual(outs.map((o) => o.status), ["fulfilled", "rejected", "fulfilled"]);
  assert.equal(m.scene.combatants[1]!.hp, 30); // the first and the third
  const after = await tools.attack.execute(rapier, undefined) as Out; // and the queue isn't wedged
  assert.match(after.text!, /Ogre 11\/68/);
});

test("a getSession or load that throws rejects its call and the next one runs", async () => {
  let n = 0;
  const m = slow(ogre()), tools = dndTools(() => { if (++n === 1) throw new Error("no session"); return m.session; });
  const outs = await Promise.allSettled([tools.attack.execute(rapier, undefined), tools.attack.execute(rapier, undefined)]);
  assert.deepEqual(outs.map((o) => o.status), ["rejected", "fulfilled"]);
  assert.equal(m.scene.combatants[1]!.hp, 49);
});

test("a model's three tool calls in one step (generateText): each result follows the one before, and the store has them all", async () => {
  const m = slow(ogre(), { rng: seeded(5) });
  const usage = { inputTokens: { total: 1, noCache: 1, cacheRead: 0, cacheWrite: 0 }, outputTokens: { total: 1, text: 1, reasoning: 0 } };
  const call = (id: string) => ({ type: "tool-call" as const, toolCallId: id, toolName: "attack", input: JSON.stringify(rapier) });
  const model = new MockLanguageModelV4({ doGenerate: [
    { content: [call("a"), call("b"), call("c")], finishReason: { unified: "tool-calls", raw: undefined }, usage, warnings: [] },
    { content: [{ type: "text", text: "done" }], finishReason: { unified: "stop", raw: undefined }, usage, warnings: [] },
  ] as never });
  const r = await generateText({ model, prompt: "three attacks", stopWhen: isStepCount(2), tools: dndTools(() => m.session) });
  const hps = r.steps[0]!.toolResults.map((t) => Number(/Ogre (\d+)\/68/.exec((t.output as Out).text ?? "")?.[1] ?? NaN)).filter((x) => !Number.isNaN(x));
  assert.equal(r.steps[0]!.toolResults.length, 3);
  assert.equal(new Set(hps).size, hps.length, `each hit starts from the last one's Hit Points: ${hps.join(", ")}`);
  assert.equal(m.scene.combatants[1]!.hp, hps.length ? Math.min(...hps) : 68);
  assert.equal(m.saves, 3);
});

test("a handler that throws is an {error} naming the bug: nothing is saved, and the next call runs", async () => {
  const s = ogre();
  // a sheet in the wrong shape (arcane: true, not { level }) made rest throw a TypeError
  Object.assign(s.combatants[0]!, { arcane: true, slots: [{ level: 1, left: 0, max: 2 }] });
  const m = slow(s), tools = dndTools(() => m.session);
  const out = await tools.rest.execute({ kind: "short", who: ["Tomas"], recover: [{ who: "Tomas", levels: [1] }] }, undefined) as Out;
  assert.match(out.error!, /no Arcane Recovery/); // the rest itself no longer throws on it
  assert.equal(m.saves, 0);
  assert.ok(auditScene(s).some((n) => n.who === "Tomas" && n.field === "arcane"), "auditScene names the wrong shape");
  // any other exception inside a handler: a scene whose combatants is no list
  const broken = slow({ combatants: 5 as never }), t2 = dndTools(() => broken.session);
  const bad = await t2.attack.execute(rapier, undefined) as Out;
  assert.ok(bad.error!.startsWith(INTERNAL_ERROR), bad.error);
  assert.match(bad.error!, /nothing was saved/i);
  assert.ok(crashed(bad.error) && !crashed(out.error), "the playtest takes a caught exception for a broken rule, a refusal for a refusal");
  assert.equal(broken.saves, 0);
  broken.scene = ogre();
  assert.match((await t2.attack.execute(rapier, undefined) as Out).text!, /Ogre 49\/68/);
});
