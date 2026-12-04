// C25, finding 6: an attack spell the tool knows by name needs no entry in the sheet's attacks: the attack is built from the caster's
// Proficiency Bonus and spellcasting modifier, as save builds a save spell from spellDc. "Spell attack modifier = your spellcasting ability
// modifier + your Proficiency Bonus", and each spell's dice, paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast
// LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
import { test } from "node:test";
import assert from "node:assert/strict";
import { dndTools, exampleScene, startTurn } from "../src/index.ts";
import type { Combatant, Scene } from "../src/index.ts";
import { ATTACK_SPELLS } from "../src/spells.ts";
import { seeded } from "../src/dice.ts";
import { faces, memory } from "./helpers.ts";

type Out = Record<string, unknown>;
const play = (s: Scene, rng = seeded(4)) => {
  const m = memory(s, rng), t = dndTools(() => m.session) as unknown as Record<string, { execute(i: unknown, c: unknown): Promise<Out> }>;
  return { m, call: (tool: string, input: unknown) => t[tool]!.execute(input, undefined) };
};
const ok = (out: Out) => { assert.equal(out.error, undefined, String(out.error)); return out; };
/** Aria (prof 3, spellMod 3: +6 to hit), with slots to level 3 and nothing but her weapons in attacks */
const cleric = (more: Partial<Combatant> = {}): Scene => {
  const s = exampleScene();
  Object.assign(s.combatants[0]!, { slots: [1, 2, 3].map((level) => ({ level, left: 4, max: 4 })), ...more });
  s.combatants[1]!.hp = s.combatants[1]!.maxHp = 500;
  return startTurn(s, "aria", seeded(1));
};

test("Guiding Bolt with no sheet entry: +6 to hit, 4d6 radiant, its slot and its rider", async () => {
  const p = play(cleric(), faces([15, 20], [1, 6], [2, 6], [3, 6], [4, 6]));
  const out = ok(await p.call("attack", { attacker: "Aria", attack: "Guiding Bolt", target: "Dire Wolf" }));
  assert.equal(out.total, 21);
  assert.match(String(out.text), /4d6 = .* = 10 radiant/);
  assert.match(String(out.text), /Level 1 slot spent \(3 left\)/);
  assert.match(String(out.text), /next attack roll against Dire Wolf/);
});

test("Scorching Ray's three rays, a cantrip's dice by level, Spiritual Weapon's modifier, a touch spell in melee", async () => {
  const p = play(cleric());
  assert.deepEqual(ok(await p.call("attack", { attacker: "Aria", attack: "Scorching Ray", target: "Dire Wolf" })).beam, { n: 1, of: 3 });
  const bolt = play(cleric(), faces([15, 20], [1, 10], [2, 10]));
  assert.match(String(ok(await bolt.call("attack", { attacker: "Aria", attack: "fire bolt", target: "Dire Wolf" })).text), /Fire Bolt 2d10 = .* fire/); // level 5
  const weapon = play(cleric(), faces([15, 20], [4, 8]));
  assert.match(String(ok(await weapon.call("attack", { attacker: "Aria", attack: "Spiritual Weapon", target: "Dire Wolf" })).text), /1d8\+3 = \[4\] \+ 3 = 7 force/);
  const touch = play(cleric({ conditions: ["Prone"] }), faces([15, 20], [1, 8], [1, 8]));
  assert.doesNotMatch(String(ok(await touch.call("attack", { attacker: "Aria", attack: "Shocking Grasp", target: "Dire Wolf" })).text), /ranged/i);
});

test("every attack spell of the table has its dice but the two whose damage type the caster picks, and the sheet's own entry wins", async () => {
  for (const def of Object.values(ATTACK_SPELLS)) {
    const out = await play(cleric()).call("attack", { attacker: "Aria", attack: def.name, target: "Dire Wolf" });
    if (["Chromatic Orb", "Sorcerous Burst"].includes(def.name)) assert.match(String(out.error), /damage type is its caster's choice.*attacks/, def.name);
    else assert.equal(out.error, undefined, `${def.name}: ${out.error}`);
  }
  const own = play(cleric({ attacks: [{ name: "Guiding Bolt", toHit: 9, spell: true, ranged: true, damage: [{ dice: "4d6", type: "radiant" }] }] }), faces([10, 20], [1, 6], [1, 6], [1, 6], [1, 6]));
  assert.equal(ok(await own.call("attack", { attacker: "Aria", attack: "Guiding Bolt", target: "Dire Wolf" })).total, 19);
});

test("with no spellMod or prof on the sheet the refusal says what builds it; a name no table knows is refused as before", async () => {
  const bare = cleric(); delete bare.combatants[0]!.spellMod;
  assert.match(String((await play(bare).call("attack", { attacker: "Aria", attack: "Guiding Bolt", target: "Dire Wolf" })).error), /Guiding Bolt is a spell this tool knows.*spellMod and prof.*or list it in attacks/);
  assert.match(String((await play(cleric()).call("attack", { attacker: "Aria", attack: "Moon Lance", target: "Dire Wolf" })).error), /has no attack "Moon Lance"/);
});
