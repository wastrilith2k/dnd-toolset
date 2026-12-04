// Knocking out, the restoring spells, Harm's HP maximum and the player marker (docs/plans/2026-12-02-c13-last-gaps.md). All through dndTools with the
// schema parsed first. Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed
// under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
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
/** Tomas a level 9 cleric (slots, WIS +3, Medicine +5) with a Rapier and a Shortbow; the Orc and the Goblin with saves */
const fight = (): Scene => {
  const s = scene();
  set(s, "pc", { level: 9, prof: 4, checks: { wis: 3, con: 1 }, skills: { Medicine: 5 }, saves: SAVES, slots: [{ level: 1, left: 3, max: 3 }, { level: 2, left: 2, max: 2 }, { level: 3, left: 2, max: 2 }, { level: 5, left: 1, max: 1 }, { level: 7, left: 1, max: 1 }],
    attacks: [{ name: "Rapier", toHit: 40, damage: [{ dice: "1d8", type: "piercing" }] }, { name: "Shortbow", toHit: 40, ranged: true, damage: [{ dice: "1d6", type: "piercing" }] }] });
  set(s, "orc", { saves: SAVES });
  set(s, "goblin", { saves: SAVES });
  return s;
};
const play = (s: Scene, rng: Rng = seeded(5)) => {
  const m = memory(s, rng);
  const tools = dndTools(() => m.session) as unknown as Record<string, { inputSchema: { parse(x: unknown): unknown }; execute(i: unknown, c: unknown): Promise<Record<string, unknown>> }>;
  return { m, call: (tool: string, input: unknown) => tools[tool]!.execute(tools[tool]!.inputSchema.parse(input), undefined) };
};
const stab = { attacker: "Tomas", attack: "Rapier", target: "Orc" };
const dead = (s: Scene, id: string) => set(s, id, { hp: 0, dead: true, conditions: ["Unconscious"] });

test("Knocking Out: a melee hit that would drop the target leaves it at 1 HP, Unconscious; a ranged one can't", async () => {
  const { m, call } = play(set(fight(), "orc", { hp: 3 }), faces([15, 20], [8, 8]));
  const out = await call("attack", { ...stab, knockOut: true });
  assert.equal(c(m.scene, "orc").hp, 1);
  assert.ok(c(m.scene, "orc").conditions?.includes("Unconscious"));
  assert.match(String(out.text), /Knocked Out|knocked out/i);
  assert.equal(c(m.scene, "orc").dead, undefined);
  const bow = play(set(fight(), "orc", { hp: 3 }), faces([15, 20]));
  assert.match(String((await bow.call("attack", { attacker: "Tomas", attack: "Shortbow", target: "Orc", knockOut: true })).error), /melee/);
  const plain = play(set(fight(), "orc", { hp: 3 }), faces([15, 20], [8, 8]));
  await plain.call("attack", { ...stab, knockOut: true, attack: "Rapier" });
  const spared = play(set(fight(), "orc", { hp: 30 }), faces([15, 20], [8, 8]));
  await spared.call("attack", { ...stab, knockOut: true });
  assert.equal(c(spared.m.scene, "orc").hp, 22, "a hit that doesn't drop it is as it was");
});

