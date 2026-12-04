// C22 (docs/plans/2026-12-04-c22-fixed-numbers.md), the evaluation's finding 4: the class and species features whose numbers the rules fix
// (Second Wind, Divine Spark, Turn Undead, a Dragonborn's Breath Weapon and the like) compute them from the sheet, and the healing spells the
// heal tool didn't know. Through dndTools with the schema parsed. Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the
// Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
import { test } from "node:test";
import assert from "node:assert/strict";
import { seeded } from "../src/dice.ts";
import { c, fight, mine, play, set, uses } from "./features-helpers.ts";
import type { Combatant, Scene } from "../src/types.ts";

const ok = (out: Record<string, unknown>) => { assert.equal(out.error, undefined, String(out.error)); return out; };
const no = (out: Record<string, unknown>, re: RegExp) => assert.match(String(out.error), re);
const hurt = (more: Partial<Combatant> = {}) => set(fight(), "pc", { hp: 1, ...more }); // Tomas: level 9, PB 4, STR 3, CON 2, WIS 1, CHA 3
const bare = (more: Partial<Combatant> = {}) => { const s = hurt(more); delete c(s, "pc").level; return s; };
const weak = (s: Scene, id = "goblin") => set(s, id, { saves: { str: -30, dex: -30, con: -30, int: -30, wis: -30, cha: -30 } });
const wind = { targets: ["Tomas"], source: "Second Wind", by: "Tomas" };

// "regain Hit Points equal to 1d10 plus your Fighter level"
test("Second Wind: 1d10 + the sheet's level, with no dice typed; 5d10+50 is refused with or without a level on the sheet", async () => {
  const p = play(hurt({ uses: [uses("Second Wind", 2, 2)] }), seeded(3));
  assert.match(String(ok(await p.call("heal", wind)).text), /Second Wind: 1d10\+9 /);
  assert.equal(c(p.m.scene, "pc").uses![0]!.left, 1);
  no(await p.call("heal", { ...wind, dice: "5d10+50" }), /1d10\+9/);
  ok(await p.call("heal", { ...wind, dice: "1d10+9" }));
  const q = play(bare({ traits: ["Second Wind"] }), seeded(3));
  ok(await q.call("heal", { ...wind, dice: "1d10+5" }));
  no(await q.call("heal", { ...wind, dice: "5d10+50" }), /1d10 \+ its level/);
  no(await q.call("heal", wind), /level/);
});

// "Roll 1d8 and add your Wisdom modifier ... an additional d8 when you reach Cleric levels 7 (2d8), 13 (3d8), and 18 (4d8)"
test("Divine Spark: its d8s by level and the WIS modifier, healing or a CON save against the spell save DC for half", async () => {
  const p = play(set(hurt({ spellDc: 15, traits: ["Channel Divinity"] }), "goblin", { hp: 1 }), seeded(3));
  assert.match(String(ok(await p.call("heal", { targets: ["Goblin"], source: "Divine Spark", by: "Tomas" })).text), /Divine Spark: 2d8\+1 /);
  no(await p.call("heal", { targets: ["Goblin"], source: "Divine Spark", by: "Tomas", dice: "9d8+3" }), /2d8\+1/);
  const save = ok(await p.call("save", { targets: ["Orc"], source: "Divine Spark", by: "Tomas", damageType: "necrotic" }));
  assert.deepEqual([save.ability, save.dc], ["con", 15]);
  assert.match(String(save.text), /2d8\+1 = .* necrotic/);
  no(await p.call("save", { targets: ["Orc"], source: "Divine Spark", by: "Tomas", damage: [{ dice: "9d8+3", type: "radiant" }] }), /2d8\+1/);
  no(await p.call("save", { targets: ["Orc"], source: "Divine Spark", by: "Tomas", damageType: "fire" }), /radiant or necrotic/);
  // no level on the sheet: typed, in the rule's shape
  const q = play(bare({ spellDc: 15, traits: ["Channel Divinity"] }), seeded(3));
  ok(await q.call("save", { targets: ["Orc"], source: "Divine Spark", by: "Tomas", damage: [{ dice: "3d8+4", type: "radiant" }] }));
  no(await q.call("save", { targets: ["Orc"], source: "Divine Spark", by: "Tomas", damage: [{ dice: "9d8+3", type: "radiant" }] }), /1d8 to 4d8/);
});

