// The model playtest's five fights (playtest/model/scenarios.ts): sheets the tools can count, and a line for every player character.
import { test } from "node:test";
import assert from "node:assert/strict";
import { auditScene } from "../src/audit.ts";
import { broken } from "../playtest/invariants.ts";
import { SCENARIOS } from "../playtest/model/scenarios.ts";

const everyone = (s: (typeof SCENARIOS)[number]) => ({ ...s.scene(), combatants: [...s.scene().combatants, ...(s.arrive?.who() ?? []), ...(s.second?.who() ?? [])] });

test("the five fights", () => {
  assert.deepEqual(SCENARIOS.map((s) => s.name), ["melee", "casters", "dragon", "rest", "reinforcements"]);
  assert.ok(SCENARIOS.find((s) => s.name === "rest")!.second);
  assert.ok(SCENARIOS.find((s) => s.name === "reinforcements")!.arrive);
});

for (const s of SCENARIOS) {
  test(`${s.name}: a fully mapped scene, unique ids, a line for every player character`, () => {
    const scene = everyone(s);
    assert.deepEqual(auditScene(scene), []);
    assert.equal(new Set(scene.combatants.map((c) => c.id)).size, scene.combatants.length);
    assert.equal(new Set(scene.combatants.map((c) => c.name)).size, scene.combatants.length);
    for (const c of scene.combatants) if (c.player) assert.ok(s.lines[c.id]?.length, c.name);
    assert.ok(scene.combatants.some((c) => !c.player));
  });
}

test("the rule checks read a fight's own sheets, not only the random playtest's table", () => {
  for (const s of SCENARIOS) assert.deepEqual(broken(everyone(s), everyone(s)), [], s.name);
});

test("a character with a reaction the library holds a hit for has an answer ready, and Orla's Shield is on her sheet", () => {
  for (const s of SCENARIOS) for (const c of everyone(s).combatants) {
    if (c.player && (c.traits ?? []).some((t) => t === "Uncanny Dodge" || t === "Shield")) assert.ok(s.reactions?.[c.id], `${s.name}: ${c.name}`);
  }
  assert.ok(SCENARIOS.find((s) => s.name === "casters")!.scene().combatants.find((c) => c.id === "orla")!.traits?.includes("Shield"));
});

test("no line names a goblin that may already be dead", () => {
  for (const s of SCENARIOS) for (const line of Object.values(s.lines).flat()) assert.doesNotMatch(line, /Goblin (Red|Blue|Green)/, `${s.name}: ${line}`);
});

test("the casters can cast an area, a concentration and a reaction spell; the dragon has legendary actions and a breath to recharge", () => {
  const casters = SCENARIOS.find((s) => s.name === "casters")!, said = Object.values(casters.lines).flat().join(" ");
  assert.match(said, /Fireball/);
  assert.match(said, /Bless|Hold Person/);
  assert.match(said, /Shield/);
  const dragon = SCENARIOS.find((s) => s.name === "dragon")!.scene().combatants.find((c) => !c.player)!;
  assert.equal(dragon.legendaryActions, 3);
  assert.ok(dragon.recharge?.length);
});