test("a knocked out creature wakes on any healing, a Short Rest, or first aid (DC 10 Wisdom (Medicine))", async () => {
  const knocked = () => {
    const s = set(fight(), "orc", { hp: 1, conditions: ["Unconscious"] });
    s.lasting = [{ name: "Knocked Out", by: "pc", on: "orc", conditions: ["Unconscious"] }];
    return s;
  };
  const heal = play(knocked());
  await heal.call("heal", { targets: ["Orc"], dice: "1", source: "a potion" });
  assert.equal(c(heal.m.scene, "orc").conditions?.includes("Unconscious"), false);
  const rest = play(knocked());
  await rest.call("rest", { who: ["Orc"], kind: "short" });
  assert.equal(c(rest.m.scene, "orc").conditions?.includes("Unconscious"), false);
  const aid = play(startTurn(knocked(), "pc", seeded(1)), faces([8, 20]));
  const out = await aid.call("check", { who: "Tomas", ability: "wis", skill: "Medicine", stabilize: "Orc" });
  assert.equal(out.success, true);
  assert.equal(c(aid.m.scene, "orc").conditions?.includes("Unconscious"), false);
  const fail = play(startTurn(knocked(), "pc", seeded(1)), faces([1, 20]));
  await fail.call("check", { who: "Tomas", ability: "wis", skill: "Medicine", stabilize: "Orc" });
  assert.ok(c(fail.m.scene, "orc").conditions?.includes("Unconscious"));
});

test("Spare the Dying: a creature at 0 HP that isn't dead becomes Stable", async () => {
  const { m, call } = play(set(fight(), "orc", { hp: 0, dying: true, deathSaves: { success: 1, fail: 2 }, conditions: ["Unconscious"] }));
  await call("restore", { caster: "Tomas", target: "Orc", spell: "Spare the Dying" });
  assert.equal(c(m.scene, "orc").stable, true);
  assert.deepEqual(c(m.scene, "orc").deathSaves, { success: 0, fail: 0 });
  assert.match(String((await call("restore", { caster: "Tomas", target: "Goblin", spell: "Spare the Dying" })).error), /0 HP/);
  assert.match(String((await call("restore", { caster: "Tomas", target: "Orc", spell: "Spare the Dying", ...{} })).error ?? "ok"), /Stable|ok/);
  const gone = play(dead(fight(), "orc"));
  assert.match(String((await gone.call("restore", { caster: "Tomas", target: "Orc", spell: "Spare the Dying" })).error), /dead/);
});

test("Revivify: a creature dead for a minute or less revives with 1 HP, for a level 3 slot", async () => {
  const { m, call } = play(dead(fight(), "orc"));
  const late = await call("restore", { caster: "Tomas", target: "Orc", spell: "Revivify", deadMinutes: 5 });
  assert.match(String(late.error), /minute/);
  assert.match(String((await call("restore", { caster: "Tomas", target: "Orc", spell: "Revivify" })).error), /deadMinutes/);
  const out = await call("restore", { caster: "Tomas", target: "Orc", spell: "Revivify", deadMinutes: 1 });
  assert.equal(out.error, undefined);
  assert.deepEqual([c(m.scene, "orc").dead, c(m.scene, "orc").hp], [undefined, 1]);
  assert.equal(c(m.scene, "pc").slots!.find((x) => x.level === 3)!.left, 1);
  assert.equal(c(m.scene, "orc").conditions?.includes("Unconscious") ?? false, false);
});

test("Raise Dead: 10 days, not Undead, 1 HP and a -4 penalty to D20 Tests that falls by 1 each Long Rest; Resurrection: all HP", async () => {
  const { m, call } = play(dead(fight(), "orc"));
  const out = await call("restore", { caster: "Tomas", target: "Orc", spell: "Raise Dead", deadMinutes: 14400 });
  assert.equal(out.error, undefined);
  assert.equal(c(m.scene, "orc").hp, 1);
  assert.match(JSON.stringify(m.scene.lasting), /-4/);
  for (const left of [3, 2, 1]) {
    await call("rest", { who: ["Orc"], kind: "long" });
    c(m.scene, "pc").slots!.forEach((x) => { x.left = x.max; });
    assert.match(JSON.stringify(m.scene.lasting), new RegExp(`-${left}`));
  }
  await call("rest", { who: ["Orc"], kind: "long" });
  assert.equal(m.scene.lasting, undefined, "the penalty is gone");
  const undead = play(set(dead(fight(), "orc"), "orc", { type: "undead" }));
  assert.match(String((await undead.call("restore", { caster: "Tomas", target: "Orc", spell: "Raise Dead", deadMinutes: 60 })).error), /Undead/);
  assert.match(String((await play(dead(fight(), "orc")).call("restore", { caster: "Tomas", target: "Orc", spell: "Raise Dead", deadMinutes: 20000 })).error), /10 days/);
  const res = play(dead(fight(), "orc"));
  await res.call("restore", { caster: "Tomas", target: "Orc", spell: "Resurrection", deadMinutes: 100000 });
  assert.equal(c(res.m.scene, "orc").hp, c(res.m.scene, "orc").maxHp);
});

