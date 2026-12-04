// C25 (docs/plans/2026-12-04-c25-second-evaluation.md), finding 1: a feature a tool runs by name is its creature's only by a uses entry, the
// trait or a class level that grants it; the once-a-rest features are held to once with no uses entry. Rules paraphrased from the System
// Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0
// (https://creativecommons.org/licenses/by/4.0/legalcode).
import { test } from "node:test";
import assert from "node:assert/strict";
import { auditScene, dndTools, exampleMonster, examplePc, exampleScene, startTurn } from "../src/index.ts";
import type { Combatant, Scene } from "../src/index.ts";
import { seeded } from "../src/dice.ts";
import { faces, memory } from "./helpers.ts";

type Out = Record<string, unknown>;
const play = (s: Scene, rng = seeded(4)) => {
  const m = memory(s, rng), t = dndTools(() => m.session) as unknown as Record<string, { execute(i: unknown, c: unknown): Promise<Out> }>;
  return { m, call: (tool: string, input: unknown) => t[tool]!.execute(input, undefined) };
};
const ok = (out: Out) => { assert.equal(out.error, undefined, String(out.error)); return out; };
const no = (out: Out, re: RegExp) => { assert.match(String(out.error), re); return out; };
const pc = (edit: Partial<Combatant>): Scene => ({ combatants: [{ ...examplePc(), ...edit }, exampleMonster()] });
const sword = { attacker: "Aria", attack: "Longsword", target: "Dire Wolf" };

test("Action Surge: a Paladin has none, and the refusal of a third attack doesn't offer it", async () => {
  const p = play(startTurn(exampleScene(), "aria", seeded(1)));
  ok(await p.call("attack", sword)); ok(await p.call("attack", sword));
  const third = no(await p.call("attack", sword), /has made its 2 attacks/);
  assert.doesNotMatch(String(third.error), /Action Surge|extraAction/);
  const surged = no(await p.call("attack", { ...sword, extraAction: true }), /Aria has no Action Surge/);
  assert.match(String(surged.error), /levels|trait|uses/); // it names what to map
  no(await p.call("act", { who: "Aria", action: "Dash", extraAction: true }), /no Action Surge/);
  no(await p.call("save", { by: "Aria", source: "Thunderwave", targets: ["Dire Wolf"], extraAction: true }), /no Action Surge/);
});

test("Action Surge: a monster has none; a Fighter 2 has it, with or without the uses entry, and is offered it", async () => {
  const s = startTurn(exampleScene(), "wolf", seeded(1));
  const p = play(s);
  ok(await p.call("attack", { attacker: "Dire Wolf", attack: "Bite", target: "Aria" }));
  no(await p.call("attack", { attacker: "Dire Wolf", attack: "Bite", target: "Aria", extraAction: true }), /Dire Wolf has no Action Surge/);
  for (const edit of [{ levels: { fighter: 2 } }, { uses: [{ name: "Action Surge", left: 1, max: 1 }] }, { traits: ["Action Surge"] }] as Partial<Combatant>[]) {
    const f = play(startTurn(pc(edit), "aria", seeded(1)));
    ok(await f.call("attack", sword)); ok(await f.call("attack", sword));
    no(await f.call("attack", sword), /Action Surge/);
    assert.match(String(ok(await f.call("attack", { ...sword, extraAction: true })).text), /Attack 3 of 4/);
  }
});

test("Rage, Reckless Attack and Aura of Protection are refused to a creature with no claim to them", async () => {
  const p = play(startTurn(exampleScene(), "aria", seeded(1)));
  no(await p.call("effect", { caster: "Aria", name: "Rage" }), /Aria has no Rage/);
  no(await p.call("effect", { caster: "Aria", name: "Reckless Attack" }), /no Reckless Attack/);
  no(await p.call("effect", { caster: "Aria", name: "Aura of Protection", targets: ["Aria"] }), /no Aura of Protection.*Paladin level 6/);
  const b = play(startTurn(pc({ levels: { barbarian: 5 } }), "aria", seeded(1)));
  ok(await b.call("effect", { caster: "Aria", name: "Rage" }));
  ok(await b.call("effect", { caster: "Aria", name: "Reckless Attack" }));
  const w = play(startTurn({ combatants: [examplePc(), { ...exampleMonster(), uses: [{ name: "Rage", left: 1, max: 1 }] }] }, "wolf", seeded(1)));
  ok(await w.call("effect", { caster: "Dire Wolf", name: "Rage", level: 1 }));
  ok(await play(startTurn(pc({ level: 6, levels: { paladin: 6 } }), "aria", seeded(1))).call("effect", { caster: "Aria", name: "Aura of Protection", targets: ["Aria"] }));
});

