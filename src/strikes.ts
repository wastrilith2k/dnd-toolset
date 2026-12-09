// (C23b) What a hit adds by the attacker's traits, with nothing typed: Frenzy, Divine Strike, Primal Strike, Radiant Strikes, Lifedrinker, and
// a coat of Basic Poison; and the two Defensive Tactics a target's trait gives. The dice come from the trait and the sheet's levels; the
// attack call only chooses a damage type where the rule gives a choice (strikeType). Rules paraphrased from the System Reference Document
// 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
import { has } from "./conditions.ts";
import { bearing, endLasting } from "./lasting.ts";
import { classLevel } from "./sheet.ts";
import type { Attack, Combatant, Scene, Turn } from "./types.ts";

interface Part { dice: string; type: string; label: string }
/** the hit as attack.ts knows it. melee: a melee weapon or Unarmed Strike; bare: an Unarmed Strike or a form's attack (no weapon); strong: it
 * uses Strength; off: made off the attacker's turn; taken: (C28) an effect's damage took type (Conjure Minor Elementals) */
interface Hit { melee: boolean; bare: boolean; strong: boolean; off: boolean; type?: string; taken?: boolean }

/** the extra damage parts of by's hit with atk (mutates turn: the once-a-turn ones; s: a spent Basic Poison). ponytail: each "you can" is
 * always taken (the extra damage is never worse); one strikeType serves every strike with a choice, so a creature with two of them (a
 * multiclass) gets a type both allow or the first of each: an input per strike if that table turns up */
export function strikes(s: Scene, by: Combatant, atk: Attack, turn: Turn, h: Hit): Part[] | { error: string } {
  if (atk.spell) return h.type && !h.taken ? { error: "strikeType chooses a hit's extra damage type (Divine Strike, Primal Strike, Lifedrinker; Conjure Minor Elementals' on any attack): this spell attack has none." } : [];
  const out: Part[] = [], asked = h.type?.trim().toLowerCase(), wild = (s.lasting ?? []).some((l) => l.on === by.id && l.name === "Wild Shape");
  let chose = !!h.taken;
  const once = (name: string) => { const k = `${by.id}:${name}`; if (turn.once?.includes(k)) return false; turn.once = [...(turn.once ?? []), k]; return true; };
  const pick = (name: string, types: string[], usual = types[0]!): string | { error: string } => {
    if (asked && !types.includes(asked) && !chose) return { error: `${name}'s extra damage is ${types.slice(0, -1).join(", ")} or ${types.at(-1)} (strikeType): not ${asked}.` };
    chose = true;
    return asked && types.includes(asked) ? asked : usual;
  };
  const weapon = !h.bare, first = atk.damage[0]!.type;
  // Frenzy: "If you use Reckless Attack while your Rage is active, you deal extra damage to the first target you hit on your turn with a
  // Strength-based attack ... a number of d6s equal to your Rage Damage bonus", of the attack's type
  if (has(by.traits, "frenzy") && !h.off && h.strong && ["Rage", "Reckless Attack"].every((n) => bearing(s, by).some((l) => l.name === n)) && once("Frenzy")) {
    const lv = classLevel(by, "barbarian") ?? 1;
    out.push({ dice: `${lv >= 16 ? 4 : lv >= 9 ? 3 : 2}d6`, type: first, label: "Frenzy" });
  }
  // Divine Strike: "Once on each of your turns when you hit a creature with an attack roll using a weapon ... an extra 1d8 Necrotic or
  // Radiant damage (your choice)"; Improved Blessed Strikes (Cleric level 14): 2d8
  if (has(by.traits, "divine strike") && weapon && !h.off && !turn.once?.includes(`${by.id}:Divine Strike`)) {
    const type = pick("Divine Strike", ["necrotic", "radiant"], "radiant");
    if (typeof type !== "string") return type;
    once("Divine Strike");
    out.push({ dice: (classLevel(by, "cleric") ?? 0) >= 14 || has(by.traits, "improved blessed strikes") ? "2d8" : "1d8", type, label: "Divine Strike" });
  }
  // Primal Strike: "Once on each of your turns when you hit a creature with an attack roll using a weapon or a Beast form's attack in Wild
  // Shape ... an extra 1d8 Cold, Fire, Lightning, or Thunder damage (choose when you hit)"; Improved Elemental Fury (Druid level 15): 2d8
  if (has(by.traits, "primal strike") && (weapon || wild) && !h.off && !turn.once?.includes(`${by.id}:Primal Strike`)) {
    const type = pick("Primal Strike", ["cold", "fire", "lightning", "thunder"]);
    if (typeof type !== "string") return type;
    once("Primal Strike");
    out.push({ dice: (by.wild?.level ?? classLevel(by, "druid") ?? 0) >= 15 || has(by.traits, "improved elemental fury") ? "2d8" : "1d8", type, label: "Primal Strike" });
  }
  // Radiant Strikes: "When you hit a target with an attack roll using a Melee weapon or an Unarmed Strike, the target takes an extra 1d8 Radiant damage"
  if (has(by.traits, "radiant strikes") && h.melee && !wild) out.push({ dice: "1d8", type: "radiant", label: "Radiant Strikes" });
  // Lifedrinker: "Once per turn when you hit a creature with your pact weapon, you can deal an extra 1d6 Necrotic, Psychic, or Radiant damage"
  if (has(by.traits, "lifedrinker") && atk.pact && !(s.turn ?? turn).once?.includes(`${by.id}:Lifedrinker`)) {
    const type = pick("Lifedrinker", ["necrotic", "psychic", "radiant"]), real = s.turn ?? turn;
    if (typeof type !== "string") return type;
    real.once = [...(real.once ?? []), `${by.id}:Lifedrinker`]; // on the turn it is made on, an Opportunity Attack's too: heal (source: "Lifedrinker") follows it
    out.push({ dice: "1d6", type, label: "Lifedrinker" });
  }
  if (asked && !chose) return { error: `strikeType chooses the extra damage type of Divine Strike, Primal Strike, Lifedrinker or Conjure Minor Elementals (acid, cold, fire or lightning): ${by.name}'s ${atk.name} hit has none of them here.` };
  // Basic Poison: "A creature that takes Piercing or Slashing damage from the poisoned weapon or ammunition takes an extra 1d4 Poison damage",
  // once. ponytail: the coat is on whichever weapon hits next, not one named weapon; a weapon input on its effect if a table needs it
  const coat = weapon ? (s.lasting ?? []).find((l) => l.on === by.id && l.name === "Basic Poison") : undefined;
  if (coat && atk.damage.some((p) => /^(?:piercing|slashing)$/i.test(p.type.trim()))) { out.push({ dice: "1d4", type: "poison", label: "Basic Poison" }); endLasting(s, (l) => l === coat); }
  return out;
}

/** Disadvantage on by's attack roll against on from on's Defensive Tactics. opportunity: an Opportunity Attack (a Reaction's attack that
 * isn't a readied one). "Escape the Horde. Opportunity Attacks have Disadvantage against you."; "Multiattack Defense. When a creature hits
 * you with an attack roll, that creature has Disadvantage on all other attack rolls against you this turn." */
export const foiled = (s: Scene, by: Combatant, on: Combatant, opportunity: boolean): string[] => [
  ...(opportunity && has(on.traits, "escape the horde") ? ["Escape the Horde: Disadvantage"] : []),
  ...(has(on.traits, "multiattack defense") && s.turn?.hitters?.includes(`${by.id}:${on.id}`) ? ["Multiattack Defense: Disadvantage"] : []),
];
