// Lasting effects (2024): the curated spells and features whose changes to rolls and defenses the tools apply (EFFECTS), the effects a creature
// bears (bearing) and what they add (rollDice, acOf, againstOf, armored), their end (endLasting, endConcentration), concentration's save after
// damage (concentrationSave), the damage-triggered repeat save (damageSaves), and the effect and end tools' handlers. Ported from
// obvious_mimic_runner src/play/spell-effects.ts, rollmods.ts and concentration.ts, onto many creatures. Rules paraphrased from the System Reference
// Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
import type { Rng } from "./dice.ts";
import { cantAct, has, inPlay, title } from "./conditions.ts";
import { saveThrow } from "./saves.ts";
import type { Thrown } from "./saves.ts";
import { takeAction, takeBonus, takeMagic } from "./economy.ts";
import { spendCounter, spendUse } from "./uses.ts";
import { castSlot } from "./slots.ts";
import { spendMeta } from "./metamagic.ts";
import { beginTurn, find, names } from "./scene.ts";
import type { Ability, Combatant, Lasting, Mods, Outcome, Scene } from "./types.ts";

/** a curated effect. level: its lowest slot (0: a feature or an action, whose level input is its class level); save: the ability a target saves
 * with, a failure taking it; mods (Rage's from its level); conditions it gives; repeat: a failure's save again at the end of each of its turns
 * (damageSave: and with Advantage each time it takes damage); targets: how many ("self": the user only; "area": any number); more: one more per
 * slot level above its lowest; left, lapse, attackEnds, noSpells: as Lasting's; cantrip: a spell with no slot; only: the creature type it can
 * target (a combatant whose type is set and isn't it is refused) */
interface Def {
  name: string; level: number; cantrip?: true; conc?: true; save?: Ability; mods?: Mods | ((level: number, skill?: string, mod?: number) => Mods); conditions?: string[]; repeat?: true; damageSave?: true;
  unarmored?: true; /** its casting time, or its use, is a Bonus Action */ bonus?: true; targets: number | "self" | "area"; more?: true; left?: number; lapse?: "acts" | "moves"; attackEnds?: true; noSpells?: true; temp?: true; only?: string; /** an unwilling creature's save, rolled when dc is given */ unwilling?: Ability; noReact?: true;
}

// ponytail: a concentration spell lasts until its concentration ends (its 1 minute or 1 hour isn't counted); Haste's extra action
// and lethargy, Faerie Fire's end of Invisible, Blur's Blindsight and Truesight, and Dodge's seeing the attacker are the DM's; Rage lasts until it is
// ended (its extension each turn isn't checked) and only lapses while Incapacitated; its damage counts on melee weapon attacks (a Finesse weapon's
// DEX attack too)
export const EFFECTS: Record<string, Def> = {
  "bless": { name: "Bless", level: 1, conc: true, mods: { attack: "+1d4", save: "+1d4" }, targets: 3, more: true },
  "bane": { name: "Bane", level: 1, conc: true, save: "cha", mods: { attack: "-1d4", save: "-1d4" }, targets: 3, more: true },
  "shield of faith": { name: "Shield of Faith", level: 1, bonus: true, conc: true, mods: { ac: 2 }, targets: 1 },
  "faerie fire": { name: "Faerie Fire", level: 1, conc: true, save: "dex", mods: { against: "advantage" }, targets: "area" },
  "haste": { name: "Haste", level: 3, conc: true, mods: { ac: 2, advSaves: ["dex"] }, targets: 1 },
  "heroism": { name: "Heroism", level: 1, conc: true, mods: { immune: ["frightened"] }, temp: true, targets: 1, more: true },
  "blur": { name: "Blur", level: 2, conc: true, mods: { against: "disadvantage" }, targets: "self" },
  // ponytail: armor put on later doesn't end Mage Armor (the app ends it), and its 8 hours run as 4800 rounds. mod: the target's DEX, only for one with no checks.dex
  "mage armor": { name: "Mage Armor", level: 1, mods: (_l, _s, dex) => ({ base: 13, ...(dex === undefined ? {} : { baseDex: dex }) }), unarmored: true, targets: 1, left: 4799 },
  "barkskin": { name: "Barkskin", level: 2, bonus: true, mods: { acMin: 17 }, targets: 1 },
  "hold person": { name: "Hold Person", level: 2, conc: true, save: "wis", conditions: ["Paralyzed"], repeat: true, targets: 1, more: true, only: "humanoid" },
  "hold monster": { name: "Hold Monster", level: 5, conc: true, save: "wis", conditions: ["Paralyzed"], repeat: true, targets: 1, more: true },
  "hideous laughter": { name: "Hideous Laughter", level: 1, conc: true, save: "wis", conditions: ["Prone", "Incapacitated"], repeat: true, damageSave: true, targets: 1, more: true },
  "invisibility": { name: "Invisibility", level: 2, conc: true, conditions: ["Invisible"], attackEnds: true, targets: 1, more: true },
  "greater invisibility": { name: "Greater Invisibility", level: 4, conc: true, conditions: ["Invisible"], targets: 1 },
  "enlarge": { name: "Enlarge", level: 2, conc: true, unwilling: "con", mods: { damage: { dice: "1d4" }, advSaves: ["str"], advChecks: ["str"] }, targets: 1 },
  "guidance": { name: "Guidance", level: 0, cantrip: true, conc: true, mods: (_, skill) => ({ check: { dice: "+1d4", ...(skill ? { skill } : {}) } }), targets: 1 },
  "divine favor": { name: "Divine Favor", level: 1, bonus: true, mods: { damage: { dice: "1d4", type: "radiant", weapon: true } }, targets: "self", left: 9 },
  "dodge": { name: "Dodge", level: 0, mods: { against: "disadvantage", advSaves: ["dex"] }, targets: "self", left: 0, lapse: "moves" },
  "rage": { name: "Rage", level: 0, bonus: true, mods: (l) => ({ resist: ["bludgeoning", "piercing", "slashing"], damage: { dice: `+${l >= 16 ? 4 : l >= 9 ? 3 : 2}`, melee: true }, advSaves: ["str"], advChecks: ["str"] }),
    targets: "self", lapse: "acts", noSpells: true },
  "protection from evil and good": { name: "Protection from Evil and Good", level: 1, conc: true, targets: 1,
    mods: { against: "disadvantage", foes: ["aberration", "celestial", "elemental", "fey", "fiend", "undead"] } },
  // a Paladin's aura: its CHA modifier (mod, at least +1) on the saves of the creatures within 10 ft (the app names them: no distances here)
  "aura of protection": { name: "Aura of Protection", level: 0, targets: "area", mods: (_l, _s, mod) => { return { saveAll: Math.max(1, mod ?? 0) }; } },
  "slow": { name: "Slow", level: 3, conc: true, save: "wis", mods: { ac: -2, saves: { dex: -2 } }, repeat: true, targets: 6, noReact: true },
  "reckless attack": { name: "Reckless Attack", level: 0, mods: { advMelee: true, against: "advantage" }, targets: "self", left: 0 },
};