test("Second Wind, Wholeness of Body, Lay on Hands and the like heal only their owner's way", async () => {
  const p = play(startTurn(exampleScene(), "aria", seeded(1)));
  no(await p.call("heal", { by: "Aria", source: "Second Wind", targets: ["Aria"] }), /no Second Wind/);
  no(await p.call("heal", { by: "Aria", source: "Wholeness of Body", targets: ["Aria"] }), /no Wholeness of Body/);
  no(await p.call("heal", { by: "Aria", source: "Divine Spark", targets: ["Aria"] }), /no Divine Spark/);
  no(await p.call("heal", { by: "Aria", source: "Adrenaline Rush", targets: ["Aria"] }), /no Adrenaline Rush/);
  no(await p.call("heal", { by: "Aria", source: "Tireless", targets: ["Aria"] }), /no Tireless/);
  const w = play(startTurn(exampleScene(), "wolf", seeded(1)));
  no(await w.call("heal", { by: "Dire Wolf", source: "Lay on Hands", targets: ["Dire Wolf"], amount: 5 }), /no Lay on Hands/);
  p.m.scene.combatants[1]!.hp = 10;
  ok(await p.call("heal", { by: "Aria", source: "Lay on Hands", targets: ["Dire Wolf"], amount: 5 })); // the Paladin's own
  const f = play(startTurn(pc({ levels: { fighter: 5 }, hp: 10 }), "aria", seeded(1)));
  ok(await f.call("heal", { by: "Aria", source: "Second Wind", targets: ["Aria"] }));
});

test("Turn Undead, Intimidating Presence, Hurl Through Hell and Bardic Inspiration need their owner", async () => {
  const p = play(startTurn(exampleScene(), "aria", seeded(1)));
  no(await p.call("save", { by: "Aria", source: "Turn Undead", targets: ["Dire Wolf"] }), /no Turn Undead/);
  no(await p.call("save", { by: "Aria", source: "Intimidating Presence", targets: ["Dire Wolf"] }), /no Intimidating Presence/);
  no(await p.call("save", { by: "Aria", source: "Hurl Through Hell", targets: ["Dire Wolf"] }), /no Hurl Through Hell/);
  no(await p.call("save", { by: "Aria", source: "Breath Weapon", targets: ["Dire Wolf"] }), /no Breath Weapon/);
  no(await p.call("inspire", { bard: "Aria", target: "Dire Wolf" }), /no Bardic Inspiration/);
  const undead: Scene = { combatants: [{ ...examplePc(), levels: { cleric: 5 } }, { ...exampleMonster(), type: "undead" }] };
  ok(await play(startTurn(undead, "aria", seeded(1))).call("save", { by: "Aria", source: "Turn Undead", targets: ["Dire Wolf"] }));
  ok(await play(startTurn(pc({ breath: "fire" }), "aria", seeded(1))).call("save", { by: "Aria", source: "Breath Weapon", targets: ["Dire Wolf"] }));
});

// "Once per turn when you hit a creature with a Monk weapon or an Unarmed Strike, you can expend 1 Focus Point to attempt a stunning strike."
test("Stunning Strike needs a Monk (focus, the trait or Monk 5) and, on a tracked turn, a hit on that target this turn", async () => {
  const p = play(startTurn(exampleScene(), "aria", seeded(1)));
  no(await p.call("save", { by: "Aria", source: "Stunning Strike", targets: ["Dire Wolf"], dc: 14 }), /no Stunning Strike/);
  const monk = pc({ levels: { monk: 5 }, focus: { left: 5, max: 5 } });
  const m = play(startTurn(monk, "aria", seeded(1)), faces([19, 20], [4, 8], [4, 8], [3, 20])); // the hit, its damage twice (Savage Attacker), the save
  no(await m.call("save", { by: "Aria", source: "Stunning Strike", targets: ["Dire Wolf"] }), /follows a hit/);
  assert.equal(m.m.scene.combatants[0]!.focus!.left, 5);
  ok(await m.call("attack", sword));
  const out = ok(await m.call("save", { by: "Aria", source: "Stunning Strike", targets: ["Dire Wolf"] }));
  assert.match(String(out.text), /Stunned/);
  assert.equal(m.m.scene.combatants[0]!.focus!.left, 4);
});

