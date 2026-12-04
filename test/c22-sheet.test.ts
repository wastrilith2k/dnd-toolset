// C22 (docs/plans/2026-12-04-c22-fixed-numbers.md), the evaluation's finding 4: the spell save DC, the spellcasting modifier and the level are the
// sheet's, and a spell the tables know takes no typed dice, save ability or conditions. Through dndTools with the schema parsed. Rules
// paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0
// (https://creativecommons.org/licenses/by/4.0/legalcode).
import { test } from "node:test";
import assert from "node:assert/strict";
import { seeded } from "../src/dice.ts";
import { c, fight, mine, play, set } from "./features-helpers.ts";
import type { Combatant, Lasting, Scene } from "../src/types.ts";

const ok = (out: Record<string, unknown>) => { assert.equal(out.error, undefined, String(out.error)); return out; };
const no = (out: Record<string, unknown>, re: RegExp) => assert.match(String(out.error), re);
const mage = (more: Partial<Combatant> = {}) => set(fight(), "pc", { spellDc: 15, spellMod: 3, spellAbility: "int", ...more });
const bare = (more: Partial<Combatant> = {}) => { const s = set(fight(), "pc", more); delete c(s, "pc").level; return s; };
/** (C25) a feature needs its owner: Tomas with the Barbarian's and the Bard's */
const bard = (s: Scene = fight()) => set(s, "pc", { traits: ["Rage", "Bardic Inspiration"] });
const ball = { targets: ["Orc"], source: "Fireball", by: "Tomas" };
const on = (s: Scene, name: string) => (s.lasting ?? []).find((l) => l.name === name) as Lasting;

test("save: a spell's DC is its caster's sheet's; a typed one that differs is not used, and the text says so", async () => {
  const p = play(mage(), seeded(3));
  assert.equal(ok(await p.call("save", ball)).dc, 15);
  const typed = ok(await p.call("save", { ...ball, dc: 30 }));
  assert.equal(typed.dc, 15);
  assert.match(String(typed.text), /spell save DC is 15 on its sheet: the 30 given is not used/);
  assert.doesNotMatch(String(ok(await p.call("save", { ...ball, dc: 15 })).text), /not used/);
  // a spell the table doesn't know, cast (level): the sheet's too
  assert.equal(ok(await p.call("save", { targets: ["Orc"], ability: "wis", source: "Fear", by: "Tomas", level: 3, dc: 9 })).dc, 15);
});

test("save: with no spellDc on the sheet the typed dc is used; with neither it is refused; what isn't a casting keeps its own dc", async () => {
  const p = play(fight(), seeded(3));
  assert.equal(ok(await p.call("save", { ...ball, dc: 13 })).dc, 13);
  no(await p.call("save", ball), /spellDc/);
  no(await p.call("save", { targets: ["Orc"], ability: "dex", source: "the pit trap" }), /dc/);
  // a monster's own ability isn't a spell: its stat block's DC, whatever its spell save DC
  const q = play(mage(), seeded(3));
  assert.equal(ok(await q.call("save", { targets: ["Orc"], ability: "dex", dc: 17, source: "Fire Breath", by: "Tomas", damage: [{ dice: "2d6", type: "fire" }] })).dc, 17);
  assert.equal(ok(await q.call("save", { targets: ["Orc"], ability: "dex", dc: 12, source: "the pit trap" })).dc, 12);
});

test("Innate Sorcery adds 1 to the sheet's spell save DC while it lasts", async () => {
  const p = play(mage({ traits: ["Innate Sorcery"] }), seeded(3));
  ok(await p.call("effect", { caster: "Tomas", name: "Innate Sorcery" }));
  const out = ok(await p.call("save", ball));
  assert.equal(out.dc, 16);
});

