// C25 review: one swap a turn for a stat action too; "replace two attacks"; a readied concentration spell keeps its concentration on release;
// Stunning Strike needs its user, its Focus Point and its once a turn. Rules paraphrased from the System Reference Document 5.2.1 by Wizards
// of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
import { test } from "node:test";
import assert from "node:assert/strict";
import { auditScene, dndTools, examplePc, startTurn } from "../src/index.ts";
import type { Combatant, Scene } from "../src/index.ts";
import { seeded } from "../src/dice.ts";
import { memory } from "./helpers.ts";

type Out = Record<string, unknown>;
const play = (s: Scene) => {
  const m = memory(s, seeded(4)), t = dndTools(() => m.session) as unknown as Record<string, { execute(i: unknown, c: unknown): Promise<Out> }>;
  return { m, call: (tool: string, input: unknown) => t[tool]!.execute(input, undefined) };
};
const ok = (out: Out) => { assert.equal(out.error, undefined, String(out.error)); return out; };
const no = (out: Out, re: RegExp) => assert.match(String(out.error), re);
const SIX = { str: 3, dex: 3, con: 3, int: 0, wis: 1, cha: 3 };
const beast = (more: Partial<Combatant> = {}): Combatant => ({ id: "naga", name: "Naga", cr: 10, size: "Large", type: "celestial", ac: 18, hp: 200, maxHp: 200, prof: 4, saves: SIX, checks: SIX, attacksPerAction: 3,
  spellDc: 15, spellMod: 3, atWill: ["Scorching Ray"],
  actions: [{ name: "Tail Sweep", ability: "dex", dc: 15, damage: [{ dice: "2d6", type: "bludgeoning" }] }, { name: "Sleep Breath", ability: "con", dc: 15, conditions: ["Incapacitated"] }],
  attacks: [{ name: "Bite", toHit: 8, damage: [{ dice: "1d8+4", type: "piercing" }], mod: 4 }], ...more });
const den = (more: Partial<Combatant> = {}, turn = "naga"): Scene => startTurn({ combatants: [beast(more), { ...examplePc(), hp: 500, maxHp: 500 }] }, turn, seeded(1));
const sweep = { source: "Tail Sweep", by: "Naga", targets: ["Aria"] }, bite = { attacker: "Naga", attack: "Bite", target: "Aria" };

// "It can replace one attack with a use of Vortex"
test("a stat action named in swaps replaces one attack a turn, not each of them; nor a second swap beside it", async () => {
  const p = play(den({ swaps: ["Tail Sweep", "Scorching Ray"] }));
  assert.match(String(ok(await p.call("save", sweep)).text), /in place of one attack \(attack 1 of 3\)/);
  no(await p.call("save", sweep), /replaces one attack a turn, and Tail Sweep was it/);
  no(await p.call("attack", { attacker: "Naga", attack: "Scorching Ray", target: "Aria" }), /replaces one attack a turn, and Tail Sweep was it/);
  ok(await p.call("attack", bite));
  assert.match(String(ok(await p.call("attack", bite)).text), /Attack 3 of 3/);
});

// "It can replace any attack with a use of Poisonous Spittle" (the Guardian Naga)
test("any: true on the swap lets it replace every attack", async () => {
  const p = play(den({ swaps: [{ name: "Tail Sweep", any: true }] }));
  for (const n of [1, 2, 3]) assert.match(String(ok(await p.call("save", sweep)).text), new RegExp(`attack ${n} of 3`));
  no(await p.call("save", sweep), /has made its 3 attacks/);
});

// "It can replace two attacks with a use of Sleep Breath" (the Young Brass Dragon)
test("attacks: 2 on the swap takes two of the Multiattack's attacks, and is refused with one left", async () => {
  const breath = { source: "Sleep Breath", by: "Naga", targets: ["Aria"] }, swaps = [{ name: "Sleep Breath", attacks: 2 }];
  const p = play(den({ swaps }));
  ok(await p.call("attack", bite));
  assert.match(String(ok(await p.call("save", breath)).text), /in place of two attacks \(attacks 2 and 3 of 3\)/);
  no(await p.call("attack", bite), /has made its 3 attacks/);
  const q = play(den({ swaps }));
  ok(await q.call("attack", bite)); ok(await q.call("attack", bite));
  const before = JSON.stringify(q.m.scene);
  no(await q.call("save", breath), /replaces two attacks.*one left|has made/);
  assert.equal(JSON.stringify(q.m.scene), before);
});

test("a readied concentration spell cast through act is concentrated on once released", async () => {
  const s: Scene = { combatants: [{ ...examplePc(), levels: { wizard: 9 }, level: 9, uses: [], slots: [1, 2, 3].map((level) => ({ level, left: 4, max: 4 })) }, beast()] };
  const p = play(startTurn(s, "aria", seeded(1)));
  ok(await p.call("act", { who: "Aria", action: "Ready", spell: "Fly", level: 3 }));
  p.m.scene = startTurn(p.m.scene, "naga", seeded(1));
  assert.match(String(ok(await p.call("act", { who: "Aria", action: "Magic", spell: "Fly" })).text), /concentrates on Fly/);
  assert.equal(p.m.scene.combatants[0]!.concentrating, "Fly");
  p.m.scene = startTurn(p.m.scene, "aria", seeded(1));
  assert.match(String(ok(await p.call("effect", { caster: "Aria", name: "Haste", targets: ["Aria"] })).text), /Fly/);
});

// "Once per turn when you hit a creature with a Monk weapon or an Unarmed Strike, you can expend 1 Focus Point to attempt a stunning strike"
test("Stunning Strike: needs by, a Focus pool to spend from, and is once a turn", async () => {
  const monk = (more: Partial<Combatant>): Scene => { const s = den({}, "aria"); Object.assign(s.combatants[1]!, more); s.turn!.hitters = ["aria:naga"]; return s; };
  const strike = { source: "Stunning Strike", targets: ["Naga"] };
  no(await play(monk({ traits: ["Stunning Strike"], focus: { left: 2, max: 2 } })).call("save", strike), /Stunning Strike needs by/);
  no(await play(monk({ traits: ["Stunning Strike"] })).call("save", { ...strike, by: "Aria" }), /no Focus Points.*focus/);
  no(await play(monk({ levels: { monk: 5 } })).call("save", { ...strike, by: "Aria" }), /no Focus Points.*focus/);
  const p = play(monk({ levels: { monk: 5 }, focus: { left: 2, max: 2 } }));
  assert.match(String(ok(await p.call("save", { ...strike, by: "Aria" })).text), /1 Focus Point spent/);
  no(await p.call("save", { ...strike, by: "Aria" }), /once a turn/);
  const bare = monk({ traits: ["Stunning Strike"] });
  assert.ok(auditScene(bare).some((n) => n.who === "Aria" && n.field === "focus" && /Stunning Strike/.test(n.note)));
});
