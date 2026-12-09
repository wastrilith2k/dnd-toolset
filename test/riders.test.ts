// Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0
// (https://creativecommons.org/licenses/by/4.0/legalcode).
import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveAttack } from "../src/attack.ts";
import type { AttackInput } from "../src/attack.ts";
import { startTurn } from "../src/scene.ts";
import { resolveSmite } from "../src/smite.ts";
import type { Outcome, Scene } from "../src/types.ts";
import { faces, scene } from "./helpers.ts";

const ok = <R>(o: Outcome<R>) => { if ("error" in o) throw new Error(o.error); return o; };
const c = (s: Scene, id: string) => s.combatants.find((x) => x.id === id)!;
/** the scene plus Vesh (a Rogue: Sneak Attack 3d6), Ada (a Paladin) and a Zombie (an undead) */
const party = (): Scene => {
  const s = scene();
  s.combatants.push(
    { id: "vesh", name: "Vesh", ac: 14, hp: 30, maxHp: 30, sneak: "3d6", attacks: [
      { name: "Rapier", toHit: 5, damage: [{ dice: "1d8+3", type: "piercing" }], mod: 3, finesse: true },
      { name: "Shortbow", toHit: 5, damage: [{ dice: "1d6+3", type: "piercing" }], mod: 3, ranged: true },
      { name: "Club", toHit: 5, damage: [{ dice: "1d4+3", type: "bludgeoning" }], mod: 3 },
      { name: "Fire Bolt", toHit: 5, damage: [{ dice: "1d10", type: "fire" }], spell: true, ranged: true },
    ] },
    { id: "ada", name: "Ada", ac: 18, hp: 30, maxHp: 30, attacks: [
      { name: "Longsword", toHit: 5, damage: [{ dice: "1d8+3", type: "slashing" }], mod: 3 },
      { name: "Longbow", toHit: 5, damage: [{ dice: "1d8+2", type: "piercing" }], mod: 2, ranged: true },
    ] },
    { id: "zombie", name: "Zombie", ac: 8, hp: 22, maxHp: 22, type: "undead" },
  );
  return s;
};
const stab = (o: Partial<AttackInput> = {}): AttackInput => ({ attacker: "vesh", attack: "Rapier", target: "orc", ...o });

test("Sneak Attack: a Finesse hit with Advantage adds 3d6 of the weapon's type, in the same damage", () => {
  const r = ok(resolveAttack(party(), stab({ mode: "advantage" }), faces([15, 20], [3, 20], [2, 8], [1, 6], [1, 6], [1, 6])));
  assert.deepEqual(r.result.damage, { parts: [{ type: "piercing", amount: 5 }, { type: "piercing", amount: 3 }], dealt: 8 });
  assert.match(r.result.text, /Damage: Rapier 1d8\+3 = \[2\] \+ 3 = 5 piercing; Sneak Attack 3d6 = \[1, 1, 1\] = 3 piercing\. 8 dealt\./);
  assert.deepEqual(r.scene.turn?.sneak, ["vesh"]);
});

test("Sneak Attack: an ally next to the target without Disadvantage qualifies; Advantage and Disadvantage cancelled with an ally too; neither does not", () => {
  const sneaks = (o: Partial<AttackInput>, f: [number, number][]) => ok(resolveAttack(party(), stab(o), faces(...f))).result.damage!.parts.length === 2;
  assert.ok(sneaks({ ally: true }, [[15, 20], [2, 8], [1, 6], [1, 6], [1, 6]]), "an ally");
  assert.ok(!sneaks({ ally: true, mode: "disadvantage" }, [[15, 20], [18, 20], [2, 8]]), "an ally, but Disadvantage");
  assert.ok(sneaks({ ally: true, mode: "both" }, [[15, 20], [2, 8], [1, 6], [1, 6], [1, 6]]), "both cancel: the roll has neither");
  assert.ok(!sneaks({ mode: "both" }, [[15, 20], [2, 8]]), "both cancel, no ally: no Advantage");
  assert.ok(!sneaks({}, [[15, 20], [2, 8]]), "neither");
});

