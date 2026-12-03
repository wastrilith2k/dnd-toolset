// A Sorcerer's Metamagic: the Sorcery Points a cast spends, which options stack, and the dice they reroll. Ported from obvious_mimic_runner
// src/play/arcane.ts. Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd),
// licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
import { rollPart } from "./dice.ts";
import type { Rng } from "./dice.ts";
import type { Combatant, Scene, Turn } from "./types.ts";

/** an option's Sorcery Point cost */
const COST: Record<string, number> = {
  careful: 1, distant: 1, empowered: 1, extended: 1, heightened: 2, quickened: 2, seeking: 1, subtle: 1, transmuted: 1, twinned: 1,
};
export const METAMAGIC = Object.keys(COST);
/** the options that join another on the same spell */
export const FREE = ["empowered", "seeking"];
/** an option's name as the table keys it: "Empowered Spell" → "empowered" */
export const metaName = (x: string) => x.trim().toLowerCase().replace(/\s+spell$/, "");
export type MetaWhere = "save" | "attack" | "effect";
const WHERE: Record<MetaWhere, string[]> = {
  save: ["careful", "distant", "empowered", "extended", "heightened", "quickened", "subtle", "transmuted", "twinned"],
  attack: ["distant", "empowered", "extended", "quickened", "seeking", "subtle", "transmuted"], // no attack spell gains a creature from a higher slot: none is Twinned
  effect: ["careful", "distant", "extended", "heightened", "quickened", "subtle", "twinned"], // careful and heightened: a save spells only (lasting.ts)
};
/** Transmuted Spell's damage types */
export const TRANSMUTE = ["acid", "cold", "fire", "lightning", "poison", "thunder"];
const title = (k: string) => `${k[0]!.toUpperCase()}${k.slice(1)} Spell`;

export interface Meta {
  /** the options asked for, lower case */
  names: string[];
  has: (k: string) => boolean;
  /** options whose points are paid later, when they take effect (Empowered on a hit, Seeking on a miss): payMeta */
  late: string[];
  /** Empowered's and Careful's count: CHA modifier, at least 1 */
  cha: number;
  text: string;
  /** the option Arcane Apotheosis made free */
  freed?: string;
}

const innate = (s: Scene, by: Combatant, trait: string) => !!by.traits?.some((t) => t.trim().toLowerCase() === trait) && (s.lasting ?? []).some((l) => l.on === by.id && l.name === "Innate Sorcery");
/** Sorcery Incarnate while Innate Sorcery is active */
export const incarnate = (s: Scene, by: Combatant) => innate(s, by, "sorcery incarnate");

/** Arcane Apotheosis (Sorcerer 20): while Innate Sorcery is active, one Metamagic option on each of by's turns costs no Sorcery Points. The turn
 * it can still be used on (spendMeta's freeOn), or undefined. ponytail: only on a turn that is already by's (a fallback turn its spell would
 * start pays); and a freed Seeking or Empowered that never takes effect still uses the turn's free option: set the flag where payMeta is called */
export const apotheosis = (s: Scene, by: Combatant): Turn | undefined =>
  innate(s, by, "arcane apotheosis") && s.turn?.actor === by.id && !s.turn.apotheosis ? s.turn : undefined;

/** by's Metamagic on a cast (mutates by: its Sorcery Points spent). where: the tool it's on; damage: the spell deals damage (Empowered and Transmuted need it); types: its damage types (Transmuted needs one of the six that
 * isn't the new type); transmute: Transmuted's new damage type; grows: false when a higher-level slot gives the spell no further creature (Twinned refuses it);
 * late: Empowered's and Seeking's points are paid when they take effect (an attack: a hit, a miss), but must be there now */
