// A spell's form (2024): Polymorph, Animal Shapes, Shapechange and True Polymorph replace a creature's whole stat block with another's and give
// it back when they end. The four are rows of EFFECTS, cast with the effect tool (form: the form's name); this file is what they share: which
// Combatant keys are the creature's own (KEPT) and which are stat block, what each spell keeps on top (SHAPES), the swap (shift) and the swap
// back (unshift, from endLasting), transforming again, True Polymorph's "until dispelled", and the ends a form has beyond its Lasting's
// (afterHurt, restForms). "In a form" is one predicate for every form, Wild Shape's too: formOf. Rules paraphrased from the System Reference
// Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode):
// "The target's game statistics are replaced by the stat block of the chosen Beast, but the target retains its alignment, personality, creature
// type, Hit Points, and Hit Point Dice"; "The target gains a number of Temporary Hit Points equal to the Hit Points of the Beast form. These
// Temporary Hit Points vanish if any remain when the spell ends. The spell ends early on the target if it has no Temporary Hit Points left"
// (Polymorph); "any ongoing effects on you ... carry over from one form to the other. You revert to your true form if you die" (Shape-Shifting).
// ponytail, each with its ceiling and its upgrade:
// - one form at a time: a new form ends the old one (a Polymorph over a Wild Shape loses the Wild Shape); a stack of `was` would nest them.
// - the form's temporary HP replace the creature's without asking, and all its temporary HP go when the form ends (those gained in the form from
//   elsewhere too; Polymorph's "no Temporary Hit Points left" reads them all); a keepTemp input and a source on temporary HP would tell them apart.
// - "mind" copies the original's INT, WIS and CHA checks, saves and scores whole (the form's where the original has none in the scene); "proficiencies"
//   (Shapechange) aren't rebuilt: skills and STR, DEX and CON saves are the form's, and "casting" is its slots and spell attacks only (Sorcery Points
//   and X/Day spells in uses aren't kept); rebuilding from scores and proficiency lists would.
// - anatomy, speech, melded gear, "seen the creature", the components: the app's. Concentration's hour isn't counted; permanent is the caller's
//   word that it passed; "on later turns" isn't checked. Leaving Animal Shapes with end takes no Bonus Action (as Wild Shape's).
// - a hit held for a reaction (pending.ts) keeps the AC it was rolled against when a form begins or ends before it resolves; re-reading the AC
//   at resolvePending would fix it.
// - a spell held readied (ready.ts) stays held, with its concentration, when its caster takes a form that bars spells, but can't be released
//   there (the releasing tool's own "can't cast spells"), so it is lost at the caster's next turn; a release that isn't a casting would let it go.
// - cr stays the creature's own in a form: a second transformation is limited by the original's CR, not the form's.
// - a form in Scene.forms is checked for its CR, type and size, not for being an SRD stat block: the app's data.
import { BEASTS } from "./beasts.ts";
import type { Beast } from "./beasts.ts";
import { HIGH_BEASTS } from "./beasts-high.ts";
import { has, inPlay, ownRow, title } from "./conditions.ts";
import { takeMagic } from "./economy.ts";
import { endLasting } from "./lasting.ts";
import { usesOf } from "./uses.ts";
import { beginTurn, find } from "./scene.ts";
import type { Combatant, Form, FormKept, Lasting, Scene, Size } from "./types.ts";

// every FormKept key, checked by the compiler: a Combatant key not here is stat block, so a field added later is swapped by default
const KEPT_KEYS: Record<FormKept, 1> = { id: 1, name: 1, hp: 1, maxHp: 1, tempHp: 1, maxHpLoss: 1, conditions: 1, dying: 1, deathSaves: 1, stable: 1, dead: 1, exhaustion: 1, concentrating: 1,
  concentratingAt: 1, concMeta: 1, inspiration: 1, heroic: 1, reacted: 1, prowess: 1, relentless: 1, prayed: 1, player: 1, level: 1, cr: 1, hitDice: 1, halves: 1, levels: 1, spent: 1 };
/** the Combatant keys a spell's form leaves alone: the creature's own state */
export const KEPT: ReadonlySet<string> = new Set(Object.keys(KEPT_KEYS));

/** what a form spell allows and keeps. beast: a Beast only; limit: whose Challenge Rating (or level) caps the form's; maxCr, maxSize: the spell's
 * own caps; not: creature types it can't be; keep: the original's creature type, mind (INT, WIS, CHA) and casting (slots, spell attacks) on top of
 * the form; mute: it can't cast spells; tempEnds: it ends at 0 temporary HP; again: a Magic action transforms its bearers again */
