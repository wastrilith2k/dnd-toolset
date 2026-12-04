// Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0
// (https://creativecommons.org/licenses/by/4.0/legalcode).
import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveAttack } from "../src/attack.ts";
import { resolveCheck } from "../src/checks.ts";
import { startTurn } from "../src/scene.ts";
import { dndTools } from "../src/tools.ts";
import { resolveGrapple } from "../src/unarmed.ts";
import type { Outcome, Scene } from "../src/types.ts";
import { faces, memory, scene } from "./helpers.ts";

const ok = <R>(o: Outcome<R>) => { if ("error" in o) throw new Error(o.error); return o; };
const err = <R>(o: Outcome<R>) => { if (!("error" in o)) throw new Error("expected an error"); return o.error; };
const c = (s: Scene, id: string) => s.combatants.find((x) => x.id === id)!;
/** Tomas STR +3, Proficiency +2 (DC 13), Medium; the Goblin STR -1 DEX +2; the Orc STR +3 DEX +1, with a Scimitar */
const grappling = (): Scene => {
  const s = scene();
  Object.assign(c(s, "pc"), { checks: { str: 3, dex: 1 }, prof: 2, size: "Medium" });
  c(s, "goblin").saves = { str: -1, dex: 2 };
  c(s, "goblin").checks = { dex: 2 };
  c(s, "goblin").attacks = [{ name: "Scimitar", toHit: 4, damage: [{ dice: "1d6+2", type: "slashing" }] }];
  c(s, "orc").saves = { str: 3, dex: 1 };
  return s;
};

test("grapple: the target's better save (DEX) against 8 + STR + prof; a failure is Grappled by the attacker, with its escape DC", () => {
  const g = ok(resolveGrapple(grappling(), { attacker: "Tomas", target: "Goblin" }, faces([5, 20])));
  assert.deepEqual([g.result.dc, g.result.ability, g.result.saved], [13, "dex", false]);
  assert.equal(g.result.text, "Tomas tries to grapple Goblin: Goblin DEX save 1d20+2 = [5] + 2 = 7 vs DC 13: fail. Goblin is Grappled (by Tomas). " +
    "Escape DC 13: a STR (Athletics) or DEX (Acrobatics) check as an action (check with ends: \"Grappled\").");
  assert.deepEqual(c(g.scene, "goblin").conditions, ["Grappled"]);
  assert.match(ok(resolveAttack(g.scene, { attacker: "Goblin", attack: "Scimitar", target: "Orc" }, faces([15, 20], [2, 20]))).result.text, /Grappled: Disadvantage/);
  assert.equal(err(resolveGrapple(g.scene, { attacker: "Tomas", target: "Goblin" })), "Goblin is already Grappled by Tomas.");
  const out = ok(resolveCheck(g.scene, { who: "Goblin", ability: "dex", skill: "Acrobatics", dc: 13, ends: "Grappled" }, faces([12, 20])));
  assert.equal(c(out.scene, "goblin").conditions, undefined);
  const saved = ok(resolveGrapple(grappling(), { attacker: "Tomas", target: "Goblin" }, faces([11, 20])));
  assert.equal(c(saved.scene, "goblin").conditions, undefined);
});

test("shove: Prone or a 5 ft push on a failure (the Orc's better save is STR); a Prone target can't be knocked Prone again", () => {
  const p = ok(resolveGrapple(grappling(), { attacker: "Tomas", target: "Orc", shove: "prone" }, faces([4, 20])));
  assert.equal(p.result.ability, "str");
  assert.deepEqual(c(p.scene, "orc").conditions, ["Prone"]);
  assert.equal(err(resolveGrapple(p.scene, { attacker: "Tomas", target: "Orc", shove: "prone" })), "Orc is already Prone.");
  const push = ok(resolveGrapple(grappling(), { attacker: "Tomas", target: "Orc", shove: "push" }, faces([4, 20])));
  assert.match(push.result.text, /Orc is pushed 5 ft away from Tomas\.$/);
  assert.equal(c(push.scene, "orc").conditions, undefined);
});

