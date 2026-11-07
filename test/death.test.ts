// Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0
// (https://creativecommons.org/licenses/by/4.0/legalcode).
import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveAttack } from "../src/attack.ts";
import { resolveDeathSave } from "../src/death.ts";
import { resolveHeal } from "../src/heal.ts";
import { resolveEffect } from "../src/lasting.ts";
import { resolveSave } from "../src/saves.ts";
import { dndTools } from "../src/tools.ts";
import { nextTurn } from "../src/turns.ts";
import type { Outcome, Scene } from "../src/types.ts";
import { faces, memory, scene } from "./helpers.ts";

const ok = <R>(o: Outcome<R>) => { if ("error" in o) throw new Error(o.error); return o; };
const c = (s: Scene, id: string) => s.combatants.find((x) => x.id === id)!;
/** Tomas makes death saves (12 HP left of 30); the Orc has a Greataxe */
const fight = (): Scene => {
  const s = scene();
  Object.assign(c(s, "pc"), { hp: 12, deathSaves: { success: 0, fail: 0 }, saves: { str: 0, dex: 3, con: 1, int: 2, wis: 1, cha: 5 } });
  c(s, "orc").attacks = [{ name: "Greataxe", toHit: 5, damage: [{ dice: "1d12+3", type: "slashing" }], mod: 3 }];
  return s;
};
const axe = { attacker: "orc", attack: "Greataxe", target: "pc" };
/** Tomas at 0 HP, dying */
const down = () => ok(resolveAttack(fight(), axe, faces([15, 20], [12, 12]))).scene;

test("dropping to 0 HP: Unconscious and dying; the damage left over reaching the HP maximum kills outright", () => {
  const r = ok(resolveAttack(fight(), axe, faces([15, 20], [12, 12])));
  assert.match(r.result.text, /Tomas 0\/30 HP, down\. Tomas is Unconscious and dying: a death save at the start of each of its turns\.$/);
  assert.deepEqual([c(r.scene, "pc").dying, c(r.scene, "pc").conditions, c(r.scene, "pc").deathSaves], [true, ["Unconscious"], { success: 0, fail: 0 }]);
  const s = fight();
  c(s, "orc").attacks![0]!.damage = [{ dice: "42", type: "slashing" }]; // 42 - 12 = 30: the maximum
  const dead = ok(resolveAttack(s, axe, faces([15, 20])));
  assert.equal(c(dead.scene, "pc").dead, true);
  assert.match(dead.result.text, /Tomas dies: the damage left over reaches its HP maximum\.$/);
  c(s, "orc").attacks![0]!.damage = [{ dice: "41", type: "slashing" }];
  assert.equal(c(ok(resolveAttack(s, axe, faces([15, 20]))).scene, "pc").dying, true, "29 left over: dying");
  c(s, "pc").tempHp = 5;
  c(s, "orc").attacks![0]!.damage = [{ dice: "46", type: "slashing" }]; // 5 temp, 12 HP: 29 left over
  assert.equal(c(ok(resolveAttack(s, axe, faces([15, 20]))).scene, "pc").dead, undefined, "temp HP soak first");
});

test("damage while dying: a failure, two from a critical hit (Unconscious: a melee hit is one); three kill; a dead creature can't be attacked", () => {
  const one = ok(resolveSave(down(), { targets: ["Tomas"], ability: "dex", dc: 10, damage: [{ dice: "1d4", type: "fire" }] }, faces([2, 4])));
  assert.match(one.result.text, /Tomas: death save failure 0 → 1\.$/);
  const crit = ok(resolveAttack(one.scene, axe, faces([5, 20], [12, 20], [1, 12], [1, 12])));
  assert.equal(crit.result.crit, true);
  assert.match(crit.result.text, /Tomas: death save failures 1 → 3\. Tomas dies\.$/);
  assert.deepEqual([c(crit.scene, "pc").dead, c(crit.scene, "pc").dying], [true, undefined]);
  assert.deepEqual(resolveAttack(crit.scene, axe, faces()), { error: "Tomas is dead: choose another target." });
});

