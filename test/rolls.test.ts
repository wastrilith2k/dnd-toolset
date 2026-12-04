// Crit range, Halfling Luck, Savage Attacker, Heroic Inspiration on a damage die, once-a-turn dice, legendary actions beyond attacks and the action a
// monster's ability takes (docs/plans/2026-12-02-c12-rolls.md). All through dndTools with the schema parsed first. Rules paraphrased from the System
// Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0
// (https://creativecommons.org/licenses/by/4.0/legalcode).
import { test } from "node:test";
import assert from "node:assert/strict";
import { startTurn } from "../src/scene.ts";
import { dndTools } from "../src/tools.ts";
import { seeded } from "../src/dice.ts";
import type { Rng } from "../src/dice.ts";
import type { Combatant, Scene } from "../src/types.ts";
import { faces, memory, scene } from "./helpers.ts";

const c = (s: Scene, id: string) => s.combatants.find((x) => x.id === id)!;
const set = (s: Scene, id: string, more: Partial<Combatant>) => { Object.assign(c(s, id), more); return s; };
const SAVES = { str: 0, dex: 0, con: 0, int: 0, wis: 0, cha: 0 };
/** Tomas with a Rapier (+5, 1d8, mod +3 in the dice); the Orc AC 30 with 300 HP (a 19 or 20 only crits it) */
const fight = (): Scene => {
  const s = scene();
  set(s, "pc", { level: 9, prof: 4, checks: { str: 3, dex: 3 }, saves: SAVES, attacks: [{ name: "Rapier", toHit: 5, finesse: true, damage: [{ dice: "1d8", type: "piercing" }] },
    { name: "Maul", toHit: 5, damage: [{ dice: "2d6", type: "bludgeoning" }] }] });
  set(s, "orc", { ac: 30, hp: 300, maxHp: 300, saves: SAVES });
  return s;
};
const play = (s: Scene, rng: Rng) => {
  const m = memory(s, rng);
  const tools = dndTools(() => m.session) as unknown as Record<string, { inputSchema: { parse(x: unknown): unknown }; execute(i: unknown, c: unknown): Promise<Record<string, unknown>> }>;
  return { m, call: (tool: string, input: unknown) => tools[tool]!.execute(tools[tool]!.inputSchema.parse(input), undefined) };
};
const stab = { attacker: "Tomas", attack: "Rapier", target: "Orc" };

test("Improved Critical: a 19 is a Critical Hit and hits whatever the AC; Superior Critical: an 18", async () => {
  const hit = async (trait: string | undefined, face: number) => {
    const { call } = play(set(fight(), "pc", { traits: trait ? [trait] : [] }), faces([face, 20], [3, 8], [4, 8]));
    const out = await call("attack", stab);
    return { hit: out.hit, crit: out.crit };
  };
  assert.deepEqual(await hit("Improved Critical", 19), { hit: true, crit: true });
  assert.deepEqual(await hit(undefined, 19), { hit: false, crit: false });
  assert.deepEqual(await hit("Improved Critical", 18), { hit: false, crit: false });
  assert.deepEqual(await hit("Superior Critical", 18), { hit: true, crit: true });
  const spell = play(set(fight(), "pc", { traits: ["Improved Critical"], attacks: [{ name: "Fire Bolt", toHit: 5, spell: true, ranged: true, damage: [{ dice: "1d10", type: "fire" }] }] }), faces([19, 20]));
  assert.equal((await spell.call("attack", { attacker: "Tomas", attack: "Fire Bolt", target: "Orc" })).crit, false, "weapon and Unarmed Strike attacks only");
});

