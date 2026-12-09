// Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0
// (https://creativecommons.org/licenses/by/4.0/legalcode).
import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveAttack } from "../src/attack.ts";
import { resolveDamage } from "../src/direct.ts";
import { resolveEffect } from "../src/lasting.ts";
import { resolveRest } from "../src/rest.ts";
import { resolveSave } from "../src/saves.ts";
import { startTurn } from "../src/scene.ts";
import { nextTurn } from "../src/turns.ts";
import type { Outcome, Scene } from "../src/types.ts";
import { faces, scene } from "./helpers.ts";

const ok = <R>(o: Outcome<R>) => { if ("error" in o) throw new Error(o.error); return o; };
const err = <R>(o: Outcome<R>) => { if (!("error" in o)) throw new Error("expected an error"); return o.error; };
const c = (s: Scene, id: string) => s.combatants.find((x) => x.id === id)!;
const fight = (): Scene => {
  const s = scene();
  Object.assign(c(s, "pc"), { level: 9, traits: ["Stunning Strike", "Rage"], focus: { left: 9, max: 9 } /* (C25 review) Stunning Strike expends a Focus Point */, saves: { str: 2, dex: 3, con: 3, wis: 1 } }); // (C25) a feature needs its owner
  c(s, "goblin").saves = { dex: 2, con: 0, wis: -1 };
  c(s, "orc").saves = { str: 3, dex: 1, con: 3, wis: 0 };
  for (const id of ["goblin", "orc"]) c(s, id).attacks = [{ name: "Scimitar", toHit: 4, damage: [{ dice: "1d6+2", type: "slashing" }] }];
  return s;
};

test("Stunning Strike: a failure is Stunned to the start of the Monk's next turn; a success gives the next attack on it Advantage; not a spell", () => {
  const s = fight();
  c(s, "orc").traits = ["Magic Resistance"];
  const fail = ok(resolveSave(s, { targets: ["Orc"], dc: 14, source: "Stunning Strike", by: "Tomas" }, faces([2, 20])));
  assert.deepEqual(c(fail.scene, "orc").conditions, ["Stunned"]);
  assert.equal(fail.result.saves[0]!.d20.length, 1); // no Magic Resistance: not a spell
  assert.equal(c(ok(nextTurn(fail.scene, "pc", faces())).scene, "orc").conditions, undefined);
  const win = ok(resolveSave(s, { targets: ["Orc"], dc: 14, source: "Stunning Strike", by: "Tomas" }, faces([15, 20])));
  assert.match(win.result.text, /Orc's Speed is halved, and the next attack roll against it has Advantage, until the start of Tomas's next turn\.$/);
  assert.deepEqual(ok(resolveAttack(win.scene, { attacker: "Goblin", attack: "Scimitar", target: "Orc" }, faces([2, 20], [3, 20]))).result.d20, [2, 3]); // an ally's
  assert.equal(ok(nextTurn(win.scene, "pc", faces())).scene.lasting, undefined);
  assert.equal(err(resolveSave(s, { targets: ["Orc"], dc: 14, source: "Stunning Strike", by: "Tomas", level: 1 })), "Stunning Strike is a feature: it takes no slot.");
  // (C25 review) with no user it was free (no owner, no hit, no Focus Point): refused
  assert.equal(err(resolveSave(s, { targets: ["Orc"], dc: 14, source: "Stunning Strike" }, faces([2, 20]))), "Stunning Strike needs by: who uses it.");
});

