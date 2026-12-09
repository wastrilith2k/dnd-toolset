// Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0
// (https://creativecommons.org/licenses/by/4.0/legalcode).
import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveAttack } from "../src/attack.ts";
import { startTurn } from "../src/scene.ts";
import type { Outcome, Scene } from "../src/types.ts";
import { faces, scene } from "./helpers.ts";

const ok = <R>(o: Outcome<R>) => { if ("error" in o) throw new Error(o.error); return o; };
const c = (s: Scene, id: string) => s.combatants.find((x) => x.id === id)!;
/** Tomas with Extra Attack (2), a Rapier and a Dagger, on his turn; the Orc has 100 HP */
const fighter = (): Scene => {
  const s = scene();
  c(s, "pc").attacksPerAction = 2;
  c(s, "pc").traits = ["Action Surge"]; // (C25) a feature needs its owner
  c(s, "pc").attacks!.push({ name: "Dagger", toHit: 5, damage: [{ dice: "1d4+3", type: "piercing" }], mod: 3, finesse: true });
  Object.assign(c(s, "orc"), { hp: 100, maxHp: 100 });
  return startTurn(s, "pc");
};
const stab = { attacker: "pc", attack: "Rapier", target: "orc" };
const miss = () => faces([2, 20]);

test("Extra Attack: two attacks, a third refused; extraAction (Action Surge) opens two more", () => {
  const one = ok(resolveAttack(fighter(), stab, miss()));
  assert.match(one.result.text, /Attack 1 of 2\.$/);
  const two = ok(resolveAttack(one.scene, stab, miss())).scene;
  assert.deepEqual(resolveAttack(two, stab, faces()), { error: "Tomas has made its 2 attacks for its Attack action this turn. Only Action Surge (once a turn) gives another: extraAction: true." });
  const three = ok(resolveAttack(two, { ...stab, extraAction: true }, miss()));
  assert.match(three.result.text, /Attack 3 of 4\.$/);
  const four = ok(resolveAttack(three.scene, stab, miss())).scene;
  assert.deepEqual(resolveAttack(four, { ...stab, extraAction: true }, faces()), { error: "Tomas has made its 4 attacks for its Attack actions this turn." }, "Action Surge is once a turn");
  assert.equal(startTurn(four, "pc").turn?.attacks, undefined, "a new turn");
});

test("the off-hand attack: after an Attack action's attack, once a turn; it's not one of the action's", () => {
  const off = { attacker: "pc", attack: "Dagger", target: "orc", offhand: true };
  assert.deepEqual(resolveAttack(fighter(), off, faces()), { error: "The off-hand attack follows an Attack action's attack with a Light weapon: Tomas hasn't attacked this turn." });
  const s = ok(resolveAttack(fighter(), stab, miss())).scene;
  const o = ok(resolveAttack(s, off, miss())).scene;
  assert.deepEqual([o.turn?.attacks, o.turn?.offhand], [1, true]);
  assert.deepEqual(resolveAttack(o, off, faces()), { error: "Tomas has made its off-hand attack this turn (a Bonus Action)." });
  assert.ok(!("error" in resolveAttack(o, stab, miss())), "the action's second attack");
});

test("not counted: a spell attack, an attack off its turn; C20: a creature without attacksPerAction has one attack an Attack action", () => {
  const s = ok(resolveAttack(fighter(), { attacker: "pc", attack: "Eldritch Blast", target: "orc" }, miss())).scene;
  assert.equal(s.turn?.attacks, undefined);
  const theirs = ok(resolveAttack(startTurn(fighter(), "orc"), { ...stab, reaction: true }, miss())).scene; // (C28) flagged: unflagged is refused
  assert.equal(c(theirs, "pc").reacted, true);
  let free = startTurn(scene(), "pc");
  free = ok(resolveAttack(free, stab, miss())).scene;
  assert.equal(free.turn?.attacks, 1);
  assert.deepEqual(resolveAttack(free, stab, miss()), { error: "Tomas has made its 1 attack for its Attack action this turn. If Tomas's sheet or stat block gives it more attacks an action (Extra Attack, Multiattack), the scene says so in its attacksPerAction, which is unset: the app sets it, this call can't." });
});
