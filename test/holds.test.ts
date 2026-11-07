// Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0
// (https://creativecommons.org/licenses/by/4.0/legalcode).
import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveAttack } from "../src/attack.ts";
import { resolveCheck, resolveInitiative } from "../src/checks.ts";
import { resolveCondition } from "../src/direct.ts";
import { resolveEnd } from "../src/lasting.ts";
import { resolveSave } from "../src/saves.ts";
import type { Outcome, Scene } from "../src/types.ts";
import { faces, scene } from "./helpers.ts";

const ok = <R>(o: Outcome<R>) => { if ("error" in o) throw new Error(o.error); return o; };
const c = (s: Scene, id: string) => s.combatants.find((x) => x.id === id)!;
const rapier = (target: string) => ({ attacker: "pc", attack: "Rapier", target });

test("Grappled by the Orc: Disadvantage on attacks at anyone else, none at the Orc; escaping ends it", () => {
  const g = ok(resolveCondition(scene(), { who: "Tomas", add: ["Grappled"], by: "Orc" }));
  assert.equal(g.result.text, "Tomas is Grappled (by Orc).");
  const other = ok(resolveAttack(g.scene, rapier("goblin"), faces([15, 20], [3, 20])));
  assert.match(other.result.text, /Grappled: Disadvantage \(a target other than its grappler\)/);
  assert.deepEqual(ok(resolveAttack(g.scene, rapier("orc"), faces([15, 20], [3, 8]))).result.d20, [15]);
  c(g.scene, "pc").skills = { Athletics: 4 };
  assert.match(ok(resolveCheck(g.scene, { who: "Tomas", ability: "str", skill: "Athletics", dc: 13, ends: "Grappled" }, faces([10, 20]))).result.text, /Grappled ends on Tomas\. Tomas is no longer Grappled\.$/);
  assert.equal(ok(resolveEnd(g.scene, { who: "Tomas", what: "Grappled" })).result.text, "Grappled ends on Tomas. Tomas is no longer Grappled.", "a grapple ends at the DM's word");
});

test("a grapple ends when the grappler can't act or drops to 0 HP", () => {
  const g = ok(resolveCondition(scene(), { who: "Tomas", add: ["Grappled"], by: "Goblin" })).scene;
  c(g, "goblin").saves = { con: 0 };
  const stun = ok(resolveSave(g, { targets: ["Goblin"], ability: "con", dc: 20, conditions: ["Stunned"] }, faces([2, 20])));
  assert.match(stun.result.text, /Goblin is Stunned\. Goblin lets go of Tomas\. Tomas is no longer Grappled\.$/);
  const dead = ok(resolveAttack(g, rapier("goblin"), faces([15, 20], [8, 8])));
  assert.match(dead.result.text, /Goblin 0\/7 HP, down\. Goblin lets go of Tomas\. Tomas is no longer Grappled\.$/);
  assert.equal(c(dead.scene, "pc").conditions, undefined);
});

test("Charmed by the Goblin: Tomas can't attack it, anyone else he can", () => {
  const ch = ok(resolveCondition(scene(), { who: "Tomas", add: ["Charmed"], by: "Goblin" })).scene;
  assert.deepEqual(resolveAttack(ch, rapier("goblin"), faces()), { error: "Tomas is Charmed by Goblin: it can't attack it." });
  assert.ok(!("error" in resolveAttack(ch, rapier("orc"), faces([2, 20]))));
});

test("Undead Fortitude: dropped to 0, a CON save (DC 5 + the damage) leaves 1 HP; not against Radiant or a crit", () => {
  const z = (): Scene => { const s = scene(); Object.assign(c(s, "goblin"), { name: "Zombie", traits: ["Undead Fortitude"], saves: { con: 3 } }); return s; };
  const up = ok(resolveAttack(z(), rapier("goblin"), faces([15, 20], [5, 8], [9, 20])));
  assert.match(up.result.text, /8 dealt\. Undead Fortitude: Zombie CON save 1d20\+3 = \[9\] \+ 3 = 12 vs DC 13: fail\. Zombie 0\/7 HP, down\.$/);
  const stays = ok(resolveAttack(z(), rapier("goblin"), faces([15, 20], [5, 8], [12, 20])));
  assert.deepEqual([stays.result.hp, stays.result.dropped], [1, false]);
  assert.match(stays.result.text, /success, Zombie drops to 1 HP instead\. Zombie 1\/7 HP\.$/);
  assert.equal(ok(resolveAttack(z(), rapier("goblin"), faces([20, 20], [5, 8], [5, 8]))).result.hp, 0, "a crit: no save");
  const sun = ok(resolveSave(z(), { targets: ["Zombie"], ability: "dex", dc: 30, damage: [{ dice: "10", type: "radiant" }] }, faces([1, 20])));
  assert.equal(sun.result.saves[0]!.hp, 0, "Radiant: no save");
});

test("Exhaustion 6 from a save kills; surprised creatures roll Initiative at Disadvantage", () => {
  const s = scene();
  Object.assign(c(s, "orc"), { exhaustion: 5, saves: { con: 0 } });
  const r = ok(resolveSave(s, { targets: ["Orc"], ability: "con", dc: 30, conditions: ["Exhaustion"] }, faces([1, 20])));
  assert.equal(c(r.scene, "orc").dead, true);
  const i = ok(resolveInitiative(scene(), { who: ["Goblin"], surprised: ["goblin"] }, faces([15, 20], [4, 20])));
  assert.match(i.result.text, /^Initiative: Goblin 1d20 dis = \[15, 4\] keep 4 = 4 \(Surprised: Disadvantage; no Initiative bonus in the scene: \+0\)\./);
});