test("Sleep: Incapacitated, then a failed save at the end of its turn is Unconscious with no more saves; a success wakes it; an elf never sleeps", () => {
  const s = fight();
  c(s, "orc").traits = ["Trance"];
  const r = ok(resolveSave(s, { targets: ["Goblin", "Orc"], dc: 13, source: "Sleep", by: "Tomas" }, faces([3, 20])));
  assert.deepEqual(c(r.scene, "goblin").conditions, ["Incapacitated"]);
  assert.match(r.result.text, /Orc WIS save vs DC 13: succeeds automatically \(Sleep: it doesn't sleep\)/);
  assert.equal(c(r.scene, "pc").concentrating, "Sleep");
  const t1 = ok(nextTurn(startTurn(r.scene, "goblin"), "orc", faces([4, 20])));
  assert.match(t1.result.text, /Sleep: Goblin WIS save 1d20-1 = \[4\] - 1 = 3 vs DC 13: fail\. Goblin is Unconscious\./);
  assert.deepEqual(c(t1.scene, "goblin").conditions, ["Unconscious"]);
  assert.doesNotMatch(ok(nextTurn(startTurn(t1.scene, "goblin"), "orc", faces())).result.text, /WIS save/); // no more saves
  const woke = ok(resolveDamage(t1.scene, { targets: ["Goblin"], damage: [{ dice: "1", type: "fire" }] }));
  assert.deepEqual(c(woke.scene, "goblin").conditions, ["Prone"]); // Unconscious ends, Prone stays
  const saved = ok(nextTurn(startTurn(r.scene, "goblin"), "orc", faces([18, 20])));
  assert.equal(c(saved.scene, "goblin").conditions, undefined);
});

test("Slow: AC -2, DEX saves -2, no reactions, one attack an Attack action, a WIS save at the end of each of its turns", () => {
  const s = fight();
  c(s, "orc").attacksPerAction = 2;
  const slow = ok(resolveEffect(s, { caster: "Tomas", name: "Slow", targets: ["Orc"], dc: 15 }, faces([3, 20])));
  assert.match(slow.result.text, /Slow on Orc: AC -2; -2 on DEX saves; .*no reactions; one attack an Attack action; half Speed; a spell it casts with a Somatic component fails 25% of the time [^;]*; concentration\./);
  assert.equal(ok(resolveAttack(slow.scene, { attacker: "Tomas", attack: "Rapier", target: "Orc" }, faces([5, 20]))).result.ac, 11);
  assert.match(ok(resolveSave(slow.scene, { targets: ["Orc"], ability: "dex", dc: 10 }, faces([10, 20]))).result.text, /Orc DEX save 1d20-1 = \[10\] - 1 = 9 vs DC 10 \(Slow: -2\): fail/);
  const pcTurn = startTurn(slow.scene, "pc");
  assert.equal(err(resolveAttack(pcTurn, { attacker: "Orc", attack: "Scimitar", target: "Tomas", reaction: true })), "Orc can't take reactions (Slow).");
  const its = startTurn(slow.scene, "orc");
  const one = ok(resolveAttack(its, { attacker: "Orc", attack: "Scimitar", target: "Tomas" }, faces([1, 20])));
  assert.match(one.result.text, /Attack 1 of 1\./);
  assert.match(err(resolveAttack(one.scene, { attacker: "Orc", attack: "Scimitar", target: "Tomas" })), /has made its 1 attack/);
  assert.match(ok(nextTurn(its, "pc", faces([20, 20]))).result.text, /Slow ends on Orc/);
});

test("Indomitable: a failed save rerolled with the Fighter's level added, while it has a use", () => {
  const s = fight();
  c(s, "pc").indomitable = 1;
  const r = ok(resolveSave(s, { targets: ["Tomas"], ability: "wis", dc: 15, conditions: ["Frightened"], indomitable: ["Tomas"] }, faces([3, 20], [6, 20])));
  assert.match(r.result.text, /Tomas WIS save 1d20\+1 = \[3\] \+ 1 = 4 vs DC 15: fail; Indomitable \(\+9, 0 left\): 1d20\+10 = \[6\] \+ 10 = 16, success\./);
  assert.equal(r.result.saves[0]!.saved, true);
  assert.equal(ok(resolveSave(r.scene, { targets: ["Tomas"], ability: "wis", dc: 15, conditions: ["Frightened"], indomitable: ["Tomas"] }, faces([3, 20]))).result.saves[0]!.saved, false);
  const moot = fight();
  Object.assign(c(moot, "pc"), { indomitable: 1, immune: ["frightened"] });
  const kept = ok(resolveSave(moot, { targets: ["Tomas"], ability: "wis", dc: 15, conditions: ["Frightened"], indomitable: ["Tomas"] }, faces([3, 20])));
  assert.equal(c(kept.scene, "pc").indomitable, 1); // its stakes (Frightened) can't land: not spent
});

test("Relentless Rage: a raging creature dropped to 0 makes a CON save, DC 10 then 15, and stays up at twice its level; a rest resets it", () => {
  const s = fight();
  Object.assign(c(s, "pc"), { traits: ["Relentless Rage", "Rage"], deathSaves: { success: 0, fail: 0 }, hp: 5 });
  const raging = ok(resolveEffect(s, { caster: "Tomas", name: "Rage" })).scene; // (C22) its level is the sheet's 9: a typed 11 is refused
  const one = ok(resolveDamage(raging, { targets: ["Tomas"], damage: [{ dice: "6", type: "fire" }] }, faces([7, 20])));
  assert.equal(c(one.scene, "pc").hp, 18);
  assert.match(one.result.text, /Relentless Rage: Tomas CON save 1d20\+3 = \[7\] \+ 3 = 10 vs DC 10: success, Tomas stays up at 18 HP\./);
  c(one.scene, "pc").hp = 5;
  const two = ok(resolveDamage(one.scene, { targets: ["Tomas"], damage: [{ dice: "6", type: "fire" }] }, faces([11, 20])));
  assert.match(two.result.text, /vs DC 15: fail\./);
  assert.equal(c(two.scene, "pc").dying, true);
  const rested = ok(resolveRest(one.scene, { kind: "short", who: ["Tomas"] }));
  assert.equal(c(rested.scene, "pc").relentless, undefined);
  assert.doesNotMatch(ok(resolveDamage(raging, { targets: ["Tomas"], damage: [{ dice: "40", type: "fire" }] })).result.text, /Relentless/); // killed outright
});

test("review: a successful Stunning Strike keeps an earlier failure's Stunned to its end; Sleep's damage leaves a dropped creature Unconscious; Relentless Rage needs an active Rage; Slow stops a flee", async () => {
  const s = startTurn(fight(), "pc");
  s.turn!.hitters = ["pc:orc"]; // (C25) Stunning Strike follows a hit
  const fail = ok(resolveSave(s, { targets: ["Orc"], dc: 14, source: "Stunning Strike", by: "Tomas" }, faces([2, 20])));
  delete fail.scene.turn!.stunned; // (C25 review: once a turn, now that Tomas has the Focus pool it needs; this test is about the two effects meeting)
  const win = ok(resolveSave(fail.scene, { targets: ["Orc"], dc: 14, source: "Stunning Strike", by: "Tomas" }, faces([18, 20])));
  const later = ok(nextTurn(ok(nextTurn(win.scene, "orc", faces())).scene, "pc", faces()));
  assert.equal(c(later.scene, "orc").conditions, undefined);
  const g = fight();
  c(g, "goblin").deathSaves = { success: 0, fail: 0 };
  const slept = ok(resolveSave(g, { targets: ["Goblin"], dc: 13, source: "Sleep", by: "Tomas" }, faces([3, 20])));
  const out = ok(nextTurn(startTurn(slept.scene, "goblin"), "orc", faces([4, 20])));
  const burnt = ok(resolveDamage(out.scene, { targets: ["Goblin"], damage: [{ dice: "9", type: "fire" }] }));
  assert.equal(c(burnt.scene, "goblin").dying, true);
  assert.deepEqual(c(burnt.scene, "goblin").conditions, ["Unconscious"]);
  const r = fight();
  Object.assign(c(r, "pc"), { traits: ["Relentless Rage", "Rage"], deathSaves: { success: 0, fail: 0 }, hp: 5 });
  const raging = ok(resolveEffect(r, { caster: "Tomas", name: "Rage" })).scene; // (C22) its level is the sheet's 9: a typed 11 is refused
  c(raging, "pc").conditions = ["Stunned"];
  assert.doesNotMatch(ok(resolveDamage(raging, { targets: ["Tomas"], damage: [{ dice: "6", type: "fire" }] }, faces())).result.text, /Relentless Rage/);
  const slow = ok(resolveEffect(fight(), { caster: "Tomas", name: "Slow", targets: ["Orc"], dc: 15 }, faces([3, 20]))).scene;
  const dw = ok(resolveSave(slow, { targets: ["Orc"], dc: 13, source: "Dissonant Whispers", by: "Tomas" }, faces(...Array.from({ length: 3 }, () => [1, 6] as [number, number]), [2, 20])));
  assert.match(dw.result.text, /Orc has no reaction to flee with\./);
});
