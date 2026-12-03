// Roll modifiers (docs/plans/2026-12-03-c15-modifiers.md), through dndTools with the schema parsed first. Rules paraphrased from the System Reference
// Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0
// (https://creativecommons.org/licenses/by/4.0/legalcode).
import { test } from "node:test";
import assert from "node:assert/strict";
import { seeded } from "../src/dice.ts";
import type { Rng } from "../src/dice.ts";
import { startTurn } from "../src/scene.ts";
import { dndTools } from "../src/tools.ts";
import type { Combatant, Scene } from "../src/types.ts";
import { faces, memory, scene } from "./helpers.ts";

const c = (s: Scene, id: string) => s.combatants.find((x) => x.id === id)!;
const set = (s: Scene, id: string, more: Partial<Combatant>) => { Object.assign(c(s, id), more); return s; };
const SAVES = { str: 0, dex: 0, con: 0, int: 0, wis: 0, cha: 0 };
const fight = (): Scene => {
  const s = scene();
  set(s, "pc", { level: 9, prof: 4, checks: { str: 3, dex: 3, cha: 3, wis: 1 }, saves: SAVES, slots: [{ level: 2, left: 3, max: 3 }, { level: 8, left: 1, max: 1 }, { level: 9, left: 1, max: 1 }],
    attacks: [{ name: "Greatsword", toHit: 40, damage: [{ dice: "2d6+3", type: "slashing" }], mod: 3, twoHanded: true },
      { name: "Dagger", toHit: 40, damage: [{ dice: "1d4+3", type: "piercing" }], mod: 3, light: true, finesse: true }] });
  set(s, "orc", { hp: 200, maxHp: 200, saves: SAVES, attacks: [{ name: "Greataxe", toHit: 40, damage: [{ dice: "1d12", type: "slashing" }] }] });
  set(s, "goblin", { hp: 200, maxHp: 200, saves: SAVES });
  return s;
};
const play = (s: Scene, rng: Rng = seeded(5)) => {
  const m = memory(s, rng);
  const tools = dndTools(() => m.session) as unknown as Record<string, { inputSchema: { parse(x: unknown): unknown }; execute(i: unknown, c: unknown): Promise<Record<string, unknown>> }>;
  return { m, call: (tool: string, input: unknown) => tools[tool]!.execute(tools[tool]!.inputSchema.parse(input), undefined) };
};
const swing = { attacker: "Tomas", attack: "Greatsword", target: "Orc" };
const parts = (out: Record<string, unknown>) => (out.damage as { parts: { amount: number }[] }).parts.map((p) => p.amount);
const dice = (out: Record<string, unknown>) => (out.d20 as number[]).length;

test("a creature that sees the Invisible takes no penalty against it and gives it no Advantage", async () => {
  const hidden = () => set(fight(), "orc", { conditions: ["Invisible"] });
  assert.equal(dice(await play(hidden()).call("attack", swing)), 2);
  for (const trait of ["See Invisibility", "Truesight", "Blindsight"]) {
    assert.equal(dice(await play(set(hidden(), "pc", { traits: [trait] })).call("attack", swing)), 1, trait);
    assert.equal(dice(await play(set(hidden(), "pc", { traits: [trait] })).call("attack", { attacker: "Orc", attack: "Greataxe", target: "Tomas" })), 1, `${trait}: the unseen attacker`);
  }
  const spell = play(hidden());
  assert.equal((await spell.call("effect", { caster: "Tomas", name: "See Invisibility", level: 2 })).error, undefined);
  assert.equal(dice(await spell.call("attack", swing)), 1);
});

test("Great Weapon Fighting: a 1 or 2 on a two-handed weapon's damage counts as 3; Two-Weapon Fighting keeps the off-hand modifier", async () => {
  const gwf = await play(set(fight(), "pc", { traits: ["Great Weapon Fighting"] }), faces([15, 20], [1, 6], [2, 6])).call("attack", swing);
  assert.deepEqual(parts(gwf), [9]);
  const plain = await play(fight(), faces([15, 20], [1, 6], [2, 6])).call("attack", swing);
  assert.deepEqual(parts(plain), [6]);
  const off = async (traits: string[]) => {
    const p = play(startTurn(set(fight(), "pc", { traits, attacksPerAction: 1 }), "pc", seeded(1)), faces([15, 20], [2, 4], [15, 20], [2, 4]));
    await p.call("attack", { attacker: "Tomas", attack: "Dagger", target: "Orc" });
    return parts(await p.call("attack", { attacker: "Tomas", attack: "Dagger", target: "Orc", offhand: true }));
  };
  assert.deepEqual(await off([]), [2]);
  assert.deepEqual(await off(["Two-Weapon Fighting"]), [5]);
});

