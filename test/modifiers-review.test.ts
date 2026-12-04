// The C15 review's findings, through dndTools with the schema parsed first. Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the
// Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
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
const fist = { name: "Unarmed Strike", toHit: 40, damage: [{ dice: "4", type: "bludgeoning" }] };
const fight = (): Scene => {
  const s = scene();
  set(s, "pc", { level: 9, prof: 4, checks: { str: 3, dex: 3, cha: 3, wis: 1 }, saves: SAVES, slots: [{ level: 1, left: 3, max: 3 }, { level: 6, left: 1, max: 1 }, { level: 9, left: 1, max: 1 }],
    attacks: [fist, { name: "Greatsword", toHit: 40, damage: [{ dice: "2d6+3+1d4", type: "slashing" }], mod: 3, twoHanded: true }] });
  set(s, "orc", { hp: 200, maxHp: 200, saves: SAVES });
  set(s, "goblin", { hp: 200, maxHp: 200, saves: SAVES });
  return s;
};
const play = (s: Scene, rng: Rng = seeded(5)) => {
  const m = memory(s, rng);
  const tools = dndTools(() => m.session) as unknown as Record<string, { inputSchema: { parse(x: unknown): unknown }; execute(i: unknown, c: unknown): Promise<Record<string, unknown>> }>;
  return { m, call: async (tool: string, input: unknown): Promise<Record<string, unknown>> => {
    let parsed: unknown;
    try { parsed = tools[tool]!.inputSchema.parse(input); } catch (e) { return { error: String(e) }; }
    return tools[tool]!.execute(parsed, undefined);
  } };
};
const brawler = (more: Partial<Combatant> = {}) => startTurn(set(fight(), "pc", { traits: ["Grappler", "Martial Arts"], attacksPerAction: 2, ...more }), "pc", seeded(1));
const punch = { attacker: "Tomas", target: "Orc", punch: true };
const strike = { attacker: "Tomas", attack: "Unarmed Strike", target: "Orc" };

test("Punch and Grab grapples only, follows an Attack action's strike, a held one too, and leaves the smite", async () => {
  const shove = play(brawler(), faces([15, 20], [1, 20], [1, 20]));
  await shove.call("attack", strike);
  assert.match(String((await shove.call("shove", { ...punch, prone: true })).error), /punch/, "(C20) shove doesn't take punch: refused, not ignored");
  await shove.call("shove", { attacker: "Tomas", target: "Orc", prone: true });
  assert.equal(shove.m.scene.turn!.punched, undefined, "a shove isn't Punch and Grab");
  assert.equal(shove.m.scene.turn!.attacks, 2);
  const bonus = play(brawler());
  await bonus.call("attack", { ...strike, martialArts: true });
  assert.ok((await bonus.call("grapple", punch)).error, "a Bonus Action strike");
  const both = play(brawler());
  await both.call("attack", strike);
  assert.ok((await both.call("grapple", { ...punch, martialArts: true })).error);
  const held = play(brawler());
  await held.call("attack", { ...strike, hold: true });
  await held.call("react", { reaction: "none" });
  assert.equal((await held.call("grapple", punch)).error, undefined, "a held hit that landed");
  assert.equal((await held.call("smite", { caster: "Tomas", spell: "Divine Smite", level: 1 })).error, undefined, "the smite still follows the hit");
});

test("Power Word Kill takes a level 9 slot and no dead target", async () => {
  const low = play(set(fight(), "orc", { hp: 90 }));
  assert.ok((await low.call("damage", { targets: ["Orc"], source: "Power Word Kill", by: "Tomas", level: 1 })).error);
  const dead = play(set(fight(), "orc", { hp: 0, dead: true }));
  assert.ok((await dead.call("damage", { targets: ["Orc"], source: "Power Word Kill", by: "Tomas" })).error);
});

test("Great Weapon Fighting on a second dice group and on a mark's die", async () => {
  const p = play(set(fight(), "pc", { traits: ["Great Weapon Fighting"] }), faces([15, 20], [1, 6], [2, 6], [1, 4]));
  const out = await p.call("attack", { attacker: "Tomas", attack: "Greatsword", target: "Orc" });
  assert.equal(out.error, undefined);
  assert.equal(c(p.m.scene, "orc").hp, 200 - 12);
});