test("effect, heal and smite read the sheet: Hold Person's DC, Heroism's temporary HP, Cure Wounds' modifier, Searing Smite's DC", async () => {
  const p = play(set(mage(), "orc", { saves: { wis: -30 } }), seeded(3));
  ok(await p.call("effect", { caster: "Tomas", name: "Hold Person", targets: ["Orc"], dc: 40 }));
  assert.equal(on(p.m.scene, "Hold Person").repeat!.dc, 15);
  const h = play(mage(), seeded(3));
  ok(await h.call("effect", { caster: "Tomas", name: "Heroism", targets: ["Goblin"] }));
  assert.equal(on(h.m.scene, "Heroism").temp, 3);
  const typed = play(mage(), seeded(3));
  ok(await typed.call("effect", { caster: "Tomas", name: "Heroism", targets: ["Goblin"], mod: 9 }));
  assert.equal(on(typed.m.scene, "Heroism").temp, 3);
  const cure = play(set(mage(), "goblin", { hp: 1 }), seeded(3));
  assert.match(String(ok(await cure.call("heal", { targets: ["Goblin"], spell: "Cure Wounds", by: "Tomas", mod: 10 })).text), /2d8\+3 /);
  const s = play(mine(mage()), seeded(3));
  ok(await s.call("attack", { attacker: "Tomas", attack: "Greatsword", target: "Orc" }));
  const smite = ok(await s.call("smite", { caster: "Tomas", spell: "Searing Smite", level: 1 }));
  assert.match(String(smite.text), /DC 15/);
  assert.equal(on(s.m.scene, "Searing Smite").repeat!.dc, 15);
  // with nothing on the sheet the DC is still asked for
  const none = play(mine(), seeded(3));
  ok(await none.call("attack", { attacker: "Tomas", attack: "Greatsword", target: "Orc" }));
  no(await none.call("smite", { caster: "Tomas", spell: "Searing Smite", level: 1 }), /spell save DC/);
  no(await play(fight(), seeded(3)).call("effect", { caster: "Tomas", name: "Hold Person", targets: ["Orc"] }), /spell save DC/);
});

test("Dispel Magic's check uses the sheet's spellcasting ability", async () => {
  const s = mage({ checks: { str: 3, dex: 3, int: 4, con: 2 } });
  s.lasting = [{ name: "Hold Monster", by: "orc", on: "goblin", level: 7, mods: { ac: 1 } }];
  const p = play(mine(s), seeded(3));
  const out = ok(await p.call("act", { who: "Tomas", action: "Magic", spell: "Dispel Magic", target: "Goblin", ability: "cha" }));
  assert.match(String(out.text), /INT check/);
});

test("Rage and Bardic Inspiration read the sheet's level; a call can't claim another", async () => {
  const p = play(bard(), seeded(3)); // Tomas is level 9
  ok(await p.call("effect", { caster: "Tomas", name: "Rage" }));
  assert.equal(on(p.m.scene, "Rage").mods!.damage!.dice, "+3");
  no(await play(bard(), seeded(3)).call("effect", { caster: "Tomas", name: "Rage", level: 20 }), /level 9 on its sheet/);
  ok(await play(bard(), seeded(3)).call("effect", { caster: "Tomas", name: "Rage", level: 9 }));
  // no level on the sheet: the call's, as before
  const q = play(bard(bare()), seeded(3));
  ok(await q.call("effect", { caster: "Tomas", name: "Rage", level: 16 }));
  assert.equal(on(q.m.scene, "Rage").mods!.damage!.dice, "+4");
  assert.equal(ok(await play(bard(), seeded(3)).call("inspire", { bard: "Tomas", target: "Goblin" })).die, "1d8");
  no(await play(bard(), seeded(3)).call("inspire", { bard: "Tomas", target: "Goblin", level: 15 }), /level 9 on its sheet/);
  assert.equal(ok(await play(bard(bare()), seeded(3)).call("inspire", { bard: "Tomas", target: "Goblin", level: 15 })).die, "1d12");
  no(await play(bard(bare()), seeded(3)).call("inspire", { bard: "Tomas", target: "Goblin" }), /level/);
});

test("a spell the table knows takes no typed dice, ability, half or conditions: Fireball 20d6, a running Moonbeam 20d10", async () => {
  const p = play(mage(), seeded(3));
  no(await p.call("save", { ...ball, damage: [{ dice: "20d6", type: "fire" }] }), /Fireball's dice are the tool's/);
  no(await p.call("save", { ...ball, damage: [{ dice: "8d6", type: "fire" }] }), /Fireball's dice are the tool's/);
  no(await p.call("save", { ...ball, ability: "wis" }), /DEX/);
  no(await p.call("save", { ...ball, half: false }), /half/);
  no(await p.call("save", { ...ball, conditions: ["Stunned"] }), /conditions/);
  no(await p.call("save", { targets: ["Orc"], source: "Hypnotic Pattern", by: "Tomas", rounds: 100 }), /rounds/);
  assert.match(String(ok(await p.call("save", { ...ball, ability: "dex", level: 5 })).text), /10d6/);
  ok(await p.call("save", { targets: ["Orc"], source: "Moonbeam", by: "Tomas" }));
  no(await p.call("save", { targets: ["Orc"], source: "Moonbeam", by: "Tomas", damage: [{ dice: "20d10", type: "radiant" }] }), /Moonbeam's dice are the tool's/);
  assert.match(String(ok(await p.call("save", { targets: ["Orc"], source: "Moonbeam", by: "Tomas" })).text), /2d10/);
});

