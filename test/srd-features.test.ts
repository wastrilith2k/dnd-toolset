// Class features, traits and Metamagic, each test from the SRD sentence it holds the code to (docs/srd-audit.md, F1 to F13 and M1 to M4). Rules
// paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0
// (https://creativecommons.org/licenses/by/4.0/legalcode).
import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveAttack } from "../src/attack.ts";
import { resolveDeathSave } from "../src/death.ts";
import { seeded } from "../src/dice.ts";
import { resolveCondition, resolveDamage } from "../src/direct.ts";
import { resolveHeal } from "../src/heal.ts";
import { resolveEffect, resolveEnd } from "../src/lasting.ts";
import { resolveRest } from "../src/rest.ts";
import { resolveSave } from "../src/saves.ts";
import { beginTurn, startTurn } from "../src/scene.ts";
import { dndTools } from "../src/tools.ts";
import { nextTurn } from "../src/turns.ts";
import { resolveGrapple } from "../src/unarmed.ts";
import type { Combatant, Outcome, Scene } from "../src/types.ts";
import { faces, memory, scene } from "./helpers.ts";

const ok = <R>(o: Outcome<R>) => { if ("error" in o) throw new Error(o.error); return o; };
const err = <R>(o: Outcome<R>) => { if (!("error" in o)) throw new Error("expected an error"); return o.error; };
const c = (s: Scene, id: string) => s.combatants.find((x) => x.id === id)!;
const set = (s: Scene, id: string, more: Partial<Combatant>) => { Object.assign(c(s, id), more); return s; };
const conds = (s: Scene, id: string) => c(s, id).conditions ?? [];
const stun = (s: Scene, who: string) => ok(resolveCondition(s, { who, add: ["Stunned"] })).scene;
const rng = () => seeded(7);
/** Tomas a level 9 caster with every Metamagic option and 9 Sorcery Points; the Goblin and the Orc with saves */
const caster = (): Scene => {
  const s = scene();
  set(s, "pc", { level: 9, prof: 4, traits: ["Rage", "Channel Divinity", "Aura of Protection"], checks: { cha: 3, str: 1, dex: 3 }, sorcery: { left: 9, max: 9 }, metamagic: ["Careful", "Extended", "Heightened", "Quickened"] });
  set(s, "goblin", { saves: { str: 0, dex: 0, con: 0, int: 0, wis: 0, cha: 0 } });
  set(s, "orc", { saves: { str: 0, dex: 0, con: 0, int: 0, wis: 0, cha: 0 } });
  return s;
};

test("Rage ends early on the Incapacitated condition, and doesn't come back when it lifts", () => {
  const raging = ok(resolveEffect(caster(), { caster: "pc", name: "Rage", level: 9 })).scene;
  const stunned = stun(raging, "pc");
  assert.equal(stunned.lasting, undefined);
  const down = ok(resolveDamage(raging, { targets: ["pc"], damage: [{ dice: "99", type: "fire" }] }, rng())).scene;
  assert.equal((down.lasting ?? []).some((l) => l.name === "Rage"), false);
});

test("Turn Undead ends early if the Cleric has the Incapacitated condition", () => {
  const turned = ok(resolveSave(caster(), { targets: ["goblin"], ability: "wis", dc: 40, by: "pc", source: "Turn Undead", conditions: ["Frightened", "Incapacitated"], rounds: 10, hurtEnds: true }, rng())).scene;
  assert.deepEqual(conds(turned, "goblin"), ["Frightened", "Incapacitated"]);
  assert.deepEqual(conds(stun(turned, "pc"), "goblin"), []);
});

test("the Aura of Protection is inactive while the Paladin has the Incapacitated condition", () => {
  const aura = ok(resolveEffect(caster(), { caster: "pc", name: "Aura of Protection", mod: 3, targets: ["pc", "orc"] })).scene; // C22: the Paladin's sheet has CHA +3, and the sheet's wins
  const save = (s: Scene) => ok(resolveSave(s, { targets: ["orc"], ability: "wis", dc: 12 }, rng())).result.saves[0]!.text;
  assert.match(save(aura), /Aura of Protection: \+3/);
  const out = stun(aura, "pc");
  assert.doesNotMatch(save(out), /Aura of Protection/);
  assert.match(save(ok(resolveEnd(out, { who: "pc", what: "Stunned" })).scene), /Aura of Protection/);
});

