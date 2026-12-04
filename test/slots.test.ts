// Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0
// (https://creativecommons.org/licenses/by/4.0/legalcode).
import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveAttack } from "../src/attack.ts";
import type { AttackInput } from "../src/attack.ts";
import { resolveDamage } from "../src/direct.ts";
import { resolveHeal } from "../src/heal.ts";
import { resolveEffect, resolveEnd } from "../src/lasting.ts";
import { placeMark } from "../src/marks.ts";
import { resolvePending } from "../src/pending.ts";
import { resolveRest } from "../src/rest.ts";
import { resolveSave } from "../src/saves.ts";
import { startTurn } from "../src/scene.ts";
import { resolveFontOfMagic } from "../src/slots.ts";
import { resolveSmite } from "../src/smite.ts";
import { dndTools } from "../src/tools.ts";
import type { Outcome, Scene } from "../src/types.ts";
import { faces, memory, scene } from "./helpers.ts";

const ok = <R>(o: Outcome<R>) => { if ("error" in o) throw new Error(o.error); return o; };
const err = <R>(o: Outcome<R>) => { if (!("error" in o)) throw new Error("expected an error"); return o.error; };
const c = (s: Scene, id: string) => s.combatants.find((x) => x.id === id)!;
const n = (k: number, f: number, sides: number) => Array.from({ length: k }, () => [f, sides] as [number, number]);
const left = (s: Scene, level: number, pact?: boolean) => c(s, "pc").slots!.find((x) => x.level === level && !!x.pact === !!pact)!.left;

/** Tomas with 4 level-1, 2 level-2 and 1 level-3 slots, spell attacks; the Orc sturdy */
const wizard = (): Scene => {
  const s = scene(), pc = c(s, "pc");
  Object.assign(pc, { level: 5, hp: 20, maxHp: 30, slots: [{ level: 1, left: 4, max: 4 }, { level: 2, left: 2, max: 2 }, { level: 3, left: 1, max: 1 }] });
  pc.attacks!.push({ name: "Guiding Bolt", toHit: 5, damage: [{ dice: "4d6", type: "radiant" }], spell: true, ranged: true },
    { name: "Scorching Ray", toHit: 5, damage: [{ dice: "2d6", type: "fire" }], spell: true, ranged: true },
    { name: "Spiritual Weapon", toHit: 5, damage: [{ dice: "1d8+3", type: "force" }], spell: true },
    { name: "Ice Knife", toHit: 5, damage: [{ dice: "1d10", type: "piercing" }], spell: true, ranged: true },
    { name: "Witch Bolt", toHit: 5, damage: [{ dice: "2d12", type: "lightning" }], spell: true, ranged: true },
    { name: "Vampiric Touch", toHit: 5, damage: [{ dice: "3d6", type: "necrotic" }], spell: true });
  c(s, "orc").hp = c(s, "orc").maxHp = 300;
  c(s, "orc").saves = { dex: 0, wis: 0, con: 0 };
  return s;
};
const miss = (s: Scene, attack: string, o: Partial<AttackInput> = {}) => resolveAttack(s, { attacker: "pc", attack, target: "orc", ...o }, faces([2, 20]));
const fireball = (s: Scene, o: object = {}) => resolveSave(s, { targets: ["Orc"], dc: 14, source: "Fireball", by: "pc", ...o }, faces(...n(o && "level" in o ? 9 : 8, 1, 6), [20, 20]));

test("save spends a slot of the level cast at, and is refused with none left, changing nothing", () => {
  const a = ok(fireball(wizard()));
  assert.equal(left(a.scene, 3), 0);
  assert.match(a.result.text, /Level 3 slot spent \(0 left\)/);
  const before = structuredClone(a.scene);
  assert.match(err(fireball(a.scene)), /no level 3 slot left/);
  assert.deepEqual(a.scene, before);
  assert.match(err(fireball(wizard(), { level: 4 })), /no level 4 slot/);
});

