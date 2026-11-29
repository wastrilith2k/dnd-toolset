// The Bonus Action (2024): one a turn, on its creature's own turn; and the Unarmed Strikes made outside the Attack action (Flurry of Blows',
// Martial Arts'). Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd),
// licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
import { has } from "./conditions.ts";
import { bearing } from "./lasting.ts";
import type { Combatant, Scene } from "./types.ts";

/** what lets by take an action or a Bonus Action on a turn, not both ("Slow", "Dazed"), if anything does */
export const eitherOnly = (s: Scene, by: Combatant): string | undefined =>
  bearing(s, by).some((l) => l.name === "Slow") ? "Slow" : has(by.conditions, "dazed") ? "Dazed" : undefined;

/** by's Bonus Action taken for what (mutates s), or why it can't be. Counted on a tracked turn that is by's own, as the rest of the economy is.
 * Slowed or Dazed, not after an Attack action's attack. ponytail: off by's turn nothing is counted or refused (the app's), nor is a spell with an
 * action against the Attack action (only counted attacks are seen as its action) */
export function takeBonus(s: Scene, by: Combatant, what: string): { error: string } | undefined {
  const t = s.turn;
  if (!t?.tracked || t.actor !== by.id) return undefined;
  if (t.bonus) return { error: `${by.name} has used its Bonus Action this turn (${t.bonus}): ${what} takes one too.` };
  const one = t.attacks ? eitherOnly(s, by) : undefined;
  if (one) return { error: `${by.name} (${one}) takes an action or a Bonus Action this turn, not both: it has attacked.` };
  t.bonus = what;
  return undefined;
}

/** a Flurry of Blows strike or Martial Arts' Bonus Action strike (mutates s), refused when by can't make it. off: it's off by's turn */
export function bonusStrike(s: Scene, by: Combatant, o: { flurry?: boolean; martialArts?: boolean }, off = false): { error: string } | undefined {
  if (o.flurry && o.martialArts) return { error: "One of flurry or martialArts: each is its own strike." };
  const own = !off && s.turn?.actor === by.id ? s.turn : undefined;
  if (o.flurry) {
    if (!own?.flurry) return { error: `${by.name} has no Flurry of Blows strike to make (the focus tool's flurry, on its turn).` };
    own.flurry! -= 1;
  }
  if (o.martialArts) {
    if (!has(by.traits, "martial arts")) return { error: `${by.name} has no Martial Arts (the trait).` };
    if (by.armor || by.shield) return { error: `Martial Arts needs no armor and no Shield: ${by.name} has ${by.armor ? "armor" : "a Shield"}.` };
    if (off) return { error: `Martial Arts' strike is a Bonus Action: on ${by.name}'s own turn.` };
    return takeBonus(s, by, "Martial Arts");
  }
  return undefined;
}
