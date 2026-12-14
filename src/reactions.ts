// The reactions a creature can take to a hit (2024), for the ones the react tool knows by name: so attack can hold the hit by itself and the
// reaction isn't lost because nobody asked. Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC
// (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
import { cantAct, has } from "./conditions.ts";
import { classLevel } from "./sheet.ts";
import { usesOf } from "./uses.ts";
import type { Combatant, Scene } from "./types.ts";
import { barredBy } from "./economy.ts";

/** the reactions on can answer this hit with, by react's names; [] when it has none, has spent its Reaction, or can't take one. melee: a melee
 * attack roll (Parry); types: the hit's damage types (Deflect Attacks before level 13). Each needs its trait (Shield: the trait or a uses
 * entry, and a slot or use left; not while it is up, in a Rage or in armor without training); a listed use with none left isn't offered.
 * ponytail: six reactions; any other trait's own (react's "a reaction the target has as a trait") still needs hold: true, because a trait's
 * name doesn't say it answers a hit: a `reactions` list on Combatant would */
export function reactionsOf(s: Scene, on: Combatant, hit: { melee: boolean; types: string[] }): string[] {
  if (on.reacted || cantAct(on) || barredBy(s, on, "reaction") !== undefined) return [];
  const left = (name: string) => { const u = usesOf(on, name); return !u || (u.left > 0 && !u.away); };
  const out: string[] = [];
  if (has(on.traits, "uncanny dodge")) out.push("Uncanny Dodge");
  const blunt = hit.types.some((t) => ["bludgeoning", "piercing", "slashing"].includes(t.trim().toLowerCase()));
  const monk = classLevel(on, "monk"); // (C28) its Monk level (Deflect Energy at 13)
  if (has(on.traits, "deflect attacks") && monk !== undefined && on.checks?.dex !== undefined && (monk >= 13 || blunt)) out.push("Deflect Attacks");
  if (has(on.traits, "parry") && hit.melee) out.push("Parry");
  if (has(on.traits, "stone's endurance") && on.checks?.con !== undefined && left("Stone's Endurance")) out.push("Stone's Endurance");
  if (has(on.traits, "superior hunter's defense") && left("Superior Hunter's Defense")) out.push("Superior Hunter's Defense");
  const own = usesOf(on, "Shield"), mute = on.untrained || (s.lasting ?? []).some((l) => l.on === on.id && (l.noSpells || l.name === "Shield"));
  const paid = own ? own.left > 0 && !own.away || !!on.slots?.some((x) => x.left > 0) : !on.slots || on.slots.some((x) => x.left > 0);
  if ((has(on.traits, "shield") || own) && !mute && paid) out.push("Shield");
  return out;
}
