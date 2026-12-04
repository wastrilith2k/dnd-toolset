// Class features that move HP and limited uses (docs/plans/2026-12-03-c16-features.md), through dndTools with the schema parsed first. Rules paraphrased
// from the System Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0
// (https://creativecommons.org/licenses/by/4.0/legalcode).
import { test } from "node:test";
import assert from "node:assert/strict";
import { faces } from "./helpers.ts";
import { c, fight, mine, play, set, uses } from "./features-helpers.ts";

const used = (s: Parameters<typeof c>[0], name: string) => c(s, "pc").uses!.find((u) => u.name === name)!.left;

test("Disciple of Life adds 2 + the slot level; Supreme Healing takes the dice at their maximum", async () => {
  const cleric = (traits: string[]) => set(set(fight(), "pc", { traits: [...traits, "Channel Divinity"] }), "orc", { hp: 1 }); // (C25) a feature needs its owner
  const cure = { targets: ["Orc"], spell: "Cure Wounds", by: "Tomas", level: 1, mod: 3 };
  const life = play(cleric(["Disciple of Life"]), faces([4, 8], [4, 8]));
  await life.call("heal", cure);
  assert.equal(c(life.m.scene, "orc").hp, 1 + 11 + 3);
  const supreme = play(cleric(["Supreme Healing"]));
  await supreme.call("heal", cure);
  assert.equal(c(supreme.m.scene, "orc").hp, 1 + 16 + 3);
  const spark = play(cleric(["Supreme Healing"]));
  await spark.call("heal", { targets: ["Orc"], source: "Divine Spark", by: "Tomas" }); // (C22) the tool computes it: a level 9 Cleric with WIS +1 heals 2d8+1, and other dice are refused
  assert.equal(c(spark.m.scene, "orc").hp, 1 + 17);
  const potion = play(cleric(["Disciple of Life", "Supreme Healing"]), faces([1, 4], [1, 4]));
  await potion.call("heal", { targets: ["Orc"], spell: "Potion of Healing" });
  assert.equal(c(potion.m.scene, "orc").hp, 1 + 4, "a potion is neither");
});

test("Preserve Life shares 5 x level, no one above half, only the Bloodied", async () => {
  const s = () => set(set(set(fight(), "pc", { level: 5, traits: ["Preserve Life"], uses: [uses("Channel Divinity", 2, 2)] }), "orc", { hp: 90 }), "goblin", { hp: 1 });
  const base = { spell: "Preserve Life", by: "Tomas", targets: ["Orc", "Goblin"] };
  const p = play(s());
  assert.equal((await p.call("heal", { ...base, split: [15, 10] })).error, undefined);
  assert.deepEqual([c(p.m.scene, "orc").hp, c(p.m.scene, "goblin").hp, used(p.m.scene, "Channel Divinity")], [100, 11, 1]);
  assert.ok((await play(s()).call("heal", { ...base, split: [20, 10] })).error, "over 25");
  assert.ok((await play(s()).call("heal", { ...base, split: [20] })).error);
  assert.ok((await play(set(s(), "orc", { hp: 150 })).call("heal", { ...base, split: [5, 5] })).error, "not Bloodied");
});

test("Restoring Touch removes more conditions, 5 points each", async () => {
  const paladin = (traits: string[]) => mine(set(set(fight(), "pc", { traits, uses: [uses("Lay on Hands", 30, 30)] }), "orc", { conditions: ["Blinded", "Frightened"] }));
  const hands = { targets: ["Orc"], by: "Tomas", source: "Lay on Hands", amount: 0, cure: ["Blinded", "Frightened"] };
  const p = play(paladin(["Restoring Touch"]));
  assert.equal((await p.call("heal", hands)).error, undefined);
  assert.deepEqual([c(p.m.scene, "orc").conditions, used(p.m.scene, "Lay on Hands")], [undefined, 20]);
  assert.ok((await play(paladin([])).call("heal", hands)).error);
});

