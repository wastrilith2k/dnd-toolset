// Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0
// (https://creativecommons.org/licenses/by/4.0/legalcode).
import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveAttack } from "../src/attack.ts";
import { resolveCheck } from "../src/checks.ts";
import { resolveDeathSave } from "../src/death.ts";
import { inspirationDie, resolveInspire } from "../src/inspiration.ts";
import { resolveSave } from "../src/saves.ts";
import type { Outcome, Scene } from "../src/types.ts";
import { faces, scene } from "./helpers.ts";

const ok = <R>(o: Outcome<R>) => { if ("error" in o) throw new Error(o.error); return o; };
const c = (s: Scene, id: string) => s.combatants.find((x) => x.id === id)!;
/** the Goblin (a Bard of level 5) inspires Tomas: a d8 */
/** (C25) a feature needs its owner: the Goblin is the Bard */
const band = () => { const s = scene(); c(s, "goblin").traits = ["Bardic Inspiration"]; c(s, "pc").traits = ["Bardic Inspiration"]; return s; };
const inspiredTomas = () => ok(resolveInspire(band(), { bard: "Goblin", target: "Tomas", level: 5 })).scene;
const rapier = { attacker: "pc", attack: "Rapier", target: "orc", inspired: true };

test("inspire: the die by the Bard's level, on another creature", () => {
  assert.deepEqual([1, 4, 5, 9, 10, 14, 15, 20].map(inspirationDie), ["1d6", "1d6", "1d8", "1d8", "1d10", "1d10", "1d12", "1d12"]);
  assert.equal(c(inspiredTomas(), "pc").inspiration, "1d8");
  assert.deepEqual(resolveInspire(band(), { bard: "Tomas", target: "Tomas", level: 5 }), { error: "Bardic Inspiration goes to another creature, not the Bard." });
});

test("an attack that misses adds the die (spent) and may hit; a hit or a natural 1 keeps it", () => {
  const r = ok(resolveAttack(inspiredTomas(), rapier, faces([5, 20], [4, 8], [3, 8])));
  assert.deepEqual([r.result.total, r.result.hit, c(r.scene, "pc").inspiration], [14, true, undefined]);
  assert.match(r.result.text, /^Hit: 14 vs AC 13 \(Bardic Inspiration 1d8 = \[4\] = 4: 14\)\./);
  assert.equal(c(ok(resolveAttack(inspiredTomas(), rapier, faces([15, 20], [3, 8]))).scene, "pc").inspiration, "1d8", "a hit");
  assert.equal(c(ok(resolveAttack(inspiredTomas(), rapier, faces([1, 20]))).scene, "pc").inspiration, "1d8", "a natural 1");
  assert.equal(c(ok(resolveAttack(inspiredTomas(), { ...rapier, inspired: false }, faces([5, 20]))).scene, "pc").inspiration, "1d8", "not asked");
});

test("a save, a check and a death save that fail add it; asking without a die says so", () => {
  const s = inspiredTomas();
  c(s, "pc").saves = { wis: 1 };
  const sv = ok(resolveSave(s, { targets: ["Tomas"], ability: "wis", dc: 12, inspired: ["Tomas"] }, faces([8, 20], [5, 8])));
  assert.equal(sv.result.text, "Tomas WIS save 1d20+1 = [8] + 1 = 9; Bardic Inspiration 1d8 = [5] = 5: 14 vs DC 12: success.");
  const ck = ok(resolveCheck(s, { who: "Tomas", ability: "str", dc: 10, inspired: true }, faces([6, 20], [2, 8])));
  assert.deepEqual([ck.result.total, ck.result.success], [8, false]);
  const down = structuredClone(s);
  Object.assign(c(down, "pc"), { hp: 0, dying: true, deathSaves: { success: 0, fail: 0 } });
  assert.equal(ok(resolveDeathSave(down, { who: "Tomas", inspired: true }, faces([7, 20], [3, 8]))).result.deathSaves.success, 1);
  assert.match(ok(resolveCheck(scene(), { who: "Tomas", ability: "str", dc: 10, inspired: true }, faces([6, 20]))).result.text, /Tomas has no Bardic Inspiration die/);
});
