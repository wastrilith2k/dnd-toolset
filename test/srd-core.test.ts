// Core combat and rest rules, each test from the SRD sentence it holds the code to (docs/srd-audit.md, K1 to K10). Rules paraphrased from the
// System Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0
// (https://creativecommons.org/licenses/by/4.0/legalcode).
import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveAttack } from "../src/attack.ts";
import { resolveCheck } from "../src/checks.ts";
import { seeded } from "../src/dice.ts";
import { resolveCondition, resolveDamage } from "../src/direct.ts";
import { resolveHeal } from "../src/heal.ts";
import { resolveHide } from "../src/hide.ts";
import { resolveEnd } from "../src/lasting.ts";
import { resolveSave } from "../src/saves.ts";
import { startTurn } from "../src/scene.ts";
import { nextTurn } from "../src/turns.ts";
import { resolveGrapple } from "../src/unarmed.ts";
import type { Combatant, Outcome, Scene } from "../src/types.ts";
import { faces, scene } from "./helpers.ts";

const ok = <R>(o: Outcome<R>) => { if ("error" in o) throw new Error(o.error); return o; };
const err = <R>(o: Outcome<R>) => { if (!("error" in o)) throw new Error("expected an error"); return o.error; };
const c = (s: Scene, id: string) => s.combatants.find((x) => x.id === id)!;
const set = (s: Scene, id: string, more: Partial<Combatant>) => { Object.assign(c(s, id), more); return s; };
const conds = (s: Scene, id: string) => c(s, id).conditions ?? [];
const rng = () => seeded(7);
/** Tomas with prof 3, STR +2, DEX +1, WIS +3; the Orc with saves */
const fight = (): Scene => set(set(scene(), "pc", { prof: 3, checks: { str: 2, dex: 1, wis: 3 }, level: 5 }), "orc", { prof: 2, checks: { str: 3 }, saves: { str: 0, dex: 0, con: 0, wis: 0 }, attacksPerAction: 1,
  attacks: [{ name: "Axe", toHit: 5, damage: [{ dice: "1d12", type: "slashing" }] }] });
/** the Orc Grappled by Tomas */
const grappled = () => ok(resolveGrapple(startTurn(fight(), "pc", rng()), { attacker: "pc", target: "orc" }, faces([1, 20]))).scene;
const escape = { who: "orc", ability: "str" as const, skill: "Athletics", ends: "Grappled" };

test("escaping a grapple is an action against the grapple's escape DC", () => {
  const turn = startTurn(grappled(), "orc", rng());
  const won = ok(resolveCheck(turn, { ...escape, dc: 1 }, faces([5, 20])));
  assert.equal(won.result.dc, 13, "the grapple's DC (8 + 2 + 3), not the call's");
  assert.equal(won.result.success, false);
  assert.match(err(resolveAttack(won.scene, { attacker: "orc", attack: "Axe", target: "pc" }, rng())), /action/);
  const attacked = ok(resolveAttack(turn, { attacker: "orc", attack: "Axe", target: "pc" }, faces([2, 20]))).scene;
  assert.match(err(resolveCheck(attacked, escape, rng())), /action/);
  assert.deepEqual(conds(ok(resolveCheck(turn, escape, faces([15, 20]))).scene, "orc"), []);
});

test("escaping takes a creature that can act, on its own turn, with Athletics or Acrobatics", () => {
  const held = startTurn(grappled(), "orc", rng());
  assert.match(err(resolveCheck(ok(resolveCondition(held, { who: "orc", add: ["Stunned"] })).scene, escape, rng())), /Stunned/);
  assert.match(err(resolveCheck(startTurn(grappled(), "pc", rng()), escape, rng())), /own turn/);
  assert.match(err(resolveCheck(held, { ...escape, ability: "wis", skill: "Perception" }, rng())), /Athletics/);
});

test("a grapple the condition tool gives keeps the escape DC it was given", () => {
  const s = ok(resolveCondition(fight(), { who: "orc", add: ["Grappled"], by: "goblin", escape: 15 })).scene;
  assert.equal(ok(resolveCheck(s, escape, faces([5, 20]))).result.dc, 15);
});

