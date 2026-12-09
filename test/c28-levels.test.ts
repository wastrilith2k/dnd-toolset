// C28 (docs/plans/2026-12-09-c28-srd-wrong.md): what the sheet's numbers mean. checks is the plain ability modifier, and Jack of All Trades
// is the check tool's ("You can add half your Proficiency Bonus (round down) to any ability check you make that uses a skill proficiency you
// lack and that doesn't otherwise use your Proficiency Bonus"); and a class feature reads its class's level, not the character's. Rules
// paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0
// (https://creativecommons.org/licenses/by/4.0/legalcode).
import { test } from "node:test";
import assert from "node:assert/strict";
import { faces } from "./helpers.ts";
import { c, fight, mine, play, set } from "./features-helpers.ts";
import { brutalDice } from "../src/brutal.ts";
import { resolveFocus } from "../src/focus.ts";
import { reactionsOf } from "../src/reactions.ts";
import { classLevel } from "../src/sheet.ts";
import { auditScene } from "../src/audit.ts";
import type { Combatant } from "../src/types.ts";

const ok = (out: Record<string, unknown>) => { assert.equal(out.error, undefined, String(out.error)); return out; };
const bard = (more: Partial<Combatant> = {}) => set(fight(), "pc", { level: 9, levels: { bard: 9 }, prof: 4, ...more });

// (C28 review) what a mapping loses silently: a levels key that is no class name, and Jack of All Trades on a sheet with level alone
test("auditScene: a levels key that isn't a bare class name reads as no level; level alone gives no Jack of All Trades", () => {
  const notes = (more: Partial<Combatant>) => auditScene(set(fight(), "pc", more)).filter((n) => n.who === "Tomas" && n.field === "levels").map((n) => n.note).join(" | ");
  assert.match(notes({ level: 5, levels: { "Fighter (Champion)": 5 } }), /"Fighter \(Champion\)" is no class name/);
  assert.match(notes({ level: 5 }), /Jack of All Trades/);
  assert.equal(notes({ level: 5, levels: { fighter: 5 } }), "");
});

test("Jack of All Trades adds half prof to a skill check without proficiency: not to a proficient one, a plain check or Initiative", async () => {
  const p = play(bard({ skills: { Stealth: 7 } }), faces([10, 20], [10, 20], [10, 20], [10, 20]));
  const jack = ok(await p.call("check", { who: "Tomas", ability: "str", skill: "Athletics" }));
  assert.equal(jack.total, 10 + 3 + 2);
  assert.match(String(jack.text), /Jack of All Trades \+2/);
  assert.equal(ok(await p.call("check", { who: "Tomas", ability: "dex", skill: "Stealth" })).total, 17);
  assert.equal(ok(await p.call("check", { who: "Tomas", ability: "str" })).total, 13);
  const init = ok(await p.call("initiative", { who: ["Tomas"] }));
  assert.match(String(init.text), /Tomas[^.]*13/);
  const not = play(set(fight(), "pc", { level: 9, levels: { fighter: 9 }, prof: 4 }), faces([10, 20]));
  assert.equal(ok(await not.call("check", { who: "Tomas", ability: "str", skill: "Athletics" })).total, 13, "no Bard level, no trait");
  const trait = play(set(fight(), "pc", { traits: ["Jack of All Trades"], prof: 3 }), faces([10, 20]));
  assert.equal(ok(await trait.call("check", { who: "Tomas", ability: "str", skill: "Athletics" })).total, 14, "the trait: half of 3, rounded down");
});

// Indomitable "with a bonus equal to your Fighter level"; Deflect Attacks "1d10 plus your Dexterity modifier and Monk level", any damage
// type from Monk 13 (Deflect Energy); Flurry of Blows' three strikes at Monk 10 (Heightened Focus); Brutal Strike's 2d10 at Barbarian 17
test("classLevel: a sheet with levels reads its class's entry, none in that class is no level; a sheet without levels, its level", () => {
  const multi = { id: "x", name: "X", ac: 10, hp: 1, maxHp: 1, level: 12, levels: { Fighter: 9, wizard: 3 } } as Combatant;
  assert.deepEqual([classLevel(multi, "fighter"), classLevel(multi, "wizard"), classLevel(multi, "monk")], [9, 3, undefined]);
  assert.equal(classLevel({ ...multi, levels: undefined }, "monk"), 12, "a single-class sheet lists only level");
  assert.equal(brutalDice({ ...multi, level: 17, levels: { barbarian: 9, fighter: 8 } }), "1d10");
  assert.equal(brutalDice({ ...multi, level: 17, levels: undefined }), "2d10");
});

test("a multiclass sheet: Indomitable adds the Fighter level, Flurry of Blows counts the Monk level, Deflect Energy needs Monk 13", async () => {
  const p = play(set(fight(), "pc", { level: 12, levels: { fighter: 9, wizard: 3 }, indomitable: 1 }), faces([5, 20], [5, 20]));
  const out = ok(await p.call("save", { targets: ["Tomas"], ability: "wis", dc: 20, indomitable: ["Tomas"] }));
  assert.match(String(out.text), /Indomitable \(\+9, 0 left\)/);
  const monk = mine(set(fight(), "pc", { level: 10, levels: { monk: 9, fighter: 1 }, focus: { left: 2, max: 9 } }));
  const flurry = resolveFocus(monk, { who: "pc", use: "flurry" });
  assert.ok("scene" in flurry, "error" in flurry ? flurry.error : "");
  assert.equal(flurry.scene.turn!.flurry, 2, "Monk 9: two strikes, whatever the character level");
  const deflect = (levels: Record<string, number>) => reactionsOf(fight(), { ...c(fight(), "pc"), level: 13, levels, traits: ["Deflect Attacks"] }, { melee: true, types: ["fire"] });
  assert.deepEqual([deflect({ monk: 5, fighter: 8 }), deflect({ monk: 13 })], [[], ["Deflect Attacks"]]);
});
