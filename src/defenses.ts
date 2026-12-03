// Damage Resistance, Vulnerability and Immunity. Ported from obvious_mimic_runner src/play/defenses.ts. Rules paraphrased from the System
// Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0
// (https://creativecommons.org/licenses/by/4.0/legalcode).
import type { Combatant } from "./types.ts";

/** who takes the damage: its damage types (lower case) and its conditions */
export type Target = Pick<Combatant, "resist" | "vuln" | "immune" | "conditions">;
const PHYSICAL = ["bludgeoning", "piercing", "slashing"];

/** one damage type's amount on a target: Immunity makes it 0; else Resistance (the type, "all" (Warding Bond), or Petrified: all damage) halves it, rounding down,
 * then Vulnerability doubles it. Each counts once, however many sources. note: what applied ("resisted: fire"), or "". pierce: the dealer's
 * Bludgeoning, Piercing and Slashing damage ignores Resistance, whatever gives it (the Boon of Irresistible Offense); Immunity and Vulnerability stay */
export function adjust(amount: number, type: string, { resist, vuln, immune, conditions }: Target, pierce = false): { amount: number; note: string } {
  const t = type.trim().toLowerCase(), on = (l?: string[]) => !!t && !!l?.some((x) => x.toLowerCase() === t), n = Math.max(0, amount);
  if (on(immune)) return { amount: 0, note: `immune: ${t}` };
  const would = on(resist) || !!resist?.some((x) => x.toLowerCase() === "all") || !!conditions?.some((c) => c.toLowerCase() === "petrified"), skip = pierce && would && PHYSICAL.includes(t), res = would && !skip, vul = on(vuln);
  const why = [skip ? "Resistance ignored" : res ? "resisted" : "", vul ? "vulnerable" : ""].filter(Boolean).join(", ");
  return { amount: (res ? Math.floor(n / 2) : n) * (vul ? 2 : 1), note: why && `${why}: ${t || "untyped"}` };
}

/** damage parts (each its own type) on a target: halved first when asked (a successful save, Uncanny Dodge: the whole damage, rounding down,
 * so each part's floor and the lost halves back to the first odd parts), then each adjusted by its type. amount: what lands; halved: the
 * sum after halving; note: " (resisted: fire, radiant; immune: poison)", or "" when no defense applied */
export function hurt(parts: { amount: number; type: string }[], who: Target, halve = false, less?: Map<string, number>, pierce = false): { amount: number; halved: number; note: string } {
  const base = parts.map((p) => Math.max(0, p.amount)), sum = base.reduce((n, a) => n + a, 0);
  let back = halve ? Math.floor(sum / 2) - base.reduce((n, a) => n + Math.floor(a / 2), 0) : 0;
  const half = base.map((a) => (halve ? Math.floor(a / 2) + (a % 2 && back > 0 ? (back--, 1) : 0) : a));
  // less: a flat reduction by type (the Resistance cantrip): an adjustment, so it comes off before Resistance and Vulnerability
  const r = half.map((a, i) => adjust(Math.max(0, a - (less?.get(parts[i]!.type.trim().toLowerCase()) ?? 0)), parts[i]!.type, who, pierce)), by = new Map<string, Set<string>>();
  for (const { note } of r) if (note) { const [k, t] = note.split(": ") as [string, string]; by.set(k, (by.get(k) ?? new Set()).add(t)); }
  return { amount: r.reduce((n, x) => n + x.amount, 0), halved: half.reduce((n, a) => n + a, 0), note: by.size ? ` (${[...by].map(([k, t]) => `${k}: ${[...t].join(", ")}`).join("; ")})` : "" };
}
