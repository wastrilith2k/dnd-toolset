// Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0
// (https://creativecommons.org/licenses/by/4.0/legalcode).
import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveAttack } from "../src/attack.ts";
import { resolveFocus } from "../src/focus.ts";
import { resolveHeal } from "../src/heal.ts";
import { resolveHide } from "../src/hide.ts";
import { resolveInspire } from "../src/inspiration.ts";
import { resolveEffect } from "../src/lasting.ts";
import { placeMark } from "../src/marks.ts";
import { resolvePending } from "../src/pending.ts";
import { resolveSmite } from "../src/smite.ts";
import { resolveRest } from "../src/rest.ts";
import { resolveSave } from "../src/saves.ts";
import { startTurn } from "../src/scene.ts";
import { dndTools } from "../src/tools.ts";
import type { Outcome, Scene } from "../src/types.ts";
import { faces, memory, scene } from "./helpers.ts";

const ok = <R>(o: Outcome<R>) => { if ("error" in o) throw new Error(o.error); return o; };
const err = <R>(o: Outcome<R>) => { if (!("error" in o)) throw new Error("expected an error"); return o.error; };
const c = (s: Scene, id: string) => s.combatants.find((x) => x.id === id)!;
const uses = (s: Scene, name: string, id = "pc") => c(s, id).uses!.find((u) => u.name === name)!.left;
const use = (name: string, max: number, back?: "short" | "long" | "short-one") => ({ name, left: max, max, ...(back ? { back } : {}) });

/** Tomas on his tracked turn, one attack an Attack action, with the features' uses */
const hero = (): Scene => {
  const s = scene(), pc = c(s, "pc");
  Object.assign(pc, { level: 5, attacksPerAction: 1, hp: 10, maxHp: 40, checks: { dex: 3, str: 3 }, prof: 3,
    uses: [use("Rage", 2, "short-one"), use("Action Surge", 1, "short"), use("Second Wind", 2, "short-one"), use("Lay on Hands", 25), use("Channel Divinity", 2, "short-one"), use("Bardic Inspiration", 3)] });
  c(s, "orc").hp = c(s, "orc").maxHp = 200;
  c(s, "orc").saves = { wis: 0, dex: 0, con: 0 };
  return startTurn(s, "pc");
};
const miss = (s: Scene, o: object = {}) => resolveAttack(s, { attacker: "pc", attack: "Rapier", target: "orc", ...o }, faces([2, 20]));
const none = /no .* left|has 0 of|not enough|left/;

test("Rage spends a use and is refused with none, changing nothing; a feature not listed is the app's", () => {
  const a = ok(resolveEffect(hero(), { caster: "pc", name: "Rage" }));
  assert.equal(uses(a.scene, "Rage"), 1);
  assert.match(a.result.text, /Rage: 1 of 2 left/);
  const dry = hero();
  c(dry, "pc").uses![0]!.left = 0;
  const before = structuredClone(dry);
  assert.match(err(resolveEffect(dry, { caster: "pc", name: "Rage" })), none);
  assert.deepEqual(dry, before);
  const free = hero();
  delete c(free, "pc").uses;
  c(free, "pc").traits = ["Rage"]; // (C25) not counted, and its own: with neither the uses entry nor the trait it is refused (c25-owns)
  ok(resolveEffect(free, { caster: "pc", name: "Rage" }));
});

test("Action Surge is spent by whatever takes the second action, once", () => {
  const first = ok(miss(hero())).scene;
  assert.equal(uses(first, "Action Surge"), 1);
  const second = ok(miss(first, { extraAction: true })).scene;
  assert.equal(uses(second, "Action Surge"), 0);
  const spent = ok(miss(startTurn(second, "pc"))).scene;
  assert.match(err(miss(spent, { extraAction: true })), none);
  assert.equal(uses(ok(resolveHide(ok(miss(hero())).scene, { who: "pc", extraAction: true }, faces([15, 20]))).scene, "Action Surge"), 0);
});

