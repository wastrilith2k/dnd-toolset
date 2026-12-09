// Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0
// (https://creativecommons.org/licenses/by/4.0/legalcode).
import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveAttack } from "../src/attack.ts";
import { BEASTS } from "../src/beasts.ts";
import { resolveDamage } from "../src/direct.ts";
import { resolveHeal } from "../src/heal.ts";
import { resolveEffect, resolveEnd } from "../src/lasting.ts";
import { resolveRest } from "../src/rest.ts";
import { dndTools } from "../src/tools.ts";
import type { Outcome, Scene } from "../src/types.ts";
import { resolveWildShape } from "../src/wildshape.ts";
import { faces, memory, scene } from "./helpers.ts";

const ok = <R>(o: Outcome<R>) => { if ("error" in o) throw new Error(o.error); return o; };
const err = <R>(o: Outcome<R>) => { if (!("error" in o)) throw new Error("expected an error"); return o.error; };
const c = (s: Scene, id: string) => s.combatants.find((x) => x.id === id)!;
/** Tomas a level-8 Druid: AC 15, a Quarterstaff, own saves and checks, 3 uses, death saves */
const druid = (level = 8): Scene => {
  const s = scene(), pc = c(s, "pc");
  Object.assign(pc, { level, ac: 15, attacks: [{ name: "Quarterstaff", toHit: 4, damage: [{ dice: "1d6+1", type: "bludgeoning" }] }], size: "Medium",
    saves: { str: 0, dex: 1, con: 2, int: 0, wis: 5, cha: 0 }, checks: { str: 0, dex: 1, con: 2 }, wild: { level, left: 3 }, deathSaves: { success: 0, fail: 0 }, hp: 40, maxHp: 40 });
  return s;
};

test("the Beasts table: Wolf, Brown Bear and Blood Hawk are there, with the library's attacks", () => {
  assert.equal(BEASTS["Wolf"]!.cr, 0.25);
  assert.equal(BEASTS["Brown Bear"]!.cr, 1);
  assert.ok(BEASTS["Blood Hawk"]!.speed.fly);
  assert.ok(Object.values(BEASTS).every((b) => b.cr <= 1));
  assert.deepEqual(Object.entries(BEASTS).filter(([, b]) => !b.attacks.length).map(([k]) => k), ["Seahorse"]);
});

test("Wild Shape: the Beast's AC, attacks and mods replace the Druid's; temp HP equal its level; a use spent; a form lasting effect", () => {
  const o = ok(resolveWildShape(druid(), { who: "Tomas", beast: "wolf" })), pc = c(o.scene, "pc"), w = BEASTS["Wolf"]!;
  assert.equal(pc.ac, w.ac);
  assert.deepEqual(pc.attacks, w.attacks);
  assert.equal(pc.tempHp, 8);
  assert.equal(pc.wild!.left, 2);
  assert.equal(pc.hp, 40);
  assert.equal(pc.checks!.dex, w.dex);
  assert.equal(pc.saves!.wis, 5, "its own WIS save stays");
  assert.equal(o.scene.lasting![0]!.name, "Wild Shape");
  assert.equal(o.result.hours, 4);
});

test("attack uses the Beast's attacks while shaped", () => {
  const o = ok(resolveWildShape(druid(), { who: "Tomas", beast: "Wolf" }));
  assert.match(err(resolveAttack(o.scene, { attacker: "pc", attack: "Quarterstaff", target: "Orc" }, faces())), /no attack "Quarterstaff"/);
  const hit = ok(resolveAttack(o.scene, { attacker: "pc", attack: "Bite", target: "Orc" }, faces([15, 20], [3, 4], [1, 4])));
  assert.match(hit.result.text, /Hit/);
});

