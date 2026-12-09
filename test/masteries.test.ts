// Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0
// (https://creativecommons.org/licenses/by/4.0/legalcode).
import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveAttack } from "../src/attack.ts";
import type { AttackInput } from "../src/attack.ts";
import { startTurn } from "../src/scene.ts";
import type { Attack, Mastery, Outcome, Scene } from "../src/types.ts";
import { faces, scene } from "./helpers.ts";

const ok = <R>(o: Outcome<R>) => { if ("error" in o) throw new Error(o.error); return o; };
const c = (s: Scene, id: string) => s.combatants.find((x) => x.id === id)!;
const W = (name: string, mastery: Mastery | undefined, dice: string, type = "slashing"): Attack => ({ name, toHit: 5, damage: [{ dice, type }], mod: 3, ...(mastery ? { mastery } : {}) });
/** the scene plus Brann (one weapon per mastery, +5 to hit, mod 3, prof 2); the Orc gets CON +3 and a Greataxe */
const fight = (): Scene => {
  const s = scene();
  s.combatants.push({ id: "brann", name: "Brann", ac: 16, hp: 40, maxHp: 40, prof: 2, attacks: [
    W("Greatsword", "Graze", "2d6+3"), W("Rapier", "Vex", "1d8+3", "piercing"), W("Mace", "Sap", "1d6+3", "bludgeoning"), W("Whip", "Slow", "1d4+3"),
    W("Warhammer", "Push", "1d8+3", "bludgeoning"), W("Maul", "Topple", "2d6+3", "bludgeoning"), W("Greataxe", "Cleave", "1d12+3"), W("Club", undefined, "1d4+3", "bludgeoning"),
  ] });
  Object.assign(c(s, "orc"), { saves: { con: 3 }, attacks: [{ name: "Greataxe", toHit: 5, damage: [{ dice: "1d12+3", type: "slashing" }] }] });
  return s;
};
const at = (attack: string, target = "orc", o: Partial<AttackInput> = {}): AttackInput => ({ attacker: "brann", attack, target, ...o });

test("Graze: a miss deals mod of the weapon's type, through resistance; a natural 1 too; nothing with mod 0", () => {
  const g = ok(resolveAttack(fight(), at("Greatsword"), faces([5, 20]))).result;
  assert.equal(g.hit, false);
  assert.equal(g.text, "Miss: 10 vs AC 13 (1d20+5 = [5] + 5 = 10). Graze: 3 slashing. 3 dealt. Orc 12/15 HP.");
  assert.deepEqual(g.damage, { parts: [{ type: "slashing", amount: 3 }], dealt: 3 });
  assert.equal(g.hp, 12);
  const r = fight();
  c(r, "orc").resist = ["slashing"];
  assert.match(ok(resolveAttack(r, at("Greatsword"), faces([1, 20]))).result.text, /Graze: 3 slashing\. 1 dealt \(resisted: slashing\)\. Orc 14\/15 HP\.$/);
  for (const mod of [0, -1]) {
    const z = fight();
    c(z, "brann").attacks![0]!.mod = mod;
    const none = ok(resolveAttack(z, at("Greatsword"), faces([5, 20]))).result;
    assert.equal(none.text, "Miss: 10 vs AC 13 (1d20+5 = [5] + 5 = 10).", `mod ${mod}`);
    assert.equal(none.damage, undefined);
  }
});

