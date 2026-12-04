// C25, finding 4: free: true stays the escape for what the scene doesn't track (an item, an effect paid earlier), and a result that used it
// says plainly that nothing paid; the refusals no longer point a model at it.
import { test } from "node:test";
import assert from "node:assert/strict";
import { dndTools, exampleScene, startTurn } from "../src/index.ts";
import type { Scene } from "../src/index.ts";
import { seeded } from "../src/dice.ts";
import { memory } from "./helpers.ts";

type Out = Record<string, unknown>;
const play = (s: Scene) => {
  const m = memory(s, seeded(4)), t = dndTools(() => m.session) as unknown as Record<string, { execute(i: unknown, c: unknown): Promise<Out> }>;
  return { m, call: (tool: string, input: unknown) => t[tool]!.execute(input, undefined) };
};
const fireball = { source: "Fireball", by: "Aria", targets: ["Dire Wolf"] };

test("a free casting says nothing paid: the Paladin's Fireball with no level 3 slot, on its turn and off it", async () => {
  const p = play(startTurn(exampleScene(), "aria", seeded(1)));
  assert.match(String((await p.call("save", fireball)).error), /no level 3 slot/);
  const out = await p.call("save", { ...fireball, free: true });
  assert.equal(out.error, undefined, String(out.error));
  assert.match(String(out.text), /Nothing paid \(free: true\): no slot, no use/);
  const off = await play(startTurn(exampleScene(), "wolf", seeded(1))).call("save", { ...fireball, free: true });
  assert.match(String(off.text), /Nothing paid \(free: true\)/);
  // a cantrip costs nothing anyway, and a paid casting says nothing of it
  const paid = await play(startTurn(exampleScene(), "aria", seeded(1))).call("effect", { caster: "Aria", name: "Bless", targets: ["Aria"] });
  assert.doesNotMatch(String(paid.text), /Nothing paid/);
});

test("the refusals don't name free: off its turn, and with no slot left", async () => {
  const off = await play(startTurn(exampleScene(), "wolf", seeded(1))).call("save", fireball);
  assert.match(String(off.error), /not Aria's turn/);
  assert.doesNotMatch(String(off.error), /free/);
  const dry = await play(startTurn(exampleScene(), "aria", seeded(1))).call("save", fireball);
  assert.doesNotMatch(String(dry.error), /free/);
});