test("Dwarven Resilience, Fey Ancestry and Brave: Advantage on saves against their condition, the repeat saves too", async () => {
  for (const [trait, condition] of [["Dwarven Resilience", "Poisoned"], ["Fey Ancestry", "Charmed"], ["Brave", "Frightened"]] as const) {
    const s = () => set(fight(), "orc", { traits: [trait] });
    const hit = await play(s()).call("save", { targets: ["Orc"], ability: "wis", dc: 40, by: "Tomas", source: "a hex", conditions: [condition], repeat: true });
    assert.equal(((hit.saves as { d20: number[] }[])[0]!.d20).length, 2, trait);
    const other = await play(s()).call("save", { targets: ["Orc"], ability: "wis", dc: 40, conditions: ["Prone"] });
    assert.equal(((other.saves as { d20: number[] }[])[0]!.d20).length, 1);
    const turn = play(startTurn(s(), "orc", seeded(1)));
    await turn.call("save", { targets: ["Orc"], ability: "wis", dc: 40, by: "Tomas", source: "a hex", conditions: [condition], repeat: true });
    assert.match(String((await turn.call("turn", { actor: "pc" })).text), new RegExp(`${trait}: Advantage`));
  }
});

test("Grappler: Advantage against the creature it grapples, and a grapple with the Unarmed Strike that hit, once a turn", async () => {
  const fist = () => startTurn(set(fight(), "pc", { traits: ["Grappler"], attacksPerAction: 1, attacks: [{ name: "Unarmed Strike", toHit: 40, damage: [{ dice: "4", type: "bludgeoning" }] }] }), "pc", seeded(1));
  const p = play(fist(), faces([15, 20], [1, 20], [15, 20], [15, 20], [15, 20]));
  await p.call("attack", { attacker: "Tomas", attack: "Unarmed Strike", target: "Orc" });
  assert.equal((await p.call("grapple", { attacker: "Tomas", target: "Orc", punch: true })).error, undefined);
  assert.ok(c(p.m.scene, "orc").conditions?.includes("Grappled"));
  p.m.scene.turn!.attacks = 0;
  assert.equal(dice(await p.call("attack", { attacker: "Tomas", attack: "Unarmed Strike", target: "Orc" })), 2);
  assert.match(String((await play(fist()).call("grapple", { attacker: "Tomas", target: "Orc", punch: true })).error), /hit/);
});

test("armor worn without training: Disadvantage on Strength and Dexterity rolls, and no spells", async () => {
  const s = () => set(fight(), "pc", { untrained: true, armor: true });
  assert.equal(dice(await play(s()).call("attack", swing)), 2);
  assert.equal(dice(await play(s()).call("check", { who: "Tomas", ability: "dex" })), 2);
  assert.equal(dice(await play(s()).call("check", { who: "Tomas", ability: "wis" })), 1);
  const saved = await play(s()).call("save", { targets: ["Tomas"], ability: "str", dc: 10 });
  assert.equal(((saved.saves as { d20: number[] }[])[0]!.d20).length, 2);
  assert.match(String((await play(s()).call("effect", { caster: "Tomas", name: "Bless" })).error), /training/);
  assert.match(String((await play(s()).call("save", { targets: ["Orc"], dc: 15, source: "Fireball", by: "Tomas", level: 3 })).error), /training/);
});

test("Resistance takes 1d4 off damage of its type, once a turn; Reduce takes 1d4 off weapon damage, never below 1", async () => {
  const w = play(fight(), faces([3, 4], [2, 4]));
  assert.equal((await w.call("effect", { caster: "Tomas", name: "Resistance", targets: ["Orc"], damageType: "fire" })).error, undefined);
  await w.call("damage", { targets: ["Orc"], damage: [{ dice: "10", type: "fire" }] });
  assert.equal(c(w.m.scene, "orc").hp, 193);
  w.m.scene.turn ??= { actor: "pc" };
  await w.call("damage", { targets: ["Orc"], damage: [{ dice: "10", type: "fire" }] });
  assert.equal(c(w.m.scene, "orc").hp, 183, "once a turn");
  const small = play(fight(), faces([15, 20], [1, 6], [1, 6], [4, 4], [10, 20], [12, 20]));
  assert.equal((await small.call("effect", { caster: "Tomas", name: "Reduce", targets: ["Tomas"], level: 2 })).error, undefined);
  const out = await small.call("attack", swing);
  assert.equal(parts(out).reduce((a, b) => a + b, 0), 1);
  const str = await small.call("check", { who: "Tomas", ability: "str" }).catch((e) => ({ error: String(e) }));
  assert.equal(dice(str as Record<string, unknown>), 2);
});

test("Life Drain lowers the HP maximum by the damage; a Swarm regains nothing", async () => {
  const wight = set(fight(), "orc", { attacks: [{ name: "Life Drain", toHit: 40, damage: [{ dice: "2d6", type: "necrotic" }], lowersMax: true }] });
  const p = play(wight, faces([15, 20], [4, 6], [5, 6]));
  await p.call("attack", { attacker: "Orc", attack: "Life Drain", target: "Tomas" });
  assert.deepEqual([c(p.m.scene, "pc").maxHp, c(p.m.scene, "pc").hp], [21, 21]);
  const swarm = play(set(fight(), "goblin", { traits: ["Swarm"], hp: 5 }));
  await swarm.call("heal", { targets: ["Goblin"], dice: "2d4" });
  await swarm.call("heal", { targets: ["Goblin"], amount: 5, temp: true });
  assert.deepEqual([c(swarm.m.scene, "goblin").hp, c(swarm.m.scene, "goblin").tempHp], [5, undefined]);
});