test("Magic Resistance: Advantage on saves against spells and other magical effects, and on no others", () => {
  const s = set(caster(), "goblin", { traits: ["Magic Resistance"] });
  const lasting = { targets: ["goblin"], ability: "con" as const, dc: 40, by: "pc", conditions: ["Poisoned"], repeat: true, rounds: 10 };
  const mundane = ok(resolveSave(s, { ...lasting, source: "a poisoned blade" }, rng()));
  assert.equal(mundane.result.saves[0]!.d20.length, 1);
  const turnEnd = (x: Scene) => { return ok(nextTurn(startTurn(x, "goblin", rng()), "orc", rng())).result.text; };
  assert.doesNotMatch(turnEnd(mundane.scene), /Magic Resistance/);
  const magic = ok(resolveSave(s, { ...lasting, source: "a curse", magical: true }, rng()));
  assert.equal(magic.result.saves[0]!.d20.length, 2);
  assert.match(turnEnd(magic.scene), /Magic Resistance/);
  const turned = ok(resolveSave(s, { targets: ["goblin"], ability: "wis", dc: 40, by: "pc", source: "Turn Undead" }, rng()));
  assert.equal(turned.result.saves[0]!.d20.length, 2, "Channel Divinity is magical");
});

test("a legendary action expends one use, whatever it is", () => {
  const s = set(caster(), "orc", { legendaryActions: 3, attacks: [{ name: "Tail", toHit: 5, damage: [{ dice: "1d8", type: "bludgeoning" }] }] });
  const began = startTurn(s, "pc", rng());
  const hit = ok(resolveAttack(began, { attacker: "orc", attack: "Tail", target: "pc", legendaryAction: true, cost: 3 } as never, rng()));
  assert.equal(c(hit.scene, "orc").legendarySpent, 1);
  assert.equal(JSON.stringify(dndTools(() => memory(scene()).session).attack.inputSchema.toJSONSchema()).includes('"cost"'), false);
});

test("Heightened and Careful go on a save spell cast through effect", () => {
  const hold = { caster: "pc", name: "Hold Person", dc: 15, targets: ["goblin"] };
  assert.match(ok(resolveEffect(caster(), { ...hold, metamagic: ["heightened"] }, rng())).result.text, /Heightened Spell: Disadvantage/);
  const spared = ok(resolveEffect(caster(), { caster: "pc", name: "Slow", dc: 40, targets: ["goblin", "orc"], metamagic: ["careful"], careful: ["orc"] }, rng()));
  assert.deepEqual(spared.result.on, ["Goblin"]);
  assert.match(spared.result.text, /Careful Spell/);
  assert.match(err(resolveEffect(caster(), { caster: "pc", name: "Shield of Faith", metamagic: ["heightened"] })), /saving throw/);
});

test("Heightened's target has Disadvantage on its later saves against the spell too", () => {
  const held = ok(resolveEffect(caster(), { caster: "pc", name: "Hold Person", dc: 40, targets: ["goblin"], metamagic: ["heightened"] }, rng())).scene;
  const began = startTurn(held, "goblin", rng());
  assert.match(ok(nextTurn(began, "orc", rng())).result.text, /Hold Person: .*Heightened Spell: Disadvantage/);
  const web = ok(resolveSave(caster(), { targets: ["goblin"], dc: 40, by: "pc", source: "Web", metamagic: ["heightened"] }, rng())).scene;
  const later = ok(resolveSave(web, { targets: ["goblin", "orc"], dc: 40, by: "pc", source: "Web" }, rng()));
  assert.match(later.result.saves[0]!.text, /Heightened/);
  assert.doesNotMatch(later.result.saves[1]!.text, /Heightened/);
});

test("Extended Spell: Advantage on the saves to keep that concentration; only a spell lasting 1 minute or longer", () => {
  const blessed = ok(resolveEffect(caster(), { caster: "pc", name: "Bless", metamagic: ["extended"] })).scene;
  assert.match(ok(resolveDamage(blessed, { targets: ["pc"], damage: [{ dice: "4", type: "fire" }] }, rng())).result.text, /Concentration \(Bless\): .*Extended Spell: Advantage/);
  const plain = ok(resolveEffect(caster(), { caster: "pc", name: "Bless" })).scene;
  assert.doesNotMatch(ok(resolveDamage(plain, { targets: ["pc"], damage: [{ dice: "4", type: "fire" }] }, rng())).result.text, /Extended/);
  assert.match(err(resolveSave(caster(), { targets: ["orc"], dc: 15, by: "pc", source: "Fireball", metamagic: ["extended"] }, rng())), /1 minute or longer/);
  const s = set(caster(), "pc", { attacks: [{ name: "Chill Touch", toHit: 5, spell: true, damage: [{ dice: "1d10", type: "necrotic" }] }] });
  assert.match(err(resolveAttack(s, { attacker: "pc", attack: "Chill Touch", target: "orc", metamagic: ["extended"] }, rng())), /1 minute or longer/);
});

