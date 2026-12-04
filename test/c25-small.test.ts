// C25, finding 7's smaller points. Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC
// (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
import { test } from "node:test";
import assert from "node:assert/strict";
import { auditScene, dndTools, exampleScene, startTurn } from "../src/index.ts";
import type { Combatant, Scene } from "../src/index.ts";
import { seeded } from "../src/dice.ts";
import { faces, memory } from "./helpers.ts";

type Out = Record<string, unknown>;
const play = (s: Scene, rng = seeded(4)) => {
  const m = memory(s, rng), t = dndTools(() => m.session) as unknown as Record<string, { inputSchema: { parse(x: unknown): unknown }; execute(i: unknown, c: unknown): Promise<Out> }>;
  return { m, call: (tool: string, input: unknown) => t[tool]!.execute(t[tool]!.inputSchema.parse(input), undefined) };
};
const ok = (out: Out) => { assert.equal(out.error, undefined, String(out.error)); return out; };
const no = (out: Out, re: RegExp) => assert.match(String(out.error), re);
const aria = (more: Partial<Combatant> = {}, turn = true): Scene => {
  const s = exampleScene();
  Object.assign(s.combatants[0]!, more);
  s.combatants[1]!.hp = s.combatants[1]!.maxHp = 500;
  return turn ? startTurn(s, "aria", seeded(1)) : s;
};
const pc = (s: Scene) => s.combatants[0]!;

// Pact Magic: "all of your Pact Magic spell slots are the same level"
test("Hex with only level 3 Pact slots and no level given is cast with one of them", async () => {
  const p = play(aria({ slots: [{ level: 3, left: 2, max: 2, pact: true }] }));
  const out = ok(await p.call("mark", { caster: "Aria", spell: "Hex", target: "Dire Wolf" }));
  assert.match(String(out.text), /Level 3 slot spent \(1 left\)/);
  assert.equal(p.m.scene.marks?.[0]?.level, 3);
  // a caster with slots of its own levels is asked for one it has, as before
  no(await play(aria({ slots: [{ level: 2, left: 1, max: 1 }] })).call("mark", { caster: "Aria", spell: "Hex", target: "Dire Wolf" }), /no level 1 slot/);
});

test("smite with no level: the free Paladin's Smite use at its level, else the smite's lowest slot", async () => {
  const hit = async (more: Partial<Combatant> = {}) => { const p = play(aria(more), faces([15, 20], [3, 8], [3, 8], [4, 8], [4, 8], [4, 8])); ok(await p.call("attack", { attacker: "Aria", attack: "Longsword", target: "Dire Wolf" })); return p; };
  const p = await hit();
  const out = ok(await p.call("smite", { caster: "Aria", spell: "Divine Smite" }));
  assert.equal(out.level, 1);
  assert.equal(pc(p.m.scene).uses!.find((u) => u.name === "Divine Smite")!.left, 0);
  assert.equal(pc(p.m.scene).slots![0]!.left, 4);
  const q = await hit({ uses: [] });
  assert.match(String(ok(await q.call("smite", { caster: "Aria", spell: "Divine Smite" })).text), /Level 1 slot spent/);
});

