// C24 (docs/plans/2026-12-04-c24-usable.md): the scene check lists what the tools won't count for a creature, from the fields the handlers
// read; the example PC and monster pass it with nothing listed; the bare test fixture doesn't. Rules paraphrased from the System Reference
// Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0
// (https://creativecommons.org/licenses/by/4.0/legalcode).
import { test } from "node:test";
import assert from "node:assert/strict";
import { auditScene, checkScene, dndTools, exampleMonster, examplePc, exampleScene, startTurn } from "../src/index.ts";
import type { Combatant, Scene } from "../src/index.ts";
import { seeded } from "../src/dice.ts";
import { memory, scene } from "./helpers.ts";

const fields = (s: Scene, who: string) => auditScene(s).filter((n) => n.who === who).map((n) => n.field);
const pc = (edit: (c: Combatant) => void): Scene => { const s = exampleScene(); edit(s.combatants[0]!); return s; };
const call = async (s: Scene, tool: string, input: unknown) => {
  const m = memory(s, seeded(4)), t = dndTools(() => m.session) as unknown as Record<string, { execute(i: unknown, c: unknown): Promise<Record<string, unknown>> }>;
  return { out: await t[tool]!.execute(input, undefined), m };
};

test("the example PC and monster are typed Combatants with every switch on: the check lists nothing", () => {
  const pcx: Combatant = examplePc(), wolf: Combatant = exampleMonster();
  assert.deepEqual(auditScene({ combatants: [pcx, wolf] }), []);
  assert.deepEqual(auditScene(exampleScene()), []);
  assert.deepEqual(checkScene(exampleScene()), []);
});

test("the example plays: a counted turn, a smite's slot, a pool, and a refusal when a switch runs out", async () => {
  const s = startTurn(exampleScene(), "aria", seeded(1));
  const { out, m } = await call(s, "attack", { attacker: "Aria", attack: "Longsword", target: "Dire Wolf" });
  assert.equal(out.error, undefined, String(out.error));
  assert.match(String(out.text), /Attack 1 of 2/);
  const hands = await call(m.scene, "heal", { by: "Aria", targets: ["Aria"], source: "Lay on Hands", amount: 500 });
  assert.match(String(hands.out.error), /Lay on Hands/);
});

test("the bare test fixture is not a mapping to copy: the check lists what it leaves uncounted", () => {
  const notes = auditScene(scene());
  assert.ok(notes.some((n) => n.who === "" && n.field === "player"));
  for (const f of ["saves", "checks", "prof", "level", "size", "type"]) assert.ok(fields(scene(), "Tomas").includes(f), f);
  assert.ok(fields(scene(), "Orc").includes("saves"));
});

test("each switch taken off the example is listed by its field, and nothing else is", () => {
  const off: [string, (c: Combatant) => void][] = [
    ["slots", (c) => { delete c.slots; }],
    ["spellDc", (c) => { delete c.spellDc; }],
    ["saves", (c) => { delete c.saves!.con; }],
    ["checks", (c) => { delete c.checks; }],
    ["prof", (c) => { delete c.prof; }],
    ["size", (c) => { delete c.size; }],
    ["type", (c) => { delete c.type; }],
    ["deathSaves", (c) => { delete c.deathSaves; }],
    ["hitDice", (c) => { delete c.hitDice; }],
    ["levels", (c) => { delete c.levels; }],
    ["uses", (c) => { c.uses = c.uses!.filter((u) => u.name !== "Lay on Hands"); }],
    ["uses", (c) => { c.uses!.push({ name: "Wand of Web", left: 7, max: 7 }); }],
    ["attacks", (c) => { delete c.attacks![0]!.mod; }],
    ["traits", (c) => { c.traits!.push("Darkvision"); }],
    ["scores", (c) => { c.traits!.push("Indomitable Might"); }],
  ];
  for (const [field, edit] of off) assert.deepEqual(fields(pc(edit), "Aria"), [field], field);
  // level and cr both gone
  assert.ok(fields(pc((c) => { delete c.level; delete c.levels; }), "Aria").includes("level"));
  const noPlayer = pc((c) => { delete c.player; });
  assert.deepEqual(auditScene(noPlayer).map((n) => [n.who, n.field]), [["", "player"]]);
});

