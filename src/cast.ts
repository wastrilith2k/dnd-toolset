// Casting a spell that no other tool resolves (2024): one with no saving throw, attack roll, modifier or concentration for the tools to apply
// (Misty Step, Dimension Door, Feather Fall), whose slot, casting time and "one spell slot a turn" are fixed all the same; and Dispel Magic,
// which ends the spells on a creature. Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC
// (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
import { roll } from "./dice.ts";
import type { Rng } from "./dice.ts";
import { checkRoll } from "./checks.ts";
import { barredBy, takeBonus, takeMagic } from "./economy.ts";
import { luck } from "./inspiration.ts";
import { bearing, endConcentration, endLasting, entry, reveal } from "./lasting.ts";
import { heldLevel, holding, spellLevel, toolOf } from "./ready.ts";
import { castSlot } from "./slots.ts";
import { castQuiet, quietOf } from "./spells-more.ts";
import { concentrate } from "./spells.ts";
import { SRD_CONCENTRATION, concentrationOf } from "./srd-conc.ts";
import { srdLevel } from "./srd-levels.ts";
import type { Ability, Combatant, Lasting, Scene } from "./types.ts";

/** a casting time: the Magic action, a Bonus Action, a Reaction, or a minute and more (no action of a turn) */
export type CastTime = "action" | "bonus" | "reaction" | "minute";
/** the plain spells the tool knows by name: their lowest slot and casting time. ponytail: seven of them (the evaluation's list); any other is
 * cast as the call says (its level, bonus or Reaction): a casting-time column for every SRD spell would do the rest */
export const CASTS: Record<string, { name: string; level: number; time: CastTime }> = {
  "misty step": { name: "Misty Step", level: 2, time: "bonus" },
  "dimension door": { name: "Dimension Door", level: 4, time: "action" },
  "dispel magic": { name: "Dispel Magic", level: 3, time: "action" },
  "feather fall": { name: "Feather Fall", level: 1, time: "reaction" },
  "teleport": { name: "Teleport", level: 7, time: "action" },
  "knock": { name: "Knock", level: 2, time: "action" },
  "identify": { name: "Identify", level: 1, time: "minute" },
  "goodberry": { name: "Goodberry", level: 1, time: "action" }, // (C22) the casting; eating a berry is heal's
};
const HOW: Record<CastTime, string> = { action: "its action", bonus: "its Bonus Action", reaction: "its Reaction", minute: "a minute's casting" };

/** by casts name at level (0: a cantrip) with its casting time (mutates s): the Magic action, the Bonus Action or the Reaction (spent and
 * checked here), then the slot or a listed use (castSlot: the turn's one slot, a readied release), and its Invisibility ends. lowest: the
 * spell's own level, when known. free: nothing pays (and off its turn it passes: economy.ts) */
export function castAs(s: Scene, by: Combatant, name: string, level: number, time: CastTime, rng: Rng, o: { extra?: boolean; free?: boolean; lowest?: number; /** a legendary action pays for the turn's part (not the slot) */ pass?: boolean } = {}): { error: string } | { text: string } {
  const mute = (s.lasting ?? []).find((l) => l.on === by.id && l.noSpells);
  if (mute) return { error: `${by.name} is in a ${mute.name}: it can't cast spells.` };
  if (time === "reaction") {
    const barred = barredBy(s, by, "reaction");
    if (barred !== undefined) return { error: `${by.name} can't take reactions (${barred}).` };
    if (s.turn?.tracked && by.reacted) return { error: `${by.name} has used its reaction this round: it comes back at the start of its turn.` };
    if (s.turn?.tracked) by.reacted = true;
  }
  const taken = time === "bonus" ? takeBonus(s, by, name, o.free || o.pass) : time === "action" ? takeMagic(s, by, name, o.extra, o.free || o.pass) : undefined;
  if (taken) return taken;
  const slot = castSlot(s, by, name, level, rng, o.free, o.lowest);
  return "error" in slot ? slot : { text: slot.text + reveal(s, by) };
}

/** a spell no other tool resolves, cast by by (mutates s). A name CASTS knows brings its level and casting time, whatever the call says; any
 * other is cast as asked: level (none: a cantrip) and time */
