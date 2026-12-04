// Class features of level 17 and higher that change a roll or a turn's start: Indomitable Might (Barbarian 18), Survivor's Heroic Rally (Champion
// 18; its Defy Death is death.ts') and Stroke of Luck (Rogue 20). Each is the trait; Stroke of Luck's use is spent when the sheet lists it. Rules
// paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0
// (https://creativecommons.org/licenses/by/4.0/legalcode).
import { has } from "./conditions.ts";
import { bearing, endLasting } from "./lasting.ts";
import { once } from "./freecast.ts";
import { usesOf } from "./uses.ts";
import type { Ability, Combatant, Scene } from "./types.ts";

/** Indomitable Might: c's total for a Strength check or Strength saving throw is at least its Strength score (scores.str: a modifier can't give
 * it, 24 and 25 are both +7). text: "; Indomitable Might: 20 in place of 14", "" when it changes nothing; note: said when the score isn't in the
 * scene. ponytail: in a Beast form it reads the Druid's own score (a form swaps checks and saves, not scores); add scores to the form's keys */
export function might(c: Combatant, ability: Ability, total: number): { total: number; text: string; note: string } {
  if (ability !== "str" || !has(c.traits, "indomitable might")) return { total, text: "", note: "" };
  const score = c.scores?.str;
  if (score === undefined) return { total, text: "", note: "Indomitable Might not applied: no STR score in the scene (scores.str)" };
  return score > total ? { total: score, text: `; Indomitable Might: ${score} in place of ${total}`, note: "" } : { total, text: "", note: "" };
}

/** Survivor's Heroic Rally at the start of who's turn (mutates s): Bloodied (half its HP or fewer) with at least 1 HP, it regains 5 + its CON
 * modifier (checks.con), unless an effect bars regaining HP (Chill Touch). text, "" when it doesn't apply */
export function rally(s: Scene, who: Combatant): string {
  if (!has(who.traits, "survivor") || who.dead || who.hp < 1 || who.hp * 2 > who.maxHp) return "";
  const barred = bearing(s, who).find((l) => l.noHeal), con = who.checks?.con;
  if (barred) return ` Heroic Rally: ${who.name} can't regain HP (${barred.name}).`;
  if (con === undefined) return " Heroic Rally not applied: no CON modifier in the scene (checks.con).";
  const was = who.hp;
  who.hp = Math.min(who.maxHp, who.hp + Math.max(0, 5 + con));
  const woke = who.hp > was ? endLasting(s, (l) => l.on === who.id && l.name === "Knocked Out") : ""; // any healing ends a knock-out
  return ` Heroic Rally: ${who.name} regains ${who.hp - was} HP: ${who.hp}/${who.maxHp}.${woke}`;
}

/** why c can't use Stroke of Luck: no trait, or its listed use is spent (checked before anything is rolled) */
export function strokeRefused(c: Combatant): { error: string } | undefined {
  if (!has(c.traits, "stroke of luck")) return { error: `${c.name} has no Stroke of Luck (the trait).` };
  const u = usesOf(c, "Stroke of Luck"); // (C25) with no uses entry it is once all the same: the sheet's spent list (freecast.ts once)
  return (u ? u.left < 1 : has(c.spent, "stroke of luck")) ? { error: `${c.name} has used its Stroke of Luck (a Short or Long Rest brings it back).` } : undefined;
}

/** Stroke of Luck on c's failed D20 Test (total, its kept d20): the d20 becomes a 20, the dice already added staying (mutates c: the use is
 * spent). Kept when even a 20 doesn't win (wins: the new total succeeds). ponytail: it answers the roll after Cutting Words and a Boon of Fate
 * penalty, not the other way round, and not the saves the library rolls by itself (concentration, a repeat save); a pending-roll state would */
export function stroke(c: Combatant, total: number, kept: number, wins: (total: number) => boolean): { total: number; text: string; turned: boolean } {
  const now = total - kept + 20;
  if (!wins(now)) return { total, text: "; Stroke of Luck can't turn it (kept)", turned: false };
  once(c, "Stroke of Luck");
  return { total: now, text: `; Stroke of Luck: the d20 becomes 20 = ${now}`, turned: true };
}