test("death saves: 10 or higher a success, below a failure, a natural 1 two, a natural 20 1 HP back; three successes: Stable; three failures: dead", () => {
  const s = down();
  const a = ok(resolveDeathSave(s, { who: "Tomas" }, faces([10, 20])));
  assert.equal(a.result.text, "Tomas's death save: 1d20 = [10] = 10, a success. Death saves: 1 success, 0 failures.");
  const b = ok(resolveDeathSave(a.scene, { who: "Tomas", d20: [9] }, faces()));
  assert.deepEqual(b.result.deathSaves, { success: 1, fail: 1 });
  const n1 = ok(resolveDeathSave(b.scene, { who: "Tomas" }, faces([1, 20])));
  assert.deepEqual([n1.result.dead, c(n1.scene, "pc").dead], [true, true]);
  assert.match(n1.result.text, /a natural 1: two failures\. Tomas dies\.$/);
  const up = ok(resolveDeathSave(s, { who: "Tomas" }, faces([20, 20])));
  assert.deepEqual([c(up.scene, "pc").hp, c(up.scene, "pc").dying, c(up.scene, "pc").conditions, up.result.up], [1, undefined, ["Prone"], true], "awake, still Prone");
  let st = s;
  for (const f of [12, 15, 18]) st = ok(resolveDeathSave(st, { who: "Tomas" }, faces([f, 20]))).scene;
  assert.deepEqual([c(st, "pc").stable, c(st, "pc").deathSaves], [true, { success: 0, fail: 0 }]);
  assert.deepEqual(resolveDeathSave(st, { who: "Tomas" }, faces()), { error: "Tomas is Stable: no death saves until it takes damage." });
  const hurt = ok(resolveSave(st, { targets: ["Tomas"], ability: "dex", dc: 10, damage: [{ dice: "1", type: "fire" }] }, faces()));
  assert.deepEqual([c(hurt.scene, "pc").stable, c(hurt.scene, "pc").deathSaves], [undefined, { success: 0, fail: 1 }], "damaged: dying again");
  assert.deepEqual(resolveDeathSave(fight(), { who: "Tomas" }, faces()), { error: "Tomas has 12 HP: no death save." });
});

test("a death save is a saving throw: Bless's d4 and Exhaustion count; the turn says when one is due", () => {
  const s = ok(resolveEffect(down(), { caster: "Orc", name: "Bless", targets: ["Tomas"] }, faces())).scene;
  c(s, "pc").exhaustion = 1;
  const r = ok(resolveDeathSave(s, { who: "Tomas" }, faces([9, 20], [3, 4])));
  assert.equal(r.result.text, "Tomas's death save: 1d20+1d4-2 = [9] + [3] - 2 = 10 (Bless +1d4; Exhaustion 1: -2), a success. Death saves: 1 success, 0 failures.");
  assert.match(ok(nextTurn(down(), "pc")).result.text, /Tomas is dying: its death save is due \(death_save\)\.$/);
});

test("a creature that makes no death saves is out at 0 HP, as before", () => {
  const r = ok(resolveAttack(fight(), { attacker: "pc", attack: "Rapier", target: "goblin" }, faces([15, 20], [8, 8])));
  assert.match(r.result.text, /Goblin 0\/7 HP, down\.$/);
  assert.equal(c(r.scene, "goblin").dying, undefined);
  assert.deepEqual(resolveHeal(r.scene, { targets: ["Goblin"], amount: 5 }, faces()), { error: "Goblin is at 0 HP and makes no death saves: it's out." });
});

test("heal: a spell's dice at its level plus the caster's modifier, rolled once for all; never past the maximum; a dying creature wakes", () => {
  const s = down();
  c(s, "orc").hp = 10;
  const cw = ok(resolveHeal(s, { targets: ["Tomas"], spell: "Cure Wounds", level: 2, mod: 3 }, faces([1, 8], [2, 8], [3, 8], [4, 8])));
  assert.equal(cw.result.text, "Cure Wounds: 4d8+3 = [1, 2, 3, 4] + 3 = 13. Tomas regains 13 HP: 13/30, and wakes.");
  assert.deepEqual([c(cw.scene, "pc").dying, c(cw.scene, "pc").conditions, cw.result.healed[0]!.up], [undefined, ["Prone"], true]);
  const mass = ok(resolveHeal(cw.scene, { targets: ["Tomas", "Orc"], spell: "mass healing word", level: 3, mod: 3 }, faces([4, 4], [4, 4])));
  assert.deepEqual(mass.result.healed.map((h) => [h.target, h.amount, h.hp]), [["Tomas", 11, 24], ["Orc", 5, 15]]);
  assert.match(ok(resolveHeal(s, { targets: ["Tomas"], spell: "Healing Word" }, faces([1, 4], [1, 4]))).result.text, /^Healing Word: 2d4 = \[1, 1\] = 2 \(no mod given: \+0\)\./);
  assert.deepEqual(resolveHeal(s, { targets: ["Tomas", "Orc"], spell: "Cure Wounds", mod: 3 }, faces()), { error: "Cure Wounds heals up to 1 creature." });
  assert.deepEqual(resolveHeal(s, { targets: ["Tomas"], spell: "Mass Cure Wounds", level: 4 }, faces()), { error: "Mass Cure Wounds takes a level 5 or higher slot." });
});