test("a spell attack spends its slot; a cantrip doesn't; a running concentration spell and later beams don't", () => {
  assert.equal(left(ok(miss(wizard(), "Guiding Bolt")).scene, 1), 3);
  assert.equal(left(ok(miss(wizard(), "Guiding Bolt", { level: 2 })).scene, 2), 1);
  const blast = ok(miss(wizard(), "Eldritch Blast")).scene;
  assert.deepEqual(c(blast, "pc").slots!.map((x) => x.left), [4, 2, 1]);
  const ray = ok(miss(ok(miss(wizard(), "Scorching Ray")).scene, "Scorching Ray")).scene;
  assert.equal(left(ray, 2), 1);
  const weapon = ok(miss(wizard(), "Spiritual Weapon")).scene;
  assert.equal(left(ok(miss(startTurn(weapon, "pc"), "Spiritual Weapon")).scene, 2), 1);
  assert.equal(left(ok(miss(wizard(), "Witch Bolt", { level: 1 })).scene, 1), 3, "a spell the table doesn't know, at the level given");
});

test("effect, heal, mark and smite spend their slots; moving a mark doesn't", () => {
  assert.equal(left(ok(resolveEffect(wizard(), { caster: "pc", name: "Bless", level: 2 })).scene, 2), 1);
  assert.equal(left(ok(resolveHeal(wizard(), { targets: ["Tomas"], spell: "Cure Wounds", by: "pc", mod: 3 }, faces([1, 8], [1, 8]))).scene, 1), 3);
  assert.equal(left(ok(resolveHeal(wizard(), { targets: ["Tomas"], spell: "Potion of Healing", by: "pc" }, faces([1, 4], [1, 4]))).scene, 1), 4);
  const marked = ok(placeMark(wizard(), { by: "pc", spell: "Hex", target: "goblin", level: 2 })).scene;
  assert.equal(left(marked, 2), 1);
  c(marked, "goblin").hp = 0;
  assert.equal(left(ok(placeMark(marked, { by: "pc", spell: "Hex", target: "orc" })).scene, 2), 1);
  const hit = ok(resolveAttack(startTurn(wizard(), "pc"), { attacker: "pc", attack: "Rapier", target: "orc" }, faces([15, 20], [3, 8]))).scene;
  assert.equal(left(ok(resolveSmite(hit, { caster: "pc", spell: "Divine Smite", level: 1 }, faces([1, 8], [1, 8]))).scene, 1), 3);
});

test("free: a feature or an item pays, no slot spent, even with none left", () => {
  const s = wizard();
  for (const x of c(s, "pc").slots!) x.left = 0;
  ok(resolveEffect(s, { caster: "pc", name: "Mage Armor", mod: 2, free: true }));
  ok(placeMark(s, { by: "pc", spell: "Hunter's Mark", target: "orc", free: true }));
  ok(fireball(s, { free: true }));
  ok(miss(s, "Guiding Bolt", { free: true }));
});

test("resolvePending's Shield spends a level 1 or higher slot", () => {
  const s = wizard();
  c(s, "orc").attacks = [{ name: "Axe", toHit: 5, damage: [{ dice: "1d12", type: "slashing" }] }];
  const held = ok(resolveAttack(s, { attacker: "orc", attack: "Axe", target: "pc", hold: true }, faces([12, 20], [4, 12]))).scene;
  assert.equal(left(ok(resolvePending(held, { kind: "ac", ac: 5, name: "Shield" })).scene, 1), 3);
  const dry = structuredClone(held);
  for (const x of c(dry, "pc").slots!) x.left = 0;
  assert.match(err(resolvePending(dry, { kind: "ac", ac: 5, name: "Shield" })), /no spell slot left/);
});

test("Ice Knife: one slot for the attack and its burst, at one level, and the pairing is its caster's", () => {
  const s = startTurn(wizard(), "pc");
  c(s, "pc").attacksPerAction = 1;
  const a = ok(miss(s, "Ice Knife")).scene;
  assert.equal(left(a, 1), 3);
  const burst = (x: Scene, o: object = {}) => resolveSave(x, { targets: ["Orc"], dc: 14, source: "Ice Knife", by: "pc", ...o }, faces([1, 6], [1, 6], [20, 20]));
  assert.match(err(burst(a, { level: 3 })), /same slot level/);
  assert.equal(left(ok(burst(a)).scene, 1), 3);
  c(a, "orc").saves = { dex: 0 };
  const other = ok(resolveSave(a, { targets: ["Tomas"], dc: 14, source: "Ice Knife", by: "orc", free: true }, faces([1, 6], [1, 6], [20, 20]))).scene; // (C20) off the Orc's turn: free
  assert.equal(left(ok(burst(other)).scene, 1), 3);
});