test("Quickened Spell and another level 1+ spell never share a turn, whichever comes first", () => {
  const mine = () => startTurn(caster(), "pc", rng());
  const after = ok(resolveEffect(mine(), { caster: "pc", name: "Bless", metamagic: ["quickened"] })).scene;
  assert.match(err(resolveSave(after, { targets: ["orc"], dc: 15, by: "pc", source: "Fireball" }, rng())), /Quickened Spell/);
  ok(resolveSave(after, { targets: ["orc"], dc: 15, by: "pc", source: "Sacred Flame" }, rng()));
  const first = ok(resolveSave(mine(), { targets: ["orc"], dc: 15, by: "pc", source: "Fireball" }, rng())).scene;
  assert.match(err(resolveSave(first, { targets: ["orc"], dc: 15, by: "pc", source: "Sacred Flame", metamagic: ["quickened"] }, rng())), /level 1\+ spell/);
});

test("Quickened Spell needs a casting time of an action: not on a reaction spell", () => {
  assert.match(err(resolveSave(caster(), { targets: ["orc"], dc: 15, by: "pc", source: "Hellish Rebuke", metamagic: ["quickened"] }, rng())), /casting time of an action/);
});

test("Legendary Resistance and Indomitable come back on a Long Rest; a Recharge part on either rest", () => {
  const s = set(caster(), "orc", { level: 9, legendary: 3, indomitable: 1, recharge: [{ name: "Fire Breath", min: 5, spent: true }] });
  const failed = ok(resolveSave(s, { targets: ["orc"], ability: "wis", dc: 40, conditions: ["Frightened"], indomitable: ["orc"] }, rng())).scene;
  assert.equal(c(failed, "orc").legendary, 2);
  assert.equal(c(failed, "orc").indomitable, 0);
  const short = ok(resolveRest(failed, { who: ["orc"], kind: "short" }, rng())).scene;
  assert.equal(c(short, "orc").recharge![0]!.spent, undefined);
  assert.equal(c(short, "orc").legendary, 2);
  const long = ok(resolveRest(failed, { who: ["orc"], kind: "long" }, rng())).scene;
  assert.deepEqual([c(long, "orc").legendary, c(long, "orc").indomitable, c(long, "orc").recharge![0]!.spent], [3, 1, undefined]);
});

test("Martial Arts needs no armor and no Shield: in either, a grapple's DC is Strength's", () => {
  const monk = () => set(caster(), "pc", { traits: ["Martial Arts"] });
  const dc = (s: Scene) => ok(resolveGrapple(s, { attacker: "pc", target: "orc" }, rng())).result.dc;
  assert.equal(dc(monk()), 15);
  assert.equal(dc(set(monk(), "pc", { shield: 2 })), 13);
  assert.equal(dc(set(monk(), "pc", { armor: true })), 13);
});

test("Divine Spark is pointed at another creature", () => {
  assert.match(err(resolveHeal(caster(), { targets: ["pc"], by: "pc", source: "Divine Spark", dice: "1d8+3" }, rng())), /another creature/);
  assert.match(err(resolveSave(caster(), { targets: ["pc"], ability: "con", dc: 15, by: "pc", source: "Divine Spark", damage: [{ dice: "1d8+3", type: "radiant" }] }, rng())), /another creature/);
});

test("Indomitable rerolls a failed death save, with the Fighter level added", () => {
  const s = set(caster(), "pc", { hp: 0, deathSaves: { success: 0, fail: 0 }, dying: true, conditions: ["Unconscious"], indomitable: 1 });
  const o = ok(resolveDeathSave(s, { who: "pc", d20: [2], indomitable: true }, faces([5, 20])));
  assert.match(o.result.text, /Indomitable \(\+9, 0 left\)/);
  assert.equal(o.result.deathSaves.success, 1);
});

test("a raging creature casts no spell through save, whether the table knows it or not", () => {
  const raging = ok(resolveEffect(caster(), { caster: "pc", name: "Rage", level: 9 })).scene;
  assert.match(err(resolveSave(raging, { targets: ["orc"], ability: "wis", dc: 15, by: "pc", source: "Bark Order", spell: true, level: 1 }, rng())), /Rage/);
});

