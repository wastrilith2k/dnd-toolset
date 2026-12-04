// C23b (docs/plans/2026-12-04-c23b-generic-features.md): a stat block's own save and damage actions read from the sheet (Combatant.actions),
// a casting paid by a named feature or item (free), spells cast at will, and the review notes C21 and C22 left open. Through dndTools with the
// schema parsed. Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd),
// licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
import { test } from "node:test";
import assert from "node:assert/strict";
import { seeded } from "../src/dice.ts";
import { c, fight, mine, play, set, uses } from "./features-helpers.ts";
import type { Scene, StatAction } from "../src/types.ts";

const ok = (out: Record<string, unknown>) => { assert.equal(out.error, undefined, String(out.error)); return out; };
const no = (out: Record<string, unknown>, re: RegExp) => assert.match(String(out.error), re);
const LOW = { str: -30, dex: -30, con: -30, int: -30, wis: -30, cha: -30 };
const weak = (s: Scene, id = "pc") => set(s, id, { saves: LOW });
const orc = (actions: StatAction[], more = {}) => weak(set(fight(), "orc", { actions, cr: 5, ...more }));
const CONSTRICT: StatAction = { name: "Constrict", ability: "str", dc: 18, damage: [{ dice: "5d8+6", type: "bludgeoning" }], half: false, conditions: ["Grappled", "Restrained"], escape: 16, size: "Large" };

// "Constrict. Strength Saving Throw: DC 18, one Large or smaller creature ... Failure: 28 (5d8 + 6) Bludgeoning damage. The target has the
// Grappled condition (escape DC 16), and it has the Restrained condition until the grapple ends."
test("a stat block's save action is read from the sheet by its name: ability, DC, dice, conditions and escape DC", async () => {
  const p = play(orc([CONSTRICT]), seeded(3));
  const out = ok(await p.call("save", { source: "Constrict", by: "Orc", targets: ["Tomas"] }));
  assert.deepEqual([out.ability, out.dc], ["str", 18]);
  assert.match(String(out.text), /5d8\+6/);
  assert.deepEqual(c(p.m.scene, "pc").conditions, ["Grappled", "Restrained"]);
  assert.equal(p.m.scene.lasting!.find((l) => l.name === "Constrict")!.escape, 16);
  const q = play(orc([CONSTRICT]), seeded(3));
  no(await q.call("save", { source: "Constrict", by: "Orc", targets: ["Tomas"], damage: [{ dice: "20d8", type: "bludgeoning" }] }), /stat block/);
  no(await q.call("save", { source: "Constrict", by: "Orc", targets: ["Tomas"], ability: "dex" }), /STR/);
  no(await q.call("save", { source: "Constrict", by: "Orc", targets: ["Tomas"], conditions: ["Stunned"] }), /conditions/);
  const typed = ok(await q.call("save", { source: "Constrict", by: "Orc", targets: ["Tomas"], dc: 5 }));
  assert.equal(typed.dc, 18);
  assert.match(String(typed.text), /5 given is not used/);
});

test("a stat action's size limit and needed condition are checked, and it takes its creature's action", async () => {
  const p = play(set(orc([CONSTRICT, { name: "Trample", ability: "dex", dc: 16, damage: [{ dice: "2d10+5", type: "bludgeoning" }], needs: "Prone" }]), "pc", { size: "Huge" }), seeded(3));
  no(await p.call("save", { source: "Constrict", by: "Orc", targets: ["Tomas"] }), /Large or smaller/);
  no(await p.call("save", { source: "Trample", by: "Orc", targets: ["Tomas"] }), /Prone/);
  const q = play(mine(orc([CONSTRICT]), "orc"), seeded(3));
  ok(await q.call("save", { source: "Constrict", by: "Orc", targets: ["Tomas"] }));
  no(await q.call("attack", { attacker: "Orc", attack: "Greataxe", target: "Tomas" }), /action/);
  const r = play(set(orc([CONSTRICT]), "orc", { conditions: ["Stunned"] }), seeded(3));
  no(await r.call("save", { source: "Constrict", by: "Orc", targets: ["Tomas"] }), /Stunned/);
});

