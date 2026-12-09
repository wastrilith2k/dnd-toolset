// Features that bring a resource back off a rest: Font of Inspiration, Wild Resurgence, Magical Cunning, Uncanny Metabolism and Persistent Rage. Each is the
// trait; a listed use is spent, and with none listed the once-a-Long-Rest ones are held to once all the same (C25). Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC
// (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
import { cantAct, has, title } from "./conditions.ts";
import { roll } from "./dice.ts";
import type { Rng } from "./dice.ts";
import { bearing } from "./lasting.ts";
import { find, names } from "./scene.ts";
import { once as onceUse } from "./freecast.ts";
import { lacks } from "./owns.ts";
import { classLevel } from "./sheet.ts";
import { usesOf } from "./uses.ts";
import type { Combatant, Outcome, Scene } from "./types.ts";

export const REGAINS = ["Font of Inspiration", "Wild Resurgence", "Magical Cunning", "Uncanny Metabolism", "Persistent Rage"] as const;
/** level: the slot spent (Font of Inspiration, Wild Resurgence); toSlot: Wild Resurgence's other trade, a Wild Shape use for a level 1 slot */
export interface RegainInput { who: string; feature: (typeof REGAINS)[number]; level?: number; toSlot?: boolean }
export interface RegainResult { who: string; text: string }

const martial = (level: number) => (level >= 17 ? "1d12" : level >= 11 ? "1d10" : level >= 5 ? "1d8" : "1d6");

/** a slot of level spent (mutates c) */
function pay(c: Combatant, level: number | undefined, what: string): { error: string } | { text: string } {
  if (level === undefined) return { error: `${what} spends a spell slot: give level.` };
  const slot = c.slots?.find((x) => x.level === level && x.left > 0);
  if (!slot) return { error: `${c.name} has no level ${level} slot left in the scene.` };
  slot.left -= 1;
  return { text: `a level ${level} slot spent (${slot.left} left)` };
}

/** n uses back to c's listed feature (mutates c) */
function back(c: Combatant, name: string, n: number): { error: string } | { text: string } {
  const u = usesOf(c, name);
  if (!u) return { error: `${c.name} lists no ${name} in uses: nothing to bring back.` };
  if (u.left >= u.max) return { error: `${c.name} has every use of ${u.name} (${u.left}/${u.max}).` };
  u.left = Math.min(u.max, u.left + n);
  return { text: `${u.name} ${u.left}/${u.max}` };
}

/** ponytail: when each may be used (Magical Cunning's 1-minute rite, "when you roll Initiative") is the app's */
export function resolveRegain(scene: Scene, input: RegainInput, rng: Rng = Math.random): Outcome<RegainResult> {
  const s = structuredClone(scene), c = find(s, input.who);
  if (!c) return { error: `No combatant "${input.who}". In the scene: ${names(s)}.` };
  const stranger = lacks(c, input.feature); // (C26) the trait, a uses entry or the class level, as the other class features (owns.ts)
  if (stranger) return stranger;
  const stuck = c.dead ? "dead" : cantAct(c);
  if (stuck) return { error: `${c.name} is ${title(stuck)}: it can't use ${input.feature}.` };
  if (input.toSlot && input.feature !== "Wild Resurgence") return { error: "toSlot is Wild Resurgence's." };
  const done = (text: string): Outcome<RegainResult> => ({ scene: s, result: { who: c.name, text: `${input.feature}: ${text.replace(/[;.]$/, "")}.` } });
  // (C25) "Once you use this feature, you can't do so again until you finish a Long Rest" (Magical Cunning, Persistent Rage, Uncanny
  // Metabolism, Wild Resurgence's slot): the uses entry when listed, else the sheet's spent list, which a Long Rest clears
  const once = () => onceUse(c, input.feature, true);
  if (input.feature === "Font of Inspiration") {
    const slot = pay(c, input.level, input.feature);
    if ("error" in slot) return slot;
    const got = back(c, "Bardic Inspiration", 1);
    return "error" in got ? got : done(`${slot.text}; ${got.text}`);
  }
  if (input.feature === "Wild Resurgence") {
    const wild = c.wild;
    if (!wild) return { error: `${c.name} has no Wild Shape in the scene (wild: its Druid level and uses).` };
    if (input.toSlot) {
      if (wild.left < 1) return { error: `${c.name} has no Wild Shape use to trade.` };
      const paid = once();
      if ("error" in paid) return paid;
      wild.left -= 1;
      c.slots ??= [];
      let slot = c.slots.find((x) => x.level === 1 && !x.pact);
      if (!slot) c.slots.push(slot = { level: 1, left: 0, max: 0 });
      slot.left += 1; // past its max, as Font of Magic's: a Long Rest sets it back
      return done(`a Wild Shape use becomes a level 1 slot (${slot.left} left);${paid.text}`);
    }
    if (wild.left > 0) return { error: `${c.name} has a Wild Shape use: Wild Resurgence gives one only when none is left.` };
    if (s.turn?.tracked && s.turn.actor !== c.id) return { error: "Wild Resurgence's use is gained on the Druid's own turn." };
    if (s.turn?.actor === c.id && s.turn.resurged) return { error: "Wild Resurgence gives a use once a turn." };
    const slot = pay(c, input.level, input.feature);
    if ("error" in slot) return slot;
    wild.left = 1;
    if (s.turn?.actor === c.id) s.turn.resurged = true;
    return done(`${slot.text}; 1 Wild Shape use`);
  }
  if (input.feature === "Magical Cunning") {
    const pact = c.slots?.find((x) => x.pact);
    if (!pact) return { error: `${c.name} has no Pact Magic slots in the scene (slots with pact).` };
    // Eldritch Master (Warlock 20): every expended Pact slot, not half of them
    const master = has(c.traits, "eldritch master"), got = master ? pact.max - pact.left : Math.min(Math.ceil(pact.max / 2), pact.max - pact.left);
    if (got <= 0) return { error: `${c.name} has spent no Pact Magic slot.` };
    const paid = once();
    if ("error" in paid) return paid;
    pact.left += got;
    return done(`${got} Pact slot${got === 1 ? "" : "s"} back${master ? " (Eldritch Master: all of them)" : ""} (${pact.left}/${pact.max});${paid.text}`);
  }
  if (input.feature === "Persistent Rage") {
    const got = back(c, "Rage", Infinity);
    if ("error" in got) return got;
    const paid = once();
    return "error" in paid ? paid : done(`every use of Rage back (${got.text});${paid.text}`);
  }
  const monk = classLevel(c, "monk"); // (C28) its Monk level, not its character level
  if (!c.focus || !monk) return { error: `Uncanny Metabolism needs ${c.name}'s Focus Points (focus) and ${c.levels ? "monk entry in levels" : "level"}.` };
  const paid = once();
  if ("error" in paid) return paid;
  c.focus.left = c.focus.max;
  const r = roll(martial(monk), rng), barred = bearing(s, c).find((l) => l.noHeal), was = c.hp;
  if (!barred && c.hp > 0) c.hp = Math.min(c.maxHp, c.hp + monk + r.total);
  return done(`Focus Points ${c.focus.left}/${c.focus.max}; ${r.text} + ${monk}: ${barred ? `no HP regained (${barred.name})` : `${c.hp - was} HP regained, ${c.hp}/${c.maxHp}`};${paid.text}`);
}
