// Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0
// (https://creativecommons.org/licenses/by/4.0/legalcode).
import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveAttack } from "../src/attack.ts";
import { concDc, concentrationSave, resolveEffect, resolveEnd } from "../src/lasting.ts";
import { placeMark } from "../src/marks.ts";
import { resolvePending } from "../src/pending.ts";
import { resolveSave } from "../src/saves.ts";
import { startTurn } from "../src/scene.ts";
import { resolveSmite } from "../src/smite.ts";
import { dndTools } from "../src/tools.ts";
import type { Outcome, Scene } from "../src/types.ts";
import { faces, memory, scene } from "./helpers.ts";

const ok = <R>(o: Outcome<R>) => { if ("error" in o) throw new Error(o.error); return o; };
const c = (s: Scene, id: string) => s.combatants.find((x) => x.id === id)!;
/** Tomas, a Goblin with a Scimitar, an Orc with 40 HP, and Brann (a Barbarian with a Greataxe); every save mapped */
const party = (): Scene => {
  const s = scene();
  c(s, "pc").saves = { str: 0, dex: 3, con: 1, int: 2, wis: 1, cha: 5 };
  Object.assign(c(s, "goblin"), { saves: { str: -1, dex: 2, con: 0, int: 0, wis: -1, cha: -1 }, attacks: [{ name: "Scimitar", toHit: 4, damage: [{ dice: "1d6+2", type: "slashing" }] }] });
  Object.assign(c(s, "orc"), { hp: 40, maxHp: 40, saves: { str: 3, dex: 1, con: 3, int: -2, wis: 0, cha: 0 } });
  s.combatants.push({ id: "brann", name: "Brann", ac: 14, hp: 40, maxHp: 40, traits: ["Rage", "Reckless Attack"], saves: { str: 5, dex: 1, con: 5, int: 0, wis: 1, cha: 0 },
    attacks: [{ name: "Greataxe", toHit: 5, damage: [{ dice: "1d12+3", type: "slashing" }], mod: 3 }] });
  return s;
};
const fx = (s: Scene, caster: string, name: string, more: { targets?: string[]; level?: number; dc?: number } = {}, rng = faces()) => ok(resolveEffect(s, { caster, name, ...more }, rng)).scene;
const rapier = { attacker: "pc", attack: "Rapier", target: "orc" };
const scim = { attacker: "goblin", attack: "Scimitar", target: "pc" };

test("Bless: +1d4 on the bearer's attack rolls (after the d20, the player's own faces too) and saves; the caster concentrates", () => {
  const b = ok(resolveEffect(party(), { caster: "Tomas", name: "Bless" }, faces()));
  assert.equal(b.result.text, "Bless on Tomas: +1d4 on attack rolls and saves; concentration.");
  assert.equal(c(b.scene, "pc").concentrating, "Bless");
  const a = ok(resolveAttack(b.scene, rapier, faces([6, 20], [2, 4], [5, 8])));
  assert.deepEqual([a.result.d20, a.result.total, a.result.hit], [[6], 13, true]);
  assert.match(a.result.text, /^Hit: 13 vs AC 13 \(Bless \+1d4\)\./);
  assert.equal(ok(resolveAttack(b.scene, { ...rapier, d20: [6] }, faces([2, 4], [5, 8]))).result.total, 13, "the player's d20, then the tool's d4");
  const sv = ok(resolveSave(b.scene, { targets: ["Tomas"], ability: "wis", dc: 14 }, faces([10, 20], [3, 4])));
  assert.deepEqual([sv.result.saves[0]!.d20, sv.result.saves[0]!.total], [[10], 14]);
});

