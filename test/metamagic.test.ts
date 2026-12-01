// Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0
// (https://creativecommons.org/licenses/by/4.0/legalcode).
import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveAttack } from "../src/attack.ts";
import { resolveEffect } from "../src/lasting.ts";
import { resolveRest } from "../src/rest.ts";
import { resolveSave } from "../src/saves.ts";
import { dndTools } from "../src/tools.ts";
import type { Outcome, Scene } from "../src/types.ts";
import { faces, memory, scene } from "./helpers.ts";

const ok = <R>(o: Outcome<R>) => { if ("error" in o) throw new Error(o.error); return o; };
const err = <R>(o: Outcome<R>) => { if (!("error" in o)) throw new Error("expected an error"); return o.error; };
const c = (s: Scene, id: string) => s.combatants.find((x) => x.id === id)!;
const n = (k: number, f: number, sides: number) => Array.from({ length: k }, () => [f, sides] as [number, number]);
/** Tomas a level 5 Sorcerer: 5 Sorcery Points, CHA +3, six options; the Goblin and the Orc with saves */
const sorcerer = (): Scene => {
  const s = scene(), pc = c(s, "pc");
  Object.assign(pc, { level: 5, checks: { cha: 3 }, sorcery: { left: 5, max: 5 }, metamagic: ["Heightened Spell", "Empowered", "Careful", "Seeking", "Transmuted", "Twinned", "Extended"] });
  c(s, "goblin").saves = { str: -1, dex: 2, con: 0, int: 0, wis: -1, cha: -1 };
  c(s, "orc").saves = { str: 3, dex: 1, con: 3, int: -2, wis: 0, cha: 0 };
  return s;
};
const fireball = { targets: ["Goblin", "Orc"], dc: 15, source: "Fireball", level: 3, by: "pc" };

test("Heightened Spell: Disadvantage on the first target's save only; 2 Sorcery Points", () => {
  const o = ok(resolveSave(sorcerer(), { ...fireball, metamagic: ["heightened"] }, faces(...n(8, 4, 6), [18, 20], [3, 20], [10, 20])));
  assert.equal(c(o.scene, "pc").sorcery!.left, 3);
  assert.equal(o.result.saves[0]!.d20.length, 2);
  assert.equal(o.result.saves[1]!.d20.length, 1);
  assert.match(o.result.text, /Heightened Spell: 2 Sorcery Points spent, 3 left/);
  assert.match(o.result.saves[0]!.text, /Heightened Spell: Disadvantage/);
});

test("Empowered Spell: the lowest dice under average rerolled, up to CHA; the new rolls stand", () => {
  // 8d6 rolls 1,2,6,6,6,6,6,6 = 39; the 1 and the 2 are rerolled (3 allowed, only two under 3.5) to 5 and 4 = 45
  const o = ok(resolveSave(sorcerer(), { ...fireball, targets: ["Orc"], metamagic: ["empowered"] }, faces([1, 6], [2, 6], ...n(6, 6, 6), [5, 6], [4, 6], [10, 20])));
  assert.equal(o.result.damage!.amount, 45);
  assert.match(o.result.damage!.dice, /Empowered: 1→5, 2→4 = 45/);
  assert.equal(c(o.scene, "pc").sorcery!.left, 4);
});

test("Careful Spell: a chosen creature succeeds and takes no damage even from a half-on-success spell", () => {
  const o = ok(resolveSave(sorcerer(), { ...fireball, metamagic: ["careful"], careful: ["Goblin"] }, faces(...n(8, 4, 6), [10, 20])));
  assert.equal(o.result.saves[0]!.saved, true);
  assert.equal(c(o.scene, "goblin").hp, 7);
  assert.equal(o.result.saves[1]!.saved, false);
  assert.match(o.result.saves[0]!.text, /Careful Spell/);
});

test("Careful Spell protects up to CHA modifier creatures, and needs the option", () => {
  const s = sorcerer();
  c(s, "pc").checks = { cha: 1 };
  assert.match(err(resolveSave(s, { ...fireball, metamagic: ["careful"], careful: ["Goblin", "Orc"] }, faces())), /up to 1 creature/);
  assert.match(err(resolveSave(sorcerer(), { ...fireball, careful: ["Goblin"] }, faces())), /ask for the careful option/);
});

test("Transmuted Spell: the damage type changes; it needs the new type", () => {
  const o = ok(resolveSave(sorcerer(), { ...fireball, targets: ["Orc"], metamagic: ["transmuted"], transmute: "Cold" }, faces(...n(8, 3, 6), [10, 20])));
  assert.match(o.result.damage!.dice, /cold/);
  assert.doesNotMatch(o.result.damage!.dice, /fire/);
  assert.match(err(resolveSave(sorcerer(), { ...fireball, metamagic: ["transmuted"] }, faces())), /needs transmute/);
  assert.match(err(resolveSave(sorcerer(), { ...fireball, metamagic: ["transmuted"], transmute: "psychic" }, faces())), /needs transmute/);
});

