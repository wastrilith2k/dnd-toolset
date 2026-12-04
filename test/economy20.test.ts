// Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0
// (https://creativecommons.org/licenses/by/4.0/legalcode).
import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveAttack } from "../src/attack.ts";
import { resolveFocus } from "../src/focus.ts";
import { resolveHeal } from "../src/heal.ts";
import { resolveEffect } from "../src/lasting.ts";
import { placeMark } from "../src/marks.ts";
import { resolveRest } from "../src/rest.ts";
import { resolveSave } from "../src/saves.ts";
import { startTurn } from "../src/scene.ts";
import { resolveSmite } from "../src/smite.ts";
import { dndTools } from "../src/tools.ts";
import { resolveGrapple } from "../src/unarmed.ts";
import type { Outcome, Scene } from "../src/types.ts";
import { resolveWildShape } from "../src/wildshape.ts";
import { faces, memory, scene } from "./helpers.ts";

const ok = <R>(o: Outcome<R>) => { if ("error" in o) throw new Error(o.error); return o; };
const err = <R>(o: Outcome<R>) => { if (!("error" in o)) throw new Error("expected an error"); return o.error; };
const c = (s: Scene, id: string) => s.combatants.find((x) => x.id === id)!;
/** Tomas on his tracked turn with a Scimitar, a Nick Dagger, an Unarmed Strike, a Rapier, Spiritual Weapon; a Druid, Monk and Sorcerer's resources */
const hero = (): Scene => {
  const s = scene(), pc = c(s, "pc");
  Object.assign(pc, { level: 5, hp: 30, maxHp: 40, checks: { str: 1, dex: 3, cha: 3 }, prof: 3, wild: { level: 5, left: 2 }, focus: { left: 2, max: 5 },
    sorcery: { left: 5, max: 5 }, metamagic: ["Quickened"] });
  pc.attacks!.push(
    { name: "Scimitar", toHit: 5, damage: [{ dice: "1d6+3", type: "slashing" }], mod: 3 },
    { name: "Dagger", toHit: 5, damage: [{ dice: "1d4+3", type: "piercing" }], mod: 3, mastery: "Nick" },
    { name: "Unarmed Strike", toHit: 5, damage: [{ dice: "1d8+3", type: "bludgeoning" }], mod: 3 },
    { name: "Spiritual Weapon", toHit: 5, damage: [{ dice: "1d8+3", type: "force" }], spell: true },
  );
  c(s, "orc").hp = c(s, "orc").maxHp = 200;
  return startTurn(s, "pc");
};
/** an attack that misses (a natural 2): no damage dice */
const miss = (s: Scene, attack: string, o: object = {}) => resolveAttack(s, { attacker: "pc", attack, target: "orc", ...o }, faces([2, 20]));
const used = /has used its Bonus Action this turn/;

test("one Bonus Action a turn: Hex, then Wild Shape, a Healing Word, a Bonus Action effect and a Quickened spell are refused, changing nothing", () => {
  const s = ok(placeMark(hero(), { by: "pc", spell: "Hex", target: "orc" })).scene, before = structuredClone(s);
  assert.equal(s.turn!.bonus, "Hex");
  assert.match(err(resolveWildShape(s, { who: "pc", beast: "Wolf" })), used);
  assert.match(err(resolveHeal(s, { targets: ["Goblin"], spell: "Healing Word", by: "pc", mod: 3 }, faces())), used);
  assert.match(err(resolveHeal(s, { targets: ["Tomas"], spell: "Potion of Healing", by: "pc" }, faces())), used);
  assert.match(err(resolveEffect(s, { caster: "pc", name: "Shield of Faith" })), used);
  assert.match(err(resolveFocus(s, { who: "pc", use: "step_of_the_wind" })), used);
  assert.match(err(resolveEffect(s, { caster: "pc", name: "Bless", metamagic: ["quickened"] })), used);
  assert.deepEqual(s, before);
});

test("an action's spell and heal take no Bonus Action; Quickened Spell does", () => {
  const s = ok(resolveHeal(hero(), { targets: ["Tomas"], spell: "Cure Wounds", by: "pc", mod: 3 }, faces([1, 8], [1, 8]))).scene;
  assert.equal(s.turn!.bonus, undefined);
  assert.match(err(resolveEffect(s, { caster: "pc", name: "Bless", metamagic: ["quickened"] })), /level 1\+ spell/);
  const q = ok(resolveEffect(hero(), { caster: "pc", name: "Bless", metamagic: ["quickened"] })).scene;
  assert.equal(q.turn!.bonus, "Quickened Spell");
  assert.match(err(resolveEffect(hero(), { caster: "pc", name: "Shield of Faith", metamagic: ["quickened"] })), /already a Bonus Action/);
});

