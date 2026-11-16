// A Sorcerer's Metamagic: the Sorcery Points a cast spends, which options stack, and the dice they reroll. Ported from obvious_mimic_runner
// src/play/arcane.ts. Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd),
// licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
import { rollPart } from "./dice.ts";
import type { Rng } from "./dice.ts";
import type { Combatant } from "./types.ts";

/** an option's Sorcery Point cost: "level": the spell's level, at least 1 (Twinned) */
const COST: Record<string, number | "level"> = {
  careful: 1, distant: 1, empowered: 1, extended: 1, heightened: 2, quickened: 2, seeking: 1, subtle: 1, transmuted: 1, twinned: "level",
};
export const METAMAGIC = Object.keys(COST);
/** the options that join another on the same spell */
const FREE = ["empowered", "seeking"];
export type MetaWhere = "save" | "attack" | "effect";
const WHERE: Record<MetaWhere, string[]> = {
  save: ["careful", "distant", "empowered", "extended", "heightened", "quickened", "subtle", "transmuted", "twinned"],
  attack: ["distant", "empowered", "extended", "quickened", "seeking", "subtle", "transmuted", "twinned"],
  effect: ["distant", "extended", "quickened", "subtle", "twinned"],
};
/** Transmuted Spell's damage types */
export const TRANSMUTE = ["acid", "cold", "fire", "lightning", "poison", "thunder"];
const title = (k: string) => `${k[0]!.toUpperCase()}${k.slice(1)} Spell`;

export interface Meta {
  /** the options asked for, lower case */
  names: string[];
  /** Seeking Spell: its point is spent when the attack misses (seek()), not now */
  seeking: boolean;
  has: (k: string) => boolean;
  /** Empowered's and Careful's count: CHA modifier, at least 1 */
  cha: number;
  text: string;
}

/** by's Metamagic on a cast (mutates by: its Sorcery Points spent, Seeking's later). where: the tool it's on; level: the spell's slot level (Twinned's
 * cost; a cantrip 0); damage: the spell deals damage (Empowered and Transmuted need it); transmute: Transmuted's new damage type */
export function spendMeta(by: Combatant, asked: string[] | undefined, where: MetaWhere, o: { level?: number; damage?: boolean; transmute?: string } = {}): Meta | { error: string } | undefined {
  const names = [...new Set((asked ?? []).map((x) => x.trim().toLowerCase().replace(/\s+spell$/, "")).filter(Boolean))];
  if (!names.length) return o.transmute ? { error: "transmute names Transmuted Spell's new damage type: ask for the transmuted option in metamagic." } : undefined;
  const odd = names.find((k) => !(k in COST));
  if (odd) return { error: `No Metamagic option "${odd.slice(0, 30)}": ${METAMAGIC.map(title).join(", ")}.` };
  const wrong = names.find((k) => !WHERE[where].includes(k));
  if (wrong) return { error: `${title(wrong)} doesn't go on ${where === "save" ? "a save" : where === "attack" ? "an attack" : "an effect"}: ${WHERE[where].map(title).join(", ")}.` };
  if (names.filter((k) => !FREE.includes(k)).length > 1) return { error: "One Metamagic option per spell (Empowered Spell and Seeking Spell can join another)." };
  const known = (by.metamagic ?? []).map((x) => x.trim().toLowerCase().replace(/\s+spell$/, ""));
  const unknown = names.find((k) => !known.includes(k));
  if (unknown) return { error: `${by.name} doesn't know ${title(unknown)}${known.length ? `: its Metamagic is ${known.map(title).join(", ")}` : " (it has no Metamagic)"}.` };
  if (!by.sorcery) return { error: `${by.name} has no Sorcery Points in the scene (sorcery).` };
  if (names.includes("empowered") && !o.damage) return { error: "Empowered Spell rerolls damage dice: this spell deals none." };
  if (names.includes("transmuted") && !o.damage) return { error: "Transmuted Spell changes a damage type: this spell deals none." };
  if (names.includes("transmuted") && !TRANSMUTE.includes(o.transmute?.trim().toLowerCase() ?? "")) return { error: `Transmuted Spell needs transmute: ${TRANSMUTE.join(", ")}.` };
  if (o.transmute && !names.includes("transmuted")) return { error: "transmute goes with the transmuted option." };
  const cost = names.reduce((n, k) => n + (COST[k] === "level" ? Math.max(1, o.level ?? 0) : (COST[k] as number)), 0);
  if (by.sorcery.left < cost) return { error: `${names.map(title).join(" and ")} cost${names.length > 1 ? "" : "s"} ${cost} Sorcery Point${cost === 1 ? "" : "s"}: ${by.name} has ${by.sorcery.left} of ${by.sorcery.max} (a Long Rest brings them back).` };
  const now = names.includes("seeking") ? cost - 1 : cost; // Seeking is paid on a miss
  by.sorcery.left -= now;
  const text = `${names.map(title).join(" and ")}${now ? `: ${now} Sorcery Point${now === 1 ? "" : "s"} spent, ${by.sorcery.left} left` : ""}.`;
  return { names, seeking: names.includes("seeking"), has: (k) => names.includes(k), cha: Math.max(1, by.checks?.cha ?? 0), text };
}

/** Seeking Spell's point, once the attack missed (mutates by): false when there's none left (checked up front: it can't happen) */
export function seek(by: Combatant): string {
  by.sorcery!.left -= 1;
  return `Seeking Spell: 1 Sorcery Point spent, ${by.sorcery!.left} left`;
}

/** a damage type through Transmuted Spell: one of the six becomes to */
export const transmuted = (type: string, to: string | undefined) => (to && TRANSMUTE.includes(type.trim().toLowerCase()) ? to.trim().toLowerCase() : type);

/** each damage expression rolled, then Empowered Spell's n dice rerolled across all of them (lowest first; only a die under its average, which a
 * reroll that must stand can only improve; positive dice groups only). Without n it's rollPart for each. text: the roll, with the rerolls shown */
export function rollEmpowered(exprs: string[], rng: Rng, n = 0): { total: number; text: string }[] {
  const rolls = exprs.map((e) => {
    const r: { total: number; text: string; dice?: number[] } = rollPart(e, rng), groups = [...e.matchAll(/([+-]?)\s*(\d*)d(\d+)/gi)].flatMap((m) => Array.from({ length: Number(m[2] || 1) }, () => ({ plus: m[1] !== "-", sides: Number(m[3]) })));
    return { r, dice: r.dice ?? [], groups, swapped: [] as string[] };
  });
  if (n > 0) {
    const pool = rolls.flatMap((x, p) => x.dice.map((face, i) => ({ p, i, face, sides: x.groups[i]?.sides ?? 0, plus: x.groups[i]?.plus ?? false })))
      .filter((d) => d.plus && d.sides > 1 && d.face * 2 < d.sides + 1).sort((a, b) => a.face - b.face).slice(0, n);
    for (const d of pool) {
      const now = Math.floor(rng() * d.sides) + 1, x = rolls[d.p]!;
      x.r = { ...x.r, total: x.r.total + now - d.face };
      x.swapped.push(`${d.face}→${now}`);
    }
  }
  return rolls.map((x) => ({ total: x.r.total, text: x.swapped.length ? `${x.r.text}; Empowered: ${x.swapped.join(", ")} = ${x.r.total}` : x.r.text }));
}
