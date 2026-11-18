// Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0
// (https://creativecommons.org/licenses/by/4.0/legalcode).
import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveAttack } from "../src/attack.ts";
import { resolveEffect } from "../src/lasting.ts";
import type { Outcome, Scene } from "../src/types.ts";
import { faces, scene } from "./helpers.ts";

const ok = <R>(o: Outcome<R>) => { if ("error" in o) throw new Error(o.error); return o; };
const err = <R>(o: Outcome<R>) => { if (!("error" in o)) throw new Error("expected an error"); return o.error; };
const c = (s: Scene, id: string) => s.combatants.find((x) => x.id === id)!;
/** Tomas unarmored (AC 10, DEX +3) with the Orc swinging at him; the Goblin casts */
const mage = (): Scene => {
  const s = scene();
  Object.assign(c(s, "pc"), { ac: 10, checks: { dex: 3 } });
  c(s, "orc").attacks = [{ name: "Greataxe", toHit: 5, damage: [{ dice: "1d12+3", type: "slashing" }] }];
  return s;
};
const swing = { attacker: "orc", attack: "Greataxe", target: "pc" };

test("Mage Armor: base AC 13 + the target's DEX modifier, read from the scene", () => {
  const o = ok(resolveEffect(mage(), { caster: "goblin", name: "Mage Armor", targets: ["Tomas"] }));
  assert.match(o.result.text, /Mage Armor on Tomas: base AC 16/);
  const a = ok(resolveAttack(o.scene, swing, faces([11, 20], [5, 12])));
  assert.equal(a.result.ac, 16);
  assert.match(a.result.text, /Mage Armor: base AC 16/);
  assert.equal(a.result.hit, true, "11 + 5 = 16 meets it");
  assert.equal(ok(resolveAttack(o.scene, swing, faces([10, 20]))).result.hit, false, "15 misses");
});

test("Shield of Faith adds to Mage Armor's base; armor that's already better gains nothing", () => {
  let o = ok(resolveEffect(mage(), { caster: "goblin", name: "Mage Armor", targets: ["Tomas"] }));
  o = ok(resolveEffect(o.scene, { caster: "goblin", name: "Shield of Faith", targets: ["Tomas"] }));
  assert.equal(ok(resolveAttack(o.scene, swing, faces([1, 20]))).result.ac, 18);
  const armored = mage();
  c(armored, "pc").ac = 18;
  const b = ok(resolveEffect(armored, { caster: "goblin", name: "Mage Armor", targets: ["Tomas"] }));
  assert.equal(ok(resolveAttack(b.scene, swing, faces([1, 20]))).result.ac, 18);
});

test("Mage Armor needs a DEX modifier (checks.dex, or mod) and one willing creature; an error changes nothing", () => {
  const s = mage(), before = structuredClone(s);
  delete c(s, "pc").checks;
  const bare = structuredClone(s);
  assert.match(err(resolveEffect(s, { caster: "goblin", name: "Mage Armor", targets: ["Tomas"] })), /no DEX/);
  const given = ok(resolveEffect(s, { caster: "goblin", name: "Mage Armor", targets: ["Tomas"], mod: 2 }));
  assert.equal(ok(resolveAttack(given.scene, swing, faces([1, 20]))).result.ac, 15);
  assert.match(err(resolveEffect(mage(), { caster: "goblin", name: "Mage Armor", targets: ["Tomas", "Orc"] })), /up to 1 creature/);
  assert.deepEqual(s, bare);
  assert.notDeepEqual(s, before);
});

test("Mage Armor lasts 8 hours of the caster's turns (4800 rounds) and no concentration", () => {
  const o = ok(resolveEffect(mage(), { caster: "goblin", name: "Mage Armor", targets: ["Tomas"] }));
  assert.equal(o.scene.lasting![0]!.left, 4799);
  assert.equal(c(o.scene, "goblin").concentrating, undefined);
});
