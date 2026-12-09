// The sheets of the model playtest's fights, mapped as src/example.ts shows (auditScene lists nothing). Party numbers are made up for the test;
// monsters follow their stat blocks. From the System Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd),
// licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
import type { Ability, Combatant } from "../../src/types.ts";

const six = (str: number, dex: number, con: number, int: number, wis: number, cha: number): Record<Ability, number> => ({ str, dex, con, int, wis, cha });
/** a level 5 player character */
const pc = (id: string, name: string, more: Partial<Combatant> & Pick<Combatant, "ac" | "hp" | "levels">): Combatant => ({
  id, name, player: true, level: 5, size: "Medium", type: "humanoid", prof: 3, maxHp: more.hp, saves: six(0, 0, 0, 0, 0, 0), checks: six(0, 0, 0, 0, 0, 0),
  attacksPerAction: 1, slots: [], deathSaves: { success: 0, fail: 0 }, ...more,
});

export const fighter = (): Combatant => pc("brann", "Brann", {
  ac: 18, hp: 49, levels: { fighter: 5 }, armor: true, attacksPerAction: 2,
  saves: six(7, 1, 6, 0, 1, 0), checks: six(4, 1, 3, 0, 1, 0), skills: { Athletics: 7 }, hitDice: [{ die: 10, left: 5, max: 5 }],
  uses: [{ name: "Second Wind", left: 3, max: 3, back: "short-one" }, { name: "Action Surge", left: 1, max: 1, back: "short" }],
  attacks: [
    { name: "Longsword", toHit: 7, damage: [{ dice: "1d8+4", type: "slashing" }], mod: 4, mastery: "Sap" },
    { name: "Javelin", toHit: 7, damage: [{ dice: "1d6+4", type: "piercing" }], mod: 4, ranged: true, ability: "str", mastery: "Slow" },
  ],
});

export const barbarian = (): Combatant => pc("korga", "Korga", {
  ac: 15, hp: 55, levels: { barbarian: 5 }, attacksPerAction: 2,
  saves: six(7, 2, 6, -1, 1, 0), checks: six(4, 2, 3, -1, 1, 0), skills: { Athletics: 7 }, hitDice: [{ die: 12, left: 5, max: 5 }],
  uses: [{ name: "Rage", left: 3, max: 3, back: "short-one" }], traits: ["Reckless Attack", "Danger Sense"],
  attacks: [{ name: "Greataxe", toHit: 7, damage: [{ dice: "1d12+4", type: "slashing" }], mod: 4, mastery: "Cleave", twoHanded: true }],
});

export const rogue = (): Combatant => pc("vesh", "Vesh", {
  ac: 15, hp: 38, levels: { rogue: 5 }, sneak: "3d6",
  saves: six(0, 7, 2, 4, 1, 1), checks: six(0, 4, 2, 1, 1, 1), skills: { Stealth: 10, Perception: 4 }, hitDice: [{ die: 8, left: 5, max: 5 }],
  traits: ["Cunning Action", "Uncanny Dodge"],
  attacks: [
    { name: "Shortsword", toHit: 7, damage: [{ dice: "1d6+4", type: "piercing" }], mod: 4, mastery: "Vex", finesse: true, light: true },
    { name: "Shortbow", toHit: 7, damage: [{ dice: "1d6+4", type: "piercing" }], mod: 4, mastery: "Vex", ranged: true },
  ],
});

export const wizard = (): Combatant => pc("orla", "Orla", {
  ac: 12, hp: 32, levels: { wizard: 5 }, arcane: { level: 5 },
  saves: six(-1, 2, 2, 7, 4, 0), checks: six(-1, 2, 2, 4, 1, 0), skills: { Arcana: 7 }, hitDice: [{ die: 6, left: 5, max: 5 }],
  spellAbility: "int", spellDc: 15, spellMod: 4, traits: ["Shield"], slots: [{ level: 1, left: 4, max: 4 }, { level: 2, left: 3, max: 3 }, { level: 3, left: 2, max: 2 }],
  attacks: [{ name: "Fire Bolt", toHit: 7, damage: [{ dice: "1d10", type: "fire" }], spell: true, ranged: true }],
});

export const cleric = (): Combatant => pc("ada", "Ada", {
  ac: 18, hp: 38, levels: { cleric: 5 }, armor: true, shield: 2,
  saves: six(1, 0, 2, 0, 7, 4), checks: six(1, 0, 2, 0, 4, 1), skills: { Religion: 3, Insight: 7 }, hitDice: [{ die: 8, left: 5, max: 5 }],
  spellAbility: "wis", spellDc: 15, spellMod: 4, slots: [{ level: 1, left: 4, max: 4 }, { level: 2, left: 3, max: 3 }, { level: 3, left: 2, max: 2 }],
  uses: [{ name: "Channel Divinity", left: 2, max: 2, back: "short-one" }],
  attacks: [{ name: "Mace", toHit: 4, damage: [{ dice: "1d6+1", type: "bludgeoning" }], mod: 1 }],
});

export const goblin = (id: string, name: string): Combatant => ({
  id, name, cr: 0.25, size: "Small", type: "fey", ac: 15, hp: 10, maxHp: 10, prof: 2, saves: six(-1, 2, 0, 0, -1, -1), checks: six(-1, 2, 0, 0, -1, -1),
  skills: { Stealth: 6 }, attacksPerAction: 1, slots: [], traits: ["Nimble Escape"],
  attacks: [
    { name: "Scimitar", toHit: 4, damage: [{ dice: "1d6+2", type: "slashing" }], mod: 2 },
    { name: "Shortbow", toHit: 4, damage: [{ dice: "1d6+2", type: "piercing" }], mod: 2, ranged: true },
  ],
});

export const ogre = (): Combatant => ({
  id: "ogre", name: "Ogre", cr: 2, size: "Large", type: "giant", ac: 11, hp: 68, maxHp: 68, prof: 2, saves: six(4, -1, 3, -3, -2, -2), checks: six(4, -1, 3, -3, -2, -2),
  attacksPerAction: 1, slots: [],
  attacks: [
    { name: "Greatclub", toHit: 6, damage: [{ dice: "2d8+4", type: "bludgeoning" }], mod: 4 },
    { name: "Javelin", toHit: 6, damage: [{ dice: "2d6+4", type: "piercing" }], mod: 4, ranged: true },
  ],
});

/** the Adult White Dragon, already wounded (110 of its 200 Hit Points) and weakened (two Rends, a smaller breath) so that a level 5 party sees several rounds */
export const dragon = (): Combatant => ({
  id: "dragon", name: "White Dragon", cr: 13, size: "Huge", type: "dragon", ac: 18, hp: 110, maxHp: 200, prof: 5,
  saves: six(6, 5, 6, -1, 6, 1), checks: six(6, 0, 6, -1, 1, 1), skills: { Perception: 11, Stealth: 5 }, immune: ["cold"],
  attacksPerAction: 2, slots: [], legendary: 3, legendaryMax: 3, legendaryActions: 3,
  attacks: [{ name: "Rend", toHit: 11, damage: [{ dice: "2d6+6", type: "slashing" }, { dice: "1d8", type: "cold" }], mod: 6 }],
  recharge: [{ name: "Cold Breath", min: 5 }],
  actions: [
    { name: "Cold Breath", ability: "con", dc: 16, damage: [{ dice: "6d8", type: "cold" }] },
    { name: "Freezing Burst", ability: "con", dc: 14, damage: [{ dice: "2d6", type: "cold" }], half: false },
  ],
});
