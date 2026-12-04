// Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0
// (https://creativecommons.org/licenses/by/4.0/legalcode).
import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveAttack } from "../src/attack.ts";
import type { AttackInput } from "../src/attack.ts";
import { resolveHeal } from "../src/heal.ts";
import { resolveEffect } from "../src/lasting.ts";
import { placeMark } from "../src/marks.ts";
import { resolveSave } from "../src/saves.ts";
import { startTurn } from "../src/scene.ts";
import { resolveSmite } from "../src/smite.ts";
import { resolveGrapple } from "../src/unarmed.ts";
import type { Outcome, Scene } from "../src/types.ts";
import { resolveWildShape } from "../src/wildshape.ts";
import { faces, scene } from "./helpers.ts";

const ok = <R>(o: Outcome<R>) => { if ("error" in o) throw new Error(o.error); return o; };
const err = <R>(o: Outcome<R>) => { if (!("error" in o)) throw new Error("expected an error"); return o.error; };
const c = (s: Scene, id: string) => s.combatants.find((x) => x.id === id)!;
const n = (k: number, f: number, sides: number) => Array.from({ length: k }, () => [f, sides] as [number, number]);

/** Tomas, level 5, one attack an Attack action (counted), Rapier, Eldritch Blast (2 beams), Spiritual Weapon, Vampiric Touch */
const caster = (per: number | null = 1): Scene => {
  const s = scene(), pc = c(s, "pc");
  Object.assign(pc, { level: 5, checks: { str: 2, dex: 2 }, prof: 3, hp: 20, maxHp: 30, traits: ["Action Surge", "Rage"], ...(per === null ? {} : { attacksPerAction: per }) });
  pc.attacks!.push({ name: "Spiritual Weapon", toHit: 5, damage: [{ dice: "1d8+3", type: "force" }], spell: true },
    { name: "Vampiric Touch", toHit: 5, damage: [{ dice: "3d6", type: "necrotic" }], spell: true });
  c(s, "orc").hp = c(s, "orc").maxHp = 300;
  c(s, "orc").saves = { dex: 0, wis: 0, con: 0, str: 0 };
  return startTurn(s, "pc");
};
/** a miss (a natural 2): no damage dice */
const miss = (s: Scene, attack: string, o: Partial<AttackInput> = {}) => resolveAttack(s, { attacker: "pc", attack, target: "orc", ...o }, faces([2, 20]));
const fireball = (s: Scene, o: object = {}) => resolveSave(s, { targets: ["Orc"], dc: 14, source: "Fireball", by: "pc", ...o }, faces(...n(8, 1, 6), [20, 20]));
const bless = (s: Scene, o: object = {}) => resolveEffect(s, { caster: "pc", name: "Bless", ...o });
const cure = (s: Scene, o: object = {}) => resolveHeal(s, { targets: ["Tomas"], spell: "Cure Wounds", by: "pc", mod: 3, ...o }, faces([1, 8], [1, 8]));
const taken = /Magic action/;

test("after an Attack action, a spell with an action is refused without Action Surge, changing nothing", () => {
  const s = ok(miss(caster(), "Rapier")).scene, before = structuredClone(s);
  assert.match(err(fireball(s)), /has attacked/);
  assert.match(err(bless(s)), /has attacked/);
  assert.match(err(cure(s)), /has attacked/);
  assert.match(err(miss(s, "Eldritch Blast")), /has attacked/);
  assert.deepEqual(s, before);
});

test("after the Magic action, the Attack action is refused without Action Surge", () => {
  const s = ok(bless(caster())).scene;
  assert.equal(s.turn!.magic, "Bless");
  assert.match(err(miss(s, "Rapier")), taken);
  assert.match(err(resolveGrapple(s, { attacker: "pc", target: "orc" }, faces())), taken);
});

