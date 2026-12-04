// Spells and stat blocks, each test from the SRD sentence it holds the code to (docs/srd-audit.md, S1 to S22). Rules paraphrased from the System
// Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0
// (https://creativecommons.org/licenses/by/4.0/legalcode).
import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveAttack } from "../src/attack.ts";
import { BEASTS } from "../src/beasts.ts";
import { resolveCheck } from "../src/checks.ts";
import { seeded } from "../src/dice.ts";
import { resolveCondition, resolveDamage } from "../src/direct.ts";
import { resolveHeal } from "../src/heal.ts";
import { resolveEffect } from "../src/lasting.ts";
import { placeMark } from "../src/marks.ts";
import { resolveRest } from "../src/rest.ts";
import { resolveSave } from "../src/saves.ts";
import { startTurn } from "../src/scene.ts";
import { resolveSmite } from "../src/smite.ts";
import { nextTurn } from "../src/turns.ts";
import { resolveWildShape } from "../src/wildshape.ts";
import { dndTools } from "../src/tools.ts";
import type { Combatant, Outcome, Scene } from "../src/types.ts";
import { memory, scene } from "./helpers.ts";

const ok = <R>(o: Outcome<R>) => { if ("error" in o) throw new Error(o.error); return o; };
const err = <R>(o: Outcome<R>) => { if (!("error" in o)) throw new Error("expected an error"); return o.error; };
const c = (s: Scene, id: string) => s.combatants.find((x) => x.id === id)!;
const set = (s: Scene, id: string, more: Partial<Combatant>) => { Object.assign(c(s, id), more); return s; };
const rng = () => seeded(7);
/** every die near its middle, every d20 a 15 */
const mid = () => 0.7;
const SAVES = { str: 0, dex: 0, con: 0, int: 0, wis: 0, cha: 0 };
const fight = (): Scene => {
  const s = scene();
  set(s, "pc", { level: 9, prof: 4, hp: 20, maxHp: 80, checks: { cha: 3, str: 2, wis: 2 }, saves: SAVES, sorcery: { left: 9, max: 9 }, metamagic: ["Extended"] });
  set(s, "goblin", { hp: 200, maxHp: 200, saves: SAVES });
  set(s, "orc", { hp: 200, maxHp: 200, saves: SAVES });
  return s;
};

test("Web and Entangle keep running when no creature is left Restrained", () => {
  for (const source of ["Web", "Entangle"]) {
    const held = ok(resolveSave(fight(), { targets: ["orc"], dc: 5, source, by: "pc" }, () => 0)).scene;
    const freed = ok(resolveCheck(held, { who: "orc", ability: "str", skill: "Athletics", ends: "Restrained", dc: 1 }, mid)).scene;
    assert.equal(c(freed, "pc").concentrating, source);
  }
});

test("Prayer of Healing: 2d8 and no modifier, 10 minutes to cast, once for a creature between Long Rests, with a Short Rest's benefits", () => {
  const pray = { targets: ["orc"], spell: "Prayer of Healing", by: "pc", mod: 5 };
  const hurt = () => set(fight(), "orc", { hp: 10 });
  const o = ok(resolveHeal(startTurn(hurt(), "pc", rng()), pray, mid)); // a tracked turn can outlast its fight: the casting time is said, not refused
  assert.match(o.result.text, /10 minutes/);
  assert.equal(o.result.rolled, 12);
  assert.match(o.result.text, /Short Rest/);
  assert.match(err(resolveHeal(startTurn(o.scene, "pc", rng()), pray, rng())), /Long Rest/); // (C20) a later turn: this one's Magic action is taken
  ok(resolveHeal(ok(resolveRest(o.scene, { who: ["orc"], kind: "long", fightOver: true }, rng())).scene, pray, rng()));
});

test("Shield stops Magic Missile, cast in answer or already up", () => {
  const darts = { targets: ["pc", "pc", "orc"], source: "Magic Missile", by: "orc" };
  const s = set(fight(), "pc", { slots: [{ level: 1, left: 2, max: 2 }] });
  const o = ok(resolveDamage(s, { ...darts, shield: ["pc"] }, rng()));
  assert.equal(c(o.scene, "pc").hp, 20);
  assert.equal(c(o.scene, "pc").slots![0]!.left, 1);
  assert.equal(c(o.scene, "pc").reacted, true);
  assert.ok(c(o.scene, "orc").hp < 200);
  assert.equal(c(ok(resolveDamage(o.scene, darts, rng())).scene, "pc").hp, 20, "it lasts to the start of its turn");
  assert.match(err(resolveDamage(o.scene, { ...darts, shield: ["pc"] }, rng())), /reaction/);
});

