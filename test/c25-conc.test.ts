// C25, finding 3: act casts an SRD concentration spell no other tool resolves, and the concentration is recorded (the earlier one ends), for
// every SRD spell whose Duration is Concentration. Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC
// (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
import { test } from "node:test";
import assert from "node:assert/strict";
import { dndTools, exampleMonster, examplePc, startTurn } from "../src/index.ts";
import type { Scene } from "../src/index.ts";
import { SRD_CONCENTRATION, concentrationOf } from "../src/srd-conc.ts";
import { toolOf } from "../src/ready.ts";
import { SRD_SPELLS } from "../src/srd-spells.ts";
import { seeded } from "../src/dice.ts";
import { memory } from "./helpers.ts";

type Out = Record<string, unknown>;
const play = (s: Scene) => {
  const m = memory(s, seeded(4)), t = dndTools(() => m.session) as unknown as Record<string, { execute(i: unknown, c: unknown): Promise<Out> }>;
  return { m, call: (tool: string, input: unknown) => t[tool]!.execute(input, undefined) };
};
const ok = (out: Out) => { assert.equal(out.error, undefined, String(out.error)); return out; };
const mage = (): Scene => ({ combatants: [{ ...examplePc(), levels: { wizard: 17 }, level: 17, uses: [], slots: [1, 2, 3, 4, 5, 6, 7, 8, 9].map((level) => ({ level, left: 4, max: 4 })) }, exampleMonster()] });

test("the table: 133 SRD spells, every one a name of the SRD's, with the levels of the spells the evaluation named", () => {
  const srd = new Set(SRD_SPELLS.map((n) => n.toLowerCase()));
  assert.equal(Object.keys(SRD_CONCENTRATION).length, 133);
  assert.deepEqual(Object.keys(SRD_CONCENTRATION).filter((n) => !srd.has(n)), []);
  for (const [n, lv] of Object.entries({ fly: 3, levitate: 2, darkness: 2, "fog cloud": 1, silence: 2, "gust of wind": 2, "wall of force": 5, "globe of invulnerability": 6 })) assert.equal(concentrationOf(n), lv, n);
  assert.equal(concentrationOf("Misty Step"), undefined);
  assert.equal(concentrationOf("constructor"), undefined);
});

test("act casts Fly: the slot, the action and the concentration; Haste next turn ends it", async () => {
  const p = play(startTurn(mage(), "aria", seeded(1)));
  const out = ok(await p.call("act", { who: "Aria", action: "Magic", spell: "Fly", level: 3 }));
  assert.match(String(out.text), /Aria concentrates on Fly/);
  assert.equal(p.m.scene.combatants[0]!.concentrating, "Fly");
  assert.match(String(ok(await p.call("status", { who: ["Aria"] })).text), /Fly/);
  p.m.scene = startTurn(p.m.scene, "aria", seeded(1));
  assert.match(String(ok(await p.call("effect", { caster: "Aria", name: "Haste", targets: ["Aria"] })).text), /Fly/); // it says the Fly ended
  assert.equal(p.m.scene.combatants[0]!.concentrating, "Haste");
});

test("with no level given the spell is cast at its own level, never as a cantrip, and a slot below it is refused", async () => {
  const p = play(startTurn(mage(), "aria", seeded(1)));
  assert.match(String((await p.call("act", { who: "Aria", action: "Magic", spell: "Wall of Force", level: 3 })).error), /level 5/);
  ok(await p.call("act", { who: "Aria", action: "Magic", spell: "Wall of Force" }));
  assert.equal(p.m.scene.combatants[0]!.slots![4]!.left, 3);
  assert.equal(p.m.scene.combatants[0]!.concentrating, "Wall of Force");
});

// "If you use a level 5+ spell slot, the spell doesn't require Concentration" (Bestow Curse); Major Image: "without requiring
// Concentration, if cast with a level 4+ spell slot"
test("the level-scaled ones: Major Image at level 3 is concentrated on, at level 4 it isn't", async () => {
  assert.equal(concentrationOf("Bestow Curse", 4), 3);
  assert.equal(concentrationOf("Bestow Curse", 5), undefined);
  const p = play(startTurn(mage(), "aria", seeded(1)));
  ok(await p.call("act", { who: "Aria", action: "Magic", spell: "Major Image" }));
  assert.equal(p.m.scene.combatants[0]!.concentrating, "Major Image");
  p.m.scene = startTurn(p.m.scene, "aria", seeded(1));
  const out = ok(await p.call("act", { who: "Aria", action: "Magic", spell: "Major Image", level: 4 }));
  assert.equal(p.m.scene.combatants[0]!.concentrating, "Major Image"); // the first casting's still: the new one needs none
  assert.doesNotMatch(String(out.text), /concentrates/);
});

test("every SRD concentration spell: act records its concentration, or names the tool that resolves it", async () => {
  for (const [name, level] of Object.entries(SRD_CONCENTRATION)) {
    const p = play(startTurn(mage(), "aria", seeded(1)));
    const out = await p.call("act", { who: "Aria", action: "Magic", spell: name, ...(level ? { level } : {}) });
    const tool = toolOf(p.m.scene.combatants[0]!, name);
    if (out.error) assert.match(String(out.error), /is resolved by the|tool|Bonus Action|bonus/, `${name}: ${out.error}`);
    else assert.equal(p.m.scene.combatants[0]!.concentrating?.toLowerCase(), name, `${name}: cast by act with no concentration (${tool})`);
  }
});