test("Sorcerous Burst: each 8 adds another d8, up to the caster's spellcasting modifier", async () => {
  const s = () => set(fight(), "pc", { checks: { cha: 2 }, attacks: [{ name: "Sorcerous Burst", toHit: 40, spell: true, ranged: true, damage: [{ dice: "2d8", type: "fire" }] }] });
  const out = await play(s(), faces([15, 20], [8, 8], [8, 8], [8, 8], [3, 8])).call("attack", { attacker: "Tomas", attack: "Sorcerous Burst", target: "Orc" });
  assert.equal(parts(out).reduce((a, b) => a + b, 0), 8 + 8 + 8 + 3, "two more dice at most");
});

test("Power Word Kill and Power Word Stun go by Hit Points", async () => {
  const weak = play(set(fight(), "orc", { hp: 100 }));
  await weak.call("damage", { targets: ["Orc"], source: "Power Word Kill", by: "Tomas" });
  assert.equal(c(weak.m.scene, "orc").hp, 0);
  const strong = play(fight(), faces(...Array.from({ length: 12 }, () => [3, 12] as [number, number])));
  await strong.call("damage", { targets: ["Orc"], source: "Power Word Kill", by: "Tomas" });
  assert.equal(c(strong.m.scene, "orc").hp, 200 - 36);
  const stunned = play(set(fight(), "orc", { hp: 150 }));
  await stunned.call("effect", { caster: "Tomas", name: "Power Word Stun", targets: ["Orc"], dc: 40 });
  assert.ok(c(stunned.m.scene, "orc").conditions?.includes("Stunned"));
  assert.ok(stunned.m.scene.lasting?.[0]?.repeat);
  const big = play(fight());
  const out = await big.call("effect", { caster: "Tomas", name: "Power Word Stun", targets: ["Orc"], dc: 15 });
  assert.equal(c(big.m.scene, "orc").conditions, undefined);
  assert.match(String(out.text), /Speed/);
});

test("roll: dice with no target; Healer's Kit stabilizes without a check", async () => {
  const p = play(fight(), faces([7, 10]));
  const out = await p.call("roll", { dice: "1d10", reason: "Confusion" });
  assert.equal(out.total, 7);
  assert.ok((await p.call("roll", { dice: "banana" })).error);
  const down = play(startTurn(set(fight(), "orc", { hp: 0, dying: true, deathSaves: { success: 0, fail: 1 }, conditions: ["Unconscious"] }), "pc", seeded(1)), faces());
  assert.equal((await down.call("check", { who: "Tomas", ability: "wis", stabilize: "Orc", kit: true })).error, undefined);
  assert.equal(c(down.m.scene, "orc").stable, true);
});

test("C14's notes: a curly uses name is spent; reduce takes spaces and refuses 0", async () => {
  const held = async () => {
    const p = play(startTurn(set(fight(), "pc", { traits: ["Stone's Endurance", "Shield Wall"], checks: { con: 3 }, ac: 10, uses: [{ name: "Stone’s Endurance", left: 0, max: 3 }] }), "orc", seeded(1)), faces([15, 20], [10, 12], [4, 12], [3, 8]));
    await p.call("attack", { attacker: "Orc", attack: "Greataxe", target: "Tomas", hold: true });
    return p;
  };
  assert.match(String((await (await held()).call("react", { reaction: "Stone's Endurance" })).error), /left/);
  assert.equal((await (await held()).call("react", { reaction: "Shield Wall", reduce: "1d8 + 3" })).error, undefined);
  assert.ok((await (await held()).call("react", { reaction: "Shield Wall", reduce: "0" })).error);
});

test("a drain by one damage type, a drain from a save (the Wight's), and Heroism on a Swarm", async () => {
  const golem = set(fight(), "orc", { attacks: [{ name: "Slam", toHit: 40, damage: [{ dice: "1d10", type: "bludgeoning" }, { dice: "1d12", type: "acid" }], lowersMax: "acid" }] });
  const p = play(golem, faces([15, 20], [6, 10], [4, 12]));
  await p.call("attack", { attacker: "Orc", attack: "Slam", target: "Tomas" });
  assert.equal(c(p.m.scene, "pc").maxHp, 26);
  const wight = play(fight(), faces([6, 8], [1, 20]));
  const out = await wight.call("save", { targets: ["Tomas"], ability: "con", dc: 40, by: "Orc", source: "Life Drain", damage: [{ dice: "1d8", type: "necrotic" }], lowersMax: true });
  assert.equal(out.error, undefined);
  assert.equal(c(wight.m.scene, "pc").maxHp, 24);
  const swarm = play(set(fight(), "goblin", { traits: ["Swarm"] }));
  await swarm.call("effect", { caster: "Tomas", name: "Heroism", targets: ["Goblin"], level: 1, mod: 3, free: true });
  await swarm.call("turn", { actor: "goblin" });
  assert.equal(c(swarm.m.scene, "goblin").tempHp, undefined);
});