test("Cunning Strike is a level 5 feature", () => {
  const s = set(caster(), "pc", { level: 4, sneak: "2d6", traits: [], attacks: [{ name: "Rapier", toHit: 20, finesse: true, damage: [{ dice: "1d8+3", type: "piercing" }] }] });
  beginTurn(s, "pc");
  assert.match(err(resolveAttack(s, { attacker: "pc", attack: "Rapier", target: "orc", ally: true, cunning: "withdraw" } as never, rng())), /level 5/);
});

// from the review: each of these passed the first tests and still failed
const DAMAGE_SPELLS = ["Moonbeam", "Spirit Guardians", "Call Lightning", "Flaming Sphere", "Sunbeam", "Mind Spike"];

test("Extended and Heightened last on the concentration spells that deal damage too", () => {
  for (const source of DAMAGE_SPELLS) {
    const call = { targets: ["orc"], dc: 40, by: "pc", source, level: source === "Sunbeam" ? 6 : 3 };
    const cast = (metamagic: string[]) => ok(resolveSave(set(caster(), "orc", { hp: 500, maxHp: 500 }), { ...call, metamagic }, rng())).scene;
    assert.deepEqual(c(cast(["extended"]), "pc").concMeta, { spell: source, extended: true }, source);
    assert.match(ok(resolveSave(cast(["heightened"]), { targets: ["orc"], dc: 40, by: "pc", source }, rng())).result.saves[0]!.text, /Heightened/, source);
  }
});

test("Heightened and Extended are chosen as the spell is cast, not on a later call", () => {
  const web = ok(resolveSave(caster(), { targets: ["goblin"], dc: 40, by: "pc", source: "Web" }, rng())).scene;
  for (const m of ["heightened", "extended"]) assert.match(err(resolveSave(web, { targets: ["orc"], dc: 40, by: "pc", source: "Web", metamagic: [m] }, rng())), /as it is cast/);
});

test("Indomitable's reroll: Chill Touch still stops a natural 20's Hit Point, and the result shows the new die", () => {
  const dying = () => set(caster(), "pc", { hp: 0, deathSaves: { success: 0, fail: 0 }, dying: true, conditions: ["Unconscious"], indomitable: 1 });
  const chilled = dying();
  chilled.lasting = [{ name: "Chill Touch", by: "orc", on: "pc", noHeal: true }];
  const o = ok(resolveDeathSave(chilled, { who: "pc", d20: [2], indomitable: true }, faces([20, 20])));
  assert.equal(c(o.scene, "pc").hp, 0);
  assert.deepEqual([o.result.d20, o.result.deathSaves.success], [[20], 1]);
  const plain = ok(resolveDeathSave(dying(), { who: "pc", d20: [3], indomitable: true }, faces([15, 20])));
  assert.deepEqual([plain.result.d20, plain.result.total], [[15], 24]);
});

test("a Long Rest restores the most Indomitable and Legendary Resistance the creature has had, never fewer", () => {
  const fail = { who: ["orc"], kind: "long" as const };
  const use = (s: Scene) => ok(resolveSave(s, { targets: ["orc"], ability: "wis", dc: 40, conditions: ["Frightened"] }, rng())).scene;
  const first = ok(resolveRest(use(set(caster(), "orc", { legendary: 1 })), fail, rng())).scene;
  c(first, "orc").legendary = 2;
  delete c(first, "orc").conditions;
  assert.equal(c(ok(resolveRest(use(first), fail, rng())).scene, "orc").legendary, 2);
});

test("a magical effect that isn't a spell: a raging or dead creature's isn't refused as casting", () => {
  const raging = ok(resolveEffect(caster(), { caster: "pc", name: "Rage", level: 9 })).scene;
  ok(resolveSave(raging, { targets: ["orc"], ability: "wis", dc: 15, by: "pc", source: "a dread glare", magical: true }, rng()));
  const dead = set(caster(), "goblin", { hp: 0, dead: true });
  ok(resolveSave(dead, { targets: ["orc"], ability: "dex", dc: 12, by: "goblin", source: "death burst", magical: true, damage: [{ dice: "2d6", type: "fire" }] }, rng()));
  assert.match(JSON.stringify(dndTools(() => memory(scene()).session).save.inputSchema.toJSONSchema()), /"magical"/);
});
