// Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0
// (https://creativecommons.org/licenses/by/4.0/legalcode).
import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveAttack } from "../src/attack.ts";
import type { AttackInput } from "../src/attack.ts";
import { resolveDamage } from "../src/direct.ts";
import { resolveFocus } from "../src/focus.ts";
import { resolveEffect } from "../src/lasting.ts";
import { resolveSave } from "../src/saves.ts";
import { startTurn } from "../src/scene.ts";
import { nextTurn } from "../src/turns.ts";
import type { Outcome, Scene } from "../src/types.ts";
import { faces, scene } from "./helpers.ts";

const ok = <R>(o: Outcome<R>) => { if ("error" in o) throw new Error(o.error); return o; };
const err = <R>(o: Outcome<R>) => { if (!("error" in o)) throw new Error("expected an error"); return o.error; };
const c = (s: Scene, id: string) => s.combatants.find((x) => x.id === id)!;
const n = (k: number, f: number, sides: number) => Array.from({ length: k }, () => [f, sides] as [number, number]);

/** Tomas a level 11 Sorcerer on his tracked turn: Eldritch Blast (3 beams), 6 Sorcery Points; the Orc sturdy */
const blaster = (): Scene => {
  const s = scene(), pc = c(s, "pc");
  Object.assign(pc, { level: 11, checks: { cha: 3 }, sorcery: { left: 6, max: 6 }, metamagic: ["Quickened", "Transmuted", "Empowered", "Seeking", "Distant"] });
  pc.attacks![0]!.beams = 3;
  c(s, "orc").hp = c(s, "orc").maxHp = 200;
  return startTurn(s, "pc");
};
const beam = (s: Scene, o: Partial<AttackInput>, ...f: [number, number][]) => resolveAttack(s, { attacker: "pc", attack: "Eldritch Blast", target: "orc", ...o }, faces(...f));
const hit: [number, number][] = [[15, 20], [8, 10]];

test("Metamagic is paid once a casting: Transmuted keeps changing the later rays' type, free", () => {
  const s = blaster();
  c(s, "pc").attacks!.push({ name: "Scorching Ray", toHit: 5, damage: [{ dice: "2d6", type: "fire" }], spell: true, ranged: true });
  const ray = (x: Scene, o: Partial<AttackInput> = {}) => ok(beam(x, { attack: "Scorching Ray", ...o }, [15, 20], [3, 6], [3, 6]));
  const one = ray(s, { level: 2, metamagic: ["transmuted"], transmute: "cold" });
  assert.equal(c(one.scene, "pc").sorcery!.left, 5);
  const two = ray(one.scene);
  assert.deepEqual(two.result.damage!.parts.map((p) => p.type), ["cold"]);
  assert.equal(c(two.scene, "pc").sorcery!.left, 5);
  const repeated = ray(two.scene, { metamagic: ["transmuted"], transmute: "cold" });
  assert.equal(c(repeated.scene, "pc").sorcery!.left, 5);
});

test("Quickened, and a carried option repeated, are charged once across the three beams", () => {
  const one = ok(beam(blaster(), { metamagic: ["quickened"] }, ...hit));
  assert.equal(c(one.scene, "pc").sorcery!.left, 4);
  const two = ok(beam(one.scene, { metamagic: ["quickened"] }, ...hit));
  const three = ok(beam(two.scene, {}, ...hit));
  assert.equal(c(three.scene, "pc").sorcery!.left, 4);
  assert.equal(three.scene.turn!.bonus, "Quickened Spell");
});