const norm = (n: string) => n.trim().toLowerCase().replace(/’/g, "'");
/** a table's entry by a model's name: its own keys only ("constructor" and "__proto__" are no effects) */
export const entry = <T>(t: Record<string, T>, name: string): T | undefined => { const k = norm(name); return Object.hasOwn(t, k) ? t[k] : undefined; };
const sgn = (n: number) => (n < 0 ? `${n}` : `+${n}`);
const lapsed = (c: Combatant, l: Lasting) => !!l.lapse && (!!cantAct(c) || (l.lapse === "moves" && (has(c.conditions, "grappled") || has(c.conditions, "restrained"))));

/** an Aura of Protection is inactive while its Paladin can't act, or is out */
const dormant = (s: Scene, l: Lasting) => {
  const by = l.name === "Aura of Protection" ? s.combatants.find((c) => c.id === l.by) : undefined;
  return !!by && (!inPlay(by) || !!cantAct(by));
};

/** the effects c bears that apply now: each name once (the same spell twice doesn't stack), none that lapses while it can't act or move */
export function bearing(s: Scene, c: Combatant): Lasting[] {
  const seen = new Set<string>();
  const mine = (s.lasting ?? []).filter((l) => l.on === c.id && !lapsed(c, l) && !dormant(s, l)).sort((a, b) => (b.mods?.saveAll ?? 0) - (a.mods?.saveAll ?? 0)); // two Paladins' auras: the better
  return mine.filter((l) => !seen.has(l.name) && !!seen.add(l.name));
}

/** the dice c's effects add to its attack rolls or saves ("+1d4-1d4") and their notes ("Bless +1d4") */
export function rollDice(s: Scene, c: Combatant, kind: "attack" | "save"): { dice: string; notes: string[] } {
  const fx = bearing(s, c).filter((l) => l.mods?.[kind]);
  return { dice: fx.map((l) => l.mods![kind]!).join(""), notes: fx.map((l) => `${l.name} ${l.mods![kind]}`) };
}