// Warlock: "Once you use this feature, you can't do so again until you finish a Long Rest."
test("Magical Cunning, with no uses entry, is once until a Long Rest", async () => {
  const lock = pc({ levels: { warlock: 5 }, traits: ["Magical Cunning"], slots: [{ level: 3, left: 0, max: 2, pact: true }], uses: [] });
  const p = play(lock);
  assert.match(String(ok(await p.call("regain", { who: "Aria", feature: "Magical Cunning" })).text), /1 Pact slot back/);
  p.m.scene.combatants[0]!.slots![0]!.left = 0;
  no(await p.call("regain", { who: "Aria", feature: "Magical Cunning" }), /Long Rest/);
  ok(await p.call("rest", { kind: "long", who: ["Aria"] }));
  p.m.scene.combatants[0]!.slots![0]!.left = 0;
  ok(await p.call("regain", { who: "Aria", feature: "Magical Cunning" }));
  assert.deepEqual(auditScene(lock).filter((n) => /Magical Cunning/.test(n.note)), []); // nothing more to map
});

test("Persistent Rage, Wild Resurgence's slot and Uncanny Metabolism are once until a Long Rest too", async () => {
  const barb = play(pc({ level: 15, levels: { barbarian: 15 }, traits: ["Persistent Rage"], uses: [{ name: "Rage", left: 0, max: 5 }] }));
  ok(await barb.call("regain", { who: "Aria", feature: "Persistent Rage" }));
  barb.m.scene.combatants[0]!.uses![0]!.left = 0;
  no(await barb.call("regain", { who: "Aria", feature: "Persistent Rage" }), /Long Rest/);
  const druid = play(pc({ levels: { druid: 5 }, traits: ["Wild Resurgence"], wild: { level: 5, left: 2 }, uses: [] }));
  ok(await druid.call("regain", { who: "Aria", feature: "Wild Resurgence", toSlot: true }));
  no(await druid.call("regain", { who: "Aria", feature: "Wild Resurgence", toSlot: true }), /Long Rest/);
  const monk = play(pc({ levels: { monk: 5 }, traits: ["Uncanny Metabolism"], focus: { left: 0, max: 5 }, uses: [] }));
  ok(await monk.call("regain", { who: "Aria", feature: "Uncanny Metabolism" }));
  no(await monk.call("regain", { who: "Aria", feature: "Uncanny Metabolism" }), /Long Rest/);
});

// Rogue: "Once you use this feature, you can't use it again until you finish a Short or Long Rest."
test("Stroke of Luck and the Boon of Fate, with no uses entry, are once until a rest brings them back", async () => {
  const rogue = pc({ level: 20, levels: { rogue: 20 }, traits: ["Stroke of Luck"] });
  const p = play(startTurn(rogue, "aria", seeded(1)), faces([2, 20], [4, 8], [4, 8]));
  assert.match(String(ok(await p.call("attack", { ...sword, strokeOfLuck: true })).text), /Stroke of Luck/);
  no(await p.call("attack", { ...sword, strokeOfLuck: true }), /Stroke of Luck/);
  const q = play(pc({ level: 20, levels: { rogue: 20 }, traits: ["Stroke of Luck"], spent: ["Stroke of Luck"] }));
  ok(await q.call("rest", { kind: "short", who: ["Aria"] }));
  assert.ok(!q.m.scene.combatants[0]!.spent?.includes("Stroke of Luck"));
});

test("auditScene asks for the uses entry of a feature held by its trait alone", () => {
  const notes = auditScene(pc({ traits: ["Action Surge", "Savage Attacker"] })).filter((n) => n.who === "Aria");
  assert.deepEqual(notes.map((n) => n.field), ["uses"]);
  assert.match(notes[0]!.note, /Action Surge/);
  assert.deepEqual(auditScene(exampleScene()), []);
});
