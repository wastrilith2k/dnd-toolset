// C22 (docs/plans/2026-12-04-c22-fixed-numbers.md), the evaluation's finding 4: a stat block's hit riders (a condition on a hit, a size limit, a
// save first, a grapple's escape DC, a charge) are the attack tool's, and the SRD Beasts carry theirs and the traits the rules read. Through
// dndTools with the schema parsed. Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC
// (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
import { test } from "node:test";
import assert from "node:assert/strict";
import { seeded } from "../src/dice.ts";
import { BEASTS } from "../src/beasts.ts";
import { HIGH_BEASTS } from "../src/beasts-high.ts";
import { c, fight, mine, play, set } from "./features-helpers.ts";
import type { Attack, Combatant, Rider, Scene } from "../src/types.ts";

const ok = (out: Record<string, unknown>) => { assert.equal(out.error, undefined, String(out.error)); return out; };
const sure = (name: string, riders: Rider[], more: Partial<Attack> = {}): Attack => ({ name, toHit: 40, damage: [{ dice: "1d6+2", type: "piercing" }], riders, ...more });
const beast = (attacks: Attack[], more: Partial<Combatant> = {}): Scene => set(set(set(fight(), "pc", { attacks, attacksPerAction: 9, ...more }), "goblin", { size: "Small" }), "orc", { size: "Large" });
const bite = (target: string, more = {}) => ({ attacker: "Tomas", attack: "Bite", target, ...more });
const has = (s: Scene, id: string, k: string) => !!c(s, id).conditions?.includes(k);

// Wolf: "Bite. ... If the target is a Medium or smaller creature, it has the Prone condition." and Pack Tactics
test("the SRD Beast tables carry the Wolf's Prone and Pack Tactics, and the other Beasts' riders", () => {
  assert.deepEqual(BEASTS["Wolf"]!.attacks[0]!.riders, [{ conditions: ["Prone"], size: "Medium" }]);
  assert.deepEqual(BEASTS["Wolf"]!.traits, ["Pack Tactics"]);
  assert.deepEqual(BEASTS["Dire Wolf"]!.attacks[0]!.riders, [{ conditions: ["Prone"], size: "Large" }]);
  assert.deepEqual(BEASTS["Crocodile"]!.attacks.find((a) => a.name === "Bite")!.riders, [{ conditions: ["Grappled", "Restrained"], size: "Medium", escape: 12 }]);
  assert.deepEqual(BEASTS["Boar"]!.attacks[0]!.riders, [{ conditions: ["Prone"], size: "Medium", charge: 20, damage: [{ dice: "1d6", type: "piercing" }] }]);
  assert.deepEqual(BEASTS["Boar"]!.traits, ["Bloodied Fury"]);
  assert.deepEqual(BEASTS["Giant Centipede"]!.attacks[0]!.riders, [{ conditions: ["Poisoned"], until: "start" }]);
  assert.deepEqual(BEASTS["Blood Hawk"]!.attacks[0]!.riders, [{ bloodied: true, dice: "1d8+2" }]);
  assert.deepEqual(BEASTS["Goat"]!.attacks[0]!.riders, [{ charge: 20, dice: "1d4" }]);
  assert.deepEqual(HIGH_BEASTS["Mammoth"]!.attacks.find((a) => a.name === "Gore")!.riders, [{ conditions: ["Prone"], size: "Huge", charge: 20 }]);
  assert.deepEqual(BEASTS["Panther"]!.traits, ["Nimble Escape"]);
  const all = [...Object.values(BEASTS), ...Object.values(HIGH_BEASTS)];
  // what scripts found in the SRD text for these Beasts (the plan's check): attacks with a rider, Beasts with Pack Tactics
  assert.equal(all.flatMap((b) => b.attacks).filter((a) => a.riders?.length).length, RIDER_ATTACKS);
  assert.equal(all.filter((b) => b.traits?.includes("Pack Tactics")).length, PACK_TACTICS);
});
const RIDER_ATTACKS = 30, PACK_TACTICS = 9; // set from the check script's count

test("a Druid in Wolf form: its Bite knocks a Medium or smaller creature Prone, not a Large one; the form has Pack Tactics until it ends", async () => {
  const s = beast([], { wild: { level: 4, left: 2 } });
  set(s, "goblin", { ac: 1 }); set(s, "orc", { ac: 1 });
  const p = play(mine(s), seeded(3));
  ok(await p.call("wild_shape", { who: "Tomas", beast: "Wolf" }));
  assert.ok(c(p.m.scene, "pc").traits?.includes("Pack Tactics"));
  const hit = ok(await p.call("attack", bite("Goblin", { ally: true })));
  assert.match(String(hit.text), /Pack Tactics: Advantage/);
  if (hit.hit) { assert.ok(has(p.m.scene, "goblin", "Prone")); assert.match(String(hit.text), /Goblin is Prone/); }
  const q = play(mine(s), seeded(4));
  ok(await q.call("wild_shape", { who: "Tomas", beast: "Wolf" }));
  ok(await q.call("end", { who: "Tomas", what: "Wild Shape" }));
  assert.ok(!c(q.m.scene, "pc").traits?.includes("Pack Tactics"));
});

test("a rider's size limit, and a condition the target is immune to or already has", async () => {
  const p = play(mine(beast([sure("Bite", [{ conditions: ["Prone"], size: "Medium" }])])), seeded(3));
  ok(await p.call("attack", bite("Orc")));
  assert.ok(!has(p.m.scene, "orc", "Prone"));
  assert.match(String(ok(await p.call("attack", bite("Goblin"))).text), /Goblin is Prone/);
  assert.match(String(ok(await p.call("attack", bite("Goblin"))).text), /already Prone/);
});

