// C23b (docs/plans/2026-12-04-c23b-generic-features.md): the features, hazards and gear the effect, save, heal, damage and condition tools now
// know by name, with their numbers from the sheet. Through dndTools with the schema parsed. Rules paraphrased from the System Reference
// Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0
// (https://creativecommons.org/licenses/by/4.0/legalcode).
import { test } from "node:test";
import assert from "node:assert/strict";
import { seeded } from "../src/dice.ts";
import { c, fight, mine, play, set, uses } from "./features-helpers.ts";
import type { Combatant, Scene } from "../src/types.ts";

const ok = (out: Record<string, unknown>) => { assert.equal(out.error, undefined, String(out.error)); return out; };
const no = (out: Record<string, unknown>, re: RegExp) => assert.match(String(out.error), re);
const LOW = { str: -30, dex: -30, con: -30, int: -30, wis: -30, cha: -30 };
const pc = (more: Partial<Combatant>, s: Scene = fight()) => set(s, "pc", more);
const weak = (s: Scene, id = "goblin") => set(s, id, { saves: LOW });
const fx = (s: Scene, name: string) => (s.lasting ?? []).filter((l) => l.name === name);

// "you add your Charisma modifier to attack rolls you make with that weapon (minimum bonus of +1)", for 10 minutes, a Channel Divinity use
test("Sacred Weapon: the CHA modifier on that weapon's attack rolls, for a Channel Divinity use", async () => {
  const p = play(pc({ traits: ["Sacred Weapon"], uses: [uses("Channel Divinity", 2, 2)] }), seeded(3));
  no(await p.call("effect", { caster: "Tomas", name: "Sacred Weapon" }), /weapon/);
  no(await p.call("effect", { caster: "Tomas", name: "Sacred Weapon", weapon: "Fire Bolt" }), /Melee weapon/);
  ok(await p.call("effect", { caster: "Tomas", name: "Sacred Weapon", weapon: "Greatsword" }));
  assert.equal(c(p.m.scene, "pc").uses![0]!.left, 1);
  assert.match(String(ok(await p.call("attack", { attacker: "Tomas", attack: "Greatsword", target: "Orc", d20: [15] })).text), /Sacred Weapon \+3/);
  assert.doesNotMatch(String(ok(await p.call("attack", { attacker: "Tomas", attack: "Dagger", target: "Orc", d20: [15] })).text), /Sacred Weapon/);
  no(await play(fight(), seeded(3)).call("effect", { caster: "Tomas", name: "Sacred Weapon", weapon: "Greatsword" }), /Sacred Weapon \(the trait\)/);
});

// "expend 3 Focus Points ... Resistance to all damage except Force damage"; "give yourself the Invisible condition until the end of your
// next turn"; "Starting at character level 5 ... Advantage on Strength checks"
test("Superior Defense spends 3 Focus Points; Nature's Veil and Large Form spend their uses", async () => {
  const p = play(pc({ traits: ["Superior Defense", "Nature's Veil", "Large Form"], focus: { left: 4, max: 5 }, uses: [uses("Nature's Veil", 1, 1), uses("Large Form", 1, 1)] }), seeded(3));
  ok(await p.call("effect", { caster: "Tomas", name: "Superior Defense" }));
  assert.equal(c(p.m.scene, "pc").focus!.left, 1);
  const r = fx(p.m.scene, "Superior Defense")[0]!.mods!.resist!;
  assert.ok(r.includes("fire") && !r.includes("force") && r.length === 12);
  no(await p.call("effect", { caster: "Tomas", name: "Superior Defense" }), /3 Focus Points/);
  ok(await p.call("effect", { caster: "Tomas", name: "Nature's Veil" }));
  assert.deepEqual(c(p.m.scene, "pc").conditions, ["Invisible"]);
  no(await p.call("effect", { caster: "Tomas", name: "Nature's Veil" }), /0 of 1/);
  ok(await p.call("effect", { caster: "Tomas", name: "Large Form" }));
  assert.deepEqual(fx(p.m.scene, "Large Form")[0]!.mods!.advChecks, ["str"]);
  no(await play(pc({ traits: ["Large Form"], level: 4 }), seeded(3)).call("effect", { caster: "Tomas", name: "Large Form" }), /level 5/);
});

