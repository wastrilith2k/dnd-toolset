// Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0
// (https://creativecommons.org/licenses/by/4.0/legalcode).
import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveAttack } from "../src/attack.ts";
import { resolvePending } from "../src/pending.ts";
import { startTurn } from "../src/scene.ts";
import type { Outcome, Scene } from "../src/types.ts";
import { faces, scene } from "./helpers.ts";

const ok = <R>(o: Outcome<R>) => { if ("error" in o) throw new Error(o.error); return o; };
const c = (s: Scene, id: string) => s.combatants.find((x) => x.id === id)!;
/** the scene with the Orc's Greataxe */
const armed = (): Scene => {
  const s = scene();
  c(s, "orc").attacks = [{ name: "Greataxe", toHit: 5, damage: [{ dice: "1d12+3", type: "slashing" }], mod: 3 }];
  return s;
};
const axe = { attacker: "orc", attack: "Greataxe", target: "pc" };

test("a dying creature at 0 HP can be attacked (its death saves are the app's); one not dying is still refused", () => {
  const s = armed();
  Object.assign(c(s, "pc"), { hp: 0, dying: true, conditions: ["Unconscious"] });
  const r = ok(resolveAttack(s, axe, faces([3, 20], [12, 20], [1, 12], [1, 12])));
  assert.equal(r.result.crit, true, "Unconscious: Advantage, and a melee hit is a crit");
  assert.equal(r.result.hp, 0);
  assert.equal(r.result.dropped, false);
  assert.deepEqual(r.result.damage, { parts: [{ type: "slashing", amount: 5 }], dealt: 5 });
  c(s, "pc").dying = false;
  assert.deepEqual(resolveAttack(s, axe, faces()), { error: "Tomas is at 0 HP: choose another target." });
});

test("hold: the hit's damage is rolled, not applied; the scene keeps it pending; a miss holds nothing", () => {
  const r = ok(resolveAttack(armed(), { ...axe, hold: true }, faces([15, 20], [4, 12])));
  assert.equal(r.result.pending, true);
  assert.equal(r.result.damage, undefined);
  assert.equal(c(r.scene, "pc").hp, 30);
  assert.deepEqual(r.scene.pending, { smitable: true, melee: true, near: true, by: "orc", on: "pc", attack: "Greataxe", d20: [15], total: 20, ac: 15, crit: false, parts: [{ type: "slashing", amount: 7 }], dice: "Greataxe 1d12+3 = [4] + 3 = 7 slashing" });
  assert.match(r.result.text, /^Hit: 20 vs AC 15\. Damage rolled, not applied yet: Greataxe 1d12\+3 = \[4\] \+ 3 = 7 slashing\. It waits for Tomas's reaction\.$/);
  assert.equal(ok(resolveAttack(armed(), { ...axe, hold: true }, faces([2, 20]))).scene.pending, undefined);
});

test("resolvePending: none lands it; halve halves it (rounded down); ac turns it into a miss only below the new AC and never on a crit", () => {
  const held = ok(resolveAttack(armed(), { ...axe, hold: true }, faces([13, 20], [4, 12]))).scene; // 18 vs 15, 7 damage
  const none = ok(resolvePending(held, { kind: "none" }));
  assert.equal(c(none.scene, "pc").hp, 23);
  assert.equal(none.scene.pending, undefined);
  assert.match(none.result.text, /^It lands: Greataxe 1d12\+3 = \[4\] \+ 3 = 7 slashing\. 7 dealt\. Tomas 23\/30 HP\.$/);
  assert.equal(c(ok(resolvePending(held, { kind: "halve" })).scene, "pc").hp, 27);
  const shield = ok(resolvePending(held, { kind: "ac", ac: 5 }));
  assert.equal(shield.result.hit, false);
  assert.equal(c(shield.scene, "pc").hp, 30);
  assert.equal(shield.result.text, "With +5 AC: 18 vs AC 20, a miss.");
  const close = ok(resolveAttack(armed(), { ...axe, hold: true }, faces([15, 20], [4, 12]))).scene; // 20 vs 15
  assert.equal(c(ok(resolvePending(close, { kind: "ac", ac: 5 })).scene, "pc").hp, 23, "20 vs AC 20 still hits");
  const high = armed();
  c(high, "pc").ac = 22; // a natural 20's 25 is below 22 + 5
  const crit = ok(resolveAttack(high, { ...axe, hold: true }, faces([20, 20], [4, 12], [4, 12]))).scene;
  assert.equal(ok(resolvePending(crit, { kind: "ac", ac: 5 })).result.hit, true, "a natural 20 hits whatever the AC");
});

test("resolvePending with nothing waiting is refused; a new turn drops a pending hit", () => {
  assert.deepEqual(resolvePending(armed(), { kind: "none" }), { error: "No hit is waiting for a reaction." });
  const held = ok(resolveAttack(armed(), { ...axe, hold: true }, faces([15, 20], [4, 12]))).scene;
  assert.equal(startTurn(held, "pc").pending, undefined);
});