// "Help ... Stabilize: make a DC 10 Wisdom (Medicine) check"
test("stabilize with no ability given is the Wisdom (Medicine) check the rule fixes", async () => {
  const s = aria({ skills: { Medicine: 4 } }, false);
  s.combatants.push({ ...exampleScene().combatants[0]!, id: "bo", name: "Bo", hp: 0, dying: true, conditions: ["Unconscious"] });
  const p = play(startTurn(s, "aria", seeded(1)), faces([10, 20]));
  const out = ok(await p.call("check", { who: "Aria", stabilize: "Bo" }));
  assert.match(String(out.text), /WIS \(Medicine\) check: 1d20\+4/);
  assert.equal(p.m.scene.combatants[2]!.stable, true);
  no(await play(aria()).call("check", { who: "Aria" }), /Give the check's ability/);
});

// Fighter features table: Indomitable at 9, two uses at 13, three at 17; "You regain all expended uses when you finish a Long Rest"
test("Indomitable at 0 with no indomitableMax comes back on a Long Rest from the Fighter's level; with no level the scene check asks for the max", async () => {
  const p = play(aria({ levels: { fighter: 13 }, level: 13, indomitable: 0 }, false));
  ok(await p.call("rest", { kind: "long", who: ["Aria"] }));
  assert.equal(pc(p.m.scene).indomitable, 2);
  const bare = aria({ indomitable: 0 }, false); delete pc(bare).levels; delete pc(bare).level;
  assert.ok(auditScene(bare).some((n) => n.who === "Aria" && n.field === "indomitableMax"));
  const boss = aria({}, false); Object.assign(boss.combatants[1]!, { legendary: 1 });
  assert.ok(auditScene(boss).some((n) => n.who === "Dire Wolf" && n.field === "legendaryMax"));
});

// True Resurrection: "dead for no longer than 200 years ... revived with all its Hit Points ... If the creature was Undead, it is restored to
// its non-Undead form"
test("True Resurrection: 200 years, all its Hit Points, no penalty, and an Undead comes back", async () => {
  const s = aria({ slots: [{ level: 9, left: 1, max: 1 }] }, false);
  Object.assign(s.combatants[1]!, { hp: 0, dead: true, type: "undead" });
  const p = play(s);
  no(await p.call("restore", { caster: "Aria", target: "Dire Wolf", spell: "True Resurrection", deadMinutes: 201 * 365 * 24 * 60 }), /200 years/);
  const out = ok(await p.call("restore", { caster: "Aria", target: "Dire Wolf", spell: "True Resurrection", deadMinutes: 150 * 365 * 24 * 60 }));
  assert.equal(p.m.scene.combatants[1]!.hp, 500);
  assert.equal(p.m.scene.combatants[1]!.dead, undefined);
  assert.doesNotMatch(String(out.text), /-4|penalty/i);
  assert.equal((p.m.scene.lasting ?? []).length, 0);
});

// Lay on Hands: "restore a number of Hit Points to that creature, up to the maximum amount remaining in the pool"
test("Lay on Hands spends what it restores: nothing at full HP (refused), 3 points for 3 missing", async () => {
  const pool = (s: Scene) => pc(s).uses!.find((u) => u.name === "Lay on Hands")!.left;
  const full = play(aria());
  no(await full.call("heal", { by: "Aria", targets: ["Aria"], source: "Lay on Hands", amount: 5 }), /full Hit Points.*nothing spent/);
  assert.equal(pool(full.m.scene), 25);
  const p = play(aria({ hp: 41 }));
  const out = ok(await p.call("heal", { by: "Aria", targets: ["Aria"], source: "Lay on Hands", amount: 10 }));
  assert.equal(pc(p.m.scene).hp, 44);
  assert.equal(pool(p.m.scene), 22);
  assert.match(String(out.text), /3 of the 10/);
  // a cure alone still costs its 5
  const q = play(aria({ conditions: ["Poisoned"] }));
  ok(await q.call("heal", { by: "Aria", targets: ["Aria"], source: "Lay on Hands", amount: 0, cure: "Poisoned" }));
  assert.equal(pool(q.m.scene), 20);
});

test("fightOver with a creature still up that isn't resting: the result names it", async () => {
  const p = play(aria());
  const out = ok(await p.call("rest", { kind: "short", who: ["Aria"], fightOver: true }));
  assert.match(String(out.text), /Dire Wolf (is|are) still up and not resting/);
  const s = aria(); s.combatants[1]!.hp = 0; s.combatants[1]!.dead = true;
  assert.doesNotMatch(String(ok(await play(s).call("rest", { kind: "short", who: ["Aria"], fightOver: true })).text), /still up/);
});

test("status shows an effect timed by its own bearer's turns without a misleading 'by'", async () => {
  const s = aria();
  s.lasting = [{ name: "Ghoul's Claw", by: "aria", on: "aria", conditions: ["Paralyzed"], left: 0, endOf: true }, { name: "Bless", by: "wolf", on: "aria", conc: true }];
  const text = String(ok(await play(s).call("status", {})).text);
  assert.doesNotMatch(text, /Ghoul's Claw \(by Aria\)/);
  assert.match(text, /Bless \(by Dire Wolf, concentration\)/);
});