test("Vex: a damaging hit gives the next attack roll on that target Advantage, spent by it; another target none; gone after the end of Brann's next turn", () => {
  const a = ok(resolveAttack(fight(), at("Rapier"), faces([15, 20], [2, 8])));
  assert.match(a.result.text, /Orc 10\/15 HP\. Vex: Brann's next attack roll on Orc has Advantage \(until the end of Brann's next turn\)\.$/);
  assert.deepEqual(a.scene.effects, [{ mastery: "Vex", by: "brann", on: "orc", left: 1 }]);
  const other = ok(resolveAttack(a.scene, at("Club", "goblin"), faces([15, 20], [1, 4])));
  assert.equal(other.result.d20.length, 1, "Vex is on the Orc only");
  const b = ok(resolveAttack(other.scene, at("Club"), faces([3, 20], [18, 20], [1, 4])));
  assert.deepEqual(b.result.d20, [3, 18]);
  assert.match(b.result.text, /^Hit: 23 vs AC 13 \(Vex: Advantage\)\./);
  assert.deepEqual(b.scene.effects, [], "spent");
  let s = a.scene;
  for (const who of ["orc", "brann", "orc"]) s = startTurn(s, who);
  assert.equal(s.effects!.length, 1, "through Brann's next turn");
  assert.deepEqual(startTurn(s, "brann").effects, [], "gone after it");
  const im = fight();
  c(im, "orc").immune = ["piercing"];
  assert.equal(ok(resolveAttack(im, at("Rapier"), faces([15, 20], [2, 8]))).scene.effects, undefined, "no damage, no Vex");
});

test("Sap: the target's next attack roll has Disadvantage, spent by it; gone at Brann's next turn", () => {
  const a = ok(resolveAttack(fight(), at("Mace"), faces([15, 20], [2, 6])));
  assert.match(a.result.text, /Sap: Orc's next attack roll has Disadvantage \(until the start of Brann's next turn\)\.$/);
  const back = { attacker: "orc", attack: "Greataxe", target: "brann" };
  const b = ok(resolveAttack(a.scene, back, faces([18, 20], [3, 20])));
  assert.equal(b.result.text, "Miss: 8 vs AC 16 (1d20+5 dis = [18, 3] keep 3 + 5 = 8; Sap: Disadvantage).");
  assert.deepEqual(b.scene.effects, []);
  assert.equal(ok(resolveAttack(b.scene, back, faces([3, 20]))).result.d20.length, 1, "spent");
  assert.deepEqual(startTurn(a.scene, "brann").effects, [], "gone at Brann's next turn");
});

test("Vex and Sap cancel: a straight roll, both spent", () => {
  const s = fight();
  s.turn = { actor: "brann" };
  s.effects = [{ mastery: "Vex", by: "brann", on: "orc", left: 1 }, { mastery: "Sap", by: "orc", on: "brann", left: 0 }];
  const r = ok(resolveAttack(s, at("Club"), faces([15, 20], [1, 4])));
  assert.equal(r.result.d20.length, 1);
  assert.match(r.result.text, /^Hit: 20 vs AC 13 \(Vex: Advantage; Sap: Disadvantage; Advantage and Disadvantage cancel\)\./);
  assert.deepEqual(r.scene.effects, []);
});

test("Slow: recorded until Brann's next turn; one per creature; none when no damage lands", () => {
  const a = ok(resolveAttack(fight(), at("Whip"), faces([15, 20], [1, 4])));
  assert.match(a.result.text, /Slow: Orc's Speed is 10 ft lower until the start of Brann's next turn\.$/);
  const b = ok(resolveAttack(a.scene, at("Whip"), faces([15, 20], [1, 4])));
  assert.deepEqual(b.scene.effects, [{ mastery: "Slow", by: "brann", on: "orc", left: 0 }], "never more than 10 ft");
  assert.deepEqual(startTurn(b.scene, "brann").effects, []);
  const im = fight();
  c(im, "orc").immune = ["slashing"];
  assert.doesNotMatch(ok(resolveAttack(im, at("Whip"), faces([15, 20], [1, 4]))).result.text, /Slow/);
  const two = fight();
  c(two, "pc").attacks!.push(W("Whip", "Slow", "1d4+3"));
  const x = ok(resolveAttack(ok(resolveAttack(two, at("Whip"), faces([15, 20], [1, 4]))).scene, { attacker: "pc", attack: "Whip", target: "orc" }, faces([15, 20], [1, 4])));
  assert.deepEqual(x.scene.effects, [{ mastery: "Slow", by: "pc", on: "orc", left: 0 }], "one Slow per creature, whoever slowed it");
});

