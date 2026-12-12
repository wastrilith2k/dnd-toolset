// C27 (docs/plans/2026-12-06-c27-third-evaluation.md), step 3: a rest ends what it outlasts. A Short Rest is 1 hour (600 rounds), a Long Rest
// 8 hours (4800): an effect with fewer rounds left ends, a concentration spell the SRD gives an hour or less ends, Rage ends; what lasts
// longer stays with the rest taken off it. SRD 5.2.1: "The Rage lasts until the end of your next turn ... up to 10 minutes"; Bless
// "Concentration, up to 1 minute"; Mage Armor "8 hours"; Hex "Concentration, up to 1 hour ... level 3-4 (up to 8 hours)".
import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveEffect } from "../src/lasting.ts";
import { resolveRest } from "../src/rest.ts";
import { placeMark } from "../src/marks.ts";
import { resolveAttack } from "../src/attack.ts";
import { nextTurn } from "../src/turns.ts";
import { resolveInitiative } from "../src/checks.ts";
import { concHours, srdLevel, SRD_LEVELS } from "../src/srd-levels.ts";
import { SRD_CONCENTRATION } from "../src/srd-conc.ts";
import { SRD_SPELLS } from "../src/srd-spells.ts";
import { spellLevel } from "../src/ready.ts";
import type { Combatant, Outcome, Scene } from "../src/types.ts";
import { faces } from "./helpers.ts";

const ok = <R>(o: Outcome<R>) => { if ("error" in o) throw new Error(o.error); return o; };
const slots = (...n: number[]) => n.map((max, i) => ({ level: i + 1, left: max, max }));
const krag = (): Combatant => ({ id: "krag", name: "Krag", ac: 15, hp: 55, maxHp: 55, level: 5, levels: { barbarian: 5 }, uses: [{ name: "Rage", left: 3, max: 3 }], checks: { str: 4, con: 3, dex: 1 },
  attacks: [{ name: "Greataxe", toHit: 7, damage: [{ dice: "1d12+4", type: "slashing" }], mod: 4 }] });
const mira = (): Combatant => ({ id: "mira", name: "Mira", ac: 12, hp: 30, maxHp: 30, level: 9, levels: { wizard: 9 }, slots: slots(4, 3, 3, 3, 1), spellDc: 15, spellMod: 4, prof: 4, checks: { dex: 2, con: 1 } });
const goblin = (): Combatant => ({ id: "goblin", name: "Goblin", ac: 13, hp: 7, maxHp: 7, type: "humanoid", saves: { wis: 0 } });
const party = (): Scene => ({ combatants: [krag(), mira(), goblin()] });
const on = (s: Scene, who: string) => (s.lasting ?? []).filter((l) => l.on === who).map((l) => l.name);
const c = (s: Scene, id: string) => s.combatants.find((x) => x.id === id)!;

test("the SRD's levels: all 339 spells, agreeing with every table that has a level", () => {
  assert.equal(Object.keys(SRD_LEVELS).length, 339);
  for (const n of SRD_SPELLS) assert.notEqual(srdLevel(n), undefined, n);
  for (const [k, lv] of Object.entries(SRD_CONCENTRATION)) assert.equal(SRD_LEVELS[k], lv, k);
  for (const n of SRD_SPELLS) { const known = spellLevel(n); if (known !== undefined) assert.equal(srdLevel(n), known, n); }
  assert.deepEqual([srdLevel("Tsunami"), srdLevel("Levitate"), srdLevel("Light"), srdLevel("the pit trap")], [8, 2, 0, undefined]);
  // "level 2 (up to 4 hours), 3-4 (up to 8 hours), or 5+ (24 hours)"
  assert.deepEqual([concHours("Bless"), concHours("Hex"), concHours("Hex", 2), concHours("Hex", 4), concHours("Hex", 5), concHours("Dominate Person", 5), concHours("Dominate Person", 8), concHours("Suggestion")], [0, 1, 4, 8, 24, 0, 8, 8]);
});

