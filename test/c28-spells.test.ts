// C28 (docs/plans/2026-12-09-c28-srd-wrong.md): spells and features whose numbers the SRD fixes otherwise. Rules paraphrased from the System
// Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
import { test } from "node:test";
import assert from "node:assert/strict";
import { faces } from "./helpers.ts";
import { c, fight, mine, play, set } from "./features-helpers.ts";
import type { Scene } from "../src/types.ts";

const ok = (out: Record<string, unknown>) => { assert.equal(out.error, undefined, String(out.error)); return out; };
const aura = (s: Scene, on: string) => (s.lasting ?? []).find((l) => l.name === "Aura of Protection" && l.on === on)?.mods?.saveAll;

// Q114: "a bonus to saving throws equal to your Charisma modifier (minimum bonus of +1)"
test("Aura of Protection is the Paladin's CHA modifier, not its spellcasting modifier (a Paladin who casts with INT)", async () => {
  const p = play(mine(set(fight(), "pc", { traits: ["Aura of Protection"], spellAbility: "int", spellMod: 4, checks: { str: 3, dex: 3, cha: 2 } })));
  ok(await p.call("effect", { caster: "Tomas", name: "Aura of Protection", targets: ["Tomas", "Goblin"] }));
  assert.equal(aura(p.m.scene, "goblin"), 2);
  const low = play(mine(set(fight(), "pc", { traits: ["Aura of Protection"], spellMod: 4, checks: { cha: -1 } })));
  ok(await low.call("effect", { caster: "Tomas", name: "Aura of Protection", targets: ["Goblin"] }));
  assert.equal(aura(low.m.scene, "goblin"), 1, "at least +1");
  assert.equal(c(low.m.scene, "pc").spellMod, 4);
});

// Q128: Conjure Minor Elementals "any attack you make deals an extra 2d8 damage ... Acid, Cold, Fire, or Lightning (your choice when you make
// the attack)"; Magic Weapon "You touch a nonmagical weapon ... The spell ends early if you cast it again"
test("Conjure Minor Elementals' 2d8 rides a spell attack too, its type chosen at each attack (strikeType), the casting's otherwise", async () => {
  const p = play(fight(), faces([15, 20], [3, 10], [3, 10], [4, 8], [4, 8], [15, 20], [3, 6], [3, 6], [4, 8], [4, 8], [15, 20], [3, 6], [3, 6], [4, 8], [4, 8], [15, 20], [3, 6], [3, 6]));
  ok(await p.call("effect", { caster: "Tomas", name: "Conjure Minor Elementals", targets: ["Tomas"], damageType: "fire" }));
  const bolt = ok(await p.call("attack", { attacker: "Tomas", attack: "Fire Bolt", target: "Orc", strikeType: "cold" }));
  assert.match(String(bolt.text), /Conjure Minor Elementals 2d8 = \[4, 4\] = 8 cold/);
  const sword = ok(await p.call("attack", { attacker: "Tomas", attack: "Greatsword", target: "Orc", strikeType: "acid" }));
  assert.match(String(sword.text), /Conjure Minor Elementals 2d8 = \[4, 4\] = 8 acid/);
  const plain = ok(await p.call("attack", { attacker: "Tomas", attack: "Greatsword", target: "Orc" }));
  assert.match(String(plain.text), /Conjure Minor Elementals 2d8 = \[4, 4\] = 8 fire/);
  assert.match(String((await p.call("attack", { attacker: "Tomas", attack: "Greatsword", target: "Orc", strikeType: "thunder" })).error), /Conjure Minor Elementals/);
});