test("Topple: CON save vs 8 + mod + prof; Prone on a failure, not on a success", () => {
  const a = ok(resolveAttack(fight(), at("Maul"), faces([15, 20], [1, 6], [1, 6], [5, 20])));
  assert.match(a.result.text, /Orc 10\/15 HP\. Topple: Orc CON save 1d20\+3 = \[5\] \+ 3 = 8 vs DC 13: fail, Prone\.$/);
  assert.deepEqual(c(a.scene, "orc").conditions, ["Prone"]);
  const b = ok(resolveAttack(fight(), at("Maul"), faces([15, 20], [1, 6], [1, 6], [10, 20])));
  assert.match(b.result.text, /vs DC 13: success\.$/);
  assert.equal(c(b.scene, "orc").conditions, undefined);
  const s = fight();
  c(s, "orc").saves = { dex: 1 };
  assert.match(ok(resolveAttack(s, at("Maul"), faces([15, 20], [1, 6], [1, 6]))).result.text, /Topple not applied: Orc has no CON save in the scene\.$/, "no save rolled");
});

test("Topple: immune or already Prone, no save rolled", () => {
  const s = fight();
  c(s, "orc").immune = ["Prone"];
  assert.match(ok(resolveAttack(s, at("Maul"), faces([15, 20], [1, 6], [1, 6]))).result.text, /Topple: Orc can't be knocked Prone \(immune\)\.$/);
  const p = fight();
  c(p, "orc").conditions = ["prone"];
  assert.match(ok(resolveAttack(p, at("Maul"), faces([15, 20], [3, 20], [1, 6], [1, 6]))).result.text, /Topple: Orc is already Prone\.$/, "the Prone Orc: Advantage, two d20s");
});

test("Push: up to 10 ft if Large or smaller; a Huge target is too big; an unknown size says so", () => {
  const hit = (s: Scene) => ok(resolveAttack(s, at("Warhammer"), faces([15, 20], [1, 8]))).result.text;
  assert.match(hit(fight()), /Push: Brann can push Orc up to 10 ft straight away if it is Large or smaller\.$/);
  const m = fight();
  c(m, "orc").size = "Medium";
  assert.match(hit(m), /Push: Brann can push Orc up to 10 ft straight away\.$/);
  const h = fight();
  c(h, "orc").size = "Huge";
  assert.match(hit(h), /Push: Orc is Huge: too big to push\.$/);
});

test("Cleave: a hit offers it; cleave: true on a second creature drops a positive mod, once per turn", () => {
  const a = ok(resolveAttack(fight(), at("Greataxe", "goblin"), faces([15, 20], [2, 12])));
  assert.match(a.result.text, /Goblin 2\/7 HP\. Cleave: Brann can make one more Greataxe attack roll on a second creature within 5 ft of Goblin \(attack with cleave: true\)\.$/);
  assert.deepEqual(a.scene.turn?.cleave, { from: ["goblin"], attack: "Greataxe" });
  assert.deepEqual(resolveAttack(a.scene, at("Greataxe", "goblin", { cleave: true }), faces()), { error: "Cleave's attack is on a second creature, not Goblin." });
  assert.deepEqual(resolveAttack(a.scene, at("Club", "orc", { cleave: true }), faces()), { error: "Cleave's attack is with the Greataxe." });
  const b = ok(resolveAttack(a.scene, at("Greataxe", "orc", { cleave: true }), faces([15, 20], [4, 12])));
  assert.match(b.result.text, /Damage: Greataxe 1d12 = \[4\] = 4 slashing\. 4 dealt\. Orc 11\/15 HP\.$/);
  assert.equal(b.scene.turn?.cleave, "used");
  assert.deepEqual(resolveAttack(b.scene, at("Greataxe", "orc", { cleave: true }), faces()), { error: "Cleave is used this turn." });
  assert.doesNotMatch(ok(resolveAttack(b.scene, at("Greataxe"), faces([15, 20], [4, 12]))).result.text, /Cleave/, "once per turn");
});

test("Cleave keeps a negative mod; after hits on two creatures, either can take it", () => {
  const s = fight();
  Object.assign(c(s, "brann").attacks!.find((a) => a.name === "Greataxe")!, { mod: -1, damage: [{ dice: "1d12-1", type: "slashing" }] });
  const a = ok(resolveAttack(s, at("Greataxe", "goblin"), faces([15, 20], [2, 12])));
  assert.match(ok(resolveAttack(a.scene, at("Greataxe", "orc", { cleave: true }), faces([15, 20], [4, 12]))).result.text, /Greataxe 1d12-1 = \[4\] - 1 = 3 slashing/);
  let t = ok(resolveAttack(fight(), at("Greataxe", "goblin"), faces([15, 20], [1, 12]))).scene;
  t = ok(resolveAttack(t, at("Greataxe", "orc"), faces([15, 20], [1, 12]))).scene; // Extra Attack
  assert.deepEqual(t.turn?.cleave, { from: ["goblin", "orc"], attack: "Greataxe" });
  assert.equal(ok(resolveAttack(t, at("Greataxe", "orc", { cleave: true }), faces([15, 20], [1, 12]))).result.hit, true, "the Orc is second to the Goblin");
});

test("Cleave: refused with no hit first, and not offered on a miss", () => {
  assert.deepEqual(resolveAttack(fight(), at("Greataxe", "orc", { cleave: true }), faces()),
    { error: "No Cleave attack to make: it follows a hit with a Cleave weapon on Brann's turn." });
  assert.equal(ok(resolveAttack(fight(), at("Greataxe", "goblin"), faces([3, 20]))).scene.turn?.cleave, undefined);
});

test("a dropping hit: no on-hit mastery, Cleave still offered", () => {
  assert.match(ok(resolveAttack(fight(), at("Maul", "goblin"), faces([15, 20], [6, 6], [6, 6]))).result.text, /Goblin 0\/7 HP, down\.$/, "no Topple save");
  assert.equal(ok(resolveAttack(fight(), at("Rapier", "goblin"), faces([15, 20], [8, 8]))).scene.effects, undefined, "no Vex");
  assert.match(ok(resolveAttack(fight(), at("Greataxe", "goblin"), faces([15, 20], [12, 12]))).result.text, /Goblin 0\/7 HP, down\. Cleave: /);
});

test("a reaction attack keeps the turn: the actor's turn and Brann's Sap stay", () => {
  const s = fight();
  s.turn = { actor: "orc", beams: { "Eldritch Blast": 1 }, cleave: "used" };
  s.effects = [{ mastery: "Sap", by: "brann", on: "orc", left: 0 }];
  const r = ok(resolveAttack(s, at("Club", "orc", { reaction: true }), faces([15, 20], [1, 4])));
  assert.deepEqual(r.scene.turn, s.turn);
  assert.deepEqual(r.scene.effects, s.effects);
  assert.doesNotMatch(ok(resolveAttack(s, at("Greataxe", "orc", { reaction: true }), faces([15, 20], [1, 12]))).result.text, /Cleave/, "no Cleave off Brann's turn");
  assert.deepEqual(ok(resolveAttack(s, at("Club"), faces([15, 20], [1, 4]))).scene.effects, [], "without reaction: Brann's turn starts, the Sap ends");
});

test("missing mod or prof: the attack resolves, the mastery skipped, said so", () => {
  const s = fight();
  for (const a of c(s, "brann").attacks!) delete a.mod;
  assert.match(ok(resolveAttack(s, at("Greatsword"), faces([5, 20]))).result.text, /^Miss: 10 vs AC 13 \(.*\)\. Graze not applied: Greatsword has no mod in the scene\.$/);
  assert.match(ok(resolveAttack(s, at("Maul"), faces([15, 20], [1, 6], [1, 6]))).result.text, /Topple not applied: Maul has no mod in the scene\.$/);
  assert.match(ok(resolveAttack(s, at("Greataxe"), faces([15, 20], [1, 12]))).result.text, /Cleave not applied: Greataxe has no mod in the scene\.$/);
  const p = fight();
  delete c(p, "brann").prof;
  assert.match(ok(resolveAttack(p, at("Maul"), faces([15, 20], [1, 6], [1, 6]))).result.text, /Topple not applied: Brann has no prof in the scene\.$/);
});

test("reaction on the attacker's own turn is that turn's attack: the beams are still counted", () => {
  let s = startTurn(fight(), "pc");
  const eb = { attacker: "pc", attack: "Eldritch Blast", target: "orc", reaction: true };
  for (let i = 0; i < 2; i++) s = ok(resolveAttack(s, eb, faces([3, 20]))).scene;
  assert.deepEqual(resolveAttack(s, eb, faces([3, 20])), { error: "No beams left this turn (Eldritch Blast: 2 of 2 used)." });
});

test("a turn the app started: another's attack is off-turn (C28: said with reaction), so Brann's Cleave and Sap stay; no beam attack off-turn", () => {
  let s = startTurn(fight(), "brann");
  c(s, "brann").attacksPerAction = 3; // (C20) the three attacks below are the sheet's to give
  c(s, "goblin").attacks = [{ name: "Scimitar", toHit: 4, damage: [{ dice: "1d6+2", type: "slashing" }] }];
  s = ok(resolveAttack(s, at("Mace"), faces([15, 20], [2, 6]))).scene;
  s = ok(resolveAttack(s, at("Greataxe", "goblin"), faces([15, 20], [1, 12]))).scene;
  s = ok(resolveAttack(s, at("Greataxe", "orc", { cleave: true }), faces([15, 20], [1, 12]))).scene;
  const turn = structuredClone(s.turn), effects = structuredClone(s.effects);
  s = ok(resolveAttack(s, { attacker: "goblin", attack: "Scimitar", target: "brann", reaction: true }, faces([3, 20]))).scene; // its opportunity attack
  assert.deepEqual(s.turn, turn);
  assert.deepEqual(s.effects, effects);
  assert.doesNotMatch(ok(resolveAttack(s, at("Greataxe"), faces([15, 20], [1, 12]))).result.text, /Cleave/, "still used");
  assert.match((resolveAttack(s, { attacker: "pc", attack: "Eldritch Blast", target: "orc", reaction: true }, faces()) as { error: string }).error, /one melee attack with a weapon or an Unarmed Strike: Eldritch Blast is a spell attack/);
});

test("mode both: the model's own Advantage and Disadvantage cancel, whatever Vex adds; Vex is spent", () => {
  const s = fight();
  s.turn = { actor: "brann" };
  s.effects = [{ mastery: "Vex", by: "brann", on: "orc", left: 1 }];
  const r = ok(resolveAttack(s, at("Club", "orc", { mode: "both" }), faces([15, 20], [1, 4])));
  assert.equal(r.result.d20.length, 1);
  assert.deepEqual(r.scene.effects, []);
  s.effects = [{ mastery: "Sap", by: "orc", on: "brann", left: 0 }];
  assert.equal(ok(resolveAttack(s, at("Club", "orc", { mode: "both" }), faces([15, 20], [1, 4]))).result.d20.length, 1, "Sap too");
});

test("a mastery on a spell attack is ignored: a missed beam deals no Graze", () => {
  const s = fight();
  Object.assign(c(s, "pc").attacks![0]!, { mastery: "Graze", mod: 3 });
  const r = ok(resolveAttack(s, { attacker: "pc", attack: "Eldritch Blast", target: "orc" }, faces([3, 20]))).result;
  assert.equal(r.damage, undefined);
  assert.equal(r.hp, 15);
});

test("offhand: the Light weapon's extra attack adds no positive ability modifier to its damage; a negative one stays", () => {
  const r = ok(resolveAttack(fight(), at("Club", "orc", { offhand: true }), faces([15, 20], [2, 4])));
  assert.match(r.result.text, /Damage: Club 1d4 = \[2\] = 2 bludgeoning\. 2 dealt\./);
  const s = fight();
  Object.assign(c(s, "brann").attacks!.find((a) => a.name === "Club")!, { mod: -1, damage: [{ dice: "1d4-1", type: "bludgeoning" }] });
  assert.match(ok(resolveAttack(s, at("Club", "orc", { offhand: true }), faces([15, 20], [2, 4]))).result.text, /Club 1d4-1 = \[2\] - 1 = 1 bludgeoning/);
});