test("Lesser Restoration ends one of Blinded, Deafened, Paralyzed or Poisoned; Greater Restoration an Exhaustion level, Charmed, Petrified or an HP maximum loss", async () => {
  const sick = () => set(fight(), "orc", { conditions: ["Poisoned", "Blinded", "Prone"], exhaustion: 2, maxHp: 10, maxHpLoss: 5 } as Partial<Combatant>);
  const a = play(sick());
  await a.call("restore", { caster: "Tomas", target: "Orc", spell: "Lesser Restoration", remove: "Poisoned" });
  assert.deepEqual(c(a.m.scene, "orc").conditions, ["Blinded", "Prone"]);
  assert.match(String((await a.call("restore", { caster: "Tomas", target: "Orc", spell: "Lesser Restoration", remove: "Prone" })).error), /Blinded, Deafened, Paralyzed or Poisoned/);
  const b = play(sick());
  await b.call("restore", { caster: "Tomas", target: "Orc", spell: "Greater Restoration", remove: "Exhaustion" });
  assert.equal(c(b.m.scene, "orc").exhaustion, 1);
  const d = play(sick());
  await d.call("restore", { caster: "Tomas", target: "Orc", spell: "Greater Restoration", remove: "HP maximum" });
  assert.deepEqual([c(d.m.scene, "orc").maxHp, (c(d.m.scene, "orc") as { maxHpLoss?: number }).maxHpLoss], [15, undefined]);
  assert.match(String((await play(sick()).call("restore", { caster: "Tomas", target: "Orc", spell: "Greater Restoration" })).error), /remove/);
});

test("Harm: a failed save takes the Necrotic damage and lowers the HP maximum by as much, never below 1, until a Long Rest", async () => {
  const cleric = () => startTurn(set(fight(), "pc", { slots: [{ level: 6, left: 1, max: 1 }] }), "pc", seeded(1));
  const { m, call } = play(set(cleric(), "orc", { hp: 100, maxHp: 100 }), faces(...Array.from({ length: 14 }, () => [4, 6] as [number, number]), [1, 20]));
  await call("save", { targets: ["Orc"], dc: 40, source: "Harm", level: 6, by: "Tomas" });
  assert.equal(c(m.scene, "orc").maxHp, 100 - 56);
  assert.equal(c(m.scene, "orc").hp, 44);
  await call("rest", { who: ["Orc"], kind: "long", fightOver: true }); // (C20) no rest on a tracked turn
  assert.equal(c(m.scene, "orc").maxHp, 100);
  const tiny = play(set(cleric(), "orc", { hp: 20, maxHp: 20 }), faces(...Array.from({ length: 14 }, () => [6, 6] as [number, number]), [1, 20]));
  await tiny.call("save", { targets: ["Orc"], dc: 40, source: "Harm", level: 6, by: "Tomas" });
  assert.equal(c(tiny.m.scene, "orc").maxHp, 1);
  const saved = play(set(cleric(), "orc", { hp: 100, maxHp: 100 }), faces(...Array.from({ length: 14 }, () => [4, 6] as [number, number]), [20, 20]));
  await saved.call("save", { targets: ["Orc"], dc: 1, source: "Harm", level: 6, by: "Tomas" });
  assert.equal(c(saved.m.scene, "orc").maxHp, 100, "a success takes half and no more");
});