test("regain: Font of Inspiration, Wild Resurgence, Magical Cunning, Uncanny Metabolism, Persistent Rage", async () => {
  const slots = [{ level: 1, left: 2, max: 4 }, { level: 3, left: 0, max: 3, pact: true as const }];
  const s = (traits: string[], list: ReturnType<typeof uses>[]) => set(fight(), "pc", { traits, uses: list, slots: structuredClone(slots) });
  const bard = play(s(["Font of Inspiration"], [uses("Bardic Inspiration", 0, 3)]));
  assert.equal((await bard.call("regain", { who: "Tomas", feature: "Font of Inspiration", level: 1 })).error, undefined);
  assert.deepEqual([used(bard.m.scene, "Bardic Inspiration"), c(bard.m.scene, "pc").slots![0]!.left], [1, 1]);
  const druid = play(mine(set(s(["Wild Resurgence"], [uses("Wild Resurgence", 1, 1)]), "pc", { wild: { level: 5, left: 0 } })));
  await druid.call("regain", { who: "Tomas", feature: "Wild Resurgence", level: 1 });
  assert.equal(c(druid.m.scene, "pc").wild!.left, 1);
  assert.ok((await druid.call("regain", { who: "Tomas", feature: "Wild Resurgence", level: 1 })).error, "once a turn, and it has a use");
  await druid.call("regain", { who: "Tomas", feature: "Wild Resurgence", toSlot: true });
  assert.deepEqual([c(druid.m.scene, "pc").wild!.left, c(druid.m.scene, "pc").slots![0]!.left, used(druid.m.scene, "Wild Resurgence")], [0, 2, 0]);
  const lock = play(s(["Magical Cunning"], [uses("Magical Cunning", 1, 1)]));
  await lock.call("regain", { who: "Tomas", feature: "Magical Cunning" });
  assert.equal(c(lock.m.scene, "pc").slots![1]!.left, 2);
  assert.ok((await lock.call("regain", { who: "Tomas", feature: "Magical Cunning" })).error);
  const monk = play(set(s(["Uncanny Metabolism"], [uses("Uncanny Metabolism", 1, 1)]), "pc", { focus: { left: 1, max: 9 }, hp: 2 }), faces([5, 8]));
  await monk.call("regain", { who: "Tomas", feature: "Uncanny Metabolism" });
  assert.deepEqual([c(monk.m.scene, "pc").focus!.left, c(monk.m.scene, "pc").hp], [9, 2 + 9 + 5]);
  const rage = play(s(["Persistent Rage"], [uses("Rage", 0, 5), uses("Persistent Rage", 1, 1)]));
  await rage.call("regain", { who: "Tomas", feature: "Persistent Rage" });
  assert.deepEqual([used(rage.m.scene, "Rage"), used(rage.m.scene, "Persistent Rage")], [5, 0]);
  assert.ok((await play(fight()).call("regain", { who: "Tomas", feature: "Magical Cunning" })).error, "no trait");
});

test("Slow Fall, Tireless and Relentless Hunter", async () => {
  const fall = play(set(fight(), "pc", { level: 4, traits: ["Slow Fall"] }), faces([6, 6], [6, 6], [6, 6], [6, 6], [6, 6]));
  assert.equal((await fall.call("damage", { targets: ["Tomas"], fall: 50, slowFall: ["Tomas"] })).error, undefined);
  assert.equal(c(fall.m.scene, "pc").hp, 30 - 10);
  assert.ok((await play(fight()).call("damage", { targets: ["Tomas"], fall: 50, slowFall: ["Tomas"] })).error);
  const tired = play(set(fight(), "pc", { traits: ["Tireless"], exhaustion: 2 }));
  await tired.call("rest", { kind: "short", who: ["Tomas"] });
  assert.equal(c(tired.m.scene, "pc").exhaustion, 1);
  const hunter = play(set(fight(), "pc", { traits: ["Relentless Hunter"], concentrating: "Hunter's Mark" }), faces());
  await hunter.call("damage", { targets: ["Tomas"], damage: [{ dice: "5", type: "fire" }] });
  assert.equal(c(hunter.m.scene, "pc").concentrating, "Hunter's Mark");
});