test("heal: Heal's 70 (+10 a level) and its ends; a potion; dice; an amount; temporary HP keep the higher", () => {
  const s = fight();
  c(s, "pc").conditions = ["Poisoned", "Prone"];
  const big = ok(resolveHeal(s, { targets: ["Tomas"], spell: "Heal", level: 7 }, faces()));
  assert.equal(big.result.text, "Heal: 80. Tomas regains 18 HP: 30/30. Tomas is no longer Poisoned.");
  assert.deepEqual(c(big.scene, "pc").conditions, ["Prone"]);
  assert.equal(ok(resolveHeal(s, { targets: ["Tomas"], spell: "Potion of Healing" }, faces([2, 4], [3, 4]))).result.rolled, 7);
  assert.equal(ok(resolveHeal(s, { targets: ["Tomas"], dice: "1d10+5", source: "Second Wind" }, faces([4, 10]))).result.text, "Second Wind: 1d10+5 = [4] + 5 = 9. Tomas regains 9 HP: 21/30.");
  assert.equal(c(ok(resolveHeal(s, { targets: ["Tomas"], amount: 5, source: "Lay on Hands" }, faces())).scene, "pc").hp, 17);
  const fl = ok(resolveHeal(s, { targets: ["Tomas"], spell: "False Life", level: 2 }, faces([1, 4], [1, 4])));
  assert.equal(fl.result.text, "False Life: 2d4+9 = [1, 1] + 9 = 11. Tomas has 11 temporary HP.");
  c(s, "pc").tempHp = 12;
  assert.match(ok(resolveHeal(s, { targets: ["Tomas"], dice: "1d4", temp: true }, faces([4, 4]))).result.text, /Tomas keeps its 12 temporary HP \(more than 4\)\.$/);
  assert.deepEqual(resolveHeal(s, { targets: ["Tomas"], dice: "1d4", amount: 3 }, faces()), { error: "Give one of spell (a healing spell or potion), dice or amount." });
  assert.match((resolveHeal(s, { targets: ["Tomas"], dice: "lots" }, faces()) as { error: string }).error, /^Bad dice expression: lots/);
  const dead = fight();
  c(dead, "pc").dead = true;
  assert.deepEqual(resolveHeal(dead, { targets: ["Tomas"], amount: 5 }, faces()), { error: "Tomas is dead: healing can't reach it." });
});

test("the death_save and heal tools through a Session", async () => {
  const m = memory(down(), faces([12, 20], [4, 8], [4, 8])), tools = dndTools(() => m.session);
  const d = await tools.death_save.execute({ who: "Tomas" }, undefined);
  assert.ok(!("error" in d) && d.deathSaves.success === 1);
  const h = await tools.heal.execute({ targets: ["Tomas"], spell: "Cure Wounds", mod: 2 }, undefined);
  assert.ok(!("error" in h) && h.healed[0]!.hp === 10);
  assert.equal(m.saves, 2);
  assert.ok("error" in (await tools.death_save.execute({ who: "Tomas" }, undefined)));
  assert.equal(m.saves, 2);
  for (const t of [tools.death_save, tools.heal]) assert.ok(/never roll/i.test(t.description));
});

test("review: Exhaustion 6 kills (concentration ends, no more acts or turns); one death save a turn; a tally without dying still counts as in the fight", async () => {
  const { resolveCondition } = await import("../src/direct.ts");
  const s = ok(resolveEffect(fight(), { caster: "Tomas", name: "Bless" }, faces())).scene;
  c(s, "pc").exhaustion = 5;
  const x = ok(resolveCondition(s, { who: "Tomas", add: ["Exhaustion"] }));
  assert.match(x.result.text, /Tomas gains a level of Exhaustion \(6: it dies\)\. Tomas's concentration on Bless ends \(dead\)\.$/);
  assert.deepEqual([c(x.scene, "pc").dead, c(x.scene, "pc").hp, x.scene.lasting], [true, 0, undefined]);
  assert.deepEqual(resolveAttack(x.scene, { attacker: "pc", attack: "Rapier", target: "orc" }, faces()), { error: "Tomas is Dead: it can't attack." });
  assert.deepEqual(nextTurn(x.scene, "pc"), { error: "Tomas is dead: it takes no turns." });
  const mine = ok(nextTurn(down(), "pc")).scene;
  const one = ok(resolveDeathSave(mine, { who: "Tomas" }, faces([12, 20]))).scene;
  assert.deepEqual(resolveDeathSave(one, { who: "Tomas" }, faces()), { error: "Tomas has made its death save this turn." });
  const t = fight();
  Object.assign(c(t, "pc"), { hp: 0 }); // the app's tally, no dying flag
  assert.match(ok(resolveSave(t, { targets: ["Tomas"], ability: "dex", dc: 10, damage: [{ dice: "1", type: "fire" }] }, faces([2, 20]))).result.text, /death save failure 0 → 1/);
});

test("review: a named turn at or above the last in the order starts a new round; heal refuses temp HP from a healing spell and a blank spell", () => {
  let s = scene();
  s.order = ["orc", "pc", "goblin"];
  s.round = 1;
  for (const a of ["orc", "pc", "goblin"]) s = ok(nextTurn(s, a)).scene;
  const r = ok(nextTurn(s, "Orc"));
  assert.deepEqual([r.result.round, r.result.text], [2, "Round 2. Orc's turn."]);
  assert.deepEqual(resolveHeal(fight(), { targets: ["Tomas"], spell: "Cure Wounds", temp: true }, faces()), { error: "Cure Wounds heals: it gives no temporary HP." });
  assert.deepEqual(resolveHeal(fight(), { targets: ["Tomas"], spell: " " }, faces()), { error: "Give one of spell (a healing spell or potion), dice or amount." });
});
