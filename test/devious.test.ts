// Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0
// (https://creativecommons.org/licenses/by/4.0/legalcode).
import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveAttack } from "../src/attack.ts";
import type { AttackInput } from "../src/attack.ts";
import { resolveDamage } from "../src/direct.ts";
import { nextTurn } from "../src/turns.ts";
import type { Outcome, Scene } from "../src/types.ts";
import { faces, scene } from "./helpers.ts";

const ok = <R>(o: Outcome<R>) => { if ("error" in o) throw new Error(o.error); return o; };
const err = <R>(o: Outcome<R>) => { if (!("error" in o)) throw new Error("expected an error"); return o.error; };
const c = (s: Scene, id: string) => s.combatants.find((x) => x.id === id)!;
const n = (k: number, f: number, sides: number) => Array.from({ length: k }, () => [f, sides] as [number, number]);
/** Vesh a level-14 Rogue (7d6 Sneak Attack, DEX +4, Proficiency +5: Cunning Strike DC 17) beside the scene's Orc (15 HP) */
const rogue = (level = 14, sneak = "7d6"): Scene => {
  const s = scene();
  s.combatants.push({ id: "vesh", name: "Vesh", ac: 14, hp: 30, maxHp: 30, level, sneak, checks: { dex: 4 }, prof: 5,
    attacks: [{ name: "Rapier", toHit: 5, damage: [{ dice: "1d8+3", type: "piercing" }], mod: 3, finesse: true }] });
  c(s, "orc").saves = { dex: 1, con: 3 };
  return s;
};
const stab = (o: Partial<AttackInput>): AttackInput => ({ attacker: "vesh", attack: "Rapier", target: "orc", mode: "advantage", ...o });
const hit = [[15, 20], [3, 20], [1, 8]] as [number, number][];

test("Daze (2 dice): 5d6 Sneak Attack left; a failed CON save Dazed to the end of its next turn", () => {
  const o = ok(resolveAttack(rogue(), stab({ cunning: "daze" }), faces(...hit, ...n(5, 1, 6), [5, 20])));
  assert.match(o.result.text, /Sneak Attack 5d6/);
  assert.match(o.result.text, /Cunning Strike \(Daze\): Orc CON save .* vs DC 17: fail, Dazed: on its next turn it can do only one of/);
  assert.deepEqual(c(o.scene, "orc").conditions, ["Dazed"]);
  const mid = ok(nextTurn(o.scene, "orc", faces()));
  assert.deepEqual(c(mid.scene, "orc").conditions, ["Dazed"], "still Dazed on its turn");
  const after = ok(nextTurn(mid.scene, "vesh", faces()));
  assert.equal(c(after.scene, "orc").conditions, undefined);
});

test("Knock Out (6 dice): 1d6 left; Unconscious for 1 minute with a repeat save; damage ends it", () => {
  const o = ok(resolveAttack(rogue(), stab({ cunning: "knockout" }), faces(...hit, [1, 6], [5, 20])));
  assert.match(o.result.text, /Sneak Attack 1d6/);
  assert.match(o.result.text, /fail, Unconscious for 1 minute/);
  const orc = c(o.scene, "orc");
  assert.deepEqual(orc.conditions, ["Unconscious"]);
  assert.deepEqual(o.scene.lasting![0], { name: "Cunning Strike (Knock Out)", by: "vesh", on: "orc", conditions: ["Unconscious"], repeat: { ability: "con", dc: 17 }, left: 9, hurtEnds: true });
  const hurt = ok(resolveDamage(o.scene, { targets: ["Orc"], damage: [{ dice: "1", type: "slashing" }] }, faces()));
  assert.equal(hurt.scene.lasting, undefined);
  assert.ok(!c(hurt.scene, "orc").conditions?.includes("Unconscious"));
});

test("Obscure (3 dice): 4d6 left; a failed DEX save Blinded to the end of its next turn", () => {
  const o = ok(resolveAttack(rogue(), stab({ cunning: "obscure" }), faces(...hit, ...n(4, 1, 6), [5, 20])));
  assert.match(o.result.text, /Sneak Attack 4d6/);
  assert.match(o.result.text, /Orc DEX save .* fail, Blinded until the end of its next turn/);
  assert.deepEqual(c(o.scene, "orc").conditions, ["Blinded"]);
  const mid = ok(nextTurn(o.scene, "orc", faces()));
  const after = ok(nextTurn(mid.scene, "vesh", faces()));
  assert.equal(c(after.scene, "orc").conditions, undefined);
});

test("a passed save leaves nothing; below level 14 is refused; too few Sneak Attack dice says so", () => {
  const saved = ok(resolveAttack(rogue(), stab({ cunning: "obscure" }), faces(...hit, ...n(4, 1, 6), [20, 20])));
  assert.equal(c(saved.scene, "orc").conditions, undefined);
  assert.equal(saved.scene.lasting, undefined);
  assert.match(err(resolveAttack(rogue(11), stab({ cunning: "knockout" }), faces())), /Devious Strike: Rogue level 14/);
  const few = ok(resolveAttack(rogue(14, "5d6"), stab({ cunning: "knockout" }), faces(...hit, ...n(5, 1, 6))));
  assert.match(few.result.text, /Cunning Strike not applied/);
  assert.equal(c(few.scene, "orc").conditions, undefined);
});
