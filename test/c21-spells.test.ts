// C21, finding 7: once-a-turn saves, Acid Arrow's miss and later acid, Vitriolic Sphere's later acid, Chromatic Orb's leap, Starry Wisp's
// light. Through dndTools, the input schema parsed. Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC
// (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
import { test } from "node:test";
import assert from "node:assert/strict";
import { seeded } from "../src/dice.ts";
import { c, fight, mine, play, set } from "./features-helpers.ts";
import { faces } from "./helpers.ts";

const ok = (out: Record<string, unknown>) => { assert.equal(out.error, undefined, String(out.error)); return out; };
const no = (out: Record<string, unknown>, re: RegExp) => assert.match(String(out.error), re);
const spell = (name: string, dice: string, type: string) => ({ name, toHit: 5, spell: true, ranged: true, damage: [{ dice, type }] });
const caster = (ac = 5) => {
  const s = set(fight(), "orc", { ac });
  c(s, "pc").attacks!.push(spell("Acid Arrow", "4d4", "acid"), spell("Chromatic Orb", "3d8", "fire"), spell("Starry Wisp", "1d8", "radiant"));
  return set(s, "pc", { slots: [{ level: 1, left: 2, max: 2 }, { level: 2, left: 2, max: 2 }, { level: 3, left: 2, max: 2 }, { level: 4, left: 1, max: 1 }, { level: 5, left: 1, max: 1 }] });
};
const guardians = { source: "Spirit Guardians", by: "Tomas", targets: ["Orc"], dc: 13 };

test("Spirit Guardians: a creature makes its save only once per turn", async () => {
  const p = play(mine(caster()), seeded(8));
  ok(await p.call("save", guardians));
  no(await p.call("save", guardians), /Orc .*once (per|a) turn/i);
  ok(await p.call("save", { ...guardians, targets: ["Goblin"] }));
  no(await p.call("save", { ...guardians, targets: ["Goblin", "Orc"] }), /once (per|a) turn/i);
  ok(await p.call("turn", { actor: "Orc" }));
  const was = c(p.m.scene, "orc").hp;
  ok(await p.call("save", guardians)); // the Orc ends its turn in the emanation: no action of the caster's
  assert.ok(c(p.m.scene, "orc").hp < was);
  no(await p.call("save", guardians), /once (per|a) turn/i);
});

test("every spell the SRD says it of, the tables' or not: Moonbeam and Cloudkill", async () => {
  const p = play(mine(caster()), seeded(8)), cloud = { source: "Cloudkill", by: "Tomas", level: 5, ability: "con", dc: 13, concentration: true, damage: [{ dice: "5d8", type: "poison" }], targets: ["Orc"] };
  ok(await p.call("save", cloud));
  no(await p.call("save", { ...cloud, level: undefined }), /once (per|a) turn/i);
  const q = play(mine(caster()), seeded(8)), beam = { source: "Moonbeam", by: "Tomas", targets: ["Orc"], dc: 13 };
  ok(await q.call("save", beam));
  ok(await q.call("turn", { actor: "Orc" }));
  ok(await q.call("save", beam));
  no(await q.call("save", beam), /once (per|a) turn/i);
  // a spell with no such sentence isn't limited (Call Lightning strikes a creature again on a later call only by its own action)
  const fire = play(mine(set(caster(), "pc", { attacksPerAction: 1 })), seeded(8));
  ok(await fire.call("save", { source: "Burning Hands", by: "Tomas", targets: ["Orc"], dc: 13 }));
});