test("Pact Magic's slots are spent first and come back on a Short Rest; a Long Rest brings back all", () => {
  const s = wizard();
  c(s, "pc").slots!.push({ level: 2, left: 2, max: 2, pact: true });
  const spent = ok(resolveEffect(s, { caster: "pc", name: "Bless", level: 2 })).scene;
  assert.deepEqual([left(spent, 2, true), left(spent, 2)], [1, 2]);
  c(spent, "pc").slots![0]!.left = 0;
  const short = ok(resolveRest(spent, { kind: "short", who: ["Tomas"] })).scene;
  assert.deepEqual([left(short, 2, true), left(short, 1)], [2, 0]);
  assert.equal(left(ok(resolveRest(short, { kind: "long", who: ["Tomas"] })).scene, 1), 4);
});

test("Arcane Recovery: on a Short Rest, half the Wizard level rounded up, no level 6+, once a Long Rest, only spent slots", () => {
  const s = wizard();
  Object.assign(c(s, "pc"), { arcane: { level: 5 } });
  for (const x of c(s, "pc").slots!) x.left = 0;
  const rest = (x: Scene, levels: number[], kind: "short" | "long" = "short") => resolveRest(x, { kind, who: ["Tomas"], recover: [{ who: "Tomas", levels }] });
  const done = ok(rest(s, [2, 1]));
  assert.deepEqual([left(done.scene, 2), left(done.scene, 1)], [1, 1]);
  assert.match(done.result.text, /Arcane Recovery/);
  assert.match(err(rest(done.scene, [1])), /once between Long Rests/);
  assert.match(err(rest(s, [3, 1])), /at most 3/);
  assert.match(err(rest(s, [6])), /level 6/);
  assert.match(err(rest(s, [3, 3])), /at most 3|no spent level 3/);
  assert.match(err(rest(s, [1], "long")), /Short Rest/);
  assert.equal(c(ok(resolveRest(done.scene, { kind: "long", who: ["Tomas"] })).scene, "pc").arcane!.used, undefined);
});

test("Font of Magic: a slot to points, points to a slot as a Bonus Action; created slots go at a Long Rest", () => {
  const s = wizard();
  Object.assign(c(s, "pc"), { sorcery: { left: 1, max: 5 } });
  const points = ok(resolveFontOfMagic(s, { who: "pc", to: "points", level: 2 }));
  assert.deepEqual([c(points.scene, "pc").sorcery!.left, left(points.scene, 2)], [3, 1]);
  assert.match(err(resolveFontOfMagic(points.scene, { who: "pc", to: "points", level: 3 })), /would pass its maximum/);
  const full = wizard();
  Object.assign(c(full, "pc"), { sorcery: { left: 5, max: 5 } });
  const t = startTurn(full, "pc");
  const made = ok(resolveFontOfMagic(t, { who: "pc", to: "slot", level: 3 }));
  assert.deepEqual([c(made.scene, "pc").sorcery!.left, left(made.scene, 3)], [0, 2]);
  assert.equal(made.scene.turn!.bonus, "Font of Magic");
  assert.match(err(resolveFontOfMagic(t, { who: "pc", to: "slot", level: 4 })), /Sorcerer level 7/);
  assert.match(err(resolveFontOfMagic(t, { who: "pc", to: "slot", level: 6 })), /levels 1 to 5/);
  assert.equal(left(ok(resolveRest(made.scene, { kind: "long", who: ["Tomas"], fightOver: true })).scene, 3), 1); // (C20) no rest on a tracked turn
});

test("review: Magic Missile spends its slot when the scene knows who casts it", () => {
  const missile = (s: Scene, o: object = {}) => resolveDamage(s, { targets: ["Orc", "Orc", "Orc"], source: "Magic Missile", by: "pc", ...o }, faces(...n(3, 1, 4)));
  const a = ok(missile(wizard()));
  assert.equal(left(a.scene, 1), 3);
  assert.match(a.result.text, /Level 1 slot spent/);
  assert.match(err(resolveDamage(wizard(), { targets: ["Orc", "Orc", "Orc", "Orc", "Orc", "Orc", "Orc", "Orc", "Orc", "Orc", "Orc"], source: "Magic Missile", by: "pc", level: 9 }, faces(...n(11, 1, 4)))), /no level 9 slot/);
  assert.equal(left(ok(missile(wizard(), { free: true })).scene, 1), 4);
});

