// A Druid's Wild Shape (2024): the Beast's statistics replace the Druid's AC, attacks and STR, DEX and CON, with temporary HP equal to the Druid
// level, no spells, for half the Druid level in hours. Ported from obvious_mimic_runner src/play/wildshape.ts. The form is a Lasting effect
// (noSpells, was: what it replaced), so it ends like one: a turn count, `end`, or when its bearer can't act, drops to 0 HP or dies (release).
// Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0
// (https://creativecommons.org/licenses/by/4.0/legalcode): "As a Bonus Action, you shape-shift into a Beast form"; "a number of Temporary Hit
// Points equal to your Druid level"; "You can't cast spells, but shapeshifting doesn't break your Concentration"; max CR 1/4 at Druid level 2,
// 1/2 at 4, 1 at 8, a Fly Speed from level 8; uses 2, 3 at 6, 4 at 17, a Short Rest giving one back and a Long Rest all.
// ponytail: leaving the form (end) takes no Bonus Action; its skills, saves' proficiency and on-hit effects (a Wolf's Prone) stay the app's
// (a save keeps the higher of the Druid's total and the Beast's), a Beast's HP aren't used (the Druid's HP are kept), and the hours run as 600
// rounds each on its own turn starts. (C28) A rest ends the form only when its hours run out (rest-ends.ts), or a Long Rest's sleep ("During
// sleep, you have the Unconscious condition": Incapacitated) for a resting Druid; ponytail: an Elf's Trance, which keeps it conscious, still
// ends it (a sleepless trait read here would keep it).
import { BEASTS } from "./beasts.ts";
import type { Beast } from "./beasts.ts";
import { cantAct, title } from "./conditions.ts";
import { takeBonus } from "./economy.ts";
import { endLasting } from "./lasting.ts";
import { find, names } from "./scene.ts";
import type { Ability, Combatant, Lasting, Outcome, Scene } from "./types.ts";

/** Wild Shape's uses at a Druid level */
export const wildUses = (level: number) => (level >= 17 ? 4 : level >= 6 ? 3 : 2);
const frac = (cr: number) => (cr >= 1 || !cr ? String(cr) : `1/${1 / cr}`);
const sgn = (n: number) => (n < 0 ? `${n}` : `+${n}`);
const MOD = ["str", "dex", "con"] as const satisfies readonly Ability[];

export interface WildShapeInput { who: string; beast: string }
export interface WildShapeResult { who: string; beast: string; hours: number; tempHp: number; text: string }

/** the form's line for the text: "Wolf (AC 13, Speed 40 ft; Bite +4 (2d4+2 piercing))" */
const describe = (name: string, b: Beast) =>
  `${name} (AC ${b.ac}, Speed ${Object.entries(b.speed).map(([k, v]) => (k === "walk" ? `${v} ft` : `${k} ${v} ft`)).join(", ")}; ` +
  `${b.attacks.map((a) => `${a.name} ${sgn(a.toHit)} (${a.damage.map((d) => `${d.dice} ${d.type}`).join(" plus ")})`).join(", ")}${b.multi ? `; Multiattack: ${b.multi} attacks` : ""})`;

/** who takes the Beast form beast (any case, from BEASTS): a use, temporary HP equal to its Druid level (not stacking: the higher stays), the Beast's AC,
 * attacks, size, STR, DEX and CON in place of its own until it ends. Another form replaces the first (and spends another use). Refused when who has no
 * `wild`, can't act, is below Druid level 2, has no uses left, or the Beast is over the level's CR or has a Fly Speed before level 8 */