/** c's AC with its effects: their bonuses, then the highest floor (Barkskin's 17); note names them, "" with none */
export function acOf(s: Scene, c: Combatant): { ac: number; note: string } {
  const fx = bearing(s, c), add = fx.filter((l) => l.mods?.ac), floor = fx.filter((l) => l.mods?.acMin).sort((a, b) => b.mods!.acMin! - a.mods!.acMin!)[0];
  // a base AC (Mage Armor's 13 + DEX, read now: a Beast form's DEX counts, and a Shield still adds) replaces its own when higher, and the bonuses
  // (Shield of Faith) add to it
  const worth = (l: Lasting) => l.mods!.base! + (c.checks?.dex ?? l.mods!.baseDex ?? 0) + (c.shield ?? 0);
  const based = fx.filter((l) => l.mods?.base).sort((a, b) => worth(b) - worth(a))[0], start = Math.max(c.ac, based ? worth(based) : 0);
  const raised = start + add.reduce((n, l) => n + l.mods!.ac!, 0), ac = Math.max(raised, floor?.mods!.acMin ?? 0);
  return { ac, note: [...(start > c.ac ? [`${based!.name}: base AC ${start}`] : []), ...add.map((l) => `${l.name}: AC ${sgn(l.mods!.ac!)}`), ...(ac > raised ? [`${floor!.name}: AC ${ac}`] : [])].join("; ") };
}

/** the Advantage and Disadvantage c's effects give attack rolls against it (Faerie Fire, Blur, Dodge, Reckless Attack), by attacker (Protection
 * from Evil and Good: only its foes' types) */
export function againstOf(s: Scene, c: Combatant, attacker?: Combatant): { adv: string[]; dis: string[] } {
  const kind = attacker?.type?.trim().toLowerCase(), fx = bearing(s, c).filter((l) => !l.mods?.foes || (!!kind && l.mods.foes.includes(kind)));
  return { adv: fx.filter((l) => l.mods?.against === "advantage").map((l) => `${l.name} target: Advantage`), dis: fx.filter((l) => l.mods?.against === "disadvantage").map((l) => `${l.name} target: Disadvantage`) };
}

/** c's defenses with its effects' resistances and condition immunities (Rage, Heroism). from: who is giving it a condition (Protection from Evil
 * and Good: no Charmed or Frightened from its creature types) */
export function armored(s: Scene, c: Combatant, from?: Combatant): Combatant {
  const fx = bearing(s, c), kind = from?.type?.trim().toLowerCase();
  const warded = !!kind && fx.some((l) => l.name === "Protection from Evil and Good" && l.mods?.foes?.includes(kind));
  const resist = fx.flatMap((l) => l.mods?.resist ?? []), immune = [...fx.flatMap((l) => l.mods?.immune ?? []), ...(has(c.conditions, "petrified") ? ["poisoned"] : []), ...(warded ? ["charmed", "frightened"] : [])];
  return resist.length || immune.length ? { ...c, resist: [...(c.resist ?? []), ...resist], immune: [...(c.immune ?? []), ...immune] } : c;
}

/** the effects pred picks ended (mutates s), each bearer losing the conditions the effect gave it unless another effect on it still gives
 * them. text: the conditions that went, " Orc is no longer Paralyzed." each */
export function endLasting(s: Scene, pred: (l: Lasting) => boolean): string {
  const gone = (s.lasting ?? []).filter(pred);
  if (!gone.length) return "";
  s.lasting = (s.lasting ?? []).filter((l) => !gone.includes(l));
  if (!s.lasting.length) delete s.lasting;
  let text = "";
  for (const l of gone) {
    const on = s.combatants.find((c) => c.id === l.on);
    if (!on) continue;
    if (l.was) { // Wild Shape: its own statistics are back (a key it didn't have goes)
      for (const k of ["ac", "size", "attacks", "attacksPerAction", "saves", "checks", "recharge"] as const) { if (l.was[k] === undefined) delete on[k]; else Object.assign(on, { [k]: l.was[k] }); }
      text += ` ${on.name} leaves its Beast form: its own AC, attacks and statistics are back.`;
    }
    const held = (s.lasting ?? []).filter((x) => x.on === l.on).flatMap((x) => x.conditions ?? []).map((k) => k.toLowerCase());
    // a creature at 0 HP stays Unconscious (Sleep ended by the damage that dropped it); one that wakes stays Prone (Unconscious included it)
    const drop = (l.conditions ?? []).filter((k) => !held.includes(k.toLowerCase()) && has(on.conditions, k.toLowerCase()) && !(on.hp <= 0 && k.toLowerCase() === "unconscious"));
    const low = drop.map((k) => k.toLowerCase());
    if (!drop.length) continue;
    on.conditions = on.conditions!.filter((k) => !low.includes(k.trim().toLowerCase()));
    const prone = low.includes("unconscious") && !has(on.conditions, "prone") && !has(on.immune, "prone");
    if (prone) on.conditions.push("Prone");
    if (!on.conditions.length) delete on.conditions;
    text += ` ${on.name} is no longer ${drop.join(" or ")}${prone ? ` (still Prone)` : ""}.`;
  }
  // a concentration spell gone from its last creature (Invisibility after an attack, a save that frees the last target) ends the concentration
  for (const by of new Set(gone.filter((l) => l.conc).map((l) => l.by))) {
    const c = s.combatants.find((x) => x.id === by), spell = c?.concentrating;
    if (!c || !spell || !gone.some((l) => l.by === by && l.name === spell)) continue;
    if ((s.lasting ?? []).some((l) => l.by === by && l.name === spell) || s.marks?.some((m) => m.by === by && m.spell === spell) || gone.some((l) => l.by === by && l.name === spell && l.area)) continue;
    delete c.concentrating;
    delete c.concentratingAt;
    delete c.concMeta;
    text += ` ${c.name}'s concentration on ${spell} ends.`;
  }
  return text;
}