test("a Rage doesn't outlast a Short Rest: it ends, the result says so, and the next fight's Rage spends a use", () => {
  let s = ok(nextTurn(party(), "krag")).scene;
  s = ok(resolveEffect(s, { caster: "krag", name: "Rage" })).scene;
  s = ok(resolveEffect(s, { caster: "krag", name: "Reckless Attack" })).scene;
  assert.deepEqual(on(s, "krag"), ["Rage", "Reckless Attack"]);
  const r = ok(resolveRest(s, { kind: "short", who: ["krag"], fightOver: true }));
  assert.deepEqual(on(r.scene, "krag"), []);
  assert.match(r.result.text, /Rage ends on Krag/);
  assert.match(r.result.text, /Reckless Attack ends on Krag/);
  assert.equal(c(r.scene, "krag").uses![0]!.left, 3); // one back on the Short Rest
  s = ok(nextTurn(r.scene, "krag")).scene;
  const again = ok(resolveEffect(s, { caster: "krag", name: "Rage" }));
  assert.match(again.result.text, /Rage: 2 of 3 left/);
  assert.doesNotMatch(again.result.text, /extends/);
});

test("a 1-minute concentration spell ends on a Short Rest, whoever rests: Bless, and Haste with no lethargy", () => {
  let s = ok(resolveEffect(party(), { caster: "mira", name: "Bless", targets: ["krag", "mira"] })).scene;
  const r = ok(resolveRest(s, { kind: "short", who: ["krag"] })); // Mira doesn't rest: the hour passes for her too
  assert.deepEqual([on(r.scene, "krag"), on(r.scene, "mira"), c(r.scene, "mira").concentrating], [[], [], undefined]);
  assert.match(r.result.text, /Mira's concentration on Bless ends/);
  s = ok(resolveEffect(party(), { caster: "mira", name: "Haste", targets: ["krag"] })).scene;
  const h = ok(resolveRest(s, { kind: "short", who: ["krag", "mira"] }));
  assert.deepEqual([on(h.scene, "krag"), c(h.scene, "krag").conditions, c(h.scene, "mira").concentrating], [[], undefined, undefined]);
  assert.doesNotMatch(h.result.text, /lethargy|Incapacitated/);
});

test("an effect that outlasts the rest stays, with the rest off its clock: Mage Armor through a Short Rest, gone after a Long one", () => {
  const s = ok(resolveEffect(party(), { caster: "mira", name: "Mage Armor" })).scene;
  assert.equal(s.lasting![0]!.left, 4799);
  const short = ok(resolveRest(s, { kind: "short", who: ["mira"] }));
  assert.deepEqual([on(short.scene, "mira"), short.scene.lasting![0]!.left], [["Mage Armor"], 4199]);
  assert.doesNotMatch(short.result.text, /Mage Armor/);
  const long = ok(resolveRest(short.scene, { kind: "long", who: ["mira"] }));
  assert.deepEqual(on(long.scene, "mira"), []);
  assert.match(long.result.text, /Mage Armor ends on Mira/);
});

test("Hex is an hour at level 1 and ends on a Short Rest; at level 3 (8 hours) it holds, and a Long Rest ends it", () => {
  const lock = (): Scene => ({ combatants: [{ ...mira(), slots: slots(4, 3, 3) }, goblin()] });
  const low = ok(placeMark(lock(), { by: "mira", spell: "Hex", target: "goblin" }));
  const r1 = ok(resolveRest(low.scene, { kind: "short", who: ["mira"] }));
  assert.deepEqual([r1.scene.marks?.length ?? 0, c(r1.scene, "mira").concentrating], [0, undefined]);
  assert.match(r1.result.text, /concentration on Hex ends/);
  const high = ok(placeMark(lock(), { by: "mira", spell: "Hex", target: "goblin", level: 3 }));
  const r3 = ok(resolveRest(high.scene, { kind: "short", who: ["mira"] }));
  assert.deepEqual([r3.scene.marks?.length, c(r3.scene, "mira").concentrating], [1, "Hex"]);
  const night = ok(resolveRest(r3.scene, { kind: "long", who: ["mira"] }));
  assert.deepEqual([night.scene.marks?.length ?? 0, c(night.scene, "mira").concentrating], [0, undefined]);
});

test("what has no clock stays; what has one ends: a custom effect with and without rounds, Dodge, a weapon mastery's mark, a spent Reaction", () => {
  let s = ok(resolveEffect(party(), { caster: "mira", name: "Amulet's Ward", custom: { ac: 1 } })).scene;
  s = ok(resolveEffect(s, { caster: "mira", name: "Stone Draught", targets: ["krag"], custom: { ac: 1, rounds: 6000 } })).scene;
  s = ok(resolveEffect(s, { caster: "mira", name: "Quick Draught", targets: ["goblin"], custom: { ac: 1, rounds: 100 } })).scene;
  s = ok(resolveEffect(s, { caster: "krag", name: "Dodge" })).scene;
  s.effects = [{ mastery: "Sap", by: "krag", on: "goblin", left: 1 }];
  c(s, "goblin").reacted = true;
  const r = ok(resolveRest(s, { kind: "short", who: ["mira"] }));
  assert.deepEqual([on(r.scene, "mira"), on(r.scene, "krag"), on(r.scene, "goblin")], [["Amulet's Ward"], ["Stone Draught"], []]);
  assert.equal(r.scene.lasting!.find((l) => l.name === "Stone Draught")!.left, 5399);
  assert.deepEqual([r.scene.effects, c(r.scene, "goblin").reacted], [undefined, undefined]);
  assert.match(r.result.text, /Quick Draught ends on Goblin/);
  assert.match(r.result.text, /Dodge ends on Krag/);
});

test("a form a spell gave ends with its hour, and the creature's own statistics are back: Polymorph on one who doesn't rest", () => {
  const s = ok(resolveEffect(party(), { caster: "mira", name: "Polymorph", targets: ["krag"], form: "Wolf" }, faces([10, 20]))).scene;
  assert.notEqual(c(s, "krag").ac, 15);
  const r = ok(resolveRest(s, { kind: "short", who: ["mira"] }));
  assert.deepEqual([c(r.scene, "krag").ac, on(r.scene, "krag"), c(r.scene, "krag").tempHp], [15, [], undefined]);
  assert.match(r.result.text, /Krag leaves its Wolf form/);
});

test("a readied spell isn't held through a rest, and a hit that waits for its reaction stops any rest", () => {
  const s = party();
  c(s, "mira").concentrating = "Fireball";
  s.lasting = [{ name: "Fireball", by: "mira", on: "mira", conc: true, held: { level: 3 } }];
  const r = ok(resolveRest(s, { kind: "short", who: ["mira"] }));
  assert.deepEqual([r.scene.lasting, c(r.scene, "mira").concentrating], [undefined, undefined]);
  const held = party();
  Object.assign(c(held, "goblin"), { traits: ["Uncanny Dodge"], hp: 40, maxHp: 40 });
  const hit = ok(resolveAttack(held, { attacker: "krag", attack: "Greataxe", target: "goblin" }, faces([15, 20], [6, 12])));
  assert.ok(hit.scene.pending);
  const refused = resolveRest(hit.scene, { kind: "short", who: ["krag"] });
  assert.match("error" in refused ? refused.error : "", /held/);
});

test("fightOver: the fight's turn, order and kept Initiative go, and its effects end with the rest", () => {
  let s = ok(resolveInitiative(party(), {}, faces([10, 20], [12, 20], [3, 20]))).scene;
  s = ok(nextTurn(s, "krag", Math.random, true)).scene;
  s = ok(resolveEffect(s, { caster: "krag", name: "Rage" })).scene;
  const r = ok(resolveRest(s, { kind: "long", who: ["krag", "mira"], fightOver: true }));
  assert.deepEqual([r.scene.turn, r.scene.order, r.scene.round, r.scene.rolled, r.scene.lasting], [undefined, undefined, undefined, undefined, undefined]);
  assert.match(r.result.text, /Rage ends on Krag/);
});
