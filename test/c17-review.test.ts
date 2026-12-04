// C17's review findings (docs/plans/2026-12-03-c17-high-level.md), through dndTools with the schema parsed first. Rules paraphrased from the System
// Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0
// (https://creativecommons.org/licenses/by/4.0/legalcode).
import { test } from "node:test";
import assert from "node:assert/strict";
import { faces } from "./helpers.ts";
import { c, fight, play, set, uses } from "./features-helpers.ts";

test("a Boon of Fate penalty that can't turn an Indomitable Might save leaves it a success", async () => {
  const s = set(set(fight(), "pc", { traits: ["Indomitable Might"], scores: { str: 20 } }), "goblin", { traits: ["Boon of Fate"], uses: [uses("Boon of Fate", 1, 1)] });
  const p = play(s, faces([2, 20])), out = await p.call("save", { targets: ["Tomas"], ability: "str", dc: 18, conditions: ["Prone"], fate: "Goblin", fatePenalty: true });
  assert.equal((out.saves as { saved: boolean }[])[0]!.saved, true);
  assert.equal(c(p.m.scene, "pc").conditions, undefined);
  assert.equal(c(p.m.scene, "goblin").uses![0]!.left, 1, "not spent");
});

test("Beast Spells: the Druid's own spell attacks stay in the form, and its attacks come back after it", async () => {
  const p = play(set(fight(), "pc", { wild: { level: 18, left: 4 } }), faces([15, 20], [6, 10], [6, 10])); // (C21) a level 9 caster's Fire Bolt is 2d10
  await p.call("wild_shape", { who: "Tomas", beast: "Wolf" });
  assert.deepEqual(c(p.m.scene, "pc").attacks!.map((a) => a.name), ["Bite", "Fire Bolt"]);
  const bolt = await p.call("attack", { attacker: "Tomas", attack: "Fire Bolt", target: "Orc" });
  assert.equal(bolt.hit, true);
  await p.call("end", { who: "Tomas", what: "Wild Shape" });
  assert.deepEqual(c(p.m.scene, "pc").attacks!.map((a) => a.name), ["Greatsword", "Dagger", "Fire Bolt"]);
  const young = play(set(fight(), "pc", { wild: { level: 17, left: 4 } }));
  await young.call("wild_shape", { who: "Tomas", beast: "Wolf" });
  assert.deepEqual(c(young.m.scene, "pc").attacks!.map((a) => a.name), ["Bite"]);
});

test("Peerless Aim's hit, held: Shield's AC can't turn it into a miss", async () => {
  const s = set(set(fight(), "pc", { traits: ["Boon of Combat Prowess"] }), "orc", { ac: 48, traits: ["Shield"] });
  const p = play(s, faces([5, 20], [3, 6], [4, 6]));
  await p.call("attack", { attacker: "Tomas", attack: "Greatsword", target: "Orc", prowess: true, hold: true });
  const out = await p.call("react", { reaction: "Shield" });
  assert.equal(out.hit, true);
  assert.match(String(out.text), /Peerless Aim/);
  assert.equal(c(p.m.scene, "orc").hp, 190);
});

test("Stroke of Luck and the Boon of Fate on a save with no roll: said, nothing spent", async () => {
  const s = set(fight(), "pc", { traits: ["Stroke of Luck"], uses: [uses("Stroke of Luck", 1, 1)], conditions: ["Paralyzed"] });
  const p = play(s, faces()), out = await p.call("save", { targets: ["Tomas"], ability: "dex", dc: 12, strokeOfLuck: ["Tomas"] });
  assert.match(String(out.text), /Stroke of Luck not applied: no roll/);
  assert.equal(c(p.m.scene, "pc").uses![0]!.left, 1);
});

test("regain's text ends with one full stop", async () => {
  const s = set(fight(), "pc", { traits: ["Magical Cunning"], uses: [uses("Magical Cunning", 1, 1)], slots: [{ level: 3, left: 0, max: 2, pact: true }] });
  assert.doesNotMatch(String((await play(s).call("regain", { who: "Tomas", feature: "Magical Cunning" })).text), /\.\.|;\./);
});

test("Arcane Apotheosis on Seeking and Empowered frees Empowered", async () => {
  const s = set(fight(), "pc", { traits: ["Arcane Apotheosis"], sorcery: { left: 5, max: 5 }, metamagic: ["Seeking", "Empowered"] });
  s.lasting = [{ name: "Innate Sorcery", by: "pc", on: "pc", left: 10 }];
  s.turn = { actor: "pc" };
  const p = play(s, faces([15, 20], [6, 10], [6, 10])), out = await p.call("attack", { attacker: "Tomas", attack: "Fire Bolt", target: "Orc", metamagic: ["seeking", "empowered"] }); // (C21) 2d10 at level 9
  assert.match(String(out.text), /Empowered Spell: free \(Arcane Apotheosis\)/);
  assert.equal(c(p.m.scene, "pc").sorcery!.left, 5, "Seeking, never used on a hit, cost nothing");
});