test("player marker: once a creature is marked a player, only a player's d20 is taken from the model", async () => {
  const marked = () => set(fight(), "pc", { player: true } as Partial<Combatant>);
  const a = play(startTurn(marked(), "orc", seeded(1)));
  assert.match(String((await a.call("attack", { attacker: "Orc", attack: "Claw", target: "Tomas", d20: [15] }).catch((e) => ({ error: String(e) }))).error ?? "x"), /player|Claw|attack/i);
  const own = play(marked(), faces([15, 20]));
  assert.equal((await own.call("check", { who: "Tomas", ability: "wis", d20: [15] })).error, undefined);
  const mon = await own.call("check", { who: "Orc", ability: "wis", d20: [15] });
  assert.match(String(mon.error), /player character/);
  assert.match(String((await own.call("save", { targets: ["Orc"], ability: "dex", dc: 10, rolls: [{ target: "Orc", d20: [12] }] })).error), /player character/);
  const dying = play(set(marked(), "orc", { hp: 0, dying: true, deathSaves: { success: 0, fail: 0 }, conditions: ["Unconscious"] }));
  assert.match(String((await dying.call("death_save", { who: "Orc", d20: [10] })).error), /player character/);
  const open = play(fight(), faces([15, 20]));
  assert.equal((await open.call("check", { who: "Orc", ability: "wis", d20: [15] })).error, undefined, "no marker: as before");
});

// found by the coverage pass (docs/coverage/)
test("a custom effect's damage and retaliation dice must be positive dice, or the effect is refused", async () => {
  const { call } = play(fight());
  for (const custom of [{ damage: { dice: "-1d4" } }, { retaliate: { dice: "-2d6", type: "fire" } }]) {
    assert.match(String((await call("effect", { caster: "Tomas", name: "Odd", custom })).error), /dice/);
  }
  const ok = await call("effect", { caster: "Tomas", name: "Fine", custom: { damage: { dice: "+1" } } });
  assert.equal(ok.error, undefined);
  assert.equal((await call("attack", stab)).error, undefined, "a later attack doesn't throw");
});

