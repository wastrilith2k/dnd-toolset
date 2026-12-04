// Damage that comes after the call that caused it (2024): Acid Arrow's and Vitriolic Sphere's acid "at the end of its next turn", a Burning
// creature's fire at each turn start, and the oil a thrown flask leaves. Rules paraphrased from the System Reference Document 5.2.1 by Wizards
// of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
import type { Combatant, Scene } from "./types.ts";

/** dice of type on on at the end of its next turn, once, for the spell name (mutates s): a Lasting of on's own that ends at its turn's end
 * (endOf, left 0: put on during on's own turn, it waits for the next one), dealt by turns.ts endTurn as it ends. Named apart from the spell,
 * which is instantaneous: Dispel Magic finds nothing to end. ponytail: only the turn tool deals it; an app that starts turns with startTurn
 * alone sees it end undealt at the start of the turn after, and deals it itself (the text says when it is due) */
export function acidLater(s: Scene, on: Combatant, name: string, dice: string, type: string): string {
  s.lasting = [...(s.lasting ?? []), { name: `${name}'s ${type}`, by: on.id, on: on.id, left: 0, endOf: true, tick: { dice, type, end: true } }];
  return ` ${name}: ${on.name} takes ${dice} ${type} at the end of its next turn (the turn tool deals it).`;
}