/** conditions cured on on (mutates s): gone from it, and no effect on it holds them any more. An effect that held nothing else and changes no
 * rolls ends. text: " Goblin is no longer Blinded.", "" when it had none of them */
export function cureConditions(s: Scene, on: Combatant, conditions: string[]): string {
  const cured = conditions.filter((k) => has(on.conditions, k.toLowerCase()));
  if (!cured.length) return "";
  const gone = (k: string) => cured.some((x) => x.toLowerCase() === k.trim().toLowerCase());
  const over = (s.lasting ?? []).filter((l) => l.on === on.id && !l.mods && !!l.conditions?.length && l.conditions.every(gone));
  for (const l of s.lasting ?? []) if (l.on === on.id && !over.includes(l) && l.conditions?.some(gone)) l.conditions = l.conditions.filter((k) => !gone(k));
  // the conditions come off first, so ending those effects says only what else went with them (a caster's concentration)
  on.conditions = (on.conditions ?? []).filter((k) => !gone(k));
  if (!on.conditions.length) delete on.conditions;
  return ` ${on.name} is no longer ${cured.join(" or ")}.${endLasting(s, (l) => over.includes(l))}`;
}

/** c's effects that end once it attacks, casts a spell or deals damage (Invisibility) ended (mutates s): text. ponytail: the tools end it on c's
 * attack roll, its spell through effect, mark, smite, heal or a named reaction (Shield); a save's or damage's source isn't tied to a caster */
export function reveal(s: Scene, c: Combatant): string {
  const gone = (s.lasting ?? []).filter((l) => l.on === c.id && l.attackEnds);
  return gone.map((l) => ` ${l.name} ends on ${c.name}.`).join("") + endLasting(s, (l) => gone.includes(l));
}

/** on is the creature by is Charmed by: by can't attack it, or target it with damage */
export const charmedBy = (s: Scene, by: Combatant, on: Combatant) => has(by.conditions, "charmed") && (s.lasting ?? []).some((l) => l.on === by.id && l.by === on.id && has(l.conditions, "charmed"));

/** c's concentration ended (mutates s): its spell's effects and their conditions, and its mark (Hex, Hunter's Mark). why: " (0 HP)". text, "" when
 * it concentrates on nothing */
export function endConcentration(s: Scene, c: Combatant, why = ""): string {
  const spell = c.concentrating;
  if (!spell) return "";
  delete c.concentrating;
  delete c.concentratingAt;
  delete c.concMeta;
  if (s.marks?.some((m) => m.by === c.id && m.spell === spell)) s.marks = s.marks.filter((m) => m.by !== c.id || m.spell !== spell);
  return ` ${c.name}'s concentration on ${spell} ends${why}.${endLasting(s, (l) => l.by === c.id && !!l.conc)}`;
}

/** c lets go (mutates s), once it can't act or has dropped: the grapples it holds, its Wild Shape, its Rage and the Undead it turned */
export function release(s: Scene, c: Combatant): string {
  const held = (s.lasting ?? []).filter((l) => l.by === c.id && l.on !== c.id && has(l.conditions, "grappled"));
  return held.map((l) => ` ${c.name} lets go of ${s.combatants.find((x) => x.id === l.on)?.name ?? l.on}.`).join("") + endLasting(s, (l) => held.includes(l) || (l.on === c.id && (!!l.was || l.name === "Rage")) || (l.by === c.id && norm(l.name) === "turn undead"));
}

/** when c can no longer act (an Incapacitating condition): its concentration ends and it lets go (release).
 * ponytail: no Indomitable on the saves the library rolls by itself (a failure's repeat saves, concentration): the choice is the player's and there's
 * no asking mid-call; add it when an app can answer */
export const checkActs = (s: Scene, c: Combatant): string => {
  const k = cantAct(c);
  return k ? (c.concentrating ? endConcentration(s, c, ` (${title(k)})`) : "") + release(s, c) : "";
};

/** the DC to keep concentration after damage: 10 or half the damage, whichever is higher, at most 30 */
export const concDc = (dealt: number) => Math.min(30, Math.max(10, Math.floor(dealt / 2)));

/** c's concentration after it took dealt damage (mutates s). 0 HP ends it; else a CON save against concDc (War Caster: Advantage), a failure ending
 * it. prior: the same hit's earlier damage and save (a smite after its hit): the one save is judged against the DC of their total. conc: the save
 * made, for a smite that may follow (total: its roll; none: Legendary Resistance kept it) */
