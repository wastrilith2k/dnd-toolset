// C27 (docs/plans/2026-12-06-c27-third-evaluation.md), step 5: save never casts a spell free under a name it doesn't resolve. A spell
// another tool resolves is sent to that tool (as damage and act do); an SRD spell no table knows is a casting with its price (its slot, its
// action, its concentration where the SRD 5.2.1 says "Concentration"); a creature's own action and a homebrew name run as before.
import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveSave } from "../src/saves.ts";
import { resolveEffect } from "../src/lasting.ts";
import { nextTurn } from "../src/turns.ts";
import { dndTools } from "../src/tools.ts";
import { KNOWN } from "../src/help.ts";
import { STAT_BLOCK_NAMES } from "../src/srd-stat-names.ts";
import type { Combatant, Outcome, Scene } from "../src/types.ts";
import { memory } from "./helpers.ts";

const ok = <R>(o: Outcome<R>) => { if ("error" in o) throw new Error(o.error); return o; };
const err = <R>(o: Outcome<R>) => ("error" in o ? o.error : `no error: ${JSON.stringify(o.result)}`);
const slots = (...n: number[]) => n.map((max, i) => ({ level: i + 1, left: max, max }));
const wiz = (more: Partial<Combatant> = {}): Combatant => ({ id: "wiz", name: "Wiz", ac: 13, hp: 100, maxHp: 100, level: 17, levels: { wizard: 17 }, prof: 6, spellDc: 18, spellMod: 5, spellAbility: "int", slots: slots(4, 3, 3, 3, 2, 1, 1, 1, 1), ...more });
const gob = (): Combatant => ({ id: "gob", name: "Gob", ac: 13, hp: 59, maxHp: 59, type: "humanoid", saves: { str: 4, dex: 0, con: 3, wis: -2 } });
const table = (more: Partial<Combatant> = {}): Scene => ok(nextTurn({ combatants: [wiz(more), gob()] }, "wiz")).scene;
const left = (s: Scene, level: number) => s.combatants[0]!.slots!.find((x) => x.level === level)!.left;
/** these d20 faces, then the middle of every die */
const d = (...n: number[]) => { let i = 0; return () => (i < n.length ? (n[i++]! - 1) / 20 + 1e-9 : 0.5); };

test("a spell another tool resolves is sent there, whatever numbers are typed: Hold Person, Bless, Slow, Fire Bolt, Power Word Kill, Cure Wounds", () => {
  const s = table();
  const cases: [string, string][] = [["Hold Person", "effect"], ["Bless", "effect"], ["Slow", "effect"], ["Polymorph", "effect"], ["Fire Bolt", "attack"], ["Power Word Kill", "damage"], ["Magic Missile", "damage"], ["Cure Wounds", "heal"], ["Hex", "mark"]];
  for (const [source, tool] of cases) {
    const out = err(resolveSave(s, { source, by: "wiz", targets: ["gob"], ability: "wis", dc: 18, conditions: ["Paralyzed"] }));
    assert.match(out, new RegExp(`${source} is resolved by the ${tool} tool`), source);
    assert.match(out, new RegExp(`call ${tool}`), source);
  }
  // with no caster too, and while the caster concentrates on it (effect's own repeat saves are the turn tool's)
  assert.match(err(resolveSave(s, { source: "Hold Person", targets: ["gob"], ability: "wis", dc: 18, conditions: ["Paralyzed"] })), /resolved by the effect tool/);
  const held = ok(resolveEffect(s, { caster: "wiz", name: "Hold Person", targets: ["gob"] }, d(2))).scene;
  assert.equal(held.combatants[0]!.concentrating, "Hold Person");
  assert.match(err(resolveSave(held, { source: "Hold Person", by: "wiz", targets: ["gob"], ability: "wis", dc: 18, conditions: ["Stunned"] })), /resolved by the effect tool/);
});

test("an SRD spell no table knows is a casting: with no level it is refused, with one it spends the slot and the Magic action", () => {
  const s = table(), tsunami = { source: "Tsunami", by: "wiz", targets: ["gob"], ability: "str" as const, damage: [{ dice: "6d10", type: "bludgeoning" }] };
  const no = err(resolveSave(s, tsunami));
  assert.match(no, /Tsunami is a level 8 spell/);
  assert.match(no, /level/);
  assert.match(err(resolveSave(s, { ...tsunami, spell: true })), /Tsunami is a level 8 spell/); // spell: true alone is a cantrip's
  assert.match(err(resolveSave(s, { ...tsunami, level: 3 })), /level 8 to 9 slot/);
  const cast = ok(resolveSave(s, { ...tsunami, level: 8 }, d(10)));
  assert.match(cast.result.text, /Level 8 slot spent \(0 left\)/);
  assert.deepEqual([left(cast.scene, 8), cast.scene.turn!.magic], [0, "Tsunami"]);
  // a second spell that turn has no action left
  assert.match(err(resolveSave(cast.scene, { source: "Gust of Wind", by: "wiz", targets: ["gob"], ability: "str", conditions: ["Prone"], level: 2 })), /has taken its Magic action/);
  // with no caster it is nothing the tool can charge
  assert.match(err(resolveSave(s, { source: "Tsunami", targets: ["gob"], ability: "str", dc: 18, damage: tsunami.damage })), /give by/);
});

