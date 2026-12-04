// C24 (docs/plans/2026-12-04-c24-usable.md): the tool definitions a model is sent on every request are short and pinned to a budget; the
// full reference (what was sent before C24) is the help tool's, tool by tool and input by input; a name a tool knows that is no longer listed
// in what is sent is still reachable, and a wrong one is still refused.
import { test } from "node:test";
import assert from "node:assert/strict";
import { z } from "zod";
import { dndTools, HEALS, EFFECTS, SAVE_SPELLS, ATTACK_SPELLS, CASTS, TOOL_REFERENCE } from "../src/index.ts";
import { MORE_SAVES, RUNS } from "../src/spells-more.ts";
import { MORE_EFFECTS } from "../src/effects-more.ts";
import { FEATURE_EFFECTS } from "../src/feature-effects.ts";
import { FEATURE_SAVES } from "../src/fixed.ts";
import { seeded } from "../src/dice.ts";
import { fight, mine, play, set } from "./features-helpers.ts";
import { memory, scene } from "./helpers.ts";

const tools = dndTools(() => memory(scene()).session);
type Tool = { description: string; inputSchema: z.ZodType; execute(i: unknown, c: unknown): Promise<{ text?: string; error?: string }> };
const all = tools as unknown as Record<string, Tool>;
const sent = (t: Tool) => t.description.length + JSON.stringify(z.toJSONSchema(t.inputSchema)).length;
const help = async (topic: string, input?: string) => all.help!.execute({ topic, ...(input ? { input } : {}) }, undefined);

/** the budget: every description plus every JSON schema, as the 2026-12-04 evaluation measured it (77,089 then; 103,835 before C24) */
const BUDGET = 45_000;

test(`what is sent on every request stays under ${BUDGET} characters, and no tool is over 7,000`, () => {
  const sizes = Object.entries(all).map(([k, t]) => [k, sent(t)] as const);
  const total = sizes.reduce((n, [, x]) => n + x, 0);
  assert.ok(total <= BUDGET, `the tool definitions are ${total} characters (budget ${BUDGET}): move detail to help (src/brief.ts holds what is sent)`);
  assert.deepEqual(sizes.filter(([, x]) => x > 7_000), []);
});

test("every tool's short description says when an error changed nothing and where its detail is; every input has a line", () => {
  for (const [name, t] of Object.entries(all)) {
    assert.match(t.description, /\{error\} changed nothing/, name);
    assert.ok(t.description.length <= 700, `${name}: ${t.description.length}`);
    const js = z.toJSONSchema(t.inputSchema) as { properties: Record<string, { description?: string }> };
    for (const [k, p] of Object.entries(js.properties)) assert.ok(p.description && p.description.length <= 200, `${name}.${k}: ${p.description}`);
  }
  // the tools with rules detail beyond their short text point at help
  for (const name of ["attack", "save", "effect", "heal", "act", "check", "damage", "react", "smite", "mark", "focus", "wild_shape", "rest", "restore", "regain"]) assert.match(all[name]!.description, new RegExp(`help "${name}"`), name);
});

test("the schema sent has the reference schema's shape: the same inputs, required ones, types and limits", () => {
  const bare = (x: unknown): unknown => JSON.parse(JSON.stringify(x, (k, v) => (k === "description" ? undefined : v)));
  for (const [name, t] of Object.entries(all)) {
    const ref = TOOL_REFERENCE[name];
    assert.ok(ref, `${name} has a reference`);
    assert.deepEqual(bare(z.toJSONSchema(t.inputSchema)), bare(ref.schema), name);
  }
  assert.deepEqual(Object.keys(TOOL_REFERENCE).sort(), Object.keys(all).sort());
});

test("help covers every tool: its full reference description and every input's reference line, verbatim", async () => {
  for (const name of Object.keys(all)) {
    const out = await help(name), ref = TOOL_REFERENCE[name]!;
    assert.equal(out.error, undefined, name);
    assert.ok(out.text!.includes(ref.description), `${name}: the reference description`);
    const walk = (js: unknown): string[] => (js && typeof js === "object" ? Object.entries(js).flatMap(([k, v]) => (k === "description" && typeof v === "string" ? [v] : walk(v))) : []);
    for (const line of walk(ref.schema)) assert.ok(out.text!.includes(line), `${name}: ${line.slice(0, 60)}`);
    for (const k of Object.keys((ref.schema as { properties: object }).properties)) assert.ok(out.text!.includes(`- ${k} `), `${name}.${k}`);
    // the reference never says less than what is sent
    assert.ok(ref.description.length >= all[name]!.description.length - 40 || name === "help" || name === "status", name);
  }
});

