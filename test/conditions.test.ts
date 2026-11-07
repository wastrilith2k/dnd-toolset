// Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0
// (https://creativecommons.org/licenses/by/4.0/legalcode).
import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveAttack } from "../src/attack.ts";
import { conditionSources } from "../src/conditions.ts";
import type { Combatant, Outcome, Scene } from "../src/types.ts";
import { faces, scene } from "./helpers.ts";

const ok = <R>(o: Outcome<R>) => { if ("error" in o) throw new Error(o.error); return o; };
const c = (s: Scene, id: string) => s.combatants.find((x) => x.id === id)!;
const who = (conditions: string[] = []): Combatant => ({ id: "x", name: "X", ac: 10, hp: 5, maxHp: 5, conditions });
const src = (by: string[], on: string[], ranged = false) => conditionSources(who(by), who(on), ranged);

test("each condition's Advantage and Disadvantage, on the attacker's rolls and on rolls against it", () => {
  assert.deepEqual(src(["Blinded"], []), { adv: [], dis: ["Blinded: Disadvantage"], crit: false });
  assert.deepEqual(src([], ["Blinded"]), { adv: ["Blinded target: Advantage"], dis: [], crit: false });
  assert.deepEqual(src(["Frightened"], []).dis, ["Frightened: Disadvantage"]);
  assert.deepEqual(src(["Invisible"], []).adv, ["Invisible: Advantage"]);
  assert.deepEqual(src([], ["Invisible"]).dis, ["Invisible target: Disadvantage"]);
  assert.deepEqual(src(["Poisoned"], []).dis, ["Poisoned: Disadvantage"]);
  assert.deepEqual(src(["Prone"], []).dis, ["Prone: Disadvantage"]);
  assert.deepEqual(src(["Restrained"], []).dis, ["Restrained: Disadvantage"]);
  assert.deepEqual(src([], ["Restrained"]).adv, ["Restrained target: Advantage"]);
  for (const k of ["Stunned", "Petrified"]) assert.deepEqual(src([], [k]), { adv: [`${k} target: Advantage`], dis: [], crit: false }, k);
});

test("a Prone target: Advantage within 5 ft (melee), Disadvantage at range", () => {
  assert.deepEqual(src([], ["Prone"]).adv, ["Prone target: Advantage"]);
  assert.deepEqual(src([], ["Prone"], true), { adv: [], dis: ["Prone target, at range: Disadvantage"], crit: false });
});

test("a Paralyzed or Unconscious target: Advantage, and a melee hit is a crit (not a ranged one); Unconscious includes Prone", () => {
  assert.deepEqual(src([], ["Paralyzed"]), { adv: ["Paralyzed target: Advantage"], dis: [], crit: true });
  assert.deepEqual(src([], ["unconscious"]), { adv: ["Unconscious target: Advantage", "Prone target: Advantage"], dis: [], crit: true });
  for (const k of ["Paralyzed", "unconscious"]) assert.equal(src([], [k], true).crit, false, `${k} at range`);
  assert.deepEqual(src([], ["Unconscious"], true), { adv: ["Unconscious target: Advantage"], dis: ["Prone target, at range: Disadvantage"], crit: false }, "they cancel at range");
});

test("an attacker who can't act: Incapacitated, Paralyzed, Petrified, Stunned, Unconscious", () => {
  for (const k of ["Incapacitated", "Paralyzed", "Petrified", "Stunned", "UNCONSCIOUS"]) assert.match(src([k], []).refuse ?? "", /^X is \w+: it can't attack\.$/, k);
});

test("through the attack: the Prone Orc's Advantage, the roll and its note; a Poisoned attacker and a Prone target cancel", () => {
  const s = scene();
  c(s, "orc").conditions = ["prone"];
  const r = ok(resolveAttack(s, { attacker: "pc", attack: "Rapier", target: "orc" }, faces([3, 20], [16, 20], [2, 8])));
  assert.deepEqual(r.result.d20, [3, 16]);
  assert.match(r.result.text, /^Hit: 21 vs AC 13 \(Prone target: Advantage\)\./);
  c(s, "pc").conditions = ["Poisoned"];
  const both = ok(resolveAttack(s, { attacker: "pc", attack: "Rapier", target: "orc" }, faces([15, 20], [2, 8])));
  assert.equal(both.result.d20.length, 1);
  assert.match(both.result.text, /\(Prone target: Advantage; Poisoned: Disadvantage; Advantage and Disadvantage cancel\)/);
});

test("the model's own Advantage for the same Prone doesn't stack: still one Advantage", () => {
  const s = scene();
  c(s, "orc").conditions = ["Prone"];
  assert.equal(ok(resolveAttack(s, { attacker: "pc", attack: "Rapier", target: "orc", mode: "advantage" }, faces([3, 20], [16, 20], [2, 8]))).result.d20.length, 2);
});

test("a melee hit on an Unconscious creature is a crit (dice doubled); an Unconscious attacker is refused, nothing changed", () => {
  const s = scene();
  c(s, "orc").conditions = ["Unconscious"];
  const r = ok(resolveAttack(s, { attacker: "pc", attack: "Rapier", target: "orc" }, faces([5, 20], [12, 20], [1, 8], [1, 8])));
  assert.equal(r.result.crit, true);
  assert.match(r.result.text, /^Critical hit: 17 vs AC 13 \(Unconscious target: Advantage; Prone target: Advantage\)\. Damage: Rapier 2d8\+3/);
  const ranged = ok(resolveAttack(s, { attacker: "pc", attack: "Eldritch Blast", target: "orc" }, faces([5, 20], [12, 20], [3, 10])));
  assert.equal(ranged.result.crit, false, "a beam isn't within 5 ft");
  const t = scene();
  c(t, "pc").conditions = ["Unconscious"];
  const before = structuredClone(t);
  assert.deepEqual(resolveAttack(t, { attacker: "pc", attack: "Rapier", target: "orc" }, faces()), { error: "Tomas is Unconscious: it can't attack." });
  assert.deepEqual(t, before);
});

test("Exhaustion: -2 per level on the attack roll", () => {
  const s = scene();
  c(s, "pc").exhaustion = 2;
  const r = ok(resolveAttack(s, { attacker: "pc", attack: "Rapier", target: "orc" }, faces([10, 20])));
  assert.equal(r.result.total, 11);
  assert.match(r.result.text, /\(1d20\+1 = \[10\] \+ 1 = 11; Exhaustion 2: -4\)/);
});