test("the Ape's Rock recharges on a 6; the Mule and the Octopus are Beasts", () => {
  const s = set(fight(), "pc", { wild: { level: 8, left: 2 } });
  const ape = ok(resolveWildShape(s, { who: "pc", beast: "Ape" })).scene;
  assert.deepEqual(c(ape, "pc").recharge, [{ name: "Rock", min: 6 }]);
  assert.deepEqual([BEASTS["Mule"]!.attacks[0]!.toHit, BEASTS["Mule"]!.saves?.str, BEASTS["Octopus"]!.attacks[0]!.damage[0]!.dice], [4, 4, "1"]);
});

test("a mark cast on a new creature while the old one is up is a new casting; Hex moves only on a later turn than the kill", () => {
  const s = set(fight(), "pc", { slots: [{ level: 1, left: 3, max: 3 }] });
  const first = ok(placeMark(s, { by: "pc", spell: "Hunter's Mark", target: "orc" })).scene;
  const recast = ok(placeMark(first, { by: "pc", spell: "Hunter's Mark", target: "goblin" }));
  assert.equal(c(recast.scene, "pc").slots![0]!.left, 1);
  assert.equal(recast.scene.marks!.length, 1);
  for (const [spell, sameTurn] of [["Hex", false], ["Hunter's Mark", true]] as const) {
    const turn = startTurn(set(fight(), "orc", { hp: 1 }), "pc", rng());
    const marked = ok(placeMark(turn, { by: "pc", spell, target: "orc" })).scene;
    marked.turn!.bonus = undefined;
    const killed = ok(resolveDamage(marked, { targets: ["orc"], damage: [{ dice: "5", type: "fire" }] }, rng())).scene;
    const move = placeMark(killed, { by: "pc", spell, target: "goblin" });
    if (sameTurn) ok(move);
    else {
      assert.match(err(move), /later turn/);
      ok(placeMark(startTurn(killed, "pc", rng()), { by: "pc", spell, target: "goblin" }));
    }
  }
});

test("Hex: Disadvantage on the target's checks with the chosen ability", () => {
  const hexed = ok(placeMark(fight(), { by: "pc", spell: "Hex", target: "orc", ability: "str" })).scene;
  const check = (ability: "str" | "dex") => ok(resolveCheck(hexed, { who: "orc", ability }, rng())).result.d20.length;
  assert.deepEqual([check("str"), check("dex")], [2, 1]);
});

test("Divine Favor adds to weapon hits only", () => {
  const s = set(fight(), "pc", { attacks: [{ name: "Unarmed Strike", toHit: 20, damage: [{ dice: "1", type: "bludgeoning" }] }, { name: "Mace", toHit: 20, damage: [{ dice: "1d6", type: "bludgeoning" }] }] });
  const favored = ok(resolveEffect(s, { caster: "pc", name: "Divine Favor" })).scene;
  const hit = (attack: string) => ok(resolveAttack(favored, { attacker: "pc", attack, target: "orc" }, mid)).result.text;
  assert.doesNotMatch(hit("Unarmed Strike"), /Divine Favor/);
  assert.match(hit("Mace"), /Divine Favor/);
});

test("False Life is the caster's own; an unwilling creature saves against Enlarge", () => {
  assert.match(err(resolveHeal(fight(), { targets: ["orc"], spell: "False Life", by: "pc" }, rng())), /only/);
  const enlarge = { caster: "pc", name: "Enlarge", targets: ["orc"] };
  assert.equal(ok(resolveEffect(fight(), enlarge, rng())).result.on.length, 1, "willing without a dc");
  assert.deepEqual(ok(resolveEffect(fight(), { ...enlarge, dc: 1 }, rng())).result.on, []);
});

