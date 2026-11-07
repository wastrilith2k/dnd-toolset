// Bardic Inspiration (2024): a Bard gives a creature a die (d6, d8 at Bard level 5, d10 at 10, d12 at 15); once, when that creature fails a
// D20 Test, it can roll the die and add it, maybe turning the failure into a success. The tools take the player's choice beforehand
// (inspired: "use it if this fails") and spend the die only on a failure it could still turn around. Rules paraphrased from the System Reference
// Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
import { roll } from "./dice.ts";
import type { Rng } from "./dice.ts";
import { find, names } from "./scene.ts";
import type { Combatant, Outcome, Scene } from "./types.ts";

/** the Bardic Inspiration die at a Bard level */
export const inspirationDie = (level: number) => (level >= 15 ? "1d12" : level >= 10 ? "1d10" : level >= 5 ? "1d8" : "1d6");

/** c's failed roll (total, needing need) with its Bardic Inspiration die added, when asked and it has one (mutates c: the die is spent). total:
 * the new one; text: "; Bardic Inspiration 1d8 = [5] = 5: 14", or a note that it has none; "" when not asked */
export function inspired(c: Combatant, asked: boolean | undefined, total: number, rng: Rng): { total: number; text: string } {
  if (!asked) return { total, text: "" };
  if (!c.inspiration) return { total, text: `; ${c.name} has no Bardic Inspiration die` };
  const r = roll(c.inspiration, rng);
  delete c.inspiration;
  return { total: total + r.total, text: `; Bardic Inspiration ${r.text}: ${total + r.total}` };
}

/** a Bard's Bardic Inspiration on another creature: its die by the Bard's level (it replaces one the creature already holds from it) */
export function resolveInspire(scene: Scene, input: { bard: string; target: string; level: number }): Outcome<{ die: string; text: string }> {
  const s = structuredClone(scene), by = find(s, input.bard), on = find(s, input.target);
  if (!by) return { error: `No combatant "${input.bard}". In the scene: ${names(s)}.` };
  if (!on) return { error: `No combatant "${input.target}". In the scene: ${names(s)}.` };
  if (by === on) return { error: "Bardic Inspiration goes to another creature, not the Bard." };
  if (!Number.isInteger(input.level) || input.level < 1 || input.level > 20) return { error: "level is the Bard's level, 1 to 20." };
  const die = inspirationDie(input.level);
  on.inspiration = die;
  return { scene: s, result: { die, text: `${on.name} has a Bardic Inspiration die (${die}): once, when it fails a D20 Test, it can add it.` } };
}
