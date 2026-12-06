// Spell slots (2024): spending one as a spell is cast, and a Sorcerer's Font of Magic. Tracked for a combatant with `slots`; without them the app
// keeps its own. Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd),
// licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
import { recall } from "./boons.ts";
import { cantAct, title } from "./conditions.ts";
import type { Rng } from "./dice.ts";
import { spellRule, takeBonus, takeSlot } from "./economy.ts";
import { find, names } from "./scene.ts";
import { freeCast } from "./freecast.ts";
import { has } from "./conditions.ts";
import { releaseHeld } from "./ready.ts";
import { spendUse, usesOf } from "./uses.ts";
import type { Combatant, Outcome, Scene } from "./types.ts";

const list = (c: Combatant) => (c.slots ?? []).map((x) => `${x.left}/${x.max} level ${x.level}${x.pact ? " (Pact Magic)" : ""}`).join(", ") || "none";

/** a spell of level cast by by (mutates s): this turn's one slot (economy.ts), then, when the scene has its slots, one of that level, Pact Magic's
 * first (a Short Rest brings it back). Nothing for a cantrip (level 0) or a free casting (a feature or an item pays). text: " Level 3 slot spent (0 left)."
 * rng: the Boon of Spell Recall's 1d4, rolled where a slot of level 1 to 4 is about to be spent (required, so no caster path misses it): a roll
 * equal to the slot's level keeps the slot. ponytail: a kept slot still counts as the turn's one slot; Eldritch Smite and Font of Magic expend a
 * slot without casting a spell, never come here, and roll nothing */
export function castSlot(s: Scene, by: Combatant, what: string, level: number, rng: Rng, free?: boolean, lowest?: number, quick?: boolean, running?: boolean): { error: string } | { text: string } {
  const out = spend(s, by, what, level, rng, free, lowest, quick, running), swap = s.turn?.swapped;
  if ("error" in out || !swap || swap.said || swap.name.trim().toLowerCase() !== what.trim().toLowerCase()) return out;
  swap.said = true; // (C25) the casting that took one attack's place says so (economy.ts takeMagic)
  return { text: `${swap.text}${out.text}` };
}

/** (C25) "All of your Pact Magic spell slots are the same level": a caster whose slots are all Pact Magic's casts a spell given no level with
 * the slot it has (lowest: the spell's own level). ponytail: the mark tool's Hex asks; the other tools still take level for an upcast's dice */
export const pactLevel = (by: Combatant, lowest: number): number | undefined =>
  (by.slots?.length && by.slots.every((x) => x.pact) ? by.slots.find((x) => x.left > 0 && x.level >= lowest)?.level : undefined);

/** (C25) the level by's stat block casts spell at, when its sheet says (Combatant.versions) */
export const versionOf = (by: Combatant | undefined, spell: string | undefined): number | undefined => {
  const k = spell?.trim().toLowerCase();
  return k !== undefined && by?.versions && Object.hasOwn(by.versions, k) ? by.versions[k] : undefined;
};

function spend(s: Scene, by: Combatant, what: string, level: number, rng: Rng, free?: boolean, lowest?: number, quick?: boolean, running?: boolean): { error: string } | { text: string } {
  if (by.untrained && (level > 0 || lowest !== undefined)) return { error: `${by.name} wears armor without training: it can't cast spells.` };
  const out = releaseHeld(s, by, what, level); // a readied spell's release: its Reaction, no slot, and no new casting for the turn's rules
  if (out) return out;
  const rule = spellRule(s, by, what, level, quick); // a free casting is still a casting
  if (rule) return rule;
  // (C24) running: a later call of a spell already going casts nothing, so nothing named can pay for it (no scroll crumbles a second time)
  if (s.freeCast && running) return { error: `free: "${s.freeCast}" pays for a casting: ${what} is already running, and a later call of it casts nothing. Leave free out (a spell cast from a scroll or item keeps its own DC on later calls with dc and notSheet: "item"; a new casting says cast: true).` };
  if (s.freeCast) return freeCast(s, by, what, level, lowest); // (C23b) free names what pays: a feature, a ritual, a scroll, a uses entry
  if (level < 1) return { text: "" };
  // (C25) the escape for what the scene doesn't track (an item, an effect paid earlier) says what it skipped
  if (free) return { text: " Nothing paid (free: true): no slot, no use." };
  // (C23b) Spell Mastery's spells and a stat block's At Will list: "cast ... at its lowest level without expending a spell slot"
  // (C25) "Scorching Ray (level 3 version)": at its version's level when the sheet gives one
  const will = has(by.atWill, what.trim().toLowerCase()), willAt = versionOf(by, what) ?? lowest;
  if (will && (willAt === undefined || level === willAt)) return { text: ` ${by.name} casts ${what} at will: no slot spent.` };
  // (C26) above that level it takes a slot, and a sheet with none set has none to give (as an X/Day spell's below)
  if (will && !by.slots) return { error: `${by.name} casts ${what} at will at level ${willAt}, with no slot: at level ${level} it would take a slot, and its sheet has none. Leave level out.` };
  // the spell's own uses (a monster's X/Day, Paladin's Smite listed as "Divine Smite") pay before a slot, at their level only (the entry's, else
  // the spell's lowest: no upcast comes free); otherwise, or with none left, a slot if it has them. ponytail: a spell the table doesn't know
  // has no lowest, so only an entry's level holds it
  // (C27) "Charm (Recharge 5-6). The vampire casts Charm Person": a Recharge part that lists the spell in its casts pays for it, at its own level
  const part = by.recharge?.find((r) => r.casts?.some((x) => x.trim().toLowerCase() === what.trim().toLowerCase()));
  if (part && (lowest === undefined || level === (versionOf(by, what) ?? lowest))) {
    if (s.turn?.tracked && part.spent) return { error: `${part.name} hasn't recharged: it comes back on a ${part.min}+ on the d6 at the start of ${by.name}'s turn.` };
    if (s.turn?.tracked) part.spent = true;
    return { text: ` ${by.name} casts ${what} with ${part.name} (Recharge ${part.min}-6): no slot spent.` };
  }
  // (C27) "2/Day Each: Fireball (level 4 version)": an X/Day spell's uses cast it at its version's level
  const own = usesOf(by, what), at = own?.level ?? versionOf(by, what) ?? lowest;
  const fits = at === undefined || level === at;
  if (own && fits && (own.left > 0 || !by.slots)) return spendUse(by, what);
  if (own && !fits && !by.slots) return { error: `${by.name} has no level ${level} slot for ${what}: its uses cast it at level ${at}.` };
  const turn = takeSlot(s, by, what);
  if (turn) return turn;
  // (a caster with no slots in the scene gets Spell Recall's roll and its sentence too: the app spends its own)
  const slot = by.slots?.filter((x) => x.level === level && x.left > 0).sort((a, b) => Number(!!b.pact) - Number(!!a.pact))[0];
  if (by.slots && !slot) return { error: `${by.name} has no level ${level} slot left for ${what}: it has ${list(by)}.` };
  const free4 = recall(by, level, rng);
  if (free4?.kept) return { text: `${free4.text}: the level ${level} slot isn't expended${slot ? ` (${slot.left} left)` : ""}.` };
  if (slot) slot.left -= 1;
  return { text: `${slot ? ` Level ${level} slot spent (${slot.left} left).` : ""}${free4 ? `${free4.text}.` : ""}` };
}