interface Shape { beast?: true; limit?: "target" | "caster"; maxCr?: number; maxSize?: Size; not?: string[]; keep: ("type" | "mind" | "casting")[]; mute?: true; tempEnds?: true; again?: true }
export const SHAPES: Record<string, Shape> = {
  "Polymorph": { beast: true, limit: "target", keep: ["type"], mute: true, tempEnds: true },
  "Animal Shapes": { beast: true, maxCr: 4, maxSize: "Large", keep: ["type", "mind"], mute: true, again: true },
  "Shapechange": { limit: "caster", not: ["construct", "undead"], keep: ["type", "mind", "casting"], again: true },
  // (its list of what the target retains leaves the creature type out: it is the form's)
  "True Polymorph": { limit: "target", keep: [], mute: true },
};

const SIZES: Size[] = ["Tiny", "Small", "Medium", "Large", "Huge", "Gargantuan"], SIX = ["str", "dex", "con", "int", "wis", "cha"] as const;
const key = (x?: string) => (x ?? "").trim().toLowerCase();
const frac = (cr: number) => (cr >= 1 || !cr ? String(cr) : `1/${1 / cr}`);
const sgn = (n: number) => (n < 0 ? `${n}` : `+${n}`);

/** the form c is in (a Lasting with was: Wild Shape's or a spell's), or undefined */
export const formOf = (s: Scene, c: Combatant): Lasting | undefined => (s.lasting ?? []).find((l) => l.on === c.id && !!l.was);

/** a Beast of the tables as a Form: all six saves and checks, its Proficiency Bonus from its CR, its skills and defenses */
export const beastForm = (name: string, b: Beast): Form => ({
  name, ac: b.ac, hp: b.hp, cr: b.cr, type: "beast", size: b.size, prof: 2 + Math.floor(Math.max(0, b.cr - 1) / 4), attacks: b.attacks, ...(b.multi ? { attacksPerAction: b.multi } : {}),
  checks: Object.fromEntries(SIX.map((k) => [k, b[k]])), saves: Object.fromEntries(SIX.map((k) => [k, b.saves?.[k] ?? b[k]])),
  ...(b.skills ? { skills: b.skills } : {}), ...(b.resist ? { resist: b.resist } : {}), ...(b.immune ? { immune: b.immune } : {}), ...(b.vuln ? { vuln: b.vuln } : {}), ...(b.recharge ? { recharge: b.recharge } : {}), ...(b.traits ? { traits: b.traits } : {}),
});

const TABLES = [BEASTS, HIGH_BEASTS];
/** a form by name, any case: the scene's own first (Scene.forms), then the SRD Beasts */
export function findForm(s: Scene, name: string): Form | undefined {
  const k = key(name), own = s.forms?.find((f) => key(f.name) === k);
  if (own) return own;
  for (const t of TABLES) { const n = Object.keys(t).find((x) => key(x) === k); if (n) return beastForm(n, t[n]!); }
  return undefined;
}

/** on's stat block taken off it (mutates on): every key that isn't its own state, with no undefined (it is stored) */
function strip(on: Combatant): Partial<Combatant> {
  const was: Record<string, unknown> = {}, c = on as unknown as Record<string, unknown>;
  for (const k of Object.keys(c)) if (!KEPT.has(k)) { if (c[k] !== undefined) was[k] = c[k]; delete c[k]; }
  return was as Partial<Combatant>;
}

/** form's stat block onto a stripped on (mutates on), with what the spell keeps of own (the original's): its creature type, its mind, its casting
 * (slots: the caster's slots as they stand, so one spent in the form stays spent) */
