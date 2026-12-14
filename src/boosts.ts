// A feature's die on a d20 Test: Tactical Mind, Peerless Skill and Dark One's Own Luck add to a failed roll; Cutting Words, another creature's Reaction,
// takes a Bard's die off a roll or its damage. Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC
// (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
import { cantAct, has, title } from "./conditions.ts";
import { roll } from "./dice.ts";
import type { Rng } from "./dice.ts";
import { inspirationDie } from "./inspiration.ts";
import { find, names } from "./scene.ts";
import { classLevel } from "./sheet.ts";
import { spendUse, usesOf } from "./uses.ts";
import type { Combatant, Scene } from "./types.ts";
import { barredBy } from "./economy.ts";

export type Boost = "tacticalMind" | "peerless" | "darkLuck";
const BOOSTS: Record<Boost, { name: string; use: string; die: (c: Combatant) => string; /** spent only when it turns the failure */ keep?: true }> = {
  tacticalMind: { name: "Tactical Mind", use: "Second Wind", die: () => "1d10", keep: true },
  peerless: { name: "Peerless Skill", use: "Bardic Inspiration", die: (c) => inspirationDie(classLevel(c, "bard") ?? 1), keep: true }, // (C28) the Bard level's die
  darkLuck: { name: "Dark One's Own Luck", use: "Dark One's Own Luck", die: () => "1d10" },
};
const left = (c: Combatant, use: string) => { const u = usesOf(c, use); return !u || u.left > 0; };

/** why c can't use what it asked for: no trait, or no use left (checked before anything is rolled) */
export function boostRefused(c: Combatant, asked: Boost[]): { error: string } | undefined {
  for (const k of asked) {
    const b = BOOSTS[k];
    if (!has(c.traits, b.name.toLowerCase())) return { error: `${c.name} has no ${b.name} (the trait).` };
    if (!left(c, b.use)) return { error: `${c.name} has no use of ${b.use} left for ${b.name}.` };
  }
  return undefined;
}

/** the asked dice on c's failed roll (total, needing need), one after another until it succeeds (mutates c: uses spent as each rule says) */
export function boost(c: Combatant, asked: Boost[], total: number, need: number, rng: Rng): { total: number; text: string } {
  let now = total, text = "";
  for (const k of asked) {
    if (now >= need) break;
    const b = BOOSTS[k], r = roll(b.die(c), rng);
    now += r.total;
    const spent = b.keep && now < need ? undefined : spendUse(c, b.use);
    text += `; ${b.name} ${r.text}: ${now}${spent ? ("text" in spent ? spent.text.replace(/\.$/, "") : "") : ` (still short: the ${b.use} use is kept)`}`;
  }
  return { total: now, text };
}

/** the Bard who may use Cutting Words on target's roll, or why not */
export function cutter(s: Scene, name: string, target: Combatant): Combatant | { error: string } {
  const bard = find(s, name);
  if (!bard) return { error: `No combatant "${name}". In the scene: ${names(s)}.` };
  if (!has(bard.traits, "cutting words")) return { error: `${bard.name} has no Cutting Words (the trait).` };
  if (bard === target) return { error: "Cutting Words is used on another creature's roll." };
  const stuck = cantAct(bard);
  if (stuck) return { error: `${bard.name} is ${title(stuck)}: it can't take a Reaction.` };
  const barred = barredBy(s, bard, "reaction");
  if ((s.turn?.tracked && bard.reacted) || barred !== undefined) return { error: `${bard.name} can't take a Reaction now${barred === undefined ? "" : ` (${barred})`}.` };
  if (!left(bard, "Bardic Inspiration")) return { error: `${bard.name} has no Bardic Inspiration left.` };
  return bard;
}

/** bard's Cutting Words die rolled, its Reaction and a use spent (mutates s and bard). ponytail: that it sees the creature within 60 ft is the app's */
export function cut(s: Scene, bard: Combatant, rng: Rng): { off: number; text: string } {
  const r = roll(inspirationDie(classLevel(bard, "bard") ?? 1), rng); // (C28) the Bard level's die
  if (s.turn?.tracked) bard.reacted = true;
  const spent = spendUse(bard, "Bardic Inspiration");
  return { off: r.total, text: `; ${bard.name}'s Cutting Words -${r.text}${"text" in spent && spent.text ? ` (${spent.text.trim().replace(/\.$/, "")})` : ""}` };
}