test("Empowered and Seeking are once a casting each; another option can't be added after the first beam", () => {
  const one = ok(beam(blaster(), {}, ...hit));
  const before = structuredClone(one.scene);
  assert.match(err(beam(one.scene, { metamagic: ["distant"] })), /chosen when the spell is cast/);
  assert.deepEqual(one.scene, before);
  const two = ok(beam(one.scene, { metamagic: ["empowered"] }, [15, 20], [1, 10], [9, 10]));
  assert.equal(c(two.scene, "pc").sorcery!.left, 5);
  assert.match(err(beam(two.scene, { metamagic: ["empowered"] })), /once a casting/);
  const missed = ok(beam(one.scene, { metamagic: ["seeking"] }, [2, 20], [15, 20], [5, 10]));
  assert.equal(c(missed.scene, "pc").sorcery!.left, 5);
  assert.match(err(beam(missed.scene, { metamagic: ["seeking"] })), /once a casting/);
});

test("a new casting starts afresh", () => {
  let s = ok(beam(blaster(), { metamagic: ["quickened"] }, ...hit)).scene;
  s = ok(beam(ok(beam(s, {}, ...hit)).scene, {}, ...hit)).scene;
  const again = ok(beam(s, { metamagic: ["distant"] }, ...hit));
  assert.equal(c(again.scene, "pc").sorcery!.left, 3);
});

test("the better of two Auras of Protection counts", () => {
  const s = scene();
  c(s, "goblin").saves = { wis: 0 };
  c(s, "pc").traits = c(s, "orc").traits = ["Aura of Protection"]; // (C25) a feature needs its owner
  const a = ok(resolveEffect(s, { caster: "pc", name: "Aura of Protection", mod: 1, targets: ["Goblin"] })).scene;
  const b = ok(resolveEffect(a, { caster: "orc", name: "Aura of Protection", mod: 5, targets: ["Goblin"] })).scene;
  assert.equal(ok(resolveSave(b, { targets: ["Goblin"], ability: "wis", dc: 10, }, faces([5, 20]))).result.saves[0]!.total, 10);
});

/** Vesh a Rogue of level with 6d6 Sneak Attack */
const rogue = (level: number): Scene => {
  const s = scene();
  s.combatants.push({ id: "vesh", name: "Vesh", ac: 14, hp: 30, maxHp: 30, level, sneak: "6d6", checks: { dex: 4 }, prof: 4,
    attacks: [{ name: "Rapier", toHit: 5, damage: [{ dice: "1d8+3", type: "piercing" }], mod: 3, finesse: true }] });
  Object.assign(c(s, "orc"), { hp: 100, maxHp: 100, saves: { dex: 0, con: 0 } });
  return s;
};
const stab = (o: Partial<AttackInput>): AttackInput => ({ attacker: "vesh", attack: "Rapier", target: "orc", mode: "advantage", ...o });

test("Improved Cunning Strike: two options at level 11, both costs off the Sneak Attack, both saves", () => {
  const o = ok(resolveAttack(rogue(11), stab({ cunning: "poison", cunningAlso: "trip" }), faces([15, 20], [3, 20], [1, 8], ...n(4, 1, 6), [2, 20], [2, 20])));
  assert.match(o.result.text, /Sneak Attack 4d6/);
  assert.match(o.result.text, /Cunning Strike \(Poison\).*Cunning Strike \(Trip\)/);
  assert.deepEqual(c(o.scene, "orc").conditions!.sort(), ["Poisoned", "Prone"]);
});

test("a second Cunning Strike needs level 11, a first one, a different one, and Devious ones level 14", () => {
  assert.match(err(resolveAttack(rogue(10), stab({ cunning: "poison", cunningAlso: "trip" }), faces())), /level 11/);
  assert.match(err(resolveAttack(rogue(11), stab({ cunningAlso: "trip" }), faces())), /goes with cunning/);
  assert.match(err(resolveAttack(rogue(11), stab({ cunning: "trip", cunningAlso: "trip" }), faces())), /different/);
  assert.match(err(resolveAttack(rogue(11), stab({ cunning: "trip", cunningAlso: "daze" }), faces())), /level 14/);
});

const monk = (level: number): Scene => {
  const s = scene();
  Object.assign(c(s, "pc"), { level, focus: { left: 3, max: 10 } });
  return startTurn(s, "pc");
};

