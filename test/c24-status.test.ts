// C24 (docs/plans/2026-12-04-c24-usable.md): the state read. summarize and statusText from the Scene, and the status tool, which loads the
// scene and never saves it.
import { test } from "node:test";
import assert from "node:assert/strict";
import { dndTools, exampleScene, startTurn, statusText, summarize } from "../src/index.ts";
import type { Scene, Status } from "../src/index.ts";
import { seeded } from "../src/dice.ts";
import { memory, scene } from "./helpers.ts";

const play = (s: Scene) => {
  const m = memory(s, seeded(4)), t = dndTools(() => m.session) as unknown as Record<string, { execute(i: unknown, c: unknown): Promise<Record<string, unknown>> }>;
  return { m, call: async (tool: string, input: unknown) => { const out = await t[tool]!.execute(input, undefined); assert.equal(out.error, undefined, String(out.error)); return out; } };
};
const sum = (s: Scene, who?: string[]) => { const st = summarize(s, who); assert.ok(!("error" in st)); return st as Status; };

test("summarize reads HP, AC, slots, uses and pools, and says no turn is tracked before one starts", () => {
  const st = sum(exampleScene()), aria = st.creatures[0]!;
  assert.deepEqual([aria.name, aria.hp, aria.maxHp, aria.ac], ["Aria", 44, 44, 18]);
  assert.deepEqual(aria.slots, ["L1 4/4", "L2 2/2"]);
  assert.deepEqual(aria.uses, ["Lay on Hands 25/25", "Channel Divinity 2/2", "Divine Smite 1/1"]);
  assert.ok(aria.pools.includes("Hit Dice d10 5/5"));
  assert.equal(st.turn, undefined);
  assert.match(statusText(st), /No turn has started/);
  assert.match(statusText(st), /Aria: 44\/44 HP, AC 18; slots L1 4\/4, L2 2\/2; uses Lay on Hands 25\/25/);
  assert.doesNotMatch(statusText(st), /Not counted/);
});

test("on a tracked turn the status says whose turn it is and what of it is spent", async () => {
  const p = play(startTurn(exampleScene(), "aria", seeded(1)));
  assert.match(String((await p.call("status", {})).text), /Aria's turn \(tracked[^)]*\)\. Spent: nothing yet\./);
  await p.call("attack", { attacker: "Aria", attack: "Longsword", target: "Dire Wolf", hold: false });
  await p.call("effect", { caster: "Aria", name: "Shield of Faith", targets: ["Aria"] });
  const text = String((await p.call("status", {})).text);
  assert.match(text, /Attack action \(1 of 2 attacks made\)/);
  assert.match(text, /Bonus Action \(Shield of Faith\)/);
  assert.match(text, /the turn's one spell slot \(Shield of Faith\)/);
  assert.match(text, /concentrating on Shield of Faith/);
  assert.match(text, /AC 20/);
  assert.match(text, /slots L1 3\/4/);
  assert.match(text, /on it: Shield of Faith \(by Aria, concentration\)/);
});

test("the status tool never saves or changes the scene, takes who, and refuses an unknown name", async () => {
  const s = startTurn(exampleScene(), "aria", seeded(1)), frozen = JSON.stringify(s);
  const m = memory(s), t = dndTools(() => m.session);
  const all = await t.status.execute({}, undefined as never) as { text: string };
  assert.match(all.text, /Dire Wolf: 22\/22 HP/);
  const one = await t.status.execute({ who: ["Dire Wolf"] }, undefined as never) as { text: string };
  assert.doesNotMatch(one.text, /Aria: 44/);
  assert.match(String((await t.status.execute({ who: ["Nobody"] }, undefined as never) as { error: string }).error), /No combatant "Nobody"/);
  assert.match(String((await t.status.execute({ whom: "x" } as never, undefined as never) as { error: string }).error), /doesn't take "whom"/);
  assert.equal(m.saves, 0);
  assert.equal(JSON.stringify(m.scene), frozen);
});

test("conditions, temporary HP, a creature at 0 HP, a spent Reaction and a held hit are shown", async () => {
  const s = startTurn(exampleScene(), "wolf", seeded(1));
  Object.assign(s.combatants[0]!, { hp: 0, conditions: ["Unconscious", "Prone"], deathSaves: { success: 1, fail: 2 }, dying: true });
  Object.assign(s.combatants[1]!, { tempHp: 5, reacted: true, exhaustion: 2 });
  const text = statusText(sum(s));
  assert.match(text, /Aria: 0\/44 HP \(dying: death saves 1 successes, 2 failures\), AC 18; Unconscious, Prone/);
  assert.match(text, /Dire Wolf: 22\/22 HP \+ 5 temporary, AC 14; Exhaustion 2; Reaction spent\./);
  const held = startTurn(exampleScene(), "wolf", seeded(1));
  held.combatants[0]!.traits!.push("Uncanny Dodge");
  held.combatants[0]!.ac = 5;
  const p = play(held);
  const hit = await p.call("attack", { attacker: "Dire Wolf", attack: "Bite", target: "Aria" });
  if (hit && p.m.scene.pending) assert.match(String((await p.call("status", {})).text), /Dire Wolf's Bite hit on Aria is held .*call react/);
  else assert.fail("the Bite should be held for Uncanny Dodge");
});

test("the bare fixture's status says what is not counted: field names for everyone, each sentence with who", () => {
  const all = statusText(sum(scene()));
  assert.match(all, /Not counted or checked by the tools/);
  assert.match(all, /Tomas: saves, checks, prof/);
  const st = sum(scene(), ["Tomas"]);
  assert.match(statusText(st, true), /that save rolls at \+0/);
  assert.equal(st.creatures.length, 1);
});
