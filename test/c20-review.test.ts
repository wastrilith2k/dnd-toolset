// C20's review fixes: a running spell's later save off its caster's turn, a Bonus Action save spell the table doesn't know, and a turn out of
// order before any turn was taken. Through dndTools with the schema parsed. Rules paraphrased from the System Reference Document 5.2.1 by
// Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
import { test } from "node:test";
import assert from "node:assert/strict";
import { c, fight, mine, play, set } from "./features-helpers.ts";
import type { Scene } from "../src/types.ts";

const slots = () => [{ level: 1, left: 4, max: 4 }, { level: 2, left: 3, max: 3 }, { level: 3, left: 2, max: 2 }];
const total = (s: Scene) => c(s, "pc").slots!.reduce((n, x) => n + x.left, 0);
const caster = () => set(set(fight(), "pc", { slots: slots() }), "orc", { hp: 200, maxHp: 200 });
const ok = (out: Record<string, unknown>) => { assert.equal(out.error, undefined, String(out.error)); return out; };

// "A creature also makes this save when the spell's area moves into its space and when it enters the spell's area or ends its turn there."
for (const spell of ["Moonbeam", "Flaming Sphere"]) test(`${spell}, running: its later save on another creature's turn costs its caster nothing`, async () => {
  const p = play(set(mine(caster()), "pc", { slots: [...slots(), { level: 6, left: 1, max: 1 }] }));
  const call = { targets: ["Orc"], dc: 13, source: spell, by: "Tomas" };
  ok(await p.call("save", call));
  const left = total(p.m.scene);
  ok(await p.call("turn", { actor: "Orc" }));
  ok(await p.call("save", call));
  // (C21) Moonbeam: "A creature makes this save only once per turn", so its second save this turn is another creature's; Flaming Sphere has no such sentence
  ok(await p.call("save", spell === "Moonbeam" ? { ...call, targets: ["Goblin"] } : call));
  assert.equal(total(p.m.scene), left, "no slot");
  assert.equal(c(p.m.scene, "pc").reacted, undefined, "no Reaction");
  assert.deepEqual([p.m.scene.turn!.magic, p.m.scene.turn!.bonus], [undefined, undefined], "nothing of the Orc's turn");
});

// Call Lightning, Sunbeam: "you can take a Magic action to ..." is all their later damage: none on another creature's turn
for (const spell of ["Call Lightning", "Sunbeam"]) test(`${spell}, running: its later bolt is its caster's Magic action, refused off its turn`, async () => {
  const p = play(set(mine(caster()), "pc", { slots: [...slots(), { level: 6, left: 1, max: 1 }] }));
  const call = { targets: ["Orc"], dc: 13, source: spell, by: "Tomas" };
  ok(await p.call("save", call));
  ok(await p.call("turn", { actor: "Orc" }));
  assert.match(String((await p.call("save", call)).error), /not Tomas's turn/);
});

test("A running spell opens no free casting off turn: a new casting (cast: true) and another spell are still refused", async () => {
  const p = play(mine(caster()));
  ok(await p.call("save", { targets: ["Orc"], dc: 13, source: "Moonbeam", by: "Tomas" }));
  ok(await p.call("turn", { actor: "Orc" }));
  assert.match(String((await p.call("save", { targets: ["Orc"], dc: 13, source: "Moonbeam", by: "Tomas", cast: true })).error), /not Tomas's turn/);
  assert.match(String((await p.call("save", { targets: ["Orc"], dc: 13, source: "Call Lightning", by: "Tomas" })).error), /not Tomas's turn/);
});

test("On its caster's own later turn, Moonbeam's move still takes the Magic action and Flaming Sphere's the Bonus Action", async () => {
  for (const [spell, key] of [["Moonbeam", "magic"], ["Flaming Sphere", "bonus"]] as const) {
    const p = play(mine(caster()));
    const call = { targets: ["Orc"], dc: 13, source: spell, by: "Tomas" };
    ok(await p.call("save", call));
    ok(await p.call("turn", { actor: "Orc" }));
    ok(await p.call("turn", { actor: "Tomas" }));
    ok(await p.call("save", call));
    assert.equal(p.m.scene.turn![key], spell);
  }
});

// Snaring Blow: "Casting Time: Bonus Action, which you take immediately after hitting a creature with a weapon"
test("A Bonus Action save spell the table doesn't know is cast after the hit with bonus: true: the Bonus Action and its slot", async () => {
  const p = play(mine(caster()));
  ok(await p.call("attack", { attacker: "Tomas", attack: "Greatsword", target: "Orc" }));
  const snare = { targets: ["Orc"], dc: 13, ability: "str", source: "Snaring Blow", by: "Tomas", level: 1, concentration: true, conditions: ["Restrained"] };
  assert.match(String((await p.call("save", snare)).error), /Magic action/);
  const before = total(p.m.scene);
  const out = ok(await p.call("save", { ...snare, bonus: true }));
  assert.equal(total(p.m.scene), before - 1);
  assert.deepEqual([p.m.scene.turn!.bonus, p.m.scene.turn!.magic], ["Snaring Blow", undefined]);
  assert.match(String(out.text), /Level 1 slot spent/);
  assert.match(String((await p.call("save", { ...snare, source: "Holy Shout", level: 3, bonus: true, concentration: undefined })).error), /Bonus Action/, "one Bonus Action a turn");
});

test("bonus is for a spell the table doesn't know, and is cast: refused on a table spell and without level or spell", async () => {
  const p = play(mine(caster()));
  assert.match(String((await p.call("save", { targets: ["Orc"], dc: 13, source: "Fireball", by: "Tomas", bonus: true })).error), /bonus/);
  assert.match(String((await p.call("save", { targets: ["Orc"], dc: 13, ability: "dex", source: "Pit Trap", bonus: true })).error), /bonus/);
});

test("turn out of order before any turn was taken names those passed over", async () => {
  const p = play(fight());
  ok(await p.call("initiative", {}));
  const order = p.m.scene.order!.map((id) => c(p.m.scene, id).name), last = order[order.length - 1]!;
  const out = ok(await p.call("turn", { actor: last, skip: true })); // C29: without skip: true it is refused (test/c29-turn-skip.test.ts)
  assert.deepEqual(out.skipped, order.slice(0, -1));
  assert.match(String(out.text), /Skipped/);
  const first = play(fight());
  ok(await first.call("initiative", {}));
  assert.equal(ok(await first.call("turn", { actor: order[0]! })).skipped, undefined);
});

// Ready: "you can ready a spell ... that has a casting time of an action"
test("Ready refuses a spell whose casting time is no action (Misty Step, Feather Fall), and holds Dimension Door", async () => {
  const p = play(set(mine(caster()), "pc", { slots: [...slots(), { level: 4, left: 1, max: 1 }] }));
  for (const spell of ["Misty Step", "Feather Fall"]) assert.match(String((await p.call("act", { who: "Tomas", action: "Ready", spell })).error), /casting time of an action/);
  ok(await p.call("act", { who: "Tomas", action: "Ready", spell: "Dimension Door" }));
});