// "You and your allies have Half Cover while in that area, and your allies gain the current Resistance of your Nature's Ward while there."
test("Nature's Sanctuary: a Wild Shape use and the Magic action, Half Cover and the ward's Resistance for the creatures named", async () => {
  const p = play(mine(pc({ traits: ["Nature's Sanctuary"], wild: { level: 14, left: 2 }, resist: ["fire"] })), seeded(3));
  no(await p.call("effect", { caster: "Tomas", name: "Nature's Sanctuary", targets: ["Tomas", "Goblin"] }), /damageType/);
  no(await p.call("effect", { caster: "Tomas", name: "Nature's Sanctuary", targets: ["Tomas", "Goblin"], damageType: "cold" }), /fire/);
  ok(await p.call("effect", { caster: "Tomas", name: "Nature's Sanctuary", targets: ["Tomas", "Goblin"], damageType: "fire" }));
  assert.equal(c(p.m.scene, "pc").wild!.left, 1);
  assert.equal(p.m.scene.turn!.magic, "Nature's Sanctuary");
  const l = fx(p.m.scene, "Nature's Sanctuary").find((x) => x.on === "goblin")!;
  assert.deepEqual([l.mods!.ac, l.mods!.saves, l.mods!.resist, l.left], [2, { dex: 2 }, ["fire"], 9]);
});