test("an untracked turn counts nothing", () => {
  const s = hero();
  delete s.turn;
  const a = ok(placeMark(s, { by: "pc", spell: "Hex", target: "orc" })).scene;
  ok(resolveEffect(a, { caster: "pc", name: "Shield of Faith" }));
});

test("the off-hand attack takes the Bonus Action, once a turn, even without attacksPerAction; a Nick weapon's doesn't", () => {
  const first = ok(miss(hero(), "Scimitar")).scene;
  const off = ok(miss(first, "Scimitar", { offhand: true })).scene;
  assert.equal(off.turn!.bonus, "the off-hand attack");
  assert.match(err(miss(off, "Scimitar", { offhand: true })), /has made its off-hand attack/);
  const nick = ok(miss(first, "Dagger", { offhand: true }));
  assert.equal(nick.scene.turn!.bonus, undefined);
  assert.match(nick.result.text, /Nick: part of the Attack action/);
  assert.match(err(miss(nick.scene, "Scimitar", { offhand: true })), /has made its off-hand attack/);
  ok(resolveEffect(nick.scene, { caster: "pc", name: "Shield of Faith" }));
});

test("Spiritual Weapon's attack and a smite each take the Bonus Action", () => {
  const w = ok(miss(hero(), "Spiritual Weapon", { level: 2 })).scene;
  assert.equal(w.turn!.bonus, "Spiritual Weapon");
  const hit = ok(resolveAttack(hero(), { attacker: "pc", attack: "Scimitar", target: "orc" }, faces([15, 20], [3, 6]))).scene;
  const marked = ok(placeMark(hit, { by: "pc", spell: "Hex", target: "orc" })).scene;
  assert.match(err(resolveSmite(marked, { caster: "pc", spell: "Divine Smite", level: 1 }, faces())), used);
  assert.equal(ok(resolveSmite(hit, { caster: "pc", spell: "Divine Smite", level: 1 }, faces([1, 8], [1, 8]))).scene.turn!.bonus, "Divine Smite");
});

test("Flurry of Blows: a point and the Bonus Action for two Unarmed Strikes, outside the Attack action's count", () => {
  const s = hero();
  c(s, "pc").attacksPerAction = 1;
  assert.match(err(miss(s, "Unarmed Strike", { flurry: true })), /no Flurry of Blows strike/);
  const f = ok(resolveFocus(s, { who: "pc", use: "flurry" })).scene;
  assert.equal(c(f, "pc").focus!.left, 1);
  assert.equal(f.turn!.flurry, 2);
  assert.match(err(miss(f, "Scimitar", { flurry: true })), /Unarmed Strike/);
  const one = ok(miss(f, "Unarmed Strike", { flurry: true })).scene, two = ok(miss(one, "Unarmed Strike", { flurry: true })).scene;
  assert.equal(two.turn!.attacks, undefined);
  assert.match(err(miss(two, "Unarmed Strike", { flurry: true })), /no Flurry of Blows strike/);
  ok(miss(two, "Unarmed Strike"));
  const high = hero();
  c(high, "pc").level = 10;
  assert.equal(ok(resolveFocus(high, { who: "pc", use: "flurry" })).scene.turn!.flurry, 3);
});

test("Martial Arts: an Unarmed Strike as the Bonus Action", () => {
  const s = hero();
  c(s, "pc").traits = ["Martial Arts"];
  const o = ok(miss(s, "Unarmed Strike", { martialArts: true })).scene;
  assert.equal(o.turn!.bonus, "Martial Arts");
  assert.match(err(miss(o, "Unarmed Strike", { martialArts: true })), used);
  assert.match(err(miss(s, "Scimitar", { martialArts: true })), /Unarmed Strike/);
  assert.match(err(miss(hero(), "Unarmed Strike", { martialArts: true })), /no Martial Arts/);
});

test("Patient Defense and Step of the Wind: free, or a point for more; no points, refused", () => {
  const free = ok(resolveFocus(hero(), { who: "pc", use: "patient_defense" }));
  assert.equal(c(free.scene, "pc").focus!.left, 2);
  assert.equal(free.scene.lasting, undefined);
  assert.match(free.result.text, /Disengage/);
  const paid = ok(resolveFocus(hero(), { who: "pc", use: "patient_defense", spend: true }));
  assert.equal(c(paid.scene, "pc").focus!.left, 1);
  assert.equal(paid.scene.lasting![0]!.name, "Dodge");
  assert.match(ok(resolveFocus(hero(), { who: "pc", use: "step_of_the_wind", spend: true })).result.text, /Disengage and Dash/);
  const dry = hero();
  c(dry, "pc").focus!.left = 0;
  assert.match(err(resolveFocus(dry, { who: "pc", use: "flurry" })), /no Focus Points left/);
  assert.match(err(resolveFocus(scene(), { who: "pc", use: "flurry" })), /no Focus Points in the scene/);
});