test("Halfling Luck: a natural 1 on a D20 Test is rerolled, and the new roll stands", async () => {
  const lucky = play(set(fight(), "pc", { traits: ["Halfling Luck"], attacks: [{ name: "Rapier", toHit: 40, damage: [{ dice: "1d8", type: "piercing" }] }] }), faces([1, 20], [15, 20], [4, 8]));
  const out = await lucky.call("attack", stab);
  assert.equal(out.hit, true, "1 + 40 would miss on a natural 1; the reroll 15 hits");
  assert.match(String(out.text), /Halfling Luck/);
  const plain = play(set(fight(), "pc", { attacks: [{ name: "Rapier", toHit: 40, damage: [{ dice: "1d8", type: "piercing" }] }] }), faces([1, 20]));
  assert.equal((await plain.call("attack", stab)).hit, false);
  const save = play(set(set(fight(), "orc", { traits: ["Halfling Luck"] }), "pc", { level: 5 }), faces([1, 20], [18, 20]));
  const saved = await save.call("save", { targets: ["Orc"], ability: "dex", dc: 12 });
  assert.match(JSON.stringify(saved), /Halfling Luck/);
  const check = play(set(fight(), "pc", { traits: ["Halfling Luck"] }), faces([1, 20], [12, 20]));
  assert.match(String((await check.call("check", { who: "Tomas", ability: "str", dc: 10 })).text), /Halfling Luck/);
});

test("Savage Attacker: once a turn on a weapon hit the damage dice are rolled twice and the better one used", async () => {
  const s = () => startTurn(set(fight(), "pc", { traits: ["Savage Attacker"], attacksPerAction: 2, attacks: [{ name: "Rapier", toHit: 40, damage: [{ dice: "1d8", type: "piercing" }] }] }), "pc", seeded(1));
  const a = play(s(), faces([15, 20], [2, 8], [7, 8], [15, 20], [3, 8]));
  const first = await a.call("attack", stab);
  assert.equal((first.damage as { parts: { amount: number }[] }).parts[0]!.amount, 7);
  const second = await a.call("attack", stab);
  assert.equal((second.damage as { parts: { amount: number }[] }).parts[0]!.amount, 3, "once a turn: the second hit rolls once");
});

test("Heroic Inspiration rerolls the lowest damage die when asked, and is spent", async () => {
  const { m, call } = play(set(fight(), "pc", { heroic: true, attacks: [{ name: "Maul", toHit: 40, damage: [{ dice: "2d6", type: "bludgeoning" }] }] }), faces([15, 20], [1, 6], [6, 6], [4, 6]));
  const out = await call("attack", { attacker: "Tomas", attack: "Maul", target: "Orc", heroicDamage: true });
  assert.equal((out.damage as { parts: { amount: number }[] }).parts[0]!.amount, 10, "the 1 rerolled to a 4");
  assert.equal(c(m.scene, "pc").heroic, undefined);
  const none = play(set(fight(), "pc", { attacks: [{ name: "Maul", toHit: 40, damage: [{ dice: "2d6", type: "bludgeoning" }] }] }), faces([15, 20], [1, 6], [6, 6]));
  assert.match(String((await none.call("attack", { attacker: "Tomas", attack: "Maul", target: "Orc", heroicDamage: true })).text), /no Heroic Inspiration/);
});

test("Colossus Slayer: an extra 1d8 once a turn on a weapon hit when the target is missing HP; doubled on a critical hit", async () => {
  const ranger = () => startTurn(set(set(fight(), "pc", { onceDice: [{ name: "Colossus Slayer", dice: "1d8", hurtOnly: true }], attacksPerAction: 2, attacks: [{ name: "Rapier", toHit: 40, damage: [{ dice: "1d8", type: "piercing" }] }] }), "orc", { hp: 100 }), "pc", seeded(1));
  const a = play(ranger(), faces([15, 20], [3, 8], [5, 8], [15, 20], [2, 8]));
  const first = await a.call("attack", stab);
  assert.equal((first.damage as { parts: { amount: number }[] }).parts.map((p) => p.amount).join(","), "3,5");
  assert.match(String(first.text), /Colossus Slayer/);
  const second = await a.call("attack", stab);
  assert.equal((second.damage as { parts: { amount: number }[] }).parts.length, 1, "once a turn");
  const whole = play(set(ranger(), "orc", { hp: 300 }), faces([15, 20], [3, 8]));
  assert.equal(((await whole.call("attack", stab)).damage as { parts: unknown[] }).parts.length, 1, "the target isn't missing any HP");
  const crit = play(ranger(), faces([20, 20], [3, 8], [4, 8], [5, 8], [6, 8]));
  const hit = await crit.call("attack", stab);
  assert.equal((hit.damage as { parts: { amount: number }[] }).parts.map((p) => p.amount).join(","), "7,11", "both dice doubled");
});