export function spendMeta(by: Combatant, asked: string[] | undefined, where: MetaWhere, o: { damage?: boolean; transmute?: string; types?: string[]; grows?: boolean; late?: boolean; /** Sorcery Incarnate: two options */ two?: boolean; /** Arcane Apotheosis: the costliest option is free, and this turn is marked (mutated) */ freeOn?: Turn } = {}): Meta | { error: string } | undefined {
  const names = [...new Set((asked ?? []).map((x) => x.trim().toLowerCase().replace(/\s+spell$/, "")).filter(Boolean))];
  if (!names.length) return o.transmute ? { error: "transmute names Transmuted Spell's new damage type: ask for the transmuted option in metamagic." } : undefined;
  const odd = names.find((k) => !(k in COST));
  if (odd) return { error: `No Metamagic option "${odd.slice(0, 30)}": ${METAMAGIC.map(title).join(", ")}.` };
  const wrong = names.find((k) => !WHERE[where].includes(k));
  if (wrong) return { error: `${title(wrong)} doesn't go on ${where === "save" ? "a save" : where === "attack" ? "an attack" : "an effect"}: ${WHERE[where].map(title).join(", ")}.` };
  if (names.filter((k) => !FREE.includes(k)).length > (o.two ? 2 : 1)) return { error: `${o.two ? "Two Metamagic options" : "One Metamagic option"} per spell (Empowered Spell and Seeking Spell can join).` };
  const known = (by.metamagic ?? []).map((x) => x.trim().toLowerCase().replace(/\s+spell$/, ""));
  const unknown = names.find((k) => !known.includes(k));
  if (unknown) return { error: `${by.name} doesn't know ${title(unknown)}${known.length ? `: its Metamagic is ${known.map(title).join(", ")}` : " (it has no Metamagic)"}.` };
  if (!by.sorcery) return { error: `${by.name} has no Sorcery Points in the scene (sorcery).` };
  if (names.includes("empowered") && !o.damage) return { error: "Empowered Spell rerolls damage dice: this spell deals none." };
  if (names.includes("transmuted") && !o.damage) return { error: "Transmuted Spell changes a damage type: this spell deals none." };
  if (names.includes("transmuted") && !TRANSMUTE.includes(o.transmute?.trim().toLowerCase() ?? "")) return { error: `Transmuted Spell needs transmute: ${TRANSMUTE.join(", ")}.` };
  if (o.transmute && !names.includes("transmuted")) return { error: "transmute goes with the transmuted option." };
  const to = o.transmute?.trim().toLowerCase();
  if (names.includes("transmuted") && o.types && !o.types.some((t) => TRANSMUTE.includes(t.trim().toLowerCase()) && t.trim().toLowerCase() !== to)) return { error: `Transmuted Spell changes one of ${TRANSMUTE.join(", ")} damage to another: this spell has none to change into ${to}.` };
  if (names.includes("twinned") && o.grows === false) return { error: "Twinned Spell is for a spell that a higher-level slot lets target one more creature (Hold Person, Bless, Chain Lightning)." };
  const later = o.late ? names.filter((k) => FREE.includes(k)) : [];
  // Arcane Apotheosis: the costliest option asked (a tie goes to one paid up front, then to Empowered over Seeking: a hit is the likelier) costs nothing, once a turn
  const freed = o.freeOn ? [...names].sort((a, b) => COST[b]! - COST[a]! || Number(later.includes(a)) - Number(later.includes(b)) || Number(b === "empowered") - Number(a === "empowered"))[0] : undefined;
  const paying = names.filter((k) => k !== freed), cost = paying.reduce((n, k) => n + COST[k]!, 0);
  if (by.sorcery.left < cost) return { error: `${paying.map(title).join(" and ")} cost${paying.length > 1 ? "" : "s"} ${cost} Sorcery Point${cost === 1 ? "" : "s"}: ${by.name} has ${by.sorcery.left} of ${by.sorcery.max} (a Long Rest brings them back).` };
  const late = later.filter((k) => k !== freed), now = cost - late.length; // each late option costs 1
  by.sorcery.left -= now;
  if (freed) o.freeOn!.apotheosis = true;
  const text = [now ? `${paying.filter((k) => !late.includes(k)).map(title).join(" and ")}: ${now} Sorcery Point${now === 1 ? "" : "s"} spent, ${by.sorcery.left} left.` : "", freed ? `${title(freed)}: free (Arcane Apotheosis).` : ""].filter(Boolean).join(" ");
  return { names, late, has: (k) => names.includes(k), cha: Math.max(1, by.checks?.cha ?? 0), text, ...(freed ? { freed } : {}) };
}

/** a late option's point (mutates by): Seeking Spell once the attack missed, Empowered Spell once it hit. It was checked up front */
export function payMeta(by: Combatant, k: "seeking" | "empowered"): string {
  by.sorcery!.left -= 1;
  return `${title(k)}: 1 Sorcery Point spent, ${by.sorcery!.left} left`;
}