test("a rider with a save first: only a failure takes it, and it lasts as the stat block says", async () => {
  const claw = [sure("Bite", [{ conditions: ["Paralyzed"], save: { ability: "con", dc: 12 }, until: "targetEnd" }])];
  const fail = play(mine(set(beast(claw), "goblin", { saves: { con: -30 } })), seeded(3));
  assert.match(String(ok(await fail.call("attack", bite("Goblin"))).text), /CON save .* vs DC 12.*fail.*Goblin is Paralyzed until the end of its next turn/);
  assert.deepEqual(fail.m.scene.lasting?.[0], { name: "Tomas's Bite", by: "goblin", on: "goblin", conditions: ["Paralyzed"], left: 0, endOf: true });
  const pass = play(mine(set(beast(claw), "goblin", { saves: { con: 30 } })), seeded(3));
  ok(await pass.call("attack", bite("Goblin")));
  assert.ok(!has(pass.m.scene, "goblin", "Paralyzed"));
});

test("a grapple rider: Grappled and Restrained with the stat block's escape DC, held by the attacker", async () => {
  const p = play(mine(beast([sure("Bite", [{ conditions: ["Grappled", "Restrained"], size: "Medium", escape: 12 }])])), seeded(3));
  assert.match(String(ok(await p.call("attack", bite("Goblin"))).text), /Goblin is Grappled and Restrained \(escape DC 12\)/);
  assert.deepEqual(p.m.scene.lasting?.[0], { name: "Tomas's Bite", by: "pc", on: "goblin", conditions: ["Grappled", "Restrained"], escape: 12 });
});

test("a charge: its extra damage and Prone only with charged: true; other dice on a charge or against a Bloodied target", async () => {
  const gore = [sure("Bite", [{ conditions: ["Prone"], size: "Medium", charge: 20, damage: [{ dice: "1d6", type: "piercing" }] }])];
  const p = play(mine(beast(gore)), seeded(3));
  assert.doesNotMatch(String(ok(await p.call("attack", bite("Goblin"))).text), /Prone/);
  const out = ok(await p.call("attack", bite("Goblin", { charged: true })));
  assert.match(String(out.text), /charge.*1d6 = .* piercing.*Goblin is Prone/);
  const ram = play(mine(beast([sure("Bite", [{ charge: 20, dice: "1d4" }], { damage: [{ dice: "1", type: "bludgeoning" }] })])), seeded(3));
  assert.match(String(ok(await ram.call("attack", bite("Goblin", { charged: true }))).text), /1d4 = /);
  assert.doesNotMatch(String(ok(await ram.call("attack", bite("Goblin"))).text), /1d4 = /);
  const beak = play(mine(set(beast([sure("Bite", [{ bloodied: true, dice: "1d8+2" }], { damage: [{ dice: "1d4+2", type: "piercing" }] })]), "goblin", { hp: 100 })), seeded(3));
  assert.match(String(ok(await beak.call("attack", bite("Goblin"))).text), /1d8\+2 = /); // 100 of 200 HP: Bloodied
  assert.match(String(ok(await beak.call("attack", bite("Orc"))).text), /1d4\+2 = /);
});

test("Bloodied Fury (the trait): Advantage on attack rolls while at half its HP or fewer", async () => {
  const s = beast([sure("Bite", [])], { traits: ["Bloodied Fury"], hp: 15 });
  assert.match(String(ok(await play(mine(s), seeded(3)).call("attack", bite("Orc"))).text), /Bloodied Fury: Advantage/);
  assert.doesNotMatch(String(ok(await play(mine(set(s, "pc", { hp: 30 })), seeded(3)).call("attack", bite("Orc"))).text), /Bloodied Fury/);
});

test("a held hit's rider lands with it", async () => {
  const p = play(mine(beast([sure("Bite", [{ conditions: ["Prone"], size: "Medium" }])])), seeded(3));
  ok(await p.call("attack", bite("Goblin", { hold: true })));
  assert.ok(!has(p.m.scene, "goblin", "Prone"));
  assert.match(String(ok(await p.call("react", { reaction: "none" })).text), /Goblin is Prone/);
});

test("a spell's form takes the Beast's traits and riders too (Polymorph into a Wolf)", async () => {
  const p = play(mine(set(fight(), "goblin", { cr: 1 })), seeded(3));
  ok(await p.call("effect", { caster: "Tomas", name: "Polymorph", targets: ["Goblin"], form: "Wolf" }));
  assert.deepEqual(c(p.m.scene, "goblin").traits, ["Pack Tactics"]);
  assert.deepEqual(c(p.m.scene, "goblin").attacks?.[0]?.riders, [{ conditions: ["Prone"], size: "Medium" }]);
});

// Hunter Shark: "Bite. Melee Attack Roll: +6 (with Advantage if the target doesn't have all its Hit Points)"
test("a shark's Bite has Advantage against a target that doesn't have all its Hit Points, from the table", async () => {
  assert.equal(HIGH_BEASTS["Hunter Shark"]!.attacks[0]!.advHurt, true);
  const s = () => beast([sure("Bite", [], { advHurt: true })]);
  assert.match(String(ok(await play(mine(set(s(), "orc", { hp: 100 })), seeded(3)).call("attack", bite("Orc"))).text), /Bite: Advantage \(Orc doesn't have all its Hit Points\)/);
  assert.doesNotMatch(String(ok(await play(mine(s()), seeded(3)).call("attack", bite("Orc"))).text), /Advantage/);
});