// "Web (Recharge 5-6). Dexterity Saving Throw: DC 13, one creature ... Failure: The target has the Restrained condition"
test("a creature's own action wins over a spell of the same name: a Giant Spider's Web is no Web spell", async () => {
  const web: StatAction = { name: "Web", ability: "dex", dc: 13, conditions: ["Restrained"] };
  const p = play(orc([web], { recharge: [{ name: "Web", min: 5 }] }), seeded(3));
  const out = ok(await p.call("save", { source: "Web", by: "Orc", targets: ["Tomas"] }));
  assert.deepEqual([out.ability, out.dc], ["dex", 13]);
  assert.deepEqual(c(p.m.scene, "pc").conditions, ["Restrained"]);
  assert.equal(c(p.m.scene, "orc").concentrating, undefined);
  // with the Recharge entry alone, the typed numbers are the stat block's, and still nothing of the spell's
  const q = play(orc([], { recharge: [{ name: "Web", min: 5 }] }), seeded(3));
  ok(await q.call("save", { source: "Web", by: "Orc", targets: ["Tomas"], ability: "dex", dc: 13, conditions: ["Restrained"] }));
  assert.equal(c(q.m.scene, "orc").concentrating, undefined);
});

// "Death Burst. The magmin explodes when it dies. Dexterity Saving Throw: DC 11 ... Failure: 7 (2d6) Fire damage. Success: Half damage."
// "Fire Aura. At the end of each of the balor's turns, each creature in a 5-foot Emanation ... takes 13 (3d8) Fire damage."
test("a passive action works for a dead creature; an action with no save is damage's, and typed dice are refused", async () => {
  const s = orc([{ name: "Death Burst", ability: "dex", dc: 11, damage: [{ dice: "2d6", type: "fire" }], passive: true }, { name: "Fire Aura", damage: [{ dice: "3d8", type: "fire" }], passive: true }], { hp: 0, dead: true });
  const p = play(s, seeded(3));
  const burst = ok(await p.call("save", { source: "Death Burst", by: "Orc", targets: ["Tomas"] }));
  assert.match(String(burst.text), /2d6/);
  const aura = ok(await p.call("damage", { source: "Fire Aura", by: "Orc", targets: ["Tomas"] }));
  assert.match(String(aura.text), /3d8/);
  no(await p.call("damage", { source: "Fire Aura", by: "Orc", targets: ["Tomas"], damage: [{ dice: "9d8", type: "fire" }] }), /stat block/);
});

test("a touch action burns the melee attacker who hits; a Swallow's acid comes at the start of each of the swallower's turns", async () => {
  const p = play(orc([{ name: "Heated Body", damage: [{ dice: "3d6", type: "fire" }], touch: true }]), seeded(3));
  const hit = ok(await p.call("attack", { attacker: "Tomas", attack: "Greatsword", target: "Orc", d20: [15] }));
  assert.match(String(hit.text), /Heated Body: 3d6/);
  assert.ok(c(p.m.scene, "pc").hp < 30);
  const q = play(orc([{ name: "Swallow", ability: "dex", dc: 18, conditions: ["Blinded", "Restrained"], each: { dice: "6d6", type: "acid" } }]), seeded(3));
  ok(await q.call("save", { source: "Swallow", by: "Orc", targets: ["Tomas"] }));
  const turn = ok(await q.call("turn", { actor: "Orc" }));
  assert.match(String(turn.text), /Swallow: 6d6/);
});

