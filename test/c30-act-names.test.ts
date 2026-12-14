// C30 (docs/plans/2026-12-14-c30-open-items.md), item 4: act's refusal of a feature with its own tool names the tool and what to send it, and
// that advice works. Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC
// (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
import { test } from "node:test";
import assert from "node:assert/strict";
import { seeded } from "../src/dice.ts";
import { c, fight, mine, play, set, uses } from "./features-helpers.ts";

const ok = (out: Record<string, unknown>) => { assert.equal(out.error, undefined, String(out.error)); return out; };

/** Tomas on his own turn with every feature, the Goblin Undead, the Orc hurt */
const table = () => {
  const s = mine(fight());
  set(s, "pc", { levels: { fighter: 5, cleric: 5, barbarian: 1, paladin: 3, bard: 3, druid: 4 }, checks: { str: 3, dex: 3, cha: 3, wis: 3, con: 2 }, spellDc: 14,
    uses: [uses("Rage", 2, 2), uses("Action Surge", 1, 1), uses("Second Wind", 2, 2), uses("Lay on Hands", 20, 20), uses("Channel Divinity", 4, 4), uses("Bardic Inspiration", 3, 3)],
    wild: { level: 4, left: 2 }, hp: 10 });
  set(s, "goblin", { type: "Undead" });
  set(s, "orc", { hp: 50 });
  return play(s, seeded(7));
};

/** act's answer for feature, then the call it names */
const follow = async (feature: string, advice: RegExp[], tool: string, input: unknown, p = table()) => {
  const out = await p.call("act", { who: "Tomas", action: "Bonus Action", feature });
  for (const re of [/Nothing was done/, ...advice]) assert.match(String(out.error), re, feature);
  return ok(await p.call(tool, input));
};

test("Rage: effect", async () => {
  await follow("Rage", [/call effect \(caster: "Tomas", name: "Rage"\)/], "effect", { caster: "Tomas", name: "Rage" });
});

test("Action Surge: extraAction: true on the call that takes the extra action", async () => {
  const p = table();
  ok(await p.call("act", { who: "Tomas", action: "Dash" }));
  await follow("Action Surge", [/extraAction: true/], "act", { who: "Tomas", action: "Dash", extraAction: true }, p);
  assert.equal(c(p.m.scene, "pc").uses!.find((u) => u.name === "Action Surge")!.left, 0);
});

test("Second Wind: heal", async () => {
  const out = await follow("Second Wind", [/call heal \(source: "Second Wind", by: "Tomas", targets: \["Tomas"\]\)/], "heal", { source: "Second Wind", by: "Tomas", targets: ["Tomas"] });
  assert.ok(out);
});

test("Lay on Hands: heal with amount", async () => {
  await follow("Lay on Hands", [/call heal \(source: "Lay on Hands", by: "Tomas", targets, amount/], "heal", { source: "Lay on Hands", by: "Tomas", targets: ["Orc"], amount: 5 });
});

test("Channel Divinity: Divine Spark by heal or save, Turn Undead by save", async () => {
  const advice = [/heal \(source: "Divine Spark", by: "Tomas", targets\)/, /save \(source: "Divine Spark", by: "Tomas", targets, damageType/, /save \(source: "Turn Undead", by: "Tomas", targets\)/];
  await follow("Channel Divinity", advice, "heal", { source: "Divine Spark", by: "Tomas", targets: ["Orc"] });
  await follow("Channel Divinity", advice, "save", { source: "Divine Spark", by: "Tomas", targets: ["Orc"], damageType: "radiant" });
  await follow("Channel Divinity", advice, "save", { source: "Turn Undead", by: "Tomas", targets: ["Goblin"] });
  const option = async (trait: string, say: RegExp, tool: string, input: unknown) => {
    const p = table();
    set(p.m.scene, "pc", { traits: [trait] });
    await follow("Channel Divinity", [say, /Divine Sense has no tool/], tool, input, p);
  };
  await option("Abjure Foes", /save source: "Abjure Foes"/, "save", { source: "Abjure Foes", by: "Tomas", targets: ["Orc"] });
  await option("Sacred Weapon", /effect \(caster: "Tomas", name: "Sacred Weapon", weapon\)/, "effect", { caster: "Tomas", name: "Sacred Weapon", weapon: "Greatsword" });
  await option("Preserve Life", /heal \(by: "Tomas", spell: "Preserve Life", targets, split/, "heal", { by: "Tomas", spell: "Preserve Life", targets: ["Orc"], split: [10] });
});

test("Bardic Inspiration: inspire", async () => {
  await follow("Bardic Inspiration", [/call inspire \(bard: "Tomas", target/], "inspire", { bard: "Tomas", target: "Orc" });
});

test("Wild Shape: wild_shape", async () => {
  await follow("Wild Shape", [/call wild_shape \(who: "Tomas", beast/], "wild_shape", { who: "Tomas", beast: "Wolf" });
});
