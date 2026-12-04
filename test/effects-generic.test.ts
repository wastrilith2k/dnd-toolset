// Generic lasting effects, Haste, Rage and Faerie Fire, each test from the SRD sentence it holds the code to (docs/plans/2026-12-02-c11-effects.md).
// All through dndTools with the schema parsed first, as a model calls them. Rules paraphrased from the System Reference Document 5.2.1 by Wizards of
// the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
import { test } from "node:test";
import assert from "node:assert/strict";
import { seeded } from "../src/dice.ts";
import { startTurn } from "../src/scene.ts";
import { dndTools } from "../src/tools.ts";
import type { Combatant, Scene } from "../src/types.ts";
import { memory, scene } from "./helpers.ts";

const c = (s: Scene, id: string) => s.combatants.find((x) => x.id === id)!;
const set = (s: Scene, id: string, more: Partial<Combatant>) => { Object.assign(c(s, id), more); return s; };
const SAVES = { str: 0, dex: 0, con: 0, int: 0, wis: 0, cha: 0 };
/** Tomas a level 9 caster (slots, STR +3, DEX +1) with a Rapier and a Javelin; the Orc and the Goblin with a Greataxe and a Scimitar */
const fight = (): Scene => {
  const s = scene();
  set(s, "pc", { level: 9, prof: 4, traits: ["Rage"], checks: { str: 3, dex: 1, cha: 3 }, saves: SAVES, slots: [{ level: 1, left: 3, max: 3 }, { level: 2, left: 2, max: 2 }, { level: 4, left: 1, max: 1 }],
    attacks: [{ name: "Rapier", toHit: 20, finesse: true, damage: [{ dice: "1d8", type: "piercing" }] }, { name: "Greatsword", toHit: 20, damage: [{ dice: "1d10", type: "slashing" }] },
      { name: "Javelin", toHit: 20, ranged: true, ability: "str", damage: [{ dice: "1d6", type: "piercing" }] }, { name: "Shortbow", toHit: 20, ranged: true, damage: [{ dice: "1d6", type: "piercing" }] }] });
  set(s, "orc", { hp: 300, maxHp: 300, saves: SAVES, attacks: [{ name: "Greataxe", toHit: 20, damage: [{ dice: "1d12", type: "slashing" }] }] });
  set(s, "goblin", { hp: 300, maxHp: 300, saves: SAVES, attacks: [{ name: "Scimitar", toHit: 20, damage: [{ dice: "1d6", type: "slashing" }] }] });
  return s;
};
/** a model's call: the input parsed by the tool's schema, then executed over the scene in memory */
const play = (s: Scene, seed = 3) => {
  const m = memory(s, seeded(seed));
  const tools = dndTools(() => m.session) as unknown as Record<string, { inputSchema: { parse(x: unknown): unknown }; execute(i: unknown, c: unknown): Promise<Record<string, unknown>> }>;
  const call = (tool: string, input: unknown) => tools[tool]!.execute(tools[tool]!.inputSchema.parse(input), undefined);
  return { m, call };
};

test("a name the table doesn't know takes custom mods: Ironhide's Resistance, a slot, concentration", async () => {
  const { m, call } = play(fight());
  const out = await call("effect", { caster: "Tomas", name: "Ironhide", level: 4, targets: ["Orc"], custom: { spellLevel: 4, concentration: true, rounds: 600, resist: ["bludgeoning", "piercing", "slashing"] } });
  assert.equal(out.error, undefined);
  assert.equal(c(m.scene, "pc").concentrating, "Ironhide");
  assert.equal(c(m.scene, "pc").slots!.find((x) => x.level === 4)!.left, 0);
  const hit = await call("attack", { attacker: "Tomas", attack: "Greatsword", target: "Orc" });
  assert.match(String(hit.text), /Resistance|resist/i);
  assert.equal(await call("effect", { caster: "Tomas", name: "Thorn Mantle", level: 4, custom: { spellLevel: 4 } }).then((x) => typeof x.error), "string", "no slot left");
});