export function castPlain(s: Scene, by: Combatant, spell: string, o: { level?: number; time: CastTime; extra?: boolean; free?: boolean; pass?: boolean }, rng: Rng): { error: string } | { name: string; how: string; text: string } {
  // (C25) an SRD concentration spell no table resolves (Fly, Darkness, Wall of Force): its own level, and its concentration recorded below
  const own = Object.hasOwn(SRD_CONCENTRATION, spell.trim().toLowerCase().replace(/’/g, "'")) ? SRD_CONCENTRATION[spell.trim().toLowerCase().replace(/’/g, "'")] : undefined;
  // (C27 review) any other leveled SRD spell (Wish, Plane Shift): its own level too, so it is never cast as a cantrip
  const srd = own ?? (srdLevel(spell) || undefined);
  const def = entry(CASTS, spell), tool = def?.name === "Goodberry" ? undefined : toolOf(by, spell), name = def?.name ?? spell.trim(), level = o.level ?? heldLevel(s, by.id, name) ?? def?.level ?? srd ?? 0, time = def?.time ?? o.time;
  const quiet = quietOf(spell); // (C23a) an area with no save as it appears (Stinking Cloud, Spike Growth): cast here, its saves or damage come later
  if (quiet) return castQuiet(s, by, quiet, o, rng);
  // (C26) a spell of two halves that a tool resolves under each half's name ("Enlarge/Reduce": effect's Enlarge and Reduce)
  const halves = !tool && spell.includes("/") ? spell.split("/").map((x) => x.trim()).filter((x) => toolOf(by, x)) : [];
  if (halves.length) return { error: `${name} is resolved by the ${toolOf(by, halves[0]!)} tool, which casts it (its action and its slot), under the name of the half that is cast: ${halves.map((x) => `"${x}"`).join(" or ")}.` };
  if (tool) return { error: `${name} is resolved by the ${tool} tool, which casts it (its action and its slot): call ${tool}.` };
  if (def && (level < def.level || level > 9)) return { error: `${def.name} takes a level ${def.level} to 9 slot.` };
  if (srd && level < srd) return { error: `${name} takes a level ${srd}${srd < 9 ? " to 9" : ""} slot.` };
  const readied = !!holding(s, by, name); // a readied spell's release is its Reaction, whatever its casting time
  const cast = castAs(s, by, name, level, time, rng, { extra: o.extra, free: o.free, lowest: def?.level ?? srd, pass: o.pass });
  if ("error" in cast) return cast;
  // "Some spells and other effects require Concentration to remain active": the earlier one ends as this one is cast. ponytail: the
  // concentration is recorded and no effect on any creature (what Fly or Darkness does is narrated). (C25 review) A readied one's hold is
  // concentration on the held spell, and that ends at its release: the spell's own begins then, here
  let conc = "";
  if (concentrationOf(name, level) !== undefined) { conc = concentrate(s, by, name, true).text; by.concentratingAt = { spell: name, level }; }
  return { name, how: readied ? HOW.reaction : HOW[time], text: `${cast.text}${conc}${!def && !level && !srd ? " (No level given: cast as a cantrip, no slot.)" : ""}${time === "minute" ? " It takes 1 minute to cast (not in a fight)." : ""}` };
}

const levelOf = (l: Lasting) => l.level ?? spellLevel(l.name);
/** the ongoing spells on on that Dispel Magic reads: the effects the tools recorded as a spell's (their level kept, or the table's lowest) and
 * the marks. Not a held (readied) spell, nor what a finished spell left behind (Raise Dead's penalty) */
const spellsOn = (s: Scene, on: Combatant) => (s.lasting ?? []).filter((l) => l.on === on.id && !l.held && !l.untilRest && levelOf(l) !== undefined);
/** whether a Dispel Magic at slot on on needs its caster's check: an ongoing spell above the slot's level */
export const dispelChecks = (s: Scene, on: Combatant, slot: number) => spellsOn(s, on).some((l) => levelOf(l)! > slot) || (s.marks ?? []).some((m) => m.on === on.id && (m.level ?? 1) > slot);

/** Dispel Magic at slot on on (mutates s): each ongoing spell of that level or lower ends; each higher one ends on the caster's ability check
 * (its spellcasting ability) against DC 10 + the spell's level. A spell ended on on stays on its other creatures; its caster's concentration
 * ends once it holds the spell on no one. ponytail: a spell on no creature (a wall, an area) isn't in the scene: end it with the end tool.
 * ability: the caster's sheet's spellAbility, else the call's (act.ts) */
export function dispel(s: Scene, by: Combatant, on: Combatant, slot: number, ability: Ability | undefined, rng: Rng): string {
  const lines: string[] = [];
  const beats = (name: string, level: number): boolean => {
    if (level <= slot) { lines.push(`${name} (level ${level}) ends.`); return true; }
    const r = checkRoll(s, by, ability!, undefined, undefined), lk = luck(by, roll(r.expr, rng), rng), dc = 10 + level, won = lk.d.total >= dc;
    lines.push(`${name} (level ${level}): ${by.name}'s ${ability!.toUpperCase()} check ${lk.d.text}${lk.text} vs DC ${dc}${r.note && ` (${r.note})`}: ${won ? "success, it ends" : "fail, it stays"}.`);
    return won;
  };
  for (const l of spellsOn(s, on)) {
    if (!s.lasting?.includes(l) || !beats(l.name, levelOf(l)!)) continue; // (an earlier one's end may have taken it along)
    const text = endLasting(s, (x) => x === l), caster = s.combatants.find((c) => c.id === l.by);
    if (text) lines.push(text.trim());
    if (l.conc && caster?.concentrating === l.name && !(s.lasting ?? []).some((x) => x.by === caster.id && x.conc && x.name === l.name)) lines.push(endConcentration(s, caster, " (dispelled)").trim());
  }
  for (const m of (s.marks ?? []).filter((x) => x.on === on.id)) {
    if (!beats(m.spell, m.level ?? 1)) continue;
    const caster = s.combatants.find((c) => c.id === m.by);
    s.marks = s.marks!.filter((x) => x !== m);
    if (!s.marks.length) delete s.marks;
    if (caster?.concentrating === m.spell) lines.push(endConcentration(s, caster, " (dispelled)").trim());
  }
  return ` Dispel Magic on ${on.name}: ${lines.join(" ") || "no ongoing spell on it that the scene holds (end one the tools didn't record with end)."}`;
}