function wear(on: Combatant, form: Form, shape: Shape, own: Partial<Combatant>, slots?: Combatant["slots"]): void {
  const c = on as unknown as Record<string, unknown>;
  for (const [k, v] of Object.entries(structuredClone(form))) if (!KEPT.has(k) && v !== undefined) c[k] = v;
  if (shape.keep.includes("type")) { if (own.type !== undefined) on.type = own.type; else delete on.type; }
  if (shape.keep.includes("mind")) for (const k of ["checks", "saves", "scores"] as const) for (const a of ["int", "wis", "cha"] as const) if (own[k]?.[a] !== undefined) on[k] = { ...on[k], [a]: own[k]![a] };
  if (shape.keep.includes("casting")) {
    if (slots) on.slots = slots;
    const spells = structuredClone((own.attacks ?? []).filter((a) => a.spell));
    if (spells.length) on.attacks = [...(on.attacks ?? []), ...spells];
  }
  if (own.attacksPerAction !== undefined && on.attacksPerAction === undefined) on.attacksPerAction = 1; // a counted creature stays counted (economy.ts)
  // a tracked feature stays tracked: "The target's game statistics are replaced by the stat block", so the uses its own stat block lists (Action
  // Surge, Rage, Second Wind, Lay on Hands, a Breath Weapon) aren't the form's. Each is listed as away, which spendUse refuses, or the tools would
  // take "not listed" for "the app's to count" and give the feature free. (A trait-gated feature is refused by the trait being gone.)
  const away = (own.uses ?? []).filter((u) => !usesOf(on, u.name)).map((u) => ({ name: u.name, left: 0, max: 0, away: true as const }));
  if (away.length) on.uses = [...(on.uses ?? []), ...away];
}

/** the form's line for the text: "Giant Bat (AC 13; Bite +5 (1d6+3 piercing))" */
const describe = (f: Form) => `${f.name} (AC ${f.ac}${f.attacks?.length ? `; ${f.attacks.map((a) => `${a.name} ${sgn(a.toHit)} (${a.damage.map((d) => `${d.dice} ${d.type}`).join(" plus ")})`).join(", ")}` : ""}${(f.attacksPerAction ?? 1) > 1 ? `; Multiattack: ${f.attacksPerAction} attacks` : ""})`;
const kept = (shape: Shape) => ["its own HP and Hit Point Dice", ...(shape.keep.includes("type") ? ["creature type"] : []), ...(shape.keep.includes("mind") ? ["Intelligence, Wisdom and Charisma"] : []), ...(shape.keep.includes("casting") ? ["spell slots and spell attacks"] : [])].join(", ");

/** on takes form for spell (mutates s): any form it was in ends first (was is always the true original), its stat block goes into was and the
 * form's replaces it, and the form's Hit Points are its temporary HP. Returns the Lasting's form fields; lines: what happened */
export function shift(s: Scene, on: Combatant, form: Form, spell: string, lines: string[]): Pick<Lasting, "was" | "form" | "noSpells" | "tempEnds"> {
  const shape = SHAPES[spell]!, left = endLasting(s, (l) => l.on === on.id && !!l.was).trim();
  if (left) lines.push(left);
  const was = strip(on), slots = shape.keep.includes("casting") ? was.slots : undefined;
  if (slots) delete was.slots; // moved onto the form, and carried back by unshift
  wear(on, form, shape, was, slots);
  on.tempHp = form.hp;
  lines.push(`${on.name} takes a new form, ${describe(form)}: ${form.hp} temporary HP${shape.tempEnds ? " (the form ends when none are left)" : ""}; its game statistics are the form's, ${kept(shape)} kept; ${shape.mute ? "it can't cast spells" : "it can still cast its spells"}.`);
  return { was: structuredClone(was), form: form.name, ...(shape.mute ? { noSpells: true as const } : {}), ...(shape.tempEnds ? { tempEnds: true as const } : {}) };
}

/** the bearer of l (a spell's form) into another form (mutates on and l): its temporary HP as they are (they came with the first form) */
function reshift(on: Combatant, l: Lasting, form: Form): void {
  const shape = ownRow(SHAPES, l.name)!, slots = shape.keep.includes("casting") ? on.slots : undefined;
  strip(on);
  wear(on, form, shape, l.was!, slots);
  l.form = form.name;
}

/** on back out of the spell's form l (mutates on): its own stat block, and no temporary HP ("These Temporary Hit Points vanish if any remain
 * when the spell ends"). endLasting calls it */
export function unshift(on: Combatant, l: Lasting): void {
  const slots = ownRow(SHAPES, l.name)?.keep.includes("casting") ? on.slots : undefined;
  strip(on);
  Object.assign(on, structuredClone(l.was));
  if (slots) on.slots = slots;
  delete on.tempHp;
}

/** by's call of spell on these targets transforms again (a Magic action, no casting): the spell allows it and every one bears by's */
export const reshapes = (s: Scene, by: Combatant, spell: string, targets: string[]): boolean =>
  !!ownRow(SHAPES, spell)?.again && targets.length > 0 && targets.every((t) => { const on = find(s, t); return !!on && (s.lasting ?? []).some((l) => l.on === on.id && l.by === by.id && l.name === spell && !!l.form); });