test("target counts: Bless takes 3 at level 1 and one more per level; a self effect is the caster's only; a save spell needs targets and dc", () => {
  const s = party();
  s.combatants.push({ id: "x", name: "Xan", ac: 10, hp: 5, maxHp: 5 });
  assert.deepEqual(resolveEffect(s, { caster: "Tomas", name: "Bless", targets: ["Tomas", "Brann", "Xan", "Orc"] }, faces()), { error: "Bless at level 1 takes up to 3 creatures." });
  assert.deepEqual(ok(resolveEffect(s, { caster: "Tomas", name: "bless", level: 2, targets: ["Tomas", "Brann", "Xan", "Orc"] }, faces())).result.on, ["Tomas", "Brann", "Xan", "Orc"]);
  assert.deepEqual(resolveEffect(s, { caster: "Brann", name: "Rage", targets: ["Tomas"] }, faces()), { error: "Rage is on Brann only." });
  assert.deepEqual(resolveEffect(s, { caster: "Tomas", name: "Bane", targets: ["Orc"] }, faces()), { error: "Bane needs the caster's spell save DC (dc)." });
  assert.deepEqual(resolveEffect(s, { caster: "Tomas", name: "Bane", dc: 13 }, faces()), { error: "Name the creatures Bane targets." });
  assert.deepEqual(resolveEffect(s, { caster: "Tomas", name: "Haste", level: 2 }, faces()), { error: "Haste takes a level 3 or higher slot." });
  assert.match((resolveEffect(s, { caster: "Tomas", name: "Wish" }, faces()) as { error: string }).error, /^Wish isn't an effect this tool knows: Bless, Bane/);
  c(s, "pc").conditions = ["Stunned"];
  assert.deepEqual(resolveEffect(s, { caster: "Tomas", name: "Bless" }, faces()), { error: "Tomas is Stunned: it can't act." });
});

test("Bane: each target saves (CHA); a failure takes -1d4 on its attack rolls", () => {
  const r = ok(resolveEffect(party(), { caster: "Tomas", name: "Bane", targets: ["Goblin", "Orc"], dc: 13 }, faces([5, 20], [15, 20])));
  assert.deepEqual(r.result.on, ["Goblin"]);
  assert.match(r.result.text, /^Goblin CHA save 1d20-1 = \[5\] - 1 = 4 vs DC 13: fail\. Orc CHA save 1d20 = \[15\] = 15 vs DC 13: success\. Bane on Goblin: -1d4 on attack rolls and saves; concentration\.$/);
  const a = ok(resolveAttack(r.scene, scim, faces([12, 20], [3, 4])));
  assert.deepEqual([a.result.total, a.result.hit], [13, false]);
  assert.match(a.result.text, /; Bane -1d4\)\.$/);
});

test("AC: Shield of Faith adds 2, Barkskin floors it at 17 (after the bonuses), then cover", () => {
  let s = fx(party(), "Tomas", "Shield of Faith", { targets: ["Orc"] });
  assert.equal(ok(resolveAttack(s, rapier, faces([1, 20]))).result.ac, 15);
  s = fx(s, "Brann", "Barkskin", { targets: ["Orc"] });
  const a = ok(resolveAttack(s, { ...rapier, cover: "half" }, faces([9, 20])));
  assert.equal(a.result.ac, 19);
  assert.match(a.result.text, /; Shield of Faith: AC \+2; Barkskin: AC 17; half cover: AC \+2\)\.$/);
});

test("Faerie Fire: a failed DEX save outlines the creature, and attack rolls against it have Advantage", () => {
  const s = ok(resolveEffect(party(), { caster: "Tomas", name: "Faerie Fire", targets: ["Goblin", "Orc"], dc: 13 }, faces([5, 20], [15, 20]))).scene;
  const a = ok(resolveAttack(s, { ...rapier, target: "goblin" }, faces([3, 20], [14, 20], [5, 8])));
  assert.deepEqual(a.result.d20, [3, 14]);
  assert.match(a.result.text, /\(Faerie Fire target: Advantage\)/);
  assert.deepEqual(ok(resolveAttack(s, rapier, faces([3, 20]))).result.d20, [3]);
});

