// The names the rules fix: the 15 conditions, the 13 damage types, and each skill's ability. A name a model types that is none of them is refused,
// not stored (it would do nothing). Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC
// (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
import type { Ability } from "./types.ts";

export const CONDITIONS = ["Blinded", "Charmed", "Deafened", "Exhaustion", "Frightened", "Grappled", "Incapacitated", "Invisible", "Paralyzed", "Petrified", "Poisoned", "Prone",
  "Restrained", "Stunned", "Unconscious"] as const;
export const DAMAGE_TYPES = ["acid", "bludgeoning", "cold", "fire", "force", "lightning", "necrotic", "piercing", "poison", "psychic", "radiant", "slashing", "thunder"] as const;
/** the ability each skill normally goes with (the Skills table) */
export const SKILL_ABILITY: Record<string, Ability> = { acrobatics: "dex", "animal handling": "wis", arcana: "int", athletics: "str", deception: "cha", history: "int", insight: "wis",
  intimidation: "cha", investigation: "int", medicine: "wis", nature: "int", perception: "wis", performance: "cha", persuasion: "cha", religion: "int", "sleight of hand": "dex",
  stealth: "dex", survival: "wis" };

const key = (x: string) => x.trim().toLowerCase();

/** the edit distance between a and b (insert, delete, replace) */
export function distance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j]! + 1, next[j - 1]! + 1, row[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length]!;
}

/** the first of given that isn't one of list (any case, trimmed), as a refusal that names the closest one and the whole list */
function bad(given: (string | undefined)[], list: readonly string[], what: string, also: string[] = []): { error: string } | undefined {
  const wrong = given.find((x) => x !== undefined && !list.some((y) => key(y) === key(x)) && !also.includes(key(x)));
  if (wrong === undefined) return undefined;
  const close = list.map((y) => ({ y, d: distance(key(wrong), key(y)) })).sort((a, b) => a.d - b.d)[0]!;
  return { error: `"${wrong.slice(0, 30)}" isn't ${what}${close.d <= 2 ? ` (${close.y}?)` : ""}: ${list.join(", ")}.` };
}

/** why these conditions can't be given: one isn't a condition of the rules. ponytail: no escape for a sixteenth (the SRD has none; a state the
 * rules don't name would be stored and do nothing): add an `other` input if an app needs its own markers */
export const badCondition = (given: string[] | undefined) => bad((given ?? []).filter((x) => x.trim()), CONDITIONS, "a condition"); // (a blank entry is dropped by its caller, as before)
/** why this damage can't be dealt or resisted: a type isn't one of the rules' 13 (all: an effect's Resistance to every damage, where allowed) */
export const badDamageType = (given: (string | undefined)[] | undefined, all = false) => bad(given ?? [], DAMAGE_TYPES, "a damage type", all ? ["all"] : []);