test("a hit is a Critical Hit on a Paralyzed target only within 5 ft, and Prone goes by the distance too", () => {
  const spells = (name: string, more: object = {}) => set(fight(), "pc", { attacks: [{ name, toHit: 10, damage: [{ dice: "1d8", type: "fire" }], ...more }] });
  const hit = (s: Scene, target: Partial<Combatant>, more: object = {}) => ok(resolveAttack(set(s, "orc", target), { attacker: "pc", attack: c(s, "pc").attacks![0]!.name, target: "orc", ...more }, () => 0.7)).result; // every d20 15: a hit
  const held = { conditions: ["Paralyzed"], hp: 200, maxHp: 200 };
  assert.doesNotMatch(hit(spells("Fire Bolt", { spell: true }), held).text, /Critical/, "a spell with no ranged flag is not a melee attack");
  assert.match(hit(spells("Shocking Grasp", { spell: true }), held).text, /Critical/);
  assert.match(hit(spells("Longbow", { ranged: true }), held, { within5: true }).text, /Critical/);
  assert.doesNotMatch(hit(spells("Glaive"), held, { within5: false }).text, /Critical/);
  assert.match(hit(spells("Longbow", { ranged: true }), { conditions: ["Prone"] }, { within5: true }).text, /Prone target: Advantage/);
  assert.match(hit(spells("Fire Bolt", { spell: true }), { conditions: ["Prone"] }).text, /at range: Disadvantage/);
});

test("Vex lasts to the end of the attacker's next turn and no longer", () => {
  const s = set(fight(), "pc", { attacks: [{ name: "Rapier", toHit: 20, mod: 3, mastery: "Vex", damage: [{ dice: "1d8+3", type: "piercing" }] }] });
  const vexed = ok(resolveAttack(set(startTurn(s, "pc", rng()), "orc", { hp: 200, maxHp: 200 }), { attacker: "pc", attack: "Rapier", target: "orc" }, faces([10, 20], [3, 8]))).scene;
  const mine = ok(nextTurn(ok(nextTurn(vexed, "orc", rng())).scene, "pc", rng())).scene;
  assert.equal(mine.effects?.some((e) => e.mastery === "Vex"), true, "still there during the next turn");
  assert.equal((ok(nextTurn(mine, "orc", rng())).scene.effects ?? []).some((e) => e.mastery === "Vex"), false);
});

test("at 0 HP any damage is a death save failure, temporary HP's share too, and as much as the HP maximum kills", () => {
  const down = () => set(fight(), "pc", { hp: 0, tempHp: 10, deathSaves: { success: 0, fail: 0 }, dying: true, conditions: ["Unconscious"] });
  const soaked = ok(resolveDamage(down(), { targets: ["pc"], damage: [{ dice: "4", type: "fire" }] }, rng())).scene;
  assert.equal(c(soaked, "pc").deathSaves!.fail, 1);
  assert.equal(c(ok(resolveDamage(down(), { targets: ["pc"], damage: [{ dice: "30", type: "fire" }] }, rng())).scene, "pc").dead, true);
});

test("a healing spell ends the caster's Hidden; a potion doesn't", () => {
  const hidden = () => ok(resolveHide(fight(), { who: "pc" }, faces([19, 20]))).scene;
  assert.deepEqual(conds(hidden(), "pc"), ["Invisible"]);
  assert.deepEqual(conds(ok(resolveHeal(hidden(), { targets: ["orc"], spell: "Cure Wounds", by: "pc" }, rng())).scene, "pc"), []);
  assert.deepEqual(conds(ok(resolveHeal(hidden(), { targets: ["pc"], spell: "Potion of Healing", by: "pc" }, rng())).scene, "pc"), ["Invisible"]);
});

test("Petrified is immune to Poisoned, and ending Unconscious leaves Prone", () => {
  const stone = ok(resolveCondition(fight(), { who: "orc", add: ["Petrified"] })).scene;
  assert.match(ok(resolveCondition(stone, { who: "orc", add: ["Poisoned"] })).result.text, /immune/);
  const out = ok(resolveCondition(fight(), { who: "orc", add: ["Unconscious"] })).scene;
  assert.deepEqual(conds(ok(resolveEnd(out, { who: "orc", what: "Unconscious" })).scene, "orc"), ["Prone"]);
});

