// The numbers a creature's sheet fixes, read instead of the call's (C22): its spell save DC, its spellcasting ability modifier, its level, and
// a feature's own DC (8 + an ability modifier + Proficiency Bonus). The sheet's value wins. A typed spell save DC or modifier that differs is
// not used, and the note says so; a typed level that differs is refused. A sheet without the value falls back to the typed one (the fields are
// opt-in, as slots and uses are). Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC
// (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
import type { Ability, Combatant, Scene } from "./types.ts";

/** the named override (notSheet): the typed DC or modifier is used instead of the sheet's. "item": a magic item or Spell Scroll with its own
 * save DC ("cast Fireball (save DC 15) from it"; "The level of the spell on the scroll determines the spell's saving throw DC");
 * "second ability": a spell cast with another spellcasting ability than the sheet's (a multiclass character's, a species' or a feat's spell).
 * ponytail: the sheet holds one spellcasting ability (spellDc, spellMod, spellAbility); a list by class when an app maps a multiclass sheet,
 * and then "second ability" can be read instead of typed */
export const NOT_SHEET = ["item", "second ability"] as const;
export type NotSheet = (typeof NOT_SHEET)[number];
const whose = (own: NotSheet) => (own === "item" ? "the item's own" : "a second spellcasting ability's own");

/** by's spell save DC: its sheet's (Innate Sorcery, while it lasts on by, adds 1), else the typed one. note: the typed one wasn't used.
 * ponytail: Innate Sorcery's +1 is for Sorcerer spells; here it is on every spell by casts (a multiclass sheet would need the spell's class) */
export function sheetDc(s: Scene, by: Combatant | undefined, typed?: number, own?: NotSheet): { dc?: number; note: string } {
  if (own && typed !== undefined) return { dc: typed, note: by?.spellDc === undefined ? "" : `DC ${typed} is ${whose(own)}, not ${by.name}'s sheet's ${by.spellDc}.` };
  if (by?.spellDc === undefined) return { dc: typed, note: "" };
  const innate = (s.lasting ?? []).some((l) => l.on === by.id && l.name === "Innate Sorcery") ? 1 : 0, dc = by.spellDc + innate;
  return { dc, note: typed !== undefined && typed !== dc ? `${by.name}'s spell save DC is ${dc} on its sheet${innate ? " (Innate Sorcery: +1)" : ""}: the ${typed} given is not used.` : "" };
}

/** by's spellcasting ability modifier: its sheet's spellMod, else its check modifier for spellAbility, else the typed one */
export function sheetMod(by: Combatant | undefined, typed?: number, not?: NotSheet): { mod?: number; note: string } {
  const own = by?.spellMod ?? (by?.spellAbility ? by.checks?.[by.spellAbility] : undefined);
  if (not && typed !== undefined) return { mod: typed, note: own === undefined ? "" : `modifier ${typed} is ${whose(not)}, not ${by!.name}'s sheet's ${own}.` };
  if (own === undefined) return { mod: typed, note: "" };
  return { mod: own, note: typed !== undefined && typed !== own ? `${by!.name}'s spellcasting modifier is ${own} on its sheet: the ${typed} given is not used.` : "" };
}

/** (C26) by's level in cls as its sheet's levels has it, the class name read in any case ({ Fighter: 5 } is { fighter: 5 }): the one reader
 * of levels (owns.ts, audit.ts and the two below go through it) */
export const levelIn = (by: Combatant, cls: string): number | undefined => {
  const k = cls.trim().toLowerCase();
  return Object.entries(by.levels ?? {}).find(([name]) => name.trim().toLowerCase() === k)?.[1];
};

/** by's level for what: its sheet's (a class feature's, cls: its class level, classLevel); a typed one that differs is refused, and one is
 * used only when the sheet has none */
export function sheetLevel(by: Combatant, typed: number | undefined, what: string, cls?: string): { level?: number } | { error: string } {
  const own = cls ? classLevel(by, cls) : by.level; // (C23b) a class feature: its class's level when the sheet lists levels
  if (own !== undefined && typed !== undefined && typed !== own) return { error: `${by.name} is level ${own} on its sheet${cls && by.levels ? ` (${cls} ${own})` : ""}: ${what} can't be at level ${typed}. Leave level out.` };
  return { level: own ?? typed };
}

/** (C23b) by's level in cls ("fighter"): its sheet's levels entry when it lists levels (C28: none in that class is undefined, never the
 * character level: "Fighter 9 / Wizard 3" is a level 9 Fighter), else its character level (a single-class sheet lists only level) */
export const classLevel = (by: Combatant, cls: string): number | undefined => (by.levels && Object.keys(by.levels).length ? levelIn(by, cls) : by.level);

/** a feature's save DC, 8 + by's ability modifier + its Proficiency Bonus, when its sheet has both (checks, prof) */
export const abilityDc = (by: Combatant, ability: Ability): number | undefined => (by.prof !== undefined && by.checks?.[ability] !== undefined ? 8 + by.checks[ability]! + by.prof : undefined);
