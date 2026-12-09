// C28 (docs/plans/2026-12-09-c28-srd-wrong.md), step 1: a rest ends a form only when its own time runs out. SRD 5.2.1: Animal Shapes
// "Duration: 24 hours"; Polymorph "Concentration, up to 1 hour"; Wild Shape "for a number of hours equal to half your Druid level or until you
// ... have the Incapacitated condition"; a Long Rest: "During sleep, you have the Unconscious condition". Rules paraphrased from the System
// Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0
// (https://creativecommons.org/licenses/by/4.0/legalcode).
import { test } from "node:test";
import assert from "node:assert/strict";
import { BEASTS } from "../src/beasts.ts";
import { endLasting, resolveEffect } from "../src/lasting.ts";
import { resolveRest } from "../src/rest.ts";
import { resolveWildShape } from "../src/wildshape.ts";
import type { Scene } from "../src/types.ts";
import { c, set } from "./features-helpers.ts";
import { faces, scene } from "./helpers.ts";

const ok = <T>(o: { scene: Scene; result: T } | { error: string }) => { if ("error" in o) assert.fail(o.error); return o; };
const WOLF = BEASTS["Wolf"]!;

/** Tomas (level 17, a level 8 slot) casts Animal Shapes on the Goblin, who has a spent use and a spent slot of its own */
const shaped = () => {
  const s = scene();
  set(s, "pc", { level: 17, slots: [{ level: 8, left: 1, max: 1 }] });
  set(s, "goblin", { level: 5, ac: 15, uses: [{ name: "Fury", left: 0, max: 2 }], slots: [{ level: 1, left: 0, max: 2 }], hitDice: [{ die: 8, left: 2, max: 5 }], checks: { con: 3 } });
  return ok(resolveEffect(s, { caster: "Tomas", name: "Animal Shapes", targets: ["Goblin"], form: "Wolf" })).scene;
};
const form = (s: Scene) => s.lasting?.find((l) => l.on === "goblin" && l.name === "Animal Shapes");

test("Animal Shapes outlasts a Short Rest and two Long Rests (24 hours), the rests off its clock, and ends at the third", () => {
  const short = ok(resolveRest(shaped(), { kind: "short", who: ["Goblin"] }));
  assert.equal(c(short.scene, "goblin").ac, WOLF.ac);
  assert.equal(form(short.scene)?.left, 14399 - 600);
  const long = ok(resolveRest(short.scene, { kind: "long", who: ["Goblin", "Tomas"] }));
  assert.equal(c(long.scene, "goblin").ac, WOLF.ac);
  assert.equal(form(long.scene)?.left, 14399 - 600 - 4800);
  const two = ok(resolveRest(long.scene, { kind: "long", who: ["Goblin"] }));
  assert.equal(form(two.scene)?.left, 14399 - 600 - 9600);
  const three = ok(resolveRest(two.scene, { kind: "long", who: ["Goblin"] }));
  assert.equal(form(three.scene), undefined);
  assert.equal(c(three.scene, "goblin").ac, 15);
});

test("a rest under a form refills the creature's own pools: back when the form ends", () => {
  const s = ok(resolveRest(shaped(), { kind: "long", who: ["Goblin"] })).scene;
  assert.equal(c(s, "goblin").ac, WOLF.ac);
  endLasting(s, (l) => l.name === "Animal Shapes");
  const g = c(s, "goblin");
  assert.deepEqual([g.ac, g.uses, g.slots], [15, [{ name: "Fury", left: 2, max: 2 }], [{ level: 1, left: 2, max: 2 }]]);
});

test("a Short Rest under a form spends Hit Point Dice with the form's CON (its statistics are the form's; its Hit Point Dice its own)", () => {
  const s = shaped();
  c(s, "goblin").hp = 1;
  const r = ok(resolveRest(s, { kind: "short", who: ["Goblin"], spend: [{ who: "Goblin", count: 1 }] }, faces([4, 8])));
  assert.equal(c(r.scene, "goblin").hp, 1 + 4 + WOLF.con);
});

/** a Druid of this level in Wild Shape as a Wolf */
const wild = (level: number) => {
  const s = scene();
  set(s, "pc", { level, ac: 15, checks: { str: 0, dex: 1, con: 2 }, wild: { level, left: 2 }, hp: 40, maxHp: 40 });
  return ok(resolveWildShape(s, { who: "Tomas", beast: "Wolf" })).scene;
};

test("Wild Shape: a 4-hour form outlasts a Short Rest (a use back all the same); a 1-hour form ends at it", () => {
  const four = ok(resolveRest(wild(8), { kind: "short", who: ["Tomas"] }));
  assert.equal(c(four.scene, "pc").ac, WOLF.ac);
  assert.equal(four.scene.lasting?.find((l) => l.name === "Wild Shape")?.left, 4 * 600 - 1 - 600);
  assert.equal(c(four.scene, "pc").wild!.left, 2);
  const one = ok(resolveRest(wild(2), { kind: "short", who: ["Tomas"] }));
  assert.equal(c(one.scene, "pc").ac, 15);
});

test("Wild Shape ends at a Long Rest: the Druid sleeps (Unconscious, so Incapacitated)", () => {
  const long = ok(resolveRest(wild(18), { kind: "long", who: ["Tomas"] }));
  assert.equal(c(long.scene, "pc").ac, 15);
  assert.equal(long.scene.lasting, undefined);
});
