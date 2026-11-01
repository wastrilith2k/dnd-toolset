import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveAttack } from "../src/attack.ts";
import { startTurn } from "../src/scene.ts";
import type { Outcome, Scene } from "../src/types.ts";
import { faces, scene } from "./helpers.ts";

const ok = <R>(o: Outcome<R>) => { if ("error" in o) throw new Error(o.error); return o; };
const hp = (s: Scene, id: string) => s.combatants.find((c) => c.id === id)!.hp;
const blast = { attacker: "pc", attack: "Eldritch Blast", target: "goblin" };

test("two beams, one miss: only the hit's damage lands", () => {
  const a = ok(resolveAttack(scene(), blast, faces([3, 20])));
  assert.equal(a.result.hit, false);
  assert.equal(a.result.damage, undefined);
  assert.equal(hp(a.scene, "goblin"), 7);
  assert.deepEqual(a.result.beam, { n: 1, of: 2 });
  const b = ok(resolveAttack(a.scene, blast, faces([15, 20], [4, 10])));
  assert.equal(b.result.hit, true);
  assert.equal(b.result.damage?.dealt, 4);
  assert.equal(hp(b.scene, "goblin"), 3);
  assert.deepEqual(b.result.beam, { n: 2, of: 2 });
});

test("third beam refused, scene unchanged", () => {
  let s = scene();
  for (let i = 0; i < 2; i++) s = ok(resolveAttack(s, blast, faces([3, 20]))).scene;
  const before = structuredClone(s), c = resolveAttack(s, blast, faces([15, 20], [4, 10]));
  assert.deepEqual(c, { error: "No beams left this turn (Eldritch Blast: 2 of 2 used)." });
  assert.deepEqual(s, before);
});

test("beams reset on a new turn", () => {
  let s = scene();
  for (let i = 0; i < 2; i++) s = ok(resolveAttack(s, blast, faces([3, 20]))).scene;
  s = startTurn(s, "pc");
  assert.deepEqual(ok(resolveAttack(s, blast, faces([3, 20]))).result.beam, { n: 1, of: 2 });
});

test("a natural 1 misses whatever the total", () => {
  const s = scene();
  s.combatants[0]!.attacks![1]!.toHit = 15;
  assert.equal(ok(resolveAttack(s, { attacker: "pc", attack: "Rapier", target: "orc" }, faces([1, 20]))).result.hit, false);
});

test("a natural 20 crits: every part's dice doubled, Hex's too, numbers not", () => {
  const s = scene();
  s.marks = [{ spell: "Hex", by: "pc", on: "orc", die: "1d6", type: "necrotic" }];
  const r = ok(resolveAttack(s, { attacker: "pc", attack: "Rapier", target: "orc" }, faces([20, 20], [1, 8], [1, 8], [1, 6], [1, 6]))).result;
  assert.equal(r.crit, true);
  assert.deepEqual(r.damage?.parts, [{ type: "piercing", amount: 5 }, { type: "necrotic", amount: 2 }]);
  assert.match(r.text, /2d8\+3/);
  assert.match(r.text, /2d6/);
});

test("Hex rides each hit on its target only", () => {
  const s = scene();
  s.marks = [{ spell: "Hex", by: "pc", on: "goblin", die: "1d6", type: "necrotic" }];
  const r = ok(resolveAttack(s, { attacker: "pc", attack: "Rapier", target: "orc" }, faces([15, 20], [5, 8]))).result;
  assert.deepEqual(r.damage?.parts, [{ type: "piercing", amount: 8 }]);
});

test("resistance halves only its own part", () => {
  const s = scene();
  s.combatants[2]!.resist = ["necrotic"];
  s.marks = [{ spell: "Hex", by: "pc", on: "orc", die: "1d6", type: "necrotic" }];
  const r = ok(resolveAttack(s, { attacker: "pc", attack: "Rapier", target: "orc" }, faces([15, 20], [5, 8], [5, 6]))).result;
  assert.equal(r.damage?.dealt, 10);
  assert.equal(r.hp, 5);
});

test("resistance halves a type's total, not each part", () => {
  const s = scene();
  s.combatants[0]!.attacks!.push({ name: "Flame Blade", toHit: 5, damage: [{ dice: "1d6", type: "fire" }, { dice: "1d6", type: "Fire" }] });
  s.combatants[2]!.resist = ["fire"];
  const r = ok(resolveAttack(s, { attacker: "pc", attack: "Flame Blade", target: "orc" }, faces([15, 20], [3, 6], [3, 6]))).result;
  assert.equal(r.damage?.dealt, 3);
});

