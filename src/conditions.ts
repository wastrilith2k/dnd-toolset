// The conditions' part in an attack roll (2024): Advantage and Disadvantage from the attacker's conditions and the target's, the Critical Hit
// on a Paralyzed or Unconscious target within 5 ft, and an attacker who can't act at all. Conditions match in any case (an app may keep them
// lower case). Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed
// under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
import { TRAIT_ALIASES } from "./traits.ts";
import type { Asked, Combatant, Cover, Mode } from "./types.ts";

const CANT_ACT = ["incapacitated", "paralyzed", "petrified", "stunned", "unconscious"];
const OWN_ADV = ["invisible"], OWN_DIS = ["blinded", "frightened", "poisoned", "prone", "restrained"];
const ON_ADV = ["blinded", "paralyzed", "petrified", "restrained", "stunned", "unconscious"], ON_DIS = ["invisible"];
const CRIT = ["paralyzed", "unconscious"];
/** (C25) a table's own row for a name a model or a sheet gave: never a function off Object.prototype ("constructor", "toString") */
export const ownRow = <T>(t: Record<string, T>, k: string): T | undefined => (Object.hasOwn(t, k) ? t[k] : undefined);
export const title = (k: string) => (k === "at 0 HP" ? k : `${k[0]!.toUpperCase()}${k.slice(1)}`);
/** c's conditions, lower case, with the ones they include (Unconscious: Prone too; the Incapacitated ones are cantAct's) */
const set = (c: Combatant) => { const k = new Set((c.conditions ?? []).map((x) => x.trim().toLowerCase())); if (k.has("unconscious")) k.add("prone"); return k; };
/** l names x (lower case), in any case: a condition, an immunity, a trait (under the SRD's own name too: "Luck" is "halfling luck"; a curly
 * apostrophe is a straight one) */
export const has = (l: string[] | undefined, x: string) => !!l?.some((y) => { const k = y.trim().toLowerCase().replace(/’/g, "'"); return k === x || TRAIT_ALIASES[k] === x; });
/** c is still in the fight: up, or at 0 HP making death saves (dying, or a tally the app keeps) or regenerating from 0 (a Troll), and not dead */
export const inPlay = (c: Combatant) => !c.dead && (c.hp > 0 || !!c.dying || !!c.deathSaves || !!c.regenerate?.zero);
/** what stops c acting at all (lower case): "dead"; "at 0 HP" (a monster that makes no death saves is out, as dead: "A monster dies the instant
 * it drops to 0 Hit Points"); or its condition (Incapacitated, or one that includes it). Else undefined */
export const cantAct = (c: Combatant) => { if (c.dead) return "dead"; if (!inPlay(c)) return "at 0 HP"; const a = set(c); return CANT_ACT.find((k) => a.has(k)); };
/** c's Exhaustion level, 0 to 6: -2 per level on its d20 Tests */
export const exhaustion = (c: Combatant) => Math.max(0, Math.min(6, c.exhaustion ?? 0));
/** cover's bonus to AC and to DEX saves */
export const COVER: Record<Cover, number> = { half: 2, "three-quarters": 5 };

/** one d20 roll's mode from its named sources and the asked mode (2024: any Advantage and any Disadvantage cancel, however many of each);
 * note names the sources, and says when they cancel */
export function fold(advs: string[], diss: string[], asked: Asked = "normal"): { mode: Mode; note: string } {
  const adv = advs.length > 0 || asked === "advantage" || asked === "both", dis = diss.length > 0 || asked === "disadvantage" || asked === "both";
  const named = [...advs, ...diss], note = [...named, named.length > 0 && adv && dis && "Advantage and Disadvantage cancel"].filter(Boolean).join("; ");
  return { mode: adv === dis ? "normal" : adv ? "advantage" : "disadvantage", note };
}

/** by's attack roll on on from their conditions (far: not within 5 ft): the named Advantage and Disadvantage sources; crit: a hit is a
 * Critical Hit; refuse: by can't attack. ponytail: attack.ts takes a melee attack as within 5 ft unless told (a reach weapon's 10 ft); Frightened's source
 * is always in sight; no Grappled (its grappler) or Charmed (its charmer) yet, nor seeing an Invisible creature some other way */
export function conditionSources(by: Combatant, on: Combatant, far: boolean): { adv: string[]; dis: string[]; crit: boolean; refuse?: string } {
  const a = set(by), t = set(on), stop = cantAct(by);
  const adv = [...OWN_ADV.filter((k) => a.has(k)).map((k) => `${title(k)}: Advantage`), ...ON_ADV.filter((k) => t.has(k)).map((k) => `${title(k)} target: Advantage`)];
  const dis = [...OWN_DIS.filter((k) => a.has(k)).map((k) => `${title(k)}: Disadvantage`), ...ON_DIS.filter((k) => t.has(k)).map((k) => `${title(k)} target: Disadvantage`)];
  if (t.has("prone")) (far ? dis : adv).push(far ? "Prone target, at range: Disadvantage" : "Prone target: Advantage");
  return { adv, dis, crit: !far && CRIT.some((k) => t.has(k)), ...(stop ? { refuse: `${by.name} is ${title(stop)}: it can't attack.` } : {}) };
}
