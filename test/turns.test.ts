// Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0
// (https://creativecommons.org/licenses/by/4.0/legalcode).
import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveAttack } from "../src/attack.ts";
import { resolveEffect } from "../src/lasting.ts";
import { resolveSmite } from "../src/smite.ts";
import { dndTools } from "../src/tools.ts";
import { nextTurn } from "../src/turns.ts";
import type { Outcome, Scene } from "../src/types.ts";
import { faces, memory, scene } from "./helpers.ts";

const ok = <R>(o: Outcome<R>) => { if ("error" in o) throw new Error(o.error); return o; };
const c = (s: Scene, id: string) => s.combatants.find((x) => x.id === id)!;
const party = (): Scene => {
  const s = scene();
  c(s, "pc").saves = { str: 0, dex: 3, con: 1, int: 2, wis: 1, cha: 5 };
  Object.assign(c(s, "goblin"), { saves: { str: -1, dex: 2, con: 0, int: 0, wis: -1, cha: -1 } });
  Object.assign(c(s, "orc"), { hp: 40, maxHp: 40, saves: { str: 3, dex: 1, con: 3, int: -2, wis: 0, cha: 0 } });
  return s;
};
/** Tomas's turn, then Hold Person on the Orc (DC 14) and the Goblin (level 3), both failing */
const held = () => ok(resolveEffect(ok(nextTurn(party(), "pc")).scene, { caster: "Tomas", name: "Hold Person", level: 3, targets: ["Orc", "Goblin"], dc: 14 }, faces([5, 20], [5, 20]))).scene;

test("Hold Person: the WIS save at the end of the target's own turn; a success frees it, a failure keeps it", () => {
  const orcTurn = ok(nextTurn(held(), "orc", faces())); // Tomas's turn ends: no save of his
  assert.equal(orcTurn.result.text, "Orc's turn.");
  const freed = ok(nextTurn(orcTurn.scene, "goblin", faces([14, 20])));
  assert.equal(freed.result.text, "Goblin's turn. Hold Person: Orc WIS save 1d20 = [14] = 14 vs DC 14: success. Hold Person ends on Orc. Orc is no longer Paralyzed.");
  assert.equal(c(freed.scene, "orc").conditions, undefined);
  assert.equal(c(freed.scene, "pc").concentrating, "Hold Person", "still on the Goblin");
  const last = ok(nextTurn(freed.scene, "pc", faces([20, 20])));
  assert.match(last.result.text, /Goblin WIS save 1d20-1 = \[20\] - 1 = 19 vs DC 14: success\. Hold Person ends on Goblin\. Goblin is no longer Paralyzed\. Tomas's concentration on Hold Person ends\.$/);
  const kept = ok(nextTurn(orcTurn.scene, "goblin", faces([3, 20])));
  assert.deepEqual(c(kept.scene, "orc").conditions, ["Paralyzed"]);
  assert.equal(kept.scene.turn?.tracked, true);
});

test("Heroism: temporary HP equal to the caster's modifier at the start of each of the target's turns, unless it has more", () => {
  const s = ok(resolveEffect(party(), { caster: "Tomas", name: "Heroism", targets: ["Orc"], mod: 3 }, faces())).scene;
  const r = ok(nextTurn(s, "orc", faces()));
  assert.equal(r.result.text, "Orc's turn. Heroism: Orc has 3 temporary HP.");
  assert.equal(c(r.scene, "orc").tempHp, 3);
  c(s, "orc").tempHp = 5;
  assert.equal(ok(nextTurn(s, "orc", faces())).result.text, "Orc's turn.");
  assert.match(ok(resolveEffect(party(), { caster: "Tomas", name: "Heroism" }, faces())).result.text, /no temporary HP \(no mod given\)/);
});

test("Searing Smite with the caster's DC: at the start of the target's turns, the burn, then a CON save that ends it", () => {
  const hit = ok(resolveAttack(party(), { attacker: "pc", attack: "Rapier", target: "orc" }, faces([15, 20], [5, 8]))).scene;
  const sm = ok(resolveSmite(hit, { caster: "Tomas", spell: "Searing Smite", level: 1, dc: 13 }, faces([4, 6])));
  assert.match(sm.result.text, /\(The tools run it: DC 13\.\)$/);
  const burn = ok(nextTurn(sm.scene, "orc", faces([3, 6], [5, 20])));
  assert.equal(burn.result.text, "Orc's turn. Searing Smite: 1d6 = [3] = 3 fire. 3 dealt. Orc 25/40 HP. Searing Smite: Orc CON save 1d20+3 = [5] + 3 = 8 vs DC 13: fail.");
  // (C26 review) another creature's turn comes between two of the Orc's
  const out = ok(nextTurn(ok(nextTurn(burn.scene, "goblin", faces())).scene, "orc", faces([3, 6], [12, 20])));
  assert.match(out.result.text, /: success\. Searing Smite ends on Orc\.$/);
  assert.equal(out.scene.lasting, undefined);
  assert.match(String((resolveSmite(hit, { caster: "Tomas", spell: "Searing Smite", level: 1 }, faces([4, 6])) as { error: string }).error), /needs the caster's spell save DC/, "(C20) no dc: refused, not promised");
});

test("the turn's expiries: Dodge ends at the start of its user's next turn", () => {
  const s = ok(resolveEffect(ok(nextTurn(party(), "pc")).scene, { caster: "Tomas", name: "Dodge" }, faces())).scene;
  assert.equal(ok(nextTurn(s, "goblin")).scene.lasting?.length, 1);
  const back = ok(nextTurn(ok(nextTurn(s, "goblin")).scene, "pc"));
  assert.equal(back.result.text, "Tomas's turn. Dodge ends on Tomas.");
  assert.equal(back.scene.lasting, undefined);
});

test("the turn tool through a Session: saved; an unknown actor is an error and saves nothing", async () => {
  const m = memory(held(), faces([14, 20])), { turn } = dndTools(() => m.session);
  await turn.execute({ actor: "Orc" }, undefined);
  const r = await turn.execute({ actor: "Goblin" }, undefined);
  assert.ok(!("error" in r) && /Hold Person ends on Orc/.test(r.text));
  assert.equal(m.saves, 2);
  assert.ok("error" in (await turn.execute({ actor: "Bugbear" }, undefined)));
  assert.equal(m.saves, 2);
  for (const w of ["every turn", "{error} changed nothing"]) assert.ok(turn.description.includes(w), w);
});
