import { test } from "node:test";
import assert from "node:assert/strict";
import { endMarks, placeMark } from "../src/marks.ts";
import type { Outcome } from "../src/types.ts";
import { scene } from "./helpers.ts";

const ok = <R>(o: Outcome<R>) => { if ("error" in o) throw new Error(o.error); return o; };

test("Hex placed; cast again on another creature while the first is up, it is a new casting, not a move", () => {
  const a = ok(placeMark(scene(), { by: "pc", spell: "hex", target: "Goblin" }));
  assert.deepEqual(a.scene.marks, [{ spell: "Hex", by: "pc", on: "goblin", die: "1d6", type: "necrotic" }]);
  assert.equal(a.result.moved, false);
  const again = ok(placeMark(a.scene, { by: "pc", spell: "Hex", target: "Orc" }));
  assert.deepEqual([again.result.moved, again.scene.marks!.map((m) => m.on)], [false, ["orc"]]);
});

test("moves once its creature drops", () => {
  const s = ok(placeMark(scene(), { by: "pc", spell: "Hex", target: "Goblin" })).scene;
  s.combatants[1]!.hp = 0;
  const b = ok(placeMark(s, { by: "pc", spell: "Hex", target: "Orc" }));
  assert.equal(b.result.moved, true);
  assert.deepEqual(b.scene.marks?.map((m) => m.on), ["orc"]);
});

test("endMarks removes the caster's marks", () => {
  const s = ok(placeMark(scene(), { by: "pc", spell: "Hunter's Mark", target: "Orc" })).scene;
  assert.equal(s.marks?.[0]?.type, "force");
  assert.deepEqual(endMarks(s, "pc").marks, []);
});

test("not a mark spell, or a downed target", () => {
  assert.deepEqual(placeMark(scene(), { by: "pc", spell: "Bless", target: "Orc" }), { error: "Bless is not a mark spell. Mark spells: Hex, Hunter's Mark." });
  const s = scene();
  s.combatants[1]!.hp = 0;
  const r = placeMark(s, { by: "pc", spell: "Hex", target: "Goblin" });
  assert.ok("error" in r && /0 HP/.test(r.error));
});
