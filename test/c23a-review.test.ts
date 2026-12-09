// C23a review: what a later call of a running spell may do, Ready with the new rows, concentration ended by a spell that holds no one, the
// bead that outlives its concentration. Through dndTools with the input schema parsed. Rules paraphrased from the System Reference Document
// 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
import { test } from "node:test";
import assert from "node:assert/strict";
import { seeded } from "../src/dice.ts";
import { c, fight, mine, play, set } from "./features-helpers.ts";

const ok = (out: Record<string, unknown>) => { assert.equal(out.error, undefined, String(out.error)); return String(out.text); };
const no = (out: Record<string, unknown>, re: RegExp) => assert.match(String(out.error), re);
const SLOTS = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((level) => ({ level, left: 2, max: 2 }));
const caster = (spellDc = 30) => set(fight(), "pc", { slots: structuredClone(SLOTS), spellDc, spellMod: 4 });
const P = (spellDc = 30) => play(mine(caster(spellDc)), seeded(3));
const left = (p: ReturnType<typeof play>, level: number) => c(p.m.scene, "pc").slots!.find((x) => x.level === level)!.left;
const round = async (p: ReturnType<typeof play>) => { ok(await p.call("turn", { actor: "Orc" })); ok(await p.call("turn", { actor: "Tomas" })); };

test("a spell whose one target saved is over: Phantasmal Killer and Phantasmal Force leave no concentration", async () => {
  for (const source of ["Phantasmal Killer", "Phantasmal Force"]) {
    const p = P(1);
    assert.match(ok(await p.call("save", { source, by: "Tomas", targets: ["Orc"] })), /holds no one/);
    assert.equal(c(p.m.scene, "pc").concentrating, undefined, source);
    assert.equal(c(p.m.scene, "pc").concentratingAt, undefined, source);
  }
});

test("Ready knows the new rows: Spike Growth and Heat Metal spend their slot, a Bonus Action or 1-minute spell is refused, a released guardian stands", async () => {
  const p = P();
  ok(await p.call("act", { who: "Tomas", action: "ready", spell: "Spike Growth" }));
  assert.equal(left(p, 2), 1);
  ok(await p.call("turn", { actor: "Orc" }));
  assert.match(ok(await p.call("damage", { source: "Spike Growth", by: "Tomas", targets: ["Orc"] })), /released/);
  assert.deepEqual([left(p, 2), c(p.m.scene, "pc").reacted, c(p.m.scene, "pc").concentrating], [1, true, "Spike Growth"]);
  const h = P();
  ok(await h.call("act", { who: "Tomas", action: "ready", spell: "Heat Metal" }));
  assert.equal(left(h, 2), 1);
  const e = P();
  no(await e.call("act", { who: "Tomas", action: "ready", spell: "Ensnaring Strike" }), /Bonus Action/);
  no(await e.call("act", { who: "Tomas", action: "ready", spell: "Divine Word" }), /Bonus Action/);
  no(await e.call("act", { who: "Tomas", action: "ready", spell: "Foresight" }), /1 minute/);
  no(await e.call("act", { who: "Tomas", action: "ready", spell: "Heroes' Feast" }), /10 minutes/);
  const g = P();
  ok(await g.call("act", { who: "Tomas", action: "ready", spell: "Guardian of Faith" }));
  ok(await g.call("turn", { actor: "Orc" }));
  assert.match(ok(await g.call("save", { source: "Guardian of Faith", by: "Tomas", targets: ["Orc"] })), /can deal 40 more damage/);
  assert.deepEqual([left(g, 4), g.m.scene.lasting!.find((l) => l.name === "Guardian of Faith" && l.area)?.budget], [1, 40]);
});

test("Heat Metal's damage again is a Bonus Action on its caster's later turns, not the turn it is cast", async () => {
  const p = P();
  ok(await p.call("damage", { source: "Heat Metal", by: "Tomas", targets: ["Orc"] }));
  no(await p.call("damage", { source: "Heat Metal", by: "Tomas", targets: ["Orc"] }), /later turns/);
  await round(p);
  ok(await p.call("damage", { source: "Heat Metal", by: "Tomas", targets: ["Orc"] }));
  no(await p.call("damage", { source: "Heat Metal", by: "Tomas", targets: ["Orc"] }), /Bonus Action/);
});

test("Magic Weapon's bonus is on weapon attacks, not spell attacks", async () => {
  const p = P();
  ok(await p.call("effect", { caster: "Tomas", name: "Magic Weapon", targets: ["Tomas"], level: 6, weapon: "Greatsword" })); // (C28) the weapon touched
  assert.doesNotMatch(ok(await p.call("attack", { attacker: "Tomas", target: "Orc", attack: "Fire Bolt" })), /Magic Weapon/);
  await round(p);
  assert.match(ok(await p.call("attack", { attacker: "Tomas", target: "Orc", attack: "Greatsword" })), /Magic Weapon \+3/);
});

