// Mirror Image, Sanctuary and Warding Bond (docs/plans/2026-12-03-c18-wards.md), through dndTools with the schema parsed first. Rules paraphrased
// from the System Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0
// (https://creativecommons.org/licenses/by/4.0/legalcode).
import { test } from "node:test";
import assert from "node:assert/strict";
import { faces } from "./helpers.ts";
import { c, fight, mine, play, set } from "./features-helpers.ts";
import type { Lasting, Scene } from "../src/types.ts";

const none = faces();
const fx = (s: Scene, name: string) => (s.lasting ?? []).filter((l) => l.name === name);
const add = (s: Scene, ...ls: Lasting[]) => { s.lasting = [...(s.lasting ?? []), ...ls]; return s; };
/** s after one call that must succeed (the tool's own dice: none of these casts rolls) */
const after = async (s: Scene, tool: string, input: unknown) => { const p = play(s, none), out = await p.call(tool, input); assert.equal(out.error, undefined, String(out.error)); return p.m.scene; };
const axe = { attacker: "Orc", attack: "Greataxe", target: "Tomas" };

// Mirror Image

const mirrored = (s: Scene = fight()) => after(s, "effect", { caster: "Tomas", name: "Mirror Image" });

test("Mirror Image: three duplicates for a minute, no concentration, a level 2 slot", async () => {
  const s = await mirrored(set(fight(), "pc", { slots: [{ level: 2, left: 1, max: 1 }] })), l = fx(s, "Mirror Image")[0]!;
  assert.deepEqual([l.images, l.left, l.on, c(s, "pc").concentrating, c(s, "pc").slots![0]!.left], [3, 9, "pc", undefined, 0]);
  assert.match(String((await play(fight(), none).call("effect", { caster: "Tomas", name: "Mirror Image", targets: ["Goblin"] })).error), /Tomas only/);
});

test("Mirror Image: a hit rolls a d6 for each duplicate; any 3 or higher and a duplicate takes it", async () => {
  const p = play(await mirrored(), faces([10, 20], [2, 6], [5, 6], [1, 6])), out = await p.call("attack", axe);
  assert.deepEqual([out.hit, out.crit, out.mirror, out.damage, c(p.m.scene, "pc").hp], [false, false, { d6: [2, 5, 1], left: 2 }, undefined, 30]);
  assert.equal(fx(p.m.scene, "Mirror Image")[0]!.images, 2);
  assert.match(String(out.text), /a duplicate is hit instead/);
});

test("Mirror Image: no d6 at 3 or higher and the hit lands; a miss rolls no d6", async () => {
  const p = play(await mirrored(), faces([10, 20], [1, 6], [2, 6], [2, 6], [7, 12])), out = await p.call("attack", axe);
  assert.deepEqual([out.hit, (out.damage as { dealt: number }).dealt, fx(p.m.scene, "Mirror Image")[0]!.images, out.mirror], [true, 7, 3, undefined]);
  assert.match(String(out.text), /Mirror Image/);
  const q = play(await mirrored(), faces([2, 20])), miss = await q.call("attack", { attacker: "Goblin", attack: "Scimitar", target: "Tomas" });
  assert.deepEqual([miss.hit, fx(q.m.scene, "Mirror Image")[0]!.images], [false, 3]);
});

test("Mirror Image ends when its last duplicate is destroyed", async () => {
  const s = await mirrored();
  fx(s, "Mirror Image")[0]!.images = 1;
  const p = play(s, faces([10, 20], [3, 6])), out = await p.call("attack", axe);
  assert.deepEqual([out.hit, out.mirror, fx(p.m.scene, "Mirror Image").length], [false, { d6: [3], left: 0 }, 0]);
  assert.match(String(out.text), /Mirror Image ends/);
});

test("Mirror Image: a Blinded attacker, Blindsight and Truesight are unaffected; See Invisibility isn't", async () => {
  const blind = play(set(await mirrored(), "orc", { conditions: ["Blinded"] }), faces([10, 20], [10, 20], [7, 12]));
  assert.equal((await blind.call("attack", axe)).hit, true);
  for (const trait of ["Truesight", "Blindsight"]) {
    const p = play(set(await mirrored(), "orc", { traits: [trait] }), faces([10, 20], [7, 12]));
    assert.equal((await p.call("attack", axe)).hit, true, trait);
  }
  const p = play(set(await mirrored(), "orc", { traits: ["See Invisibility"] }), faces([10, 20], [4, 6], [1, 6], [1, 6]));
  assert.equal((await p.call("attack", axe)).hit, false);
});