// "Each Undead of your choice ... Wisdom saving throw. If the creature fails its save, it has the Frightened and Incapacitated conditions for 1 minute"
test("Turn Undead: Undead only, a WIS save against the spell save DC, Frightened and Incapacitated for 10 rounds until damage, all the tool's", async () => {
  const s = weak(set(set(hurt({ spellDc: 15, traits: ["Channel Divinity"] }), "goblin", { type: "undead" }), "orc", { type: "humanoid" }));
  const p = play(s, seeded(3));
  no(await p.call("save", { targets: ["Orc"], source: "Turn Undead", by: "Tomas" }), /Orc is humanoid.*Undead/);
  no(await p.call("save", { targets: ["Goblin"], source: "Turn Undead", by: "Tomas", conditions: ["Stunned"] }), /conditions/);
  no(await p.call("save", { targets: ["Goblin"], source: "Turn Undead", by: "Tomas", ability: "cha" }), /WIS/);
  const out = ok(await p.call("save", { targets: ["Goblin"], source: "Turn Undead", by: "Tomas" }));
  assert.deepEqual([out.ability, out.dc], ["wis", 15]);
  assert.deepEqual(p.m.scene.lasting?.[0], { name: "Turn Undead", by: "pc", on: "goblin", conditions: ["Frightened", "Incapacitated"], left: 9, hurtEnds: true });
  assert.deepEqual(c(p.m.scene, "goblin").conditions, ["Frightened", "Incapacitated"]);
});

// "roll a number of d8s equal to your Wisdom modifier (minimum of 1d8) ... takes Radiant damage ... This damage doesn't end the turn effect"
test("Sear Undead (the trait): WIS modifier d8s of Radiant damage on a failure, and the turning stays", async () => {
  const s = weak(set(hurt({ spellDc: 15, traits: ["Sear Undead", "Channel Divinity"], checks: { wis: 3 } }), "goblin", { type: "undead" }));
  const p = play(s, seeded(3));
  const out = ok(await p.call("save", { targets: ["Goblin"], source: "Turn Undead", by: "Tomas" }));
  assert.match(String(out.text), /3d8 = .* radiant/);
  assert.equal(p.m.scene.lasting?.[0]?.name, "Turn Undead");
  assert.ok(c(p.m.scene, "goblin").hp < 200);
});

// "Dexterity saving throw (DC 8 plus your Constitution modifier and Proficiency Bonus) ... 1d10 ... levels 5 (2d10), 11 (3d10), and 17 (4d10)"
test("a Dragonborn's Breath Weapon: DEX, DC 8 + CON + PB, its d10s by level in the sheet's damage type, a use spent", async () => {
  const p = play(hurt({ breath: "lightning", uses: [{ name: "Breath Weapon", left: 2, max: 4, back: "long", replaces: true }] }), seeded(3));
  const out = ok(await p.call("save", { targets: ["Orc", "Goblin"], source: "Breath Weapon", by: "Tomas", dc: 30 }));
  assert.deepEqual([out.ability, out.dc], ["dex", 14]);
  assert.match(String(out.text), /2d10 = .* lightning/);
  assert.equal(c(p.m.scene, "pc").uses![0]!.left, 1);
  no(await p.call("save", { targets: ["Orc"], source: "Breath Weapon", by: "Tomas", damage: [{ dice: "9d10", type: "lightning" }] }), /2d10/);
  // the evaluation's reproduction: no damage on a sheet that can't give it spent the use and dealt nothing
  const q = play(bare({ uses: [{ name: "Breath Weapon", left: 2, max: 4 }] }), seeded(3));
  no(await q.call("save", { targets: ["Orc"], source: "Breath Weapon", by: "Tomas", dc: 14 }), /level/);
  assert.equal(c(q.m.scene, "pc").uses![0]!.left, 2);
  ok(await q.call("save", { targets: ["Orc"], source: "Breath Weapon", by: "Tomas", damage: [{ dice: "3d10", type: "fire" }] }));
  no(await q.call("save", { targets: ["Orc"], source: "Breath Weapon", by: "Tomas", damage: [{ dice: "9d10", type: "fire" }] }), /1d10 to 4d10/);
});