test("Haste: +2 AC and Advantage on DEX saves", () => {
  const s = fx(party(), "Tomas", "Haste", { level: 3 });
  assert.equal(ok(resolveAttack(s, scim, faces([1, 20]))).result.ac, 17);
  assert.deepEqual(ok(resolveSave(s, { targets: ["Tomas"], ability: "dex", dc: 10 }, faces([2, 20], [9, 20]))).result.saves[0]!.d20, [2, 9]);
});

test("Hold Person: Paralyzed on a failure; damage to the caster calls a CON save, and its failure frees the target", () => {
  const h = ok(resolveEffect(party(), { caster: "Tomas", name: "Hold Person", targets: ["Orc"], dc: 14 }, faces([5, 20])));
  assert.deepEqual(c(h.scene, "orc").conditions, ["Paralyzed"]);
  assert.deepEqual(h.scene.lasting?.[0], { name: "Hold Person", by: "pc", on: "orc", conc: true, conditions: ["Paralyzed"], repeat: { ability: "wis", dc: 14, magic: true } });
  assert.match(h.result.text, /Hold Person on Orc: Paralyzed; a WIS save at the end of each of its turns ends it; concentration\.$/);
  const a = ok(resolveAttack(h.scene, scim, faces([15, 20], [6, 6], [5, 20])));
  assert.match(a.result.text, /Tomas 22\/30 HP\. Concentration \(Hold Person\): Tomas CON save 1d20\+1 = \[5\] \+ 1 = 6 vs DC 10: fail\. Tomas's concentration on Hold Person ends\. Orc is no longer Paralyzed\.$/);
  assert.equal(c(a.scene, "orc").conditions, undefined);
  assert.equal(a.scene.lasting, undefined);
  assert.equal(c(a.scene, "pc").concentrating, undefined);
});

test("concentration: a new concentration spell ends the old, Hex included; the DC is 10 or half the damage, at most 30; War Caster; 0 HP", () => {
  let s = fx(party(), "Tomas", "Bless", { targets: ["Tomas", "Brann"] });
  const sof = ok(resolveEffect(s, { caster: "Tomas", name: "Shield of Faith" }, faces()));
  assert.match(sof.result.text, /^Tomas's concentration on Bless ends \(Shield of Faith replaces it\)\. Shield of Faith on Tomas: AC \+2; concentration\.$/);
  assert.deepEqual(sof.scene.lasting?.map((l) => l.name), ["Shield of Faith"]);
  const hex = ok(placeMark(sof.scene, { by: "Tomas", spell: "Hex", target: "Orc" }));
  assert.match(hex.result.text, /Tomas's concentration on Shield of Faith ends \(Hex replaces it\)\.$/);
  assert.equal(c(hex.scene, "pc").concentrating, "Hex");
  s = fx(hex.scene, "Tomas", "Bless", { targets: ["Brann"] });
  assert.equal(s.marks?.length, 0, "Bless ends Hex");
  assert.deepEqual([concDc(0), concDc(21), concDc(22), concDc(70)], [10, 10, 11, 30]);
  c(s, "pc").traits = ["War Caster"];
  const w = concentrationSave(s, c(s, "pc"), 30, faces([3, 20], [16, 20]));
  assert.match(w.text, /^ Concentration \(Bless\): Tomas CON save 1d20\+1 adv = \[3, 16\] keep 16 \+ 1 = 17 vs DC 15 \(War Caster: Advantage\): success\.$/);
  c(s, "pc").hp = 0;
  assert.equal(concentrationSave(s, c(s, "pc"), 30, faces()).text, " Tomas's concentration on Bless ends (0 HP).");
});

test("a smite is its hit's damage: one concentration save, judged against the DC of their total", () => {
  const s = fx(party(), "Orc", "Bless", { targets: ["Brann"] });
  const hit = ok(resolveAttack(s, rapier, faces([15, 20], [5, 8], [8, 20]))).scene; // 8 damage: DC 10, the save 11
  assert.deepEqual(hit.turn?.lastHit, { by: "pc", on: "orc", crit: false, dealt: 8, conc: { total: 11 } });
  const big = ok(resolveSmite(hit, { caster: "Tomas", spell: "Divine Smite", level: 1 }, faces([8, 8], [8, 8]))); // 24 in all: DC 12
  assert.match(big.result.text, /Concentration \(Bless\): the hit's 24 damage raises the DC to 12, above the save's 11\. Orc's concentration on Bless ends\.$/);
  const small = ok(resolveSmite(hit, { caster: "Tomas", spell: "Divine Smite", level: 1 }, faces([1, 8], [1, 8]))); // 10 in all: DC 10, no new roll
  assert.equal(c(small.scene, "orc").concentrating, "Bless");
});

test("an Incapacitating condition ends concentration (a save's Stunned)", () => {
  const s = fx(party(), "Tomas", "Bless");
  const r = ok(resolveSave(s, { targets: ["Tomas"], ability: "wis", dc: 20, conditions: ["Stunned"] }, faces([2, 20], [1, 4])));
  assert.match(r.result.text, /Tomas is Stunned\. Tomas's concentration on Bless ends \(Stunned\)\.$/);
  assert.equal(r.scene.lasting, undefined);
});

test("Hideous Laughter: Prone and Incapacitated; taking damage repeats the save with Advantage, and a success ends both", () => {
  const s = ok(resolveEffect(party(), { caster: "Tomas", name: "Hideous Laughter", targets: ["Orc"], dc: 13 }, faces([5, 20]))).scene;
  assert.deepEqual(c(s, "orc").conditions, ["Prone", "Incapacitated"]);
  const a = ok(resolveAttack(s, rapier, faces([3, 20], [15, 20], [5, 8], [2, 20], [14, 20])));
  assert.match(a.result.text, /Orc 32\/40 HP\. Hideous Laughter: Orc WIS save 1d20 adv = \[2, 14\] keep 14 = 14 vs DC 13 \(taking damage: Advantage\): success\. Hideous Laughter ends on Orc\. Orc is no longer Prone or Incapacitated\. Tomas's concentration on Hideous Laughter ends\.$/);
  assert.equal(c(a.scene, "orc").conditions, undefined);
});

test("Invisibility: the bearer's attack roll has Advantage, then the spell ends (and so does its concentration)", () => {
  const s = fx(party(), "Tomas", "Invisibility");
  const a = ok(resolveAttack(s, rapier, faces([3, 20], [15, 20], [5, 8])));
  assert.match(a.result.text, /\(Invisible: Advantage\)/);
  assert.match(a.result.text, / Invisibility ends on Tomas\. Tomas is no longer Invisible\. Tomas's concentration on Invisibility ends\.$/);
  assert.equal(c(a.scene, "pc").conditions, undefined);
  assert.equal(fx(party(), "Tomas", "Greater Invisibility", { level: 4 }).lasting?.[0]?.attackEnds, undefined);
});

test("Rage: Resistance to slashing, +2/+3/+4 on melee weapon damage, Advantage on STR saves, no spells; it ends the Barbarian's concentration", () => {
  let s = fx(party(), "Brann", "Bless");
  const r = ok(resolveEffect(s, { caster: "Brann", name: "Rage", level: 9 }, faces()));
  assert.match(r.result.text, /^Brann's concentration on Bless ends \(Rage replaces it\)\. Rage on Brann: Advantage on STR saves; \+3 on Strength weapon hits; Resistance to bludgeoning, piercing, slashing damage; Advantage on STR checks\.$/);
  s = r.scene;
  const a = ok(resolveAttack(s, { attacker: "brann", attack: "Greataxe", target: "orc" }, faces([15, 20], [5, 12])));
  assert.match(a.result.text, /Damage: Greataxe 1d12\+3 = \[5\] \+ 3 = 8 slashing; Rage \+3 slashing\. 11 dealt\./);
  const hurt = ok(resolveAttack(s, { ...scim, target: "brann" }, faces([15, 20], [6, 6])));
  assert.match(hurt.result.text, /4 dealt \(resisted: slashing\)\./);
  assert.deepEqual(ok(resolveSave(s, { targets: ["Brann"], ability: "str", dc: 10 }, faces([2, 20], [9, 20]))).result.saves[0]!.d20, [2, 9]);
  assert.deepEqual(resolveEffect(s, { caster: "Brann", name: "Bless" }, faces()), { error: "Brann is in a Rage: it can't cast spells." });
  assert.equal(ok(resolveEffect(party(), { caster: "Brann", name: "Rage" }, faces())).scene.lasting?.[0]?.mods?.damage?.dice, "+2");
});

test("Dodge: Disadvantage on attack rolls against it until the start of its next turn; none while Incapacitated", () => {
  const s = fx(startTurn(party(), "pc"), "Tomas", "Dodge");
  const goblin = startTurn(s, "goblin");
  const a = ok(resolveAttack(goblin, scim, faces([15, 20], [3, 20])));
  assert.deepEqual([a.result.d20, a.result.hit], [[15, 3], false]);
  assert.match(a.result.text, /Dodge target: Disadvantage/);
  assert.equal(startTurn(goblin, "pc").lasting, undefined, "gone at Tomas's next turn");
  c(goblin, "pc").conditions = ["Incapacitated"];
  assert.deepEqual(ok(resolveAttack(goblin, scim, faces([15, 20], [1, 6]))).result.d20, [15]);
});

test("Reckless Attack: Advantage on its melee attack rolls, and attack rolls against it have Advantage", () => {
  const s = fx(party(), "Brann", "Reckless Attack"); // no tracked turn: using it starts Brann's, so his attack doesn't expire it
  assert.equal(s.turn?.actor, "brann");
  assert.deepEqual(ok(resolveAttack(s, { attacker: "brann", attack: "Greataxe", target: "orc" }, faces([3, 20], [4, 20]))).result.d20, [3, 4]);
  assert.deepEqual(ok(resolveAttack(s, { ...scim, target: "brann" }, faces([3, 20], [4, 20]))).result.d20, [3, 4]);
});

test("Enlarge and Divine Favor: +1d4 (the weapon's type) and +1d4 radiant on weapon hits, not on a spell attack", () => {
  const s = fx(fx(party(), "Tomas", "Enlarge"), "Tomas", "Divine Favor");
  const a = ok(resolveAttack(s, rapier, faces([15, 20], [5, 8], [2, 4], [3, 4])));
  assert.match(a.result.text, /Damage: Rapier 1d8\+3 = \[5\] \+ 3 = 8 piercing; Enlarge 1d4 = \[2\] = 2 piercing; Divine Favor 1d4 = \[3\] = 3 radiant\. 13 dealt\./);
  assert.match(ok(resolveAttack(s, { ...rapier, attack: "Eldritch Blast" }, faces([15, 20], [5, 10]))).result.text, /Damage: Eldritch Blast 1d10 = \[5\] = 5 force\. 5 dealt\./);
});

test("the same spell twice on one creature counts once", () => {
  const s = fx(fx(party(), "Tomas", "Bless"), "Brann", "Bless", { targets: ["Tomas"] });
  assert.equal(s.lasting?.length, 2);
  assert.equal(ok(resolveAttack(s, rapier, faces([6, 20], [2, 4], [5, 8]))).result.total, 13);
});

test("Shield through resolvePending: +5 AC against the held hit and every attack until the start of its next turn", () => {
  const two = party();
  c(two, "goblin").attacksPerAction = 2; // (C20) a second attack on its turn is its sheet's to give
  const held = ok(resolveAttack(startTurn(two, "goblin"), { ...scim, hold: true }, faces([13, 20], [3, 6]))).scene; // 17 vs 15
  const r = ok(resolvePending(held, { kind: "ac", ac: 5, name: "Shield" }, faces()));
  assert.equal(r.result.hit, false);
  const next = ok(resolveAttack(r.scene, scim, faces([15, 20])));
  assert.equal(next.result.ac, 20);
  assert.match(next.result.text, /Shield: AC \+5/);
  assert.equal(startTurn(r.scene, "pc").lasting, undefined);
});

test("Heroism: immune to Frightened; Shining Smite: attack rolls against its target have Advantage, on the caster's concentration", () => {
  const h = fx(party(), "Tomas", "Heroism");
  assert.match(ok(resolveSave(h, { targets: ["Tomas"], ability: "wis", dc: 20, conditions: ["Frightened"] }, faces([2, 20], [1, 4]))).result.text, /Tomas can't be Frightened \(immune\)\.$/);
  const hit = ok(resolveAttack(party(), rapier, faces([15, 20], [5, 8]))).scene;
  const sm = ok(resolveSmite(hit, { caster: "Tomas", spell: "Shining Smite", level: 2 }, faces([1, 6], [1, 6])));
  assert.equal(c(sm.scene, "pc").concentrating, "Shining Smite");
  assert.deepEqual(ok(resolveAttack(sm.scene, { attacker: "goblin", attack: "Scimitar", target: "orc" }, faces([3, 20], [4, 20]))).result.d20, [3, 4]);
});

test("a save spell not in the table lasts through save: by and concentration (Entangle's Restrained), ended with the caster's concentration", () => {
  const r = ok(resolveSave(party(), { targets: ["Goblin", "Orc"], ability: "str", dc: 13, source: "Entangle", spell: true, by: "Tomas", concentration: true, conditions: ["Restrained"] }, faces([5, 20], [15, 20])));
  assert.match(r.result.text, /Goblin is Restrained \(Tomas's concentration\)\. Orc STR save/);
  assert.equal(c(r.scene, "pc").concentrating, "Entangle");
  const e = ok(resolveEnd(r.scene, { who: "Tomas" }));
  assert.equal(e.result.text, "Tomas's concentration on Entangle ends. Goblin is no longer Restrained.");
  assert.deepEqual(resolveSave(party(), { targets: ["Goblin"], ability: "str", dc: 13, concentration: true, conditions: ["Restrained"] }, faces()),
    { error: "A lasting failure (concentration, repeat, until, rounds, hurtEnds, escape) needs by (its caster) and source (the spell's name)." });
});

test("end: an effect by name, a condition (Prone), not one a spell holds, and nothing it doesn't have", () => {
  let s = fx(party(), "Brann", "Rage");
  s = ok(resolveEnd(s, { who: "Brann", what: "rage" })).scene;
  assert.equal(s.lasting, undefined);
  c(s, "orc").conditions = ["Prone"];
  const up = ok(resolveEnd(s, { who: "Orc", what: "Prone" }));
  assert.equal(up.result.text, "Orc is no longer Prone.");
  const held = ok(resolveEffect(party(), { caster: "Tomas", name: "Hold Person", targets: ["Orc"], dc: 14 }, faces([5, 20]))).scene;
  assert.deepEqual(resolveEnd(held, { who: "Orc", what: "Paralyzed" }), { error: "Orc's Paralyzed is Hold Person's: it ends when that does." });
  assert.deepEqual(resolveEnd(held, { who: "Goblin" }), { error: "Goblin isn't concentrating on anything." });
  assert.deepEqual(resolveEnd(held, { who: "Orc", what: "Bless" }), { error: 'Orc has no "Bless" to end. Its effects: Hold Person; its conditions: Paralyzed.' });
  assert.equal(ok(resolveEnd(held, { who: "Tomas", what: "Hold Person" })).result.text, "Tomas's concentration on Hold Person ends. Orc is no longer Paralyzed.");
});

test("the effect and end tools through a Session; their descriptions tell the model the tools apply them", async () => {
  const m = memory(party(), faces([5, 20])), { effect, end } = dndTools(() => m.session);
  const r = await effect.execute({ caster: "Tomas", name: "Hold Person", targets: ["Orc"], dc: 14 }, undefined);
  assert.ok(!("error" in r) && r.on[0] === "Orc");
  assert.equal(m.saves, 1);
  assert.ok("error" in (await end.execute({ who: "Goblin" }, undefined)));
  assert.equal(m.saves, 1);
  for (const w of ["Never add these to a roll yourself", "concentration", "{error} changed nothing"]) assert.ok(effect.description.includes(w), w);
  assert.ok(end.description.includes("Prone"));
});

test("review: a condition two effects give stays while either does (two Hold Persons; Invisibility under Greater Invisibility)", () => {
  let s = party();
  s = ok(resolveEffect(s, { caster: "Tomas", name: "Hold Person", targets: ["Orc"], dc: 14 }, faces([5, 20]))).scene;
  s = ok(resolveEffect(s, { caster: "Brann", name: "Hold Person", targets: ["Orc"], dc: 14 }, faces([5, 20]))).scene;
  const one = ok(resolveEnd(s, { who: "Tomas" }));
  assert.equal(one.result.text, "Tomas's concentration on Hold Person ends.");
  assert.deepEqual(c(one.scene, "orc").conditions, ["Paralyzed"]);
  assert.match(ok(resolveEnd(one.scene, { who: "Brann" })).result.text, /Orc is no longer Paralyzed\.$/);
  const inv = fx(fx(party(), "Tomas", "Invisibility"), "Brann", "Greater Invisibility", { targets: ["Tomas"], level: 4 });
  const a = ok(resolveAttack(inv, rapier, faces([3, 20], [15, 20], [5, 8])));
  assert.match(a.result.text, / Invisibility ends on Tomas\. Tomas's concentration on Invisibility ends\.$/);
  assert.deepEqual(c(a.scene, "pc").conditions, ["Invisible"]);
});

test("review: a name that is an object's own property is no effect, mark, smite or heal", () => {
  for (const n of ["constructor", "__proto__", "toString"]) {
    assert.ok("error" in resolveEffect(party(), { caster: "Tomas", name: n }, faces()), n);
    assert.ok("error" in placeMark(party(), { by: "Tomas", spell: n, target: "Orc" }), n);
    const hit = ok(resolveAttack(party(), rapier, faces([15, 20], [5, 8]))).scene;
    assert.ok("error" in resolveSmite(hit, { caster: "Tomas", spell: n, level: 1 }, faces()), n);
  }
});

test("review: a hit and its smite make one damage save against Hideous Laughter; Legendary Resistance keeps concentration a smite's DC would break", () => {
  const s = ok(resolveEffect(party(), { caster: "Brann", name: "Hideous Laughter", targets: ["Orc"], dc: 18 }, faces([5, 20]))).scene;
  const hit = ok(resolveAttack(s, rapier, faces([3, 20], [15, 20], [5, 8], [2, 20], [3, 20])));
  assert.match(hit.result.text, /taking damage: Advantage\): fail\.$/);
  const sm = ok(resolveSmite(hit.scene, { caster: "Tomas", spell: "Divine Smite", level: 1 }, faces([1, 8], [1, 8])));
  assert.doesNotMatch(sm.result.text, /Hideous Laughter:/);
  const lr = fx(party(), "Orc", "Bless", { targets: ["Brann"] });
  Object.assign(c(lr, "orc"), { legendary: 1, hp: 100, maxHp: 100 });
  const h2 = ok(resolveAttack(lr, rapier, faces([15, 20], [5, 8], [9, 20]))).scene; // save 12 vs DC 10
  const big = ok(resolveSmite(h2, { caster: "Tomas", spell: "Divine Smite", level: 3 }, faces([8, 8], [8, 8], [8, 8], [8, 8])));
  assert.match(big.result.text, /above the save's 12; Legendary Resistance: success instead \(0 left\)\.$/);
  assert.equal(c(big.scene, "orc").concentrating, "Bless");
});

test("review: Hideous Laughter upcasts; Barkskin twice stays on both; Hold Person needs a Humanoid; no Legendary Resistance spent on a failure that changes nothing", () => {
  assert.deepEqual(ok(resolveEffect(party(), { caster: "Tomas", name: "Hideous Laughter", level: 2, targets: ["Orc", "Goblin"], dc: 13 }, faces([5, 20], [5, 20]))).result.on, ["Orc", "Goblin"]);
  const bark = fx(fx(party(), "Brann", "Barkskin", { targets: ["Tomas"] }), "Brann", "Barkskin", { targets: ["Orc"] });
  assert.deepEqual(bark.lasting?.map((l) => l.on), ["pc", "orc"]);
  const s = party();
  c(s, "goblin").type = "fey";
  assert.deepEqual(resolveEffect(s, { caster: "Tomas", name: "Hold Person", targets: ["Goblin"], dc: 13 }, faces()), { error: "Hold Person targets a Humanoid: Goblin is fey." });
  Object.assign(c(s, "orc"), { immune: ["paralyzed"], legendary: 3 });
  const r = ok(resolveEffect(s, { caster: "Tomas", name: "Hold Monster", level: 5, targets: ["Orc"], dc: 15 }, faces([2, 20])));
  assert.equal(c(r.scene, "orc").legendary, 3);
  assert.match(r.result.text, /Orc can't be Paralyzed \(immune\)\. Hold Monster takes hold on no one\.$/);
});

test("review: casting ends Invisibility; Rage refuses a concentration save spell and Shield; Shield already up adds nothing again; Heroism suppresses Frightened (C28)", () => {
  const inv = fx(party(), "Tomas", "Invisibility");
  assert.match(ok(resolveEffect(inv, { caster: "Tomas", name: "Barkskin", targets: ["Brann"] }, faces())).result.text,
    /^Invisibility ends on Tomas\. Tomas is no longer Invisible\. Tomas's concentration on Invisibility ends\. Barkskin on Brann/);
  const rage = fx(party(), "Brann", "Rage");
  assert.deepEqual(resolveSave(rage, { targets: ["Orc"], ability: "str", dc: 13, source: "Entangle", by: "Brann", concentration: true, conditions: ["Restrained"] }, faces()),
    { error: "Brann is in a Rage: it can't cast spells or concentrate." });
  const held = ok(resolveAttack(startTurn(rage, "goblin"), { ...scim, target: "brann", hold: true }, faces([13, 20], [3, 6]))).scene;
  assert.deepEqual(resolvePending(held, { kind: "ac", ac: 5, name: "Shield" }), { error: "Brann is in a Rage: it can't cast Shield." });
  const two = party();
  c(two, "goblin").attacksPerAction = 2; // (C20) a second attack on its turn is its sheet's to give
  const first = ok(resolvePending(ok(resolveAttack(startTurn(two, "goblin"), { ...scim, hold: true }, faces([13, 20], [3, 6]))).scene, { kind: "ac", ac: 5, name: "Shield" }, faces())).scene;
  const again = ok(resolveAttack(first, { ...scim, hold: true }, faces([17, 20], [3, 6]))).scene; // 21 vs AC 20 (Shield's +5 in it)
  assert.deepEqual(resolvePending(again, { kind: "ac", ac: 5, name: "Shield" }, faces()), { error: "Tomas has used its reaction this round: the hit lands as it is (kind: none)." });
  delete c(again, "pc").reacted; // even with a reaction to spend, Shield already up adds no second +5
  assert.equal(ok(resolvePending(again, { kind: "ac", ac: 5, name: "Shield" }, faces())).result.hit, true);
  const s = party();
  c(s, "pc").conditions = ["Frightened"];
  const h = ok(resolveEffect(s, { caster: "Brann", name: "Heroism", targets: ["Tomas"] }, faces()));
  assert.equal(c(h.scene, "pc").conditions, undefined);
  assert.match(h.result.text, /Tomas's Frightened is suppressed while Heroism lasts\./); // (C28) suppressed, not ended: back when Heroism ends
  assert.deepEqual(c(ok(resolveEnd(h.scene, { who: "Brann", what: "Heroism" })).scene, "pc").conditions, ["Frightened"]);
});