test("Patient Defense at level 10 with a point: temporary HP of two Martial Arts dice", () => {
  const ten = ok(resolveFocus(monk(10), { who: "pc", use: "patient_defense", spend: true }, faces([5, 8], [6, 8])));
  assert.equal(c(ten.scene, "pc").tempHp, 11);
  assert.match(ten.result.text, /11 temporary HP/);
  assert.equal(c(ok(resolveFocus(monk(17), { who: "pc", use: "patient_defense", spend: true }, faces([12, 12], [12, 12]))).scene, "pc").tempHp, 24);
  assert.equal(c(ok(resolveFocus(monk(9), { who: "pc", use: "patient_defense", spend: true }, faces())).scene, "pc").tempHp, undefined);
  assert.equal(c(ok(resolveFocus(monk(10), { who: "pc", use: "patient_defense" }, faces())).scene, "pc").tempHp, undefined);
});

test("Flaming Sphere's later call takes the Bonus Action; casting it doesn't", () => {
  const s = blaster();
  c(s, "orc").saves = { dex: 0 };
  const sphere = { targets: ["Orc"], dc: 12, source: "Flaming Sphere", by: "pc" };
  const cast = ok(resolveSave(s, sphere, faces([1, 6], [1, 6], [10, 20])));
  assert.equal(cast.scene.turn!.bonus, undefined);
  const later = ok(resolveSave(cast.scene, sphere, faces([1, 6], [1, 6], [10, 20])));
  assert.equal(later.scene.turn!.bonus, "Flaming Sphere");
  assert.match(err(resolveSave(later.scene, sphere, faces())), /used its Bonus Action/);
});

const dagger = (light?: boolean) => ({ name: "Dagger", toHit: 5, damage: [{ dice: "1d4+3", type: "piercing" }], mod: 3, ...(light === undefined ? {} : { light }) });

