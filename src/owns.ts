// (C25) Who has a feature. A class feature a tool runs by name (Action Surge, Rage, Second Wind, Lay on Hands, Stunning Strike) is its
// creature's only when the sheet says so one of three ways: an entry of that name in uses (which also counts it), the trait, or a level in the
// class that grants it. Anything else is refused, so a Paladin has no Action Surge and a dragon no Rage. The levels are the class tables' of
// the System Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0
// (https://creativecommons.org/licenses/by/4.0/legalcode).
import { has } from "./conditions.ts";
import { levelIn } from "./sheet.ts";
import { usesOf } from "./uses.ts";
import type { Combatant } from "./types.ts";

const key = (x: string) => x.trim().toLowerCase().replace(/’/g, "'");
const cap = (x: string) => x[0]!.toUpperCase() + x.slice(1);

/** the feature (lower case) and the class levels that grant it.
 * ponytail: the SRD's classes and the one subclass it prints for each, so a class level grants its SRD subclass's features too (Wholeness of
 * Body at Monk 6, the Fiend's at Warlock 3 and 14, the Berserker's at Barbarian 14); a subclass column on the sheet when an app maps others.
 * A species trait (Adrenaline Rush, Breath Weapon) has no row: the trait or its uses entry */
export const GRANTS: Record<string, [cls: string, level: number][]> = {
  "action surge": [["fighter", 2]], "second wind": [["fighter", 1]],
  "rage": [["barbarian", 1]], "reckless attack": [["barbarian", 2]], "intimidating presence": [["barbarian", 14]],
  "bardic inspiration": [["bard", 1]], "jack of all trades": [["bard", 2]],
  "channel divinity": [["cleric", 2], ["paladin", 3]], "turn undead": [["cleric", 2]], "divine spark": [["cleric", 2]],
  "lay on hands": [["paladin", 1]], "aura of protection": [["paladin", 6]],
  "stunning strike": [["monk", 5]], "wholeness of body": [["monk", 6]],
  "tireless": [["ranger", 10]],
  "dark one's blessing": [["warlock", 3]], "hurl through hell": [["warlock", 14]],
  // (C26) the regain tool's features, by their class tables
  "magical cunning": [["warlock", 2]], "font of inspiration": [["bard", 5]], "wild resurgence": [["druid", 5]], "uncanny metabolism": [["monk", 2]], "persistent rage": [["barbarian", 15]],
};

/** the Cleric's two Channel Divinity options: a sheet that counts Channel Divinity and names no classes has them (with levels, the Cleric's say) */
const VIA: Record<string, string> = { "turn undead": "Channel Divinity", "divine spark": "Channel Divinity" };

/** c has feature: its uses entry, the trait, or a class level that grants it (levels) */
export const owns = (c: Combatant, feature: string): boolean =>
  !!usesOf(c, feature) || has(c.traits, key(feature)) || (Object.hasOwn(GRANTS, key(feature)) ? GRANTS[key(feature)]! : []).some(([cls, lv]) => (levelIn(c, cls) ?? 0) >= lv)
  || (Object.hasOwn(VIA, key(feature)) && !c.levels && (!!usesOf(c, VIA[key(feature)]!) || has(c.traits, key(VIA[key(feature)]!))));

/** why c can't use feature, naming what to map; undefined when it has it. also: other evidence on the sheet (a Monk's focus, a Dragonborn's breath) */
export function lacks(c: Combatant, feature: string, also = false): { error: string } | undefined {
  if (also || owns(c, feature)) return undefined;
  const from = (Object.hasOwn(GRANTS, key(feature)) ? GRANTS[key(feature)]! : []).map(([cls, lv]) => `${cap(cls)} level ${lv}`).join(" or ");
  const levels = from ? `its class in levels ({ ${GRANTS[key(feature)]![0]![0]}: n }: ${feature} comes at ${from}${c.level !== undefined && !c.levels ? `; ${c.name}'s sheet has level alone, which names no class` : ""}), ` : "";
  return { error: `${c.name} has no ${feature}: nothing on its sheet gives it. If it does have it, the scene must say so: ${levels}the trait "${feature}", or a "${feature}" entry in uses (which counts it). Don't rule it by hand.` };
}