test("review: a beam casting keeps its level: no extra rays by raising it, mid-casting or after", () => {
  const ray = (s: Scene, o: Partial<AttackInput> = {}) => miss(s, "Scorching Ray", o);
  let s = ok(ray(wizard(), { level: 2 })).scene;
  const before = structuredClone(s);
  assert.match(err(ray(s, { level: 3 })), /cast at level 2/);
  assert.deepEqual(s, before);
  s = ok(ray(ok(ray(s)).scene, { level: 2 })).scene;
  assert.match(err(ray(s)), /No beams left/);
  assert.match(err(ray(s, { level: 3 })), /No beams left/);
});

test("review: a running concentration spell is called at the level it was cast with", () => {
  const beam = (s: Scene, o: object, dice: number) => resolveSave(s, { targets: ["Orc"], dc: 14, source: "Moonbeam", by: "pc", ...o }, faces(...n(dice, 1, 10), [20, 20]));
  const cast = ok(beam(wizard(), { level: 3 }, 3)).scene;
  assert.deepEqual(c(cast, "pc").concentratingAt, { spell: "Moonbeam", level: 3 });
  assert.match(err(beam(cast, { level: 9 }, 9)), /cast at level 3/);
  const later = ok(beam(cast, {}, 3));
  assert.match(later.result.text, /3d10/);
  assert.equal(left(later.scene, 3), 0);
  const touch = ok(miss(wizard(), "Vampiric Touch", { level: 3 })).scene;
  assert.match(err(miss(startTurn(touch, "pc"), "Vampiric Touch", { level: 9 })), /cast at level 3/);
  const hit = ok(resolveAttack(startTurn(touch, "pc"), { attacker: "pc", attack: "Vampiric Touch", target: "orc" }, faces([15, 20], ...n(3, 1, 6))));
  assert.equal(left(hit.scene, 3), 0);
});

test("review: a running concentration spell the table doesn't know spends once; cast: true casts it again", () => {
  const fear = (s: Scene, o: object = {}) => resolveSave(s, { targets: ["Orc"], dc: 14, ability: "wis", source: "Wailing Dirge", by: "pc", spell: true, level: 3, concentration: true, conditions: ["Frightened"], ...o }, faces([20, 20]));
  const a = ok(fear(wizard())).scene;
  assert.equal(c(a, "pc").concentrating, "Wailing Dirge");
  assert.equal(left(a, 3), 0);
  assert.equal(left(ok(fear(a)).scene, 3), 0);
  assert.match(err(fear(a, { cast: true })), /no level 3 slot/);
});

