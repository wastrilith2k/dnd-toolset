// C27 (docs/plans/2026-12-06-c27-third-evaluation.md), step 6: initiative called while a fight's turn is tracked. A creature that arrives
// rolls and joins the order where its total puts it; the round and the turn in progress stay; with no one new the call is refused, so
// rolling again can never hand the creature whose turn it is a fresh one.
import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveInitiative } from "../src/checks.ts";
import { nextTurn } from "../src/turns.ts";
import { resolveAttack } from "../src/attack.ts";
import { resolveRest } from "../src/rest.ts";
import type { Combatant, Outcome, Scene } from "../src/types.ts";
import { faces, scene } from "./helpers.ts";

const ok = <R>(o: Outcome<R>) => { if ("error" in o) throw new Error(o.error); return o; };
const err = <R>(o: Outcome<R>) => ("error" in o ? o.error : `no error: ${JSON.stringify(o.result)}`);
const d = (...n: number[]) => faces(...n.map((x) => [x, 20] as [number, number]));
const gob2 = (): Combatant => ({ id: "goblin2", name: "Goblin 2", ac: 13, hp: 7, maxHp: 7 });
/** Tomas 15, Goblin 10, Orc 5 (no bonuses on the bare scene), Tomas's turn, his Rapier used */
const fight = (): Scene => {
  let s = ok(resolveInitiative(scene(), {}, d(15, 10, 5))).scene;
  s = ok(nextTurn(s, undefined, d())).scene;
  s = ok(resolveAttack(s, { attacker: "Tomas", attack: "Rapier", target: "Orc" }, faces([2, 20]))).scene;
  return s;
};

test("the fight's Initiative totals are kept with the order", () => {
  const s = ok(resolveInitiative(scene(), {}, d(15, 10, 5))).scene;
  assert.deepEqual([s.order, s.rolled, s.round], [["pc", "goblin", "orc"], { pc: 15, goblin: 10, orc: 5 }, 1]);
});

test("a creature that arrives mid-fight is rolled into the order: the round, the turn and what was spent of it stay", () => {
  const s = fight();
  s.combatants.push(gob2());
  const r = ok(resolveInitiative(s, { who: ["Goblin 2"] }, d(12)));
  assert.deepEqual(r.scene.order, ["pc", "goblin2", "goblin", "orc"]);
  assert.deepEqual([r.scene.round, r.scene.turn?.actor, r.scene.turn?.tracked, r.scene.turn?.attacks], [1, "pc", true, 1]);
  assert.match(r.result.text, /Goblin 2 .*12/);
  assert.match(r.result.text, /joins the fight/);
  assert.match(r.result.text, /Order: Tomas 15, Goblin 2 12, Goblin 10, Orc 5/);
  assert.match(r.result.text, /still Tomas's turn/);
  assert.deepEqual(r.result.order.map((x) => x.name), ["Tomas", "Goblin 2", "Goblin", "Orc"]);
  // the turn goes on from where it was
  assert.match(err(resolveAttack(r.scene, { attacker: "Tomas", attack: "Rapier", target: "Orc" }, faces([2, 20]))), /made its 1 attack/);
  assert.equal(ok(nextTurn(r.scene, undefined, d())).result.actor, "Goblin 2");
});

test("a tie goes after the creatures already in the order; with no one named, everyone not yet in it joins", () => {
  const s = fight();
  s.combatants.push(gob2(), { ...gob2(), id: "goblin3", name: "Goblin 3" });
  const r = ok(resolveInitiative(s, {}, d(10, 3)));
  assert.deepEqual(r.scene.order, ["pc", "goblin", "goblin2", "orc", "goblin3"]);
  assert.equal(r.scene.turn?.actor, "pc");
});

test("rolled again with no one new, it is refused: no fresh turn for the creature whose turn it is", () => {
  const s = fight();
  for (const input of [{}, { who: ["Tomas"] }, { who: ["Tomas", "Goblin", "Orc"] }]) {
    const e = err(resolveInitiative(s, input, d(20, 20, 20)));
    assert.match(e, /fight is being tracked \(round 1, Tomas's turn\)/);
    assert.match(e, /newFight: true/); // (review: a fight ends without a rest)
  }
  // a creature already in the order is not rolled again when another joins
  s.combatants.push(gob2());
  const r = ok(resolveInitiative(s, { who: ["Tomas", "Goblin 2"] }, d(1)));
  assert.deepEqual([r.scene.rolled!.pc, r.scene.order], [15, ["pc", "goblin", "orc", "goblin2"]]);
  assert.match(r.result.text, /Tomas .*already in the order/);
});

test("turns named by hand, then initiative: the order is made and the turn in progress is kept", () => {
  let s = ok(nextTurn(scene(), "Tomas", d())).scene;
  s = ok(resolveAttack(s, { attacker: "Tomas", attack: "Rapier", target: "Orc" }, faces([2, 20]))).scene;
  const r = ok(resolveInitiative(s, {}, d(5, 15, 10)));
  assert.deepEqual([r.scene.order, r.scene.turn?.actor, r.scene.turn?.attacks], [["goblin", "orc", "pc"], "pc", 1]);
  assert.match(err(nextTurn(r.scene, "Tomas", d())), /It is Tomas's turn already/);
});

test("before any tracked turn, and after the fight is over, initiative starts a fight afresh", () => {
  const first = ok(resolveInitiative(scene(), {}, d(15, 10, 5))).scene;
  const again = ok(resolveInitiative(first, {}, d(1, 2, 3))).scene; // no turn taken yet: a plain reroll
  assert.deepEqual([again.order, again.round, again.turn], [["orc", "goblin", "pc"], 1, undefined]);
  const rested = ok(resolveRest(fight(), { kind: "short", who: ["Tomas"], fightOver: true })).scene;
  const next = ok(resolveInitiative(rested, {}, d(3, 2, 1))).scene;
  assert.deepEqual([next.order, next.round, next.turn, next.rolled], [["pc", "goblin", "orc"], 1, undefined, { pc: 3, goblin: 2, orc: 1 }]);
});

test("a newcomer joins an order with no kept totals (a scene stored before C27) at its end", () => {
  const s = fight();
  delete s.rolled;
  s.combatants.push(gob2());
  assert.deepEqual(ok(resolveInitiative(s, { who: ["Goblin 2"] }, d(20))).scene.order, ["pc", "goblin", "orc", "goblin2"]);
});