test("Ember Ward, Keen Edge, Bolster, Thorn Mantle: each custom mod does its job", async () => {
  const s = fight();
  const { m, call } = play(s);
  await call("effect", { caster: "Tomas", name: "Keen Edge", level: 2, targets: ["Tomas"], custom: { spellLevel: 2, bonusAction: true, rounds: 600, attack: "+1", damage: { dice: "+1" } } });
  const hit = String((await call("attack", { attacker: "Tomas", attack: "Greatsword", target: "Orc" })).text);
  assert.match(hit, /Keen Edge/);
  await call("effect", { caster: "Tomas", name: "Bolster", level: 2, targets: ["Tomas", "Goblin"], custom: { spellLevel: 2, rounds: 4800, maxHp: 5 } });
  assert.deepEqual([c(m.scene, "pc").maxHp, c(m.scene, "pc").hp], [35, 35]);
  await call("end", { who: "Tomas", what: "Bolster" });
  assert.deepEqual([c(m.scene, "pc").maxHp, c(m.scene, "pc").hp], [30, 30]);
  const burning = play(fight());
  await burning.call("effect", { caster: "Tomas", name: "Thorn Mantle", level: 4, custom: { spellLevel: 4, rounds: 100, resist: ["cold"], retaliate: { dice: "2d8", type: "fire" } } });
  const hurt = await burning.call("attack", { attacker: "Orc", attack: "Greataxe", target: "Tomas" });
  assert.match(String(hurt.text), /Thorn Mantle/);
  assert.ok(c(burning.m.scene, "orc").hp < 300 - 0, "the attacker takes 2d8 fire");
});

test("Last Breath: the first drop to 0 HP leaves 1 HP, and the spell ends", async () => {
  const { m, call } = play(set(fight(), "pc", { hp: 5 }));
  await call("effect", { caster: "Tomas", name: "Last Breath", level: 4, custom: { spellLevel: 4, rounds: 4800, ward: true } });
  await call("damage", { targets: ["Tomas"], damage: [{ dice: "20", type: "fire" }] });
  assert.equal(c(m.scene, "pc").hp, 1);
  assert.equal((m.scene.lasting ?? []).some((l) => l.name === "Last Breath"), false);
  await call("damage", { targets: ["Tomas"], damage: [{ dice: "20", type: "fire" }] });
  assert.equal(c(m.scene, "pc").hp, 0);
});

test("custom is for a name the table doesn't know, and what it takes is checked", async () => {
  const { call } = play(fight());
  assert.match(String((await call("effect", { caster: "Tomas", name: "Bless", custom: { attack: "+1" } })).error), /table knows/);
  assert.throws(() => call("effect", { caster: "Tomas", name: "Odd", custom: { attack: "+abc" } }), "dice that aren't dice are refused by the schema");
  assert.throws(() => call("effect", { caster: "Tomas", name: "Odd", custom: { ac: 99 } }));
  assert.throws(() => call("effect", { caster: "Tomas", name: "Odd", custom: { surprise: true } }));
  assert.match(String((await call("effect", { caster: "Tomas", name: "Odd", custom: {} })).error), /changes nothing/);
  assert.ok((await call("effect", { caster: "Tomas", name: "Nothing" })).error, "an unknown name without custom is still refused");
});

test("Haste: one more attack beyond Extra Attack, or Hide; Incapacitated when it ends", async () => {
  const s = startTurn(set(fight(), "pc", { attacksPerAction: 2 }), "goblin", seeded(1)); // (C20) the Goblin casts on its own turn
  const { m, call } = play(s);
  await call("effect", { caster: "Goblin", name: "Haste", level: 3, targets: ["Tomas"] }).catch(() => undefined);
  await call("turn", { actor: "Tomas" });
  m.scene.lasting = [...(m.scene.lasting ?? []), { name: "Haste", by: "goblin", on: "pc", conc: true, mods: { ac: 2, advSaves: ["dex"], haste: true } }];
  c(m.scene, "goblin").concentrating = "Haste";
  const attack = () => call("attack", { attacker: "Tomas", attack: "Greatsword", target: "Orc" });
  assert.equal((await attack()).error, undefined);
  assert.equal((await attack()).error, undefined);
  assert.equal((await attack()).error, undefined, "Haste's one attack");
  assert.match(String((await attack()).error), /attack/);
  await call("end", { who: "Goblin" });
  assert.ok((c(m.scene, "pc").conditions ?? []).includes("Incapacitated"));
  assert.match(JSON.stringify(m.scene.lasting), /lethargy/i);
});

test("Haste's action can be Hide: after the Attack action", async () => {
  const s = startTurn(set(fight(), "pc", { attacksPerAction: 1, traits: [] }), "pc", seeded(1));
  s.lasting = [{ name: "Haste", by: "goblin", on: "pc", conc: true, mods: { ac: 2, haste: true } }];
  const { call } = play(s);
  assert.equal((await call("attack", { attacker: "Tomas", attack: "Greatsword", target: "Orc" })).error, undefined);
  const hide = await call("hide", { who: "Tomas" });
  assert.equal(hide.error, undefined);
});

