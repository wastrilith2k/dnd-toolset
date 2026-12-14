// Grapple and Shove (2024): an Unarmed Strike's options. The target makes a STR or DEX save (its choice) against 8 + the attacker's STR modifier
// + its Proficiency Bonus; a failure is Grappled (by the attacker, until it escapes or the attacker can't act) or Prone, or a 5 ft push. Each is
// one of the Attack action's attacks. Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC
// (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
import { barredBy, countAttack } from "./economy.ts";
import type { Rng } from "./dice.ts";
import { cantAct, has, inPlay, title } from "./conditions.ts";
import { resolveCondition } from "./direct.ts";
import { bonusStrike, eitherOnly, hasted } from "./economy.ts";
import { armored, bearing } from "./lasting.ts";
import { saveThrow } from "./saves.ts";
import { beginTurn, find, names, notPlayer } from "./scene.ts";
import type { Ability, Asked, Outcome, Scene, Size } from "./types.ts";

const SIZES: Size[] = ["Tiny", "Small", "Medium", "Large", "Huge", "Gargantuan"];

/** attacker grapples or shoves target. shove: "prone" or "push" (left out: a grapple). ability: the target's pick of STR or DEX (a player's);
 * left out, its better save. d20: the target's own d20 (a player's character); mode: on its save, from circumstances only. extraAction: as attack's */
export interface GrappleInput { attacker: string; target: string; shove?: "prone" | "push"; ability?: "str" | "dex"; d20?: number[]; mode?: Asked; extraAction?: boolean; flurry?: boolean; martialArts?: boolean; /** Grappler's Punch and Grab: with the Unarmed Strike that just hit, no further attack, once a turn */ punch?: boolean }
export interface GrappleResult { attacker: string; target: string; dc: number; ability: Ability; saved: boolean; d20: number[]; total?: number; text: string }

/** the grapple or shove: refused when the attacker can't act, has no STR (checks.str) or prof in the scene, or the target is more than one size
 * larger, already Grappled by it, or already Prone. The DC: 8 + checks.str + prof (Martial Arts: the better of STR and DEX). On a tracked turn,
 * by's own: it counts as one of its Attack action's attacks. ponytail: no Unarmed Strike as an opportunity attack, and the free hand is the app's;
 * the target's better save is by its bonus alone (not its Advantage or Disadvantage) */