test("Delayed Blast Fireball: when its concentration ends the bead is still there to explode, at no second slot", async () => {
  const p = P();
  ok(await p.call("act", { who: "Tomas", action: "Magic", spell: "Delayed Blast Fireball" }));
  await round(p);
  assert.match(ok(await p.call("end", { who: "Tomas" })), /bead explodes/);
  assert.match(ok(await p.call("save", { source: "Delayed Blast Fireball", by: "Tomas", targets: ["Orc"] })), /13d6/);
  assert.deepEqual([left(p, 7), p.m.scene.lasting?.some((l) => l.name === "Delayed Blast Fireball") ?? false], [1, false]);
});

test("the result says each row's own repeat save: on damage (Dominate), at the start of its turns (Conjure Elemental), CON (indigo)", async () => {
  const d = ok(await P().call("save", { source: "Dominate Person", by: "Tomas", targets: ["Orc"] }));
  assert.match(d, /a WIS save whenever it takes damage ends it/);
  assert.doesNotMatch(d, /end of each of its turns ends it/);
  assert.match(ok(await P().call("save", { source: "Conjure Elemental", by: "Tomas", targets: ["Orc"] })), /a DEX save at the start of each of its turns ends it/);
  const i = ok(await P().call("save", { source: "Prismatic Spray", by: "Tomas", targets: ["Orc"], choice: "indigo" }));
  assert.match(i, /a CON save at the end of each of its turns/);
  assert.doesNotMatch(i, /a DEX save at the end/);
});

test("Foresight and Heroes' Feast take longer than an action: the result says so, and no Magic action is taken", async () => {
  const p = P();
  assert.match(ok(await p.call("effect", { caster: "Tomas", name: "Foresight", targets: ["Tomas"] })), /takes 1 minute to cast/);
  assert.equal(p.m.scene.turn!.magic, undefined);
  assert.match(ok(await P().call("effect", { caster: "Tomas", name: "Heroes' Feast", targets: ["Tomas"] })), /takes 10 minutes to cast/);
});

test("a later call of a running spell does only what the spell gives later, or is refused", async () => {
  for (const [source, more] of [["Weird", {}], ["Banishment", {}], ["Dominate Monster", {}], ["Fear", {}], ["Confusion", {}], ["Wall of Fire", {}]] as const) {
    const p = P();
    ok(await p.call("save", { source, by: "Tomas", targets: ["Orc"], ...more }));
    await round(p);
    const was = c(p.m.scene, "goblin").hp;
    no(await p.call("save", { source, by: "Tomas", targets: ["Goblin"] }), /already running/);
    assert.deepEqual([c(p.m.scene, "goblin").hp, c(p.m.scene, "goblin").conditions ?? []], [was, []], source);
  }
  // a new casting pays
  const n = P();
  ok(await n.call("save", { source: "Banishment", by: "Tomas", targets: ["Orc"] }));
  await round(n);
  ok(await n.call("save", { source: "Banishment", by: "Tomas", targets: ["Goblin"], cast: true }));
  assert.equal(left(n, 4), 0);
  // the ones the SRD gives later saves still run free
  const k = P();
  ok(await k.call("save", { source: "Cloudkill", by: "Tomas", targets: ["Orc"] }));
  await round(k);
  ok(await k.call("save", { source: "Cloudkill", by: "Tomas", targets: ["Goblin"] }));
  assert.equal(left(k, 5), 1);
});

test("Storm of Vengeance: the bolts aren't a casting, and come once; Wall of Ice's air needs the wall", async () => {
  const p = P();
  no(await p.call("save", { source: "Storm of Vengeance", by: "Tomas", targets: ["Orc"], choice: "bolts" }), /appears|running|concentrating/);
  assert.equal(left(p, 9), 2);
  ok(await p.call("save", { source: "Storm of Vengeance", by: "Tomas", targets: ["Orc"], choice: "appears" }));
  await round(p);
  no(await p.call("save", { source: "Storm of Vengeance", by: "Tomas", targets: ["Orc"], choice: "appears" }), /already running/);
  ok(await p.call("save", { source: "Storm of Vengeance", by: "Tomas", targets: ["Orc"], choice: "bolts" }));
  await round(p);
  no(await p.call("save", { source: "Storm of Vengeance", by: "Tomas", targets: ["Orc"], choice: "bolts" }), /once/);
  assert.equal(left(p, 9), 1);
  no(await P().call("save", { source: "Wall of Ice", by: "Tomas", targets: ["Orc"], choice: "air" }), /appears|running|concentrating/);
});