test("Mirror Image: a held hit a duplicate takes waits for nothing, and a natural 20 is no Critical Hit on a duplicate", async () => {
  const p = play(await mirrored(), faces([10, 20], [4, 6], [1, 6], [1, 6])), out = await p.call("attack", { ...axe, hold: true });
  assert.deepEqual([out.hit, out.pending, p.m.scene.pending], [false, undefined, undefined]);
  const q = play(await mirrored(), faces([20, 20], [6, 6], [1, 6], [1, 6])), crit = await q.call("attack", axe);
  assert.deepEqual([crit.hit, crit.crit, crit.damage, c(q.m.scene, "pc").hp], [false, false, undefined, 30]);
});

test("Mirror Image: a hit a duplicate takes spends no Sneak Attack and deals no Graze", async () => {
  const image: Lasting = { name: "Mirror Image", by: "goblin", on: "goblin", left: 9, images: 3 };
  const p = play(add(set(fight(), "pc", { sneak: "2d6" }), image), faces([10, 20], [3, 6], [1, 6], [1, 6]));
  const out = await p.call("attack", { attacker: "Tomas", attack: "Dagger", target: "Goblin", ally: true });
  assert.deepEqual([out.hit, p.m.scene.turn?.sneak?.includes("pc") ?? false, c(p.m.scene, "goblin").hp], [false, false, 200]);
  const s = fight();
  c(s, "pc").attacks![0]!.mastery = "Graze";
  const q = play(add(s, image), faces([10, 20], [3, 6], [1, 6], [1, 6])), graze = await q.call("attack", { attacker: "Tomas", attack: "Greatsword", target: "Goblin" });
  assert.deepEqual([graze.hit, graze.damage, c(q.m.scene, "goblin").hp], [false, undefined, 200]);
});

// Sanctuary: Tomas wards the Goblin; the Orc attacks it (every save here is +0)

const warded = (s: Scene = fight()) => after(s, "effect", { caster: "Tomas", name: "Sanctuary", targets: ["Goblin"], dc: 13 });
const chop = { attacker: "Orc", attack: "Greataxe", target: "Goblin" };

test("Sanctuary: a Bonus Action, a minute, no concentration, and it needs the caster's dc", async () => {
  assert.match(String((await play(fight(), none).call("effect", { caster: "Tomas", name: "Sanctuary", targets: ["Goblin"] })).error), /dc/);
  const s = await warded(mine()), l = fx(s, "Sanctuary")[0]!;
  assert.deepEqual([l.sanctuary, l.left, l.on, s.turn?.bonus, c(s, "pc").concentrating], [13, 9, "goblin", "Sanctuary", undefined]);
});

test("Sanctuary: the attacker's WIS save made, the attack goes on", async () => {
  const p = play(await warded(), faces([15, 20], [10, 20], [7, 12])), out = await p.call("attack", chop);
  assert.deepEqual([out.sanctuary, out.hit, c(p.m.scene, "goblin").hp], ["saved", true, 193]);
  assert.match(String(out.text), /Sanctuary: Orc WIS save/);
});

test("Sanctuary: the save failed with no new target, the attack is lost and counted; the next attack saves again", async () => {
  const p = play(mine(await warded(set(fight(), "orc", { attacksPerAction: 2 })), "orc"), faces([5, 20], [15, 20], [10, 20], [7, 12])), out = await p.call("attack", chop);
  assert.deepEqual([out.sanctuary, out.hit, out.d20, out.damage, c(p.m.scene, "goblin").hp, p.m.scene.turn?.attacks], ["lost", false, [], undefined, 200, 1]);
  const again = await p.call("attack", chop);
  assert.deepEqual([again.sanctuary, again.hit, c(p.m.scene, "goblin").hp, p.m.scene.turn?.attacks], ["saved", true, 193, 2]);
});

