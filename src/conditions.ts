// The conditions' part in an attack roll (2024): Advantage and Disadvantage from the attacker's conditions and the target's, the Critical Hit
// on a Paralyzed or Unconscious target within 5 ft, and an attacker who can't act at all. Conditions match in any case (an app may keep them
// lower case). Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed
// under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
import type { Combatant } from "./types.ts";

const CANT_ACT = ["incapacitated", "paralyzed", "petrified", "stunned", "unconscious"];
const OWN_ADV = ["invisible"], OWN_DIS = ["blinded", "frightened", "poisoned", "prone", "restrained"];
const ON_ADV = ["blinded", "paralyzed", "petrified", "restrained", "stunned", "unconscious"], ON_DIS = ["invisible"];
const CRIT = ["paralyzed", "unconscious"];
const title = (k: string) => `${k[0]!.toUpperCase()}${k.slice(1)}`;
const set = (c: Combatant) => new Set((c.conditions ?? []).map((k) => k.trim().toLowerCase()));

/** by's attack roll on on from their conditions (ranged: not within 5 ft): the named Advantage and Disadvantage sources; crit: a hit is a
 * Critical Hit; refuse: by can't attack. ponytail: a melee attack is within 5 ft (a reach weapon's 10 ft isn't told apart); Frightened's source
 * is always in sight; no Grappled (its grappler) or Charmed (its charmer) yet, nor seeing an Invisible creature some other way */
export function conditionSources(by: Combatant, on: Combatant, ranged: boolean): { adv: string[]; dis: string[]; crit: boolean; refuse?: string } {
  const a = set(by), t = set(on), stop = CANT_ACT.find((k) => a.has(k));
  const adv = [...OWN_ADV.filter((k) => a.has(k)).map((k) => `${title(k)}: Advantage`), ...ON_ADV.filter((k) => t.has(k)).map((k) => `${title(k)} target: Advantage`)];
  const dis = [...OWN_DIS.filter((k) => a.has(k)).map((k) => `${title(k)}: Disadvantage`), ...ON_DIS.filter((k) => t.has(k)).map((k) => `${title(k)} target: Disadvantage`)];
  if (t.has("prone")) (ranged ? dis : adv).push(ranged ? "Prone target, at range: Disadvantage" : "Prone target: Advantage");
  return { adv, dis, crit: !ranged && CRIT.some((k) => t.has(k)), ...(stop ? { refuse: `${by.name} is ${title(stop)}: it can't attack.` } : {}) };
}