// Q130: Beacon of Hope "each target ... regains the maximum number of Hit Points possible from any healing"
test("Beacon of Hope with a heal on several: its bearer gets the dice's maximum, the others the roll", async () => {
  const s = set(set(fight(), "goblin", { hp: 1 }), "orc", { hp: 1 });
  set(s, "pc", { concentrating: "Beacon of Hope" });
  s.lasting = [{ name: "Beacon of Hope", by: "pc", on: "goblin", conc: true, mods: { advSaves: ["wis"], maxHeal: true } }];
  const p = play(s, faces([1, 4], [2, 4]));
  const out = ok(await p.call("heal", { by: "Tomas", targets: ["Goblin", "Orc"], spell: "Mass Healing Word", mod: 3 }));
  assert.deepEqual([c(p.m.scene, "goblin").hp, c(p.m.scene, "orc").hp], [1 + 8 + 3, 1 + 3 + 3]);
  assert.match(String(out.text), /Goblin regains 11 HP \(Beacon of Hope: the dice's maximum\)/);
});

// Q154: Divine Intervention "As a Magic action, choose any Cleric spell ... As part of the same action, you cast that spell"
test("Divine Intervention is the Magic action: Healing Word through it spends the Magic action, not the Bonus Action", async () => {
  const s = set(fight(), "pc", { traits: ["Divine Intervention"], spellMod: 3, hp: 1, slots: [{ level: 1, left: 2, max: 2 }] });
  const p = play(mine(s), faces([2, 4], [2, 4]));
  ok(await p.call("heal", { by: "Tomas", targets: ["Tomas"], spell: "Healing Word", free: "Divine Intervention" }));
  assert.deepEqual([p.m.scene.turn?.magic, p.m.scene.turn?.bonus], ["Healing Word", undefined]);
  assert.match(String((await p.call("heal", { by: "Tomas", targets: ["Tomas"], spell: "Cure Wounds" })).error), /Magic action/);
  const late = play(mine(s), faces([2, 8], [2, 8]));
  ok(await late.call("heal", { by: "Tomas", targets: ["Tomas"], spell: "Cure Wounds" }));
  assert.match(String((await late.call("heal", { by: "Tomas", targets: ["Tomas"], spell: "Healing Word", free: "Divine Intervention" })).error), /Magic action/);
});

// Q56: True Polymorph's creature into object ("Creature into Object. If you turn a creature into a nonmagical object, it transforms along
// with whatever it is wearing and carrying ... The creature's statistics become those of the object") is a save call, as the effect tool says
test("True Polymorph's creature into object goes through save: a level 9 casting, concentration, Incapacitated; permanent after the hour", async () => {
  const p = play(set(fight(), "pc", { slots: [{ level: 9, left: 1, max: 1 }] }), faces([2, 20]));
  const out = ok(await p.call("save", { targets: ["Orc"], ability: "wis", dc: 15, source: "True Polymorph", by: "Tomas", level: 9, conditions: ["Incapacitated"] }));
  assert.deepEqual([c(p.m.scene, "orc").conditions, c(p.m.scene, "pc").concentrating, c(p.m.scene, "pc").slots![0]!.left], [["Incapacitated"], "True Polymorph", 0], String(out.text));
  ok(await p.call("effect", { caster: "Tomas", name: "True Polymorph", targets: ["Orc"], permanent: true }));
  assert.deepEqual([c(p.m.scene, "pc").concentrating, c(p.m.scene, "orc").conditions], [undefined, ["Incapacitated"]]);
});

test("Magic Weapon names the weapon touched: only its attacks get the bonus; casting it again ends the first", async () => {
  const p = play(fight(), faces([10, 20], [3, 4], [10, 20], [3, 6], [3, 6], [10, 20], [3, 6], [3, 6]));
  assert.match(String((await p.call("effect", { caster: "Tomas", name: "Magic Weapon", targets: ["Tomas"] })).error), /weapon.*Greatsword, Dagger/);
  assert.match(String((await p.call("effect", { caster: "Tomas", name: "Magic Weapon", targets: ["Tomas"], weapon: "Fire Bolt" })).error), /Fire Bolt isn't a weapon/);
  ok(await p.call("effect", { caster: "Tomas", name: "Magic Weapon", targets: ["Tomas"], weapon: "Dagger" }));
  assert.match(String(ok(await p.call("attack", { attacker: "Tomas", attack: "Dagger", target: "Orc" })).text), /^Hit: 16 vs AC 5.*Magic Weapon \+1/);
  assert.doesNotMatch(String(ok(await p.call("attack", { attacker: "Tomas", attack: "Greatsword", target: "Orc" })).text), /Magic Weapon/);
  ok(await p.call("effect", { caster: "Tomas", name: "Magic Weapon", targets: ["Tomas"], weapon: "Greatsword", level: 3 }));
  const fx = (p.m.scene.lasting ?? []).filter((l) => l.name === "Magic Weapon");
  assert.deepEqual(fx.map((l) => [l.mods?.with, l.mods?.attack]), [["Greatsword", "+2"]]);
  assert.match(String(ok(await p.call("attack", { attacker: "Tomas", attack: "Greatsword", target: "Orc" })).text), /^Hit: 17 vs AC 5.*Magic Weapon \+2/);
});