test("Sanctuary: the save failed with instead, the attack is made on the new target, once", async () => {
  const p = play(mine(await warded(set(fight(), "orc", { attacksPerAction: 2 })), "orc"), faces([5, 20], [10, 20], [7, 12])), out = await p.call("attack", { ...chop, instead: "Tomas" });
  assert.deepEqual([out.target, out.sanctuary, out.hit, c(p.m.scene, "pc").hp, c(p.m.scene, "goblin").hp, p.m.scene.turn?.attacks], ["Tomas", "redirected", true, 23, 200, 1]);
  assert.match(String(out.text), /attacks Tomas instead/);
});

test("Sanctuary: a lost spell attack spends its slot", async () => {
  const s = set(fight(), "orc", { slots: [{ level: 1, left: 1, max: 1 }], attacks: [{ name: "Guiding Bolt", toHit: 5, spell: true, ranged: true, damage: [{ dice: "4d6", type: "radiant" }] }] });
  const p = play(await warded(s), faces([5, 20])), out = await p.call("attack", { attacker: "Orc", attack: "Guiding Bolt", target: "Goblin" });
  assert.deepEqual([out.sanctuary, c(p.m.scene, "orc").slots![0]!.left, c(p.m.scene, "goblin").hp, c(p.m.scene, "orc").concentrating], ["lost", 0, 200, undefined]);
});

test("Sanctuary: instead is checked before any die", async () => {
  const s = await warded();
  for (const instead of ["Nobody", "Goblin", "Orc"]) assert.ok((await play(s, none).call("attack", { ...chop, instead })).error, instead);
  const dead = set(structuredClone(s), "pc", { hp: 0, dead: true });
  assert.match(String((await play(dead, none).call("attack", { ...chop, instead: "Tomas" })).error), /dead/);
});

test("Sanctuary: Legendary Resistance isn't spent on its save", async () => {
  const p = play(await warded(set(fight(), "orc", { legendary: 1 })), faces([5, 20])), out = await p.call("attack", chop);
  assert.deepEqual([out.sanctuary, c(p.m.scene, "orc").legendary], ["lost", 1]);
});

test("Sanctuary ends when the warded creature makes an attack roll, casts a spell or deals damage", async () => {
  const p = play(await warded(), faces([10, 20], [3, 6])), out = await p.call("attack", { attacker: "Goblin", attack: "Scimitar", target: "Orc" });
  assert.equal(fx(p.m.scene, "Sanctuary").length, 0);
  assert.match(String(out.text), /Sanctuary ends on Goblin/);
  assert.equal(fx(await after(await warded(), "effect", { caster: "Goblin", name: "Bless", targets: ["Goblin"], free: true }), "Sanctuary").length, 0);
  const burn = { targets: ["Orc"], damage: [{ dice: "1d6", type: "fire" }], by: "Goblin" };
  const q = play(await warded(), faces([3, 6])), hurt = await q.call("damage", burn);
  assert.equal(fx(q.m.scene, "Sanctuary").length, 0);
  assert.match(String(hurt.text), /Sanctuary ends on Goblin/);
  const r = play(await warded(set(fight(), "orc", { immune: ["fire"] })), faces([3, 6]));
  await r.call("damage", burn);
  assert.equal(fx(r.m.scene, "Sanctuary").length, 1, "no damage dealt: it stays");
});

test("Sanctuary: a damaging spell aimed at the warded creature is lost on a failed save; an area never asks", async () => {
  const flame = { targets: ["Goblin"], dc: 12, source: "Sacred Flame", by: "Orc" }, s = () => warded(set(fight(), "orc", { level: 1 }));
  const p = play(await s(), faces([6, 8], [5, 20])), out = await p.call("save", flame);
  assert.deepEqual([(out.saves as unknown[]).length, c(p.m.scene, "goblin").hp], [0, 200]);
  assert.match(String(out.text), /Sanctuary: Orc WIS save[^.]*fail\. [^.]*lost/);
  const q = play(await s(), faces([6, 8], [15, 20], [3, 20]));
  await q.call("save", flame);
  assert.equal(c(q.m.scene, "goblin").hp, 194);
  const d6 = Array.from({ length: 8 }, (): [number, number] => [3, 6]);
  const r = play(await s(), faces(...d6, [10, 20], [10, 20])), ball = await r.call("save", { targets: ["Goblin", "Tomas"], dc: 12, source: "Fireball", by: "Orc", free: true });
  assert.deepEqual([c(r.m.scene, "goblin").hp, c(r.m.scene, "pc").hp], [176, 6]);
  assert.doesNotMatch(String(ball.text), /Sanctuary/);
});