/** the form spell's part of an effect call, before anything is spent (mutates s only when it finishes the call): an {error}; the call finished
 * ({text, on}: permanent, or transforming again); or each target's form, for resolveEffect to cast and shift */
export function shapes(s: Scene, by: Combatant, ons: Combatant[], def: { name: string; shape?: true; unwilling?: unknown }, input: { form?: string | string[]; permanent?: boolean; extraAction?: boolean; dc?: number; free?: boolean; legendaryAction?: boolean }): { error: string } | { text: string; on: string[] } | Map<Combatant, Form> {
  const shape = def.shape ? SHAPES[def.name] : undefined;
  if (!shape) return { error: `${input.form !== undefined ? "form" : "permanent"} is for Polymorph, Animal Shapes, Shapechange and True Polymorph (permanent: True Polymorph only): ${def.name} takes neither.` };
  if (input.permanent) { // "if you maintain Concentration on this spell for the full duration, the spell lasts until dispelled"
    if (def.name !== "True Polymorph") return { error: `permanent is True Polymorph's (its concentration kept for the full hour): ${def.name} has no such end.` };
    if (by.concentrating !== def.name) return { error: `${by.name} isn't concentrating on True Polymorph: permanent is for one whose concentration lasted the full hour.` };
    const held = (s.lasting ?? []).filter((l) => l.by === by.id && l.name === def.name && l.conc);
    for (const l of held) delete l.conc;
    delete by.concentrating;
    delete by.concentratingAt;
    delete by.concMeta;
    const on = held.map((l) => find(s, l.on)?.name ?? l.on);
    return { text: `True Polymorph${on.length ? ` on ${on.join(", ")}` : ""} now lasts until dispelled: ${by.name} no longer concentrates on it, and only end (Dispel Magic), death or Moonbeam ends it.`, on };
  }
  // "Choose any number of willing creatures" (Animal Shapes); Shapechange is its caster's own
  if (input.dc !== undefined && !def.unwilling) return { error: `${def.name} has no save: it takes ${def.name === "Shapechange" ? "its caster" : "willing creatures"} only, so an unwilling creature isn't transformed. Leave dc out.` };
  const asked = input.form === undefined ? [] : Array.isArray(input.form) ? input.form : [input.form];
  if (!asked.length) return { error: `${def.name} needs the form (form): the name of ${shape.beast ? "an SRD Beast (or a Beast in the scene's forms)" : "a creature in the scene's forms, or an SRD Beast"}.` };
  if (asked.length !== 1 && asked.length !== ons.length) return { error: `form is one form for every target, or a form for each target in targets' order: ${asked.length} forms for ${ons.length} target${ons.length === 1 ? "" : "s"}.` };
  const sound = (f: Form) => Number.isInteger(f.hp) && f.hp >= 1 && typeof f.ac === "number" && typeof f.cr === "number";
  const chosen = new Map<Combatant, Form>();
  for (const [i, on] of ons.entries()) {
    if (has(on.traits, "immutable form")) return { error: `${on.name} has Immutable Form: it can't shape-shift.` };
    // ponytail: a creature at 0 HP that only its own Regeneration keeps in play would lose it with its stat block and be out at once: refused
    // rather than transformed and reverted in one call; drop this when a form can be taken at 0 HP and end in the same call
    if (on.hp <= 0 && !on.dead && !on.dying && !on.deathSaves && on.regenerate?.zero) return { error: `${on.name} is at 0 HP and only its Regeneration keeps it alive: a form would take that away. Transform it once it is up.` };
    const who = shape.limit === "caster" ? by : on, own = who.cr ?? who.level;
    if (shape.limit && own === undefined) return { error: `${def.name}'s form is limited by ${who.name}'s Challenge Rating or level: the scene has neither (cr, level).` };
    const cap = shape.maxCr ?? own!, above = shape.maxCr !== undefined ? `${shape.maxCr} (${def.name}'s limit)` : `${who.name}'s ${who.cr !== undefined ? `CR ${frac(who.cr)}` : `level ${who.level}`}`;
    const big = (f: Form) => !!shape.maxSize && (!f.size || SIZES.indexOf(f.size) > SIZES.indexOf(shape.maxSize));
    const fits = (f: Form) => sound(f) && (!shape.beast || key(f.type) === "beast") && !(shape.not && (!f.type || shape.not.includes(key(f.type)))) && f.cr <= cap && !big(f);
    const name = asked[asked.length === 1 ? 0 : i]!, f = findForm(s, name);
    if (!f) {
      const list = [...(s.forms ?? []).filter(fits).map((x) => x.name), ...TABLES.flatMap((t) => Object.keys(t).filter((n) => fits(beastForm(n, t[n]!))))];
      return { error: `"${name.slice(0, 40)}" isn't a form this tool knows${shape.beast ? "" : " (a creature that isn't an SRD Beast goes in the scene's forms, which the app fills)"}. For ${on.name}, one of: ${list.join(", ") || "none"}.` };
    }
    if (!sound(f)) return { error: `${f.name} in the scene's forms needs its Hit Points (hp, a whole number of 1 or more), its AC (ac) and its Challenge Rating (cr).` };
    if (shape.beast && key(f.type) !== "beast") return { error: `${f.name} is ${f.type ? `a ${title(f.type)}` : "of no creature type in the scene's forms"}: ${def.name} takes a Beast form.` };
    if (shape.not && !f.type) return { error: `${f.name} has no creature type in the scene's forms (type): ${def.name}'s form can't be a Construct or an Undead.` };
    if (shape.not?.includes(key(f.type))) return { error: `${f.name} is ${/^[aeiou]/i.test(f.type!) ? "an" : "a"} ${title(key(f.type))}: ${def.name}'s form can't be a Construct or an Undead.` };
    if (f.cr > cap) return { error: `${f.name} is CR ${frac(f.cr)}, above ${above}.` };
    if (big(f)) return { error: `${f.name} is ${f.size ?? "of no size in the scene's forms (size)"}: ${def.name} takes a ${shape.maxSize} or smaller Beast.` };
    chosen.set(on, f);
  }
  // transforming again: "On later turns, you can take a Magic action to transform the targets again" (Animal Shapes); "until you take a Magic
  // action to shape-shift into a different eligible form" (Shapechange). No slot; the temporary HP are the first form's
  if (!reshapes(s, by, def.name, ons.map((on) => on.id))) return chosen;
  const same = ons.find((on) => key(formOf(s, on)?.form) === key(chosen.get(on)!.name));
  if (same) return { error: `${same.name} is already a ${chosen.get(same)!.name}: transforming again takes a different form.` };
  const refused = takeMagic(s, by, def.name, input.extraAction, !!input.free || !!input.legendaryAction);
  if (refused) return refused;
  const began = s.turn?.actor !== by.id && !s.turn?.tracked ? beginTurn(s, by.id).trim() : "", lines: string[] = [];
  for (const on of ons) {
    const l = s.lasting!.find((x) => x.on === on.id && x.by === by.id && x.name === def.name && !!x.form)!, f = chosen.get(on)!;
    reshift(on, l, f);
    lines.push(`${on.name} takes a new form, ${describe(f)}; its temporary HP stay as they are (${on.tempHp ?? 0}).`);
  }
  return { text: [began, `${def.name} again (a Magic action, no slot):`, ...lines].filter(Boolean).join(" "), on: ons.map((on) => on.name) };
}