test("a Charmed creature can't target its charmer with damage", () => {
  const charmed = ok(resolveCondition(fight(), { who: "orc", add: ["Charmed"], by: "pc" })).scene;
  const blast = { dc: 12, ability: "dex" as const, by: "orc", source: "a breath", damage: [{ dice: "2d6", type: "fire" }] };
  assert.match(err(resolveSave(charmed, { ...blast, targets: ["pc"] }, rng())), /Charmed/);
  ok(resolveSave(charmed, { ...blast, targets: ["goblin"] }, rng()));
  assert.match(err(resolveDamage(charmed, { targets: ["pc"], by: "orc", damage: [{ dice: "1", type: "fire" }] }, rng())), /Charmed/);
  ok(resolveSave(charmed, { targets: ["pc"], dc: 12, ability: "wis", by: "orc", source: "a plea", conditions: ["Frightened"] }, rng()));
});

test("with temporary HP already, the creature chooses which to keep", () => {
  const s = set(fight(), "pc", { tempHp: 10 });
  assert.equal(c(ok(resolveHeal(s, { targets: ["pc"], amount: 4, temp: true }, rng())).scene, "pc").tempHp, 10);
  assert.equal(c(ok(resolveHeal(s, { targets: ["pc"], amount: 4, temp: true, replaceTemp: true }, rng())).scene, "pc").tempHp, 4);
});

test("the Help action stabilizes a dying creature on a DC 10 Wisdom (Medicine) check", () => {
  const s = () => startTurn(set(fight(), "orc", { hp: 0, deathSaves: { success: 1, fail: 2 }, dying: true, conditions: ["Unconscious"] }), "pc", rng());
  const help = { who: "pc", ability: "wis" as const, skill: "Medicine", stabilize: "orc" };
  const done = ok(resolveCheck(s(), help, faces([7, 20])));
  assert.deepEqual([done.result.dc, done.result.success, c(done.scene, "orc").stable], [10, true, true]);
  assert.deepEqual(c(done.scene, "orc").deathSaves, { success: 0, fail: 0 });
  assert.equal(c(ok(resolveCheck(s(), help, faces([6, 20]))).scene, "orc").stable, undefined);
  assert.match(err(resolveCheck(s(), { ...help, stabilize: "goblin" }, rng())), /0 HP/);
  assert.match(err(resolveCheck(s(), { ...help, skill: "Arcana", ability: "int" }, rng())), /Medicine/);
});

// from the review
test("ending the Restrained that a grapple gives is escaping the grapple: its DC, and Athletics or Acrobatics", () => {
  const held = ok(resolveCondition(fight(), { who: "orc", add: ["Grappled", "Restrained"], by: "goblin", escape: 16, source: "Constrict" })).scene;
  const turn = startTurn(held, "orc", rng());
  assert.match(err(resolveCheck(turn, { who: "orc", ability: "int", ends: "Restrained", dc: 2 }, rng())), /Athletics/);
  const tried = ok(resolveCheck(turn, { who: "orc", ability: "str", ends: "Restrained", dc: 1 }, faces([10, 20]))).result;
  assert.deepEqual([tried.dc, tried.success], [16, false]);
});

test("a grapple made by a save keeps its holder and escape DC", () => {
  const s = ok(resolveSave(fight(), { targets: ["orc"], ability: "str", dc: 30, by: "goblin", source: "Constrict", conditions: ["Grappled", "Restrained"], escape: 16 }, rng())).scene;
  assert.deepEqual([s.lasting![0]!.by, s.lasting![0]!.escape], ["goblin", 16]);
  assert.equal(ok(resolveCheck(s, escape, faces([10, 20]))).result.dc, 16);
  assert.match(err(resolveSave(fight(), { targets: ["orc"], ability: "str", dc: 12, source: "a net", conditions: ["Grappled"], escape: 12 }, rng())), /by/);
});

test("damage dealt by a creature that isn't in the scene is refused", () => {
  assert.match(err(resolveDamage(fight(), { targets: ["orc"], by: "nobody", damage: [{ dice: "1", type: "fire" }] }, rng())), /No combatant "nobody"/);
});