test("Sanctuary: Magic Missile asks once however many darts name the warded creature", async () => {
  const p = play(await warded(), faces([3, 4], [5, 20])), out = await p.call("damage", { targets: ["Goblin", "Goblin", "Tomas"], source: "Magic Missile", by: "Orc", free: true });
  assert.deepEqual([c(p.m.scene, "goblin").hp, c(p.m.scene, "pc").hp], [200, 26]);
  assert.equal(String(out.text).match(/WIS save/g)?.length, 1);
});

test("Sanctuary: a grapple asks no save and leaves the ward", async () => {
  const p = play(await warded(set(fight(), "orc", { prof: 2 }))), out = await p.call("grapple", { attacker: "Orc", target: "Goblin" });
  assert.equal(out.error, undefined);
  assert.doesNotMatch(String(out.text), /Sanctuary|WIS save/);
  assert.equal(fx(p.m.scene, "Sanctuary").length, 1);
});

// Warding Bond: Tomas wards the Goblin

const bond = (s: Scene, caster: string, target: string) => after(s, "effect", { caster, name: "Warding Bond", targets: [target] });
const bonded = (s: Scene = fight()) => bond(s, "Tomas", "Goblin");
const fire = (on: string, dice: string) => ({ targets: [on], damage: [{ dice, type: "fire" }] });

test("Warding Bond: an hour, no concentration, +1 AC and +1 on saves", async () => {
  const s = set(await bonded(), "orc", { attacks: [{ name: "Club", toHit: 3, damage: [{ dice: "1d4", type: "bludgeoning" }] }] }), l = fx(s, "Warding Bond")[0]!;
  assert.deepEqual([l.left, l.by, l.on, c(s, "pc").concentrating], [599, "pc", "goblin", undefined]);
  const out = await play(s, faces([10, 20])).call("attack", { attacker: "Orc", attack: "Club", target: "Goblin" });
  assert.deepEqual([out.total, out.ac, out.hit], [13, 14, false]);
  const save = await play(s, faces([10, 20])).call("save", { targets: ["Goblin"], ability: "dex", dc: 11 });
  assert.equal((save.saves as { saved: boolean }[])[0]!.saved, true);
});

test("Warding Bond: Resistance to all damage, and the caster takes the same amount, untyped", async () => {
  const p = play(await bonded(), faces([9, 10])), out = await p.call("damage", fire("Goblin", "1d10"));
  assert.deepEqual([c(p.m.scene, "goblin").hp, c(p.m.scene, "pc").hp], [196, 26]);
  assert.match(String(out.text), /Warding Bond: Tomas takes the same 4/);
  const q = play(await bonded(set(fight(), "pc", { resist: ["fire"] })), faces([9, 10]));
  await q.call("damage", fire("Goblin", "1d10"));
  assert.equal(c(q.m.scene, "pc").hp, 26, "the share has no type: Resistance to fire doesn't halve it");
});

test("Warding Bond: damage its Temporary HP absorb is still damage taken, and nothing is shared of an Immunity", async () => {
  const p = play(await bonded(set(fight(), "goblin", { tempHp: 10 })), faces([9, 10]));
  await p.call("damage", fire("Goblin", "1d10"));
  assert.deepEqual([c(p.m.scene, "goblin").hp, c(p.m.scene, "goblin").tempHp, c(p.m.scene, "pc").hp], [200, 6, 26]);
  const q = play(await bonded(set(fight(), "goblin", { immune: ["fire"] })), faces([9, 10])), out = await q.call("damage", fire("Goblin", "1d10"));
  assert.equal(c(q.m.scene, "pc").hp, 30);
  assert.doesNotMatch(String(out.text), /takes the same/);
});