test("the off-hand attack needs Light weapons when the scene says which are", () => {
  const s = scene(), pc = c(s, "pc");
  pc.attacks!.push(dagger(true), { name: "Greatsword", toHit: 5, damage: [{ dice: "2d6+3", type: "slashing" }], mod: 3, light: false });
  c(s, "orc").hp = c(s, "orc").maxHp = 99;
  const t = startTurn(s, "pc");
  const swing = (x: Scene, attack: string, offhand?: boolean) => resolveAttack(x, { attacker: "pc", attack, target: "orc", ...(offhand ? { offhand } : {}) }, faces([2, 20]));
  assert.match(err(swing(t, "Greatsword", true)), /isn't Light/);
  assert.match(err(swing(t, "Dagger", true)), /follows an Attack action's attack with a Light weapon/); // (C20) every tracked turn is counted
  assert.match(err(swing(ok(swing(t, "Greatsword")).scene, "Dagger", true)), /follows an attack with a Light weapon/);
  ok(swing(ok(swing(t, "Dagger")).scene, "Dagger", true));
  ok(swing(ok(swing(t, "Rapier")).scene, "Rapier", true)); // unset: not checked (C20: after the Attack action's attack, as for anyone)
});

test("a dead creature's counted effects still run out when its place in the order passes", () => {
  const s = scene();
  s.order = ["pc", "goblin", "orc"];
  let t = ok(nextTurn(s, "pc", faces())).scene;
  t.lasting = [{ name: "Stunning Strike", by: "goblin", on: "orc", conditions: ["Stunned"], left: 0 }];
  c(t, "orc").conditions = ["Stunned"];
  t.effects = [{ mastery: "Sap", by: "goblin", on: "pc", left: 0 }];
  Object.assign(c(t, "goblin"), { hp: 0, dead: true });
  t = ok(nextTurn(t, undefined, faces())).scene;
  assert.equal(t.turn!.actor, "orc");
  assert.equal(c(t, "orc").conditions, undefined);
  assert.deepEqual(t.effects, []);
});

test("review: a monster killed by damage (0 HP, never marked dead) counts too, and what lasts to the end of its turn ends as its place passes", () => {
  const s = scene();
  s.order = ["pc", "goblin", "orc"];
  let t = ok(nextTurn(s, "pc", faces())).scene;
  t.lasting = [{ name: "Stunning Strike", by: "goblin", on: "orc", conditions: ["Stunned"], left: 0 }, { name: "Obscure", by: "goblin", on: "pc", conditions: ["Blinded"], left: 0, endOf: true }];
  c(t, "orc").conditions = ["Stunned"];
  c(t, "pc").conditions = ["Blinded"];
  t = ok(resolveDamage(t, { targets: ["Goblin"], damage: [{ dice: "50", type: "slashing" }] }, faces())).scene;
  assert.equal(c(t, "goblin").dead, undefined, "the common death: just 0 HP");
  t = ok(nextTurn(t, undefined, faces())).scene;
  assert.equal(c(t, "orc").conditions, undefined);
  assert.equal(c(t, "pc").conditions, undefined);
});

// (C30) the first creature's untracked action was its turn: naming it again is the next round, which passes the Orc over (refused), and the
// places that pass do count (before C30 this was allowed, bumped the round and counted no place)
test("naming the first creature again after its untracked action is a new round: refused without skip", () => {
  const s = scene();
  s.order = ["pc", "goblin", "orc"];
  s.turn = { actor: "pc" };
  c(s, "goblin").hp = 0;
  s.lasting = [{ name: "Long", by: "goblin", on: "orc", left: 5 }];
  const refused = nextTurn(s, "pc", faces());
  assert.ok("error" in refused && /would skip Orc/.test(refused.error));
  assert.equal(ok(nextTurn(s, "pc", faces(), true)).scene.lasting![0]!.left, 4);
});

test("review: two Cunning Strikes may take every Sneak Attack die; too many say what they cost; Knock Out is rolled last", () => {
  const s = rogue(14);
  c(s, "vesh").sneak = "7d6";
  const all = ok(resolveAttack(s, stab({ cunning: "knockout", cunningAlso: "trip" }), faces([15, 20], [3, 20], [1, 8], [2, 20], [2, 20])));
  assert.doesNotMatch(all.result.text, /Sneak Attack \d/);
  assert.match(all.result.text, /Cunning Strike \(Trip\).*Cunning Strike \(Knock Out\)/);
  assert.deepEqual(all.scene.turn!.sneak, ["vesh"]);
  const over = ok(resolveAttack(s, stab({ cunning: "knockout", cunningAlso: "daze" }), faces([15, 20], [3, 20], [1, 8], ...n(7, 1, 6))));
  assert.match(over.result.text, /Cunning Strike not applied: it needs this hit's Sneak Attack, with at least the 8d6 it costs\./);
});

test("review: a later beam can't change Transmuted's type or bring a stray one", () => {
  const s = blaster();
  c(s, "pc").attacks!.push({ name: "Scorching Ray", toHit: 5, damage: [{ dice: "2d6", type: "fire" }], spell: true, ranged: true });
  const one = ok(beam(s, { attack: "Scorching Ray", level: 2, metamagic: ["transmuted"], transmute: "cold" }, [15, 20], [3, 6], [3, 6])).scene;
  assert.match(err(beam(one, { attack: "Scorching Ray", metamagic: ["transmuted"], transmute: "acid" })), /chosen when the spell is cast/);
  assert.match(err(beam(one, { attack: "Scorching Ray", transmute: "acid" })), /chosen when the spell is cast/);
});

test("a dead caster's untimed spell is left alone", () => {
  const s = scene();
  s.order = ["pc", "goblin", "orc"];
  const t = ok(nextTurn(s, "pc", faces())).scene;
  t.lasting = [{ name: "Curse", by: "goblin", on: "orc" }];
  Object.assign(c(t, "goblin"), { hp: 0, dead: true });
  assert.equal(ok(nextTurn(t, "orc", faces())).scene.lasting!.length, 1);
});