/** what a created slot costs in Sorcery Points, and the Sorcerer level it needs, by slot level */
const CREATE: Record<number, [cost: number, sorcerer: number]> = { 1: [2, 2], 2: [3, 3], 3: [5, 5], 4: [6, 7], 5: [7, 9] };

/** to "points": a slot of level becomes that many Sorcery Points. to "slot": Sorcery Points become a slot of level (a Bonus Action) */
export interface FontInput { who: string; to: "points" | "slot"; level: number }
export interface FontResult { who: string; points: number; text: string }

/** Font of Magic. ponytail: the Sorcerer level is read as sorcery.max (equal without feats) */
export function resolveFontOfMagic(scene: Scene, input: FontInput): Outcome<FontResult> {
  const s = structuredClone(scene), c = find(s, input.who);
  if (!c) return { error: `No combatant "${input.who}". In the scene: ${names(s)}.` };
  if (!c.sorcery || !c.slots) return { error: `Font of Magic needs ${c.name}'s Sorcery Points (sorcery) and slots in the scene.` };
  if (c.dead) return { error: `${c.name} is dead.` };
  const stuck = cantAct(c);
  if (stuck) return { error: `${c.name} is ${title(stuck)}: it can't use Font of Magic.` };
  let text: string;
  if (input.to === "points") {
    const slot = c.slots.find((x) => x.level === input.level && x.left > 0);
    if (!slot) return { error: `${c.name} has no level ${input.level} slot left: it has ${list(c)}.` };
    if (c.sorcery.left + input.level > c.sorcery.max) return { error: `${c.name}'s Sorcery Points would pass its maximum (${c.sorcery.left} + ${input.level} of ${c.sorcery.max}).` };
    slot.left -= 1;
    c.sorcery.left += input.level;
    text = `Font of Magic: a level ${input.level} slot becomes ${input.level} Sorcery Point${input.level === 1 ? "" : "s"} (${c.sorcery.left}/${c.sorcery.max}).`;
  } else {
    const make = CREATE[input.level];
    if (!make) return { error: "Font of Magic creates slots of levels 1 to 5." };
    const [cost, need] = make;
    if (c.sorcery.max < need) return { error: `A level ${input.level} slot needs Sorcerer level ${need} (${c.name}: ${c.sorcery.max}).` };
    if (c.sorcery.left < cost) return { error: `A level ${input.level} slot costs ${cost} Sorcery Points: ${c.name} has ${c.sorcery.left}.` };
    const taken = takeBonus(s, c, "Font of Magic");
    if (taken) return taken;
    c.sorcery.left -= cost;
    let slot = c.slots.find((x) => x.level === input.level && !x.pact);
    if (!slot) c.slots.push(slot = { level: input.level, left: 0, max: 0 });
    slot.left += 1; // past its max: a Long Rest sets it back
    text = `Font of Magic: ${cost} Sorcery Points become a level ${input.level} slot (${c.sorcery.left}/${c.sorcery.max} points).`;
  }
  return { scene: s, result: { who: c.name, points: c.sorcery.left, text } };
}