test("a legendary action can be a save or an effect, with the same limits as an attack", async () => {
  const lair = (): Scene => {
    const s = startTurn(set(fight(), "goblin", { legendaryActions: 2, attacksPerAction: 1 }), "pc", seeded(1));
    return s;
  };
  const { m, call } = play(lair(), seeded(5));
  const burst = { targets: ["Tomas"], ability: "dex", dc: 40, by: "Goblin", source: "a gout of flame", damage: [{ dice: "1d6", type: "fire" }], legendaryAction: true };
  assert.equal((await call("save", burst)).error, undefined);
  assert.equal(c(m.scene, "goblin").legendarySpent, 1);
  assert.match(String((await call("save", burst)).error), /after this turn already/);
  const own = play(startTurn(set(fight(), "goblin", { legendaryActions: 2 }), "goblin", seeded(1)), seeded(5));
  assert.match(String((await own.call("save", burst)).error), /another creature's turn/);
  const none = play(lair(), seeded(5));
  assert.match(String((await none.call("save", { ...burst, by: "Orc" })).error), /no legendary actions/);
});

test("a monster's listed save ability is its action: Fire Breath and a full Multiattack don't share a turn", async () => {
  const dragon = (): Scene => startTurn(set(fight(), "orc", { attacksPerAction: 2, recharge: [{ name: "Fire Breath", min: 5 }], attacks: [{ name: "Claw", toHit: 40, damage: [{ dice: "1d6", type: "slashing" }] }] }), "orc", seeded(1));
  const breath = { targets: ["Tomas"], ability: "dex", dc: 40, by: "Orc", source: "Fire Breath", damage: [{ dice: "2d6", type: "fire" }] };
  const a = play(dragon(), seeded(5));
  assert.equal((await a.call("save", breath)).error, undefined);
  assert.match(String((await a.call("attack", { attacker: "Orc", attack: "Claw", target: "Tomas" })).error), /action|Action Surge/);
  const b = play(dragon(), seeded(5));
  assert.equal((await b.call("attack", { attacker: "Orc", attack: "Claw", target: "Tomas" })).error, undefined);
  assert.match(String((await b.call("save", { ...breath, source: "Fire Breath" })).error), /action/);
});

// from the review
test("an ability that replaces one attack of the Attack action counts as that attack, not the whole action", async () => {
  const fighter = () => startTurn(set(fight(), "pc", { attacksPerAction: 2, uses: [{ name: "Breath Weapon", left: 2, max: 2, back: "long", replaces: true }], attacks: [{ name: "Rapier", toHit: 40, damage: [{ dice: "1d8", type: "piercing" }] }] }), "pc", seeded(1));
  const a = play(fighter(), seeded(5));
  const breath = { targets: ["Orc"], ability: "dex", dc: 40, by: "Tomas", source: "Breath Weapon", damage: [{ dice: "2d10", type: "fire" }] }; // (C22) a level 9 Dragonborn's 2d10: other dice are refused
  assert.equal((await a.call("save", breath)).error, undefined);
  assert.equal((await a.call("attack", stab)).error, undefined, "the other attack of the two");
  assert.match(String((await a.call("attack", stab)).error), /attack/, "two in all");
  const b = play(fighter(), seeded(5));
  await b.call("attack", stab);
  assert.equal((await b.call("save", breath)).error, undefined, "an attack, then the breath in its place");
  assert.equal(c(b.m.scene, "pc").uses![0]!.left, 1);
  const dragon = play(startTurn(set(fight(), "orc", { attacksPerAction: 3, recharge: [{ name: "Sleep Breath", min: 5, replaces: true }], attacks: [{ name: "Claw", toHit: 40, damage: [{ dice: "1d6", type: "slashing" }] }] }), "orc", seeded(1)), seeded(5));
  assert.equal((await dragon.call("save", { ...breath, by: "Orc", source: "Sleep Breath", targets: ["Tomas"] })).error, undefined);
  assert.equal((await dragon.call("attack", { attacker: "Orc", attack: "Claw", target: "Tomas" })).error, undefined);
  assert.equal((await dragon.call("attack", { attacker: "Orc", attack: "Claw", target: "Tomas" })).error, undefined);
  assert.match(String((await dragon.call("attack", { attacker: "Orc", attack: "Claw", target: "Tomas" })).error), /attack/);
});

test("Halfling Luck works on a player's own d20 (the tool rolls the reroll) and under Reliable Talent", async () => {
  const own = play(set(fight(), "pc", { traits: ["Halfling Luck"], hp: 0, dying: true, deathSaves: { success: 0, fail: 0 }, conditions: ["Unconscious"] }), faces([15, 20]));
  const out = await own.call("death_save", { who: "Tomas", d20: [1] });
  assert.match(String(out.text), /Halfling Luck/);
  assert.equal(c(own.m.scene, "pc").deathSaves!.fail, 0, "the 15 stands");
  const talent = play(set(fight(), "pc", { traits: ["Halfling Luck", "Reliable Talent"], skills: { Stealth: 5 } }), faces([1, 20], [18, 20]));
  assert.match(String((await talent.call("check", { who: "Tomas", ability: "dex", skill: "Stealth", dc: 10 })).text), /Halfling Luck/);
});

test("Heroic Inspiration on a damage die isn't spent when the lowest die can't be improved", async () => {
  const { m, call } = play(set(fight(), "pc", { heroic: true, attacks: [{ name: "Rapier", toHit: 40, damage: [{ dice: "1d8", type: "piercing" }] }] }), faces([15, 20], [8, 8]));
  const out = await call("attack", { ...stab, heroicDamage: true });
  assert.equal((out.damage as { parts: { amount: number }[] }).parts[0]!.amount, 8);
  assert.match(String(out.text), /can't improve/);
  assert.equal(c(m.scene, "pc").heroic, true);
});

test("Savage Attacker is for a weapon, not an Unarmed Strike; a legendary save needs a creature that can act; Initiative shows its reroll", async () => {
  const fist = startTurn(set(fight(), "pc", { traits: ["Savage Attacker"], attacks: [{ name: "Unarmed Strike", toHit: 40, damage: [{ dice: "1d4", type: "bludgeoning" }] }] }), "pc", seeded(1));
  const a = play(fist, faces([15, 20], [2, 4]));
  assert.doesNotMatch(String((await a.call("attack", { attacker: "Tomas", attack: "Unarmed Strike", target: "Orc" })).text), /Savage Attacker/);
  const stunned = play(startTurn(set(set(fight(), "goblin", { legendaryActions: 2, conditions: ["Stunned"] }), "orc", {}), "pc", seeded(1)), seeded(5));
  assert.match(String((await stunned.call("save", { targets: ["Tomas"], ability: "dex", dc: 40, by: "Goblin", source: "a gout", damage: [{ dice: "1d6", type: "fire" }], legendaryAction: true })).error), /can't act|Stunned/);
  const init = play(set(fight(), "pc", { traits: ["Halfling Luck"], initiative: 3 }), faces([1, 20], [18, 20], [5, 20], [5, 20]));
  assert.match(String((await init.call("initiative", { who: ["Tomas"] })).text), /Halfling Luck/);
});

test("the model is told that crit range, Halfling Luck, Savage Attacker and once-a-turn dice are the tool's", () => {
  const tools = dndTools(() => memory(fight()).session);
  assert.match(tools.attack.description, /Improved Critical|Savage Attacker|Halfling Luck/);
  assert.match(JSON.stringify(tools.attack.inputSchema.toJSONSchema()), /heroicDamage/);
});