test("Sneak Attack needs a Finesse or Ranged weapon: a Shortbow yes, a Club or a spell no", () => {
  assert.equal(ok(resolveAttack(party(), stab({ attack: "Shortbow", mode: "advantage" }), faces([15, 20], [3, 20], [2, 6], [1, 6], [1, 6], [1, 6]))).result.damage!.parts.length, 2);
  assert.equal(ok(resolveAttack(party(), stab({ attack: "Club", mode: "advantage" }), faces([15, 20], [3, 20], [2, 4]))).result.damage!.parts.length, 1);
  assert.equal(ok(resolveAttack(party(), stab({ attack: "Fire Bolt", mode: "advantage" }), faces([15, 20], [3, 20], [2, 10]))).result.damage!.parts.length, 1);
});

test("Sneak Attack's dice double on a critical hit", () => {
  const r = ok(resolveAttack(party(), stab({ mode: "advantage" }), faces([20, 20], [3, 20], [1, 8], [1, 8], ...Array.from({ length: 6 }, (): [number, number] => [1, 6]))));
  assert.match(r.result.text, /Sneak Attack 6d6 = /);
});

test("Sneak Attack: once per turn, back on the next turn", () => {
  const a = ok(resolveAttack(party(), stab({ mode: "advantage" }), faces([15, 20], [3, 20], [2, 8], [1, 6], [1, 6], [1, 6])));
  const b = ok(resolveAttack(a.scene, stab({ mode: "advantage" }), faces([15, 20], [3, 20], [2, 8])));
  assert.equal(b.result.damage!.parts.length, 1, "spent this turn");
  const next = startTurn(b.scene, "vesh");
  c(next, "orc").hp = 15; // the first two hits left it at 2: the Rapier alone would drop it
  const c2 = ok(resolveAttack(next, stab({ mode: "advantage" }), faces([15, 20], [3, 20], [2, 8], [1, 6], [1, 6], [1, 6])));
  assert.equal(c2.result.damage!.parts.length, 2, "a new turn");
});

test("Sneak Attack on another creature's turn (an opportunity attack) is that turn's; Vesh's own turn has it back", () => {
  const s = startTurn(party(), "orc");
  const opp = ok(resolveAttack(s, stab({ mode: "advantage", reaction: true }), faces([15, 20], [3, 20], [2, 8], [1, 6], [1, 6], [1, 6])));
  assert.deepEqual(opp.scene.turn, { actor: "orc", tracked: true, sneak: ["vesh"] });
  delete c(opp.scene, "vesh").reacted; // a second reaction this turn (one a round is the rule: this stands in for a creature with two)
  assert.equal(ok(resolveAttack(opp.scene, stab({ mode: "advantage", reaction: true }), faces([15, 20], [3, 20], [2, 8]))).result.damage!.parts.length, 1, "not twice on the Orc's turn");
  assert.equal(ok(resolveAttack(startTurn(opp.scene, "vesh"), stab({ mode: "advantage" }), faces([15, 20], [3, 20], [2, 8], [1, 6], [1, 6], [1, 6]))).result.damage!.parts.length, 2);
});

test("a blow that drops the target with the weapon alone spends no Sneak Attack: it waits for the next hit", () => {
  const r = ok(resolveAttack(party(), stab({ target: "goblin", mode: "advantage" }), faces([15, 20], [3, 20], [8, 8])));
  assert.equal(r.result.dropped, true);
  assert.equal(r.scene.turn?.sneak, undefined);
  assert.equal(ok(resolveAttack(r.scene, stab({ mode: "advantage" }), faces([15, 20], [3, 20], [2, 8], [1, 6], [1, 6], [1, 6]))).result.damage!.parts.length, 2);
});

const hitZombie = (s = party(), f: [number, number][] = [[15, 20], [2, 8]]) => ok(resolveAttack(s, { attacker: "ada", attack: "Longsword", target: "zombie" }, faces(...f))).scene;

