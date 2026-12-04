// C23b (docs/plans/2026-12-04-c23b-generic-features.md): Open Hand Technique after an Unarmed Strike's hit, Natural Recovery's slots on a Short
// Rest, and a Spell Scroll's own attack bonus. Through dndTools with the schema parsed. Rules paraphrased from the System Reference Document
// 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
import { test } from "node:test";
import assert from "node:assert/strict";
import { seeded } from "../src/dice.ts";
import { c, fight, mine, play, set } from "./features-helpers.ts";

const ok = (out: Record<string, unknown>) => { assert.equal(out.error, undefined, String(out.error)); return out; };
const no = (out: Record<string, unknown>, re: RegExp) => assert.match(String(out.error), re);
const LOW = { str: -30, dex: -30, con: -30, int: -30, wis: -30, cha: -30 };

// "Whenever you hit a creature with an attack granted by your Flurry of Blows, you can impose one of the following effects on that target.
// Addle. The target can't make Opportunity Attacks until the start of its next turn. Push. The target must succeed on a Strength saving throw
// or be pushed up to 15 feet away from you. Topple. The target must succeed on a Dexterity saving throw or have the Prone condition."
test("Open Hand Technique follows a Flurry of Blows hit: Topple's DEX save at the Monk's DC, Addle's no Opportunity Attacks", async () => {
  const monk = () => set(set(fight(), "pc", { traits: ["Open Hand Technique", "Martial Arts"], attacksPerAction: 3, focus: { left: 5, max: 5 } }), "orc", { saves: LOW });
  const p = play(mine(monk()), seeded(3));
  no(await p.call("save", { source: "Open Hand Technique: Topple", by: "Tomas", targets: ["Orc"] }), /no such hit on Orc/);
  ok(await p.call("focus", { who: "Tomas", use: "flurry" }));
  ok(await p.call("attack", { attacker: "Tomas", attack: "Unarmed Strike", target: "Orc", d20: [15], flurry: true }));
  const out = ok(await p.call("save", { source: "Open Hand Technique: Topple", by: "Tomas", targets: ["Orc"], dc: 30 })); // a typed DC is replaced by the sheet's (C22)
  assert.equal(out.dc, 13); // 8 + WIS 1 + Proficiency Bonus 4
  assert.ok(c(p.m.scene, "orc").conditions?.includes("Prone"));
  no(await p.call("save", { source: "Open Hand Technique: Topple", by: "Tomas", targets: ["Goblin"] }), /no such hit on Goblin/);
  ok(await p.call("attack", { attacker: "Tomas", attack: "Unarmed Strike", target: "Orc", d20: [15, 15], flurry: true })); // a second Flurry hit, on a Prone Orc
  ok(await p.call("effect", { caster: "Tomas", name: "Addle", targets: ["Orc"] }));
  no(await p.call("attack", { attacker: "Orc", attack: "Greataxe", target: "Tomas", reaction: true }), /Opportunity Attacks/);
  no(await play(mine(set(monk(), "pc", { traits: ["Martial Arts"] })), seeded(3)).call("effect", { caster: "Tomas", name: "Addle", targets: ["Orc"] }), /Open Hand Technique/);
});

// "During a Short Rest, you can choose expended spell slots to recover. The spell slots can have a combined level that is equal to or less
// than half your Druid level (round up), and none of them can be level 6 or higher. Once you recover spell slots with this feature, you
// can't do so again until you finish a Long Rest."
test("Natural Recovery brings slots back on a Short Rest by the Druid level, once a Long Rest", async () => {
  const druid = () => set(fight(), "pc", { traits: ["Natural Recovery"], levels: { druid: 5, fighter: 4 }, slots: [{ level: 1, left: 0, max: 4 }, { level: 2, left: 0, max: 3 }, { level: 3, left: 0, max: 2 }] });
  const p = play(druid(), seeded(3));
  no(await p.call("rest", { kind: "short", who: ["Tomas"], recover: [{ who: "Tomas", levels: [2, 2] }] }), /at most 3 for a level 5 Druid/);
  assert.match(String(ok(await p.call("rest", { kind: "short", who: ["Tomas"], recover: [{ who: "Tomas", levels: [2, 1] }] })).text), /Natural Recovery: Tomas regains a level 2 slot and a level 1 slot/);
  assert.deepEqual(c(p.m.scene, "pc").slots!.map((x) => x.left), [1, 1, 0]);
  no(await p.call("rest", { kind: "short", who: ["Tomas"], recover: [{ who: "Tomas", levels: [1] }] }), /used Natural Recovery/);
  ok(await p.call("rest", { kind: "long", who: ["Tomas"] }));
  no(await play(set(druid(), "pc", { traits: [] }), seeded(3)).call("rest", { kind: "short", who: ["Tomas"], recover: [{ who: "Tomas", levels: [1] }] }), /Natural Recovery/);
});

// "If the spell requires a saving throw or an attack roll, the spell save DC is 13 and the attack bonus is +5" (cantrip and level 1 and 2;
// level 3 and 4: 15 and +7)
test("a spell attack read from a Spell Scroll rolls with the scroll's attack bonus, not the sheet's", async () => {
  const s = set(fight(), "pc", { attacks: [{ name: "Fire Bolt", toHit: 11, spell: true, ranged: true, damage: [{ dice: "1d10", type: "fire" }] }] });
  const out = ok(await play(mine(s), seeded(3)).call("attack", { attacker: "Tomas", attack: "Fire Bolt", target: "Orc", d20: [10], free: "Spell Scroll" }));
  assert.equal(out.total, 15);
  assert.equal(ok(await play(mine(s), seeded(3)).call("attack", { attacker: "Tomas", attack: "Fire Bolt", target: "Orc", d20: [10] })).total, 21);
});
