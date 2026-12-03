// Spell slots (2024): spending one as a spell is cast, and a Sorcerer's Font of Magic. Tracked for a combatant with `slots`; without them the app
// keeps its own. Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd),
// licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
import { cantAct, title } from "./conditions.ts";
import { spellRule, takeBonus, takeSlot } from "./economy.ts";
import { find, names } from "./scene.ts";
import { spendUse, usesOf } from "./uses.ts";
import type { Combatant, Outcome, Scene } from "./types.ts";

const list = (c: Combatant) => (c.slots ?? []).map((x) => `${x.left}/${x.max} level ${x.level}${x.pact ? " (Pact Magic)" : ""}`).join(", ") || "none";

/** a spell of level cast by by (mutates s): this turn's one slot (economy.ts), then, when the scene has its slots, one of that level, Pact Magic's
 * first (a Short Rest brings it back). Nothing for a cantrip (level 0) or a free casting (a feature or an item pays). text: " Level 3 slot spent (0 left)." */
export function castSlot(s: Scene, by: Combatant, what: string, level: number, free?: boolean, lowest?: number, quick?: boolean): { error: string } | { text: string } {
  if (by.untrained && (level > 0 || lowest !== undefined)) return { error: `${by.name} wears armor without training: it can't cast spells.` };
  const rule = spellRule(s, by, what, level, quick); // a free casting is still a casting
  if (rule) return rule;
  if (free || level < 1) return { text: "" };
  // the spell's own uses (a monster's X/Day, Paladin's Smite listed as "Divine Smite") pay before a slot, at their level only (the entry's, else
  // the spell's lowest: no upcast comes free); otherwise, or with none left, a slot if it has them. ponytail: a spell the table doesn't know
  // has no lowest, so only an entry's level holds it
  const own = usesOf(by, what), at = own?.level ?? lowest;
  const fits = at === undefined || level === at;
  if (own && fits && (own.left > 0 || !by.slots)) return spendUse(by, what);
  if (own && !fits && !by.slots) return { error: `${by.name} has no level ${level} slot for ${what}: its uses cast it at level ${at}.` };
  const turn = takeSlot(s, by, what);
  if (turn) return turn;
  if (!by.slots) return { text: "" };
  const slot = by.slots.filter((x) => x.level === level && x.left > 0).sort((a, b) => Number(!!b.pact) - Number(!!a.pact))[0];
  if (!slot) return { error: `${by.name} has no level ${level} slot left for ${what}: it has ${list(by)}.` };
  slot.left -= 1;
  return { text: ` Level ${level} slot spent (${slot.left} left).` };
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
