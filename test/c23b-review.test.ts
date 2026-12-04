// C23b's review (docs/plans/2026-12-04-c23b-generic-features.md, "Review"): a named payer casts at the spell's own level, Open Hand Technique
// once for each Flurry of Blows hit, a Swallow ends with its swallower, the once-a-Long-Rest limits, and inputs that threw. Through dndTools
// with the schema parsed. Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC
// (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
import { test } from "node:test";
import assert from "node:assert/strict";
import { seeded } from "../src/dice.ts";
import { c, fight, mine, play, set, uses } from "./features-helpers.ts";

const ok = (out: Record<string, unknown>) => { assert.equal(out.error, undefined, String(out.error)); return out; };
const no = (out: Record<string, unknown>, re: RegExp) => assert.match(String(out.error), re);
const LOW = { str: -30, dex: -30, con: -30, int: -30, wis: -30, cha: -30 };

// "you cast that spell without expending a spell slot" (Divine Intervention, Natural Recovery): no slot, so at the spell's own level
test("a named payer casts the spell at its own level: no free upcast", async () => {
  const s = () => set(fight(), "pc", { traits: ["Divine Intervention", "Natural Recovery"], uses: [uses("Wand", 2, 2)], spellDc: 15 });
  for (const free of ["Divine Intervention", "Natural Recovery", "Wand"]) {
    const p = play(mine(s()), seeded(3));
    no(await p.call("save", { source: "Fireball", by: "Tomas", targets: ["Orc"], level: 5, free }), /own level \(3\)/);
    assert.match(String(ok(await p.call("save", { source: "Fireball", by: "Tomas", targets: ["Orc"], free })).text), /8d6/);
  }
});

// "Whenever you hit a creature with an attack granted by your Flurry of Blows, you can impose one of the following effects on that target."
test("Open Hand Technique: one effect for each Flurry of Blows hit, none after a plain Unarmed Strike", async () => {
  const monk = set(set(fight(), "pc", { traits: ["Open Hand Technique", "Martial Arts"], attacksPerAction: 2, focus: { left: 5, max: 5 } }), "orc", { saves: LOW });
  const p = play(mine(monk), seeded(3)), strike = (more = {}) => p.call("attack", { attacker: "Tomas", attack: "Unarmed Strike", target: "Orc", d20: [15], ...more });
  const topple = () => p.call("save", { source: "Open Hand Technique: Topple", by: "Tomas", targets: ["Orc"] });
  ok(await strike());
  no(await topple(), /Flurry of Blows/);
  no(await p.call("effect", { caster: "Tomas", name: "Addle", targets: ["Orc"] }), /Flurry of Blows/);
  ok(await p.call("focus", { who: "Tomas", use: "flurry" }));
  ok(await strike({ flurry: true }));
  ok(await topple());
  no(await topple(), /Flurry of Blows/);
  no(await p.call("save", { source: "Open Hand Technique: Push", by: "Tomas", targets: ["Orc"] }), /Flurry of Blows/);
  ok(await strike({ flurry: true, d20: [15, 15] })); // the Orc is Prone: Advantage
  ok(await p.call("effect", { caster: "Tomas", name: "Addle", targets: ["Orc"] }));
  no(await p.call("effect", { caster: "Tomas", name: "Addle", targets: ["Orc"] }), /Flurry of Blows/);
});

// "If the [swallower] dies, any swallowed creature is no longer Restrained by it and can escape from the corpse"
test("a Swallow ends when the swallower dies", async () => {
  const s = set(set(fight(), "orc", { cr: 5, hp: 20, maxHp: 20, actions: [{ name: "Swallow", ability: "dex", dc: 18, damage: [{ dice: "3d10", type: "piercing" }], half: false, conditions: ["Blinded", "Restrained"], each: { dice: "3d6", type: "acid" } }] }), "pc", { saves: LOW, hp: 300, maxHp: 300 });
  const p = play(s, seeded(3));
  ok(await p.call("save", { source: "Swallow", by: "Orc", targets: ["Tomas"] }));
  assert.deepEqual(c(p.m.scene, "pc").conditions, ["Blinded", "Restrained"]);
  ok(await p.call("damage", { targets: ["Orc"], damage: [{ dice: "999", type: "force" }] }));
  assert.deepEqual(c(p.m.scene, "pc").conditions ?? [], []);
  assert.equal((p.m.scene.lasting ?? []).filter((l) => l.name === "Swallow").length, 0);
});