/** after damage on on (mutates s): a form that ends at 0 temporary HP (Polymorph) ends, and any spell's form ends once its bearer is out of play
 * (dead, or at 0 HP with no death saves: "You revert to your true form if you die"). text */
// (heal calls it too: temporary HP replaced by none end Polymorph as damage does)
export function afterHurt(s: Scene, on: Combatant): string {
  const gone = (s.lasting ?? []).filter((l) => l.on === on.id && !!l.form && ((l.tempEnds && !on.tempHp) || !inPlay(on)));
  if (!gone.length) return "";
  const text = gone.map((l) => ` ${l.name} ends on ${on.name} (${!inPlay(on) ? (on.dead ? "dead" : "0 HP") : "no temporary HP left"}).`).join("") + endLasting(s, (l) => gone.includes(l));
  // its own Regeneration is back: at 0 HP it is Unconscious until its turn, as land leaves a regenerating creature
  if (on.hp <= 0 && !on.dead && !on.deathSaves && on.regenerate?.zero && !has(on.conditions, "unconscious")) on.conditions = [...(on.conditions ?? []), "Unconscious"];
  return text;
}

/** a rest ends c's timed forms first (mutates s), so its own Constitution pays for its Hit Point Dice. ponytail: Animal Shapes' 24 hours don't
 * outlast a rest (Wild Shape's precedent), and under a permanent True Polymorph (not ended here) the original's pools inside was don't refresh;
 * rest walking was would fix both */
export const restForms = (s: Scene, c: Combatant): string => endLasting(s, (l) => l.on === c.id && !!l.form && (!!l.conc || l.left !== undefined)).trim();
