// C23a: the SRD's other lasting spells by name (effects-more.ts), through dndTools with the input schema parsed. Rules paraphrased from the
// System Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0
// (https://creativecommons.org/licenses/by/4.0/legalcode).
import { test } from "node:test";
import assert from "node:assert/strict";
import { seeded } from "../src/dice.ts";
import { EFFECTS } from "../src/lasting.ts";
import { MORE_EFFECTS } from "../src/effects-more.ts";
import { c, fight, mine, play, set } from "./features-helpers.ts";

const ok = (out: Record<string, unknown>) => { assert.equal(out.error, undefined, String(out.error)); return String(out.text); };
const no = (out: Record<string, unknown>, re: RegExp) => assert.match(String(out.error), re);
const SLOTS = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((level) => ({ level, left: 2, max: 2 }));
const caster = (spellDc = 30) => set(fight(), "pc", { slots: structuredClone(SLOTS), spellDc, spellMod: 4, hp: 20, maxHp: 20 });
const left = (p: ReturnType<typeof play>, level: number) => c(p.m.scene, "pc").slots!.find((x) => x.level === level)!.left;
const on = (p: ReturnType<typeof play>, name: string) => p.m.scene.lasting!.find((l) => l.name === name)!;

test("Aid: 5 HP and maximum a slot level above 1, for 8 hours, with no concentration; custom is refused for a spell the tool knows", async () => {
  const p = play(mine(caster()), seeded(3));
  no(await p.call("effect", { caster: "Tomas", name: "Aid", targets: ["Tomas"], custom: { maxHp: 50 } }), /Aid/);
  ok(await p.call("effect", { caster: "Tomas", name: "Aid", targets: ["Tomas"], level: 3 }));
  assert.deepEqual([c(p.m.scene, "pc").hp, c(p.m.scene, "pc").maxHp, left(p, 3), on(p, "Aid").left, c(p.m.scene, "pc").concentrating], [30, 30, 1, 4799, undefined]);
});

test("Stoneskin, Protection from Energy and Fire Shield: Resistance, the caster's pick, and the shield's 2d8 back", async () => {
  const p = play(mine(caster()), seeded(3));
  ok(await p.call("effect", { caster: "Tomas", name: "Stoneskin", targets: ["Tomas"] }));
  assert.deepEqual([on(p, "Stoneskin").mods?.resist, left(p, 4), c(p.m.scene, "pc").concentrating], [["bludgeoning", "piercing", "slashing"], 1, "Stoneskin"]);
  const q = play(mine(caster()), seeded(3));
  no(await q.call("effect", { caster: "Tomas", name: "Protection from Energy", targets: ["Tomas"] }), /acid, cold, fire, lightning, thunder/);
  ok(await q.call("effect", { caster: "Tomas", name: "Protection from Energy", targets: ["Tomas"], damageType: "fire" }));
  assert.deepEqual(on(q, "Protection from Energy").mods?.resist, ["fire"]);
  const r = play(mine(caster()), seeded(3));
  no(await r.call("effect", { caster: "Tomas", name: "Fire Shield" }), /warm, chill/);
  ok(await r.call("effect", { caster: "Tomas", name: "Fire Shield", choice: "chill" }));
  assert.deepEqual([on(r, "Fire Shield").mods?.resist, on(r, "Fire Shield").retaliate, on(r, "Fire Shield").left], [["fire"], { dice: "2d8", type: "cold" }, 99]);
});

test("Magic Weapon: a Bonus Action, +1, +2 with a level 3 slot, +3 with a level 6", async () => {
  for (const [level, n] of [[2, 1], [3, 2], [6, 3]] as const) {
    const p = play(mine(caster()), seeded(3));
    ok(await p.call("effect", { caster: "Tomas", name: "Magic Weapon", targets: ["Tomas"], level, weapon: "Greatsword" })); // (C28) the weapon touched
    assert.deepEqual([on(p, "Magic Weapon").mods?.attack, p.m.scene.turn!.bonus, p.m.scene.turn!.magic, on(p, "Magic Weapon").left], [`+${n}`, "Magic Weapon", undefined, 599]);
  }
});

