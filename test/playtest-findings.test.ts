// What the seeded playtest (playtest/) found, each kept as its own test. Rules paraphrased from the System Reference Document 5.2.1 by Wizards of
// the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveCheck } from "../src/checks.ts";
import { resolveDeathSave } from "../src/death.ts";
import { resolveCondition } from "../src/direct.ts";
import { resolveHeal } from "../src/heal.ts";
import { resolveEffect, resolveEnd } from "../src/lasting.ts";
import { placeMark } from "../src/marks.ts";
import { resolveSmite } from "../src/smite.ts";
import { resolveSave } from "../src/saves.ts";
import type { Outcome, Scene } from "../src/types.ts";
import { faces, scene } from "./helpers.ts";

const ok = <R>(o: Outcome<R>) => { if ("error" in o) throw new Error(o.error); return o; };
const err = <R>(o: Outcome<R>) => { if (!("error" in o)) throw new Error("expected an error"); return o.error; };
const c = (s: Scene, id: string) => s.combatants.find((x) => x.id === id)!;

test("a death by failed death saves ends concentration, its effects and grapples", () => {
  const s = scene();
  Object.assign(c(s, "pc"), { hp: 0, dying: true, deathSaves: { success: 0, fail: 2 }, concentrating: "Bless" });
  s.lasting = [{ name: "Bless", by: "pc", on: "goblin", conc: true }, { name: "Grappled by Tomas", by: "pc", on: "orc", conditions: ["Grappled"] }];
  c(s, "orc").conditions = ["Grappled"];
  const o = ok(resolveDeathSave(s, { who: "Tomas" }, faces([2, 20])));
  assert.equal(c(o.scene, "pc").concentrating, undefined);
  assert.equal(o.scene.lasting, undefined);
  assert.equal(c(o.scene, "orc").conditions, undefined);
  assert.match(o.result.text, /concentration on Bless ends/);
});

test("a creature that can't act casts nothing: no mark, smite or healing spell", () => {
  const s = scene();
  Object.assign(c(s, "pc"), { hp: 0, dead: true });
  assert.match(err(placeMark(s, { by: "pc", spell: "Hex", target: "orc" })), /can't act/);
  const hit = scene();
  hit.turn = { actor: "pc", lastHit: { by: "pc", on: "orc", crit: false, dealt: 5 } };
  c(hit, "pc").conditions = ["Stunned"];
  assert.match(err(resolveSmite(hit, { caster: "pc", spell: "Divine Smite", level: 1 }, faces())), /can't act/);
  assert.match(err(resolveHeal(hit, { targets: ["Goblin"], spell: "Healing Word", by: "pc", mod: 3 }, faces())), /can't act/);
});

test("at 0 HP, neither end nor a check wakes a creature", () => {
  const s = scene();
  Object.assign(c(s, "pc"), { hp: 0, dying: true, deathSaves: { success: 0, fail: 0 }, conditions: ["Unconscious"] });
  assert.match(err(resolveEnd(s, { who: "Tomas", what: "Unconscious" })), /stays Unconscious/);
  assert.match(err(resolveCheck(s, { who: "Tomas", ability: "con", dc: 5, ends: "Unconscious" }, faces())), /no check ends/);
});

test("a creature that can't act holds no grapple", () => {
  const s = scene();
  c(s, "orc").conditions = ["Incapacitated"];
  assert.match(err(resolveCondition(s, { who: "Goblin", add: ["Grappled"], by: "orc" })), /can't hold a grapple/);
});

test("Heal cures a condition out of the effect that holds it too; an immunity suppresses it (C28)", () => {
  const s = scene();
  Object.assign(c(s, "goblin"), { conditions: ["Blinded", "Frightened"], hp: 3 });
  s.lasting = [{ name: "Fear", by: "orc", on: "goblin", conditions: ["Blinded"] }, { name: "Dread", by: "orc", on: "goblin", conditions: ["Frightened"] }];
  const healed = ok(resolveHeal(s, { targets: ["Goblin"], spell: "Heal" }, faces())).scene;
  assert.deepEqual(healed.lasting!.map((l) => l.name), ["Dread"]);
  const brave = ok(resolveEffect(healed, { caster: "pc", name: "Heroism", targets: ["Goblin"], mod: 3 })).scene;
  assert.deepEqual(brave.lasting!.map((l) => l.name), ["Dread", "Heroism"]); // (C28) an immunity suppresses: Dread's Frightened waits
  assert.equal(c(brave, "goblin").conditions, undefined);
});

test("a caster caught by its own spell and left unable to act doesn't concentrate on it", () => {
  const o = ok(resolveSave(scene(), { targets: ["Tomas"], ability: "wis", dc: 13, source: "Thunderclap", by: "pc", spell: true, concentration: true, conditions: ["Stunned"] }, faces([1, 20])));
  assert.equal(c(o.scene, "pc").concentrating, undefined);
  assert.equal(o.scene.lasting, undefined);
});

test("review: a cure that ends a caster's concentration says so", () => {
  const s = scene();
  c(s, "goblin").conditions = ["Blinded"];
  c(s, "orc").concentrating = "Gloom";
  s.lasting = [{ name: "Gloom", by: "orc", on: "goblin", conc: true, conditions: ["Blinded"] }];
  const o = ok(resolveHeal(s, { targets: ["Goblin"], spell: "Heal" }, faces()));
  assert.equal(c(o.scene, "orc").concentrating, undefined);
  assert.match(o.result.text, /Goblin is no longer Blinded\. Orc's concentration on Gloom ends\./);
  assert.equal(o.result.text.match(/no longer Blinded/g)!.length, 1);
});

test("review: an effect that outlives its source still forces its lasting save, but holds no grapple for it", () => {
  const s = scene();
  Object.assign(c(s, "orc"), { hp: 0, dead: true });
  const burst = { targets: ["Goblin"], ability: "con" as const, dc: 13, source: "Death Burst", by: "orc", conditions: ["Poisoned"], repeat: true };
  assert.deepEqual(c(ok(resolveSave(s, burst, faces([1, 20]))).scene, "goblin").conditions, ["Poisoned"]);
  assert.match(err(resolveSave(s, { ...burst, conditions: ["Grappled"] }, faces())), /can't act/);
});

test("temporary healing of nothing says 0, and Lay on Hands gives none", () => {
  assert.match(ok(resolveHeal(scene(), { targets: ["Goblin"], amount: 0, temp: true }, faces())).result.text, /keeps its 0 temporary HP/);
  const paladin = scene(); paladin.combatants[0]!.traits = ["Lay on Hands"]; // (C25) a feature needs its owner
  assert.match(err(resolveHeal(paladin, { targets: ["Goblin"], amount: 3, temp: true, source: "Lay on Hands", by: "pc" }, faces())), /no temporary HP/);
});

test("a creature that can't act forces no save of its own", () => {
  const s = scene();
  c(s, "pc").conditions = ["Unconscious"];
  assert.match(err(resolveSave(s, { targets: ["Orc"], ability: "wis", dc: 13, source: "Fear", by: "pc", spell: true, concentration: true, conditions: ["Frightened"] }, faces())), /Unconscious: it can't/);
});