test("Stunning Strike spends a Focus Point, once a turn", () => {
  const s = hero();
  c(s, "orc").saves = { con: 0 };
  s.turn!.hitters = ["pc:orc"]; // (C25) Stunning Strike follows a hit
  const o = ok(resolveSave(s, { targets: ["Orc"], dc: 14, source: "Stunning Strike", by: "pc" }, faces([2, 20])));
  assert.equal(c(o.scene, "pc").focus!.left, 1);
  assert.match(o.result.text, /1 Focus Point spent, 1 left/);
  assert.match(err(resolveSave(o.scene, { targets: ["Orc"], dc: 14, source: "Stunning Strike", by: "pc" }, faces())), /once a turn/);
  const dry = hero();
  c(dry, "pc").focus!.left = 0;
  dry.turn!.hitters = ["pc:orc"];
  assert.match(err(resolveSave(dry, { targets: ["Orc"], dc: 14, source: "Stunning Strike", by: "pc" }, faces())), /no Focus Points left/);
});

test("a Short Rest brings the Focus Points back", () => {
  const o = ok(resolveRest(hero(), { kind: "short", who: ["Tomas"], fightOver: true })); // (C20) no rest on a tracked turn
  assert.equal(c(o.scene, "pc").focus!.left, 5);
});

test("review: Stunning Strike on a creature that's down spends nothing", () => {
  const s = hero();
  c(s, "orc").hp = 0;
  s.turn!.hitters = ["pc:orc"]; // (C25) Stunning Strike follows a hit
  assert.match(err(resolveSave(s, { targets: ["Orc"], dc: 14, source: "Stunning Strike", by: "pc" }, faces())), /still up/);
});

test("review: Flurry and Martial Arts strikes can shove or grapple, outside the Attack action's count; Martial Arts needs no armor or Shield", () => {
  const s = hero();
  Object.assign(c(s, "pc"), { attacksPerAction: 1, traits: ["Martial Arts"] });
  const f = ok(resolveFocus(s, { who: "pc", use: "flurry" })).scene;
  const one = ok(resolveGrapple(f, { attacker: "pc", target: "orc", shove: "push", flurry: true }, faces([20, 20]))).scene;
  assert.equal(one.turn!.flurry, 1);
  assert.equal(one.turn!.attacks, undefined);
  const ma = ok(resolveGrapple(s, { attacker: "pc", target: "orc", martialArts: true }, faces([20, 20]))).scene;
  assert.equal(ma.turn!.bonus, "Martial Arts");
  for (const gear of [{ armor: true as const }, { shield: 2 }]) {
    const g = structuredClone(s);
    Object.assign(c(g, "pc"), gear);
    assert.match(err(miss(g, "Unarmed Strike", { martialArts: true })), /no armor and no Shield/);
  }
});

test("review: Slowed or Dazed, an Attack action or a Bonus Action, not both", () => {
  for (const how of ["Slow", "Dazed"]) {
    const s = hero();
    c(s, "pc").attacksPerAction = 2;
    if (how === "Slow") s.lasting = [{ name: "Slow", by: "orc", on: "pc", noReact: true }];
    else c(s, "pc").conditions = ["Dazed"];
    assert.match(err(resolveFocus(ok(miss(s, "Scimitar")).scene, { who: "pc", use: "flurry" })), /not both/);
    assert.match(err(miss(ok(resolveFocus(s, { who: "pc", use: "flurry" })).scene, "Scimitar")), /not both/);
  }
});

test("review: a Quickened beam cantrip and the action's casting both happen, in either order; no third", () => {
  const s = hero();
  const beam = (x: Scene, quick = false) => miss(x, "Eldritch Blast", quick ? { metamagic: ["quickened"] } : {});
  let a = ok(beam(ok(beam(s)).scene)).scene;
  a = ok(beam(ok(beam(a, true)).scene)).scene;
  assert.match(err(beam(a)), /No beams left/);
  let b = ok(beam(ok(beam(s, true)).scene)).scene;
  b = ok(beam(ok(beam(b)).scene)).scene;
  assert.match(err(beam(b)), /No beams left/);
});

test("the focus tool in the AI SDK shape", async () => {
  const m = memory(hero());
  await dndTools(() => m.session).focus.execute({ who: "pc", use: "flurry" }, undefined);
  assert.equal(c(m.scene, "pc").focus!.left, 1);
});