test("Divine Smite right after a melee hit: 2d8 radiant, +1d8 on an undead; 3d8 at level 2 on the Orc", () => {
  const r = ok(resolveSmite(hitZombie(), { caster: "ada", spell: "Divine Smite", level: 1 }, faces([1, 8], [2, 8], [3, 8])));
  assert.equal(r.result.text, "Divine Smite (level 1): 3d8 = [1, 2, 3] = 6 radiant (+1d8: undead). 6 dealt. Zombie 11/22 HP.");
  assert.equal(c(r.scene, "zombie").hp, 11);
  assert.equal(r.scene.turn?.smite, true);
  const orc = ok(resolveAttack(party(), { attacker: "ada", attack: "Longsword", target: "orc" }, faces([15, 20], [2, 8]))).scene;
  assert.equal(ok(resolveSmite(orc, { caster: "Ada", spell: "divine smite", level: 2 }, faces([1, 8], [1, 8], [1, 8]))).result.dice, "3d8");
});

test("a smite after a critical hit doubles its dice; the target's resistance applies", () => {
  const s = party();
  c(s, "orc").resist = ["radiant"];
  const crit = ok(resolveAttack(s, { attacker: "ada", attack: "Longsword", target: "orc" }, faces([20, 20], [1, 8], [1, 8]))).scene;
  const r = ok(resolveSmite(crit, { caster: "ada", spell: "Divine Smite", level: 1 }, faces([2, 8], [2, 8], [2, 8], [2, 8])));
  assert.equal(r.result.dice, "4d8");
  assert.deepEqual(r.result.damage, { amount: 8, dealt: 4 });
  assert.match(r.result.text, /4 dealt \(resisted: radiant\)/);
});

test("a smite is refused, nothing changed, unless the caster's last attack this turn was a melee hit on that target", () => {
  const smite = (s: Scene, o: object = {}) => resolveSmite(s, { caster: "ada", spell: "Divine Smite", level: 1, ...o }, faces());
  const miss = ok(resolveAttack(party(), { attacker: "ada", attack: "Longsword", target: "zombie" }, faces([1, 20]))).scene;
  assert.deepEqual(smite(miss), { error: "Divine Smite follows a melee weapon hit, right after it: Ada's last attack this turn wasn't one." });
  const bow = ok(resolveAttack(party(), { attacker: "ada", attack: "Longbow", target: "zombie" }, faces([15, 20], [2, 8]))).scene;
  assert.deepEqual(smite(bow), { error: "Divine Smite follows a melee weapon hit, right after it: Ada's last attack this turn wasn't one." });
  const thenMiss = ok(resolveAttack(hitZombie(), { attacker: "ada", attack: "Longsword", target: "zombie" }, faces([1, 20]))).scene;
  assert.ok("error" in smite(thenMiss), "a later miss: no longer right after the hit");
  assert.deepEqual(smite(hitZombie(), { target: "orc" }), { error: "Divine Smite strikes the creature just hit: Zombie." });
  const once = ok(resolveSmite(hitZombie(), { caster: "ada", spell: "Divine Smite", level: 1 }, faces([1, 8], [1, 8], [1, 8]))).scene;
  assert.deepEqual(smite(once), { error: "One smite a turn: it is a Bonus Action." });
  const dead = hitZombie(party(), [[15, 20], [8, 8]]);
  c(dead, "zombie").hp = 0;
  assert.deepEqual(smite(dead), { error: "Zombie is at 0 HP: no smite needed." });
  assert.deepEqual(smite(hitZombie(), { spell: "Shining Smite" }), { error: "Shining Smite takes a level 2 or higher slot." });
  assert.deepEqual(smite(hitZombie(), { spell: "Thunder Smite" }), { error: "Thunder Smite isn't a smite this tool knows: Divine Smite, Searing Smite, Shining Smite." });
  const off = ok(resolveAttack(startTurn(party(), "orc"), { attacker: "ada", attack: "Longsword", target: "zombie", reaction: true }, faces([15, 20], [2, 8]))).scene;
  assert.ok("error" in smite(off), "on the Orc's turn: a Bonus Action is Ada's own turn's");
});

