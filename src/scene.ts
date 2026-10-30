// Finding combatants and changing their HP. Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC
// (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
import type { Combatant, Scene } from "./types.ts";

const key = (s: string) => s.trim().toLowerCase();

/** a combatant by id or name, trimmed, any case: models write "goblin 2 " as often as "Goblin 2" */
export const find = (scene: Scene, who: string): Combatant | undefined =>
  scene.combatants.find((c) => key(c.id) === key(who)) ?? scene.combatants.find((c) => key(c.name) === key(who));

/** the combatants' names, for an error that tells the model what it can use */
export const names = (scene: Scene) => scene.combatants.map((c) => c.name).join(", ");

/** damage on c (mutates it): temporary HP first, then HP, never below 0 */
export function applyDamage(c: Combatant, amount: number): { dropped: boolean } {
  const soak = Math.min(c.tempHp ?? 0, amount);
  if (c.tempHp !== undefined) c.tempHp -= soak;
  const wasUp = c.hp > 0;
  c.hp = Math.max(0, c.hp - (amount - soak));
  return { dropped: wasUp && c.hp === 0 };
}

/** a fresh turn for actor: the app calls it from its initiative order (an attack by someone else starts theirs too) */
export const startTurn = (scene: Scene, actor: string): Scene => ({ ...structuredClone(scene), turn: { actor } });
