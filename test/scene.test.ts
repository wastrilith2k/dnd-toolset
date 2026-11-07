import { test } from "node:test";
import assert from "node:assert/strict";
import { applyDamage, find, startTurn } from "../src/scene.ts";
import type { Combatant, Scene } from "../src/types.ts";

const goblin = (): Combatant => ({ id: "goblin-2", name: "Goblin 2", ac: 13, hp: 10, maxHp: 10 });

test("find by id or name, trimmed, any case", () => {
  const s: Scene = { combatants: [goblin()] };
  assert.equal(find(s, " GOBLIN 2 ")?.id, "goblin-2");
  assert.equal(find(s, "goblin-2")?.id, "goblin-2");
  assert.equal(find(s, "goblin"), undefined);
});

test("temp HP first", () => {
  const c = { ...goblin(), tempHp: 5 };
  assert.deepEqual(applyDamage(c, 8), { dropped: false, lost: 3 });
  assert.equal(c.tempHp, 0);
  assert.equal(c.hp, 7);
});

test("overkill stops at 0 and drops", () => {
  const c = goblin();
  assert.deepEqual(applyDamage(c, 25), { dropped: true, lost: 25 });
  assert.equal(c.hp, 0);
});

test("startTurn clears the beams", () => {
  const s: Scene = { combatants: [], turn: { actor: "pc", beams: { "Eldritch Blast": 2 } } };
  assert.deepEqual(startTurn(s, "orc").turn, { actor: "orc", tracked: true });
  assert.deepEqual(s.turn, { actor: "pc", beams: { "Eldritch Blast": 2 } });
});

test("startTurn expires the actor's effects: left 0 goes, the rest lose 1; another's stay", () => {
  const s: Scene = { combatants: [{ id: "pc", name: "Tomas", ac: 15, hp: 30, maxHp: 30 }], effects: [
    { mastery: "Sap", by: "pc", on: "goblin", left: 0 }, { mastery: "Vex", by: "pc", on: "goblin", left: 1 }, { mastery: "Slow", by: "orc", on: "pc", left: 0 },
  ] };
  const a = startTurn(s, "Tomas");
  assert.deepEqual(a.turn, { actor: "pc", tracked: true }, "the name finds the id");
  assert.deepEqual(a.effects, [{ mastery: "Vex", by: "pc", on: "goblin", left: 0 }, { mastery: "Slow", by: "orc", on: "pc", left: 0 }]);
  assert.deepEqual(startTurn(a, "pc").effects, [{ mastery: "Slow", by: "orc", on: "pc", left: 0 }], "Vex lasted to the end of the next turn");
  assert.equal(s.effects!.length, 3, "the input scene is untouched");
});