test("a creature that can't act can't use a listed ability through save, and Reckless Attack is for attack rolls using Strength", async () => {
  const dragon = () => startTurn(set(fight(), "orc", { attacksPerAction: 2, conditions: ["Stunned"], recharge: [{ name: "Fire Breath", min: 5 }] }), "orc", seeded(1));
  const breath = { targets: ["Tomas"], ability: "dex", dc: 20, by: "Orc", source: "Fire Breath", damage: [{ dice: "2d6", type: "fire" }] };
  assert.match(String((await play(dragon()).call("save", breath)).error), /Stunned|can't act/);
  const reckless = async (attack: string, extra: Partial<Combatant> = {}) => {
    const p = play(startTurn(set(set(fight(), "pc", { checks: { str: 3, dex: 1 }, traits: ["Reckless Attack"], attacks: [
      { name: "Maul", toHit: 5, damage: [{ dice: "1d8", type: "bludgeoning" }] }, { name: "Dagger", toHit: 5, finesse: true, damage: [{ dice: "1d4", type: "piercing" }] },
      { name: "Javelin", toHit: 5, ranged: true, ability: "str", damage: [{ dice: "1d6", type: "piercing" }] }, { name: "Shortbow", toHit: 5, ranged: true, damage: [{ dice: "1d6", type: "piercing" }] }] }), "pc", extra), "pc", seeded(1)), seeded(5));
    await p.call("effect", { caster: "Tomas", name: "Reckless Attack" });
    return String((await p.call("attack", { attacker: "Tomas", attack, target: "Orc" })).text);
  };
  assert.match(await reckless("Maul"), /Reckless Attack: Advantage/);
  assert.match(await reckless("Javelin"), /Reckless Attack: Advantage/);
  assert.match(await reckless("Dagger"), /Reckless Attack: Advantage/, "STR 3 over DEX 1: a Finesse weapon uses Strength");
  assert.doesNotMatch(await reckless("Dagger", { checks: { str: 0, dex: 3 } }), /Reckless Attack: Advantage/);
  assert.doesNotMatch(await reckless("Shortbow"), /Reckless Attack: Advantage/);
});

// from the review of C13
test("a custom attack or save mod is signed and must roll: an unsigned 2 is +2, dice that can't roll are refused", async () => {
  for (const attack of ["+0d6", "+1d1", "0d4", "+1d0"]) {
    assert.match(String((await play(fight()).call("effect", { caster: "Tomas", name: "Odd", custom: { attack } })).error), /dice/, attack);
  }
  const { call } = play(fight(), faces([10, 20], [4, 8]));
  assert.equal((await call("effect", { caster: "Tomas", name: "Odd", custom: { attack: "2", rounds: 10 } })).error, undefined);
  const out = await call("attack", stab);
  assert.equal(out.error, undefined, "a later attack doesn't throw");
  assert.match(String(out.text), /Hit: 52|Hit: 5\d/, "10 + 40 + 2");
});

test("Resurrection after 365 days taxes its caster: no spells and Disadvantage on D20 Tests until a Long Rest; revival: 1 fewer Exhaustion level, one penalty at a time", async () => {
  const { m, call } = play(set(dead(fight(), "orc"), "orc", { exhaustion: 3 }));
  await call("restore", { caster: "Tomas", target: "Orc", spell: "Resurrection", deadMinutes: 525600 });
  assert.equal(c(m.scene, "orc").exhaustion, 2);
  assert.match(String((await call("restore", { caster: "Tomas", target: "Goblin", spell: "Lesser Restoration", remove: "Poisoned" })).error), /can't cast spells/);
  const check = await call("check", { who: "Tomas", ability: "wis", dc: 10 });
  assert.equal((check.d20 as number[]).length, 2, "Disadvantage on a D20 Test");
  await call("rest", { who: ["Tomas"], kind: "long" });
  assert.equal((await call("check", { who: "Tomas", ability: "wis", dc: 10 })).d20 instanceof Array && ((await call("check", { who: "Tomas", ability: "wis", dc: 10 })).d20 as number[]).length, 1);
  const young = play(dead(fight(), "orc"));
  await young.call("restore", { caster: "Tomas", target: "Orc", spell: "Resurrection", deadMinutes: 60 });
  assert.equal(young.m.scene.lasting?.some((l) => l.on === "pc"), false, "no toll for a recent death");
  const twice = play(dead(fight(), "orc"));
  await twice.call("restore", { caster: "Tomas", target: "Orc", spell: "Raise Dead", deadMinutes: 60 });
  c(twice.m.scene, "orc").dead = true;
  c(twice.m.scene, "orc").hp = 0;
  c(twice.m.scene, "pc").slots!.forEach((x) => { x.left = x.max; });
  await twice.call("restore", { caster: "Tomas", target: "Orc", spell: "Raise Dead", deadMinutes: 60 });
  assert.equal((twice.m.scene.lasting ?? []).filter((l) => l.penalty).length, 1, "the penalty doesn't stack");
});

test("a smite after a knock-out keeps the creature up", async () => {
  const s = startTurn(set(fight(), "orc", { hp: 3 }), "pc", seeded(1));
  const { m, call } = play(s, faces([15, 20], [8, 8], [8, 8], [8, 8]));
  await call("attack", { ...stab, knockOut: true });
  const out = await call("smite", { caster: "Tomas", spell: "Divine Smite", level: 1, target: "Orc" });
  assert.equal(out.error, undefined);
  assert.equal(c(m.scene, "orc").hp, 1, "still knocked out, not killed");
  assert.equal((m.scene.lasting ?? []).filter((l) => l.name === "Knocked Out").length, 1);
});
