// C21, finding 10: the smaller rules points. Through dndTools, the input schema parsed. Rules paraphrased from the System Reference Document
// 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
import { test } from "node:test";
import assert from "node:assert/strict";
import { seeded } from "../src/dice.ts";
import { c, fight, mine, play, set } from "./features-helpers.ts";
import { faces } from "./helpers.ts";

const ok = (out: Record<string, unknown>) => { assert.equal(out.error, undefined, String(out.error)); return out; };
const no = (out: Record<string, unknown>, re: RegExp) => assert.match(String(out.error), re);
const bolt = { attacker: "Tomas", attack: "Fire Bolt", target: "Orc" };

test("an attack cantrip's dice grow with its caster's level, whatever count the sheet gave", async () => {
  const at = async (level: number | undefined, dice = "1d10") => {
    const s = set(fight(), "pc", { level });
    c(s, "pc").attacks![2]!.damage[0]!.dice = dice;
    return String(ok(await play(mine(s), faces([10, 20], [3, 10], [3, 10], [3, 10], [3, 10])).call("attack", bolt)).text);
  };
  assert.match(await at(9), /Fire Bolt 2d10 = /);
  assert.match(await at(4), /Fire Bolt 1d10 = /);
  assert.match(await at(5, "2d10"), /Fire Bolt 2d10 = /, "a sheet that already has the level's dice isn't doubled");
  assert.match(await at(17, "1d10+2"), /Fire Bolt 4d10\+2 = /);
  assert.match(await at(undefined), /Fire Bolt 1d10 = /, "no level in the scene: the sheet's dice");
  no(await play(mine(set(fight(), "pc", { slots: [{ level: 1, left: 1, max: 1 }] })), seeded(1)).call("attack", { ...bolt, level: 1 }), /cantrip/);
});