/** a damage type through Transmuted Spell: one of the six becomes to */
export const transmuted = (type: string, to: string | undefined) => (to && TRANSMUTE.includes(type.trim().toLowerCase()) ? to.trim().toLowerCase() : type);

/** each damage expression rolled, then Empowered Spell's n dice rerolled across all of them (lowest first; only a die under its average, which a
 * reroll that must stand can only improve; positive dice groups only; only[i] false: part i's dice stay, a Hex's die isn't the spell's). Without n it's rollPart for each. text: the roll, with the rerolls shown */
export function rollEmpowered(exprs: string[], rng: Rng, n = 0, only?: boolean[]): { total: number; text: string; dice: number[] }[] {
  const rolls = exprs.map((e) => {
    const r: { total: number; text: string; dice?: number[] } = rollPart(e, rng), groups = [...e.matchAll(/([+-]?)\s*(\d*)d(\d+)/gi)].flatMap((m) => Array.from({ length: Number(m[2] || 1) }, () => ({ plus: m[1] !== "-", sides: Number(m[3]) })));
    return { r, dice: [...(r.dice ?? [])], groups, swapped: [] as string[] };
  });
  if (n > 0) {
    const pool = rolls.flatMap((x, p) => x.dice.map((face, i) => ({ p, i, face, sides: x.groups[i]?.sides ?? 0, plus: x.groups[i]?.plus ?? false })))
      .filter((d) => only?.[d.p] !== false && d.plus && d.sides > 1 && d.face * 2 < d.sides + 1).sort((a, b) => a.face - b.face).slice(0, n);
    for (const d of pool) {
      const now = Math.floor(rng() * d.sides) + 1, x = rolls[d.p]!;
      x.r = { ...x.r, total: x.r.total + now - d.face };
      x.dice[d.i] = now;
      x.swapped.push(`${d.face}→${now}`);
    }
  }
  return rolls.map((x) => ({ total: x.r.total, text: x.swapped.length ? `${x.r.text}; Empowered: ${x.swapped.join(", ")} = ${x.r.total}` : x.r.text, dice: x.dice }));
}

/** Heroic Inspiration on a damage die: the lowest die of the first n of rolls (positive dice, in exprs) rolled again, the new roll standing. Returns
 * the rolls with it changed, and what was done */
export function rerollLowest(exprs: string[], rolls: { total: number; text: string; dice: number[] }[], rng: Rng, n: number): { rolls: { total: number; text: string; dice: number[] }[]; text: string; declined?: true } {
  const floorOf = (p: number) => Number(/min(\d+)/i.exec(exprs[p] ?? "")?.[1] ?? 0); // Great Weapon Fighting's 2d6min3
  const pool = exprs.slice(0, n).flatMap((e, p) => {
    const groups = [...e.matchAll(/([+-]?)\s*(\d*)d(\d+)/gi)].flatMap((m) => Array.from({ length: Number(m[2] || 1) }, () => ({ plus: m[1] !== "-", sides: Number(m[3]) })));
    return (rolls[p]?.dice ?? []).map((face, i) => ({ p, i, face, sides: groups[i]?.sides ?? 0, plus: groups[i]?.plus ?? false }));
  }).filter((d) => d.plus && d.sides > 1).sort((a, b) => Math.max(a.face, floorOf(a.p)) - Math.max(b.face, floorOf(b.p)));
  const low = pool[0];
  if (!low) return { rolls, text: "" };
  // a die at or above its average can't be improved: Heroic Inspiration isn't spent
  if (Math.max(low.face, floorOf(low.p)) * 2 >= low.sides + 1) return { rolls, text: "", declined: true };
  const now = Math.floor(rng() * low.sides) + 1, out = rolls.map((r) => ({ ...r, dice: [...r.dice] }));
  out[low.p]!.total += Math.max(now, floorOf(low.p)) - Math.max(low.face, floorOf(low.p));
  out[low.p]!.dice[low.i] = now;
  out[low.p]!.text += `; Heroic Inspiration: ${low.face}→${now} = ${out[low.p]!.total}`;
  return { rolls: out, text: `Heroic Inspiration rerolls the ${low.face}: ${now}.` };
}
