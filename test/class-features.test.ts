// Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0
// (https://creativecommons.org/licenses/by/4.0/legalcode).
import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveAttack } from "../src/attack.ts";
import { resolveInitiative } from "../src/checks.ts";
import { resolveDeathSave } from "../src/death.ts";
import { resolveEffect } from "../src/lasting.ts";
import { resolvePending } from "../src/pending.ts";
import { resolveSave } from "../src/saves.ts";
import type { Outcome, Scene } from "../src/types.ts";
import { faces, scene } from "./helpers.ts";

const ok = <R>(o: Outcome<R>) => { if ("error" in o) throw new Error(o.error); return o; };
const err = <R>(o: Outcome<R>) => { if (!("error" in o)) throw new Error("expected an error"); return o.error; };
const c = (s: Scene, id: string) => s.combatants.find((x) => x.id === id)!;

/** Tomas a Monk (level 5, DEX +3, Deflect Attacks) held by the Orc's Greataxe (slashing 1d12+3, plus 1d6 fire) */
const held = (level = 5, traits = ["Deflect Attacks"]): Scene => {
  const s = scene();
  Object.assign(c(s, "pc"), { level, traits, checks: { dex: 3 }, hp: 30, maxHp: 30 });
  c(s, "orc").attacks = [{ name: "Greataxe", toHit: 5, damage: [{ dice: "1d12+3", type: "slashing" }, { dice: "1d6", type: "fire" }], mod: 3 }];
  return ok(resolveAttack(s, { attacker: "orc", attack: "Greataxe", target: "pc", hold: true }, faces([15, 20], [4, 12], [3, 6]))).scene; // 7 slashing, 3 fire
};

test("Deflect Attacks: 1d10 + DEX + level off the attack's total damage when it includes a physical part; the reaction is spent", () => {
  const o = ok(resolvePending(held(), { kind: "deflect" }, faces([2, 10])));
  assert.deepEqual(o.result.damage!.parts, [{ type: "slashing", amount: 0 }, { type: "fire", amount: 0 }], "10 off 7 slashing + 3 fire = 2+3+5");
  assert.equal(c(o.scene, "pc").hp, 30);
  assert.equal(c(o.scene, "pc").reacted, true);
  assert.match(o.result.text, /Deflect Attacks: 1d10 = \[2\] = 2 \+ DEX 3 \+ level 5 = 10 off/);
  const less = ok(resolvePending(held(), { kind: "deflect" }, faces([1, 10]))); // 9 off: 1 fire left
  assert.equal(c(less.scene, "pc").hp, 29);
});

test("Deflect Attacks refuses an attack with no physical damage below level 13, and a Monk who can't act", () => {
  const s = scene();
  Object.assign(c(s, "pc"), { level: 5, traits: ["Deflect Attacks"], checks: { dex: 3 } });
  c(s, "orc").attacks = [{ name: "Fire Bolt", toHit: 5, damage: [{ dice: "1d10", type: "fire" }], spell: true, ranged: true }];
  const fire = ok(resolveAttack(s, { attacker: "orc", attack: "Fire Bolt", target: "pc", hold: true }, faces([15, 20], [4, 10]))).scene;
  assert.match(err(resolvePending(fire, { kind: "deflect" }, faces())), /Bludgeoning, Piercing or Slashing/);
  const stunned = held();
  c(stunned, "pc").conditions = ["Stunned"];
  assert.match(err(resolvePending(stunned, { kind: "deflect" }, faces())), /can't take a reaction/);
  assert.equal(ok(resolvePending(stunned, { kind: "none" }, faces())).result.hit, true);
});

test("Deflect Attacks from level 13 takes any type, and says when nothing gets through", () => {
  const o = ok(resolvePending(held(13), { kind: "deflect" }, faces([6, 10])));
  assert.equal(c(o.scene, "pc").hp, 30);
  assert.match(o.result.text, /no damage gets through \(the Monk may spend 1 Focus Point to redirect it/);
});

test("Deflect Attacks needs the trait, the level and the DEX modifier; nothing changes", () => {
  assert.match(err(resolvePending(held(5, []), { kind: "deflect" }, faces())), /no Deflect Attacks/);
  const s = held();
  delete c(s, "pc").checks;
  assert.match(err(resolvePending(s, { kind: "deflect" }, faces())), /no DEX/);
});

test("Feral Instinct: Advantage on Initiative", () => {
  const s = scene();
  Object.assign(c(s, "pc"), { traits: ["Feral Instinct"], checks: { dex: 2 } });
  const o = ok(resolveInitiative(s, { who: ["Tomas"] }, faces([5, 20], [15, 20])));
  assert.match(o.result.text, /Feral Instinct: Advantage/);
  assert.equal(o.result.order[0]!.total, 17, "the higher d20, 15, + 2");
});

test("Aura of Protection: the Paladin's CHA modifier (at least +1) on its creatures' saves", () => {
  const s = scene();
  c(s, "goblin").saves = { str: 0, dex: 0, con: 0, int: 0, wis: 0, cha: 0 };
  c(s, "pc").traits = ["Aura of Protection"]; // (C25) a feature needs its owner
  const aura = ok(resolveEffect(s, { caster: "pc", name: "Aura of Protection", mod: 3, targets: ["Tomas", "Goblin"] }));
  assert.equal(aura.scene.lasting!.length, 2);
  const save = ok(resolveSave(aura.scene, { targets: ["Goblin"], ability: "wis", dc: 12 }, faces([8, 20])));
  assert.match(save.result.saves[0]!.text, /Aura of Protection: \+3/);
  assert.equal(save.result.saves[0]!.total, 11);
  const weak = ok(resolveEffect(s, { caster: "pc", name: "Aura of Protection", mod: -1, targets: ["Goblin"] }));
  assert.equal(weak.scene.lasting![0]!.mods!.saveAll, 1, "at least +1");
});

test("Aura of Protection adds to a death save too", () => {
  const s = scene();
  Object.assign(c(s, "pc"), { hp: 0, dying: true, deathSaves: { success: 0, fail: 0 }, conditions: ["Unconscious"] });
  c(s, "goblin").traits = ["Aura of Protection"]; // (C25) a feature needs its owner
  const aura = ok(resolveEffect(s, { caster: "goblin", name: "Aura of Protection", mod: 2, targets: ["Tomas"] }));
  const r = ok(resolveDeathSave(aura.scene, { who: "Tomas" }, faces([8, 20])));
  assert.equal(r.result.total, 10, "8 + 2 is a success");
  assert.match(r.result.text, /Aura of Protection: \+2/);
});