export function resolveWildShape(scene: Scene, input: WildShapeInput): Outcome<WildShapeResult> {
  const s = structuredClone(scene), c = find(s, input.who);
  if (!c) return { error: `No combatant "${input.who}". In the scene: ${names(s)}.` };
  if (!c.wild) return { error: `${c.name} has no Wild Shape in the scene (wild: its Druid level and uses).` };
  const level = c.wild.level, stuck = cantAct(c);
  if (stuck) return { error: `${c.name} is ${title(stuck)}: it can't act.` };
  if (c.hp <= 0) return { error: `${c.name} is at 0 HP.` };
  if (level < 2) return { error: "Wild Shape starts at Druid level 2." };
  const max = level >= 8 ? 1 : level >= 4 ? 0.5 : 0.25, fits = (b: Beast) => b.cr <= max && (level >= 8 || !b.speed.fly);
  const list = `at Druid level ${level}, one of ${Object.keys(BEASTS).filter((k) => fits(BEASTS[k]!)).join(", ")}`;
  const name = Object.keys(BEASTS).find((k) => k.toLowerCase() === input.beast.trim().toLowerCase()), b = name ? BEASTS[name]! : undefined;
  if (!b) return { error: `"${input.beast.slice(0, 40)}" isn't an SRD Beast this tool knows: ${list}.` };
  if (!fits(b)) return { error: `${name} ${b.cr > max ? `is CR ${frac(b.cr)}, above CR ${frac(max)}` : "has a Fly Speed (Druid level 8)"}: ${list}.` };
  if (c.wild.left < 1) return { error: `${c.name} has no Wild Shape uses left (a Short Rest gives one back, a Long Rest all).` };
  const taken = takeBonus(s, c, "Wild Shape");
  if (taken) return taken;
  const left = endLasting(s,(l) => l.on === c.id && !!l.was).trim(); // a new form replaces the old
  c.wild.left -= 1;
  const was: NonNullable<Lasting["was"]> = { ac: c.ac, size: c.size, attacks: c.attacks, attacksPerAction: c.attacksPerAction, saves: c.saves, checks: c.checks, recharge: c.recharge, traits: c.traits };
  // Beast Spells (Druid 18): its own spell attacks stay with the Beast's (was holds the whole list, which comes back when the form ends)
  Object.assign(c, { ac: b.ac, size: b.size, attacks: [...structuredClone(b.attacks), ...(level >= 18 ? (was.attacks ?? []).filter((a) => a.spell) : [])] });
  if (b.recharge) c.recharge = structuredClone(b.recharge); else delete c.recharge;
  if (b.traits) c.traits = [...new Set([...(c.traits ?? []), ...b.traits])]; // (C22) the Beast's traits join its own (it keeps its features)
  if (b.multi) c.attacksPerAction = b.multi; else if (c.attacksPerAction !== undefined) c.attacksPerAction = 1; // a counted Druid stays counted (economy.ts)
  c.saves = { ...c.saves };
  c.checks = { ...c.checks };
  for (const k of MOD) { c.saves[k] = Math.max(c.saves[k] ?? -99, b.saves?.[k] ?? b[k]); c.checks[k] = b[k]; }
  c.tempHp = Math.max(c.tempHp ?? 0, level);
  const hours = Math.floor(level / 2);
  // Beast Spells (Druid 18): it can cast in the form. ponytail: not a spell with a costly or consumed Material component, which is the app's to
  // refuse (components are); a `costly` flag on a spell's table entry would let the tool
  const casts = level >= 18;
  s.lasting = [...(s.lasting ?? []), { name: "Wild Shape", by: c.id, on: c.id, ...(casts ? {} : { noSpells: true as const }), left: hours * 600 - 1, was: structuredClone(was) }];
  const text = `${left ? left + " " : ""}${c.name} takes the form of a ${describe(name!, b)} for up to ${hours} hour${hours > 1 ? "s" : ""}: ${c.tempHp} temporary HP, ${casts ? "spells allowed (Beast Spells; not one with a costly or consumed Material component)" : "no spells (Concentration holds)"}, ` +
    `its own HP, Hit Point Dice and class features kept. It ends when ${c.name} can't act, drops to 0 HP or dies, sleeps (a Long Rest), its hours run out, or with end. ${c.wild.left} use${c.wild.left === 1 ? "" : "s"} left.`;
  return { scene: s, result: { who: c.name, beast: name!, hours, tempHp: c.tempHp, text } };
}

/** c's uses back for a rest (mutates s): a Short Rest one use, a Long Rest all; a Long Rest's sleep ends its Wild Shape (a Short Rest's hour
 * ends it only when its hours run out: rest-ends.ts). text, "" when it has none */
export function restWild(s: Scene, c: Combatant, kind: "short" | "long"): string {
  if (!c.wild) return "";
  const ended = kind === "long" ? endLasting(s, (l) => l.on === c.id && !!l.was && !l.form).trim() : "", max = wildUses(c.wild.level), was = c.wild.left;
  c.wild.left = Math.min(max, kind === "long" ? max : was + 1);
  return `${ended ? ended + " " : ""}${c.wild.left > was ? `Wild Shape: ${c.wild.left} of ${max} uses.` : ""}`.trim();
}
