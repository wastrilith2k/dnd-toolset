// Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0
// (https://creativecommons.org/licenses/by/4.0/legalcode).
import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveCheck, resolveInitiative } from "../src/checks.ts";
import { resolveCondition, resolveDamage } from "../src/direct.ts";
import { resolveEffect } from "../src/lasting.ts";
import { resolveSave } from "../src/saves.ts";
import { dndTools } from "../src/tools.ts";
import { nextTurn } from "../src/turns.ts";
import type { Outcome, Scene } from "../src/types.ts";
import { faces, memory, scene } from "./helpers.ts";

const ok = <R>(o: Outcome<R>) => { if ("error" in o) throw new Error(o.error); return o; };
const c = (s: Scene, id: string) => s.combatants.find((x) => x.id === id)!;
/** Tomas (Athletics +4, Stealth +7, DEX +3), the Goblin (Stealth +6, DEX +2), the Orc (STR +3, initiative +1); saves for the Orc */
const party = (): Scene => {
  const s = scene();
  Object.assign(c(s, "pc"), { skills: { Athletics: 4, stealth: 7 }, checks: { str: 0, dex: 3, con: 1, int: 2, wis: 1, cha: 5 }, saves: { con: 1 } });
  Object.assign(c(s, "goblin"), { skills: { Stealth: 6 }, checks: { dex: 2 } });
  Object.assign(c(s, "orc"), { hp: 40, maxHp: 40, checks: { str: 3, dex: 1 }, initiative: 1, saves: { str: 3, con: 3, wis: 0 } });
  return s;
};

test("damage: rolled once, dealt to each creature named (twice for two darts), through defenses and concentration", () => {
  const s = party();
  c(s, "orc").resist = ["force"];
  const conc = ok(resolveEffect(s, { caster: "Orc", name: "Bless", targets: ["Tomas"] }, faces())).scene;
  const r = ok(resolveDamage(conc, { targets: ["Goblin", "Orc", "goblin"], damage: [{ dice: "1d4+1", type: "force" }], source: "Magic Missile" }, faces([3, 4], [5, 20])));
  assert.equal(r.result.text, "Magic Missile: 1d4+1 = [3] + 1 = 4 force. 4 dealt. Goblin 3/7 HP. 2 dealt (resisted: force). Orc 38/40 HP. " +
    "Concentration (Bless): Orc CON save 1d20+3 = [5] + 3 = 8 vs DC 10: fail. Orc's concentration on Bless ends. 4 dealt. Goblin 0/7 HP, down.");
  assert.deepEqual(r.result.hits.map((h) => [h.target, h.dealt, h.hp]), [["Goblin", 4, 3], ["Orc", 2, 38], ["Goblin", 4, 0]]);
  assert.equal(r.scene.lasting, undefined);
  assert.deepEqual(resolveDamage(s, { targets: ["Goblin"], damage: [{ dice: "a lot", type: "fire" }] }, faces()), { error: 'Bad dice expression: a lot: give dice as "1d4+1" or "3d6".' });
});