test("Conjure Elemental holds one creature at a time", async () => {
  const p = P();
  ok(await p.call("save", { source: "Conjure Elemental", by: "Tomas", targets: ["Orc"], damageType: "fire" }));
  await round(p);
  no(await p.call("save", { source: "Conjure Elemental", by: "Tomas", targets: ["Goblin"] }), /one creature at a time|holds Orc/);
});

test("the other new effects by name: Aura of Life, Calm Emotions, Maze, Dispel Evil and Good, Mind Blank", async () => {
  const p = play(mine(set(set(caster(), "orc", { hp: 0, conditions: ["Unconscious"], deathSaves: { success: 0, fail: 0 } }), "goblin", { type: "humanoid", conditions: ["Frightened"] })), seeded(3));
  ok(await p.call("effect", { caster: "Tomas", name: "Aura of Life", targets: ["Tomas", "Orc"] }));
  assert.match(ok(await p.call("turn", { actor: "Orc" })), /Aura of Life/);
  assert.equal(c(p.m.scene, "orc").hp, 1);
  ok(await p.call("turn", { actor: "Tomas" }));
  ok(await p.call("effect", { caster: "Tomas", name: "Calm Emotions", targets: ["Goblin"] }));
  assert.ok(!c(p.m.scene, "goblin").conditions?.includes("Frightened"));
  const q = P();
  assert.match(ok(await q.call("effect", { caster: "Tomas", name: "Maze", targets: ["Orc"] })), /DC 20 Intelligence \(Investigation\)/);
  assert.deepEqual([left(q, 8), c(q.m.scene, "pc").concentrating], [1, "Maze"]);
  const d = play(mine(set(caster(), "orc", { type: "fiend" })), seeded(3));
  ok(await d.call("effect", { caster: "Tomas", name: "Dispel Evil and Good" }));
  ok(await d.call("turn", { actor: "Orc" }));
  assert.match(ok(await d.call("attack", { attacker: "Orc", target: "Tomas", attack: "Greataxe" })), /Dispel Evil and Good.*Disadvantage/);
  const m = P();
  ok(await m.call("effect", { caster: "Tomas", name: "Mind Blank", targets: ["Tomas"] }));
  ok(await m.call("damage", { targets: ["Tomas"], damage: [{ dice: "9", type: "psychic" }] }));
  assert.equal(c(m.m.scene, "pc").hp, c(m.m.scene, "pc").maxHp);
});

test("re-check: Heat Metal cast with act still deals its casting damage that turn, once", async () => {
  const p = P();
  ok(await p.call("act", { who: "Tomas", action: "Magic", spell: "Heat Metal" }));
  assert.match(ok(await p.call("damage", { source: "Heat Metal", by: "Tomas", targets: ["Orc"] })), /2d8/);
  assert.deepEqual([left(p, 2), p.m.scene.turn!.bonus], [1, undefined]);
  no(await p.call("damage", { source: "Heat Metal", by: "Tomas", targets: ["Orc"] }), /later turns/);
});

test("re-check: a bead that lost its concentration explodes without taking the caster's current concentration", async () => {
  const p = P();
  ok(await p.call("act", { who: "Tomas", action: "Magic", spell: "Delayed Blast Fireball" }));
  await round(p);
  assert.match(ok(await p.call("save", { source: "Cloudkill", by: "Tomas", targets: ["Orc"] })), /bead explodes/);
  ok(await p.call("turn", { actor: "Orc" }));
  assert.doesNotMatch(ok(await p.call("save", { source: "Delayed Blast Fireball", by: "Tomas", targets: ["Goblin"] })), /Cloudkill ends/);
  assert.deepEqual([c(p.m.scene, "pc").concentrating, left(p, 7), p.m.scene.lasting?.some((l) => l.name === "Delayed Blast Fireball") ?? false], ["Cloudkill", 1, false]);
});

test("re-check: a later-only choice with no spell running says how the spell is cast; a readied Spike Growth released on its own turn keeps its concentration quietly", async () => {
  for (const [source, choice] of [["Storm of Vengeance", "bolts"], ["Wall of Ice", "air"], ["Wall of Thorns", "enters"]]) {
    const out = await P().call("save", { source, by: "Tomas", targets: ["Orc"], choice });
    no(out, /choice: "appears"/);
    assert.doesNotMatch(String(out.error), /effect tool/);
  }
  const p = P();
  ok(await p.call("act", { who: "Tomas", action: "ready", spell: "Spike Growth" }));
  const text = ok(await p.call("damage", { source: "Spike Growth", by: "Tomas", targets: ["Orc"] }));
  assert.doesNotMatch(text, /concentration on Spike Growth ends/);
  assert.equal(c(p.m.scene, "pc").concentrating, "Spike Growth");
});
