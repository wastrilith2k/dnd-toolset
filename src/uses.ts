// Limited-use features (2024): a class feature's uses, a pool (Lay on Hands), a monster's X/Day. Tracked for the entries a combatant lists in
// `uses`; any other feature is the app's. Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC
// (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
import { ownRow } from "./conditions.ts";
import type { Combatant } from "./types.ts";

const key = (x: string) => x.trim().toLowerCase().replace(/’/g, "'");

/** c's tracked uses of name, any case */
export const usesOf = (c: Combatant, name: string) => c.uses?.find((u) => key(u.name) === key(name));

/** an ability that is an attack and a save (a Gore and its knockdown) costs one use: this half of by's ability name (mutates by). "paid": its other
 * half, still unmatched, paid already; else the use is spent now (when listed) and this half waits for the other until the next turn starts */
export function spendHalf(c: Combatant, name: string, half: "attack" | "save"): { error: string } | { text: string; paid?: true } {
  if (!usesOf(c, name) || OWN_TOOL.includes(key(name))) return { text: "" };
  const at = (c.halves ?? []).findIndex((h) => h.name === key(name) && h.from !== half);
  if (at >= 0) {
    c.halves!.splice(at, 1);
    if (!c.halves!.length) delete c.halves;
    return { text: "", paid: true };
  }
  const spent = spendUse(c, name);
  if (!("error" in spent)) c.halves = [...(c.halves ?? []), { name: key(name), from: half }];
  return spent;
}

/** the features spent by their own tool only: a free-text source or an attack of the same name never spends them */
const OWN_TOOL = ["rage", "action surge", "second wind", "lay on hands", "channel divinity", "bardic inspiration", "sorcerous restoration"];

/** a monster's or item's ability named by free text (a save's or heal's source, an attack's name): its uses spent, if c lists it and it isn't one
 * of the features with their own tool */
export const spendAbility = (c: Combatant, name: string): { error: string } | { text: string } => (OWN_TOOL.includes(key(name)) ? { text: "" } : spendUse(c, name));

/** n uses of name spent (mutates c). Nothing ("") when c doesn't list it. text: " Rage: 1 of 2 left." */
export function spendUse(c: Combatant, name: string, n = 1): { error: string } | { text: string } {
  const u = usesOf(c, name);
  if (!u) return { text: "" };
  if (u.away) return { error: `${c.name} is in another form: ${u.name} is its true form's (the spell replaced its game statistics), not this form's.` };
  if (u.left < n) return { error: `${c.name} has ${u.left} of ${u.max} ${u.name} left${n > 1 ? `, not ${n}` : ""} (a rest brings it back).` };
  u.left -= n;
  return { text: ` ${u.name}: ${u.left} of ${u.max} left.` };
}

/** what a Short Rest returns of a feature when its uses entry leaves back out, by the feature's own text: one expended use (Rage, Second Wind,
 * Channel Divinity) or all (Action Surge, Stroke of Luck, Adrenaline Rush). A set back wins. ponytail: by name, the SRD's class and species
 * features; another feature's entry says its own back */
const BACK: Record<string, "short" | "short-one"> = { "rage": "short-one", "second wind": "short-one", "channel divinity": "short-one", "action surge": "short", "stroke of luck": "short", "adrenaline rush": "short" };

/** c's uses back for a rest (mutates c), by each entry's back: "long" (unset): all on a Long Rest; "short": all on either; "short-one": one on a
 * Short Rest, all on a Long Rest. Then Sorcerous Restoration on a Short Rest, when listed with a use: Sorcery Points back, up to half the maximum.
 * text: what came back, "" for nothing */
export function restUses(c: Combatant, kind: "short" | "long"): string {
  const back: string[] = [];
  for (const u of c.uses ?? []) {
    // (C21) an entry with no back, named for a feature whose own text says what a Short Rest returns, gets that
    const by = u.back ?? ownRow(BACK, key(u.name)) ?? (key(u.name) === "bardic inspiration" && c.traits?.some((t) => key(t) === "font of inspiration") ? "short" : undefined);
    const now = kind === "long" || by === "short" ? u.max : by === "short-one" ? Math.min(u.max, u.left + 1) : u.left;
    if (now > u.left) { u.left = now; back.push(`${u.name} ${u.left}/${u.max}`); }
  }
  let text = back.length ? `${c.name}'s uses: ${back.join(", ")}.` : "";
  const restore = usesOf(c, "Sorcerous Restoration"), s = c.sorcery;
  if (kind === "short" && restore && restore.left > 0 && s && s.left < s.max) {
    const got = Math.min(Math.floor(s.max / 2), s.max - s.left);
    s.left += got;
    restore.left -= 1;
    text += `${text ? " " : ""}Sorcerous Restoration: ${c.name} regains ${got} Sorcery Points (${s.left}/${s.max}).`;
  }
  return text;
}

/** one of c's Legendary Resistance or Indomitable uses spent (mutates c), the most it has held kept for a Long Rest (rest.ts): a level gained
 * raises it */
export function spendCounter(c: Combatant, k: "legendary" | "indomitable"): number {
  c[`${k}Max`] = Math.max(c[`${k}Max`] ?? 0, c[k]!);
  return (c[k] = c[k]! - 1);
}