test("Rage lasts to the end of the next turn and goes on only if extended; Strength's damage, not 'melee'", async () => {
  const raging = async () => {
    const p = play(startTurn(fight(), "pc", seeded(1)));
    assert.equal((await p.call("effect", { caster: "Tomas", name: "Rage", level: 9 })).error, undefined);
    return p;
  };
  // no extension: it ends at the end of the Barbarian's next turn
  const a = await raging();
  await a.call("turn", { actor: "orc" });
  assert.ok((a.m.scene.lasting ?? []).some((l) => l.name === "Rage"), "still up after the turn it began on");
  await a.call("turn", { actor: "pc" });
  await a.call("turn", { actor: "orc" });
  assert.equal((a.m.scene.lasting ?? []).some((l) => l.name === "Rage"), false, "no attack roll, save or Bonus Action to extend it");
  // an attack roll on its next turn extends it
  const b = await raging();
  await b.call("turn", { actor: "orc" });
  await b.call("turn", { actor: "pc" });
  await b.call("attack", { attacker: "Tomas", attack: "Greatsword", target: "Orc" });
  await b.call("turn", { actor: "orc" });
  assert.ok((b.m.scene.lasting ?? []).some((l) => l.name === "Rage"));
  // the Bonus Action extends it too
  const d = await raging();
  await d.call("turn", { actor: "orc" });
  await d.call("turn", { actor: "pc" });
  assert.equal((await d.call("effect", { caster: "Tomas", name: "Rage", level: 9 })).error, undefined);
  await d.call("turn", { actor: "orc" });
  assert.ok((d.m.scene.lasting ?? []).some((l) => l.name === "Rage"));
});

test("Rage's damage goes with an attack using Strength: a thrown Javelin yes, a Shortbow no, a Finesse weapon by the higher of STR and DEX", async () => {
  const dmg = async (attack: string) => {
    const p = play(startTurn(fight(), "pc", seeded(1)));
    await p.call("effect", { caster: "Tomas", name: "Rage", level: 9 });
    return String((await p.call("attack", { attacker: "Tomas", attack, target: "Orc" })).text);
  };
  assert.match(await dmg("Javelin"), /Rage/);
  assert.doesNotMatch(await dmg("Shortbow"), /Rage/);
  assert.match(await dmg("Rapier"), /Rage/, "STR 3 over DEX 1");
});

test("Faerie Fire: an affected creature gets nothing from Invisible", async () => {
  const s = set(fight(), "orc", { conditions: ["Invisible"] });
  const { m, call } = play(s);
  await call("effect", { caster: "Tomas", name: "Faerie Fire", level: 1, dc: 40, targets: ["Orc"] });
  assert.ok(c(m.scene, "orc").conditions?.includes("Invisible"));
  const hit = String((await call("attack", { attacker: "Tomas", attack: "Greatsword", target: "Orc" })).text);
  assert.doesNotMatch(hit, /Invisible target: Disadvantage/);
  assert.match(hit, /Faerie Fire target: Advantage/);
  const back = String((await call("attack", { attacker: "Orc", attack: "Greataxe", target: "Tomas" })).text);
  assert.doesNotMatch(back, /Invisible: Advantage/);
});

test("the model is told about custom", () => {
  const effect = dndTools(() => memory(fight()).session).effect;
  assert.match(`${effect.description} ${JSON.stringify(effect.inputSchema.toJSONSchema())}`, /custom/);
  assert.match(effect.description, /Stoneskin|Aid|Magic Weapon/);
});

// from the review
test("Thorn Mantle erupts on a held hit too, and on a melee spell attack", async () => {
  const shielded = () => {
    const s = set(fight(), "pc", { traits: ["Uncanny Dodge"] });
    s.lasting = [{ name: "Thorn Mantle", by: "pc", on: "pc", mods: { resist: ["cold"] }, retaliate: { dice: "2d8", type: "fire" } }];
    return s;
  };
  const held = play(shielded());
  await held.call("attack", { attacker: "Orc", attack: "Greataxe", target: "Tomas", hold: true });
  assert.equal(c(held.m.scene, "orc").hp, 300);
  const out = await held.call("react", { reaction: "none" });
  assert.match(String(out.text), /Thorn Mantle/);
  assert.ok(c(held.m.scene, "orc").hp < 300, "the attacker takes 2d8 fire");
  const touch = play(set(shielded(), "orc", { attacks: [{ name: "Shocking Grasp", toHit: 20, spell: true, damage: [{ dice: "1d8", type: "lightning" }] }] }));
  await touch.call("attack", { attacker: "Orc", attack: "Shocking Grasp", target: "Tomas" });
  await touch.call("react", { reaction: "none" }); // (C21) Tomas has Uncanny Dodge: the hit waited for it by itself
  assert.ok(c(touch.m.scene, "orc").hp < 300, "a melee attack roll, spell or not");
  const bow = play(set(shielded(), "orc", { attacks: [{ name: "Bow", toHit: 20, ranged: true, damage: [{ dice: "1d6", type: "piercing" }] }] }));
  await bow.call("attack", { attacker: "Orc", attack: "Bow", target: "Tomas" });
  assert.equal(c(bow.m.scene, "orc").hp, 300);
});

