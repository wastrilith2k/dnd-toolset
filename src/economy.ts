// The Bonus Action (2024): one a turn, on its creature's own turn. Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the
// Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
import type { Combatant, Scene } from "./types.ts";

/** by's Bonus Action taken for what (mutates s), or why it can't be. Counted on a tracked turn that is by's own, as the rest of the economy is.
 * ponytail: off by's turn nothing is counted or refused (the app's), nor is a spell with an action against the Attack action */
export function takeBonus(s: Scene, by: Combatant, what: string): { error: string } | undefined {
  const t = s.turn;
  if (!t?.tracked || t.actor !== by.id) return undefined;
  if (t.bonus) return { error: `${by.name} has used its Bonus Action this turn (${t.bonus}): ${what} takes one too.` };
  t.bonus = what;
  return undefined;
}
