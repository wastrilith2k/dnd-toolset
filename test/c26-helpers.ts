// Shared by the C26 tests: a player over an in-memory scene, and the SRD 5.2.1 Adult Red Dragon as test/c25-dragon.test.ts maps it (System
// Reference Document 5.2.1 by Wizards of the Coast LLC, https://www.dndbeyond.com/srd, CC-BY-4.0, https://creativecommons.org/licenses/by/4.0/legalcode).
import assert from "node:assert/strict";
import { dndTools, exampleMonster, examplePc } from "../src/index.ts";
import type { Combatant, Scene } from "../src/index.ts";
import { seeded } from "../src/dice.ts";
import { memory } from "./helpers.ts";

export type Out = Record<string, unknown>;
export const play = (s: Scene, seed = 4) => {
  const m = memory(s, seeded(seed)), t = dndTools(() => m.session) as unknown as Record<string, { execute(i: unknown, c: unknown): Promise<Out> }>;
  return { m, call: (tool: string, input: unknown) => t[tool]!.execute(input, undefined) };
};
export const ok = (out: Out) => { assert.equal(out.error, undefined, String(out.error)); return out; };
export const text = (out: Out) => String(ok(out).text);
export const no = (out: Out, re: RegExp) => assert.match(String(out.error), re);
export const who = (s: Scene, id: string) => s.combatants.find((c) => c.id === id)!;

/** nine slot levels, four of each */
export const SLOTS = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((level) => ({ level, left: 4, max: 4 }));
/** the example Paladin with more Hit Points, and the example Dire Wolf with 300 */
export const aria = (more: Partial<Combatant> = {}): Combatant => ({ ...examplePc(), hp: 500, maxHp: 500, ...more });
export const wolf = (more: Partial<Combatant> = {}): Combatant => ({ ...exampleMonster(), hp: 300, maxHp: 300, ...more });
/** every save of the Wolf's fails (a -20) */
export const WEAK = { str: -20, dex: -20, con: -20, int: -20, wis: -20, cha: -20 };

export const adultRedDragon = (): Combatant => ({
  id: "dragon", name: "Dragon", cr: 17, size: "Huge", type: "dragon", ac: 19, hp: 256, maxHp: 256, prof: 6,
  saves: { str: 8, dex: 6, con: 7, int: 3, wis: 7, cha: 6 }, checks: { str: 8, dex: 0, con: 7, int: 3, wis: 1, cha: 6 },
  skills: { Perception: 13, Stealth: 6 }, immune: ["fire"],
  legendary: 3, legendaryMax: 3, legendaryActions: 3, attacksPerAction: 3, swaps: ["Scorching Ray"],
  spellDc: 20, spellMod: 6, spellAbility: "cha",
  slots: [], // no slots: "At Will: Command (level 2 version), Detect Magic, Scorching Ray. 1/Day Each: Fireball, Scrying"
  atWill: ["Command", "Detect Magic", "Scorching Ray"], versions: { command: 2 },
  uses: [{ name: "Fireball", left: 1, max: 1, back: "long" }, { name: "Scrying", left: 1, max: 1, back: "long" }],
  recharge: [{ name: "Fire Breath", min: 5 }],
  actions: [{ name: "Fire Breath", ability: "dex", dc: 21, damage: [{ dice: "17d6", type: "fire" }] }],
  attacks: [
    { name: "Rend", toHit: 14, damage: [{ dice: "1d10+8", type: "slashing" }, { dice: "2d4", type: "fire" }], mod: 8 },
    { name: "Scorching Ray", toHit: 12, spell: true, ranged: true, damage: [{ dice: "2d6", type: "fire" }] },
  ],
});