// "choose any Cleric spell of level 5 or lower ... you cast that spell without expending a spell slot ... until you finish a Long Rest"
test("free names what pays: Divine Intervention spends its use and no slot, and refuses a level 6 spell", async () => {
  const s = set(fight(), "pc", { spellDc: 15, slots: [{ level: 3, left: 1, max: 1 }, { level: 6, left: 1, max: 1 }], uses: [uses("Divine Intervention", 1, 1)] });
  const p = play(s, seeded(3));
  const out = ok(await p.call("save", { source: "Fireball", by: "Tomas", targets: ["Orc"], free: "Divine Intervention" }));
  assert.match(String(out.text), /Divine Intervention/);
  assert.equal(c(p.m.scene, "pc").slots![0]!.left, 1);
  assert.equal(c(p.m.scene, "pc").uses![0]!.left, 0);
  assert.equal(p.m.scene.freeCast, undefined);
  no(await p.call("save", { source: "Fireball", by: "Tomas", targets: ["Orc"], free: "Divine Intervention" }), /0 of 1/);
  const q = play(s, seeded(3));
  no(await q.call("save", { source: "Disintegrate", by: "Tomas", targets: ["Orc"], free: "Divine Intervention" }), /level 5 or lower/);
  no(await q.call("act", { who: "Tomas", action: "Dash", free: "Divine Intervention" }), /cast/);
});

// "The spell must have the Ritual tag ... takes 10 minutes longer to cast than normal ... doesn't expend a spell slot"
test("free: Ritual takes a spell with the Ritual tag, out of a fight; a uses entry pays by its name; an unknown payer is refused", async () => {
  const s = set(set(fight(), "pc", { spellDc: 15, slots: [{ level: 1, left: 1, max: 1 }, { level: 3, left: 1, max: 1 }] }), "orc", { cr: 4, spellDc: 14, uses: [uses("Divine Aid", 2, 2)] });
  const p = play(s, seeded(3));
  ok(await p.call("act", { who: "Tomas", action: "Magic", spell: "Identify", free: "Ritual" }));
  assert.equal(c(p.m.scene, "pc").slots![0]!.left, 1);
  no(await p.call("save", { source: "Fireball", by: "Tomas", targets: ["Orc"], free: "Ritual" }), /Ritual tag/);
  ok(await p.call("effect", { caster: "Orc", name: "Bless", targets: ["Orc"], free: "Divine Aid" }));
  assert.equal(c(p.m.scene, "orc").uses![0]!.left, 1);
  no(await p.call("effect", { caster: "Orc", name: "Bless", targets: ["Orc"], free: "Wand of Wonder" }), /uses/);
  const t = play(mine(s), seeded(3));
  no(await t.call("act", { who: "Tomas", action: "Magic", spell: "Identify", free: "Ritual" }), /10 minutes/);
});

// "If the spell requires a saving throw or an attack roll, the spell save DC is 13, and the attack bonus is +5" (level 3: DC 15, +7)
test("free: Spell Scroll sets the scroll's own DC by the spell's level and spends no slot; at-will spells spend none either", async () => {
  const s = set(fight(), "pc", { spellDc: 12, slots: [{ level: 1, left: 1, max: 1 }, { level: 3, left: 1, max: 1 }], atWill: ["Magic Missile"] });
  const p = play(s, seeded(3));
  const ball = ok(await p.call("save", { source: "Fireball", by: "Tomas", targets: ["Orc"], free: "Spell Scroll" }));
  assert.equal(ball.dc, 15);
  assert.equal(ok(await p.call("save", { source: "Burning Hands", by: "Tomas", targets: ["Orc"], free: "Spell Scroll" })).dc, 13);
  no(await p.call("save", { source: "Fireball", by: "Tomas", targets: ["Orc"], free: "Spell Scroll", dc: 20 }), /scroll/i);
  assert.deepEqual(c(p.m.scene, "pc").slots!.map((x) => x.left), [1, 1]);
  const darts = ok(await p.call("damage", { source: "Magic Missile", by: "Tomas", targets: ["Orc", "Orc", "Orc"] }));
  assert.match(String(darts.text), /at will/);
  assert.equal(c(p.m.scene, "pc").slots![0]!.left, 1);
});

