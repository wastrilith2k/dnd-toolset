// The epic boons that change a roll, damage or a slot: Boon of Fate (Improve Fate), Boon of Irresistible Offense (Overcome Defenses, Overwhelming
// Strike) and Boon of Spell Recall (Free Casting). Boon of Combat Prowess's Peerless Aim is attack.ts'. Each is the trait; Boon of Fate's use is
// spent when the sheet lists it. Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC
// (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
import { has } from "./conditions.ts";
import { roll } from "./dice.ts";
import type { Rng } from "./dice.ts";
import { find, names } from "./scene.ts";
import { once } from "./freecast.ts";
import { usesOf } from "./uses.ts";
import type { Combatant, Scene } from "./types.ts";

/** the creature whose Boon of Fate answers a roll (it may be the roller), or why not: checked before anything is rolled. ponytail: that it is
 * within 60 feet of the roller is the app's */
export function fateHolder(s: Scene, name: string): Combatant | { error: string } {
  const c = find(s, name);
  if (!c) return { error: `No combatant "${name}". In the scene: ${names(s)}.` };
  if (!has(c.traits, "boon of fate")) return { error: `${c.name} has no Boon of Fate (the trait).` };
  if (c.dead) return { error: `${c.name} is dead: no Boon of Fate.` };
  const u = usesOf(c, "Boon of Fate"); // (C25) with no uses entry it is once all the same: the sheet's spent list (freecast.ts once)
  return (u ? u.left < 1 : has(c.spent, "boon of fate")) ? { error: `${c.name} has used its Boon of Fate (it comes back when it rolls Initiative or finishes a Short or Long Rest).` } : c;
}

/** Improve Fate on a D20 Test (total, needing need; won: it succeeded): holder's 2d4 as a bonus on a failure, or with penalty as a penalty on a
 * success, chosen beforehand as Cutting Words is (mutates holder: the use is spent). Nothing is rolled or spent when the roll went the way the
 * choice wasn't for (""), nor when no 2d4 could turn it (a gap over 8, or stuck: the d20's own face decides, a natural 1 or a Critical Hit).
 * ponytail: one fate a roll, and the holder can't see the roll first and gamble on any gap; a pending-roll state would allow both */
export function fate(holder: Combatant | undefined, penalty: boolean | undefined, total: number, need: number, won: boolean, rng: Rng, stuck = false): { total: number; text: string } {
  if (!holder || won !== !!penalty) return { total, text: "" };
  if (stuck || (penalty ? total - 8 >= need : total + 8 < need)) return { total, text: `; ${holder.name}'s Boon of Fate can't turn it (kept)` };
  const r = roll("2d4", rng), now = total + (penalty ? -r.total : r.total);
  once(holder, "Boon of Fate");
  return { total: now, text: `; ${holder.name}'s Boon of Fate ${penalty ? "-" : "+"}${r.text}: ${now}` };
}

/** Overcome Defenses: the Bludgeoning, Piercing and Slashing damage by deals ignores Resistance (defenses.ts adjust's pierce) */
export const pierces = (by: Combatant | undefined) => !!by && has(by.traits, "boon of irresistible offense");

/** Overwhelming Strike: a 20 on the d20 of by's attack roll (nat: a real one or Stroke of Luck's, not Improved Critical's 19) adds the ability
 * score the feat raised, as the attack's type: a flat part, so a Critical Hit doesn't double it. ponytail: the score is the higher of scores.str
 * and scores.dex (exact when the app sets only the one the feat raised); a field naming it would be exact always */
export function overwhelm(by: Combatant, nat: number, type: string): { part?: { dice: string; type: string; label: string }; note: string } {
  if (nat !== 20 || !pierces(by)) return { note: "" };
  const score = Math.max(by.scores?.str ?? 0, by.scores?.dex ?? 0);
  return score > 0 ? { part: { dice: String(score), type, label: "Overwhelming Strike" }, note: "" }
    : { note: " Overwhelming Strike not applied: no ability score in the scene (scores.str or scores.dex)." };
}

/** Free Casting: by casts with a slot of level 1 to 4, so it rolls 1d4, and a roll equal to the slot's level keeps the slot. undefined: no boon,
 * or a slot of level 5 or higher */
export function recall(by: Combatant, level: number, rng: Rng): { kept: boolean; text: string } | undefined {
  if (level < 1 || level > 4 || !has(by.traits, "boon of spell recall")) return undefined;
  const r = roll("1d4", rng);
  return { kept: r.total === level, text: ` Boon of Spell Recall ${r.text}` };
}
