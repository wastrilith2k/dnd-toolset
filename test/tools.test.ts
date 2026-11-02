import { test } from "node:test";
import assert from "node:assert/strict";
import { dndTools } from "../src/tools.ts";
import { faces, memory, scene } from "./helpers.ts";

test("attack through a Session: hit, saved once", async () => {
  const m = memory(scene()), tools = dndTools(() => m.session);
  const r = await tools.attack.execute({ attacker: "Tomas", attack: "Rapier", target: "Goblin" }, undefined);
  assert.ok(!("error" in r) && r.hit);
  assert.equal(m.saves, 1);
  assert.equal(m.scene.combatants[1]!.hp, 0);
});

test("error does not save", async () => {
  const m = memory(scene()), tools = dndTools(() => m.session);
  const r = await tools.attack.execute({ attacker: "Tomas", attack: "Fireball", target: "Goblin" }, undefined);
  assert.ok("error" in r);
  assert.equal(m.saves, 0);
});

test("execute's ctx reaches getSession", async () => {
  const m = memory(scene());
  let seen: unknown;
  const tools = dndTools((ctx: { user: string }) => { seen = ctx; return m.session; });
  await tools.mark.execute({ caster: "Tomas", spell: "Hex", target: "Orc" }, { user: "james" });
  assert.deepEqual(seen, { user: "james" });
  assert.equal(m.scene.marks?.[0]?.on, "orc");
});

test("inputSchema rejects a call missing its target", () => {
  const tools = dndTools(() => memory(scene()).session);
  assert.equal(tools.attack.inputSchema.safeParse({ attacker: "Tomas", attack: "Rapier" }).success, false);
});

test("attack's schema takes cleave and reaction; its description tells the model the masteries are the tool's", () => {
  const { attack } = dndTools(() => memory(scene()).session);
  assert.ok(attack.inputSchema.safeParse({ attacker: "Brann", attack: "Greataxe", target: "Orc", cleave: true, reaction: false }).success);
  assert.ok(!attack.inputSchema.safeParse({ attacker: "Brann", attack: "Greataxe", target: "Orc", cleave: "yes" }).success);
  for (const w of ["Vex", "Sap", "Slow", "Topple", "Graze", "Push", "Cleave", "cleave: true", "reaction: true"]) assert.ok(attack.description.includes(w), w);
});

test("smite through a Session: after the melee hit, the smite lands and saves; before it, an error and no save", async () => {
  const m = memory(scene(), faces([15, 20], [5, 8], [1, 8], [1, 8])), tools = dndTools(() => m.session);
  const early = await tools.smite.execute({ caster: "Tomas", spell: "Divine Smite", level: 1 }, undefined);
  assert.ok("error" in early);
  assert.equal(m.saves, 0);
  await tools.attack.execute({ attacker: "Tomas", attack: "Rapier", target: "Orc" }, undefined);
  const r = await tools.smite.execute({ caster: "Tomas", spell: "Divine Smite", level: 1 }, undefined);
  assert.ok(!("error" in r) && r.dice === "2d8");
  assert.equal(m.saves, 2);
  assert.ok(tools.attack.inputSchema.safeParse({ attacker: "a", attack: "b", target: "c", ally: true }).success);
});
