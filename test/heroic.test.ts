// Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0
// (https://creativecommons.org/licenses/by/4.0/legalcode).
import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveAttack } from "../src/attack.ts";
import { resolveCheck } from "../src/checks.ts";
import { resolveDeathSave } from "../src/death.ts";
import { resolveDamage } from "../src/direct.ts";
import { resolveInspire } from "../src/inspiration.ts";
import { resolveSave } from "../src/saves.ts";
import type { Outcome, Scene } from "../src/types.ts";
import { faces, scene } from "./helpers.ts";

const ok = <R>(o: Outcome<R>) => { if ("error" in o) throw new Error(o.error); return o; };
const err = <R>(o: Outcome<R>) => { if (!("error" in o)) throw new Error("expected an error"); return o.error; };
const c = (s: Scene, id: string) => s.combatants.find((x) => x.id === id)!;
const hero = (): Scene => { const s = scene(); c(s, "pc").heroic = true; return s; };

test("Heroic Inspiration on an attack: a miss rerolled and the new roll stands; with Advantage the lower die; a hit keeps it", () => {
  const r = ok(resolveAttack(hero(), { attacker: "Tomas", attack: "Rapier", target: "Orc", heroic: true }, faces([3, 20], [15, 20], [1, 8])));
  assert.equal(r.result.hit, true);
  assert.deepEqual(r.result.d20, [15]);
  assert.match(r.result.text, /^Hit: 20 vs AC 13 \(Heroic Inspiration rerolls the 3: 15 = 20\)\./);
  assert.equal(c(r.scene, "pc").heroic, undefined);
  assert.match(ok(resolveAttack(r.scene, { attacker: "Tomas", attack: "Rapier", target: "Orc", heroic: true }, faces([3, 20]))).result.text, /; Tomas has no Heroic Inspiration/);
  const adv = ok(resolveAttack(hero(), { attacker: "Tomas", attack: "Rapier", target: "Orc", mode: "advantage", heroic: true }, faces([3, 20], [5, 20], [12, 20], [1, 8])));
  assert.deepEqual([adv.result.d20, adv.result.total, adv.result.hit], [[12, 5], 17, true]);
  assert.match(adv.result.text, /Heroic Inspiration rerolls the 3: 12 \(keep 12\) = 17/);
  const hit = ok(resolveAttack(hero(), { attacker: "Tomas", attack: "Rapier", target: "Orc", heroic: true }, faces([15, 20], [1, 8])));
  assert.equal(c(hit.scene, "pc").heroic, true);
});

test("Heroic Inspiration on a save, a check (Reliable Talent's floor stays) and a death save (a rerolled 20 wakes)", () => {
  const s = hero();
  c(s, "pc").saves = { wis: 1 };
  const sv = ok(resolveSave(s, { targets: ["Tomas"], ability: "wis", dc: 12, heroic: ["Tomas"] }, faces([4, 20], [14, 20])));
  assert.equal(sv.result.saves[0]!.saved, true);
  assert.match(sv.result.text, /Tomas WIS save 1d20\+1 = \[4\] \+ 1 = 5; Heroic Inspiration rerolls the 4: 14 = 15 vs DC 12: success/);
  const rt = hero();
  Object.assign(c(rt, "pc"), { skills: { Stealth: 5 }, traits: ["Reliable Talent"] });
  const ck = ok(resolveCheck(rt, { who: "Tomas", ability: "dex", skill: "Stealth", dc: 18, heroic: true }, faces([12, 20], [2, 20])));
  assert.equal(ck.result.total, 15);
  assert.match(ck.result.text, /Heroic Inspiration rerolls the 12: 2 \(keep 10\) = 15 vs DC 18/);
  const dy = hero();
  Object.assign(c(dy, "pc"), { hp: 0, dying: true, deathSaves: { success: 0, fail: 0 }, conditions: ["Unconscious"] });
  const ds = ok(resolveDeathSave(dy, { who: "Tomas", heroic: true }, faces([5, 20], [20, 20])));
  assert.deepEqual([ds.result.up, c(ds.scene, "pc").hp], [true, 1]);
});

test("inspire's heroic gives Heroic Inspiration, one at a time; without it a Bard and level are needed", () => {
  const s = scene();
  const g = ok(resolveInspire(s, { target: "Tomas", heroic: true }));
  assert.equal(c(g.scene, "pc").heroic, true);
  assert.match(err(resolveInspire(g.scene, { target: "Tomas", heroic: true })), /has Heroic Inspiration already/);
  assert.match(err(resolveInspire(s, { target: "Tomas" })), /^Name the Bard/);
});

test("a fall: 1d6 Bludgeoning a 10 ft, at most 20d6, and Prone when it took damage", () => {
  const f = ok(resolveDamage(scene(), { targets: ["Orc"], fall: 35 }, faces([2, 6], [2, 6], [2, 6])));
  assert.equal(f.result.text, "A 35-foot fall: 3d6 = [2, 2, 2] = 6 bludgeoning. 6 dealt. Orc 9/15 HP. Orc lands Prone.");
  assert.deepEqual(c(f.scene, "orc").conditions, ["Prone"]);
  assert.match(ok(resolveDamage(scene(), { targets: ["Orc"], fall: 500 }, faces(...Array.from({ length: 20 }, () => [1, 6] as [number, number])))).result.dice, /^20d6/);
  assert.equal(err(resolveDamage(scene(), { targets: ["Orc"], fall: 5 })), "A fall of 5 ft deals no damage (1d6 a 10 ft).");
  assert.equal(err(resolveDamage(scene(), { targets: ["Orc"], fall: 20, damage: [{ dice: "1", type: "fire" }] })), "Give fall or damage, not both.");
});

test("review: Heroic Inspiration isn't spent when no reroll could turn it, nor on a save whose stakes are the same either way", () => {
  const s = hero();
  const hopeless = ok(resolveAttack(s, { attacker: "Tomas", attack: "Rapier", target: "Orc", mode: "disadvantage", heroic: true }, faces([5, 20], [3, 20])));
  assert.equal(c(hopeless.scene, "pc").heroic, true); // the 5 caps it: 10 can't reach AC 13
  assert.match(hopeless.result.text, /Heroic Inspiration can't turn it \(kept\)/);
  const m = hero();
  Object.assign(c(m, "pc"), { saves: { wis: 1 }, immune: ["frightened"] });
  assert.equal(c(ok(resolveSave(m, { targets: ["Tomas"], ability: "wis", dc: 12, conditions: ["Frightened"], heroic: ["Tomas"] }, faces([4, 20]))).scene, "pc").heroic, true);
});
