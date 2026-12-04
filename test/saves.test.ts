// Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0
// (https://creativecommons.org/licenses/by/4.0/legalcode).
import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveAttack } from "../src/attack.ts";
import { resolveSave } from "../src/saves.ts";
import { dndTools } from "../src/tools.ts";
import type { Outcome, Scene } from "../src/types.ts";
import { faces, memory, scene } from "./helpers.ts";

const ok = <R>(o: Outcome<R>) => { if ("error" in o) throw new Error(o.error); return o; };
const c = (s: Scene, id: string) => s.combatants.find((x) => x.id === id)!;
/** the scene with every save mapped: Tomas DEX +3, the Goblin DEX +2 CON +0 WIS -1, the Orc DEX +1 CON +3 STR +3 */
const saving = (): Scene => {
  const s = scene();
  c(s, "pc").saves = { str: 0, dex: 3, con: 1, int: 2, wis: 1, cha: 5 };
  c(s, "goblin").saves = { str: -1, dex: 2, con: 0, int: 0, wis: -1, cha: -1 };
  c(s, "orc").saves = { str: 3, dex: 1, con: 3, int: -2, wis: 0, cha: 0 };
  return s;
};
const six = (f: number) => Array.from({ length: 8 }, () => [f, 6] as [number, number]);

test("one save: d20 + the save bonus against the DC, a success at the DC", () => {
  const hit = ok(resolveSave(saving(), { targets: ["Goblin"], ability: "dex", dc: 13 }, faces([11, 20])));
  assert.deepEqual(hit.result.saves.map((x) => [x.target, x.saved, x.d20, x.total]), [["Goblin", true, [11], 13]]);
  assert.equal(hit.result.text, "Goblin DEX save 1d20+2 = [11] + 2 = 13 vs DC 13: success.");
  const miss = ok(resolveSave(saving(), { targets: ["goblin "], ability: "dex", dc: 13 }, faces([10, 20])));
  assert.equal(miss.result.saves[0]!.saved, false);
});

test("Fireball on two: one damage roll for both, half on a success, each through its own defenses", () => {
  const s = saving();
  c(s, "orc").resist = ["fire"];
  const r = ok(resolveSave(s, { targets: ["Goblin", "Orc"], ability: "dex", dc: 15, source: "Fireball", spell: true }, // (C22) its 8d6 is the tool's: typed dice are refused
    faces(...six(3), [5, 20], [15, 20])));
  assert.equal(r.result.damage?.amount, 24);
  const [g, o] = r.result.saves;
  assert.deepEqual([g!.saved, g!.damage, g!.hp, g!.dropped], [false, { amount: 24, dealt: 24 }, 0, true]);
  assert.deepEqual([o!.saved, o!.damage, o!.hp], [true, { amount: 12, dealt: 6 }, 9]);
  assert.match(r.result.text, /^Fireball: 8d6 = \[3, 3, 3, 3, 3, 3, 3, 3\] = 24 fire\. Goblin DEX save 1d20\+2 = \[5\] \+ 2 = 7 vs DC 15: fail\. 24 dealt\. Goblin 0\/7 HP, down\. Orc DEX save 1d20\+1 = \[15\] \+ 1 = 16 vs DC 15: success\. Half: 6 dealt \(resisted: fire\)\. Orc 9\/15 HP\.$/);
});

test("half: false: a success takes no damage (Sacred Flame), a failure all of it", () => {
  const flame = { targets: ["Goblin"], ability: "dex" as const, dc: 13, damage: [{ dice: "1d8", type: "radiant" }], half: false };
  const saved = ok(resolveSave(saving(), flame, faces([4, 8], [15, 20])));
  assert.equal(saved.result.saves[0]!.damage, undefined);
  assert.equal(c(saved.scene, "goblin").hp, 7);
  assert.equal(c(ok(resolveSave(saving(), flame, faces([4, 8], [2, 20]))).scene, "goblin").hp, 3);
});