test("review notes: smite takes notSheet, Channel Divinity refuses it, a class feature reads its class's level", async () => {
  const s = mine(set(fight(), "pc", { spellDc: 16, slots: [{ level: 1, left: 2, max: 2 }], levels: { fighter: 2, wizard: 7 }, hp: 1 }));
  const p = play(s, seeded(3));
  ok(await p.call("attack", { attacker: "Tomas", attack: "Greatsword", target: "Orc", d20: [15] }));
  ok(await p.call("smite", { caster: "Tomas", spell: "Searing Smite", level: 1, dc: 13, notSheet: "item" }));
  assert.equal(p.m.scene.lasting!.find((l) => l.name === "Searing Smite")!.repeat!.dc, 13);
  const q = play(set(fight(), "pc", { spellDc: 16, levels: { fighter: 2, wizard: 7 }, hp: 1 }), seeded(3));
  no(await q.call("save", { source: "Channel Divinity", by: "Tomas", targets: ["Orc"], ability: "wis", dc: 12, notSheet: "item" }), /notSheet/);
  assert.match(String(ok(await q.call("heal", { targets: ["Tomas"], source: "Second Wind", by: "Tomas" })).text), /Second Wind: 1d10\+2 /);
});

// "Whenever you cast a Wizard spell from the Evocation school, you can add your Intelligence modifier to one damage roll of that spell."
test("review notes: Empowered Evocation checks the school; Elemental Affinity the sheet's damage type", async () => {
  const s = set(fight(), "pc", { spellDc: 15, spellMod: 3, traits: ["Empowered Evocation", "Elemental Affinity"], affinity: "cold" });
  const p = play(s, seeded(3));
  assert.match(String(ok(await p.call("save", { source: "Fireball", by: "Tomas", targets: ["Orc"], boost: "Empowered Evocation" })).text), /Empowered Evocation: \+3/);
  no(await p.call("save", { source: "Inflict Wounds", by: "Tomas", targets: ["Orc"], boost: "Empowered Evocation" }), /Evocation/);
  no(await p.call("save", { source: "Fireball", by: "Tomas", targets: ["Orc"], boost: "Elemental Affinity" }), /cold/);
});

test("review notes: a grapple a Beast form's bite made ends with the form", async () => {
  const s = set(fight(), "pc", { wild: { level: 8, left: 2 } });
  const p = play(s, seeded(3));
  ok(await p.call("wild_shape", { who: "Tomas", beast: "Crocodile" }));
  ok(await p.call("attack", { attacker: "Tomas", attack: "Bite", target: "Goblin", d20: [15] }));
  assert.ok(c(p.m.scene, "goblin").conditions?.includes("Grappled"));
  const end = ok(await p.call("end", { who: "Tomas", what: "Wild Shape" }));
  assert.match(String(end.text), /lets go|no longer Grappled/);
  assert.equal(c(p.m.scene, "goblin").conditions, undefined);
});

test("review notes: a held hit says when Shield can't turn it; a Monk's unlisted Unarmed Strike is its Martial Arts die; gear with no thrower says so", async () => {
  const p = play(set(fight(), "goblin", { traits: ["Shield"] }), seeded(3));
  const held = ok(await p.call("attack", { attacker: "Tomas", attack: "Greatsword", target: "Goblin", d20: [19] }));
  assert.match(String(held.text), /Shield's \+5 would not turn/);
  const q = play(set(fight(), "pc", { traits: ["Martial Arts"], checks: { str: 1, dex: 3 } }), seeded(3));
  const fist = ok(await q.call("attack", { attacker: "Tomas", attack: "Unarmed Strike", target: "Orc", d20: [15] }));
  assert.equal(fist.total, 22);
  assert.match(String(fist.text), /1d8\+3/);
  const bare = set(fight(), "pc", { traits: ["Martial Arts"] });
  delete c(bare, "pc").level;
  no(await play(bare, seeded(3)).call("attack", { attacker: "Tomas", attack: "Unarmed Strike", target: "Orc", d20: [15] }), /level/);
  const acid = ok(await play(fight(), seeded(3)).call("save", { source: "Acid", targets: ["Goblin"], dc: 12 }));
  assert.match(String(acid.text), /no throw was counted/);
});