test("the level's CR and Fly Speed, the uses, and a missing wild are refused; nothing changes", () => {
  const s = druid(2), before = structuredClone(s);
  assert.match(err(resolveWildShape(s, { who: "Tomas", beast: "Brown Bear" })), /CR 1, above CR 1\/4/);
  assert.match(err(resolveWildShape(s, { who: "Tomas", beast: "Dragon" })), /isn't an SRD Beast/);
  const four = druid(4);
  assert.match(err(resolveWildShape(four, { who: "Tomas", beast: "Blood Hawk" })), /Fly Speed/);
  ok(resolveWildShape(druid(8), { who: "Tomas", beast: "Blood Hawk" }));
  const spent = druid();
  c(spent, "pc").wild!.left = 0;
  assert.match(err(resolveWildShape(spent, { who: "Tomas", beast: "Wolf" })), /no Wild Shape uses left/);
  assert.match(err(resolveWildShape(scene(), { who: "Tomas", beast: "Wolf" })), /no Wild Shape in the scene/);
  assert.match(err(resolveWildShape(druid(1), { who: "Tomas", beast: "Wolf" })), /level 2/);
  assert.deepEqual(s, before);
});

test("a second form replaces the first and restores the Druid's own statistics at the end", () => {
  const a = ok(resolveWildShape(druid(), { who: "Tomas", beast: "Wolf" }));
  const b = ok(resolveWildShape(a.scene, { who: "Tomas", beast: "Brown Bear" }));
  assert.equal(c(b.scene, "pc").wild!.left, 1);
  assert.equal(b.scene.lasting!.length, 1);
  const end = ok(resolveEnd(b.scene, { who: "Tomas", what: "Wild Shape" }));
  const pc = c(end.scene, "pc");
  assert.equal(pc.ac, 15);
  assert.equal(pc.attacks![0]!.name, "Quarterstaff");
  assert.equal(pc.checks!.dex, 1);
  assert.equal(pc.size, "Medium");
  assert.equal(end.scene.lasting, undefined);
});

test("no spells in the form; the Druid's concentration isn't broken", () => {
  const s = druid();
  c(s, "pc").concentrating = "Bless";
  const o = ok(resolveWildShape(s, { who: "Tomas", beast: "Wolf" }));
  assert.equal(c(o.scene, "pc").concentrating, "Bless");
  assert.match(err(resolveEffect(o.scene, { caster: "pc", name: "Bless" })), /can't cast spells/);
});

test("the form ends at 0 HP (the Druid falls Unconscious), with the temp HP taken first", () => {
  const o = ok(resolveWildShape(druid(), { who: "Tomas", beast: "Wolf" }));
  const soak = ok(resolveDamage(o.scene, { targets: ["Tomas"], damage: [{ dice: "5", type: "slashing" }] }, faces()));
  assert.equal(c(soak.scene, "pc").hp, 40, "8 temp HP soak 5");
  assert.equal(c(soak.scene, "pc").ac, BEASTS["Wolf"]!.ac, "still in the form");
  const down = ok(resolveDamage(soak.scene, { targets: ["Tomas"], damage: [{ dice: "45", type: "slashing" }] }, faces()));
  const pc = c(down.scene, "pc");
  assert.equal(pc.hp, 0);
  assert.equal(pc.ac, 15);
  assert.equal(pc.attacks![0]!.name, "Quarterstaff");
  assert.equal(down.scene.lasting, undefined);
});

test("the form ends when its Druid can't act (a condition)", () => {
  const o = ok(resolveWildShape(druid(), { who: "Tomas", beast: "Wolf" }));
  const stunned = ok(resolveEffect(
    { ...o.scene, combatants: [...o.scene.combatants] }, { caster: "orc", name: "Hold Person", targets: ["Tomas"], dc: 99 }, faces([1, 20])));
  assert.equal(c(stunned.scene, "pc").ac, 15);
});

test("rests: a Short Rest gives one use back (C28: the 4-hour form stays), a Long Rest all", () => {
  const o = ok(resolveWildShape(druid(), { who: "Tomas", beast: "Wolf" }));
  const short = ok(resolveRest(o.scene, { kind: "short", who: ["Tomas"] }));
  assert.equal(c(short.scene, "pc").wild!.left, 3);
  assert.equal(c(short.scene, "pc").ac, BEASTS["Wolf"]!.ac);
  const two = ok(resolveWildShape(short.scene, { who: "Tomas", beast: "Wolf" }));
  const three = ok(resolveWildShape(two.scene, { who: "Tomas", beast: "Wolf" }));
  assert.equal(c(three.scene, "pc").wild!.left, 1);
  const long = ok(resolveRest(three.scene, { kind: "long", who: ["Tomas"] }));
  assert.equal(c(long.scene, "pc").wild!.left, 3);
});

test("the wild_shape tool", async () => {
  const m = memory(druid());
  const r = await dndTools(() => m.session).wild_shape.execute({ who: "Tomas", beast: "Wolf" }, undefined) as { text: string };
  assert.match(r.text, /takes the form of a Wolf/);
  assert.equal(c(m.scene, "pc").ac, BEASTS["Wolf"]!.ac);
});

test("a Short Rest while shaped spends Hit Point Dice on the Beast's CON (C28: its statistics are the Beast's); a missing CON is an error", () => {
  const s = druid();
  Object.assign(c(s, "pc"), { hp: 10, hitDice: [{ die: 8, left: 2, max: 8 }], checks: { str: 0, dex: 1, con: 2 } });
  const o = ok(resolveWildShape(s, { who: "Tomas", beast: "Wolf" }));
  const rest = ok(resolveRest(o.scene, { kind: "short", who: ["Tomas"], spend: [{ who: "Tomas", count: 1 }] }, faces([4, 8])));
  assert.equal(c(rest.scene, "pc").hp, 15, "d8 4 + the Wolf's CON 1");
  const bare = druid(2); // a 1-hour form: over by the rest's end, so the Druid's own (missing) CON pays
  c(bare, "pc").hitDice = [{ die: 8, left: 2, max: 8 }];
  delete c(bare, "pc").checks;
  const shaped = ok(resolveWildShape(bare, { who: "Tomas", beast: "Wolf" }));
  assert.match(err(resolveRest(shaped.scene, { kind: "short", who: ["Tomas"], spend: [{ who: "Tomas", count: 1 }] }, faces([4, 8]))), /no CON modifier/);
});

test("a healing spell is refused while shaped (heal with by); a potion isn't", () => {
  const o = ok(resolveWildShape(druid(), { who: "Tomas", beast: "Wolf" }));
  c(o.scene, "goblin").hp = 3;
  assert.match(err(resolveHeal(o.scene, { targets: ["Goblin"], spell: "Cure Wounds", by: "Tomas", mod: 3 }, faces())), /can't cast spells/);
  ok(resolveHeal(o.scene, { targets: ["Goblin"], spell: "Potion of Healing", by: "Tomas" }, faces([1, 4], [1, 4])));
});