export function resolveGrapple(scene: Scene, input: GrappleInput, rng: Rng = Math.random): Outcome<GrappleResult> {
  let s = structuredClone(scene);
  const by = find(s, input.attacker), on = find(s, input.target), what = input.shove ? "shove" : "grapple";
  if (!by) return { error: `No combatant "${input.attacker}". In the scene: ${names(s)}.` };
  if (!on) return { error: `No combatant "${input.target}". In the scene: ${names(s)}.` };
  if (by === on) return { error: `${by.name} can't ${what} itself.` };
  const stuck = cantAct(by);
  if (stuck) return { error: `${by.name} is ${title(stuck)}: it can't act.` };
  if (!inPlay(on)) return { error: `${on.name} is ${on.dead ? "dead" : "at 0 HP"}.` };
  const str = by.checks?.str, dex = by.checks?.dex;
  if (str === undefined || by.prof === undefined) return { error: `A ${what}'s DC is 8 + STR + Proficiency Bonus: ${by.name} has no ${str === undefined ? "STR (checks.str)" : "prof"} in the scene.` };
  const a = by.size && SIZES.indexOf(by.size), b = on.size && SIZES.indexOf(on.size);
  if (typeof a === "number" && typeof b === "number" && b > a + 1) return { error: `${on.name} is ${on.size}: more than one size larger than ${by.name} (${by.size}).` };
  // an Unarmed Strike is an attack: Charmed bars it on the charmer
  if ((s.lasting ?? []).some((l) => l.on === by.id && l.by === on.id && has(l.conditions, "charmed") && has(by.conditions, "charmed"))) return { error: `${by.name} is Charmed by ${on.name}: it can't attack it.` };
  const held = (s.lasting ?? []).some((l) => l.by === by.id && l.on === on.id && has(l.conditions, "grappled"));
  if (!input.shove && held && has(on.conditions, "grappled")) return { error: `${on.name} is already Grappled by ${by.name}.` };
  if (input.shove === "prone" && has(on.conditions, "prone")) return { error: `${on.name} is already Prone.` };
  const k = input.shove === "prone" ? "prone" : input.shove ? "" : "grappled";
  if (k && has(armored(s, on).immune, k)) return { error: `${on.name} can't be ${title(k)} (immune).` };

  const tracked = !!s.turn?.tracked;
  if (tracked && s.turn!.actor !== by.id) return { error: `It's not ${by.name}'s turn: a ${what} is made on its own turn.` };
  const began = !tracked && s.turn?.actor !== by.id ? beginTurn(s, by.id, rng) : ""; // as attack does: an untracked actor's turn starts
  const per = bearing(s, by).some((l) => l.noReact) ? 1 : by.attacksPerAction ?? 1; // Slow: one attack an Attack action
  if (input.punch && (input.shove || input.flurry || input.martialArts)) return { error: "Punch and Grab is a grapple with the Attack action's own Unarmed Strike: no shove, flurry or martialArts with punch." };
  // Flurry of Blows' or Martial Arts' strike is outside the Attack action's count
  const struck = bonusStrike(s, by, input);
  if (struck) return struck;
  if (input.punch) {
    if (!has(by.traits, "grappler")) return { error: `${by.name} has no Grappler (the trait).` };
    if (s.turn?.actor !== by.id || s.turn.unarmed !== on.id) return { error: `Punch and Grab follows ${by.name}'s Unarmed Strike hit on ${on.name} this turn.` };
    if (s.turn.punched) return { error: "Punch and Grab is once a turn." };
    s.turn.punched = true;
  }
  const counted = tracked && per && !input.flurry && !input.martialArts && !input.punch ? countAttack(s.turn!, by, per, input.extraAction, eitherOnly(s, by), hasted(s, by), barredBy(s, by, "action")) : { text: "" };
  if ("error" in counted) return counted;
  if (s.turn && !input.punch) delete s.turn.lastHit; // a smite follows only the attack just made (Punch and Grab is part of that one)

  const monk = has(by.traits, "martial arts") && !by.armor && !by.shield && dex !== undefined && dex > str, dc = 8 + (monk ? dex! : str) + by.prof;
  const pick: "str" | "dex" = input.ability ?? ((on.saves?.dex ?? -99) > (on.saves?.str ?? -99) ? "dex" : "str");
  const unplayed = input.d20 ? notPlayer(s, on) : undefined;
  if (unplayed) return unplayed;
  const t = saveThrow(s, on, pick, dc, rng, { d20: input.d20, mode: input.mode });
  if ("error" in t) return t;
  let text = `${by.name} tries to ${what} ${on.name}${input.shove ? (input.shove === "prone" ? " (Prone)" : " (5 ft away)") : ""}: ${t.text}.`;
  if (!t.saved) {
    if (input.shove === "push") text += ` ${on.name} is pushed 5 ft away from ${by.name}.`;
    else {
      const r = resolveCondition(s, input.shove ? { who: on.id, add: ["Prone"] } : { who: on.id, add: ["Grappled"], by: by.id, source: `Grappled by ${by.name}`, escape: dc });
      if ("error" in r) return r;
      s = r.scene;
      text += ` ${r.result.text}${input.shove ? "" : ` Escape DC ${dc}: a STR (Athletics) or DEX (Acrobatics) check as an action (check with ends: "Grappled").`}`;
    }
  }
  return { scene: s, result: { attacker: by.name, target: on.name, dc, ability: pick, saved: t.saved, d20: t.d20, ...(t.total !== undefined ? { total: t.total } : {}), text: text + counted.text + began } };
}
