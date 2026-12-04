// C22's review (docs/plans/2026-12-04-c22-fixed-numbers.md, section 8): an item's own DC and a second spellcasting ability have a named
// override (notSheet); damage refuses the features and attack spells the tables know; Sear Undead with no WIS on the sheet; a feature takes
// no slot level. Through dndTools with the schema parsed. Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast
// LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
import { test } from "node:test";
import assert from "node:assert/strict";
import { seeded } from "../src/dice.ts";
import { c, fight, mine, play, set } from "./features-helpers.ts";
import type { Combatant } from "../src/types.ts";

const ok = (out: Record<string, unknown>) => { assert.equal(out.error, undefined, String(out.error)); return out; };
const no = (out: Record<string, unknown>, re: RegExp) => assert.match(String(out.error), re);
const mage = (more: Partial<Combatant> = {}) => mine(set(fight(), "pc", { spellDc: 17, spellMod: 3, spellAbility: "int", slots: [{ level: 1, left: 4, max: 4 }, { level: 2, left: 4, max: 4 }, { level: 3, left: 4, max: 4 }], ...more }));

// Spell Scroll: "The level of the spell on the scroll determines the spell's saving throw DC and attack bonus"; a staff: "cast Fireball (save DC 15) from it"
test("notSheet: an item's own DC, or a second spellcasting ability's DC and modifier, is used instead of the sheet's, and the text says so", async () => {
  const wand = { targets: ["Orc"], source: "Fireball", by: "Tomas", dc: 15, free: true };
  const item = ok(await play(mage(), seeded(3)).call("save", { ...wand, notSheet: "item" }));
  assert.equal(item.dc, 15);
  assert.match(String(item.text), /DC 15 is the item's own, not Tomas's sheet's 17/);
  assert.equal(ok(await play(mage(), seeded(3)).call("save", wand)).dc, 17); // unnamed, a typed DC is still not trusted
  no(await play(mage(), seeded(3)).call("save", { targets: ["Orc"], source: "Fireball", by: "Tomas", free: true, notSheet: "item" }), /notSheet.*give dc/);
  const second = ok(await play(mage(), seeded(3)).call("save", { targets: ["Orc"], source: "Fireball", by: "Tomas", dc: 13, notSheet: "second ability" }));
  assert.equal(second.dc, 13);
  assert.match(String(second.text), /DC 13 is a second spellcasting ability's own, not Tomas's sheet's 17/);
  const held = play(mage(), seeded(3));
  assert.match(String(ok(await held.call("effect", { caster: "Tomas", name: "Hold Person", targets: ["Orc"], dc: 13, notSheet: "second ability" })).text), /DC 13 is a second spellcasting ability's own, not Tomas's sheet's 17.*vs DC 13/);
  const cure = play(set(mage(), "goblin", { hp: 1 }), seeded(3));
  assert.match(String(ok(await cure.call("heal", { targets: ["Goblin"], spell: "Cure Wounds", by: "Tomas", mod: 5, notSheet: "second ability" })).text), /2d8\+5 .*modifier 5 is a second spellcasting ability's own/);
  no(await cure.call("heal", { targets: ["Goblin"], dice: "1d4", notSheet: "item" }), /notSheet/); // nothing of the sheet's to set aside
});

test("damage refuses typed dice under a name the tables know: a feature's save, an attack spell", async () => {
  const p = play(mage({ traits: ["Sear Undead"], uses: [{ name: "Channel Divinity", left: 2, max: 2 }] }), seeded(3));
  const typed = (source: string, dice = "9d8+3") => p.call("damage", { targets: ["Orc"], by: "Tomas", source, damage: [{ dice, type: "radiant" }] });
  for (const source of ["Divine Spark", "Breath Weapon", "Hurl Through Hell", "Turn Undead"]) no(await typed(source), /call save/);
  for (const source of ["Eldritch Blast", "Guiding Bolt"]) no(await typed(source), /call attack/);
  no(await typed("Fire Bolt", "10d10"), /call attack/);
  assert.equal(c(p.m.scene, "orc").hp, 200);
  ok(await typed("Fire Trap")); // a trap or hazard: any name the tables don't know
  const dragon = play(set(mage(), "orc", { cr: 5, recharge: [{ name: "Breath Weapon", min: 5 }] }), seeded(3));
  ok(await dragon.call("damage", { targets: ["Tomas"], by: "Orc", source: "Breath Weapon", damage: [{ dice: "6d6", type: "fire" }] })); // a stat block's own action of that name
});

// Sear Undead: "a number of d8s equal to your Wisdom modifier (minimum of 1d8)"
test("Sear Undead with no WIS on the sheet: refused naming the field, never a silent 1d8; the typed d8s are taken", async () => {
  const cleric = () => { const s = mage({ traits: ["Sear Undead"], uses: [{ name: "Channel Divinity", left: 2, max: 2 }], checks: { str: 3 } }); delete c(s, "pc").spellMod; delete c(s, "pc").spellAbility; return set(s, "goblin", { type: "undead" }); };
  const turn = { targets: ["Goblin"], source: "Turn Undead", by: "Tomas" };
  no(await play(cleric(), seeded(3)).call("save", turn), /checks\.wis/);
  assert.match(String(ok(await play(cleric(), seeded(3)).call("save", { ...turn, damage: [{ dice: "4d8", type: "radiant" }] })).text), /4d8 = /);
  no(await play(cleric(), seeded(3)).call("save", { ...turn, damage: [{ dice: "9d8", type: "radiant" }] }), /isn't/);
});

test("a feature takes no slot level: Turn Undead with level 3 is refused, and no slot or use is spent", async () => {
  const p = play(set(mage({ uses: [{ name: "Channel Divinity", left: 2, max: 2 }] }), "goblin", { type: "undead" }), seeded(3)), before = JSON.stringify(p.m.scene);
  no(await p.call("save", { targets: ["Goblin"], source: "Turn Undead", by: "Tomas", level: 3 }), /Turn Undead is a feature, not a spell: leave level out/);
  assert.equal(JSON.stringify(p.m.scene), before);
});

// Breath Weapon: "Acid, Cold, Fire, Lightning, or Poison" (Draconic Ancestry); a stat block's own Breath Weapon isn't the Dragonborn's
test("a Breath Weapon with no breath on the sheet takes only an ancestry's type; a monster's own Breath Weapon in uses keeps its typed numbers", async () => {
  const born = () => mage({ uses: [{ name: "Breath Weapon", left: 2, max: 2 }] });
  no(await play(born(), seeded(3)).call("save", { targets: ["Orc"], source: "Breath Weapon", by: "Tomas", damageType: "psychic" }), /acid, cold, fire, lightning or poison/);
  ok(await play(born(), seeded(3)).call("save", { targets: ["Orc"], source: "Breath Weapon", by: "Tomas", damageType: "cold" }));
  const wyrm = play(mine(set(fight(), "orc", { cr: 5, uses: [{ name: "Breath Weapon", left: 1, max: 1 }] }), "orc"), seeded(3));
  assert.equal(ok(await wyrm.call("save", { targets: ["Tomas"], source: "Breath Weapon", by: "Orc", ability: "con", dc: 16, damage: [{ dice: "6d6", type: "psychic" }] })).dc, 16);
});