test("its concentration is the SRD's: Levitate concentrates without being told, and its later saves cost nothing", () => {
  const cast = ok(resolveSave(table(), { source: "Levitate", by: "wiz", targets: ["gob"], ability: "con", level: 2 }, d(3)));
  assert.deepEqual([cast.scene.combatants[0]!.concentrating, left(cast.scene, 2)], ["Levitate", 2]);
  const later = ok(resolveSave(ok(nextTurn(ok(nextTurn(cast.scene, "gob")).scene, "wiz")).scene, { source: "Levitate", by: "wiz", targets: ["gob"], ability: "con" }, d(3)));
  assert.deepEqual([left(later.scene, 2), later.scene.turn!.magic], [2, undefined]);
  // Bestow Curse at level 5 is "no Concentration": none is set
  const curse = ok(resolveSave(table(), { source: "Bestow Curse", by: "wiz", targets: ["gob"], ability: "wis", level: 5 }, d(3)));
  assert.equal(curse.scene.combatants[0]!.concentrating, undefined);
  assert.equal(ok(resolveSave(table(), { source: "Bestow Curse", by: "wiz", targets: ["gob"], ability: "wis", level: 3 }, d(3))).scene.combatants[0]!.concentrating, "Bestow Curse");
});

test("what pays instead of a level: free, the sheet's own uses or At Will list, and an SRD cantrip takes only the Magic action", () => {
  const free = ok(resolveSave(table(), { source: "Tsunami", by: "wiz", targets: ["gob"], ability: "str", damage: [{ dice: "6d10", type: "bludgeoning" }], free: true }, d(10)));
  assert.match(free.result.text, /Nothing paid \(free: true\)/);
  const uses = ok(resolveSave(table({ slots: [], uses: [{ name: "Tsunami", left: 1, max: 1 }] }), { source: "Tsunami", by: "wiz", targets: ["gob"], ability: "str" }, d(10)));
  assert.match(uses.result.text, /Tsunami: 0 of 1 left/);
  assert.equal(uses.scene.turn!.magic, "Tsunami");
  const will = ok(resolveSave(table({ slots: [], atWill: ["Levitate"] }), { source: "Levitate", by: "wiz", targets: ["gob"], ability: "con" }, d(3)));
  assert.match(will.result.text, /casts Levitate at will/);
  const cantrip = ok(resolveSave(table(), { source: "Light", by: "wiz", targets: ["gob"], ability: "dex" }, d(3)));
  assert.equal(cantrip.scene.turn!.magic, "Light");
});

test("a creature's own action, a homebrew name and a trap run as before, and every SRD stat block name another tool knows runs from the sheet", () => {
  const golem = (name: string): Scene => ({ combatants: [{ id: "golem", name: "Golem", cr: 10, ac: 18, hp: 100, maxHp: 100, slots: [], actions: [{ name, ability: "wis", dc: 17, conditions: ["Poisoned"] }] }, gob()] });
  for (const name of STAT_BLOCK_NAMES.filter((n) => Object.entries(KNOWN).some(([tool, names]) => tool !== "save" && names.some((x) => x.toLowerCase() === n.toLowerCase()))))
    assert.match(ok(resolveSave(golem(name), { source: name, by: "golem", targets: ["gob"] }, d(2))).result.text, /Gob WIS save/, name);
  assert.match(ok(resolveSave(table(), { source: "the pit trap", targets: ["gob"], ability: "dex", dc: 12, damage: [{ dice: "2d6", type: "piercing" }] }, d(2, 3, 3))).result.text, /the pit trap/);
  assert.match(ok(resolveSave(table(), { source: "Soul Wail", by: "wiz", targets: ["gob"], ability: "wis", dc: 14, conditions: ["Frightened"] }, d(2))).result.text, /Gob is Frightened/);
  assert.match(ok(resolveSave(table(), { source: "Fireball", by: "wiz", targets: ["gob"] }, d())).result.text, /Level 3 slot spent/);
});

test("through the tool: the refusal reaches the model, and help's save text says where such a spell goes", async () => {
  const m = memory(table()), tools = dndTools(() => m.session);
  const out = await tools.save.execute({ source: "Hold Person", by: "wiz", targets: ["gob"], ability: "wis", dc: 18, conditions: ["Paralyzed"] }, undefined) as { error?: string };
  assert.match(out.error!, /resolved by the effect tool/);
  assert.equal(m.saves, 0);
  const help = await tools.help.execute({ topic: "save" }, undefined) as { text: string };
  assert.match(help.text, /another tool resolves/);
});
