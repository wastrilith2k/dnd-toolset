// (C27) What a rest outlasts. "A Short Rest is a period of downtime, at least 1 hour long"; "A Long Rest is a period of extended downtime, at
// least 8 hours long": an effect with less time left than that is over when the rest ends, for every creature in the scene, resting or not.
// Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under
// CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
import { endConcentration, endLasting } from "./lasting.ts";
import { concHours } from "./srd-levels.ts";
import type { Combatant, Lasting, Scene } from "./types.ts";

/** a rest in rounds: 1 hour, 8 hours */
const ROUNDS = { short: 600, long: 4800 };

/** an effect with no count of rounds that no rest leaves running: a Rage ("up to 10 minutes"), a spell held by the Ready action, what lasts
 * to a next roll or the turn it was made on, and one shaken off by a save at the end of each turn.
 * ponytail: a repeat save's effect is ended unrolled (its hundreds of saves over the hour aren't made; one that takes three successes or comes
 * only on damage stays); rolling them here would let an impossible DC hold */
const brief = (l: Lasting) => !!l.rage || l.name === "Rage" || !!l.held || !!l.thisTurn || !!l.next || (!!l.repeat && !l.repeat.tally && !l.repeat.hurtOnly);

/** the rest's time passes (mutates s): each concentration the rest outlasts ends (an hour-long spell with a 1-hour rest: it was cast before the
 * rest began), then each effect with fewer rounds left than the rest, and the brief ones; an effect that lasts longer has the rest taken off
 * its count. Weapon mastery marks and spent Reactions go. What has no clock stays (a grapple, a custom effect given no rounds, an aura).
 * Ended through endConcentration and endLasting, so a form's statistics, a raised HP maximum and conditions come back as anywhere else;
 * Haste's lethargy is over before the rest is. sleepers: the creatures taking a Long Rest, whose concentration rest.ts ends itself, with
 * their line of the result. text: what ended, "" when nothing did.
 * ponytail: a Long Rest ends a rester's every concentration, a 24-hour one's too (rest.ts: it sleeps); only a creature that doesn't rest keeps
 * a spell longer than the rest */
export function restEnds(s: Scene, kind: "short" | "long", sleepers: Combatant[] = []): string {
  const rest = ROUNDS[kind], why = ` (the ${kind === "long" ? "Long" : "Short"} Rest)`;
  let text = "";
  for (const l of s.lasting ?? []) delete l.lethargy;
  for (const c of s.combatants) {
    const spell = c.concentrating;
    if (!spell || sleepers.includes(c)) continue;
    const mark = s.marks?.find((m) => m.by === c.id && m.spell === spell);
    const level = c.concentratingAt?.spell === spell ? c.concentratingAt.level : mark ? mark.level ?? 1 : (s.lasting ?? []).find((l) => l.by === c.id && l.conc && l.name === spell)?.level;
    const hours = concHours(spell, level) * (c.concMeta?.spell === spell && c.concMeta.extended ? 2 : 1); // Extended Spell doubles it
    if (hours * 600 <= rest) text += endConcentration(s, c, why);
  }
  const over = (s.lasting ?? []).filter((l) => (l.left !== undefined ? l.left < rest : brief(l)));
  for (const l of over) if (s.lasting?.includes(l)) text += ` ${l.name} ends on ${s.combatants.find((c) => c.id === l.on)?.name ?? l.on}.${endLasting(s, (x) => x === l)}`;
  for (const l of s.lasting ?? []) if (l.left !== undefined) l.left -= rest;
  delete s.effects;
  // (C27 review) what is timed outside lasting. "Once within the next hour ... the creature can roll the Bardic Inspiration die": gone by either
  // rest's end. Regeneration switched off "on its next turn" and a half-paid use are a turn's. Not timed, so kept: Heroic Inspiration,
  // temporary HP at a Short Rest (rest.ts ends them at a Long Rest), a condition given no duration, Hide's Invisible (until found)
  for (const c of s.combatants) {
    if (c.inspiration) { text += ` ${c.name}'s Bardic Inspiration die is gone (it lasts an hour).`; delete c.inspiration; }
    delete c.reacted; delete c.legendarySpent; delete c.legendaryTurn; delete c.prowess; delete c.regenOff; delete c.halves;
  }
  return text.trim();
}
