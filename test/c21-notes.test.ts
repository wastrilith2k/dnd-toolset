// C21: the notes left from C20's review. Through dndTools, the input schema parsed. Rules paraphrased from the System Reference Document 5.2.1
// by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
import { test } from "node:test";
import assert from "node:assert/strict";
import { seeded } from "../src/dice.ts";
import { dndTools } from "../src/tools.ts";
import { c, fight, mine, play, set } from "./features-helpers.ts";
import { memory, scene } from "./helpers.ts";

const ok = (out: Record<string, unknown>) => { assert.equal(out.error, undefined, String(out.error)); return out; };
const no = (out: Record<string, unknown>, re: RegExp) => assert.match(String(out.error), re);
const slots = () => [{ level: 3, left: 2, max: 2 }, { level: 4, left: 1, max: 1 }];

test("a readied Dispel Magic is held at its own level and released by act, for the Reaction", async () => {
  const s = set(fight(), "pc", { slots: slots() });
  s.lasting = [{ name: "Bless", by: "orc", on: "orc", mods: { attack: "+1d4" } }];
  const p = play(mine(s), seeded(1)), held = ok(await p.call("act", { who: "Tomas", action: "Ready", spell: "Dispel Magic" }));
  assert.match(String(held.text), /level 3/);
  assert.equal(c(p.m.scene, "pc").slots![0]!.left, 1, "the slot goes when it is readied");
  assert.equal(p.m.scene.lasting!.find((l) => l.held)!.held!.level, 3);
  ok(await p.call("turn", { actor: "Orc" }));
  const out = ok(await p.call("act", { who: "Tomas", action: "Magic", spell: "Dispel Magic", target: "Orc" }));
  assert.match(String(out.text), /Reaction/);
  assert.doesNotMatch(String(out.text), /uses its action/);
  assert.match(String(out.text), /Bless \(level 1\) ends/);
  assert.equal(c(p.m.scene, "pc").slots![0]!.left, 1, "no second slot");
  assert.equal(c(p.m.scene, "pc").reacted, true);
  assert.ok(!(p.m.scene.lasting ?? []).some((l) => l.held));
});

test("a readied Dimension Door: its level 4 slot, and a release that says Reaction", async () => {
  const p = play(mine(set(fight(), "pc", { slots: slots() })), seeded(1));
  ok(await p.call("act", { who: "Tomas", action: "Ready", spell: "Dimension Door" }));
  assert.equal(c(p.m.scene, "pc").slots![1]!.left, 0);
  ok(await p.call("turn", { actor: "Orc" }));
  const out = ok(await p.call("act", { who: "Tomas", action: "Magic", spell: "Dimension Door" }));
  assert.match(String(out.text), /its Reaction/);
  assert.doesNotMatch(String(out.text), /its action/);
});

test("heal, damage and act take legendaryAction: one spent, off the creature's own turn", async () => {
  const lair = () => mine(set(fight(), "orc", { legendaryActions: 2, slots: slots() }));
  const a = play(lair(), seeded(1));
  no(await a.call("act", { who: "Orc", action: "Dash" }), /not Orc's turn/);
  ok(await a.call("act", { who: "Orc", action: "Dash", legendaryAction: true }));
  assert.equal(c(a.m.scene, "orc").legendarySpent, 1);
  no(await a.call("act", { who: "Orc", action: "Dash", legendaryAction: true }), /after this turn already/);
  const h = play(lair(), seeded(1));
  no(await h.call("heal", { targets: ["Orc"], by: "Orc", dice: "2d8", level: 3, source: "Dark Mending" }), /not Orc's turn/);
  ok(await h.call("heal", { targets: ["Orc"], by: "Orc", dice: "2d8", level: 3, source: "Dark Mending", legendaryAction: true }));
  assert.equal(c(h.m.scene, "orc").legendarySpent, 1);
  const d = play(lair(), seeded(1));
  ok(await d.call("damage", { targets: ["Tomas"], by: "Orc", damage: [{ dice: "2d6", type: "bludgeoning" }], source: "Tail Sweep", legendaryAction: true }));
  assert.equal(c(d.m.scene, "orc").legendarySpent, 1);
  no(await d.call("damage", { targets: ["Tomas"], damage: [{ dice: "2d6", type: "bludgeoning" }], legendaryAction: true }), /by/);
  no(await play(mine(), seeded(1)).call("damage", { targets: ["Tomas"], by: "Orc", damage: [{ dice: "2d6", type: "bludgeoning" }], legendaryAction: true }), /no legendary actions/);
});

test("a second attack refused for want of attacksPerAction names the field", async () => {
  const p = play(mine(fight(), "orc"), seeded(2));
  ok(await p.call("attack", { attacker: "Orc", attack: "Greataxe", target: "Tomas" }));
  no(await p.call("attack", { attacker: "Orc", attack: "Greataxe", target: "Tomas" }), /attacksPerAction/);
  const two = play(mine(set(fight(), "orc", { attacksPerAction: 2 }), "orc"), seeded(2));
  ok(await two.call("attack", { attacker: "Orc", attack: "Greataxe", target: "Tomas" }));
  ok(await two.call("attack", { attacker: "Orc", attack: "Greataxe", target: "Tomas" }));
  assert.doesNotMatch(String((await two.call("attack", { attacker: "Orc", attack: "Greataxe", target: "Tomas" })).error), /attacksPerAction/);
});

test("the first tracked turn after an untracked attack names who it skipped", async () => {
  const s = fight();
  s.order = ["pc", "goblin", "orc"];
  const p = play(s, seeded(2));
  ok(await p.call("attack", { attacker: "Tomas", attack: "Greatsword", target: "Orc" }));
  assert.equal(p.m.scene.turn!.tracked, undefined);
  const out = ok(await p.call("turn", { actor: "Orc", skip: true })); // C29: refused without skip: true
  assert.deepEqual(out.skipped, ["Goblin"]); // Tomas acted (the untracked attack): not skipped
});

test("the descriptions: no free in the shared turn text, and a level asked for a spell the tools don't know", () => {
  const tools = dndTools(() => memory(scene()).session);
  for (const k of ["grapple", "shove", "hide", "check", "focus", "wild_shape", "font_of_magic", "inspire"] as const) assert.doesNotMatch(tools[k].description, /free: true/, k);
  for (const k of ["save", "damage", "heal"] as const) assert.match(tools[k].description, /give (its )?level/i, k);
  assert.match(tools.attack.description, /holds? (the|a) hit by itself/i);
});