test("help narrows to one input, lists the topics for an unknown one, and never loads the scene", async () => {
  let loads = 0;
  const t = dndTools(() => { loads++; return memory(scene()).session; });
  const hold = await t.help.execute({ topic: "attack", input: "hold" }, undefined as never) as { text: string };
  assert.match(hold.text, /Uncanny Dodge/);
  assert.ok(hold.text.length < 1500);
  const no = await t.help.execute({ topic: "atack" }, undefined as never) as { error: string };
  assert.match(no.error, /attack/);
  assert.match(no.error, /economy/);
  assert.match(String((await t.help.execute({ topic: "attack", input: "holdd" }, undefined as never) as { error: string }).error), /hold, /);
  assert.match((await t.help.execute({ topic: "economy" }, undefined as never) as { text: string }).text, /one spell slot/);
  assert.match((await t.help.execute({ topic: "free" }, undefined as never) as { text: string }).text, /Spell Scroll/);
  assert.equal(loads, 0);
});

test("every name a tool knows is reachable: help's names topic lists them tool by tool", async () => {
  const names = (await help("names")).text!;
  const has = (n: string) => names.includes(n);
  for (const t of [SAVE_SPELLS, MORE_SAVES, FEATURE_SAVES, EFFECTS, MORE_EFFECTS, FEATURE_EFFECTS, HEALS, ATTACK_SPELLS, CASTS, RUNS]) for (const d of Object.values(t)) assert.ok(has(d.name), d.name);
  for (const n of ["Revivify", "Divine Smite", "Hex", "Manacles: Escape", "Magic Missile"]) assert.ok(has(n), n);
});

test("a schema refusal names help, and a wrong key is still refused by every tool", async () => {
  for (const [name, t] of Object.entries(all)) {
    const out = await t.execute({ nonsense: 1 }, undefined);
    assert.match(String(out.error), /doesn't take "nonsense"/, name);
    assert.match(String(out.error), new RegExp(`help`), name);
  }
});

// the lists left the always-sent text, so a near miss must not pass as free text
test("a name one or two letters from one the tools know is refused with that name: save's source, damage's source, act's spell", async () => {
  const p = play(mine(set(fight(), "pc", { spellDc: 13 })), seeded(3));
  const no = async (tool: string, input: unknown, re: RegExp) => { const before = JSON.stringify(p.m.scene); assert.match(String((await p.call(tool, input)).error), re); assert.equal(JSON.stringify(p.m.scene), before); };
  await no("save", { source: "Firebal", by: "Tomas", targets: ["Orc"], level: 3, ability: "dex", dc: 13 }, /"Fireball"/);
  await no("save", { source: "hold persn", by: "Tomas", targets: ["Orc"], ability: "wis" }, /"Hold Person"/);
  await no("save", { source: "Turn Undaed", by: "Tomas", targets: ["Orc"] }, /"Turn Undead"/);
  await no("act", { who: "Tomas", action: "Magic", spell: "Misty Stp" }, /"Misty Step"/);
  await no("act", { who: "Tomas", action: "Magic", spell: "Firebal", level: 3 }, /"Fireball"/);
  await no("damage", { source: "Magic Misile", by: "Tomas", targets: ["Orc"], level: 1, damage: [{ dice: "1d4+1", type: "force" }] }, /"Magic Missile"/);
  // a name of the scene's own, an exact name and a plain description still pass
  const q = play(mine(set(set(fight(), "pc", { spellDc: 13 }), "orc", { actions: [{ name: "Firebale", ability: "dex", dc: 12, damage: [{ dice: "2d6", type: "fire" }] }] }), "orc"), seeded(3));
  assert.equal((await q.call("save", { source: "Firebale", by: "Orc", targets: ["Tomas"] })).error, undefined);
  assert.equal((await p.call("save", { source: "the pit trap", targets: ["Orc"], ability: "dex", dc: 12, damage: [{ dice: "2d6", type: "piercing" }] })).error, undefined);
  assert.equal((await p.call("save", { source: "Fireball", by: "Tomas", targets: ["Orc"] })).error, undefined);
});
