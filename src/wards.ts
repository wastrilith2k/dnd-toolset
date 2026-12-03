// Wards that turn an attack aside or share its damage (2024): Mirror Image's duplicates, Sanctuary's save for whoever targets the warded creature,
// and Warding Bond's damage shared with its caster. Each is an effect cast through effect (lasting.ts EFFECTS); attack, save, damage and land call
// in here. Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under
// CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
import { roll } from "./dice.ts";
import type { Rng } from "./dice.ts";
import { has } from "./conditions.ts";
import { bearing, endLasting } from "./lasting.ts";
import { saveThrow } from "./saves.ts";
import type { Thrown } from "./saves.ts";
import { land } from "./scene.ts";
import type { Combatant, Lasting, Scene } from "./types.ts";

export const BOND = "Warding Bond";
/** a Warding Bond the tool cast: its Resistance to all damage is what makes every hop of a chain of bonds halve (a same-named custom effect isn't one) */
const isBond = (l: Lasting) => l.name === BOND && !!l.mods?.resist?.includes("all");
const nameOf = (s: Scene, id: string) => s.combatants.find((c) => c.id === id)?.name ?? id;

/** Mirror Image, once by has hit on with an attack roll (mutates s): a d6 for each duplicate left, and on any 3 or higher a duplicate is hit
 * instead and destroyed (left: how many remain; the last one gone ends the spell). undefined: on has no duplicates, or by is unaffected (Blinded,
 * Blindsight, Truesight). ponytail: it is rolled before a hit is held, so the target can't cast Shield first to spare a duplicate (roll it in
 * react when an app asks for the choice); Blindsight and Truesight are traits, their range the app's */
export function mirrored(s: Scene, by: Combatant, on: Combatant, rng: Rng): { d6: number[]; left?: number; text: string } | undefined {
  const l = bearing(s, on).find((x) => x.images);
  if (!l || has(by.conditions, "blinded") || has(by.traits, "blindsight") || has(by.traits, "truesight")) return undefined;
  const d6 = Array.from({ length: l.images! }, () => roll("1d6", rng).total), rolled = `${l.name}: ${d6.join(", ")} on the d6${d6.length > 1 ? "s" : ""}`;
  if (!d6.some((x) => x >= 3)) return { d6, text: ` ${rolled}, no duplicate is hit.` };
  const left = (l.images = l.images! - 1);
  const over = left ? "" : ` ${l.name} ends on ${on.name}.${endLasting(s, (x) => x === l)}`;
  return { d6, left, text: ` ${rolled}, a duplicate is hit instead of ${on.name} and is destroyed (${left} left).${over}` };
}

/** Sanctuary on on, when by targets it with an attack roll or a damaging spell (mutates s: the save's own bookkeeping): by's WIS save against the
 * ward's DC. undefined: on isn't warded (or wards itself against itself). ponytail: the save is the tool's roll (no player's own d20, no Heroic
 * or Bardic die, no Indomitable, as for every save the library rolls by itself), Legendary Resistance is never spent on it, and of two
 * Sanctuaries on one creature the first is asked, not the higher DC */
export function sanctuary(s: Scene, by: Combatant, on: Combatant, rng: Rng): { saved: boolean; text: string } | undefined {
  const l = by === on ? undefined : bearing(s, on).find((x) => x.sanctuary !== undefined);
  if (!l) return undefined;
  const t = saveThrow(s, by, "wis", l.sanctuary!, rng, { spell: true, keep: true }) as Thrown; // no player's faces: never an error
  return { saved: t.saved, text: `${l.name}: ${t.text}.` };
}

/** Sanctuary ended on c, which dealt damage (mutates s): text. Its attack roll and its spells end it through reveal (attackEnds).
 * ponytail: "deals damage" is save and damage with by; a retaliation (Fire Shield) and a Warding Bond's share don't count (a dealer on land would) */
export function unward(s: Scene, c: Combatant): string {
  const gone = (s.lasting ?? []).filter((l) => l.on === c.id && l.sanctuary !== undefined);
  return gone.map((l) => ` ${l.name} ends on ${c.name}.`).join("") + endLasting(s, (l) => gone.includes(l));
}

const unbind = (s: Scene, gone: Lasting[], why: string) => gone.map((l) => ` ${BOND} ends on ${nameOf(s, l.on)}${why}.`).join("") + endLasting(s, (l) => gone.includes(l));

/** Warding Bond cast again on ons (mutates s): every bond one of them is in, as caster or as warded creature, ends. text */
export const rebond = (s: Scene, ons: Combatant[]): string => unbind(s, (s.lasting ?? []).filter((l) => l.name === BOND && ons.some((o) => o.id === l.by || o.id === l.on)), " (cast again)");

/** the Warding Bonds c cast end (mutates s): it dropped to 0 HP, or died. text */
export const unbond = (s: Scene, c: Combatant): string => unbind(s, (s.lasting ?? []).filter((l) => l.name === BOND && l.by === c.id), "");

/** Warding Bond, last in land (mutates s): on took dealt damage (after its defenses, the bond's Resistance among them; what its Temporary HP
 * absorbed is still damage taken), so its bond's caster takes the same amount, with no type (the caster's own Resistance to the damage's type
 * doesn't apply; one that is itself warded resists all damage), through land: its Temporary HP, 0 HP rules and concentration save. A chain of
 * bonds passes it on, halved at each warded link, and a loop ends at a share of 0. dropped: on fell to 0 HP, which ends the bonds it cast.
 * ponytail: the 60 feet are the caller's (end it when they are further apart); its hour is 600 of the caster's turn starts */
// ponytail: a bond that ends partway through one call (its caster drops to a Fireball before the warded creature's own damage lands) leaves
// the later damage unresisted and unshared, so the result follows the order of targets: landing a call's damage together would fix it
export function bonded(s: Scene, on: Combatant, dealt: number, dropped: boolean, rng: Rng): string {
  const text = dropped ? unbond(s, on) : "";
  const l = dealt > 0 ? (s.lasting ?? []).find((x) => isBond(x) && x.on === on.id && x.by !== on.id) : undefined, caster = l && s.combatants.find((c) => c.id === l.by);
  if (!l) return text;
  if (!caster || caster.dead || caster.hp <= 0) return text + unbind(s, [l], ""); // (a scene an app built: the spell ended when its caster dropped)
  const hit = land(s, caster, [{ amount: dealt, type: "" }], rng);
  return `${text} ${BOND}: ${caster.name} takes the same ${dealt}. ${hit.text}`;
}