test("Sorcerous Burst counts an Empowered reroll's 8", async () => {
  const s = set(fight(), "pc", { metamagic: ["Empowered"], sorcery: { left: 5, max: 5 }, attacks: [{ name: "Sorcerous Burst", toHit: 40, spell: true, ranged: true, damage: [{ dice: "2d8", type: "fire" }] }] });
  const out = await play(s, faces([15, 20], [1, 8], [2, 8], [8, 8], [8, 8], [3, 8], [3, 8])).call("attack", { attacker: "Tomas", attack: "Sorcerous Burst", target: "Orc", metamagic: ["Empowered"] });
  assert.match(String(out.text), /Sorcerous Burst's 8s add 3, 3/);
});

test("untrained armor: no Shield, no cantrip; a Wisdom attack is unhindered", async () => {
  const held = play(startTurn(set(fight(), "goblin", { untrained: true, attacks: [] }), "pc", seeded(1)));
  await held.call("attack", { attacker: "Tomas", attack: "Unarmed Strike", target: "Goblin", hold: true });
  assert.ok((await held.call("react", { reaction: "Shield" })).error);
  assert.ok((await held.call("react", { reaction: "Shield", free: true })).error);
  const s = () => set(fight(), "pc", { untrained: true });
  assert.ok((await play(s()).call("effect", { caster: "Tomas", name: "Resistance", targets: ["Orc"], damageType: "fire" })).error);
  assert.ok((await play(s()).call("save", { targets: ["Orc"], dc: 15, by: "Tomas", source: "Sacred Flame" })).error);
  assert.ok((await play(s()).call("restore", { by: "Tomas", target: "Orc", spell: "Spare the Dying" })).error);
  assert.equal((await play(s()).call("effect", { caster: "Tomas", name: "Dodge" })).error, undefined, "not a spell");
  const wis = set(s(), "pc", { attacks: [{ name: "Staff", toHit: 5, ability: "wis", damage: [{ dice: "1d6", type: "bludgeoning" }] }] });
  assert.equal(((await play(wis).call("attack", { attacker: "Tomas", attack: "Staff", target: "Orc" })).d20 as number[]).length, 1);
});

test("Dwarven Resilience against Cunning Strike's poison", async () => {
  const s = set(set(fight(), "orc", { traits: ["Dwarven Resilience"] }), "pc", { sneak: "3d6", traits: ["Cunning Strike"], attacks: [{ name: "Dagger", toHit: 40, finesse: true, damage: [{ dice: "1d4", type: "piercing" }] }] });
  const out = await play(s).call("attack", { attacker: "Tomas", attack: "Dagger", target: "Orc", ally: true, cunning: "poison" });
  assert.match(String(out.text), /Dwarven Resilience: Advantage/);
});

test("the Resistance cantrip comes off before Resistance and Vulnerability, and only its eleven types", async () => {
  const hit = async (more: Partial<Combatant>, amount: string) => {
    const p = play(set(fight(), "orc", more), faces([4, 4]));
    await p.call("effect", { caster: "Tomas", name: "Resistance", targets: ["Orc"], damageType: "fire" });
    await p.call("damage", { targets: ["Orc"], damage: [{ dice: amount, type: "fire" }] });
    return 200 - c(p.m.scene, "orc").hp;
  };
  assert.equal(await hit({ resist: ["fire"] }, "20"), 8);
  assert.equal(await hit({ vuln: ["fire"] }, "10"), 12);
  for (const damageType of ["force", "psychic", "banana"]) assert.ok((await play(fight()).call("effect", { caster: "Tomas", name: "Resistance", targets: ["Orc"], damageType })).error, damageType);
});

test("Harm drains once; a drain type must be a damage type; a Swarm healed is still cured and Aid gives it no HP", async () => {
  const harm = play(fight());
  await harm.call("save", { targets: ["Orc"], dc: 40, by: "Tomas", source: "Harm", lowersMax: true });
  assert.equal(c(harm.m.scene, "orc").maxHp, c(harm.m.scene, "orc").hp);
  assert.ok((await play(fight()).call("save", { targets: ["Orc"], dc: 10, ability: "con", damage: [{ dice: "4", type: "necrotic" }], lowersMax: "true" })).error);
  const swarm = play(set(fight(), "goblin", { traits: ["Swarm"], hp: 5, conditions: ["Blinded"] }));
  await swarm.call("heal", { targets: ["Goblin"], spell: "Heal", by: "Tomas", level: 6 });
  assert.deepEqual([c(swarm.m.scene, "goblin").hp, c(swarm.m.scene, "goblin").conditions ?? []], [5, []]);
  const aid = play(set(fight(), "goblin", { traits: ["Swarm"], hp: 5 }));
  await aid.call("effect", { caster: "Tomas", name: "Aid", level: 2, targets: ["Goblin"], free: true, custom: { maxHp: 5 } });
  assert.equal(c(aid.m.scene, "goblin").hp, 5);
});

test("a Healer's Kit is a Utilize action Haste's extra one takes; roll takes d6; the model is told the new effects", async () => {
  const s = startTurn(set(fight(), "orc", { hp: 0, dying: true, deathSaves: { success: 0, fail: 0 }, conditions: ["Unconscious"] }), "pc", seeded(1));
  s.lasting = [{ name: "Haste", by: "pc", on: "pc", mods: { haste: true } }];
  s.turn!.acted = "Dodge";
  assert.equal((await play(s).call("check", { who: "Tomas", ability: "wis", stabilize: "Orc", kit: true })).error, undefined);
  assert.equal((await play(fight()).call("roll", { dice: "d6" })).error, undefined);
  const tools = dndTools(() => memory(fight()).session);
  // (C24) the effect names moved from the schema that is sent to the tool's help
  const told = JSON.stringify(tools.effect.inputSchema.toJSONSchema()) + ((await tools.help.execute({ topic: "effect" }, undefined as never)) as { text: string }).text;
  for (const name of ["See Invisibility", "Resistance", "Reduce", "Power Word Stun"]) assert.match(told, new RegExp(name));
});

// found by the playtest
test("a knocked out creature that then drops and rolls a natural 20 on its death save is no longer knocked out", async () => {
  const p = play(set(fight(), "pc", { ac: 5, deathSaves: { success: 0, fail: 0 } }), faces([20, 20]));
  p.m.scene.combatants[0]!.hp = 0;
  p.m.scene.combatants[0]!.dying = true;
  p.m.scene.combatants[0]!.conditions = ["Unconscious"];
  p.m.scene.lasting = [{ name: "Knocked Out", by: "pc", on: "pc", conditions: ["Unconscious"] }];
  const out = await p.call("death_save", { who: "Tomas" });
  assert.equal(out.up, true);
  assert.equal(p.m.scene.lasting?.length ?? 0, 0);
});

test("no Divine Smite after a held melee spell hit; Great Weapon Fighting floors the smite's dice too", async () => {
  const grasp = play(startTurn(set(fight(), "pc", { attacks: [{ name: "Shocking Grasp", toHit: 40, spell: true, damage: [{ dice: "1d8", type: "lightning" }] }] }), "pc", seeded(1)));
  await grasp.call("attack", { attacker: "Tomas", attack: "Shocking Grasp", target: "Orc", hold: true });
  await grasp.call("react", { reaction: "none" });
  assert.match(String((await grasp.call("smite", { caster: "Tomas", spell: "Divine Smite", level: 1 })).error), /melee weapon hit/);
  for (const hold of [false, true]) {
    const p = play(startTurn(set(fight(), "pc", { traits: ["Great Weapon Fighting"] }), "pc", seeded(1)), faces([15, 20], [4, 6], [4, 6], [4, 4], [1, 8], [2, 8]));
    await p.call("attack", { attacker: "Tomas", attack: "Greatsword", target: "Orc", ...(hold ? { hold } : {}) });
    if (hold) await p.call("react", { reaction: "none" });
    const out = await p.call("smite", { caster: "Tomas", spell: "Divine Smite", level: 1 });
    assert.equal(out.error, undefined);
    assert.match(String(out.text), /1→3, 2→3/, String(hold));
  }
  assert.doesNotMatch(String(dndTools(() => memory(fight()).session).attack.inputSchema.toJSONSchema().properties!.hold && JSON.stringify(dndTools(() => memory(fight()).session).attack.inputSchema.toJSONSchema())), /Cunning Strike or smite/);
});