test("Death Ward leaves 1 HP once; Protection from Poison ends Poisoned; Freedom of Movement takes a creature a slot level", async () => {
  const p = play(mine(caster()), seeded(3));
  ok(await p.call("effect", { caster: "Tomas", name: "Death Ward", targets: ["Tomas"] }));
  ok(await p.call("damage", { targets: ["Tomas"], damage: [{ dice: "90", type: "fire" }] }));
  assert.equal(c(p.m.scene, "pc").hp, 1);
  assert.ok(!p.m.scene.lasting?.some((l) => l.name === "Death Ward"));
  const q = play(mine(set(caster(), "pc", { conditions: ["Poisoned"] })), seeded(3));
  ok(await q.call("effect", { caster: "Tomas", name: "Protection from Poison", targets: ["Tomas"] }));
  assert.ok(!c(q.m.scene, "pc").conditions?.includes("Poisoned"));
  assert.deepEqual(on(q, "Protection from Poison").mods, { resist: ["poison"], advVs: ["poisoned"] });
  const r = play(mine(caster()), seeded(3));
  no(await r.call("effect", { caster: "Tomas", name: "Freedom of Movement", targets: ["Tomas", "Orc"] }), /1/);
  ok(await r.call("effect", { caster: "Tomas", name: "Freedom of Movement", targets: ["Tomas", "Orc"], level: 5 }));
  assert.match(JSON.stringify(await r.call("condition", { who: "Tomas", add: ["Restrained"] })), /immune/i);
});

test("Beacon of Hope: healing its bearers receive is the dice's maximum", async () => {
  const s = caster();
  set(s, "pc", { hp: 1, maxHp: 60 });
  const p = play(mine(s), seeded(3));
  ok(await p.call("effect", { caster: "Tomas", name: "Beacon of Hope", targets: ["Tomas"] }));
  ok(await p.call("turn", { actor: "Orc" })); ok(await p.call("turn", { actor: "Tomas" }));
  ok(await p.call("heal", { by: "Tomas", targets: ["Tomas"], spell: "Cure Wounds" }));
  assert.equal(c(p.m.scene, "pc").hp, 1 + 16 + 4); // 2d8 at its maximum, plus the modifier
});

test("Blink rolls its d6 at the end of each of the caster's turns; Heroes' Feast raises the HP maximum by one 2d10", async () => {
  const p = play(mine(caster()), seeded(3));
  ok(await p.call("effect", { caster: "Tomas", name: "Blink" }));
  assert.match(ok(await p.call("turn", { actor: "Orc" })), /Blink: Tomas rolls \d on the d6: it (vanishes|stays)/);
  const q = play(mine(caster()), seeded(3));
  ok(await q.call("effect", { caster: "Tomas", name: "Heroes' Feast", targets: ["Tomas", "Orc"] }));
  const up = c(q.m.scene, "pc").maxHp - 20;
  assert.ok(up >= 2 && up <= 20 && c(q.m.scene, "orc").maxHp === 200 + up);
  assert.deepEqual(on(q, "Heroes' Feast").mods?.immune, ["frightened", "poisoned"]);
});

test("Holy Aura: Advantage on saves, Disadvantage against, and a Fiend that hits is blinded to the end of its next turn", async () => {
  const p = play(mine(set(caster(), "orc", { type: "fiend" })), seeded(3));
  no(await p.call("save", { source: "Holy Aura", by: "Tomas", targets: ["Orc"] }), /concentrating/);
  ok(await p.call("effect", { caster: "Tomas", name: "Holy Aura", targets: ["Tomas"] }));
  assert.equal(on(p, "Holy Aura").mods?.against, "disadvantage");
  ok(await p.call("turn", { actor: "Orc" }));
  assert.match(ok(await p.call("save", { source: "Holy Aura", by: "Tomas", targets: ["Orc"] })), /Blinded until the end of its next turn/);
  assert.equal(left(p, 8), 1);
});

test("no new row shadows a core one, and each is known to the effect tool by name", async () => {
  for (const k of Object.keys(MORE_EFFECTS)) assert.equal(Object.hasOwn(EFFECTS, k), false, k);
  const p = play(mine(caster()), seeded(3));
  ok(await p.call("effect", { caster: "Tomas", name: "Foresight", targets: ["Orc"] }));
  assert.deepEqual([on(p, "Foresight").mods?.own, left(p, 9)], ["advantage", 1]);
});
