// Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0
// (https://creativecommons.org/licenses/by/4.0/legalcode).
import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveAttack } from "../src/attack.ts";
import { resolveDamage } from "../src/direct.ts";
import { resolvePending } from "../src/pending.ts";
import { resolveSave } from "../src/saves.ts";
import { startTurn } from "../src/scene.ts";
import { nextTurn } from "../src/turns.ts";
import type { Outcome, Scene } from "../src/types.ts";
import { faces, scene } from "./helpers.ts";

const ok = <R>(o: Outcome<R>) => { if ("error" in o) throw new Error(o.error); return o; };
const c = (s: Scene, id: string) => s.combatants.find((x) => x.id === id)!;
/** Tomas (saves), the Goblin with a Scimitar, a Dragon (2 legendary actions, a Claw, Fire Breath Recharge 5-6) */
const lair = (): Scene => {
  const s = scene();
  c(s, "pc").saves = { str: 0, dex: 3, con: 1, int: 2, wis: 1, cha: 5 };
  Object.assign(c(s, "goblin"), { saves: { wis: -1, con: 0, dex: 2 }, type: "undead", attacks: [{ name: "Scimitar", toHit: 4, damage: [{ dice: "1d6+2", type: "slashing" }] }] });
  s.combatants.push({ id: "dragon", name: "Dragon", ac: 18, hp: 100, maxHp: 100, legendaryActions: 2, recharge: [{ name: "Fire Breath", min: 5 }],
    attacks: [{ name: "Claw", toHit: 7, damage: [{ dice: "2d6+4", type: "slashing" }] }, { name: "Fire Breath", toHit: 0, damage: [] }] });
  return s;
};
const oa = { attacker: "goblin", attack: "Scimitar", target: "pc" };

