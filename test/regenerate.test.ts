// Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0
// (https://creativecommons.org/licenses/by/4.0/legalcode).
import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveAttack } from "../src/attack.ts";
import { resolveDamage } from "../src/direct.ts";
import { resolveEffect } from "../src/lasting.ts";
import { nextTurn } from "../src/turns.ts";
import type { Outcome, Scene } from "../src/types.ts";
import { faces, scene } from "./helpers.ts";

const ok = <R>(o: Outcome<R>) => { if ("error" in o) throw new Error(o.error); return o; };
const c = (s: Scene, id: string) => s.combatants.find((x) => x.id === id)!;
/** the Orc as a Troll: 15 HP back each turn, acid and fire stop it, it works at 0 HP */
const troll = (): Scene => {
  const s = scene();
  Object.assign(c(s, "orc"), { name: "Troll", hp: 20, maxHp: 84, regenerate: { hp: 15, stop: ["acid", "fire"], zero: true } });
  return s;
};
const hit = (s: Scene, dice: string, type: string) => ok(resolveDamage(s, { targets: ["Troll"], damage: [{ dice, type }] }));

test("Regeneration: a Troll dropped to 0 stays in the fight and comes back up at the start of its turn", () => {
  const down = hit(troll(), "20", "slashing");
  assert.match(down.result.text, /Troll 0\/84 HP, down\. It regenerates at the start of its turn unless it takes acid or fire damage first, else it dies then\./);
  assert.deepEqual(c(down.scene, "orc").conditions, ["Unconscious"]); // it can't act at 0 HP
  assert.equal(ok(resolveAttack(down.scene, { attacker: "Tomas", attack: "Rapier", target: "Troll" }, faces([1, 20], [1, 20]))).result.hit, false); // still a target
  const up = ok(nextTurn(down.scene, "orc", faces()));
  assert.match(up.result.text, /Regeneration: Troll regains 15 HP: 15\/84, and wakes \(Prone\)\./);
  assert.deepEqual(c(up.scene, "orc").conditions, ["Prone"]);
});

test("Regeneration: acid or fire switches it off on the next turn; a Troll at 0 then dies; up, it skips one turn's HP", () => {
  const burnt = hit(hit(troll(), "20", "slashing").scene, "3", "fire");
  const dead = ok(nextTurn(burnt.scene, "orc", faces()));
  assert.match(dead.result.text, /Troll doesn't regenerate at 0 HP \(it took acid or fire damage\): it dies\./);
  assert.equal(c(dead.scene, "orc").dead, true);
  const singed = hit(troll(), "5", "fire");
  const t1 = ok(nextTurn(singed.scene, "orc", faces()));
  assert.match(t1.result.text, /Troll's Regeneration doesn't work this turn \(it took acid or fire damage\)\./);
  assert.equal(c(t1.scene, "orc").hp, 15);
  assert.equal(c(ok(nextTurn(ok(nextTurn(t1.scene, "pc", faces())).scene, "orc", faces())).scene, "orc").hp, 30);
});

test("Regeneration without zero (an Oni) needs 1 HP; Protection from Evil and Good: Disadvantage for a fiend's attack, not a humanoid's", () => {
  const s = scene();
  Object.assign(c(s, "orc"), { hp: 5, regenerate: { hp: 10 } });
  assert.equal(c(ok(nextTurn(s, "orc", faces())).scene, "orc").hp, 15);
  const out = hit({ ...s, combatants: s.combatants.map((x) => (x.id === "orc" ? { ...x, name: "Troll" } : x)) }, "5", "slashing");
  assert.equal(c(out.scene, "orc").hp, 0);
  assert.doesNotMatch(ok(nextTurn(out.scene, "pc", faces())).result.text, /Regeneration/);
  const p = scene();
  Object.assign(c(p, "orc"), { type: "fiend", attacks: [{ name: "Claw", toHit: 4, damage: [{ dice: "1d6", type: "slashing" }] }] });
  c(p, "goblin").attacks = [{ name: "Claw", toHit: 4, damage: [{ dice: "1d6", type: "slashing" }] }];
  const warded = ok(resolveEffect(p, { caster: "Tomas", name: "Protection from Evil and Good" })).scene;
  const fiend = ok(resolveAttack(warded, { attacker: "Orc", attack: "Claw", target: "Tomas" }, faces([18, 20], [2, 20])));
  assert.deepEqual(fiend.result.d20, [18, 2]);
  assert.match(fiend.result.text, /Protection from Evil and Good target: Disadvantage/);
  assert.equal(ok(resolveAttack(warded, { attacker: "Goblin", attack: "Claw", target: "Tomas" }, faces([2, 20]))).result.d20.length, 1);
});

test("review: Chill Touch stops Regeneration; startTurn regenerates too; fire that drops it says it will die; healing reaches it at 0 HP", async () => {
  const { startTurn } = await import("../src/scene.ts");
  const { resolveHeal } = await import("../src/heal.ts");
  const s = troll();
  s.lasting = [{ name: "Chill Touch", by: "pc", on: "orc", left: 0, endOf: true, noHeal: true }];
  const t = ok(nextTurn(s, "orc", faces()));
  assert.equal(c(t.scene, "orc").hp, 20);
  assert.match(t.result.text, /Troll's Regeneration doesn't work this turn \(Chill Touch: it can't regain HP\)\./);
  const down = hit(troll(), "20", "slashing").scene;
  assert.equal(c(startTurn(down, "orc"), "orc").hp, 15);
  const fire = hit(troll(), "20", "fire");
  assert.match(fire.result.text, /Its Regeneration is off: it dies at the start of its turn unless healed first\./);
  const healed = ok(resolveHeal(fire.scene, { targets: ["Troll"], amount: 5 }));
  assert.deepEqual([c(healed.scene, "orc").hp, c(healed.scene, "orc").conditions], [5, ["Prone"]]);
});