test("a marked target that drops says the mark can move", () => {
  const s = scene();
  s.marks = [{ spell: "Hex", by: "pc", on: "goblin", die: "1d6", type: "necrotic" }];
  const r = ok(resolveAttack(s, { attacker: "pc", attack: "Rapier", target: "goblin" }, faces([15, 20], [5, 8], [1, 6]))).result;
  assert.equal(r.dropped, true);
  assert.match(r.text, /Hex can move to another creature \(a Bonus Action\)/);
});

test("downed target refused", () => {
  const s = scene();
  s.combatants[1]!.hp = 0;
  const r = resolveAttack(s, blast, faces([15, 20]));
  assert.ok("error" in r && /0 HP/.test(r.error));
});

test("unknown attack lists the known ones", () => {
  const r = resolveAttack(scene(), { ...blast, attack: "Fireball" });
  assert.ok("error" in r && r.error.includes("Eldritch Blast, Rapier"));
});

test("case-insensitive names", () => {
  const r = resolveAttack(scene(), { attacker: "tomas", attack: "eldritch blast", target: " GOBLIN " }, faces([3, 20]));
  assert.ok(!("error" in r));
});

test("advantage rolls two d20s and keeps the higher", () => {
  const r = ok(resolveAttack(scene(), { ...blast, mode: "advantage" }, faces([2, 20], [12, 20], [4, 10]))).result;
  assert.deepEqual(r.d20, [2, 12]);
  assert.equal(r.hit, true);
});

test("flat damage (no dice) still lands", () => {
  const s = scene();
  s.combatants[0]!.attacks!.push({ name: "Unarmed Strike", toHit: 2, damage: [{ dice: "1", type: "bludgeoning" }] });
  const r = ok(resolveAttack(s, { attacker: "pc", attack: "Unarmed Strike", target: "goblin" }, faces([15, 20]))).result;
  assert.equal(r.damage?.dealt, 1);
});

test("the player's own d20: its face decides; the tool rolls only the damage", () => {
  const r = ok(resolveAttack(scene(), { attacker: "pc", attack: "Rapier", target: "orc", d20: [17] }, faces([5, 8])));
  assert.deepEqual(r.result.d20, [17]);
  assert.equal(r.result.hit, true);
  assert.equal(hp(r.scene, "orc"), 7);
  assert.equal(ok(resolveAttack(scene(), { attacker: "pc", attack: "Rapier", target: "orc", d20: [20] }, faces([1, 8], [1, 8]))).result.crit, true);
  assert.equal(ok(resolveAttack(scene(), { attacker: "pc", attack: "Rapier", target: "orc", d20: [1] }, faces())).result.hit, false);
});

test("the player's d20s must match the roll: two with Advantage or Disadvantage, one without; each 1 to 20", () => {
  const s = scene();
  s.turn = { actor: "pc" };
  s.effects = [{ mastery: "Vex", by: "pc", on: "orc", left: 1 }];
  const before = structuredClone(s), rapier = { attacker: "pc", attack: "Rapier", target: "orc" };
  assert.deepEqual(resolveAttack(s, { ...rapier, d20: [5] }, faces()), { error: "Tomas's attack roll has Advantage (Vex: Advantage): it takes two d20s, the player's both." });
  assert.deepEqual(s, before, "Vex not spent by the refusal");
  const two = ok(resolveAttack(s, { ...rapier, d20: [5, 16] }, faces([5, 8])));
  assert.deepEqual(two.result.d20, [5, 16]);
  assert.equal(two.result.total, 21);
  assert.deepEqual(resolveAttack(scene(), { ...rapier, d20: [5, 16] }, faces()), { error: "Tomas's attack roll is a straight roll (no Advantage or Disadvantage): one d20, not 2." });
  assert.deepEqual(resolveAttack(scene(), { ...rapier, mode: "disadvantage", d20: [5] }, faces()), { error: "Tomas's attack roll has Disadvantage: it takes two d20s, the player's both." });
  assert.deepEqual(resolveAttack(scene(), { ...rapier, d20: [21] }, faces()), { error: "A d20 shows 1 to 20, not 21." });
});