test("Action Surge gives an Attack action and a Magic action in either order, never two Magic actions", () => {
  const a = ok(fireball(ok(miss(caster(), "Rapier")).scene, { extraAction: true })).scene;
  assert.equal(a.turn!.surged, true);
  assert.match(err(miss(a, "Rapier", { extraAction: true })), /Action Surge/);
  const b = ok(miss(ok(fireball(caster())).scene, "Rapier", { extraAction: true })).scene;
  assert.match(err(miss(b, "Rapier", { extraAction: true })), /Action Surge|made its 1 attack/);
  assert.match(err(bless(ok(fireball(caster())).scene, { extraAction: true })), /can't be the Magic action/);
});

test("Action Surge's two Attack actions leave no room for the Magic action", () => {
  const two = ok(miss(ok(miss(caster(), "Rapier")).scene, "Rapier", { extraAction: true })).scene;
  assert.match(err(fireball(two, { extraAction: true })), /Action Surge/);
});

test("Extra Attack's attacks are one action; a spell between them is refused", () => {
  const s = ok(miss(caster(2), "Rapier")).scene;
  assert.match(err(miss(s, "Eldritch Blast")), /has attacked/);
  ok(miss(s, "Rapier"));
});

test("a beam spell is one Magic action for all its beams", () => {
  const one = ok(miss(caster(), "Eldritch Blast")).scene;
  const two = ok(miss(one, "Eldritch Blast")).scene;
  assert.equal(two.turn!.magic, "Eldritch Blast");
  assert.match(err(bless(two)), taken);
});

test("Bonus Action spells take no Magic action: Spiritual Weapon, Healing Word, Shield of Faith, Quickened", () => {
  const s = ok(miss(caster(), "Rapier")).scene;
  ok(miss(s, "Spiritual Weapon", { level: 2 }));
  ok(resolveHeal(s, { targets: ["Tomas"], spell: "Healing Word", by: "pc", mod: 3 }, faces([1, 4], [1, 4])));
  ok(resolveEffect(s, { caster: "pc", name: "Shield of Faith" }));
  Object.assign(c(s, "pc"), { sorcery: { left: 4, max: 4 }, metamagic: ["Quickened"] });
  ok(bless(s, { metamagic: ["quickened"] }));
});

test("one spell slot a turn, across tools; a cantrip is free", () => {
  const word = ok(resolveHeal(caster(), { targets: ["Tomas"], spell: "Healing Word", by: "pc", mod: 3 }, faces([1, 4], [1, 4]))).scene;
  assert.equal(word.turn!.slot, "Healing Word");
  assert.match(err(fireball(word)), /only one spell slot/);
  assert.match(err(bless(word)), /only one spell slot/);
  ok(miss(word, "Eldritch Blast"));
  const hit = ok(resolveAttack(caster(), { attacker: "pc", attack: "Rapier", target: "orc" }, faces([15, 20], [3, 8]))).scene;
  const smitten = ok(resolveSmite(hit, { caster: "pc", spell: "Divine Smite", level: 1 }, faces([1, 8], [1, 8]))).scene;
  assert.match(err(fireball(smitten, { extraAction: true })), /only one spell slot/);
  assert.match(err(placeMark(ok(fireball(caster())).scene, { by: "pc", spell: "Hex", target: "orc" })), /only one spell slot/);
});

test("a concentration spell already running spends no new slot; Call Lightning's later bolt is the Magic action", () => {
  const first = ok(resolveSave(caster(), { targets: ["Orc"], dc: 14, source: "Call Lightning", by: "pc" }, faces(...n(3, 1, 10), [20, 20]))).scene;
  const next = startTurn(first, "pc");
  const bolt = ok(resolveSave(next, { targets: ["Orc"], dc: 14, source: "Call Lightning", by: "pc" }, faces(...n(3, 1, 10), [20, 20]))).scene;
  assert.equal(bolt.turn!.magic, "Call Lightning");
  assert.equal(bolt.turn!.slot, undefined);
  const touch = ok(miss(caster(), "Vampiric Touch")).scene;
  const again = ok(miss(startTurn(touch, "pc"), "Vampiric Touch")).scene;
  assert.equal(again.turn!.slot, undefined);
  assert.equal(again.turn!.magic, "Vampiric Touch");
});

test("Slowed: the Magic action or a Bonus Action, not both", () => {
  const s = caster();
  s.lasting = [{ name: "Slow", by: "orc", on: "pc", noReact: true }];
  assert.match(err(resolveEffect(ok(bless(s)).scene, { caster: "pc", name: "Shield of Faith" })), /not both|only one spell slot/);
  const bonusFirst = ok(resolveEffect(s, { caster: "pc", name: "Rage" })).scene;
  bonusFirst.lasting = bonusFirst.lasting!.filter((l) => l.name !== "Rage");
  assert.match(err(bless(bonusFirst)), /not both/);
});

test("review: a later Sunbeam line is the Magic action", () => {
  const first = ok(resolveSave(caster(), { targets: ["Orc"], dc: 14, source: "Sunbeam", by: "pc" }, faces(...n(6, 1, 8), [20, 20]))).scene;
  const next = ok(miss(startTurn(first, "pc"), "Rapier")).scene;
  assert.match(err(resolveSave(next, { targets: ["Orc"], dc: 14, source: "Sunbeam", by: "pc" }, faces())), /has attacked/);
});

test("review: Ice Knife's attack and burst are one casting, in either order, with one burst", () => {
  const knife = (): Scene => {
    const s = caster();
    c(s, "pc").attacks!.push({ name: "Ice Knife", toHit: 5, damage: [{ dice: "1d10", type: "piercing" }], spell: true, ranged: true });
    return s;
  };
  const burst = (s: Scene) => resolveSave(s, { targets: ["Orc"], dc: 14, source: "Ice Knife", by: "pc" }, faces([1, 6], [1, 6], [20, 20]));
  const a = ok(miss(knife(), "Ice Knife")).scene;
  assert.deepEqual([a.turn!.magic, a.turn!.slot], ["Ice Knife", "Ice Knife"]);
  const done = ok(burst(a)).scene;
  assert.match(err(burst(done)), /Magic action|spell slot/);
  const reversed = ok(miss(ok(burst(knife())).scene, "Ice Knife")).scene;
  assert.match(err(miss(reversed, "Ice Knife")), /Magic action|spell slot/);
});

test("review: a reaction spell on its caster's own turn spends the slot, not the action; Quickened can't change a later call", () => {
  const s = ok(miss(caster(), "Rapier")).scene;
  const rebuke = ok(resolveSave(s, { targets: ["Orc"], dc: 14, source: "Hellish Rebuke", by: "pc" }, faces(...n(2, 1, 10), [20, 20]))).scene;
  assert.equal(rebuke.turn!.slot, "Hellish Rebuke");
  assert.equal(rebuke.turn!.magic, undefined);
  const first = ok(resolveSave(caster(), { targets: ["Orc"], dc: 14, source: "Call Lightning", by: "pc" }, faces(...n(3, 1, 10), [20, 20]))).scene;
  const next = startTurn(first, "pc");
  Object.assign(c(next, "pc"), { sorcery: { left: 4, max: 4 }, metamagic: ["Quickened"] });
  assert.match(err(resolveSave(next, { targets: ["Orc"], dc: 14, source: "Call Lightning", by: "pc", metamagic: ["quickened"] }, faces())), /changes a spell as it is cast/);
});

test("review: Wild Shape keeps its Druid counted", () => {
  const s = caster();
  c(s, "pc").wild = { level: 4, left: 2 };
  const shaped = ok(resolveWildShape(s, { who: "pc", beast: "Wolf" })).scene;
  assert.equal(c(shaped, "pc").attacksPerAction, 1);
});

test("C20: without attacksPerAction a tracked turn is counted all the same (one attack an action); off a tracked turn, nothing is", () => {
  const free = caster(null);
  assert.match(err(bless(ok(miss(free, "Rapier")).scene)), /has attacked this turn: Bless takes the Magic action too/);
  assert.match(err(fireball(ok(bless(free)).scene)), /has taken its Magic action this turn \(Bless\)/);
  const loose = caster();
  delete loose.turn;
  ok(fireball(ok(bless(loose)).scene));
});
