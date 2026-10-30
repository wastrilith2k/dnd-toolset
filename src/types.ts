// The library's own state. Each app maps its storage to and from a Scene (see tools.ts Session).
export type Mode = "normal" | "advantage" | "disadvantage";

/** one damage part: its dice (with any numbers: "1d8+3") and its type, lower case ("force") */
export interface Damage { dice: string; type: string }

/** a weapon or spell attack a combatant makes. beams: Eldritch Blast's beams at the caster's level (each its own attack call) */
export interface Attack { name: string; toHit: number; damage: Damage[]; spell?: boolean; beams?: number }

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
  immune?: string[];
  attacks?: Attack[];
}

/** Hex or Hunter's Mark: by and on are combatant ids */
export interface Mark { spell: string; by: string; on: string; die: string; type: string }

/** the current turn: whose it is, and the beams of each beam attack used in it */
export interface Turn { actor: string; beams?: Record<string, number> }

export interface Scene { combatants: Combatant[]; marks?: Mark[]; turn?: Turn }

/** a handler's answer: the new scene and its result, or why nothing changed */
export type Outcome<R> = { scene: Scene; result: R } | { error: string };