test("the smaller ones: Adrenaline Rush, Wholeness of Body, Tireless, Dark One's Blessing, Intimidating Presence, Hurl Through Hell", async () => {
  const SMALL = ["Adrenaline Rush", "Dark One's Blessing", "Tireless", "Wholeness of Body", "Intimidating Presence", "Hurl Through Hell"]; // (C25) a feature needs its owner
  const p = play(weak(set(hurt({ spellDc: 15, traits: SMALL }), "orc", { type: "fiend" }), "orc"), seeded(3));
  const temp = async (source: string) => { ok(await p.call("heal", { targets: ["Tomas"], source, by: "Tomas", replaceTemp: true })); return c(p.m.scene, "pc").tempHp; };
  assert.equal(await temp("Adrenaline Rush"), 4); // its Proficiency Bonus
  assert.equal(await temp("Dark One's Blessing"), 12); // CHA 3 + level 9
  assert.match(String(ok(await p.call("heal", { targets: ["Tomas"], source: "Tireless", by: "Tomas", replaceTemp: true })).text), /1d8\+1 /);
  assert.match(String(ok(await p.call("heal", { targets: ["Tomas"], source: "Wholeness of Body", by: "Tomas" })).text), /1d8\+1 /); // a level 9 Monk's Martial Arts die
  no(await p.call("heal", { targets: ["Tomas"], source: "Adrenaline Rush", by: "Tomas", amount: 50 }), /Proficiency Bonus/);
  const fear = ok(await p.call("save", { targets: ["Orc"], source: "Intimidating Presence", by: "Tomas" }));
  assert.deepEqual([fear.ability, fear.dc], ["wis", 15]); // 8 + STR 3 + PB 4
  assert.deepEqual(p.m.scene.lasting?.find((l) => l.name === "Intimidating Presence")?.repeat?.ability, "wis");
  const hells = () => play(weak(weak(set(hurt({ spellDc: 15, traits: SMALL }), "orc", { type: "fiend" }), "orc")), seeded(3));
  let q = hells();
  const hell = ok(await q.call("save", { targets: ["Goblin"], source: "Hurl Through Hell", by: "Tomas" }));
  assert.deepEqual([hell.ability, hell.dc], ["cha", 15]);
  assert.match(String(hell.text), /8d10 = .* psychic/);
  assert.ok(c(q.m.scene, "goblin").conditions?.includes("Incapacitated"));
  q = hells(); // (C25) once a Long Rest: the second throw is another day's
  const fiend = ok(await q.call("save", { targets: ["Orc"], source: "Hurl Through Hell", by: "Tomas" }));
  assert.equal(c(q.m.scene, "orc").hp, 200); // "if it isn't a Fiend"
  assert.match(String(fiend.text), /Fiend/);
});

// "You restore up to 700 Hit Points, divided as you choose"; "The target regains all its Hit Points"; "regains 4d8 + 15 ... 1 Hit Point at the start of each of its turns"
test("Mass Heal, Power Word Heal, Regenerate and a Goodberry's berry are the heal tool's", async () => {
  const s = set(set(hurt(), "orc", { hp: 10, conditions: ["Blinded", "Stunned"] }), "goblin", { hp: 10 });
  const p = play(s, seeded(3));
  no(await p.call("heal", { targets: ["Orc", "Goblin"], spell: "Mass Heal", by: "Tomas", split: [600, 200] }), /700/);
  no(await p.call("heal", { targets: ["Orc", "Goblin"], spell: "Mass Heal", by: "Tomas" }), /split/);
  ok(await p.call("heal", { targets: ["Orc", "Goblin"], spell: "Mass Heal", by: "Tomas", split: [100, 50] }));
  assert.deepEqual([c(p.m.scene, "orc").hp, c(p.m.scene, "goblin").hp, c(p.m.scene, "orc").conditions], [110, 60, ["Stunned"]]);
  ok(await p.call("heal", { targets: ["Orc"], spell: "Power Word Heal", by: "Tomas" }));
  assert.deepEqual([c(p.m.scene, "orc").hp, c(p.m.scene, "orc").conditions], [200, undefined]);
  const regen = ok(await p.call("heal", { targets: ["Goblin"], spell: "Regenerate", by: "Tomas" }));
  assert.match(String(regen.text), /Regenerate: 4d8\+15 /);
  const was = c(p.m.scene, "goblin").hp;
  ok(await p.call("turn", { actor: "Goblin" }));
  assert.equal(c(p.m.scene, "goblin").hp, was + 1);
  ok(await p.call("heal", { targets: ["Goblin"], spell: "Goodberry", by: "Goblin" })); // a berry: the eater's Bonus Action, 1 HP
  assert.deepEqual([c(p.m.scene, "goblin").hp, p.m.scene.turn?.bonus], [was + 2, "Goodberry"]);
  ok(await play(mine(hurt({ slots: [{ level: 1, left: 1, max: 1 }] })), seeded(3)).call("act", { who: "Tomas", action: "Magic", spell: "Goodberry" })); // the casting
  // a slot of the spell's level is what it costs
  const slotted = play(mine(hurt({ slots: [{ level: 7, left: 1, max: 1 }, { level: 9, left: 1, max: 1 }] })), seeded(3));
  ok(await slotted.call("heal", { targets: ["Goblin"], spell: "Regenerate", by: "Tomas" }));
  assert.equal(c(slotted.m.scene, "pc").slots![0]!.left, 0);
});