// "Whenever an enemy starts its turn in the aura, that creature takes Radiant damage equal to your Charisma modifier plus your Proficiency Bonus."
// "Holy Ward. You have Advantage on any saving throw you are forced to make by a Fiend or an Undead."
test("Holy Nimbus: its Radiant damage is computed from the sheet, and its saves against a Fiend have Advantage", async () => {
  const s = set(pc({ traits: ["Holy Nimbus"], uses: [uses("Holy Nimbus", 1, 1)] }), "orc", { type: "fiend" });
  const p = play(s, seeded(3));
  no(await p.call("damage", { source: "Holy Nimbus", by: "Tomas", targets: ["Orc"] }), /isn't running/);
  ok(await p.call("effect", { caster: "Tomas", name: "Holy Nimbus" }));
  const out = ok(await p.call("damage", { source: "Holy Nimbus", by: "Tomas", targets: ["Orc"] }));
  assert.equal(out.amount, 7);
  assert.match(String(out.text), /radiant/);
  no(await p.call("damage", { source: "Holy Nimbus", by: "Tomas", targets: ["Orc"], damage: [{ dice: "50", type: "radiant" }] }), /leave damage out/i);
  assert.match(String(ok(await p.call("save", { targets: ["Tomas"], ability: "wis", dc: 12, by: "Orc" })).text), /Holy Nimbus: Advantage/);
});

// "When any creature whose name is on the page is reduced to 0 Hit Points but not killed outright, the creature magically drops to 1 Hit
// Point instead. Once this magic is triggered, no creature can benefit from it until you finish a Long Rest."
test("Gift of the Protectors: up to CHA names; the first drop to 0 leaves 1 HP and ends it for everyone", async () => {
  const s = set(pc({ traits: ["Gift of the Protectors"], checks: { cha: 1 } }), "goblin", { hp: 5, deathSaves: { success: 0, fail: 0 } });
  const p = play(s, seeded(3));
  no(await p.call("effect", { caster: "Tomas", name: "Gift of the Protectors", targets: ["Goblin", "Orc"] }), /1 name/);
  const q = play(pc({ traits: ["Gift of the Protectors"] }, s), seeded(3));
  set(q.m.scene, "pc", { checks: { cha: 3 } });
  ok(await q.call("effect", { caster: "Tomas", name: "Gift of the Protectors", targets: ["Goblin", "Orc"] }));
  ok(await q.call("damage", { targets: ["Goblin"], damage: [{ dice: "4", type: "fire" }] }));
  assert.equal(fx(q.m.scene, "Gift of the Protectors").length, 2);
  ok(await q.call("damage", { targets: ["Goblin"], damage: [{ dice: "4", type: "fire" }] }));
  assert.equal(c(q.m.scene, "goblin").hp, 1);
  assert.equal(fx(q.m.scene, "Gift of the Protectors").length, 0);
});

// "you can target a number of creatures equal to your Charisma modifier (minimum of one creature) ... Each target must succeed on a Wisdom
// saving throw or have the Frightened condition for 1 minute or until it takes any damage."
test("Abjure Foes: WIS against the spell save DC, Frightened for a minute or until damage, a Channel Divinity use and the Magic action", async () => {
  const s = weak(pc({ traits: ["Abjure Foes"], spellDc: 15, uses: [uses("Channel Divinity", 2, 2)] }));
  const p = play(mine(s), seeded(3));
  no(await p.call("save", { source: "Abjure Foes", by: "Tomas", targets: ["Goblin"], conditions: ["Stunned"] }), /Frightened/);
  const out = ok(await p.call("save", { source: "Abjure Foes", by: "Tomas", targets: ["Goblin"] }));
  assert.deepEqual([out.ability, out.dc], ["wis", 15]);
  const l = fx(p.m.scene, "Abjure Foes")[0]!;
  assert.deepEqual([l.conditions, l.left, l.hurtEnds], [["Frightened"], 9, true]);
  assert.equal(c(p.m.scene, "pc").uses![0]!.left, 1);
  assert.equal(p.m.scene.turn!.magic, "Abjure Foes");
  const q = play(pc({ checks: { cha: 1 } }, s), seeded(3));
  no(await q.call("save", { source: "Abjure Foes", by: "Tomas", targets: ["Goblin", "Orc"] }), /one creature/);
});

// "Each creature of your choice in the Sphere must make a Constitution saving throw against your spell save DC, taking 2d6 Necrotic damage
// ... One creature of your choice in that area regains 2d6 Hit Points. ... increase by 1d6 when you reach Druid levels 10 (3d6) and 14 (4d6)."
test("Land's Aid: one Wild Shape use for its save and its healing, the dice by Druid level", async () => {
  const s = set(pc({ traits: ["Land's Aid"], spellDc: 15, wild: { level: 10, left: 2 }, levels: { druid: 10 } }), "goblin", { hp: 1 });
  const p = play(mine(s), seeded(3));
  const out = ok(await p.call("save", { source: "Land's Aid", by: "Tomas", targets: ["Orc"] }));
  assert.equal(out.ability, "con");
  assert.match(String(out.text), /3d6 = .+? necrotic/);
  assert.equal(c(p.m.scene, "pc").wild!.left, 1);
  assert.match(String(ok(await p.call("heal", { source: "Land's Aid", by: "Tomas", targets: ["Goblin"] })).text), /3d6/);
  assert.equal(c(p.m.scene, "pc").wild!.left, 1);
  no(await p.call("save", { source: "Land's Aid", by: "Tomas", targets: ["Orc"], damage: [{ dice: "9d6", type: "necrotic" }] }), /3d6/);
});

// Caltrops: "DC 15 Dexterity saving throw or take 1 Piercing damage"; Ball Bearings: "DC 10 Dexterity saving throw or have the Prone
// condition"; Serpent Venom: "DC 11 Constitution saving throw, taking 10 (3d6) Poison damage on a failed save or half as much"
test("gear and poisons by name: the DC, the ability and the failure are the tool's", async () => {
  const p = play(weak(fight()), seeded(3));
  const cal = ok(await p.call("save", { source: "Caltrops", targets: ["Goblin"] }));
  assert.deepEqual([cal.ability, cal.dc], ["dex", 15]);
  assert.equal(c(p.m.scene, "goblin").hp, 199);
  no(await p.call("save", { source: "Caltrops", targets: ["Goblin"], dc: 5 }), /DC 15/);
  assert.equal(ok(await p.call("save", { source: "Ball Bearings", targets: ["Goblin"] })).dc, 10);
  assert.deepEqual(c(p.m.scene, "goblin").conditions, ["Prone"]);
  const trap = ok(await p.call("save", { source: "Hunting Trap", targets: ["Goblin"] }));
  assert.match(String(trap.text), /1d4 = .+? piercing.*DC 13 Strength \(Athletics\)/);
  const venom = ok(await p.call("save", { source: "Serpent Venom", targets: ["Orc"] }));
  assert.deepEqual([venom.ability, venom.dc], ["con", 11]);
  assert.match(String(venom.text), /3d6/);
  no(await p.call("save", { source: "Serpent Venom", targets: ["Orc"], damage: [{ dice: "30d6", type: "poison" }] }), /3d6/);
  ok(await p.call("save", { source: "Essence of Ether", targets: ["Goblin"] }));
  const ether = fx(p.m.scene, "Essence of Ether")[0]!;
  assert.deepEqual([ether.conditions, ether.left, ether.hurtEnds], [["Poisoned", "Unconscious"], 4799, true]);
  assert.equal(ok(await p.call("save", { source: "Malnutrition", targets: ["Goblin"] })).dc, 10);
  assert.equal(c(p.m.scene, "goblin").exhaustion, 1);
});

// "you don't roll the die for the Temporary Hit Points; you automatically get the highest number on the die" (False Life: 2d4 + 4)
test("Fiendish Vigor is 12 temporary HP on its Warlock; Improved Blessed Strikes' are twice the WIS modifier", async () => {
  const p = play(pc({ traits: ["Fiendish Vigor", "Improved Blessed Strikes"] }), seeded(3));
  ok(await p.call("heal", { source: "Fiendish Vigor", by: "Tomas", targets: ["Tomas"] }));
  assert.equal(c(p.m.scene, "pc").tempHp, 12);
  no(await p.call("heal", { source: "Fiendish Vigor", by: "Tomas", targets: ["Goblin"] }), /only/);
  no(await p.call("heal", { source: "Fiendish Vigor", by: "Tomas", targets: ["Tomas"], amount: 40 }), /12/);
  ok(await p.call("heal", { source: "Improved Blessed Strikes", by: "Tomas", targets: ["Goblin"] }));
  assert.equal(c(p.m.scene, "goblin").tempHp, 2);
  no(await play(fight(), seeded(3)).call("heal", { source: "Fiendish Vigor", by: "Tomas", targets: ["Tomas"] }), /trait/);
});

// "Fire's Burn ... you can also deal 1d10 Fire damage"; "Storm's Thunder ... you can take a Reaction to deal 1d8 Thunder damage"; "you can
// also deal that spell's extra damage to a different creature"
test("Giant Ancestry's damage and Superior Hunter's Prey by name: the dice are the tool's, the uses are spent", async () => {
  const s = pc({ traits: ["Fire's Burn", "Storm's Thunder", "Superior Hunter's Prey"], uses: [uses("Giant Ancestry", 4, 4)] });
  const p = play(mine(s), seeded(3));
  const burn = ok(await p.call("damage", { source: "Fire's Burn", by: "Tomas", targets: ["Orc"] }));
  assert.match(String(burn.text), /1d10 = .+? fire/);
  no(await p.call("damage", { source: "Fire's Burn", by: "Tomas", targets: ["Orc"], damage: [{ dice: "9d10", type: "fire" }] }), /leave damage out/i);
  ok(await p.call("turn", { actor: "Orc" }));
  assert.match(String(ok(await p.call("damage", { source: "Storm's Thunder", by: "Tomas", targets: ["Orc"] })).text), /1d8 = .+? thunder/);
  assert.equal(c(p.m.scene, "pc").reacted, true);
  assert.equal(c(p.m.scene, "pc").uses![0]!.left, 2);
  no(await p.call("damage", { source: "Frost's Chill", by: "Tomas", targets: ["Orc"] }), /trait/);
  const q = play(mine(s), seeded(3));
  no(await q.call("damage", { source: "Superior Hunter's Prey", by: "Tomas", targets: ["Goblin"] }), /Hunter's Mark/);
  ok(await q.call("mark", { caster: "Tomas", spell: "Hunter's Mark", target: "Orc" }));
  no(await q.call("damage", { source: "Superior Hunter's Prey", by: "Tomas", targets: ["Orc"] }), /different creature/);
  assert.match(String(ok(await q.call("damage", { source: "Superior Hunter's Prey", by: "Tomas", targets: ["Goblin"] })).text), /1d6 = .+? force/);
  no(await q.call("damage", { source: "Superior Hunter's Prey", by: "Tomas", targets: ["Goblin"] }), /once/i);
});

// "Hill's Tumble (Hill Giant). When you hit a Large or smaller creature ... you can give that target the Prone condition."; "you can give
// yourself the Prone condition ... but you can't do so if your Speed is 0"
test("Hill's Tumble and Dropping Prone through condition; standing up at Speed 0 is refused", async () => {
  const p = play(pc({ traits: ["Hill's Tumble"], uses: [uses("Giant Ancestry", 2, 2)] }), seeded(3));
  no(await p.call("condition", { who: "Goblin", add: ["Stunned"], source: "Hill's Tumble", by: "Tomas" }), /Prone/);
  ok(await p.call("condition", { who: "Goblin", add: ["Prone"], source: "Hill's Tumble", by: "Tomas" }));
  assert.deepEqual(c(p.m.scene, "goblin").conditions, ["Prone"]);
  assert.equal(c(p.m.scene, "pc").uses![0]!.left, 1);
  no(await play(set(pc({ traits: ["Hill's Tumble"] }), "goblin", { size: "Huge" }), seeded(3)).call("condition", { who: "Goblin", add: ["Prone"], source: "Hill's Tumble", by: "Tomas" }), /Large or smaller/);
  const q = play(fight(), seeded(3));
  ok(await q.call("condition", { who: "Tomas", add: ["Prone"], source: "Dropping Prone" }));
  ok(await q.call("condition", { who: "Tomas", add: ["Grappled"], by: "Orc", escape: 12 }));
  no(await q.call("end", { who: "Tomas", what: "Prone" }), /Speed is 0/);
  no(await q.call("condition", { who: "Goblin", add: ["Prone"], source: "Dropping Prone", by: "Tomas" }), /itself/);
  ok(await q.call("condition", { who: "Goblin", add: ["Grappled"], by: "Orc", escape: 12 }));
  no(await q.call("condition", { who: "Goblin", add: ["Prone"], source: "Dropping Prone" }), /Speed is 0/);
});

// "Sunlight Sensitivity. While in sunlight, the drider has Disadvantage on ability checks and attack rolls."; "A burning creature or object
// takes 1d4 Fire damage at the start of each of its turns."; "it gains 1 Exhaustion level at the end of each of its turns"
test("Sunlight on a creature with Sunlight Sensitivity; Burning each turn; Suffocating's Exhaustion, gone when it breathes again", async () => {
  const p = play(set(fight(), "goblin", { traits: ["Sunlight Sensitivity"] }), seeded(3));
  const sun = ok(await p.call("effect", { caster: "Goblin", name: "Sunlight", targets: ["Goblin", "Orc"] }));
  assert.match(String(sun.text), /Orc has no Sunlight Sensitivity/);
  assert.match(String(ok(await p.call("attack", { attacker: "Goblin", attack: "Scimitar", target: "Tomas" })).text), /Sunlight: Disadvantage/);
  assert.match(String(ok(await p.call("check", { who: "Goblin", ability: "wis", skill: "Perception" })).text), /Sunlight: Disadvantage/);
  ok(await p.call("effect", { caster: "Orc", name: "Burning", targets: ["Orc"] }));
  ok(await p.call("effect", { caster: "Tomas", name: "Suffocating", targets: ["Tomas"] }));
  assert.match(String(ok(await p.call("turn", { actor: "Orc" })).text), /Burning: 1d4 = .+? fire/);
  ok(await p.call("turn", { actor: "Tomas" }));
  assert.match(String(ok(await p.call("turn", { actor: "Orc" })).text), /Suffocating: Tomas gains a level of Exhaustion \(2\)/);
  assert.equal(c(p.m.scene, "pc").exhaustion, 2);
  assert.match(String(ok(await p.call("end", { who: "Tomas", what: "Suffocating" })).text), /Exhaustion/);
  assert.equal(c(p.m.scene, "pc").exhaustion ?? 0, 0);
});

// "Merge with Shadows ... you can give yourself the Invisible condition as a Bonus Action"; "Shadowy Form ... Resistance to all damage
// except Psychic and Radiant"
test("the Boon of the Night Spirit's two benefits by name", async () => {
  const p = play(pc({ traits: ["Boon of the Night Spirit"] }), seeded(3));
  ok(await p.call("effect", { caster: "Tomas", name: "Merge with Shadows" }));
  assert.deepEqual(c(p.m.scene, "pc").conditions, ["Invisible"]);
  ok(await p.call("effect", { caster: "Tomas", name: "Shadowy Form" }));
  const r = fx(p.m.scene, "Shadowy Form")[0]!.mods!.resist!;
  assert.ok(r.includes("force") && !r.includes("psychic") && !r.includes("radiant") && r.length === 11);
  no(await play(fight(), seeded(3)).call("effect", { caster: "Tomas", name: "Shadowy Form" }), /Boon of the Night Spirit/);
});
