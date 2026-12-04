// C24 (docs/plans/2026-12-04-c24-usable.md): a running spell's later call casts nothing, so a `free` that names what pays for a casting is
// refused there: no scroll crumbles again, and the scroll's DC doesn't replace the casting's. Rules paraphrased from the System Reference
// Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0
// (https://creativecommons.org/licenses/by/4.0/legalcode).
import { test } from "node:test";
import assert from "node:assert/strict";
import { seeded } from "../src/dice.ts";
import { c, fight, mine, play, set } from "./features-helpers.ts";

const ok = (out: Record<string, unknown>) => { assert.equal(out.error, undefined, String(out.error)); return out; };

// "Once the spell is cast, the scroll crumbles to dust": a later call of the spell is no casting
test("a later call of a running spell with free: \"Spell Scroll\" is refused: no scroll DC, nothing crumbles", async () => {
  const p = play(mine(set(fight(), "pc", { spellDc: 12, slots: [{ level: 3, left: 2, max: 2 }] })), seeded(3));
  const first = ok(await p.call("save", { source: "Spirit Guardians", by: "Tomas", targets: ["Orc"] }));
  assert.equal(first.dc, 12);
  assert.equal(c(p.m.scene, "pc").concentrating, "Spirit Guardians");
  ok(await p.call("turn", { actor: "Goblin" }));
  const before = JSON.stringify(p.m.scene);
  const later = await p.call("save", { source: "Spirit Guardians", by: "Tomas", targets: ["Goblin"], free: "Spell Scroll" });
  assert.match(String(later.error), /already running/);
  assert.match(String(later.error), /notSheet/);
  assert.equal(JSON.stringify(p.m.scene), before);
  // the same later call with free left out goes on at the casting's own DC
  assert.equal(ok(await p.call("save", { source: "Spirit Guardians", by: "Tomas", targets: ["Goblin"] })).dc, 12);
  assert.equal(c(p.m.scene, "pc").slots![0]!.left, 1);
});

test("a spell cast from a Spell Scroll still takes the scroll's DC, and its later calls take it with notSheet: \"item\"", async () => {
  const p = play(mine(set(fight(), "pc", { spellDc: 12, slots: [{ level: 3, left: 2, max: 2 }] })), seeded(3));
  const first = ok(await p.call("save", { source: "Spirit Guardians", by: "Tomas", targets: ["Orc"], free: "Spell Scroll" }));
  assert.equal(first.dc, 15);
  assert.match(String(first.text), /crumbles/);
  assert.equal(c(p.m.scene, "pc").slots![0]!.left, 2);
  ok(await p.call("turn", { actor: "Goblin" }));
  const later = ok(await p.call("save", { source: "Spirit Guardians", by: "Tomas", targets: ["Goblin"], dc: 15, notSheet: "item" }));
  assert.equal(later.dc, 15);
  assert.doesNotMatch(String(later.text), /crumbles/);
});
