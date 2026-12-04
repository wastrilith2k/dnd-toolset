// C25, finding 5: Command's failed outcome is recorded, and the victim's turn reports it (Grovel's Prone is the tool's). "Grovel. The target
// has the Prone condition and then ends its turn." "Halt. On its turn, the target doesn't move and takes no action or Bonus Action."
// Paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0
// (https://creativecommons.org/licenses/by/4.0/legalcode).
import { test } from "node:test";
import assert from "node:assert/strict";
import { dndTools, exampleScene, startTurn } from "../src/index.ts";
import type { Scene } from "../src/index.ts";
import { seeded } from "../src/dice.ts";
import { faces, memory } from "./helpers.ts";

type Out = Record<string, unknown>;
const play = (s: Scene, rng = seeded(4)) => {
  const m = memory(s, rng), t = dndTools(() => m.session) as unknown as Record<string, { execute(i: unknown, c: unknown): Promise<Out> }>;
  return { m, call: (tool: string, input: unknown) => t[tool]!.execute(input, undefined) };
};
const ok = (out: Out) => { assert.equal(out.error, undefined, String(out.error)); return out; };
const command = (choice: string) => ({ source: "Command", by: "Aria", targets: ["Dire Wolf"], choice });
const wolf = (s: Scene) => s.combatants[1]!;

test("a failed Grovel: recorded on the Wolf, shown by status, and its turn gives the Prone and says its turn ends", async () => {
  const p = play(startTurn(exampleScene(), "aria", seeded(1)), faces([2, 20]));
  assert.match(String(ok(await p.call("save", command("Grovel"))).text), /its turn will say so/);
  assert.deepEqual(p.m.scene.lasting?.map((l) => [l.name, l.on]), [["Command (Grovel)", "wolf"]]);
  assert.equal(wolf(p.m.scene).conditions, undefined); // not yet: "on its next turn"
  assert.match(String(ok(await p.call("status", {})).text), /Command \(Grovel\)/);
  const turn = String(ok(await p.call("turn", { actor: "Dire Wolf" })).text);
  assert.match(turn, /Command \(Grovel\): Dire Wolf has the Prone condition and then its turn ends/);
  assert.deepEqual(wolf(p.m.scene).conditions, ["Prone"]);
  ok(await p.call("turn", { actor: "Aria" }));
  assert.deepEqual(p.m.scene.lasting ?? [], []); // the command is over; the Prone stays until it stands
  assert.deepEqual(wolf(p.m.scene).conditions, ["Prone"]);
  assert.doesNotMatch(String(ok(await p.call("turn", { actor: "Dire Wolf" })).text), /Command/);
});

test("Halt's turn says what it can't do; a success records nothing", async () => {
  const p = play(startTurn(exampleScene(), "aria", seeded(1)), faces([2, 20]));
  ok(await p.call("save", command("Halt")));
  assert.match(String(ok(await p.call("turn", { actor: "Dire Wolf" })).text), /Command \(Halt\): Dire Wolf doesn't move and takes no action or Bonus Action this turn/);
  const q = play(startTurn(exampleScene(), "aria", seeded(1)), faces([20, 20]));
  ok(await q.call("save", command("Flee")));
  assert.deepEqual(q.m.scene.lasting ?? [], []);
});