test("refused: a target more than one size larger, no STR or prof, its own turn not the attacker's, itself; a player's pick and d20 for the target", () => {
  const s = grappling();
  c(s, "orc").size = "Huge";
  assert.equal(err(resolveGrapple(s, { attacker: "Tomas", target: "Orc" })), "Orc is Huge: more than one size larger than Tomas (Medium).");
  c(s, "orc").size = "Large";
  assert.ok(!("error" in resolveGrapple(s, { attacker: "Tomas", target: "Orc" }, faces([20, 20]))));
  const weak = grappling();
  delete c(weak, "pc").prof;
  assert.match(err(resolveGrapple(weak, { attacker: "Tomas", target: "Orc" })), /has no prof in the scene/);
  assert.equal(err(resolveGrapple(startTurn(grappling(), "orc"), { attacker: "Tomas", target: "Orc" })), "It's not Tomas's turn: a grapple is made on its own turn.");
  assert.equal(err(resolveGrapple(grappling(), { attacker: "Tomas", target: "pc" })), "Tomas can't grapple itself.");
  const own = ok(resolveGrapple(grappling(), { attacker: "Tomas", target: "Goblin", ability: "str", d20: [16] }));
  assert.deepEqual([own.result.ability, own.result.total, own.result.saved], ["str", 15, true]);
});

test("one of the Attack action's attacks on a tracked turn; Martial Arts uses DEX for the DC when it's better", () => {
  const s = grappling();
  c(s, "pc").attacksPerAction = 2;
  const g = ok(resolveGrapple(startTurn(s, "pc"), { attacker: "Tomas", target: "Goblin" }, faces([20, 20])));
  assert.match(g.result.text, / Attack 1 of 2\.$/);
  const r = ok(resolveAttack(g.scene, { attacker: "Tomas", attack: "Rapier", target: "Orc" }, faces([1, 20])));
  assert.match(r.result.text, / Attack 2 of 2\./);
  assert.match(err(resolveGrapple(r.scene, { attacker: "Tomas", target: "Orc" })), /has made its 2 attacks for its Attack action this turn/);
  const monk = grappling();
  Object.assign(c(monk, "pc"), { checks: { str: 0, dex: 4 }, traits: ["Martial Arts"] });
  assert.equal(ok(resolveGrapple(monk, { attacker: "Tomas", target: "Goblin" }, faces([20, 20]))).result.dc, 14);
});

test("the grapple and shove tools through a Session", async () => {
  const m = memory(grappling(), faces([2, 20]));
  const tools = dndTools(() => m.session);
  const out = await tools.shove.execute({ attacker: "Tomas", target: "Orc", prone: true }, undefined);
  assert.ok(!("error" in out));
  assert.deepEqual(c(m.scene, "orc").conditions, ["Prone"]);
  assert.deepEqual(await tools.grapple.execute({ attacker: "Tomas", target: "Nobody" }, undefined), { error: `No combatant "Nobody". In the scene: Tomas, Goblin, Orc.` });
  assert.equal(m.saves, 1);
});

test("review: Slow limits a grapple to the one attack; a grapple clears the last hit (no smite on it); Charmed bars grappling the charmer", async () => {
  const { resolveEffect } = await import("../src/lasting.ts");
  const { resolveSmite } = await import("../src/smite.ts");
  const { resolveCondition } = await import("../src/direct.ts");
  const s = grappling();
  c(s, "pc").attacksPerAction = 2;
  c(s, "orc").saves = { str: 3, dex: 1, wis: 0 };
  const slowed = ok(resolveEffect(s, { caster: "Orc", name: "Slow", targets: ["Tomas"], dc: 20 }, faces([1, 20]))).scene;
  const one = ok(resolveAttack(startTurn(slowed, "pc"), { attacker: "Tomas", attack: "Rapier", target: "Orc" }, faces([1, 20])));
  assert.match(err(resolveGrapple(one.scene, { attacker: "Tomas", target: "Goblin" })), /has made its 1 attack/);
  const twice = grappling();
  c(twice, "pc").attacksPerAction = 2; // (C20) the grapple after a hit is a second attack: the sheet's to give
  const hit = ok(resolveAttack(startTurn(twice, "pc"), { attacker: "Tomas", attack: "Rapier", target: "Orc" }, faces([15, 20], [1, 8])));
  const grab = ok(resolveGrapple(hit.scene, { attacker: "Tomas", target: "Goblin" }, faces([20, 20])));
  assert.match(err(resolveSmite(grab.scene, { caster: "Tomas", spell: "Divine Smite", level: 1 })), /last attack this turn wasn't one/);
  const charmed = ok(resolveCondition(grappling(), { who: "Tomas", add: ["Charmed"], by: "Goblin" })).scene;
  assert.equal(err(resolveGrapple(charmed, { attacker: "Tomas", target: "Goblin" })), "Tomas is Charmed by Goblin: it can't attack it.");
});
