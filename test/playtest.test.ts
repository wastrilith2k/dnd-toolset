// The eval gate: seeded fights through every tool (playtest/), no rule broken after any call. A failure names the seed and step that replay it:
// npm run playtest -- 1 <steps> <seed>.
import { test } from "node:test";
import assert from "node:assert/strict";
import { fight } from "../playtest/fight.ts";
import { broken } from "../playtest/invariants.ts";
import { table } from "../playtest/party.ts";
import { PATHS } from "../playtest/paths.ts";
import { dndTools } from "../src/tools.ts";
import { memory, scene } from "./helpers.ts";

test("60 seeded fights of 300 calls break no rule, and between them every tool succeeds and every rule path is played", async () => {
  const done = new Set<string>();
  for (let seed = 1; seed <= 60; seed++) {
    const f = await fight(seed, 300);
    assert.equal(f.failure, undefined, JSON.stringify(f.failure));
    for (const k of [...Object.keys(f.succeeded), ...Object.keys(f.paths)]) done.add(k);
  }
  const missed = Object.keys(dndTools(() => memory(scene()).session)).filter((k) => !done.has(k));
  assert.deepEqual(missed, [], "tools no fight managed to use");
  assert.deepEqual(Object.keys(PATHS).filter((k) => !done.has(k)), [], "rule paths no fight played");
});

test("a seed replays the same fight, every answer and the last scene", async () => {
  const a = await fight(7, 300), b = await fight(7, 300);
  assert.ok(a.log.length > 200);
  assert.deepEqual(a.log, b.log);
});

test("the invariants catch what they're for", () => {
  assert.deepEqual(broken(table()), []);
  const s = table(), c = (id: string) => s.combatants.find((x) => x.id === id)!;
  c("fighter").hp = -1;
  Object.assign(c("wizard"), { conditions: ["Stunned"], concentrating: "Bless" });
  s.lasting = [{ name: "Hold", by: "wizard", on: "goblin", conc: true, conditions: ["Paralyzed"] }];
  const found = broken(s).join(" | ");
  for (const want of [/HP -1/, /still concentrating/, /holds Paralyzed/]) assert.match(found, want);
});