test("reactions: an opportunity attack spends it, a second is refused, it comes back at the start of the creature's turn", () => {
  const s = startTurn(lair(), "pc");
  const first = ok(resolveAttack(s, { ...oa, reaction: true }, faces([2, 20]))); // (C28) off its turn the call says reaction
  assert.equal(c(first.scene, "goblin").reacted, true);
  assert.match(first.result.text, /Goblin's reaction is spent\.$/);
  assert.deepEqual(resolveAttack(first.scene, { ...oa, reaction: true }, faces()), { error: "Goblin has used its reaction this round: no attack off its turn until its next turn." });
  assert.equal(c(startTurn(first.scene, "goblin"), "goblin").reacted, undefined);
});

test("reactions: Shield and Uncanny Dodge on a held hit spend the target's; with it spent the hit lands as it is", () => {
  const two = lair();
  c(two, "goblin").attacksPerAction = 2; // (C20) a second attack on its turn is its sheet's to give
  const held = ok(resolveAttack(startTurn(two, "goblin"), { ...oa, hold: true }, faces([13, 20], [3, 6]))).scene;
  const r = ok(resolvePending(held, { kind: "halve" }, faces()));
  assert.equal(c(r.scene, "pc").reacted, true);
  const again = ok(resolveAttack(r.scene, { ...oa, hold: true }, faces([13, 20], [3, 6]))).scene;
  assert.ok("error" in resolvePending(again, { kind: "halve" }, faces()));
  assert.equal(c(ok(resolvePending(again, { kind: "none" }, faces())).scene, "pc").hp, 30 - 2 - 5);
});

test("legendary actions: an attack off the Dragon's turn spends them, not its reaction; refused past its count; back at its turn", () => {
  const s = startTurn(lair(), "pc");
  const claw = { attacker: "dragon", attack: "Claw", target: "pc", legendaryAction: true };
  const one = ok(resolveAttack(s, claw, faces([2, 20])));
  assert.deepEqual([c(one.scene, "dragon").legendarySpent, c(one.scene, "dragon").reacted], [1, undefined]);
  assert.match(one.result.text, /Legendary action: 1 of 2 spent this round\.$/);
  assert.deepEqual(resolveAttack(one.scene, claw, faces()), { error: "Dragon has taken a legendary action after this turn already: one after each other creature's turn." });
  const two = ok(resolveAttack(startTurn(one.scene, "goblin"), claw, faces([2, 20])));
  assert.deepEqual(resolveAttack(startTurn(two.scene, "pc"), claw, faces()), { error: "Dragon has no legendary action left this round: they come back at the start of its turn." });
  assert.deepEqual(resolveAttack(startTurn(lair(), "dragon"), claw, faces()), { error: "A legendary action comes at the end of another creature's turn, not Dragon's own." });
  assert.deepEqual(resolveAttack(s, { ...oa, legendaryAction: true }, faces()), { error: "Goblin has no legendary actions." });
  assert.equal(c(startTurn(one.scene, "dragon"), "dragon").legendarySpent, undefined);
});

test("recharge: Fire Breath through save spends it and refuses it until a 5+ on the d6 at the start of the Dragon's turn", () => {
  const breath = { targets: ["Tomas"], ability: "dex" as const, dc: 15, by: "Dragon", source: "fire breath", damage: [{ dice: "10", type: "fire" }] };
  const used = ok(resolveSave(startTurn(lair(), "dragon"), breath, faces([2, 20]))).scene;
  assert.equal(c(used, "dragon").recharge?.[0]?.spent, true);
  assert.deepEqual(resolveSave(used, breath, faces()), { error: "Fire Breath hasn't recharged: it comes back on a 5+ on the d6 at the start of Dragon's turn." });
  // (C26 review) another creature's turn comes between two of the Dragon's: a turn named again for its own creature is refused
  const between = (x: typeof used) => ok(nextTurn(x, "pc", faces())).scene;
  const no = ok(nextTurn(between(used), "dragon", faces([4, 6])));
  assert.equal(no.result.text, "Dragon's turn. Fire Breath: recharge 1d6 = [4] = 4, not back (it needs 5+).");
  const yes = ok(nextTurn(between(no.scene), "dragon", faces([5, 6])));
  assert.equal(yes.result.text, "Dragon's turn. Fire Breath: recharge 1d6 = [5] = 5, back.");
  assert.equal(c(yes.scene, "dragon").recharge?.[0]?.spent, undefined);
});

test("Pack Tactics: Advantage with an ally next to the target", () => {
  const s = lair();
  c(s, "goblin").traits = ["Pack Tactics"];
  const r = ok(resolveAttack(s, { ...oa, ally: true }, faces([3, 20], [12, 20], [1, 6])));
  assert.deepEqual(r.result.d20, [3, 12]);
  assert.match(r.result.text, /Pack Tactics: Advantage/);
});

test("timed save effects: Stunning Strike until the start of the Monk's next turn; Turn Undead for 10 rounds, ended by damage", () => {
  const cleric = lair(); c(cleric, "pc").traits = ["Stunning Strike", "Turn Undead"]; c(cleric, "pc").focus = { left: 5, max: 5 }; // (C25 review) and a Focus Point // (C25) a feature needs its owner, and Stunning Strike a hit
  const s = ok(nextTurn(cleric, "pc")).scene; s.turn!.hitters = ["pc:goblin"];
  const stun = ok(resolveSave(s, { targets: ["Goblin"], ability: "con", dc: 13, source: "Stunning Strike", by: "Tomas", until: "start", conditions: ["Stunned"] }, faces([2, 20])));
  assert.match(stun.result.text, /Goblin is Stunned \(until the start of Tomas's next turn\)\.$/);
  assert.deepEqual(c(ok(nextTurn(stun.scene, "goblin")).scene, "goblin").conditions, ["Stunned"]);
  assert.equal(c(ok(nextTurn(ok(nextTurn(stun.scene, "goblin")).scene, "pc")).scene, "goblin").conditions, undefined);
  const turn = ok(resolveSave(s, { targets: ["Goblin"], ability: "wis", dc: 13, source: "Turn Undead", by: "Tomas", rounds: 10, hurtEnds: true, conditions: ["Frightened", "Incapacitated"] }, faces([2, 20])));
  assert.deepEqual(turn.scene.lasting?.[0], { name: "Turn Undead", by: "pc", on: "goblin", conditions: ["Frightened", "Incapacitated"], left: 9, hurtEnds: true });
  const hit = ok(resolveDamage(turn.scene, { targets: ["Goblin"], damage: [{ dice: "1", type: "radiant" }] }, faces()));
  assert.match(hit.result.text, /Turn Undead ends on Goblin \(damage\)\. Goblin is no longer Frightened or Incapacitated\.$/);
  assert.deepEqual(resolveSave(s, { targets: ["Goblin"], ability: "wis", dc: 13, source: "X", by: "Tomas", until: "start", rounds: 2, conditions: ["Frightened"] }, faces()), { error: "Give until or rounds, not both." });
});

test("review: without tracked turns the economy isn't kept (no reaction, Recharge or count to give back); a breath has no attack roll; one Action Surge", () => {
  const s = lair();
  const twice = ok(resolveAttack(ok(resolveAttack(s, { ...oa, reaction: true }, faces([2, 20]))).scene, { ...oa, reaction: true }, faces([2, 20])));
  assert.equal(c(twice.scene, "goblin").reacted, undefined, "untracked: no reaction spent");
  const breath = { targets: ["Tomas"], ability: "dex" as const, dc: 15, by: "Dragon", source: "Fire Breath", damage: [{ dice: "10", type: "fire" }] };
  const used = ok(resolveSave(s, breath, faces([2, 20]))).scene;
  assert.equal(c(used, "dragon").recharge?.[0]?.spent, undefined, "untracked: not spent");
  assert.deepEqual(resolveAttack(startTurn(lair(), "dragon"), { attacker: "dragon", attack: "Fire Breath", target: "pc" }, faces()), { error: "Fire Breath has no damage roll: an ability with a saving throw (a breath weapon) goes through save." });
  const tracked = ok(resolveSave(startTurn(lair(), "dragon"), breath, faces([2, 20]))).scene;
  assert.equal(c(startTurn(tracked, "dragon", faces([5, 6])), "dragon").recharge?.[0]?.spent, undefined, "startTurn rolls the recharge too (its rng)");
  assert.deepEqual(resolveSave(lair(), { ...breath, inspired: ["Bugbear"] }, faces()), { error: 'No combatant "Bugbear". In the scene: Tomas, Goblin, Orc, Dragon.' });
});