test("review: untracked, Ice Knife's burst then its attack is still one slot; Shield can be free; Font of Magic needs a creature that can act", () => {
  const burst = ok(resolveSave(wizard(), { targets: ["Orc"], dc: 14, source: "Ice Knife", by: "pc" }, faces([1, 6], [1, 6], [20, 20]))).scene;
  assert.equal(left(ok(miss(burst, "Ice Knife")).scene, 1), 3);
  const s = wizard();
  c(s, "orc").attacks = [{ name: "Axe", toHit: 5, damage: [{ dice: "1d12", type: "slashing" }] }];
  for (const x of c(s, "pc").slots!) x.left = 0;
  const held = ok(resolveAttack(s, { attacker: "orc", attack: "Axe", target: "pc", hold: true }, faces([12, 20], [4, 12]))).scene;
  ok(resolvePending(held, { kind: "ac", ac: 5, name: "Shield", free: true }));
  const stunned = wizard();
  Object.assign(c(stunned, "pc"), { sorcery: { left: 5, max: 5 }, conditions: ["Stunned"] });
  assert.match(err(resolveFontOfMagic(stunned, { who: "pc", to: "slot", level: 1 })), /can't/);
});

test("review: a spell's cast level goes when concentration ends, and never applies to another spell", () => {
  const s = wizard();
  delete c(s, "pc").slots;
  const moon = ok(resolveSave(s, { targets: ["Orc"], dc: 14, source: "Moonbeam", by: "pc", level: 2 }, faces(...n(2, 1, 10), [20, 20]))).scene;
  const ended = ok(resolveEnd(moon, { who: "pc" })).scene;
  assert.equal(c(ended, "pc").concentratingAt, undefined);
  const fear = (x: Scene) => resolveSave(x, { targets: ["Orc"], dc: 14, ability: "wis", source: "Wailing Dirge", by: "pc", spell: true, level: 3, concentration: true, conditions: ["Frightened"] }, faces([1, 20]));
  ok(fear(ok(fear(moon)).scene));
  const app = structuredClone(moon);
  c(app, "pc").concentrating = "Spirit Guardians"; // set by the app itself
  ok(resolveSave(app, { targets: ["Orc"], dc: 14, source: "Spirit Guardians", by: "pc" }, faces(...n(3, 1, 8), [20, 20])));
});

test("review: a later call of a running spell the table doesn't know spends nothing, concentration said or not; Magic Missile ends Invisibility", () => {
  const first = ok(resolveSave(wizard(), { targets: ["Orc"], dc: 14, ability: "wis", source: "Wailing Dirge", by: "pc", spell: true, level: 3, concentration: true, conditions: ["Frightened"] }, faces([20, 20]))).scene;
  const later = ok(resolveSave(first, { targets: ["Orc"], dc: 14, ability: "wis", source: "Wailing Dirge", by: "pc", spell: true }, faces([20, 20])));
  assert.deepEqual(c(later.scene, "pc").slots!.map((x) => x.left), [4, 2, 0]);
  const hidden = ok(resolveEffect(wizard(), { caster: "pc", name: "Invisibility" })).scene;
  const shot = ok(resolveDamage(hidden, { targets: ["Orc", "Orc", "Orc"], source: "Magic Missile", by: "pc" }, faces(...n(3, 1, 4))));
  assert.equal(c(shot.scene, "pc").conditions, undefined);
});

test("review: Ice Knife's burst before any turn starts the caster's turn, as its attack would", () => {
  const s = wizard();
  s.lasting = [{ name: "Short", by: "pc", on: "orc", left: 3 }];
  const burst = ok(resolveSave(s, { targets: ["Orc"], dc: 14, source: "Ice Knife", by: "pc" }, faces([1, 6], [1, 6], [20, 20]))).scene;
  assert.equal(burst.turn!.actor, "pc");
  assert.equal(burst.lasting![0]!.left, 2);
});

test("review: Quickened on a running spell the table doesn't know is an error, not a crash", () => {
  const s = wizard();
  Object.assign(c(s, "pc"), { sorcery: { left: 4, max: 5 }, metamagic: ["Quickened"] });
  const fear = { targets: ["Orc"], dc: 14, ability: "wis" as const, source: "Wailing Dirge", by: "pc", spell: true, level: 3, concentration: true, conditions: ["Frightened"] };
  const first = ok(resolveSave(s, fear, faces([20, 20]))).scene;
  assert.match(err(resolveSave(first, { ...fear, metamagic: ["quickened"] }, faces())), /Wailing Dirge is already running/);
  assert.match(err(resolveSave(first, { ...fear, concentration: undefined, metamagic: ["quickened"] }, faces())), /Wailing Dirge is already running/);
});

test("review: the turn Ice Knife's burst starts rolls its recharges and says what happened", () => {
  const s = wizard();
  c(s, "pc").recharge = [{ name: "Breath", min: 5, spent: true }];
  const burst = ok(resolveSave(s, { targets: ["Orc"], dc: 14, source: "Ice Knife", by: "pc" }, faces([6, 6], [1, 6], [1, 6], [20, 20])));
  assert.match(burst.result.text, /Breath: recharge/);
  assert.equal(c(burst.scene, "pc").recharge![0]!.spent, undefined);
});

test("without slots in the scene nothing is tracked", () => {
  const s = wizard();
  delete c(s, "pc").slots;
  ok(fireball(ok(fireball(s)).scene));
});

test("the font_of_magic tool and free pass through the AI SDK shape", async () => {
  const s = wizard();
  Object.assign(c(s, "pc"), { sorcery: { left: 0, max: 5 } });
  const m = memory(s), tools = dndTools(() => m.session);
  await tools.font_of_magic.execute({ who: "pc", to: "points", level: 1 }, undefined);
  assert.equal(c(m.scene, "pc").sorcery!.left, 1);
  await tools.effect.execute({ caster: "pc", name: "Bless", free: true }, undefined);
  assert.equal(left(m.scene, 1), 3);
});