test("Protection from Evil and Good: no Charmed or Frightened from its creature types", () => {
  const warded = ok(resolveEffect(set(fight(), "goblin", { type: "Fiend" }), { caster: "pc", name: "Protection from Evil and Good", targets: ["pc"] })).scene;
  assert.match(ok(resolveCondition(warded, { who: "pc", add: ["Frightened"], by: "goblin" })).result.text, /can't be Frightened/);
  assert.match(ok(resolveSave(warded, { targets: ["pc"], ability: "wis", dc: 40, by: "goblin", conditions: ["Charmed"] }, rng())).result.text, /can't be Charmed/);
  assert.match(ok(resolveCondition(warded, { who: "pc", add: ["Frightened"], by: "orc" })).result.text, /is Frightened/);
});

test("an evil caster's Spirit Guardians deal Necrotic damage, on the later calls too, and still grow with the slot", () => {
  const cast = ok(resolveSave(fight(), { targets: ["orc"], dc: 15, source: "Spirit Guardians", level: 4, by: "pc", damageType: "necrotic" }, rng()));
  assert.match(cast.result.damage!.dice, /4d8.*necrotic/);
  assert.match(ok(resolveSave(cast.scene, { targets: ["goblin"], dc: 15, source: "Spirit Guardians", by: "pc" }, rng())).result.damage!.dice, /4d8.*necrotic/);
  assert.match(err(resolveSave(fight(), { targets: ["orc"], dc: 15, source: "Fireball", by: "pc", damageType: "necrotic" }, rng())), /damageType/);
});

test("a failed save against Moonbeam ends Wild Shape", () => {
  const druid = ok(resolveWildShape(set(fight(), "orc", { wild: { level: 8, left: 2 } }), { who: "orc", beast: "Wolf" })).scene;
  const hit = ok(resolveSave(druid, { targets: ["orc"], dc: 40, source: "Moonbeam", by: "pc" }, rng())).scene;
  assert.equal((hit.lasting ?? []).some((l) => l.name === "Wild Shape"), false);
});

test("Searing Smite lasts a minute; Shining Smite ends earlier concentration even when its damage drops the target", () => {
  const swing = (s: Scene) => ok(resolveAttack(startTurn(set(s, "pc", { attacks: [{ name: "Mace", toHit: 20, damage: [{ dice: "1d6", type: "bludgeoning" }] }] }), "pc", rng()), { attacker: "pc", attack: "Mace", target: "orc" }, mid)).scene;
  let s = ok(resolveSmite(swing(fight()), { caster: "pc", spell: "Searing Smite", level: 1, dc: 40 }, mid)).scene;
  for (let i = 0; i < 10; i++) s = ok(nextTurn(ok(nextTurn(s, "orc", mid)).scene, "pc", mid)).scene;
  assert.equal((s.lasting ?? []).some((l) => l.name === "Searing Smite"), false);
  const blessed = ok(resolveEffect(fight(), { caster: "pc", name: "Bless" })).scene;
  const hit = swing(blessed);
  c(hit, "orc").hp = 1;
  assert.equal(c(ok(resolveSmite(hit, { caster: "pc", spell: "Shining Smite", level: 2 }, mid)).scene, "pc").concentrating, undefined);
});

test("in Wild Shape, a concentration spell already running can still be called", () => {
  const s = set(fight(), "pc", { wild: { level: 8, left: 2 } });
  const beam = ok(resolveSave(s, { targets: ["orc"], dc: 15, source: "Moonbeam", by: "pc" }, rng())).scene;
  const wolf = ok(resolveWildShape(beam, { who: "pc", beast: "Wolf" })).scene;
  ok(resolveSave(wolf, { targets: ["orc"], dc: 15, source: "Moonbeam", by: "pc" }, rng()));
  assert.match(err(resolveSave(wolf, { targets: ["orc"], dc: 15, source: "Fireball", by: "pc" }, rng())), /Wild Shape/);
  assert.match(err(resolveSave(wolf, { targets: ["orc"], dc: 15, source: "Moonbeam", by: "pc", cast: true }, rng())), /Wild Shape/);
});

test("Extended is chosen as a spell is cast: not on a later Vampiric Touch attack", () => {
  const s = set(fight(), "pc", { attacks: [{ name: "Vampiric Touch", toHit: 20, spell: true, damage: [{ dice: "3d6", type: "necrotic" }] }] });
  const first = ok(resolveAttack(s, { attacker: "pc", attack: "Vampiric Touch", target: "orc" }, mid)).scene;
  assert.match(err(resolveAttack(first, { attacker: "pc", attack: "Vampiric Touch", target: "orc", metamagic: ["extended"] }, mid)), /as it is cast/);
});

test("Sneak Attack applies to a creature with Resistance to the weapon's damage", () => {
  const s = set(set(fight(), "pc", { sneak: "3d6", attacks: [{ name: "Rapier", toHit: 20, finesse: true, damage: [{ dice: "1d8", type: "piercing" }] }] }), "orc", { conditions: ["Petrified"] });
  assert.match(ok(resolveAttack(s, { attacker: "pc", attack: "Rapier", target: "orc", ally: true }, mid)).result.text, /Sneak Attack/);
});

test("a save with only an escape DC reads properly", () => {
  const o = ok(resolveSave(fight(), { targets: ["orc"], ability: "str", dc: 40, by: "goblin", source: "Constrict", conditions: ["Grappled"], escape: 16 }, rng()));
  assert.doesNotMatch(o.result.text, /\(\)/);
  assert.match(err(resolveSave(fight(), { targets: ["orc"], ability: "str", dc: 40, conditions: ["Grappled"], escape: 16 }, rng())), /escape/);
});

// from the review
test("the mark tool passes Hex's ability on", async () => {
  const m = memory(fight(), rng());
  const tools = dndTools(() => m.session);
  await tools.mark.execute({ caster: "Tomas", spell: "Hex", target: "Orc", ability: "str" }, undefined);
  assert.equal(m.scene.marks![0]!.ability, "str");
});

test("Hex's wait for a later turn is kept only on tracked turns, and a rest ends it", () => {
  const dropAndMove = (s: Scene, between = (x: Scene) => x) => {
    const marked = ok(placeMark(s, { by: "pc", spell: "Hex", target: "orc" })).scene;
    if (marked.turn) marked.turn.bonus = undefined;
    return placeMark(between(ok(resolveDamage(marked, { targets: ["orc"], damage: [{ dice: "5", type: "fire" }] }, rng())).scene), { by: "pc", spell: "Hex", target: "goblin" });
  };
  const weak = () => set(fight(), "orc", { hp: 1 });
  const untracked = weak();
  untracked.turn = { actor: "pc" };
  ok(dropAndMove(untracked));
  assert.match(err(dropAndMove(startTurn(weak(), "pc", rng()))), /later turn/);
  ok(dropAndMove(startTurn(weak(), "pc", rng()), (x) => ok(resolveRest(x, { who: ["pc"], kind: "short", fightOver: true }, rng())).scene)); // (C20) no rest on a tracked turn
});

test("the model is told that dc makes an Enlarge target unwilling, and Heightened goes with that save", () => {
  const effect = dndTools(() => memory(scene()).session).effect;
  assert.match(`${effect.description} ${JSON.stringify(effect.inputSchema.toJSONSchema())}`, /unwilling/);
  const s = set(fight(), "pc", { metamagic: ["Heightened"] });
  assert.match(ok(resolveEffect(s, { caster: "pc", name: "Enlarge", targets: ["orc"], dc: 15, metamagic: ["heightened"] }, rng())).result.text, /Heightened Spell: Disadvantage/);
});

test("Shield stops Magic Missile whose damage the call gives too", () => {
  const s = set(fight(), "pc", { slots: [{ level: 1, left: 2, max: 2 }] });
  const o = ok(resolveDamage(s, { targets: ["pc"], source: "Magic Missile", damage: [{ dice: "1d4+1", type: "force" }], shield: ["pc"] }, rng()));
  assert.equal(c(o.scene, "pc").hp, 20);
});

test("Legendary Resistance isn't spent on a Moonbeam failure that changes nothing", () => {
  const immune = set(fight(), "orc", { immune: ["radiant"], legendary: 1 });
  assert.equal(c(ok(resolveSave(immune, { targets: ["orc"], dc: 40, source: "Moonbeam", by: "pc" }, rng())).scene, "orc").legendary, 1);
});
