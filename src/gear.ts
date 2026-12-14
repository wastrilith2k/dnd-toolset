// What takes the place of one of the Attack action's attacks and asks a save against its user's own DC (2024): thrown adventuring gear (Acid,
// Alchemist's Fire, Holy Water, a Net, Oil: DC 8 + Dexterity modifier + Proficiency Bonus) and the end of a Monk's Quivering Palm (the Monk's
// Focus DC: 8 + Wisdom modifier + Proficiency Bonus). The rows are spells.ts SAVE_SPELLS' (features); save rolls them. Rules paraphrased from
// the System Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0
// (https://creativecommons.org/licenses/by/4.0/legalcode).
import { barredBy, countAttack } from "./economy.ts";
import { eitherOnly, hasted, offTurn } from "./economy.ts";
import { bearing, reveal } from "./lasting.ts";
import type { Combatant, Scene } from "./types.ts";

export const PALM = "Quivering Palm";

/** by's save DC with an ability: 8 + its modifier + its Proficiency Bonus, or what the scene lacks for it */
export function ownDc(by: Combatant, ability: "dex" | "wis", what: string): number | { error: string } {
  const mod = by.checks?.[ability], lacks = mod === undefined ? `checks.${ability}` : by.prof === undefined ? "prof" : undefined;
  return lacks ? { error: `${what}'s DC is 8 + ${by.name}'s ${ability.toUpperCase()} modifier + its Proficiency Bonus: the scene has no ${lacks} for it.` } : 8 + mod! + by.prof!;
}

/** by throws the gear name at on, or ends its Quivering Palm in it (mutates s): one of its Attack action's attacks on its own tracked turn
 * (counted as a weapon attack is; untracked play counts nothing), refused off it. dc: the save's, whatever the call said. A Quivering Palm
 * needs its vibrations in on (focus.ts), and they end here. ponytail: the Monk's other way to end them, an action of its own, is the same
 * call (an Attack action of one attack) */
export function thrown(s: Scene, name: string, by: Combatant | undefined, on: Combatant, extra?: boolean): { dc: number; text: string } | { error: string } {
  const palm = name === PALM, what = palm ? "ending Quivering Palm" : `throwing ${name}`;
  if (!by) return { error: `${name} needs by: who ${palm ? "ends it" : "throws it"} (the save's DC is its own, and it is one of its Attack action's attacks).` };
  const dc = ownDc(by, palm ? "wis" : "dex", name);
  if (typeof dc === "object") return dc;
  const set = palm ? (s.lasting ?? []).find((l) => l.name === PALM && l.by === by.id && l.on === on.id) : undefined;
  if (palm && !set) return { error: `${by.name} has set no Quivering Palm vibrations in ${on.name}: focus (use: "quivering_palm") sets them after an Unarmed Strike hits.` };
  if (offTurn(s, by)) return { error: `It's not ${by.name}'s turn: ${what} takes the place of one of its Attack action's attacks, on its own turn.` };
  const turn = s.turn?.tracked ? s.turn : undefined, per = bearing(s, by).some((l) => l.noReact) ? 1 : by.attacksPerAction ?? 1; // (Slow: one attack an Attack action)
  const counted = turn ? countAttack(turn, by, per, extra, eitherOnly(s, by), hasted(s, by), barredBy(s, by, "action")) : { text: "" };
  if ("error" in counted) return counted;
  if (turn) turn.engaged = true;
  if (set) s.lasting = s.lasting!.filter((l) => l !== set);
  const how = palm ? `${by.name} ends the vibrations in ${on.name}` : `${by.name} throws ${name} at ${on.name}`;
  return { dc, text: `${how}, in place of one attack (DC ${dc}: 8 + ${palm ? "WIS" : "DEX"} + Proficiency Bonus).${counted.text}${reveal(s, by)}` };
}
