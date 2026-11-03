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

/** a fresh turn for actor (an id or name), on s itself: the actor's effects that end at its turn's start go, the rest count one down.
 * ponytail: an effect whose author takes no more turns (killed) lasts until it is spent; drop the author's effects when the app removes it */
export function beginTurn(s: Scene, actor: string): void {
  const id = find(s, actor)?.id ?? actor;
  s.turn = { actor: id };
  delete s.pending; // a new turn: the DM moved on (the app lands a pending hit first)
  if (s.effects) s.effects = s.effects.filter((e) => e.by !== id || e.left > 0).map((e) => (e.by === id ? { ...e, left: e.left - 1 } : e));
}

/** a fresh turn for actor, tracked: the app calls it from its initiative order, and until its next call an attack by anyone else is off-turn
 * (an opportunity attack), whether or not the model says reaction */
export const startTurn = (scene: Scene, actor: string): Scene => {
  const s = structuredClone(scene);
  beginTurn(s, actor);
  s.turn!.tracked = true;
  return s;
};