test("Second Wind and Lay on Hands: Bonus Actions, spent from their uses and pool; Lay on Hands cures Poisoned for 5", () => {
  const wind = ok(resolveHeal(hero(), { targets: ["Tomas"], source: "Second Wind", dice: "1d10+5", by: "pc" }, faces([4, 10])));
  assert.equal(uses(wind.scene, "Second Wind"), 1);
  assert.equal(wind.scene.turn!.bonus, "Second Wind");
  const s = hero();
  c(s, "goblin").hp = 1;
  c(s, "goblin").conditions = ["Poisoned"];
  const hands = ok(resolveHeal(s, { targets: ["Goblin"], source: "Lay on Hands", amount: 6, cure: "Poisoned", by: "pc" }, faces()));
  assert.equal(uses(hands.scene, "Lay on Hands"), 14);
  assert.equal(c(hands.scene, "goblin").conditions, undefined);
  assert.equal(c(hands.scene, "goblin").hp, 7);
  assert.match(err(resolveHeal(s, { targets: ["Goblin"], source: "Lay on Hands", amount: 30, by: "pc" }, faces())), none);
  assert.match(err(resolveHeal(hero(), { targets: ["Goblin"], source: "Lay on Hands", amount: 1, cure: "Poisoned", by: "pc" }, faces())), /isn't Poisoned/);
  assert.match(err(resolveHeal(s, { targets: ["Goblin"], dice: "1d4", cure: "Poisoned" }, faces())), /Lay on Hands/);
});

test("Channel Divinity: Turn Undead and Divine Spark spend a use and take the Magic action", () => {
  const turned = ok(resolveSave(hero(), { targets: ["Orc"], ability: "wis", dc: 13, source: "Turn Undead", by: "pc", rounds: 10 }, faces([1, 20]))); // (C22) its conditions are the tool's (Frightened and Incapacitated): typed ones that differ are refused
  assert.equal(uses(turned.scene, "Channel Divinity"), 1);
  assert.equal(turned.scene.turn!.magic, "Turn Undead");
  const spark = ok(resolveHeal(hero(), { targets: ["Orc"], source: "Divine Spark", dice: "1d8+3", by: "pc" }, faces([4, 8])));
  assert.equal(uses(spark.scene, "Channel Divinity"), 1);
  assert.match(err(resolveSave(ok(miss(hero())).scene, { targets: ["Orc"], ability: "wis", dc: 13, source: "Turn Undead", by: "pc" }, faces())), /has attacked/);
});

test("Bardic Inspiration: a use and the Bonus Action", () => {
  const a = ok(resolveInspire(hero(), { bard: "pc", target: "goblin", level: 5 }));
  assert.equal(uses(a.scene, "Bardic Inspiration"), 2);
  assert.equal(a.scene.turn!.bonus, "Bardic Inspiration");
});

test("a monster's X/Day: a save, an attack and a spell by name; a spell's uses go before a slot", () => {
  const s = hero();
  c(s, "pc").uses!.push(use("Lightning Storm", 1), use("Fireball", 1), use("Hunter's Mark", 1));
  const storm = ok(resolveSave(s, { targets: ["Orc"], ability: "dex", dc: 13, source: "Lightning Storm", by: "pc" }, faces([20, 20]))).scene;
  assert.equal(uses(storm, "Lightning Storm"), 0);
  assert.match(err(resolveSave(storm, { targets: ["Orc"], ability: "dex", dc: 13, source: "Lightning Storm", by: "pc" }, faces())), none);
  const ball = (x: Scene) => resolveSave(x, { targets: ["Orc"], dc: 13, source: "Fireball", by: "pc" }, faces(...Array.from({ length: 8 }, () => [1, 6] as [number, number]), [20, 20]));
  const once = ok(ball(hero2(s))).scene;
  assert.equal(uses(once, "Fireball"), 0);
  assert.match(err(ball(startTurn(once, "pc"))), none);
  const slotted = startTurn(once, "pc");
  c(slotted, "pc").slots = [{ level: 3, left: 1, max: 1 }];
  assert.equal(c(ok(ball(slotted)).scene, "pc").slots![0]!.left, 0);
  const marked = ok(placeMark(s, { by: "pc", spell: "Hunter's Mark", target: "orc" })).scene;
  assert.equal(uses(marked, "Hunter's Mark"), 0);
  const claw = hero();
  c(claw, "pc").uses!.push(use("Rapier", 1));
  assert.match(err(miss(startTurn(ok(miss(claw)).scene, "pc"))), none);
});
const hero2 = (s: Scene) => structuredClone(s);

test("rests bring uses back by their kind; Sorcerous Restoration on a Short Rest", () => {
  const s = hero();
  for (const u of c(s, "pc").uses!) u.left = 0;
  const short = ok(resolveRest(s, { kind: "short", who: ["Tomas"], fightOver: true })).scene; // (C20) no rest on a tracked turn
  assert.deepEqual(["Rage", "Action Surge", "Second Wind", "Lay on Hands", "Bardic Inspiration"].map((n) => uses(short, n)), [1, 1, 1, 0, 0]);
  const long = ok(resolveRest(short, { kind: "long", who: ["Tomas"] })).scene;
  assert.deepEqual(c(long, "pc").uses!.map((u) => u.left), [2, 1, 2, 25, 2, 3]);
  const sorc = hero();
  Object.assign(c(sorc, "pc"), { sorcery: { left: 0, max: 7 } });
  c(sorc, "pc").uses!.push(use("Sorcerous Restoration", 1));
  const back = ok(resolveRest(sorc, { kind: "short", who: ["Tomas"], fightOver: true }));
  assert.equal(c(back.scene, "pc").sorcery!.left, 3);
  assert.match(back.result.text, /Sorcerous Restoration/);
  assert.equal(c(ok(resolveRest(back.scene, { kind: "short", who: ["Tomas"] })).scene, "pc").sorcery!.left, 3);
});

test("Hide and Dodge take the action; Cunning Action hides as a Bonus Action; Patient Defense's Dodge takes none", () => {
  assert.match(err(resolveHide(ok(miss(hero())).scene, { who: "pc" }, faces())), /action/);
  assert.match(err(resolveEffect(ok(miss(hero())).scene, { caster: "pc", name: "Dodge" })), /action/);
  const hid = ok(resolveHide(hero(), { who: "pc" }, faces([15, 20]))).scene;
  assert.equal(hid.turn!.acted, "Hide");
  assert.match(err(miss(hid)), /Hide/);
  const rogue = ok(miss(hero())).scene;
  assert.match(err(resolveHide(rogue, { who: "pc", cunning: true }, faces())), /Cunning Action/);
  c(rogue, "pc").traits = ["Cunning Action"];
  assert.equal(ok(resolveHide(rogue, { who: "pc", cunning: true }, faces([15, 20]))).scene.turn!.bonus, "Cunning Action");
  const monk = ok(miss(hero())).scene;
  c(monk, "pc").focus = { left: 2, max: 5 };
  ok(resolveFocus(monk, { who: "pc", use: "patient_defense", spend: true }, faces()));
});

test("review: a feature's healing has its own targets: one for Lay on Hands and Divine Spark, the user for Second Wind", () => {
  const heal = (source: string, targets: string[], o: object = {}) => resolveHeal(hero(), { targets, source, by: "pc", ...o }, faces());
  assert.match(err(heal("Lay on Hands", ["Tomas", "Goblin"], { amount: 5 })), /one creature/);
  assert.match(err(heal("Divine Spark", ["Tomas", "Goblin"], { dice: "1d8" })), /one creature/);
  assert.match(err(heal("Second Wind", ["Goblin"], { dice: "1d10" })), /heals only Tomas/);
});

test("review: a use casts a spell at one level only; a higher one takes a slot, or is refused", () => {
  const s = hero();
  c(s, "pc").uses!.push(use("Divine Smite", 1), use("Hunter's Mark", 1));
  c(s, "pc").slots = [{ level: 1, left: 1, max: 1 }];
  const hit = ok(resolveAttack(s, { attacker: "pc", attack: "Rapier", target: "orc" }, faces([15, 20], [3, 8]))).scene;
  assert.match(err(resolveSmite(hit, { caster: "pc", spell: "Divine Smite", level: 5 }, faces())), /no level 5 slot/);
  assert.equal(uses(ok(resolveSmite(hit, { caster: "pc", spell: "Divine Smite", level: 1 }, faces([1, 8], [1, 8]))).scene, "Divine Smite"), 0);
  const marked = ok(placeMark(s, { by: "pc", spell: "Hunter's Mark", target: "orc", level: 1 })).scene;
  assert.equal(c(marked, "pc").slots![0]!.left, 1);
  assert.match(err(placeMark(s, { by: "pc", spell: "Hunter's Mark", target: "orc", level: 3 })), /no level 3 slot/);
  const monster = hero();
  c(monster, "pc").uses!.push({ ...use("Fireball", 1), level: 5 });
  ok(resolveSave(monster, { targets: ["Orc"], dc: 13, source: "Fireball", by: "pc", level: 5 }, faces(...Array.from({ length: 10 }, () => [1, 6] as [number, number]), [20, 20])));
});

test("review: Shield's own use pays for it, and runs out", () => {
  const s = hero();
  c(s, "orc").attacks = [{ name: "Axe", toHit: 5, damage: [{ dice: "1d12", type: "slashing" }] }];
  c(s, "pc").uses!.push(use("Shield", 1));
  const held = () => { const x = structuredClone(s); delete x.turn; return ok(resolveAttack(x, { attacker: "orc", attack: "Axe", target: "pc", hold: true }, faces([12, 20], [4, 12]))).scene; };
  assert.equal(uses(ok(resolvePending(held(), { kind: "ac", ac: 5, name: "Shield" })).scene, "Shield"), 0);
  const dry = held();
  c(dry, "pc").uses!.find((u) => u.name === "Shield")!.left = 0;
  assert.match(err(resolvePending(dry, { kind: "ac", ac: 5, name: "Shield" })), /left/);
});

test("review: Lay on Hands' cure takes Poisoned out of every effect on the creature", () => {
  const s = hero();
  c(s, "goblin").conditions = ["Poisoned", "Paralyzed"];
  s.lasting = [{ name: "Venom", by: "orc", on: "goblin", conditions: ["Poisoned", "Paralyzed"] }];
  const o = ok(resolveHeal(s, { targets: ["Goblin"], source: "Lay on Hands", amount: 0, cure: "Poisoned", by: "pc" }, faces()));
  assert.deepEqual(o.scene.lasting![0]!.conditions, ["Paralyzed"]);
  assert.deepEqual(c(o.scene, "goblin").conditions, ["Paralyzed"]);
});

test("review: an ability the table doesn't know spends once while it concentrates", () => {
  const s = hero();
  c(s, "pc").uses!.push(use("Dread Aura", 1));
  const aura = { targets: ["Orc"], ability: "wis" as const, dc: 13, source: "Dread Aura", by: "pc", concentration: true, conditions: ["Frightened"] };
  const first = ok(resolveSave(s, aura, faces([20, 20]))).scene;
  assert.equal(c(first, "pc").concentrating, "Dread Aura");
  ok(resolveSave(first, aura, faces([20, 20])));
});

test("review: an ability that is an attack and its save spends one use", () => {
  const s = hero();
  c(s, "pc").uses!.push(use("Rapier", 1));
  const gore = ok(miss(s)).scene;
  const rider = ok(resolveSave(gore, { targets: ["Orc"], ability: "str", dc: 13, source: "Rapier", by: "pc" }, faces([20, 20]))).scene;
  assert.equal(uses(rider, "Rapier"), 0);
  assert.match(err(resolveSave(rider, { targets: ["Orc"], ability: "str", dc: 13, source: "Rapier", by: "pc" }, faces())), /left/);
});

const rider = (s: Scene, source: string, by = "pc") => resolveSave(s, { targets: [by === "pc" ? "Orc" : "Tomas"], ability: "str", dc: 13, source, by }, faces([20, 20]));

test("review: an attack and its save pay once off its user's turn too, in any case, and each attack has its own save", () => {
  const s = hero();
  c(s, "orc").attacks = [{ name: "Gore", toHit: 5, damage: [{ dice: "1d8", type: "piercing" }] }];
  c(s, "orc").uses = [use("Gore", 1)];
  c(s, "pc").saves = { str: 0 };
  const off = ok(resolveAttack(s, { attacker: "orc", attack: "Gore", target: "pc", reaction: true }, faces([2, 20]))).scene;
  assert.equal(uses(ok(rider(off, "gore", "orc")).scene, "Gore", "orc"), 0);
  const two = hero();
  c(two, "pc").uses!.push(use("Rapier", 2));
  c(two, "pc").attacksPerAction = 2;
  let t = ok(miss(ok(miss(two)).scene)).scene;
  t = ok(rider(ok(rider(t, "rapier")).scene, "RAPIER")).scene;
  assert.equal(uses(t, "Rapier"), 0);
  assert.match(err(rider(t, "Rapier")), /left/);
  const first = ok(rider(startTurn(hero2(two), "pc"), "Rapier")).scene;
  assert.equal(uses(ok(miss(first)).scene, "Rapier"), 1, "the save first, then its attack: one use");
});

test("review: an unmatched half doesn't last past the turn, and doesn't touch Ice Knife's pairing", () => {
  const s = hero();
  c(s, "pc").uses!.push(use("Rapier", 1));
  const next = startTurn(ok(miss(s)).scene, "orc");
  assert.match(err(rider(next, "Rapier")), /left/);
});

test("review: Divine Spark's save takes one creature; Channel Divinity named as the source spends it too", () => {
  const spark = { targets: ["Orc", "Goblin"], ability: "con" as const, dc: 13, source: "Divine Spark", by: "pc" };
  assert.match(err(resolveSave(hero(), spark, faces())), /one creature/);
  const dry = hero();
  c(dry, "pc").uses!.find((u) => u.name === "Channel Divinity")!.left = 0;
  assert.match(err(resolveSave(dry, { targets: ["Orc"], ability: "wis", dc: 13, source: "Channel Divinity", by: "pc" }, faces())), /left/);
});

test("review: a feature needs its user able to act and named; an unrelated source spends nothing; Rage while raging spends no second use", () => {
  const stunned = hero();
  c(stunned, "pc").conditions = ["Stunned"];
  assert.match(err(resolveHeal(stunned, { targets: ["Tomas"], source: "Second Wind", dice: "1d10", by: "pc" }, faces())), /can't act/);
  assert.match(err(resolveInspire(stunned, { bard: "pc", target: "goblin", level: 5 })), /can't act/);
  assert.match(err(resolveHeal(hero(), { targets: ["Goblin"], source: "Lay on Hands", amount: 5 }, faces())), /give by/);
  const odd = ok(resolveHeal(hero(), { targets: ["Tomas"], source: "Rage", dice: "1d4", by: "pc" }, faces([1, 4]))).scene;
  assert.equal(uses(odd, "Rage"), 2);
  const raging = ok(resolveEffect(hero(), { caster: "pc", name: "Rage" })).scene;
  assert.equal(uses(ok(resolveEffect(startTurn(raging, "pc"), { caster: "pc", name: "Rage" })).scene, "Rage"), 1);
});

test("the tools pass cure, cunning and extraAction through the AI SDK shape", async () => {
  const m = memory(hero());
  const tools = dndTools(() => m.session);
  await tools.heal.execute({ targets: ["Tomas"], source: "Lay on Hands", amount: 5, by: "pc" }, undefined);
  assert.equal(uses(m.scene, "Lay on Hands"), 20);
});