test("conditions on a failure, not on a success; an immune creature and one already in it don't take it again", () => {
  const s = saving();
  c(s, "orc").immune = ["poison", "poisoned"];
  const r = ok(resolveSave(s, { targets: ["Goblin", "Orc", "Tomas"], ability: "con", dc: 14, conditions: ["Poisoned"] }, faces([2, 20], [2, 20], [18, 20])));
  assert.deepEqual(c(r.scene, "goblin").conditions, ["Poisoned"]);
  assert.equal(c(r.scene, "orc").conditions, undefined);
  assert.equal(c(r.scene, "pc").conditions, undefined);
  assert.deepEqual(r.result.saves.map((x) => x.conditions), [["Poisoned"], [], undefined]);
  assert.match(r.result.text, /: fail\. Goblin is Poisoned\. Orc CON save .*: fail\. Orc can't be Poisoned \(immune\)\. Tomas CON save .*: success\.$/);
  const again = ok(resolveSave(r.scene, { targets: ["Goblin"], ability: "con", dc: 14, conditions: ["poisoned"] }, faces([2, 20])));
  assert.deepEqual(c(again.scene, "goblin").conditions, ["Poisoned"]);
  assert.match(again.result.text, /Goblin is already Poisoned\.$/);
});

test("Paralyzed, Petrified, Stunned and Unconscious fail STR and DEX saves unrolled; a CON save still rolls", () => {
  for (const k of ["Paralyzed", "petrified", "Stunned", "Unconscious"]) {
    const s = saving();
    c(s, "orc").conditions = [k];
    for (const ability of ["str", "dex"] as const) {
      const r = ok(resolveSave(s, { targets: ["Orc"], ability, dc: 5 }, faces()));
      assert.deepEqual([r.result.saves[0]!.saved, r.result.saves[0]!.d20], [false, []], `${k} ${ability}`);
      assert.match(r.result.text, new RegExp(`^Orc ${ability.toUpperCase()} save vs DC 5: fails automatically \\(${k[0]!.toUpperCase()}${k.slice(1)}\\)\\.$`));
    }
    assert.equal(ok(resolveSave(s, { targets: ["Orc"], ability: "con", dc: 5 }, faces([5, 20]))).result.saves[0]!.saved, true, `${k} con`);
  }
});

test("Restrained: Disadvantage on DEX saves only; Exhaustion: -2 per level", () => {
  const s = saving();
  c(s, "orc").conditions = ["Restrained"];
  const dex = ok(resolveSave(s, { targets: ["Orc"], ability: "dex", dc: 10 }, faces([15, 20], [4, 20])));
  assert.deepEqual([dex.result.saves[0]!.d20, dex.result.saves[0]!.total], [[15, 4], 5]);
  assert.match(dex.result.text, /\(Restrained: Disadvantage\): fail\.$/);
  assert.deepEqual(ok(resolveSave(s, { targets: ["Orc"], ability: "str", dc: 10 }, faces([15, 20]))).result.saves[0]!.d20, [15]);
  c(s, "orc").exhaustion = 2;
  const tired = ok(resolveSave(s, { targets: ["Orc"], ability: "con", dc: 10 }, faces([10, 20])));
  assert.equal(tired.result.saves[0]!.total, 9);
  assert.match(tired.result.text, /1d20-1 = \[10\] - 1 = 9 vs DC 10 \(Exhaustion 2: -4\): fail\.$/);
});

test("Magic Resistance: Advantage on a spell's save, not another's; Danger Sense: DEX saves, not while Incapacitated", () => {
  const s = saving();
  c(s, "orc").traits = ["Magic Resistance"];
  c(s, "goblin").traits = ["danger sense"];
  const spell = ok(resolveSave(s, { targets: ["Orc", "Goblin"], ability: "dex", dc: 10, spell: true }, faces([3, 20], [12, 20], [3, 20], [12, 20])));
  assert.deepEqual(spell.result.saves.map((x) => x.d20), [[3, 12], [3, 12]]);
  assert.match(spell.result.text, /\(Magic Resistance: Advantage\): success\. .*\(Danger Sense: Advantage\): success\.$/);
  assert.deepEqual(ok(resolveSave(s, { targets: ["Orc"], ability: "dex", dc: 10 }, faces([3, 20]))).result.saves[0]!.d20, [3], "a trap's save");
  c(s, "goblin").conditions = ["Incapacitated"];
  assert.deepEqual(ok(resolveSave(s, { targets: ["Goblin"], ability: "dex", dc: 10 }, faces([3, 20]))).result.saves[0]!.d20, [3]);
});

test("Evasion: a DEX save for half takes none on a success and half on a failure; not while Incapacitated, nor on an all-or-nothing save", () => {
  const s = saving();
  Object.assign(c(s, "pc"), { traits: ["Evasion"] });
  const breath = { targets: ["Tomas"], ability: "dex" as const, dc: 13, damage: [{ dice: "4d6", type: "fire" }] };
  const four = (f: number) => six(f).slice(0, 4);
  const dodged = ok(resolveSave(s, breath, faces(...four(5), [15, 20])));
  assert.equal(c(dodged.scene, "pc").hp, 30);
  assert.match(dodged.result.text, /: success\. Evasion: no damage\.$/);
  const failed = ok(resolveSave(s, breath, faces(...four(5), [2, 20])));
  assert.equal(c(failed.scene, "pc").hp, 20);
  assert.match(failed.result.text, /: fail\. Evasion: half\. 10 dealt\. Tomas 20\/30 HP\.$/);
  c(s, "pc").conditions = ["Incapacitated"];
  assert.equal(c(ok(resolveSave(s, breath, faces(...four(5), [15, 20]))).scene, "pc").hp, 20, "Incapacitated: half on a success");
  c(s, "pc").conditions = [];
  assert.equal(c(ok(resolveSave(s, { ...breath, half: false }, faces(...four(5), [2, 20]))).scene, "pc").hp, 10, "all or nothing: Evasion doesn't apply");
});

test("Legendary Resistance: a failure becomes a success and spends a use; with none left the failure stands", () => {
  const s = saving();
  c(s, "orc").legendary = 1;
  const r = ok(resolveSave(s, { targets: ["Orc"], ability: "wis", dc: 15, conditions: ["Paralyzed"] }, faces([2, 20])));
  assert.equal(r.result.saves[0]!.saved, true);
  assert.equal(c(r.scene, "orc").legendary, 0);
  assert.equal(c(r.scene, "orc").conditions, undefined);
  assert.match(r.result.text, /: fail; Legendary Resistance: success instead \(0 left\)\.$/);
  const again = ok(resolveSave(r.scene, { targets: ["Orc"], ability: "wis", dc: 15, conditions: ["Paralyzed"] }, faces([2, 20])));
  assert.deepEqual(c(again.scene, "orc").conditions, ["Paralyzed"]);
  assert.equal(c(s, "orc").legendary, 1, "the input scene is untouched");
});

test("cover: +2 and +5 on DEX saves (each target its own), on no other save; on an attack, the same to AC", () => {
  const s = saving();
  const r = ok(resolveSave(s, { targets: ["Goblin", "Orc"], ability: "dex", dc: 15, cover: [{ target: "goblin", cover: "half" }, { target: "Orc", cover: "three-quarters" }] }, faces([10, 20], [10, 20])));
  assert.deepEqual(r.result.saves.map((x) => x.total), [14, 16]);
  assert.match(r.result.text, /^Goblin DEX save 1d20\+4 = \[10\] \+ 4 = 14 vs DC 15 \(half cover: \+2\): fail\. Orc DEX save 1d20\+6 .* \(three-quarters cover: \+5\): success\.$/);
  assert.equal(ok(resolveSave(s, { targets: ["Orc"], ability: "con", dc: 15, cover: [{ target: "Orc", cover: "half" }] }, faces([10, 20]))).result.saves[0]!.total, 13);
  const a = ok(resolveAttack(s, { attacker: "pc", attack: "Rapier", target: "orc", cover: "half" }, faces([9, 20])));
  assert.deepEqual([a.result.total, a.result.ac, a.result.hit], [14, 15, false]);
  assert.match(a.result.text, /^Miss: 14 vs AC 15 \(1d20\+5 = \[9\] \+ 5 = 14; half cover: AC \+2\)\.$/);
  assert.equal(ok(resolveAttack(s, { attacker: "pc", attack: "Rapier", target: "orc", cover: "three-quarters" }, faces([12, 20]))).result.ac, 18);
});

test("the player's own d20 for their character, among other targets: the damage still rolled once; two faces with Advantage", () => {
  const s = saving();
  const breath = { targets: ["Tomas", "Orc"], ability: "dex" as const, dc: 13, damage: [{ dice: "2d6", type: "fire" }], rolls: [{ target: "tomas", d20: [11] }] };
  const r = ok(resolveSave(s, breath, faces([3, 6], [3, 6], [2, 20])));
  assert.deepEqual(r.result.saves.map((x) => [x.target, x.d20, x.saved]), [["Tomas", [11], true], ["Orc", [2], false]]);
  assert.deepEqual([c(r.scene, "pc").hp, c(r.scene, "orc").hp], [27, 9]);
  assert.deepEqual(resolveSave(s, { ...breath, rolls: [{ target: "Goblin", d20: [11] }] }, faces()), { error: "Goblin isn't one of the targets: a player's roll is a target's." });
  c(s, "pc").traits = ["Magic Resistance"];
  assert.deepEqual(resolveSave(s, { targets: ["Tomas"], ability: "wis", dc: 12, spell: true, rolls: [{ target: "Tomas", d20: [11] }] }, faces()),
    { error: "Tomas's WIS save has Advantage (Magic Resistance: Advantage): it takes two d20s, the player's both." });
});

test("review fixes: empty and repeated conditions, Exhaustion as a level, a dying creature's conditions, cover on a non-target, auto", () => {
  const s = saving();
  const r = ok(resolveSave(s, { targets: ["Goblin"], ability: "con", dc: 15, conditions: ["", " ", "Poisoned", "poisoned", "Exhaustion"] }, faces([2, 20])));
  assert.deepEqual(c(r.scene, "goblin").conditions, ["Poisoned"]);
  assert.equal(c(r.scene, "goblin").exhaustion, 1);
  assert.match(r.result.text, /Goblin is Poisoned\. Goblin gains a level of Exhaustion \(1\)\.$/);
  Object.assign(c(s, "pc"), { hp: 0, dying: true });
  assert.deepEqual(c(ok(resolveSave(s, { targets: ["Tomas"], ability: "con", dc: 15, conditions: ["Poisoned"] }, faces([2, 20]))).scene, "pc").conditions, ["Poisoned"]);
  assert.deepEqual(resolveSave(s, { targets: ["Orc"], ability: "dex", dc: 10, cover: [{ target: "Goblin", cover: "half" }] }, faces()), { error: "Goblin isn't one of the targets: cover is a target's." });
  c(s, "orc").conditions = ["Stunned"];
  assert.equal(ok(resolveSave(s, { targets: ["Orc"], ability: "dex", dc: 10 }, faces())).result.saves[0]!.auto, "Stunned");
});

test("Legendary Resistance is kept when failing changes nothing (immune to the damage, no condition)", () => {
  const s = saving();
  Object.assign(c(s, "orc"), { legendary: 3, immune: ["fire"] });
  const r = ok(resolveSave(s, { targets: ["Orc"], ability: "dex", dc: 15, damage: [{ dice: "1d6", type: "fire" }] }, faces([3, 6], [2, 20])));
  assert.deepEqual([r.result.saves[0]!.saved, c(r.scene, "orc").legendary], [false, 3]);
  const poisoned = ok(resolveSave(s, { targets: ["Orc"], ability: "dex", dc: 15, damage: [{ dice: "1d6", type: "fire" }], conditions: ["Poisoned"] }, faces([3, 6], [2, 20])));
  assert.deepEqual([poisoned.result.saves[0]!.saved, c(poisoned.scene, "orc").legendary], [true, 2]);
});

test("a target at 0 HP is skipped; an unknown target, a repeated one or none is an error; no save bonus rolls +0 and says so", () => {
  const s = saving();
  c(s, "goblin").hp = 0;
  const r = ok(resolveSave(s, { targets: ["Goblin", "Orc"], ability: "dex", dc: 10 }, faces([12, 20])));
  assert.deepEqual(r.result.saves.map((x) => x.target), ["Orc"]);
  assert.match(r.result.text, /^Goblin is at 0 HP: skipped\. Orc DEX save/);
  assert.deepEqual(resolveSave(s, { targets: ["Bugbear"], ability: "dex", dc: 10 }, faces()), { error: 'No combatant "Bugbear". In the scene: Tomas, Goblin, Orc.' });
  assert.deepEqual(resolveSave(s, { targets: ["Orc", "orc"], ability: "dex", dc: 10 }, faces()), { error: "Orc is named twice." });
  assert.deepEqual(resolveSave(s, { targets: [], ability: "dex", dc: 10 }, faces()), { error: "Name at least one creature that saves." });
  delete c(s, "orc").saves;
  assert.match(ok(resolveSave(s, { targets: ["Orc"], ability: "dex", dc: 10 }, faces([12, 20]))).result.text, /^Orc DEX save 1d20 = \[12\] = 12 vs DC 10 \(no DEX save in the scene: \+0\): success\.$/);
});

test("Topple's CON save spends Legendary Resistance and takes Exhaustion's penalty", () => {
  const s = saving();
  c(s, "pc").attacks = [{ name: "Maul", toHit: 5, damage: [{ dice: "2d6+3", type: "bludgeoning" }], mastery: "Topple", mod: 3 }];
  c(s, "pc").prof = 2;
  Object.assign(c(s, "orc"), { legendary: 2, exhaustion: 1 });
  const r = ok(resolveAttack(s, { attacker: "pc", attack: "Maul", target: "orc" }, faces([15, 20], [1, 6], [1, 6], [11, 20])));
  assert.match(r.result.text, /Topple: Orc CON save 1d20\+1 = \[11\] \+ 1 = 12 vs DC 13 \(Exhaustion 1: -2\): fail; Legendary Resistance: success instead \(1 left\)\.$/);
  assert.equal(c(r.scene, "orc").conditions, undefined);
});

test("the save tool through a Session: saved once; its description tells the model the tool rolls and halves", async () => {
  const m = memory(saving(), faces([4, 8], [2, 20])), { save } = dndTools(() => m.session);
  const r = await save.execute({ targets: ["Goblin"], ability: "dex", dc: 13, damage: [{ dice: "1d8", type: "radiant" }], half: false }, undefined);
  assert.ok(!("error" in r) && r.saves[0]!.damage?.dealt === 4);
  assert.equal(m.saves, 1);
  assert.ok(!save.inputSchema.safeParse({ targets: ["Goblin"], ability: "dexterity", dc: 13 }).success);
  for (const w of ["never roll", "once", "half", "{error} changed nothing"]) assert.ok(save.description.toLowerCase().includes(w.toLowerCase()), w);
});
