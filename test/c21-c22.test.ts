// C21 and C22 together (the merge of origin/main bfcf8e7 into C22): a cantrip's level dice against the sheet's level and the refusal of typed
// dice; Vitriolic Sphere, Acid Arrow and Chromatic Orb against the sheet's spell save DC and the damage tool's refusals; thrown gear and
// Quivering Palm keep their own DC beside spellDc; a hit the tool holds by itself carries its stat block's riders, which land or don't with the
// reaction's outcome. Through dndTools with the schema parsed. Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the
// Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
import { test } from "node:test";
import assert from "node:assert/strict";
import { seeded } from "../src/dice.ts";
import { BEASTS } from "../src/beasts.ts";
import { startTurn } from "../src/scene.ts";
import { c, fight, mine, play, set } from "./features-helpers.ts";
import { faces } from "./helpers.ts";
import type { Combatant, Scene } from "../src/types.ts";

const ok = (out: Record<string, unknown>) => { assert.equal(out.error, undefined, String(out.error)); return out; };
const no = (out: Record<string, unknown>, re: RegExp) => assert.match(String(out.error), re);
const SLOTS = [{ level: 1, left: 4, max: 4 }, { level: 2, left: 4, max: 4 }, { level: 3, left: 4, max: 4 }, { level: 4, left: 2, max: 2 }];
const mage = (more: Partial<Combatant> = {}) => mine(set(fight(), "pc", { spellDc: 17, spellMod: 3, spellAbility: "int", slots: structuredClone(SLOTS), ...more }));
const prone = (s: Scene, id: string) => !!c(s, id).conditions?.includes("Prone");
/** a Wolf (its table Bite, sure to hit, with Graze for the miss case) against Tomas, who has the given reaction */
const wolf = (traits: string[], more: Partial<Combatant> = {}): Scene => {
  const bite = { ...structuredClone(BEASTS["Wolf"]!.attacks[0]!), toHit: 4, mod: 2, mastery: "Graze" as const };
  return mine(set(set(fight(), "orc", { attacks: [bite], attacksPerAction: 2 }), "pc", { traits, size: "Medium", ac: 15, ...more }), "orc");
};
const bite = { attacker: "Orc", attack: "Bite", target: "Tomas" };

test("a cantrip: the attack rolls the sheet's level's dice (C21), and the damage tool takes none typed under its name (C22)", async () => {
  const p = play(mage(), seeded(4)), out = ok(await p.call("attack", { attacker: "Tomas", attack: "Fire Bolt", target: "Orc", hold: false })); // level 9, the entry lists 1d10
  assert.match(String(out.text), /(2d10|miss)/);
  no(await p.call("damage", { targets: ["Orc"], by: "Tomas", source: "Fire Bolt", damage: [{ dice: "2d10", type: "fire" }] }), /call attack/);
  no(await play(mage(), seeded(4)).call("save", { targets: ["Orc"], source: "Sacred Flame", by: "Tomas", damage: [{ dice: "4d8", type: "radiant" }] }), /leave damage out/);
});

test("Vitriolic Sphere: the sheet's DC, no typed dice, and its later acid still dealt by turn", async () => {
  const p = play(mage(), seeded(9));
  no(await p.call("save", { source: "Vitriolic Sphere", by: "Tomas", targets: ["Orc"], damage: [{ dice: "20d4", type: "acid" }] }), /leave damage out/);
  const out = ok(await p.call("save", { source: "Vitriolic Sphere", by: "Tomas", targets: ["Orc"], dc: 30 }));
  assert.equal(out.dc, 17);
  assert.match(String(out.text), /spell save DC is 17 on its sheet: the 30 given is not used/);
  no(await p.call("damage", { targets: ["Orc"], by: "Tomas", source: "Vitriolic Sphere", damage: [{ dice: "5d4", type: "acid" }] }), /call save/); // the later acid is the turn tool's
});

test("Acid Arrow and Chromatic Orb are the attack tool's: damage under their names is refused", async () => {
  const p = play(mage(), seeded(4));
  for (const source of ["Acid Arrow", "Chromatic Orb"]) no(await p.call("damage", { targets: ["Orc"], by: "Tomas", source, damage: [{ dice: "9d8", type: "acid" }] }), /call attack/);
  assert.equal(c(p.m.scene, "orc").hp, 200);
});