test("Legendary Resistance is a choice: keepLegendary leaves it unspent", async () => {
  const lair = () => mine(set(fight(), "orc", { legendary: 2 })), trap = { source: "a pit trap", ability: "dex", dc: 30, targets: ["Orc"], damage: [{ dice: "2d6", type: "bludgeoning" }] };
  const spent = play(lair(), seeded(3)), a = ok(await spent.call("save", trap)) as { saves: { saved: boolean }[] };
  assert.equal(a.saves[0]!.saved, true);
  assert.equal(c(spent.m.scene, "orc").legendary, 1);
  const kept = play(lair(), seeded(3)), b = ok(await kept.call("save", { ...trap, keepLegendary: ["Orc"] })) as { saves: { saved: boolean }[] };
  assert.equal(b.saves[0]!.saved, false);
  assert.equal(c(kept.m.scene, "orc").legendary, 2);
  no(await kept.call("save", { ...trap, keepLegendary: ["Goblin"] }), /isn't one of the targets/);
});

test("a Short Rest brings back the features the SRD says it does when back is unset", async () => {
  const u = (name: string, max: number, back?: "long") => ({ name, left: 0, max, ...(back ? { back } : {}) });
  const s = set(fight(), "pc", { uses: [u("Rage", 3), u("Action Surge", 1), u("Second Wind", 2), u("Channel Divinity", 2), u("Lay on Hands", 5), u("Stroke of Luck", 1), u("Bardic Inspiration", 3)] });
  set(s, "goblin", { uses: [u("Rage", 3, "long"), u("Bardic Inspiration", 3)], traits: ["Font of Inspiration"] });
  const p = play(s, seeded(1));
  ok(await p.call("rest", { kind: "short", who: ["Tomas", "Goblin"] }));
  const left = (id: string) => Object.fromEntries(c(p.m.scene, id).uses!.map((x) => [x.name, x.left]));
  assert.deepEqual(left("pc"), { "Rage": 1, "Action Surge": 1, "Second Wind": 1, "Channel Divinity": 1, "Lay on Hands": 0, "Stroke of Luck": 1, "Bardic Inspiration": 0 });
  assert.deepEqual(left("goblin"), { "Rage": 0, "Bardic Inspiration": 3 }, "a set back wins; Font of Inspiration brings every die back");
});

test("rolling Initiative: Superior Inspiration, Perfect Focus and Evergreen Wild Shape", async () => {
  const s = fight();
  set(s, "pc", { traits: ["Superior Inspiration", "Perfect Focus", "Evergreen Wild Shape"], uses: [{ name: "Bardic Inspiration", left: 0, max: 5 }], focus: { left: 1, max: 15 }, wild: { level: 20, left: 0 } });
  set(s, "goblin", { uses: [{ name: "Bardic Inspiration", left: 0, max: 5 }], focus: { left: 1, max: 15 }, wild: { level: 20, left: 0 } });
  set(s, "orc", { traits: ["Superior Inspiration", "Perfect Focus", "Evergreen Wild Shape"], uses: [{ name: "Bardic Inspiration", left: 3, max: 5 }], focus: { left: 4, max: 15 }, wild: { level: 20, left: 1 } });
  const p = play(s, seeded(1)), out = ok(await p.call("initiative", {}));
  const of = (id: string) => [c(p.m.scene, id).uses![0]!.left, c(p.m.scene, id).focus!.left, c(p.m.scene, id).wild!.left];
  assert.deepEqual(of("pc"), [2, 4, 1]);
  assert.deepEqual(of("goblin"), [0, 1, 0], "no trait, nothing back");
  assert.deepEqual(of("orc"), [3, 4, 1], "each only tops up");
  assert.match(String(out.text), /Superior Inspiration/);
  assert.match(String(out.text), /Perfect Focus/);
  assert.match(String(out.text), /Evergreen Wild Shape/);
});

test("indomitable for a creature with no Indomitable is refused, and one with none left is told so", async () => {
  const trap = { source: "a pit trap", ability: "dex", dc: 30, targets: ["Tomas"], indomitable: ["Tomas"] };
  no(await play(mine(), seeded(1)).call("save", trap), /Tomas has no Indomitable/);
  assert.match(String(ok(await play(mine(set(fight(), "pc", { indomitable: 0 })), seeded(1)).call("save", trap)).text), /Indomitable: no use left, no reroll/);
  assert.match(String(ok(await play(mine(set(fight(), "pc", { indomitable: 1 })), seeded(1)).call("save", trap)).text), /Indomitable \(\+9/);
});

test("an Unarmed Strike needs no entry on the sheet: Strength + Proficiency Bonus to hit, 1 + Strength Bludgeoning", async () => {
  const p = play(mine(set(fight(), "orc", { ac: 5 })), faces([10, 20])), out = ok(await p.call("attack", { attacker: "Tomas", attack: "Unarmed Strike", target: "Orc" }));
  assert.equal(out.total, 17);
  assert.equal(c(p.m.scene, "orc").hp, 196);
  assert.match(String(out.text), /bludgeoning/);
  no(await play(mine(set(fight(), "pc", { prof: undefined })), seeded(1)).call("attack", { attacker: "Tomas", attack: "Unarmed Strike", target: "Orc" }), /prof/);
  const own = fight();
  c(own, "pc").attacks!.push({ name: "Unarmed Strike", toHit: 9, damage: [{ dice: "1d8+3", type: "bludgeoning" }] });
  assert.equal(ok(await play(mine(own), faces([10, 20], [4, 8])).call("attack", { attacker: "Tomas", attack: "Unarmed Strike", target: "Orc" })).total, 19, "a listed one (a Monk's) is the sheet's");
});

const vial = (source: string, more: Record<string, unknown> = {}) => ({ source, by: "Tomas", targets: ["Orc"], dc: 1, ...more });

test("thrown gear is one of the Attack action's attacks, against DC 8 + DEX + Proficiency Bonus", async () => {
  const p = play(mine(set(fight(), "pc", { attacksPerAction: 2 })), faces([3, 6], [4, 6], [2, 20])), out = ok(await p.call("save", vial("Acid")));
  assert.equal(out.dc, 15, "the thrower's DC, whatever the call said");
  assert.equal(c(p.m.scene, "orc").hp, 193);
  assert.equal(p.m.scene.turn!.attacks, 1);
  assert.equal(p.m.scene.turn!.magic, undefined);
  const one = play(mine(), seeded(2));
  ok(await one.call("attack", { attacker: "Tomas", attack: "Greatsword", target: "Orc" }));
  no(await one.call("save", vial("Acid")), /attack/);
  no(await play(mine(fight(), "orc"), seeded(2)).call("save", vial("Acid")), /not Tomas's turn/);
  no(await play(mine(), seeded(2)).call("save", { ...vial("Acid"), targets: ["Orc", "Goblin"] }), /one creature|up to 1/);
  const saved = play(mine(), faces([3, 6], [4, 6], [20, 20]));
  ok(await saved.call("save", vial("Acid")));
  assert.equal(c(saved.m.scene, "orc").hp, 200, "a success takes none");
});

test("Alchemist's Fire burns each turn, Holy Water hurts only Fiends and Undead, a Net restrains, Oil feeds a fire", async () => {
  const fire = play(mine(), faces([3, 4], [2, 20], [2, 4])); // the damage is rolled once, before the save
  assert.match(String(ok(await fire.call("save", vial("Alchemist's Fire"))).text), /burning/i);
  assert.equal(c(fire.m.scene, "orc").hp, 197);
  assert.match(String(ok(await fire.call("turn", { actor: "Orc" })).text), /Burning/);
  assert.equal(c(fire.m.scene, "orc").hp, 195);
  ok(await fire.call("end", { who: "Orc", what: "Burning" }));
  assert.ok(!(fire.m.scene.lasting ?? []).length);

  const water = play(mine(), faces([3, 8], [3, 8]));
  ok(await water.call("save", vial("Holy Water")));
  assert.equal(c(water.m.scene, "orc").hp, 200, "not a Fiend or an Undead");
  const ghoul = play(mine(set(fight(), "orc", { type: "undead" })), faces([3, 8], [3, 8], [2, 20]));
  ok(await ghoul.call("save", vial("Holy Water")));
  assert.equal(c(ghoul.m.scene, "orc").hp, 194);

  const net = play(mine(), faces([2, 20]));
  ok(await net.call("save", vial("Net")));
  assert.deepEqual(c(net.m.scene, "orc").conditions, ["Restrained"]);
  const huge = play(mine(set(fight(), "orc", { size: "Huge" })), faces());
  assert.match(String(ok(await huge.call("save", vial("Net"))).text), /Huge/);
  assert.equal(c(huge.m.scene, "orc").conditions, undefined);

  const oil = play(mine(set(fight(), "pc", { attacksPerAction: 2 })), faces([2, 20]));
  assert.match(String(ok(await oil.call("save", vial("Oil"))).text), /oil/i);
  const burn = ok(await oil.call("damage", { targets: ["Orc"], damage: [{ dice: "3", type: "fire" }], source: "a torch" }));
  assert.match(String(burn.text), /Oil/);
  assert.equal(c(oil.m.scene, "orc").hp, 192, "3 Fire and the oil's 5");
  ok(await oil.call("damage", { targets: ["Orc"], damage: [{ dice: "3", type: "fire" }], source: "a torch" }));
  assert.equal(c(oil.m.scene, "orc").hp, 189, "the oil burned off");
});
