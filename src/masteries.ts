// The 2024 weapon masteries the attack applies: Vex's Advantage and Sap's Disadvantage on the next attack roll (rollMode), Graze on a miss, and
// Vex, Sap, Slow, Topple and Push on a hit (onHit). Cleave's extra attack is attack.ts'. Ported from obvious_mimic_runner src/play/masteries.ts and
// rolls.ts' Vex tracker. Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd),
// licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
import type { Rng } from "./dice.ts";
import { fold, has } from "./conditions.ts";
import { saveThrow } from "./saves.ts";
import type { Thrown } from "./saves.ts";
import type { Asked, Attack, Combatant, Effect, Mode, Scene } from "./types.ts";

/** by's attack roll on on: the asked mode, with by's Vex on on (Advantage) and any Sap on by (Disadvantage), both spent by this roll (mutates s),
 * and extra's sources (the conditions': conditions.ts). Any Advantage and any Disadvantage cancel. note names the server's sources.
 * noAdv (Elusive, the target's): the roll can't have Advantage, so every source of it and the asked one are dropped (Vex is still spent), and a
 * Disadvantage stands: nothing is there to cancel it. ponytail: attack is the only tool that rolls an attack roll, so this is the one place */
export function rollMode(s: Scene, by: string, on: string, asked: Asked = "normal", extra: { adv: string[]; dis: string[]; noAdv?: string } = { adv: [], dis: [] }): { mode: Mode; note: string } {
  const vex = (e: Effect) => e.mastery === "Vex" && e.by === by && e.on === on, sap = (e: Effect) => e.mastery === "Sap" && e.on === by;
  const v = !!s.effects?.some(vex), p = !!s.effects?.some(sap);
  const studied = !!s.effects?.some((e) => vex(e) && e.studied);
  if (v || p) s.effects = s.effects!.filter((e) => !vex(e) && !sap(e));
  const advs = [...(v ? [`${studied ? "Studied Attacks" : "Vex"}: Advantage`] : []), ...extra.adv], diss = [...(p ? ["Sap: Disadvantage"] : []), ...extra.dis];
  if (!extra.noAdv) return fold(advs, diss, asked);
  const f = fold([], diss, asked === "advantage" ? "normal" : asked === "both" ? "disadvantage" : asked), dropped = advs.length > 0 || asked === "advantage" || asked === "both";
  return dropped ? { mode: f.mode, note: [f.note, `${extra.noAdv}: no Advantage`].filter(Boolean).join("; ") } : f;
}

/** Studied Attacks (the trait): after a miss, Advantage on by's next attack roll on that creature before the end of its next turn (mutates s) */
export function study(s: Scene, by: Combatant, on: Combatant): string {
  if (!has(by.traits, "studied attacks") || s.effects?.some((e) => e.mastery === "Vex" && e.by === by.id && e.on === on.id)) return "";
  s.effects = [...(s.effects ?? []), { mastery: "Vex", by: by.id, on: on.id, left: 1, studied: true }];
  return ` Studied Attacks: Advantage on ${by.name}'s next attack roll on ${on.name}.`;
}

/** Graze on a miss: the attack's ability modifier, when positive, as the weapon's damage type (part), or a note when the app didn't map mod */
export function graze(atk: Attack): { part?: { amount: number; type: string }; note: string } {
  if (atk.mastery !== "Graze") return { note: "" };
  if (atk.mod === undefined) return { note: ` Graze not applied: ${atk.name} has no mod in the scene.` };
  return atk.mod > 0 ? { part: { amount: atk.mod, type: atk.damage[0]!.type }, note: "" } : { note: "" };
}

/** a hit's mastery on on, when it still stands (dealt: the damage that landed): Vex and Slow (only if damage landed), Sap, Topple (its CON save
 * rolled here), Push (said, not moved: no distances here). Mutates s and on; returns the text */
export function onHit(s: Scene, by: Combatant, on: Combatant, atk: Attack, dealt: number, rng: Rng): string {
  if (on.hp <= 0) return "";
  // one effect of a kind per attacker and target; Slow one per target, whoever slowed it (never more than 10 ft)
  const put = (mastery: Effect["mastery"], left: number) => {
    s.effects = [...(s.effects ?? []).filter((e) => !(e.mastery === mastery && e.on === on.id && (mastery === "Slow" || e.by === by.id))), { mastery, by: by.id, on: on.id, left }];
  };
  switch (atk.mastery) {
    case "Vex":
      if (!dealt) return "";
      put("Vex", 1);
      return ` Vex: ${by.name}'s next attack roll on ${on.name} has Advantage (until the end of ${by.name}'s next turn).`;
    case "Sap":
      put("Sap", 0);
      return ` Sap: ${on.name}'s next attack roll has Disadvantage (until the start of ${by.name}'s next turn).`;
    case "Slow":
      if (!dealt) return "";
      put("Slow", 0);
      return ` Slow: ${on.name}'s Speed is 10 ft lower until the start of ${by.name}'s next turn.`;
    case "Push":
      return on.size === "Huge" || on.size === "Gargantuan" ? ` Push: ${on.name} is ${on.size}: too big to push.`
        : ` Push: ${by.name} can push ${on.name} up to 10 ft straight away${on.size ? "" : " if it is Large or smaller"}.`;
    case "Topple":
      return topple(s, by, on, atk, rng);
    default:
      return "";
  }
}

/** Topple: on's CON save (saveThrow: Exhaustion, Legendary Resistance) against 8 + the attack's ability modifier + by's Proficiency Bonus;
 * Prone on a failure */
function topple(s: Scene, by: Combatant, on: Combatant, atk: Attack, rng: Rng): string {
  if (atk.mod === undefined || by.prof === undefined) return ` Topple not applied: ${atk.mod === undefined ? `${atk.name} has no mod` : `${by.name} has no prof`} in the scene.`;
  if (has(on.immune, "prone")) return ` Topple: ${on.name} can't be knocked Prone (immune).`;
  if (has(on.conditions, "prone")) return ` Topple: ${on.name} is already Prone.`;
  if (on.saves?.con === undefined) return ` Topple not applied: ${on.name} has no CON save in the scene.`;
  const t = saveThrow(s, on, "con", 8 + atk.mod + by.prof, rng) as Thrown; // no player's faces: never an error
  if (!t.saved) on.conditions = [...(on.conditions ?? []), "Prone"];
  return ` Topple: ${t.text}${t.saved ? "." : ", Prone."}`;
}