export function concentrationSave(s: Scene, c: Combatant, dealt: number, rng: Rng, prior?: { dealt: number; conc?: { total?: number } }): { conc?: { total?: number }; text: string } {
  const spell = c.concentrating;
  if (!spell) return { text: "" };
  if (c.hp <= 0) return { text: endConcentration(s, c, " (0 HP)") };
  const sum = dealt + (prior?.dealt ?? 0), dc = concDc(sum);
  if (prior?.conc) {
    const kept = prior.conc.total === undefined || prior.conc.total >= dc, raised = ` Concentration (${spell}): the hit's ${sum} damage raises the DC to ${dc}, above the save's ${prior.conc.total}`;
    if (kept) return { conc: prior.conc, text: "" };
    if ((c.legendary ?? 0) > 0) { spendCounter(c, "legendary"); return { conc: {}, text: `${raised}; Legendary Resistance: success instead (${c.legendary} left).` }; }
    return { text: `${raised}.${endConcentration(s, c)}` };
  }
  if (dealt <= 0) return { text: "" };
  const extended = c.concMeta?.extended && c.concMeta.spell === spell;
  const t = saveThrow(s, c, "con", dc, rng, { adv: [...(has(c.traits, "war caster") ? ["War Caster: Advantage"] : []), ...(extended ? ["Extended Spell: Advantage"] : [])] }) as Thrown;
  const text = ` Concentration (${spell}): ${t.text}.`;
  return t.saved ? { conc: t.legendary ? {} : { total: t.total! }, text } : { text: text + endConcentration(s, c) };
}

/** on's effects whose save comes again when it takes damage (Hideous Laughter), with Advantage: a success ends the effect on it (mutates s) */
export function damageSaves(s: Scene, on: Combatant, rng: Rng): string {
  let text = "";
  for (const l of (s.lasting ?? []).filter((x) => x.on === on.id && x.repeat?.damage)) {
    const t = saveThrow(s, on, l.repeat!.ability, l.repeat!.dc, rng, { spell: !!l.repeat!.magic, adv: ["taking damage: Advantage"], dis: l.repeat!.dis ? ["Heightened Spell: Disadvantage"] : [] }) as Thrown;
    text += ` ${l.name}: ${t.text}.${t.saved ? ` ${l.name} ends on ${on.name}.${endLasting(s, (x) => x === l)}` : ""}`;
  }
  return text;
}

/** the effect's mods in words: "+1d4 on attack rolls and saves", "AC +2" */
function describe(m: Mods = {}): string[] {
  return [
    m.attack && m.attack === m.save ? `${m.attack} on attack rolls and saves` : "", m.attack !== m.save && m.attack ? `${m.attack} on attack rolls` : "",
    m.attack !== m.save && m.save ? `${m.save} on saves` : "", m.ac ? `AC ${sgn(m.ac)}` : "", m.acMin ? `AC at least ${m.acMin}` : "", m.base ? `base AC ${m.base} + its DEX modifier` : "",
    m.against ? `attack rolls against it ${m.foes ? `by ${m.foes.join(", ")} ` : ""}have ${title(m.against)}` : "", m.advSaves ? `Advantage on ${m.advSaves.map((a) => a.toUpperCase()).join(" and ")} saves` : "",
    m.advMelee ? "Advantage on its melee attack rolls" : "", m.damage ? `${m.damage.dice.startsWith("+") ? m.damage.dice : `+${m.damage.dice}`}${m.damage.type ? ` ${m.damage.type}` : ""} on ${m.damage.melee ? "melee " : ""}weapon hits` : "",
    m.resist ? `Resistance to ${m.resist.join(", ")} damage` : "", m.immune ? `immune to ${m.immune.map(title).join(", ")}` : "",
    m.check ? `${m.check.dice} on ${m.check.skill ? `${m.check.skill} checks` : "ability checks"}` : "", m.advChecks ? `Advantage on ${m.advChecks.map((a) => a.toUpperCase()).join(" and ")} checks` : "",
    ...Object.entries(m.saves ?? {}).map(([a, n]) => `${sgn(n)} on ${a.toUpperCase()} saves`),
  ].filter(Boolean);
}

/** caster's curated effect (EFFECTS, by name) on targets (the caster when none). level: the slot level (its lowest by default), or Rage's
 * Barbarian level; dc: a save spell's DC; mod: the caster's spellcasting ability modifier (Heroism's temp HP each turn); skill: Guidance's */
/** metamagic: the caster's Metamagic on a spell (metamagic.ts: Distant and Subtle are spent and said, with no distances here) */
export interface EffectInput { caster: string; name: string; targets?: string[]; level?: number; dc?: number; mod?: number; skill?: string; metamagic?: string[]; /** Careful Spell's creatures */ careful?: string[]; extraAction?: boolean; free?: boolean; /** Patient Defense's Dodge: its Bonus Action paid, no action (not a tool input) */ noAction?: boolean }
export interface EffectResult { name: string; caster: string; on: string[]; text: string }