test("thrown gear and Quivering Palm keep their own DC (8 + modifier + Proficiency Bonus) on a sheet with a spell save DC", async () => {
  const thrower = play(mage({ attacksPerAction: 2 }), seeded(2)), acid = ok(await thrower.call("save", { source: "Acid", by: "Tomas", targets: ["Orc"], dc: 1 }));
  assert.equal(acid.dc, 15); // 8 + DEX 3 + PB 4, not spellDc 17
  assert.doesNotMatch(String(acid.text), /spell save DC/);
  assert.equal(ok(await thrower.call("save", { source: "Acid", by: "Tomas", targets: ["Orc"] })).dc, 15); // and no dc asked for: the tool's own
  no(await play(mage({ attacksPerAction: 2 }), seeded(2)).call("save", { source: "Acid", by: "Tomas", targets: ["Orc"], notSheet: "item" }), /notSheet/); // nothing of the sheet's spell numbers is in it
  const monk = play(mage({ traits: ["Martial Arts", "Quivering Palm"], focus: { left: 5, max: 5 }, attacksPerAction: 2 }), seeded(6));
  set(monk.m.scene, "orc", { ac: 5 });
  assert.equal(ok(await monk.call("attack", { attacker: "Tomas", attack: "Unarmed Strike", target: "Orc" })).hit, true);
  ok(await monk.call("focus", { who: "Tomas", use: "quivering_palm", target: "Orc" }));
  assert.equal(ok(await monk.call("save", { source: "Quivering Palm", by: "Tomas", targets: ["Orc"], dc: 5 })).dc, 13); // 8 + WIS 1 + PB 4
});

test("a held Wolf Bite's Prone lands with the hit: on react none, and halved by Uncanny Dodge all the same", async () => {
  const sure = () => set(wolf(["Uncanny Dodge"]), "pc", { ac: 5 });
  const none = play(sure(), seeded(2));
  assert.equal(ok(await none.call("attack", bite)).pending, true);
  assert.equal(prone(none.m.scene, "pc"), false, "not before the hit lands");
  assert.match(String(ok(await none.call("react", { reaction: "none" })).text), /Tomas is Prone/);
  assert.equal(prone(none.m.scene, "pc"), true);
  const dodge = play(sure(), seeded(2));
  ok(await dodge.call("attack", bite));
  assert.match(String(ok(await dodge.call("react", { reaction: "Uncanny Dodge" })).text), /Tomas is Prone/); // still a hit
});

test("a held Wolf Bite that Shield turns into a miss: Graze's damage, and no Prone", async () => {
  const p = play(wolf(["Shield"], { slots: structuredClone(SLOTS) }), faces([11, 20], [3, 6], [3, 6])); // 11 + 4 = 15: a hit on AC 15, a miss on Shield's 20
  assert.equal(ok(await p.call("attack", bite)).pending, true);
  const was = c(p.m.scene, "pc").hp;
  const out = ok(await p.call("react", { reaction: "Shield" }));
  assert.equal(out.hit, false);
  assert.match(String(out.text), /Graze/);
  assert.equal(c(p.m.scene, "pc").hp, was - 2);
  assert.equal(prone(p.m.scene, "pc"), false);
  assert.doesNotMatch(String(out.text), /Prone/);
});

test("startTurn lands a held hit with its rider; a held charge keeps its extra damage and Prone", async () => {
  const p = play(set(wolf(["Uncanny Dodge"]), "pc", { ac: 5 }), seeded(2));
  assert.equal(ok(await p.call("attack", bite)).pending, true);
  const next = startTurn(p.m.scene, "pc", seeded(1));
  assert.equal(next.pending, undefined);
  assert.equal(prone(next, "pc"), true);
  const boar = play(set(wolf(["Uncanny Dodge"]), "pc", { ac: 5 }), seeded(2));
  c(boar.m.scene, "orc").attacks![0]!.riders = structuredClone(BEASTS["Boar"]!.attacks[0]!.riders);
  assert.equal(ok(await boar.call("attack", { ...bite, charged: true })).pending, true);
  assert.match(String(ok(await boar.call("react", { reaction: "none" })).text), /On the charge: 1d6 = .* piercing.*Tomas is Prone/);
});
