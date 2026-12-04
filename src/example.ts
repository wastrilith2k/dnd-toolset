// One player character and one monster with every switch on, as an app should map them: auditScene (audit.ts) lists nothing for this scene, and
// a test keeps it so. Copy these, not a test fixture. The Paladin's numbers follow the class's level 5 row (Proficiency Bonus +3, 4 and 2 slots,
// Lay on Hands 5 x level, Channel Divinity twice, Paladin's Smite's one free Divine Smite); the Dire Wolf is its stat block. From the System
// Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0
// (https://creativecommons.org/licenses/by/4.0/legalcode).
import type { Combatant, Scene } from "./types.ts";

/** a level 5 Paladin (STR 16, DEX 10, CON 14, INT 8, WIS 12, CHA 16), chain mail and a shield */
export const examplePc = (): Combatant => ({
  id: "aria", name: "Aria",
  player: true, // a typed d20 is taken only for a creature with this
  level: 5, levels: { paladin: 5 }, // the character's level, and its classes by name (what the scene check reads to know its class resources)
  size: "Medium", type: "humanoid",
  ac: 18, armor: true, shield: 2, // the shield's 2 is already in ac
  hp: 44, maxHp: 44,
  prof: 3,
  saves: { str: 3, dex: 0, con: 2, int: -1, wis: 4, cha: 6 }, // all six, proficient or not
  checks: { str: 3, dex: 0, con: 2, int: -1, wis: 1, cha: 3 }, // the ability modifiers
  skills: { Athletics: 6, Persuasion: 6 }, // the proficient ones
  attacksPerAction: 2, // Extra Attack
  attacks: [
    { name: "Longsword", toHit: 6, damage: [{ dice: "1d8+3", type: "slashing" }], mod: 3, mastery: "Sap" },
    { name: "Javelin", toHit: 6, damage: [{ dice: "1d6+3", type: "piercing" }], mod: 3, ranged: true, ability: "str", mastery: "Slow" },
  ],
  spellAbility: "cha", spellDc: 14, spellMod: 3,
  slots: [{ level: 1, left: 4, max: 4 }, { level: 2, left: 2, max: 2 }],
  uses: [
    { name: "Lay on Hands", left: 25, max: 25, back: "long" }, // a pool: left is its points
    { name: "Channel Divinity", left: 2, max: 2, back: "short-one" },
    { name: "Divine Smite", left: 1, max: 1, back: "long", level: 1 }, // Paladin's Smite: one casting with no slot
  ],
  hitDice: [{ die: 10, left: 5, max: 5 }],
  deathSaves: { success: 0, fail: 0 }, // set: the library runs its 0 HP
  traits: ["Savage Attacker"], // by the names in TRAITS
});

/** the SRD Dire Wolf (CR 1) */
export const exampleMonster = (): Combatant => ({
  id: "wolf", name: "Dire Wolf",
  cr: 1, size: "Large", type: "beast",
  ac: 14, hp: 22, maxHp: 22,
  prof: 2,
  saves: { str: 3, dex: 2, con: 2, int: -4, wis: 1, cha: -2 }, // a stat block's SAVE column, all six
  checks: { str: 3, dex: 2, con: 2, int: -4, wis: 1, cha: -2 }, // its MOD column
  skills: { Perception: 5, Stealth: 4 },
  attacksPerAction: 1, // a Multiattack's count goes here
  slots: [], // every sheet says its slots: none here (a stat block's X/Day spells go in uses, its At Will ones in atWill)
  attacks: [{ name: "Bite", toHit: 5, damage: [{ dice: "1d10+3", type: "piercing" }], mod: 3, riders: [{ conditions: ["Prone"], size: "Large" }] }],
  traits: ["Pack Tactics"],
});

/** both, before Initiative: call the initiative tool, then turn at every turn */
export const exampleScene = (): Scene => ({ combatants: [examplePc(), exampleMonster()] });