/** caster's effect, applied: a save spell's targets save (saveThrow) and a failure takes it; a concentration spell (or Rage) ends the caster's
 * earlier concentration, and the caster concentrates on it once it takes hold; the same caster's same effect again replaces its earlier one.
 * With no tracked turn (startTurn), it starts the caster's turn, as an attack does (so its "until the start of your next turn" counts from it) */
export function resolveEffect(scene: Scene, input: EffectInput, rng: Rng = Math.random): Outcome<EffectResult> {
  const s = structuredClone(scene), by = find(s, input.caster), def = entry(EFFECTS, input.name);
  if (!by) return { error: `No combatant "${input.caster}". In the scene: ${names(s)}.` };
  if (!def) return { error: `${input.name} isn't an effect this tool knows: ${Object.values(EFFECTS).map((d) => d.name).join(", ")}. A save spell's lasting condition goes through save (by, concentration, repeat).` };
  const level = input.level ?? Math.max(1, def.level), stuck = cantAct(by);
  if (def.level && (!Number.isInteger(level) || level < def.level || level > 9)) return { error: `${def.name} takes a level ${def.level} or higher slot.` };
  if (stuck) return { error: `${by.name} is ${title(stuck)}: it can't act.` };
  const rage = (s.lasting ?? []).find((l) => l.on === by.id && l.noSpells);
  if ((def.level || def.cantrip) && rage) return { error: `${by.name} is in a ${rage.name}: it can't cast spells.` };
  if (def.name === "Guidance" && !input.skill?.trim()) return { error: "Guidance needs the skill it helps (skill)." };
  if (def.save && input.dc === undefined) return { error: `${def.name} needs the caster's spell save DC (dc).` };
  if (def.save && !input.targets?.length) return { error: `Name the creatures ${def.name} targets.` };
  const ons: Combatant[] = [];
  for (const t of input.targets?.length ? input.targets : [by.id]) {
    const on = find(s, t);
    if (!on) return { error: `No combatant "${t}". In the scene: ${names(s)}.` };
    if (ons.includes(on)) return { error: `${on.name} is named twice.` };
    if (def.only && on.type && on.type.trim().toLowerCase() !== def.only) return { error: `${def.name} targets a ${title(def.only)}: ${on.name} is ${on.type}.` };
    ons.push(on);
  }
  if (def.targets === "self" && (ons.length !== 1 || ons[0] !== by)) return { error: `${def.name} is on ${by.name} only.` };
  const meta = def.level || def.cantrip ? spendMeta(by, input.metamagic, "effect", { grows: !!def.more }) : input.metamagic?.length ? { error: `Metamagic changes a spell: ${def.name} isn't one.` } : undefined;
  if (meta && "error" in meta) return meta;
  const forced = ["careful", "heightened"].find((k) => meta?.has(k));
  const unwilling = def.unwilling && input.dc !== undefined; // Enlarge on a creature that doesn't want it
  if (forced && !def.save && !unwilling) return { error: `${title(forced)} Spell is for a spell that forces a saving throw: ${def.name} doesn't.` };
  if (input.careful?.length && !meta?.has("careful")) return { error: "careful names Careful Spell's creatures: ask for the careful option in metamagic." };
  if (meta?.has("careful") && !input.careful?.length) return { error: "Careful Spell protects the creatures you name in careful: name them (up to its caster's CHA modifier)." };
  const spared = new Set<Combatant>();
  for (const x of input.careful ?? []) {
    const on = find(s, x);
    if (!on || !ons.includes(on)) return { error: `Careful Spell protects the spell's targets: ${x} isn't one.` };
    spared.add(on);
  }
  if (spared.size > (meta?.cha ?? 0) && meta?.has("careful")) return { error: `Careful Spell protects up to ${meta.cha} creature${meta.cha === 1 ? "" : "s"} (its CHA modifier, at least 1).` };
  const heightened = meta?.has("heightened") ? ons.find((on) => inPlay(on) && !spared.has(on)) : undefined;
  const quick = !!meta?.has("quickened");
  if (quick && def.bonus) return { error: `${def.name} is already a Bonus Action: Quickened Spell does nothing for it.` };
  const taken = def.bonus || quick ? takeBonus(s, by, def.bonus ? def.name : "Quickened Spell") : undefined;
  if (taken) return taken;
  let slotted = "";
  if (!def.level && !def.cantrip) { // a feature or an action: its own uses (Rage), and Dodge takes the action
    const acted = def.name === "Dodge" && !input.noAction ? takeAction(s, by, def.name, input.extraAction) : undefined;
    if (acted) return acted;
    const running = (s.lasting ?? []).some((l) => l.by === by.id && l.on === by.id && l.name === def.name); // Rage while raging: no second use
    const own = input.free || running ? { text: "" } : spendUse(by, def.name);
    if ("error" in own) return own;
    slotted = own.text.trim();
  }
  if (def.level || def.cantrip) { // a spell: the Magic action unless it's a Bonus Action, and a slot unless a cantrip
    const refused = !def.bonus && !quick ? takeMagic(s, by, def.name, input.extraAction) : undefined;
    if (refused) return refused;
    const slot = castSlot(s, by, def.name, def.level ? level : 0, input.free, def.level, quick);
    if ("error" in slot) return slot;
    slotted = slot.text.trim();
  }
  // Twinned Spell: one effective level higher, for a spell that takes one more creature a level
  const max = def.targets === "self" ? 1 : def.targets === "area" ? Infinity : def.targets + (def.more ? level - def.level + (meta?.has("twinned") ? 1 : 0) : 0);
  if (ons.length > max) return { error: `${def.name}${def.more ? ` at level ${level}` : ""} takes up to ${max} creature${max === 1 ? "" : "s"}.` };
  if (meta?.has("extended") && def.left !== undefined && def.left < 9) return { error: `Extended Spell doubles a duration of 1 minute or longer: ${def.name} lasts less.` };
  const began = s.turn?.actor !== by.id && !s.turn?.tracked ? beginTurn(s, by.id).trim() : "";
  const mods = typeof def.mods === "function" ? def.mods(level, input.skill?.trim(), input.mod) : def.mods, lines: string[] = [], took: Combatant[] = [];
  let text = (def.conc || def.noSpells) && by.concentrating ? endConcentration(s, by, ` (${def.name} replaces it)`).trim() : "";
  const old = endLasting(s, (l) => l.by === by.id && l.name === def.name && ons.some((o) => o.id === l.on)); // Barkskin twice: one each
  const shown = def.level || def.cantrip ? reveal(s, by) : ""; // casting a spell ends the caster's Invisibility
  for (const on of ons) {
    if (!inPlay(on)) { lines.push(`${on.name} is ${on.dead ? "dead" : "at 0 HP"}: skipped.`); continue; }
    if (def.unarmored && on.armor) return { error: `${def.name} is for a creature not wearing armor: ${on.name} wears it.` };
    if (def.unarmored && on.checks?.dex === undefined && input.mod === undefined) return { error: `${def.name} sets the target's AC to 13 + its DEX modifier: ${on.name} has no DEX (checks.dex) in the scene; give mod.` };
    const want = def.conditions ?? [], immune = (k: string) => has(armored(s, on).immune, k.toLowerCase()), none = !mods && want.length > 0 && want.every(immune);
    if (def.unwilling && input.dc !== undefined && on !== by) { // a dc says the creature is unwilling
      const t = saveThrow(s, on, def.unwilling, input.dc, rng, { spell: true, ...(spared.has(on) ? { succeeds: "Careful Spell", careful: true } : {}), ...(on === heightened ? { dis: ["Heightened Spell: Disadvantage"] } : {}) }) as Thrown;
      lines.push(`${t.text}.`);
      if (t.saved) continue;
    }
    if (def.save) {
      const t = saveThrow(s, on, def.save, input.dc!, rng, { spell: true, keep: none, // no player's faces: never an error; keep: failing changes nothing
        ...(spared.has(on) ? { succeeds: "Careful Spell", careful: true } : {}), ...(on === heightened ? { dis: ["Heightened Spell: Disadvantage"] } : {}) }) as Thrown;
      lines.push(`${t.text}.`);
      if (t.saved) continue;
    }
    // the effect holds every condition it imposes (another effect may already give one: it stays while either does); given: the new ones
    const held = want.filter((k) => !immune(k)), given = held.filter((k) => !has(on.conditions, k.toLowerCase()));
    for (const k of want.filter(immune)) lines.push(`${on.name} can't be ${k} (immune).`);
    if (none) continue;
    const lifted = cureConditions(s, on, (mods?.immune ?? []).map(title)); // an immunity ends the condition it's immune to (Heroism's Frightened)
    if (lifted) lines.push(lifted.trim());
    s.lasting = [...(s.lasting ?? []), {
      name: def.name, by: by.id, on: on.id, ...(def.conc ? { conc: true as const } : {}), ...(mods ? { mods: structuredClone(mods) } : {}), ...(held.length ? { conditions: held } : {}),
      ...(def.repeat && def.save ? { repeat: { ability: def.save, dc: input.dc!, magic: true as const, ...(on === heightened ? { dis: true as const } : {}), ...(def.damageSave ? { damage: true as const } : {}) } } : {}),
      ...(def.left !== undefined ? { left: meta?.has("extended") ? Math.min(2 * def.left + 1, 14399) : def.left } : {}), ...(def.lapse ? { lapse: def.lapse } : {}), ...(def.attackEnds ? { attackEnds: true as const } : {}), ...(def.noSpells ? { noSpells: true as const } : {}),
      ...(def.temp && (input.mod ?? 0) > 0 ? { temp: input.mod! } : {}), ...(def.noReact ? { noReact: true as const } : {}),
    }];
    if (given.length) on.conditions = [...(on.conditions ?? []), ...given];
    took.push(on);
  }
  if (def.conc && took.length) {
    by.concentrating = def.name;
    if (meta?.has("extended")) by.concMeta = { spell: def.name, extended: true };
    else delete by.concMeta;
  }
  const what = [...describe(mods), ...(def.temp ? [(input.mod ?? 0) > 0 ? `${input.mod} temporary HP at the start of each of its turns` : "no temporary HP (no mod given)"] : []), ...(def.conditions ? [def.conditions.join(" and ")] : []), ...(def.repeat && def.save ? [`a ${def.save.toUpperCase()} save at the end of each of its turns ends it`] : []),
    ...(def.attackEnds ? ["it ends once the bearer makes an attack roll"] : []), ...(def.noReact ? ["no reactions; one attack an Attack action; half Speed; a spell it casts with a Somatic component fails 25% of the time (roll that yourself: the tools don't know components)"] : []), ...(def.left === 0 ? [`until the start of ${by.name}'s next turn`] : []), ...(def.conc ? ["concentration"] : [])];
  lines.push(took.length ? `${def.name} on ${took.map((c) => c.name).join(", ")}: ${what.join("; ")}.` : `${def.name} takes hold on no one.`);
  for (const on of took) { const t = checkActs(s, on); if (t) lines.push(t.trim()); }
  text = [began, slotted, meta?.text, text, old.trim(), shown.trim(), ...lines].filter(Boolean).join(" ");
  return { scene: s, result: { name: def.name, caster: by.name, on: took.map((c) => c.name), text } };
}

