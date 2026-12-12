// C20 (docs/plans/2026-12-04-c20-economy-and-nonsense.md), the evaluation's finding 8: input that means nothing is refused, not swallowed.
// Through dndTools, with the schema parsed first and (for unknown keys) without it too, as a framework that skips the parse would call. Rules
// paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0
// (https://creativecommons.org/licenses/by/4.0/legalcode).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { faces, memory } from "./helpers.ts";
import { seeded } from "../src/dice.ts";
import { CONDITIONS, DAMAGE_TYPES, TRAITS, TRAIT_ALIASES, checkScene, dndTools } from "../src/index.ts";
import { c, fight, mine, play, set } from "./features-helpers.ts";

const ok = (out: Record<string, unknown>) => { assert.equal(out.error, undefined, String(out.error)); return out; };
const no = (out: Record<string, unknown>, re: RegExp) => assert.match(String(out.error), re);
const swing = { attacker: "Tomas", attack: "Greatsword", target: "Orc" };

test("An unknown input key is refused, by the schema and by execute itself, and nothing is rolled", async () => {
  const p = play(mine(), faces());
  no(await p.call("attack", { ...swing, advantage: true, bonusDamage: "3d6" }), /advantage/);
  const m = memory(mine(), faces()), tools = dndTools(() => m.session) as unknown as Record<string, { execute(i: unknown, c: unknown): Promise<Record<string, unknown>> }>;
  const raw = await tools.attack!.execute({ ...swing, advantage: true, sneakAttack: true }, undefined);
  no(raw, /attack doesn't take "advantage", "sneakAttack"/);
  assert.match(String(raw.error), /mode/); // it lists what the tool does take
  assert.equal(m.saves, 0);
  no(await tools.damage!.execute({ targets: ["Orc"], damage: [{ dice: "1d6", type: "fire", bonus: 2 }] }, undefined), /bonus/);
  no(await tools.effect!.execute({ caster: "Tomas", name: "Aid", custom: { maxHp: 5, hp: 5 } }, undefined), /hp/);
  no(await tools.save!.execute({ targets: ["Orc"], dc: "high" }, undefined), /dc/); // a wrong type too
  no(await tools.shove!.execute({ attacker: "Tomas", target: "Orc", prone: true, hard: true }, undefined), /hard/);
});

test("The 15 conditions and 13 damage types are exported, and anything else the model types is refused", async () => {
  assert.equal(CONDITIONS.length, 15);
  assert.equal(DAMAGE_TYPES.length, 13);
  const p = play(mine(), seeded(3)), before = JSON.stringify(p.m.scene);
  no(await p.call("condition", { who: "Orc", add: ["Sleepy"] }), /Sleepy.*Blinded/);
  no(await p.call("condition", { who: "Orc", add: ["paralysed"] }), /paralysed.*Paralyzed/);
  no(await p.call("save", { targets: ["Orc"], dc: 13, ability: "con", conditions: ["Bananas"] }), /Bananas/);
  no(await p.call("damage", { targets: ["Orc"], damage: [{ dice: "2d6", type: "banana" }] }), /banana.*acid/);
  no(await p.call("save", { targets: ["Orc"], dc: 13, ability: "dex", damage: [{ dice: "2d6", type: "banana" }] }), /banana/);
  no(await p.call("effect", { caster: "Tomas", name: "Ward", custom: { resist: ["banana"] } }), /banana/);
  no(await p.call("effect", { caster: "Tomas", name: "Ward", custom: { immune: ["Sleepy"] } }), /Sleepy/);
  assert.equal(JSON.stringify(p.m.scene), before);
  ok(await p.call("condition", { who: "Orc", add: [" poisoned ", "Exhaustion"] })); // any case, trimmed
  ok(await p.call("damage", { targets: ["Orc"], damage: [{ dice: "2d6", type: "Fire" }] }));
  assert.deepEqual(c(p.m.scene, "orc").conditions, ["Poisoned"]);
});

test("A creature can't attack, grapple or shove itself", async () => {
  const p = play(mine(), seeded(3));
  no(await p.call("attack", { attacker: "Tomas", attack: "Greatsword", target: "Tomas" }), /itself/);
  no(await p.call("grapple", { attacker: "Tomas", target: "Tomas" }), /itself/);
  no(await p.call("shove", { attacker: "Tomas", target: "Tomas", prone: true }), /itself/);
});

test("turn with an actor out of order says who was skipped; in order it says nothing", async () => {
  const p = play({ ...mine(), order: ["pc", "goblin", "orc"], round: 1 }, seeded(3));
  no(await p.call("turn", { actor: "Orc" }), /would skip Goblin/); // C29: refused without skip: true
  const out = ok(await p.call("turn", { actor: "Orc", skip: true }));
  assert.deepEqual(out.skipped, ["Goblin"]);
  assert.match(String(out.text), /Skipped.*Goblin/);
  const next = ok(await p.call("turn", {}));
  assert.deepEqual([next.actor, next.skipped, /Skipped/.test(String(next.text))], ["Tomas", undefined, false]);
  // a creature out of play is passed over, never "skipped"
  const q = play({ ...mine(set(fight(), "goblin", { hp: 0 })), order: ["pc", "goblin", "orc"], round: 1 }, seeded(3));
  assert.equal(ok(await q.call("turn", { actor: "Orc" })).skipped, undefined);
});

// "Interrupting the Rest. A Long Rest is stopped by the following interruptions: Rolling Initiative ..."
test("A rest on a tracked turn is refused; fightOver: true ends the fight's tracking and rests", async () => {
  for (const kind of ["long", "short"]) {
    const p = play({ ...mine(set(fight(), "pc", { hp: 10, reacted: true })), order: ["pc", "goblin", "orc"], round: 2 }, seeded(3)), before = JSON.stringify(p.m.scene);
    no(await p.call("rest", { kind, who: ["Tomas"] }), /fight.*fightOver/);
    assert.equal(JSON.stringify(p.m.scene), before);
    const out = ok(await p.call("rest", { kind, who: ["Tomas"], fightOver: true })), s = p.m.scene;
    assert.deepEqual([s.turn, s.order, s.round, c(s, "pc").reacted], [undefined, undefined, undefined, undefined]);
    assert.match(String(out.text), /fight is over/);
    if (kind === "long") assert.equal(c(s, "pc").hp, 30);
  }
  ok(await play(set(fight(), "pc", { hp: 10 }), seeded(3)).call("rest", { kind: "long", who: ["Tomas"] })); // no tracked turn: as before
});

// "you can make it as a Strength check even if it normally uses a different ability" (Primal Knowledge): the skill's proficiency goes with it
test("A skill check with another ability moves the skill's proficiency onto that ability", async () => {
  const sheet = { checks: { str: 3, dex: 1, int: -1, wis: 2 }, skills: { Athletics: 7, stealth: 5 } }; // proficiency +4 in each
  const roll = async (input: Record<string, unknown>) => ok(await play(mine(set(fight(), "pc", sheet)), faces([10, 20])).call("check", { who: "Tomas", ...input }));
  assert.equal((await roll({ ability: "str", skill: "Athletics" })).total, 17);
  assert.equal((await roll({ ability: "int", skill: "Athletics" })).total, 13); // 10 - 1 + 4, not Athletics' +7
  const primal = await roll({ ability: "str", skill: "Stealth" });
  assert.equal(primal.total, 17); // 10 + 3 + 4
  assert.match(String(primal.text), /STR \(Stealth\)/);
  assert.equal((await roll({ ability: "int", skill: "Arcana" })).total, 9); // no proficiency: the ability alone, as before
  assert.equal((await roll({ ability: "dex", skill: "Thieves' Tools" })).total, 11); // not an SRD skill, not listed: the ability
});

test("A skill moved to another ability is refused when the scene can't split its bonus", async () => {
  const p = play(mine(set(fight(), "pc", { checks: { int: 1 }, skills: { Athletics: 7 } })), faces());
  no(await p.call("check", { who: "Tomas", ability: "int", skill: "Athletics" }), /STR/);
});

test("TRAITS lists every trait name the library reads in its source", () => {
  const known = new Set(TRAITS.map((t) => t.toLowerCase()));
  const read = new Set<string>();
  for (const f of readdirSync(new URL("../src/", import.meta.url))) {
    const text = readFileSync(new URL(`../src/${f}`, import.meta.url), "utf8");
    for (const m of text.matchAll(/traits, "([^"]+)"/g)) read.add(m[1]!);
    for (const m of text.matchAll(/trait: "([^"]+)"/g)) read.add(m[1]!.toLowerCase());
  }
  assert.ok(read.size > 50);
  assert.deepEqual([...read].filter((t) => !known.has(t)), []);
  for (const t of ["Tactical Mind", "Dwarven Resilience", "Font of Inspiration", "Stone's Endurance", "Halfling Luck"]) assert.ok(known.has(t.toLowerCase()), t); // the table-driven ones
  for (const to of Object.values(TRAIT_ALIASES)) assert.ok(known.has(to), to);
});

// Halfling: "Luck. When you roll a 1 on the d20 of a D20 Test, you can reroll the die, and you must use the new roll."
test("The SRD's own name for a trait works: Luck is Halfling Luck", async () => {
  const p = play(mine(set(fight(), "pc", { traits: ["Luck"] })), faces([1, 20], [15, 20], [3, 6], [3, 6]));
  const out = ok(await p.call("attack", swing));
  assert.match(String(out.text), /Halfling Luck rerolls the 1: 15/);
  assert.equal(out.sceneNotes, undefined);
});

test("A misspelled trait is reported: checkScene lists it, and every tool result carries it", async () => {
  const s = mine(set(fight(), "pc", { traits: ["Halfing Luck", "Uncanny-Dodge", "Darkvision", "Evasion"] }));
  const notes = checkScene(s);
  assert.equal(notes.length, 2);
  assert.match(notes[0]!, /Tomas.*"Halfing Luck".*"Halfling Luck"/);
  assert.match(notes[1]!, /"Uncanny-Dodge".*"Uncanny Dodge"/);
  const out = ok(await play(s, seeded(3)).call("attack", swing));
  assert.deepEqual(out.sceneNotes, notes);
  assert.deepEqual(checkScene(mine()), []);
});