test("C20: Searing Smite's lasting burn is the tools' to run: without the caster's DC it is refused, never promised", () => {
  assert.match(String((resolveSmite(hitZombie(), { caster: "ada", spell: "Searing Smite", level: 2 }, faces([1, 6], [1, 6])) as { error: string }).error), /needs the caster's spell save DC \(dc\)/);
  const r = ok(resolveSmite(hitZombie(), { caster: "ada", spell: "Searing Smite", level: 2, dc: 13 }, faces([1, 6], [1, 6])));
  assert.match(r.result.text, /^Searing Smite \(level 2\): 2d6 = \[1, 1\] = 2 fire\. 2 dealt\. Zombie 15\/22 HP\. Until the spell ends, at the start of each of its turns Zombie takes 2d6 Fire damage, then makes a Constitution saving throw; a success ends the spell\. \(The tools run it: DC 13\.\)$/);
});

test("Sneak Attack is not spent on a creature immune to the weapon's type, nor given twice on reactions with no turn in the scene", () => {
  const s = party();
  c(s, "orc").immune = ["piercing"];
  const imm = ok(resolveAttack(s, stab({ mode: "advantage" }), faces([15, 20], [3, 20], [2, 8])));
  assert.equal(imm.scene.turn?.sneak, undefined, "nothing would land");
  const once = ok(resolveAttack(party(), stab({ mode: "advantage", reaction: true }), faces([15, 20], [3, 20], [2, 8], [1, 6], [1, 6], [1, 6])));
  assert.equal(once.result.damage!.parts.length, 2);
  delete c(once.scene, "vesh").reacted; // a second reaction (one a round is the rule: this stands in for a creature with two)
  const again = ok(resolveAttack(once.scene, stab({ mode: "advantage", reaction: true }), faces([15, 20], [3, 20], [2, 8])));
  assert.equal(again.result.damage!.parts.length, 1, "the first reaction's use is kept");
});

test("the last hit carries what it dealt (a concentration save is one for the hit and its smite); Shining Smite says it is Concentration", () => {
  assert.deepEqual(hitZombie().turn?.lastHit, { by: "ada", on: "zombie", crit: false, dealt: 5 });
  const s = hitZombie();
  const r = ok(resolveSmite(s, { caster: "ada", spell: "Shining Smite", level: 2 }, faces([1, 6], [1, 6])));
  assert.match(r.result.text, /Until the spell ends \(Concentration, up to 1 minute\), Zombie sheds Bright Light/);
});

test("Cunning Strike: one Sneak Attack die fewer; Trip's DEX save or Prone; Poison's CON save, Poisoned with a repeat save; without Sneak Attack, a note", () => {
  const s = party();
  Object.assign(c(s, "vesh"), { checks: { dex: 4 }, prof: 3 });
  c(s, "orc").saves = { dex: 1, con: 3 };
  const trip = ok(resolveAttack(s, stab({ mode: "advantage", cunning: "trip" }), faces([15, 20], [3, 20], [2, 8], [1, 6], [1, 6], [5, 20])));
  assert.match(trip.result.text, /Sneak Attack 2d6 = \[1, 1\] = 2 piercing\./);
  assert.match(trip.result.text, /Cunning Strike \(Trip\): Orc DEX save 1d20\+1 = \[5\] \+ 1 = 6 vs DC 15: fail, Prone\.$/);
  assert.deepEqual(c(trip.scene, "orc").conditions, ["Prone"]);
  const poison = ok(resolveAttack(s, stab({ mode: "advantage", cunning: "poison" }), faces([15, 20], [3, 20], [2, 8], [1, 6], [1, 6], [5, 20])));
  assert.match(poison.result.text, /fail, Poisoned for 1 minute \(a CON save at the end of each of its turns ends it\)\.$/);
  assert.deepEqual(poison.scene.lasting?.[0], { name: "Cunning Strike (Poison)", by: "vesh", on: "orc", conditions: ["Poisoned"], repeat: { ability: "con", dc: 15 }, left: 9 });
  assert.match(ok(resolveAttack(s, stab({ cunning: "trip" }), faces([15, 20], [2, 8]))).result.text, /Cunning Strike not applied: it needs this hit's Sneak Attack, with at least the 1d6 it costs\.$/);
});
