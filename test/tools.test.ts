import { test } from "node:test";
import assert from "node:assert/strict";
import { dndTools } from "../src/tools.ts";
import { memory, scene } from "./helpers.ts";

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
