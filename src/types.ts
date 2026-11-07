// The library's own state. Each app maps its storage to and from a Scene (see tools.ts Session).
export type Mode = "normal" | "advantage" | "disadvantage";
/** the mode the model asks for, from circumstances only (the tools add conditions, masteries and effects): both, when it has each */
export type Asked = Mode | "both";
/** cover between the attacker (or the effect's origin) and the target: +2 or +5 to AC and DEX saves */
export type Cover = "half" | "three-quarters";

/** one damage part: its dice (with any numbers: "1d8+3") and its type, lower case ("force") */
export interface Damage { dice: string; type: string }

export type Ability = "str" | "dex" | "con" | "int" | "wis" | "cha";
export type Size = "Tiny" | "Small" | "Medium" | "Large" | "Huge" | "Gargantuan";
/** the 2024 weapon masteries (Nick is recorded, not yet applied: the library doesn't count attacks or Bonus Actions) */
export type Mastery = "Cleave" | "Graze" | "Nick" | "Push" | "Sap" | "Slow" | "Topple" | "Vex";

/** a weapon or spell attack a combatant makes. beams: Eldritch Blast's beams at the caster's level (each its own attack call).
 * mastery: the weapon's, only when the attacker can use it (the Weapon Mastery feature and its chosen weapons).
 * mod: the attack roll's ability modifier, already in the first damage part's dice (Graze deals it, Topple's DC adds it, Cleave's damage drops it).
 * ranged, finesse: the weapon's (Sneak Attack needs one; a smite needs a melee weapon, neither ranged nor a spell) */
export interface Attack { name: string; toHit: number; damage: Damage[]; spell?: boolean; beams?: number; mastery?: Mastery; mod?: number; ranged?: boolean; finesse?: boolean }

export interface Combatant {
  id: string;
  name: string;
  ac: number;
  hp: number;
  maxHp: number;
  tempHp?: number;
  conditions?: string[];
  resist?: string[];
  vuln?: string[];
  /** damage types and conditions ("prone"), as a 2024 stat block's Immunities line lists them */
  immune?: string[];
  attacks?: Attack[];
  /** Proficiency Bonus (Topple's DC) */
  prof?: number;
  /** saving throw bonuses, each ability's whether proficient or not (Topple skips a creature with no con) */
  saves?: Partial<Record<Ability, number>>;
  size?: Size;
  /** at 0 HP and making death saves (a PC, an ally): it can still be attacked; the app counts the failures */
  dying?: boolean;
  /** Exhaustion's level: -2 per level on its d20 Tests */
  exhaustion?: number;
  /** Sneak Attack's dice ("3d6"), a Rogue's */
  sneak?: string;
  /** creature type, lower case ("undead"): Divine Smite's extra die on a fiend or an undead */
  type?: string;
  /** the features and stat block traits the rules here read, by name, any case: "Evasion", "Danger Sense", "Magic Resistance" */
  traits?: string[];
  /** Legendary Resistance's uses left: each turns a failed save into a success */
  legendary?: number;
}

/** Hex or Hunter's Mark: by and on are combatant ids */
export interface Mark { spell: string; by: string; on: string; die: string; type: string }

/** a mastery's lasting effect: by put it on on (ids). left: how many of by's turn starts it outlasts (Vex 1: to the end of by's next turn;
 * Sap and Slow 0: to its start) */
export interface Effect { mastery: "Vex" | "Sap" | "Slow"; by: string; on: string; left: number }

/** the current turn: whose it is; tracked: the app started it (startTurn), so an attack by anyone else is off-turn; the beams of each beam
 * attack used in it; Cleave's extra attack (after hits on from, with attack) or "used"; sneak: who used Sneak Attack in it (an opportunity
 * attack's counts on this turn); smite: the actor's smite (a Bonus Action); lastHit: the actor's last attack, when it was a melee weapon hit, and
 * what it dealt (a smite is that hit's damage too: one concentration save for both) */
export interface Turn {
  actor: string; tracked?: true; beams?: Record<string, number>; cleave?: { from: string[]; attack: string } | "used";
  sneak?: string[]; smite?: true; lastHit?: { by: string; on: string; crit: boolean; dealt: number };
}

/** a hit rolled with hold: its damage parts rolled, not yet applied, waiting for the target's reaction (resolvePending); dice: their roll text */
export interface PendingHit { by: string; on: string; attack: string; d20: number[]; total: number; ac: number; crit: boolean; parts: { type: string; amount: number }[]; dice: string }

export interface Scene { combatants: Combatant[]; marks?: Mark[]; effects?: Effect[]; turn?: Turn; pending?: PendingHit }

/** a handler's answer: the new scene and its result, or why nothing changed */
export type Outcome<R> = { scene: Scene; result: R } | { error: string };