test("Haste's attack is its own: Action Surge keeps its full Attack action, in any order, and Hide or Magic before it", async () => {
  const hasted = () => {
    const s = startTurn(set(fight(), "pc", { attacksPerAction: 2, uses: [{ name: "Action Surge", left: 1, max: 1, back: "short" }] }), "pc", seeded(1));
    s.lasting = [{ name: "Haste", by: "goblin", on: "pc", conc: true, mods: { ac: 2, haste: true }, lethargy: true }];
    return s;
  };
  const a = play(hasted());
  const swing = (p: ReturnType<typeof play>, more: Record<string, unknown> = {}) => p.call("attack", { attacker: "Tomas", attack: "Greatsword", target: "Orc", ...more }).then((x) => x.error === undefined);
  assert.deepEqual([await swing(a), await swing(a), await swing(a)], [true, true, true], "two, then Haste's one");
  assert.deepEqual([await swing(a, { extraAction: true }), await swing(a), await swing(a)], [true, true, false], "Action Surge's two");
  const b = play(hasted());
  assert.equal((await b.call("hide", { who: "Tomas" })).error, undefined);
  assert.equal(await swing(b), true, "Hide, then Haste's attack");
  assert.equal(await swing(b), false);
});

test("a rest doesn't leave Haste's target lethargic", async () => {
  const s = fight();
  s.lasting = [{ name: "Haste", by: "goblin", on: "pc", conc: true, mods: { haste: true }, lethargy: true }];
  c(s, "goblin").concentrating = "Haste";
  const { m, call } = play(s);
  await call("rest", { who: ["Tomas", "Goblin"], kind: "long" });
  assert.equal(c(m.scene, "pc").conditions, undefined);
  assert.equal(m.scene.lasting, undefined);
});

test("a custom mod's dice are bounded, Bolster lifts a dying creature, and the effects describe themselves", async () => {
  const { m, call } = play(set(fight(), "pc", { hp: 0, dying: true, deathSaves: { success: 0, fail: 1 }, conditions: ["Unconscious"] }));
  assert.match(String((await call("effect", { caster: "Goblin", name: "Odd", custom: { attack: "+60d6" } })).error), /more than 10 dice/);
  const aid = await call("effect", { caster: "Goblin", name: "Bolster", level: 2, targets: ["Tomas"], custom: { spellLevel: 2, rounds: 4800, maxHp: 5 } });
  assert.match(String(aid.text), /HP maximum/);
  assert.equal(c(m.scene, "pc").hp, 5);
  assert.equal(c(m.scene, "pc").dying, undefined);
  const ward = await call("effect", { caster: "Goblin", name: "Last Breath", level: 4, targets: ["Tomas"], custom: { spellLevel: 4, ward: true } });
  assert.match(String(ward.text), /first drop to 0 HP/);
});

test("extending a Rage with the Bonus Action doesn't reset its 10-minute count, and a custom concentration is refused in Rage", async () => {
  const p = play(startTurn(fight(), "pc", seeded(1)));
  await p.call("effect", { caster: "Tomas", name: "Rage", level: 9 });
  const left = () => (p.m.scene.lasting ?? []).find((l) => l.name === "Rage")!.rage!.left;
  const before = left();
  await p.call("turn", { actor: "orc" });
  await p.call("turn", { actor: "pc" });
  await p.call("effect", { caster: "Tomas", name: "Rage", level: 9 });
  await p.call("turn", { actor: "orc" });
  assert.equal(left(), before - 1, "one turn counted");
  const out = await p.call("effect", { caster: "Tomas", name: "Odd", custom: { concentration: true, rounds: 10, ac: 1 } });
  assert.match(String(out.error), /Rage/);
});
