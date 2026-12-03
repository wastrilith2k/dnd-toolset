// Dice. Ported from obvious_mimic_runner src/play/dice.ts; every roll takes an Rng so a playtest can be seeded and replayed.
import type { Mode } from "./types.ts";

export type Rng = () => number;

/** mulberry32: a small seeded Rng, [0, 1) */
export function seeded(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** each dice group's count doubled, numbers kept ("2d6+1d4-1" → "4d6+2d4-1"): a critical hit's damage */
export const doubled = (expr: string) => expr.replace(/(\d*)d(\d+)/gi, (_, n: string, s: string) => `${(Number(n) || 1) * 2}d${s}`);

export interface RollResult {
  expression: string;
  total: number;
  dice: number[];
  kept: number[];
  modifier: number;
  mode: "normal" | "adv" | "dis";
  text: string;
}

// NdM (minN: its dice count as at least N), then any + or - dice groups and numbers ("1d4+1+2d6", "1d6+2+1", "1d20+5-1d4"), then adv/dis (the first group must be 1d20)
const RE = /^\s*(\d*)d(\d+)(?:min(\d+))?((?:\s*[+-]\s*(?:\d*d\d+(?:min\d+)?|\d+))*)\s*(adv|dis)?\s*$/i;

/** min: the first dice group's dice count as at least min, shown "1→3" (Great Weapon Fighting's 3 on a weapon's damage dice), or the expression's
 * "minN" on it (Reliable Talent's 1d20min10: the expression carries it, so a reroll keeps it); adv/dis floor the kept d20, "keep 6→10" */
export function roll(expression: string, rng: Rng = Math.random, min = 0): RollResult {
  const m = expression.length <= 200 ? RE.exec(expression) : null; // a model's runaway string never reaches the regex or the message
  if (!m) throw new Error(`Bad dice expression: ${expression.slice(0, 60)}`);
  const mode = (m[5]?.toLowerCase() ?? "normal") as RollResult["mode"];
  const groups = [{ sign: 1, count: m[1] ? Number(m[1]) : 1, sides: Number(m[2]), min: 0 }];
  min = Math.max(min, Number(m[3] ?? 0));
  let modifier = 0;
  for (const t of m[4]!.matchAll(/([+-])\s*(?:(\d*)d(\d+)(?:min(\d+))?|(\d+))/gi)) {
    const sign = t[1] === "-" ? -1 : 1;
    if (t[3]) groups.push({ sign, count: t[2] ? Number(t[2]) : 1, sides: Number(t[3]), min: Number(t[4] ?? 0) });
    else modifier += sign * Number(t[5]);
  }
  if (groups.some((g) => g.count < 1 || g.sides < 2 || g.sides > 1000) || groups.reduce((n, g) => n + g.count, 0) > 100 ||
    (mode !== "normal" && !(groups[0]!.count === 1 && groups[0]!.sides === 20))) {
    throw new Error(`Bad dice expression: ${expression}`);
  }
  // adv/dis on the leading d20 rolls two dice and keeps one
  const rolled = groups.map((g, i) => {
    const two = i === 0 && mode !== "normal", dice = Array.from({ length: two ? 2 : g.count }, () => Math.floor(rng() * g.sides) + 1);
    const keep = mode === "adv" ? Math.max(...dice) : Math.min(...dice), kept = two ? [Math.max(keep, min)] : dice.map((d) => Math.max(d, i ? g.min : min));
    return { ...g, dice, kept, shown: two ? `[${dice.join(", ")}] keep ${keep}${keep < min ? `→${min}` : ""}` : `[${dice.map((d, j) => (d === kept[j] ? d : `${d}→${kept[j]}`)).join(", ")}]` };
  });
  const total = rolled.reduce((a, r) => a + r.sign * r.kept.reduce((x, y) => x + y, 0), 0) + modifier;
  const sgn = (n: number, sp = "") => (n < 0 ? `${sp}-${sp}` : `${sp}+${sp}`);
  const notation = rolled.map((r, i) => `${i ? sgn(r.sign) : ""}${r.count}d${r.sides}`).join("") + (modifier ? `${sgn(modifier)}${Math.abs(modifier)}` : "");
  const shown = rolled.map((r, i) => `${i ? sgn(r.sign, " ") : ""}${r.shown}`).join("") + (modifier ? `${sgn(modifier, " ")}${Math.abs(modifier)}` : "");
  const text = `${notation}${mode === "normal" ? "" : " " + mode} = ${shown} = ${total}`;
  return { expression, total, dice: rolled.flatMap((r) => r.dice), kept: rolled.flatMap((r) => r.kept), modifier, mode, text };
}

const flat = /^\s*[+-]?\d+\s*$/;

/** a damage part's roll: dice through roll, a bare number ("1": an Unarmed Strike with STR 10) as itself */
export const rollPart = (dice: string, rng: Rng) => (flat.test(dice) ? { total: Number(dice), text: dice.trim() } : roll(dice, rng));

/** a d20 roll's expression: its bonus, any effects' dice ("+1d4": Bless) and its mode ("1d20+5+1d4 adv") */
export const d20Expr = (bonus: number, mode: Mode, dice = "") => `1d20${bonus < 0 ? bonus : `+${bonus}`}${dice}${mode === "advantage" ? " adv" : mode === "disadvantage" ? " dis" : ""}`;

/** the d20s a roll's result shows (its first one or two dice: the rest are effects' dice, Bless's d4) */
export const d20s = (r: RollResult) => r.dice.slice(0, r.mode === "normal" ? 1 : 2);

/** a player's own d20 faces for one roll in mode (what: "Tomas's attack roll"; note: the mode's sources), checked (each 1 to 20, two with
 * Advantage or Disadvantage, else one), as an Rng that deals them in the order rolled, then rng's (an effect's die, Bless's d4) */
export function playerFaces(d20: number[], mode: Mode, what: string, note = "", rng: Rng = Math.random): Rng | { error: string } {
  const bad = d20.find((f) => !Number.isInteger(f) || f < 1 || f > 20), need = mode === "normal" ? 1 : 2;
  if (bad !== undefined) return { error: `A d20 shows 1 to 20, not ${bad}.` };
  if (d20.length !== need) return { error: need === 1 ? `${what} is a straight roll (no Advantage or Disadvantage): one d20, not ${d20.length}.`
    : `${what} has ${mode === "advantage" ? "Advantage" : "Disadvantage"}${note && ` (${note})`}: it takes two d20s, the player's both.` };
  const faces = [...d20];
  return () => (faces.length ? (faces.shift()! - 0.5) / 20 : rng());
}

/** dice with n more of per (each slot level above the lowest), merged where they can be: ("2d8", "2d8", 1) → "4d8", ("70", "10", 2) → "90",
 * ("2d4+4", "5", 1) → "2d4+4+5" */
export function scale(dice: string, per: string | undefined, n: number): string {
  if (!per || n <= 0) return dice;
  if (/^\d+$/.test(dice) && /^\d+$/.test(per)) return `${Number(dice) + Number(per) * n}`;
  const a = /^(\d+)d(\d+)/.exec(dice), b = /^(\d+)d(\d+)$/.exec(per);
  if (a && b && a[2] === b[2]) return `${Number(a[1]) + Number(b[1]) * n}d${a[2]}${dice.slice(a[0].length)}`;
  return `${dice}+${b ? `${Number(b[1]) * n}d${b[2]}` : Number(per) * n}`;
}