/** who's concentration (what unset, or "concentration"), an effect by name (who's own: on everyone; else the one on who), who's mark, or a
 * condition on who (Prone: it stands up), ended */
export interface EndInput { who: string; what?: string }

/** the end tool's handler: refused for a condition an effect holds (it ends with the effect) and for anything who doesn't have */
export function resolveEnd(scene: Scene, input: EndInput): Outcome<{ text: string }> {
  const s = structuredClone(scene), c = find(s, input.who), w = norm(input.what ?? "");
  if (!c) return { error: `No combatant "${input.who}". In the scene: ${names(s)}.` };
  const done = (text: string) => ({ scene: s, result: { text: text.trim() } });
  if (!w || w === "concentration" || norm(c.concentrating ?? "") === w) return c.concentrating ? done(endConcentration(s, c)) : { error: `${c.name} isn't concentrating on anything.` };
  const named = (l: Lasting) => norm(l.name) === w, own = (s.lasting ?? []).filter((l) => l.by === c.id && named(l)), on = (s.lasting ?? []).filter((l) => l.on === c.id && named(l));
  if (own.length || on.length) {
    const ends = own.length ? own : on, text = endLasting(s, (l) => ends.includes(l));
    return done(`${ends[0]!.name} ends${own.length ? "" : ` on ${c.name}`}.${text}`);
  }
  const mark = s.marks?.find((m) => m.by === c.id && norm(m.spell) === w);
  if (mark) { s.marks = s.marks!.filter((m) => m !== mark); return done(`${mark.spell} ends.`); }
  if (has(c.conditions, w)) {
    if (w === "unconscious" && c.hp <= 0 && !c.dead) return { error: `${c.name} is at 0 HP: it stays Unconscious until it regains HP (heal).` };
    // a spell's (concentration, a repeat save, a duration) ends with it; one a creature merely holds (a grapple) ends here, with what it holds
    const holds = (s.lasting ?? []).filter((l) => l.on === c.id && has(l.conditions, w)), timed = holds.find((l) => l.conc || l.repeat || l.left !== undefined || l.hurtEnds || l.tick);
    if (timed) return { error: `${c.name}'s ${title(w)} is ${timed.name}'s: it ends when that does.` };
    if (holds.length) return done(`${holds.map((l) => `${l.name} ends on ${c.name}.`).join(" ")}${endLasting(s, (l) => holds.includes(l))}`);
    c.conditions = c.conditions!.filter((k) => k.trim().toLowerCase() !== w);
    const prone = w === "unconscious" && !has(c.conditions, "prone") && !has(c.immune, "prone"); // it stays Prone
    if (prone) c.conditions.push("Prone");
    if (!c.conditions.length) delete c.conditions;
    return done(`${c.name} is no longer ${title(w)}${prone ? " (still Prone)" : ""}.`);
  }
  const fx = [...new Set((s.lasting ?? []).filter((l) => l.on === c.id || l.by === c.id).map((l) => l.name))];
  return { error: `${c.name} has no "${input.what}" to end. Its effects: ${fx.join(", ") || "none"}; its conditions: ${c.conditions?.join(", ") || "none"}.` };
}
