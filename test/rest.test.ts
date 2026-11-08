// Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0
// (https://creativecommons.org/licenses/by/4.0/legalcode).
import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveAttack } from "../src/attack.ts";
import { resolveHide } from "../src/hide.ts";
import { resolveEnd } from "../src/lasting.ts";
import { resolveRest } from "../src/rest.ts";
import { startTurn } from "../src/scene.ts";
import { dndTools } from "../src/tools.ts";
import type { Outcome, Scene } from "../src/types.ts";
import { faces, memory, scene } from "./helpers.ts";

const ok = <R>(o: Outcome<R>) => { if ("error" in o) throw new Error(o.error); return o; };
const err = <R>(o: Outcome<R>) => { if (!("error" in o)) throw new Error("expected an error"); return o.error; };
const c = (s: Scene, id: string) => s.combatants.find((x) => x.id === id)!;
/** Tomas at 10/30 HP, CON +2, 3 of 5 d8 Hit Point Dice left, Stealth +7 */
const tired = (): Scene => {
  const s = scene();
  Object.assign(c(s, "pc"), { hp: 10, checks: { con: 2, dex: 3 }, skills: { Stealth: 7 }, hitDice: [{ die: 8, left: 3, max: 5 }] });
  return s;
};

test("Short Rest: each Hit Point Die spent heals its roll + CON, at least 1", () => {
  const r = ok(resolveRest(tired(), { kind: "short", who: ["Tomas"], spend: [{ who: "Tomas", count: 2 }] }, faces([5, 8], [1, 8])));
  assert.equal(r.result.text, "Short Rest. Tomas spends 2 Hit Point Dice: d8 5+2, d8 1+2 = 10. Tomas 20/30 HP (1/5 d8 left).");
  assert.deepEqual(r.result.rested, [{ who: "Tomas", hp: 20, healed: 10, hitDice: "1/5 d8" }]);
  const weak = tired();
  c(weak, "pc").checks!.con = -2;
  assert.match(ok(resolveRest(weak, { kind: "short", who: ["Tomas"], spend: [{ who: "Tomas", count: 1 }] }, faces([1, 8]))).result.text, /d8 1-2 \(at least 1\) = 1\. Tomas 11\/30 HP/);
  const multi = tired();
  c(multi, "pc").hitDice = [{ die: 6, left: 2, max: 3 }, { die: 10, left: 1, max: 2 }];
  const m = ok(resolveRest(multi, { kind: "short", who: ["Tomas"], spend: [{ who: "Tomas", count: 2 }] }, faces([4, 10], [3, 6])));
  assert.match(m.result.text, /d10 4\+2, d6 3\+2 = 11\. Tomas 21\/30 HP \(1\/3 d6, 0\/2 d10 left\)\.$/);
  assert.equal(c(ok(resolveRest(multi, { kind: "short", who: ["Tomas"], spend: [{ who: "Tomas", count: 1, die: "d6" }] }, faces([3, 6]))).scene, "pc").hitDice![0]!.left, 1);
});

test("refused: more dice than left, a size it lacks, a creature not resting, one at 0 HP, spending on a Long Rest", () => {
  assert.equal(err(resolveRest(tired(), { kind: "short", who: ["Tomas"], spend: [{ who: "Tomas", count: 4 }] })), "Tomas has 3 Hit Point Dice left, not 4: 3/5 d8.");
  assert.equal(err(resolveRest(tired(), { kind: "short", who: ["Tomas"], spend: [{ who: "Tomas", count: 1, die: "d12" }] })), "Tomas has no d12 Hit Point Dice: it has 3/5 d8.");
  assert.equal(err(resolveRest(tired(), { kind: "short", who: ["Tomas"], spend: [{ who: "Orc", count: 1 }] })), "Orc isn't resting: name it in who.");
  const down = tired();
  c(down, "goblin").hp = 0;
  assert.match(err(resolveRest(down, { kind: "short", who: ["Tomas", "Goblin"] })), /^Goblin has 0 HP: a rest needs at least 1 HP/);
  assert.match(err(resolveRest(tired(), { kind: "long", who: ["Tomas"], spend: [{ who: "Tomas", count: 1 }] })), /^A Long Rest brings back every Hit Point Die/);
});

test("Long Rest: all HP and Hit Point Dice back, temporary HP gone, a level of Exhaustion off, concentration ended", () => {
  const s = tired();
  Object.assign(c(s, "pc"), { tempHp: 5, exhaustion: 2, concentrating: "Bless" });
  const r = ok(resolveRest(s, { kind: "long", who: ["Tomas", "Orc"] }));
  const pc = c(r.scene, "pc");
  assert.deepEqual([pc.hp, pc.hitDice![0]!.left, pc.tempHp, pc.exhaustion, pc.concentrating], [30, 5, undefined, 1, undefined]);
  assert.equal(r.result.text, "Long Rest. Tomas regains all HP: 30/30 and all its Hit Point Dice. Its temporary HP end. Exhaustion 1. Tomas's concentration on Bless ends (the Long Rest). Orc regains all HP: 15/15.");
});

test("Hide: DC 15 Stealth; a success is Invisible until its attack roll, with its total the DC to find it; a failure isn't hidden", () => {
  const h = ok(resolveHide(tired(), { who: "Tomas" }, faces([10, 20])));
  assert.equal(h.result.text, "Tomas's DEX (Stealth) check: 1d20+7 = [10] + 7 = 17 vs DC 15: success. Tomas is hidden: Invisible until it makes an attack roll or casts a spell, " +
    "or is found (a WIS (Perception) check against DC 17: then end its \"Hidden\").");
  assert.deepEqual(c(h.scene, "pc").conditions, ["Invisible"]);
  assert.equal(err(resolveHide(h.scene, { who: "Tomas" })), "Tomas is hidden already.");
  const a = ok(resolveAttack(h.scene, { attacker: "Tomas", attack: "Rapier", target: "Orc" }, faces([3, 20], [16, 20], [1, 8])));
  assert.deepEqual(a.result.d20, [3, 16]);
  assert.match(a.result.text, /Hidden ends on Tomas\. Tomas is no longer Invisible\./);
  assert.equal(c(a.scene, "pc").conditions, undefined);
  const found = ok(resolveEnd(h.scene, { who: "Tomas", what: "Hidden" }));
  assert.equal(c(found.scene, "pc").conditions, undefined);
  const miss = ok(resolveHide(tired(), { who: "Tomas" }, faces([2, 20])));
  assert.match(miss.result.text, /: fail\. Tomas isn't hidden\.$/);
  assert.equal(miss.scene.lasting, undefined);
  assert.equal(err(resolveHide(startTurn(tired(), "orc"), { who: "Tomas" })), "It's not Tomas's turn: Hide is an action on its own turn.");
});

test("the rest and hide tools through a Session", async () => {
  const m = memory(tired(), faces([8, 8], [20, 20]));
  const tools = dndTools(() => m.session);
  assert.ok(!("error" in await tools.rest.execute({ kind: "short", who: ["Tomas"], spend: [{ who: "Tomas", count: 1 }] }, undefined)));
  assert.equal(c(m.scene, "pc").hp, 20);
  assert.ok(!("error" in await tools.hide.execute({ who: "Tomas" }, undefined)));
  assert.equal(m.saves, 2);
});