test("Acid Arrow: a miss splashes for half the initial damage, and a hit burns again at the end of the target's next turn", async () => {
  const miss = play(mine(caster(48)), faces([10, 20], [2, 4], [2, 4], [2, 4], [2, 4])), out = ok(await miss.call("attack", { attacker: "Tomas", attack: "Acid Arrow", target: "Orc" }));
  assert.equal(out.hit, false);
  assert.match(String(out.text), /half/i);
  assert.equal(c(miss.m.scene, "orc").hp, 196);
  assert.ok(!(miss.m.scene.lasting ?? []).length, "no later acid on a miss");

  const hit = play(mine(caster()), faces([10, 20], [2, 4], [2, 4], [2, 4], [2, 4], [3, 4], [3, 4])), h = ok(await hit.call("attack", { attacker: "Tomas", attack: "Acid Arrow", target: "Orc" }));
  assert.equal(h.hit, true);
  assert.match(String(h.text), /2d4 acid at the end of (its|Orc's) next turn/i);
  assert.equal(c(hit.m.scene, "orc").hp, 192);
  const start = ok(await hit.call("turn", { actor: "Orc" }));
  assert.equal(c(hit.m.scene, "orc").hp, 192, String(start.text));
  const end = ok(await hit.call("turn", { actor: "Tomas" }));
  assert.match(String(end.text), /Acid Arrow/);
  assert.equal(c(hit.m.scene, "orc").hp, 186);
  assert.ok(!(hit.m.scene.lasting ?? []).some((l) => /Acid Arrow/.test(l.name)), "dealt once");
});

test("Acid Arrow upcast: both the initial and the later damage grow by 1d4 a level", async () => {
  const p = play(mine(caster()), seeded(11)), out = ok(await p.call("attack", { attacker: "Tomas", attack: "Acid Arrow", target: "Orc", level: 4 }));
  if (out.hit) { assert.match(String(out.text), /6d4/); assert.match(String(out.text), /4d4 acid at the end/i); }
  else assert.match(String(out.text), /6d4/);
});

test("Vitriolic Sphere: a failed save takes 5d4 more at the end of its next turn; a success takes half the initial damage only", async () => {
  const p = play(mine(caster()), seeded(9)), out = ok(await p.call("save", { source: "Vitriolic Sphere", by: "Tomas", targets: ["Orc", "Goblin"], dc: 30 }));
  assert.match(String(out.text), /5d4 acid at the end of its next turn/i);
  const after = c(p.m.scene, "orc").hp;
  ok(await p.call("turn", { actor: "Orc" }));
  assert.equal(c(p.m.scene, "orc").hp, after);
  const end = ok(await p.call("turn", { actor: "Goblin" }));
  assert.match(String(end.text), /Vitriolic Sphere/);
  assert.ok(c(p.m.scene, "orc").hp <= after - 5 && c(p.m.scene, "orc").hp >= after - 20);
  const g = c(p.m.scene, "goblin").hp;
  ok(await p.call("turn", { actor: "Tomas" }));
  assert.ok(c(p.m.scene, "goblin").hp < g, "the Goblin's own turn ended");

  const safe = play(mine(caster()), seeded(9));
  assert.doesNotMatch(String(ok(await safe.call("save", { source: "Vitriolic Sphere", by: "Tomas", targets: ["Orc"], dc: 1 })).text), /end of its next turn/);
  assert.ok(!(safe.m.scene.lasting ?? []).length);
});

const orb = { attacker: "Tomas", attack: "Chromatic Orb", target: "Orc" };

test("Chromatic Orb leaps when two of its d8s match: a second attack with leap, no action and no slot", async () => {
  const p = play(mine(caster()), faces([10, 20], [4, 8], [4, 8], [2, 8], [10, 20], [1, 8], [2, 8], [3, 8])), first = ok(await p.call("attack", orb));
  assert.match(String(first.text), /leaps/);
  assert.match(String(first.text), /leap: true/);
  no(await p.call("attack", { ...orb, leap: true }), /different|once/i);
  const second = ok(await p.call("attack", { ...orb, target: "Goblin", leap: true }));
  assert.equal(second.hit, true);
  assert.equal(c(p.m.scene, "pc").slots!.find((x) => x.level === 1)!.left, 1, "one slot for the casting and its leap");
  assert.equal(c(p.m.scene, "goblin").hp, 194);
  no(await p.call("attack", { ...orb, target: "Goblin", leap: true }), /leap/);
});

test("no pair, no leap; a level 1 Orb leaps once; a level 2 Orb can leap twice", async () => {
  const plain = play(mine(caster()), faces([10, 20], [4, 8], [5, 8], [2, 8])), out = ok(await plain.call("attack", orb));
  assert.doesNotMatch(String(out.text), /leaps/);
  no(await plain.call("attack", { ...orb, target: "Goblin", leap: true }), /leap/);

  const once = play(mine(caster()), faces([10, 20], [4, 8], [4, 8], [2, 8], [10, 20], [1, 8], [1, 8], [3, 8]));
  ok(await once.call("attack", orb));
  assert.doesNotMatch(String(ok(await once.call("attack", { ...orb, target: "Goblin", leap: true })).text), /leaps to/, "level 1: one leap");

  const s = caster();
  s.combatants.push({ id: "wolf", name: "Wolf", ac: 5, hp: 50, maxHp: 50 });
  const twice = play(mine(s), faces([10, 20], [4, 8], [4, 8], [2, 8], [1, 8], [10, 20], [1, 8], [1, 8], [3, 8], [5, 8], [10, 20], [1, 8], [1, 8], [3, 8], [5, 8]));
  ok(await twice.call("attack", { ...orb, level: 2 }));
  assert.match(String(ok(await twice.call("attack", { ...orb, target: "Goblin", leap: true })).text), /leaps/);
  no(await twice.call("attack", { ...orb, target: "Orc", leap: true }), /once/i);
  const third = ok(await twice.call("attack", { ...orb, target: "Wolf", leap: true }));
  assert.match(String(third.text), /4d8/);
  assert.doesNotMatch(String(third.text), /leaps to/, "level 2: two leaps");
  assert.equal(c(twice.m.scene, "pc").slots!.find((x) => x.level === 2)!.left, 1);
});

test("Starry Wisp: the creature hit can't benefit from the Invisible condition until the end of the caster's next turn", async () => {
  const s = set(caster(), "orc", { conditions: ["Invisible"], ac: 5 });
  const p = play(mine(s), seeded(12)), out = ok(await p.call("attack", { attacker: "Tomas", attack: "Starry Wisp", target: "Orc" }));
  if (!out.hit) return;
  assert.match(String(out.text), /Invisible/);
  assert.ok(p.m.scene.lasting!.some((l) => l.on === "orc" && l.mods?.noInvisible));
});