test("Extended Spell doubles the rounds a failure lasts", () => {
  const o = ok(resolveSave(sorcerer(), { targets: ["Orc"], ability: "wis", dc: 15, source: "Charm Person", by: "pc", conditions: ["Charmed"], rounds: 10, metamagic: ["extended"] }, faces([2, 20])));
  assert.equal(o.scene.lasting![0]!.left, 19);
});

test("Seeking Spell: a missed spell attack rerolls the d20 and pays its point; a hit pays nothing", () => {
  const miss = ok(resolveAttack(sorcerer(), { attacker: "pc", attack: "Eldritch Blast", target: "Orc", metamagic: ["seeking"] }, faces([2, 20], [19, 20], [5, 10])));
  assert.equal(miss.result.hit, true);
  assert.equal(c(miss.scene, "pc").sorcery!.left, 4);
  assert.match(miss.result.text, /Seeking Spell: 1 Sorcery Point spent, 4 left/);
  const hit = ok(resolveAttack(sorcerer(), { attacker: "pc", attack: "Eldritch Blast", target: "Orc", metamagic: ["seeking"] }, faces([15, 20], [5, 10])));
  assert.equal(c(hit.scene, "pc").sorcery!.left, 5);
});

test("Empowered Spell on a spell attack: the low die rerolled", () => {
  const o = ok(resolveAttack(sorcerer(), { attacker: "pc", attack: "Eldritch Blast", target: "Orc", metamagic: ["empowered"] }, faces([15, 20], [1, 10], [8, 10])));
  assert.equal(o.result.damage!.parts[0]!.amount, 8);
  assert.equal(c(o.scene, "orc").hp, 7);
  assert.equal(c(o.scene, "pc").sorcery!.left, 4);
});

test("Twinned Spell (SRD 5.2.1) costs 1 point and raises the effective level by 1: one more creature for a spell that gains one a level", () => {
  const s = sorcerer();
  s.combatants.push({ ...structuredClone(c(s, "pc")), id: "ally", name: "Ally" });
  const four = { caster: "pc", name: "Bless", targets: ["pc", "Orc", "Goblin", "Ally"] };
  assert.match(err(resolveEffect(s, four)), /up to 3 creatures/);
  const o = ok(resolveEffect(s, { ...four, metamagic: ["twinned"] }));
  assert.equal(c(o.scene, "pc").sorcery!.left, 4);
  assert.equal(o.scene.lasting!.length, 4);
  const up = ok(resolveEffect(sorcerer(), { caster: "pc", name: "Heroism", level: 3, targets: ["pc", "Orc", "Goblin"], metamagic: ["twinned"] }));
  assert.equal(c(up.scene, "pc").sorcery!.left, 3 + 1, "1 point whatever the level");
});