test("condition: put on directly, until ended or until the start (or end) of a creature's next turn; immunity, Exhaustion, concentration", () => {
  const s = ok(nextTurn(party(), "pc")).scene;
  const stun = ok(resolveCondition(s, { who: "Orc", add: ["Stunned"], source: "Stunning Strike", by: "Tomas", until: "start" }));
  assert.equal(stun.result.text, "Orc is Stunned until the start of Tomas's next turn.");
  const orcTurn = ok(nextTurn(stun.scene, "orc"));
  assert.deepEqual(c(orcTurn.scene, "orc").conditions, ["Stunned"]);
  const back = ok(nextTurn(orcTurn.scene, "pc"));
  assert.equal(back.result.text, "Tomas's turn. Stunning Strike ends on Orc. Orc is no longer Stunned.");
  const end = ok(resolveCondition(s, { who: "Orc", add: ["Blinded"], by: "Tomas", until: "end" }));
  const t1 = ok(nextTurn(ok(nextTurn(end.scene, "orc")).scene, "pc"));
  assert.deepEqual(c(t1.scene, "orc").conditions, ["Blinded"], "still on through Tomas's next turn");
  assert.equal(ok(nextTurn(t1.scene, "orc")).result.text, "Orc's turn. Blinded ends on Orc. Orc is no longer Blinded.");
  c(s, "orc").immune = ["prone"];
  assert.equal(ok(resolveCondition(s, { who: "Orc", add: ["prone", "Grappled", "exhaustion"] })).result.text, "Orc is Grappled. Orc can't be Prone (immune). Orc gains a level of Exhaustion (1).");
  const blessed = ok(resolveEffect(ok(nextTurn(s, "orc")).scene, { caster: "Orc", name: "Bless", targets: ["Tomas"] }, faces())).scene; // (C20) on the Orc's own turn
  assert.match(ok(resolveCondition(blessed, { who: "Orc", add: ["Incapacitated"] })).result.text, /Orc's concentration on Bless ends \(Incapacitated\)\.$/);
  assert.deepEqual(resolveCondition(s, { who: "Orc", add: ["Stunned"], until: "start" }), { error: "until needs by: whose next turn the conditions last to." });
});

test("check: the skill's bonus (proficient), else the ability's, else +0; against a DC; Poisoned and Exhaustion", () => {
  const s = party();
  const ath = ok(resolveCheck(s, { who: "Tomas", ability: "str", skill: "athletics", dc: 15 }, faces([11, 20])));
  assert.equal(ath.result.text, "Tomas's STR (Athletics) check: 1d20+4 = [11] + 4 = 15 vs DC 15: success.");
  assert.equal(ok(resolveCheck(s, { who: "Tomas", ability: "wis", skill: "Perception" }, faces([11, 20]))).result.total, 12, "not proficient: WIS's +1");
  assert.match(ok(resolveCheck(s, { who: "Goblin", ability: "int" }, faces([11, 20]))).result.text, /\(no INT check bonus in the scene: \+0\)\.$/);
  Object.assign(c(s, "pc"), { conditions: ["Poisoned"], exhaustion: 1 });
  const sick = ok(resolveCheck(s, { who: "Tomas", ability: "dex", skill: "Stealth", dc: 15 }, faces([16, 20], [9, 20])));
  assert.equal(sick.result.text, "Tomas's DEX (Stealth) check: 1d20+5 dis = [16, 9] keep 9 + 5 = 14 vs DC 15 (Poisoned: Disadvantage; Exhaustion 1: -2): fail.");
});

test("check: Guidance's d4 on its skill only; Rage's Advantage on STR checks; Reliable Talent on a proficient skill", () => {
  const g = ok(resolveEffect(party(), { caster: "Tomas", name: "Guidance", skill: "Stealth" }, faces())).scene;
  assert.equal(ok(resolveCheck(g, { who: "Tomas", ability: "dex", skill: "stealth" }, faces([10, 20], [2, 4]))).result.total, 19);
  assert.equal(ok(resolveCheck(g, { who: "Tomas", ability: "str", skill: "Athletics" }, faces([10, 20]))).result.total, 14, "another skill: no d4");
  assert.deepEqual(resolveEffect(party(), { caster: "Tomas", name: "Guidance" }, faces()), { error: "Guidance needs the skill it helps (skill)." });
  const horde = party(); c(horde, "orc").traits = ["Rage"]; // (C25) a feature needs its owner
  const rage = ok(resolveEffect(horde, { caster: "Orc", name: "Rage" }, faces())).scene;
  assert.deepEqual(ok(resolveCheck(rage, { who: "Orc", ability: "str" }, faces([3, 20], [12, 20]))).result.d20, [3, 12]);
  const s = party();
  c(s, "pc").traits = ["Reliable Talent"];
  const rt = ok(resolveCheck(s, { who: "Tomas", ability: "dex", skill: "Stealth" }, faces([2, 20])));
  assert.equal(rt.result.text, "Tomas's DEX (Stealth) check: 1d20+7 = [2→10] + 7 = 17 (Reliable Talent: at least 10).");
  assert.equal(ok(resolveCheck(s, { who: "Tomas", ability: "wis", skill: "Perception" }, faces([2, 20]))).result.total, 3, "not proficient: no floor");
});

test("check with ends: escaping a grapple, or an effect's Restrained (the effect ends on it)", () => {
  const s = ok(resolveCondition(party(), { who: "Tomas", add: ["Grappled"] })).scene;
  const out = ok(resolveCheck(s, { who: "Tomas", ability: "str", skill: "Athletics", dc: 13, ends: "grappled" }, faces([10, 20])));
  assert.match(out.result.text, /: success\. Tomas is no longer Grappled\.$/);
  assert.equal(c(out.scene, "pc").conditions, undefined);
  assert.deepEqual(c(ok(resolveCheck(s, { who: "Tomas", ability: "str", skill: "Athletics", dc: 15, ends: "Grappled" }, faces([10, 20]))).scene, "pc").conditions, ["Grappled"]);
  const vines = ok(resolveSave(party(), { targets: ["Orc"], ability: "str", dc: 13, source: "Entangle", by: "Tomas", concentration: true, conditions: ["Restrained"] }, faces([2, 20]))).scene;
  const free = ok(resolveCheck(vines, { who: "Orc", ability: "str", skill: "Athletics", dc: 13, ends: "Restrained" }, faces([12, 20])));
  assert.match(free.result.text, /: success\. Entangle ends on Orc\. Orc is no longer Restrained\.$/);
  assert.equal(c(free.scene, "pc").concentrating, "Entangle", "the vines are still there");
  assert.deepEqual(resolveCheck(party(), { who: "Tomas", ability: "str", dc: 10, ends: "Grappled" }, faces()), { error: "Tomas isn't Grappled." });
});

test("initiative: each a DEX check (initiative's bonus first), highest first, ties to the higher bonus; the turn tool then follows it", () => {
  const s = party();
  c(s, "goblin").conditions = ["Invisible"];
  const r = ok(resolveInitiative(s, {}, faces([10, 20], [4, 20], [12, 20], [11, 20])));
  assert.deepEqual(r.result.order, [{ name: "Goblin", total: 14 }, { name: "Tomas", total: 13 }, { name: "Orc", total: 12 }]);
  assert.equal(r.result.text, "Initiative: Tomas 1d20+3 = [10] + 3 = 13; Goblin 1d20+2 adv = [4, 12] keep 12 + 2 = 14 (Invisible: Advantage); Orc 1d20+1 = [11] + 1 = 12. Order: Goblin 14, Tomas 13, Orc 12.");
  assert.deepEqual([r.scene.order, r.scene.round], [["goblin", "pc", "orc"], 1]);
  let t = ok(nextTurn(r.scene, undefined, faces()));
  assert.equal(t.result.text, "Goblin's turn.");
  t = ok(nextTurn(t.scene, undefined, faces()));
  t = ok(nextTurn(t.scene, undefined, faces()));
  assert.equal(t.result.actor, "Orc");
  c(t.scene, "goblin").hp = 0;
  const wrap = ok(nextTurn(t.scene, undefined, faces()));
  assert.equal(wrap.result.text, "Round 2. Tomas's turn.", "the Goblin is out");
  const tie = ok(resolveInitiative(party(), { who: ["Orc", "Goblin"] }, faces([12, 20], [11, 20])));
  assert.deepEqual(tie.result.order.map((x) => x.name), ["Goblin", "Orc"], "13 each: the Goblin's +2 beats +1");
  assert.deepEqual(nextTurn(party(), undefined, faces()), { error: "No initiative order in the scene: roll initiative, or name the actor." });
});

test("the 4e tools through a Session", async () => {
  const m = memory(party(), faces([10, 20], [3, 4], [3, 20], [12, 20], [11, 20])), t = dndTools(() => m.session);
  assert.ok(!("error" in (await t.check.execute({ who: "Tomas", ability: "str", skill: "Athletics" }, undefined))));
  assert.ok(!("error" in (await t.damage.execute({ targets: ["Goblin"], damage: [{ dice: "1d4", type: "force" }] }, undefined))));
  assert.ok(!("error" in (await t.condition.execute({ who: "Orc", add: ["Prone"] }, undefined))));
  const init = await t.initiative.execute({}, undefined);
  assert.ok(!("error" in init) && init.order.length === 3);
  const turn = await t.turn.execute({}, undefined);
  assert.ok(!("error" in turn));
  assert.equal(m.saves, 5);
  for (const tool of [t.check, t.damage, t.initiative]) assert.ok(/never (roll|apply)/i.test(tool.description));
});

test("review: a blank skill is no skill", () => {
  assert.equal(ok(resolveCheck(party(), { who: "Tomas", ability: "str", skill: " " }, faces([10, 20]))).result.text, "Tomas's STR check: 1d20 = [10] = 10.");
});