test("a cantrip: its dice at the sheet's level; with no level on the sheet, one to four of its own die and nothing else", async () => {
  const p = play(mage(), seeded(3));
  assert.match(String(ok(await p.call("save", { targets: ["Orc"], source: "Sacred Flame", by: "Tomas" })).text), /2d8 /);
  no(await p.call("save", { targets: ["Orc"], source: "Sacred Flame", by: "Tomas", damage: [{ dice: "4d8", type: "radiant" }] }), /dice are the tool's/);
  const q = play(bare({ spellDc: 15 }), seeded(3));
  assert.match(String(ok(await q.call("save", { targets: ["Orc"], source: "Sacred Flame", by: "Tomas", damage: [{ dice: "3d8", type: "radiant" }] })).text), /3d8 /);
  no(await q.call("save", { targets: ["Orc"], source: "Sacred Flame", by: "Tomas", damage: [{ dice: "20d8", type: "radiant" }] }), /1d8 to 4d8/);
  no(await q.call("save", { targets: ["Orc"], source: "Sacred Flame", by: "Tomas", damage: [{ dice: "2d8+9", type: "radiant" }] }), /1d8 to 4d8/);
  no(await q.call("save", { targets: ["Orc"], source: "Sacred Flame", by: "Tomas", damage: [{ dice: "2d8", type: "fire" }] }), /radiant/);
});

test("damage and heal don't take a table spell by another door: Fireball through damage, Magic Missile with typed dice, Cure Wounds as dice", async () => {
  const p = play(mage(), seeded(3));
  no(await p.call("damage", { targets: ["Orc"], source: "Fireball", damage: [{ dice: "20d6", type: "fire" }], by: "Tomas" }), /save/);
  no(await p.call("damage", { targets: ["Orc", "Orc", "Orc"], source: "Magic Missile", damage: [{ dice: "9d4", type: "force" }], by: "Tomas" }), /darts/);
  no(await p.call("heal", { targets: ["Goblin"], dice: "20d8", source: "Cure Wounds", by: "Tomas" }), /spell: "Cure Wounds"/);
  ok(await p.call("damage", { targets: ["Orc"], source: "a falling rock", damage: [{ dice: "2d6", type: "bludgeoning" }] }));
});

test("boost: the class features that add to a table spell's damage, by the trait and the sheet's modifier", async () => {
  no(await play(mage(), seeded(3)).call("save", { ...ball, boost: "Empowered Evocation" }), /no Empowered Evocation/);
  const p = play(mage({ traits: ["Empowered Evocation", "Overchannel", "Potent Spellcasting"] }), seeded(3));
  assert.match(String(ok(await p.call("save", { ...ball, boost: "Empowered Evocation" })).text), /8d6\+3 /);
  const over = ok(await p.call("save", { ...ball, boost: "Overchannel" })) as { damage: { amount: number }; text: string };
  assert.equal(over.damage.amount, 48);
  assert.match(over.text, /Overchannel/);
  no(await p.call("save", { targets: ["Orc"], source: "Chain Lightning", by: "Tomas", boost: "Overchannel" }), /level 1 to 5/);
  // Potent Spellcasting: the modifier on a table cantrip, by the trait alone
  assert.match(String(ok(await p.call("save", { targets: ["Orc"], source: "Sacred Flame", by: "Tomas" })).text), /2d8\+3 /);
  no(await play(set(fight(), "pc", { traits: ["Empowered Evocation"] }), seeded(3)).call("save", { ...ball, dc: 13, boost: "Empowered Evocation" }), /spellMod/);
});

// Stunning Strike: "The DC for the save equals 8 plus your Wisdom modifier and Proficiency Bonus" (Monk's Focus)
test("Stunning Strike's DC is 8 + WIS + Proficiency Bonus from the sheet; a typed one is used only when the sheet lacks them", async () => {
  const monk = (more: Partial<Combatant> = {}) => { const s = mine(set(fight(), "pc", { focus: { left: 5, max: 5 }, ...more })); s.turn!.hitters = ["pc:orc"]; return s; }; // prof 4, WIS +1; (C25) after a hit on the Orc
  const strike = { targets: ["Orc"], source: "Stunning Strike", by: "Tomas" };
  assert.equal(ok(await play(monk(), seeded(3)).call("save", strike)).dc, 13);
  const typed = ok(await play(monk(), seeded(3)).call("save", { ...strike, dc: 30 }));
  assert.equal(typed.dc, 13);
  assert.match(String(typed.text), /Stunning Strike DC is 13 \(8 \+ WIS \+ Proficiency Bonus\): the 30 given is not used/);
  assert.equal(ok(await play(monk({ prof: undefined }), seeded(3)).call("save", { ...strike, dc: 14 })).dc, 14);
  no(await play(monk({ prof: undefined }), seeded(3)).call("save", strike), /its sheet has no prof\. Give dc/);
});