test("Twinned Spell is refused on a spell that gains no creature from a higher slot, and doesn't go on an attack", () => {
  assert.match(err(resolveEffect(sorcerer(), { caster: "pc", name: "Shield of Faith", targets: ["Orc", "Goblin"], metamagic: ["twinned"] })), /higher-level slot/);
  assert.match(err(resolveSave(sorcerer(), { ...fireball, metamagic: ["twinned"] }, faces())), /higher-level slot/);
  assert.match(err(resolveAttack(sorcerer(), { attacker: "pc", attack: "Rapier", target: "Orc", metamagic: ["twinned"] }, faces())), /Metamagic|doesn't go on an attack/);
  assert.equal(dndTools(() => memory(scene()).session).attack.description.includes("Twinned"), false);
});

test("Careful Spell beats an automatic failure (Paralyzed)", () => {
  const s = sorcerer();
  c(s, "goblin").conditions = ["Paralyzed"];
  const o = ok(resolveSave(s, { ...fireball, metamagic: ["careful"], careful: ["Goblin"] }, faces(...n(8, 4, 6), [10, 20])));
  assert.equal(o.result.saves[0]!.saved, true);
  assert.equal(c(o.scene, "goblin").hp, 7);
});

test("no points are spent for nothing: Careful with no one named, Transmuted with nothing to change, Empowered on a miss", () => {
  assert.match(err(resolveSave(sorcerer(), { ...fireball, metamagic: ["careful"] }, faces())), /name them/);
  const s = sorcerer();
  assert.match(err(resolveSave(s, { ...fireball, metamagic: ["transmuted"], transmute: "fire" }, faces())), /none to change/);
  assert.match(err(resolveSave(s, { targets: ["Orc"], ability: "dex", dc: 12, by: "pc", damage: [{ dice: "2d6", type: "necrotic" }], metamagic: ["transmuted"], transmute: "fire" }, faces())), /none to change/);
  const miss = ok(resolveAttack(sorcerer(), { attacker: "pc", attack: "Eldritch Blast", target: "Orc", metamagic: ["empowered"] }, faces([2, 20])));
  assert.equal(miss.result.hit, false);
  assert.equal(c(miss.scene, "pc").sorcery!.left, 5, "a miss rolls no damage to empower");
  assert.doesNotMatch(miss.result.text, /Sorcery Point/);
});

test("Empowered on an attack needs the point up front, and doesn't reroll a Hex die", () => {
  const low = sorcerer();
  c(low, "pc").sorcery!.left = 0;
  assert.match(err(resolveAttack(low, { attacker: "pc", attack: "Eldritch Blast", target: "Orc", metamagic: ["empowered"] }, faces())), /costs 1 Sorcery Point/);
  const s = sorcerer();
  s.marks = [{ spell: "Hex", by: "pc", on: "orc", die: "1d6", type: "necrotic" }];
  // d20 15; Blast d10 = 1 (rerolled to 8); Hex d6 = 1 stays
  const o = ok(resolveAttack(s, { attacker: "pc", attack: "Eldritch Blast", target: "Orc", metamagic: ["empowered"] }, faces([15, 20], [1, 10], [1, 6], [8, 10])));
  assert.deepEqual(o.result.damage!.parts.map((p) => p.amount), [8, 1]);
  assert.match(o.result.text, /Empowered Spell: 1 Sorcery Point spent, 4 left/);
});

test("Extended Spell on an effect doubles its duration; a short effect refuses it", () => {
  const o = ok(resolveEffect(sorcerer(), { caster: "pc", name: "Divine Favor", metamagic: ["extended"] }));
  assert.equal(o.scene.lasting![0]!.left, 19);
  assert.match(err(resolveEffect(sorcerer(), { caster: "pc", name: "Dodge", metamagic: ["extended"] })), /isn't one|lasts less|doesn't know/);
});

test("Heightened Spell goes on the first target that rolls, not a skipped one", () => {
  const s = sorcerer();
  c(s, "goblin").hp = 0;
  const o = ok(resolveSave(s, { ...fireball, metamagic: ["heightened"] }, faces(...n(8, 4, 6), [18, 20], [3, 20])));
  assert.equal(o.result.saves.length, 1);
  assert.equal(o.result.saves[0]!.d20.length, 2);
});

test("refusals change nothing: unknown, unlearned, two options, too few points, a weapon, a wrong place", () => {
  const s = sorcerer(), before = structuredClone(s);
  assert.match(err(resolveSave(s, { ...fireball, metamagic: ["bogus"] }, faces())), /No Metamagic option/);
  assert.match(err(resolveSave(s, { ...fireball, metamagic: ["quickened"] }, faces())), /doesn't know Quickened Spell/);
  assert.match(err(resolveSave(s, { ...fireball, metamagic: ["heightened", "careful"] }, faces())), /One Metamagic option per spell/);
  assert.match(err(resolveAttack(s, { attacker: "pc", attack: "Rapier", target: "Orc", metamagic: ["empowered"] }, faces())), /isn't one/);
  assert.match(err(resolveAttack(s, { attacker: "pc", attack: "Eldritch Blast", target: "Orc", metamagic: ["heightened"] }, faces())), /doesn't go on an attack/);
  assert.match(err(resolveEffect(s, { caster: "pc", name: "Bless", metamagic: ["careful"] })), /doesn't go on an effect/);
  const low = sorcerer();
  c(low, "pc").sorcery!.left = 1;
  assert.match(err(resolveSave(low, { ...fireball, metamagic: ["heightened"] }, faces())), /costs 2 Sorcery Points: Tomas has 1 of 5/);
  assert.match(err(resolveSave(s, { ...fireball, by: undefined, metamagic: ["empowered"] }, faces())), /needs by/);
  assert.deepEqual(s, before);
});

test("Empowered joins another option: Heightened's 2 and Empowered's 1 are 3 points", () => {
  const o = ok(resolveSave(sorcerer(), { ...fireball, targets: ["Orc"], metamagic: ["empowered", "heightened"] }, faces(...n(8, 5, 6), [10, 20], [10, 20])));
  assert.equal(c(o.scene, "pc").sorcery!.left, 2);
});

test("A Long Rest brings the Sorcery Points back", () => {
  const s = sorcerer();
  c(s, "pc").sorcery!.left = 1;
  const o = ok(resolveRest(s, { kind: "long", who: ["Tomas"] }));
  assert.equal(c(o.scene, "pc").sorcery!.left, 5);
});

test("the tools carry metamagic through the AI SDK shape", async () => {
  const m = memory(sorcerer(), faces(...n(8, 4, 6), [10, 20]));
  const t = dndTools(() => m.session);
  const r = await t.save.execute({ ...fireball, targets: ["Orc"], metamagic: ["empowered"] }, undefined) as { text: string };
  assert.match(r.text, /Empowered Spell: 1 Sorcery Point spent/);
  assert.equal(c(m.scene, "pc").sorcery!.left, 4);
});