test("Warding Bond: the share is damage to the caster (its concentration save)", async () => {
  const s = add(set(await bonded(), "pc", { concentrating: "Bless" }), { name: "Bless", by: "pc", on: "pc", conc: true });
  const p = play(s, faces([10, 10], [15, 20])), out = await p.call("damage", fire("Goblin", "1d10"));
  assert.deepEqual([c(p.m.scene, "pc").hp, c(p.m.scene, "pc").concentrating], [25, "Bless"]);
  assert.match(String(out.text), /Concentration \(Bless\): Tomas CON save[^.]*vs DC 10/);
});

test("Warding Bond ends when its caster drops to 0 HP, or dies with no damage", async () => {
  const p = play(await bonded(set(fight(), "pc", { hp: 3 })), faces([10, 10])), out = await p.call("damage", fire("Goblin", "1d10"));
  assert.deepEqual([c(p.m.scene, "pc").hp, c(p.m.scene, "goblin").hp, fx(p.m.scene, "Warding Bond").length], [0, 195, 0]);
  assert.match(String(out.text), /Warding Bond ends on Goblin/);
  const q = play(await bonded(), none), kill = await q.call("damage", { targets: ["Tomas"], source: "Power Word Kill", by: "Orc", free: true });
  assert.deepEqual([c(q.m.scene, "pc").dead, fx(q.m.scene, "Warding Bond").length], [true, 0]);
  assert.match(String(kill.text), /Warding Bond ends on Goblin/);
});

test("Warding Bond ends when it is cast again on either creature, and is for another creature", async () => {
  const again = await bond(await bonded(), "Orc", "Goblin");
  assert.deepEqual(fx(again, "Warding Bond").map((l) => [l.by, l.on]), [["orc", "goblin"]]);
  const onCaster = await bond(await bonded(), "Orc", "Tomas");
  assert.deepEqual(fx(onCaster, "Warding Bond").map((l) => [l.by, l.on]), [["orc", "pc"]]);
  for (const targets of [["Tomas"], undefined]) assert.match(String((await play(fight(), none).call("effect", { caster: "Tomas", name: "Warding Bond", targets })).error), /another creature/);
});

test("Warding Bond: a chain passes the share on, halved at each warded link", async () => {
  const s = await bond(await bonded(), "Goblin", "Orc");
  assert.equal(fx(s, "Warding Bond").length, 2);
  const p = play(s, none);
  await p.call("damage", fire("Orc", "20"));
  assert.deepEqual([c(p.m.scene, "orc").hp, c(p.m.scene, "goblin").hp, c(p.m.scene, "pc").hp], [190, 195, 25]);
});

test("Warding Bond: a hand-built loop ends when a share halves to 0", async () => {
  const mods = { ac: 1, saveAll: 1, resist: ["all"] };
  const s = add(fight(), { name: "Warding Bond", by: "pc", on: "goblin", left: 599, mods }, { name: "Warding Bond", by: "goblin", on: "pc", left: 599, mods });
  const p = play(s, none);
  await p.call("damage", fire("Goblin", "16"));
  assert.deepEqual([c(p.m.scene, "goblin").hp, c(p.m.scene, "pc").hp], [190, 25]); // 8, then 2; 4, then 1
});

// review of 81da229
test("Sanctuary: Power Word Kill asks its caster's save too, and is lost on a failure", async () => {
  const kill = { targets: ["Goblin"], source: "Power Word Kill", by: "Orc", free: true };
  const p = play(await warded(), faces([5, 20])), out = await p.call("damage", kill);
  assert.equal(out.error, undefined, String(out.error));
  assert.match(String(out.text), /Sanctuary: Orc WIS save[^.]*fail\. Power Word Kill is lost on Goblin/);
  assert.deepEqual([c(p.m.scene, "goblin").dead, c(p.m.scene, "goblin").hp > 0], [undefined, true]);
  const q = play(await warded(set(fight(), "goblin", { hp: 50 })), faces([20, 20]));
  assert.equal((await q.call("damage", kill)).error, undefined);
  assert.equal(c(q.m.scene, "goblin").dead, true);
});