test("a class named in levels asks for its own resources from the level it gets them", () => {
  const as = (levels: Record<string, number>, more: Partial<Combatant> = {}) => fields(pc((c) => { Object.assign(c, { levels, uses: [], slots: [] }, more); }), "Aria");
  assert.deepEqual(as({ barbarian: 1 }), ["uses"]);
  assert.deepEqual(as({ fighter: 1 }), ["uses"]);
  assert.deepEqual(as({ fighter: 9 }), ["uses", "uses", "indomitable"]);
  assert.deepEqual(as({ monk: 1 }), []);
  assert.deepEqual(as({ monk: 2 }), ["focus"]);
  assert.deepEqual(as({ rogue: 3 }), ["sneak"]);
  assert.deepEqual(as({ wizard: 3 }), ["arcane"]);
  assert.deepEqual(as({ paladin: 2 }), ["uses"]);
  assert.deepEqual(as({ paladin: 3 }), ["uses", "uses"]);
  assert.deepEqual(as({ sorcerer: 2, druid: 2 }), ["sorcery", "wild"]);
  assert.deepEqual(as({ fighter: 2 }, { uses: [{ name: "Second Wind", left: 2, max: 2 }, { name: "Action Surge", left: 1, max: 1 }] }), []);
});

test("a trait one letter off is listed with the name the rules read; a stat block caster with X/Day uses needs no slots", () => {
  const typo = auditScene(pc((c) => { c.traits = ["Savage Atacker"]; })).find((n) => n.field === "traits")!;
  assert.match(typo.note, /"Savage Attacker" is/);
  const mage: Combatant = { ...exampleMonster(), spellDc: 13, spellMod: 3, spellAbility: "int", uses: [{ name: "Fireball", left: 2, max: 2, back: "long" }] };
  assert.deepEqual(auditScene({ combatants: [examplePc(), mage] }), []);
});

// the behaviour behind the lines: without the field the tools accept the call and count nothing; with it they refuse
test("what the check lists is real: a Fireball with no slots, Rage with no uses entry, Lay on Hands with no pool and Stunning Strike with no Focus Points all go through uncounted", async () => {
  const bare = (more: Partial<Combatant> = {}) => { const s = exampleScene(); const c = s.combatants[0]!; delete c.slots; c.uses = []; Object.assign(c, more); return startTurn(s, "aria", seeded(1)); };
  assert.ok(fields(bare(), "Aria").includes("slots") && fields(bare(), "Aria").includes("uses"));
  assert.equal((await call(bare(), "save", { source: "Fireball", by: "Aria", targets: ["Dire Wolf"] })).out.error, undefined);
  // (C25) a feature needs its owner: the trait says Aria has it, and with no uses entry or pool it is still uncounted
  assert.match(String((await call(bare(), "effect", { caster: "Aria", name: "Rage" })).out.error), /Aria has no Rage/);
  assert.equal((await call(bare({ traits: ["Rage"] }), "effect", { caster: "Aria", name: "Rage" })).out.error, undefined);
  assert.equal((await call(bare({ traits: ["Lay on Hands"], hp: 1 }), "heal", { by: "Aria", targets: ["Aria"], source: "Lay on Hands", amount: 500 })).out.error, undefined); // (hurt: at full Hit Points it is refused)
  const struck = bare({ levels: { monk: 5 } }); struck.turn!.hitters = ["aria:wolf"];
  // (C25 review) Stunning Strike expends a Focus Point: with no pool it is refused, no longer free
  assert.match(String((await call(struck, "save", { source: "Stunning Strike", by: "Aria", targets: ["Dire Wolf"] })).out.error), /no Focus Points/);
  // switched on, the same calls are counted
  const on = () => { const s = exampleScene(); s.combatants[0]!.slots = []; s.combatants[0]!.uses!.push({ name: "Rage", left: 0, max: 2 }); return startTurn(s, "aria", seeded(1)); };
  assert.match(String((await call(on(), "save", { source: "Fireball", by: "Aria", targets: ["Dire Wolf"] })).out.error), /slot/);
  assert.match(String((await call(on(), "effect", { caster: "Aria", name: "Rage" })).out.error), /Rage/);
});