// "Once this magic is triggered, no creature can benefit from it until you finish a Long Rest."
test("Gift of the Protectors, once triggered, can't be set again before a Long Rest", async () => {
  const s = set(set(fight(), "pc", { traits: ["Gift of the Protectors"] }), "goblin", { hp: 5, deathSaves: { success: 0, fail: 0 } });
  const p = play(s, seeded(3)), gift = () => p.call("effect", { caster: "Tomas", name: "Gift of the Protectors", targets: ["Goblin"] });
  ok(await gift());
  ok(await gift()); // the names rewritten before it triggers: still the one gift
  ok(await p.call("damage", { targets: ["Goblin"], damage: [{ dice: "9", type: "fire" }] }));
  assert.equal(c(p.m.scene, "goblin").hp, 1);
  no(await gift(), /Long Rest/);
  ok(await p.call("rest", { kind: "long", who: ["Tomas"] }));
  ok(await gift());
});

// "you can change your size to Large as a Bonus Action ... Once you use this trait, you can't use it again until you finish a Long Rest."
test("Large Form and Holy Nimbus are once a Long Rest with no uses entry too", async () => {
  for (const name of ["Large Form", "Holy Nimbus"]) {
    const p = play(set(fight(), "pc", { traits: [name] }), seeded(3));
    ok(await p.call("effect", { caster: "Tomas", name }));
    ok(await p.call("end", { who: "Tomas", what: name }));
    no(await p.call("effect", { caster: "Tomas", name }), /Long Rest/);
    ok(await p.call("rest", { kind: "long", who: ["Tomas"] }));
    ok(await p.call("effect", { caster: "Tomas", name }));
  }
});

test("Animal Messenger is a ritual; an empty gear and a thrower who isn't in the scene are refused, not thrown", async () => {
  ok(await play(set(fight(), "pc", { spellDc: 13 }), seeded(3)).call("act", { who: "Tomas", action: "Magic", spell: "Animal Messenger", level: 2, free: "Ritual" }));
  const p = play(fight(), seeded(3));
  no(await p.call("check", { who: "Tomas", gear: "" }), /gear check/);
  no(await p.call("check", { who: "Tomas", gear: " : " }), /gear check/);
  no(await p.call("save", { source: "Caltrops", by: "Nobody", targets: ["Orc"] }), /No combatant "Nobody"/);
  no(await p.call("save", { by: "Nobody", targets: ["Orc"], ability: "dex", dc: 12 }), /No combatant "Nobody"/);
});

// (the review's re-check) a held hit that lands is a Flurry hit too, and two Flurry hits give two effects
test("Open Hand Technique after a held Flurry hit lands, and one effect for each of two hits not yet used", async () => {
  const monk = () => set(set(fight(), "pc", { traits: ["Open Hand Technique", "Martial Arts"], focus: { left: 5, max: 5 } }), "orc", { saves: LOW });
  const p = play(mine(monk()), seeded(3)), strike = (more = {}) => p.call("attack", { attacker: "Tomas", attack: "Unarmed Strike", target: "Orc", d20: [15], flurry: true, ...more });
  const topple = () => p.call("save", { source: "Open Hand Technique: Topple", by: "Tomas", targets: ["Orc"] });
  ok(await p.call("focus", { who: "Tomas", use: "flurry" }));
  ok(await strike({ hold: true }));
  no(await topple(), /Flurry of Blows|waits/);
  ok(await p.call("react", { reaction: "none" }));
  ok(await topple());
  no(await topple(), /Flurry of Blows/);
  const q = play(mine(monk()), seeded(3)), hit = () => q.call("attack", { attacker: "Tomas", attack: "Unarmed Strike", target: "Orc", d20: [15], flurry: true });
  ok(await q.call("focus", { who: "Tomas", use: "flurry" }));
  ok(await hit());
  ok(await hit());
  ok(await q.call("save", { source: "Open Hand Technique: Push", by: "Tomas", targets: ["Orc"] }));
  ok(await q.call("effect", { caster: "Tomas", name: "Addle", targets: ["Orc"] }));
  no(await q.call("effect", { caster: "Tomas", name: "Addle", targets: ["Orc"] }), /Flurry of Blows/);
});
