// What the rules fix, kept out of the model's hands (C22): the class and species features whose save or healing is all numbers
// (FEATURE_SAVES, FEATURE_HEALS), a table spell's refusal of typed dice, ability, conditions and duration, the save DC a call resolves to, and
// the class features that add to a table spell's damage (boost). The policy: the sheet's or the table's value is used; a typed one that
// contradicts it is refused (a typed spell save DC is replaced, and the text says so); a sheet that lacks what a feature reads falls back to
// the typed dice, in the one shape the rule allows. Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC
// (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
import { scale } from "./dice.ts";
import { has } from "./conditions.ts";
import { entry } from "./lasting.ts";
import { find } from "./scene.ts";
import { lacks } from "./owns.ts";
import { usesOf } from "./uses.ts";
import { abilityDc, classLevel, sheetDc, sheetMod } from "./sheet.ts";
import { actionAlso, actionPay, actionRefused, notSpell, statAction } from "./actions.ts";
import type { Pay } from "./actions.ts";
import { isEvocation, scroll, scrolled } from "./freecast.ts";
import { MORE_HEALS, MORE_SAVES } from "./hazards.ts";
import { saveSpell, tier } from "./spells.ts";
import type { SaveInput } from "./saves.ts";
import type { HealInput } from "./heal.ts";
import type { Ability, Combatant, Damage, Lasting, Scene } from "./types.ts";
import { barredAction, takeBonus } from "./economy.ts";

const sgn = (n: number) => (n ? (n < 0 ? `${n}` : `+${n}`) : "");
const wis = (by: Combatant) => by.checks?.wis ?? sheetMod(by).mod;
/** Divine Spark's roll: 1d8 (2d8 at Cleric level 7, 3d8 at 13, 4d8 at 18) + the WIS modifier */
const spark = (by: Combatant, lv = classLevel(by, "cleric")) => (lv !== undefined && wis(by) !== undefined ? `${lv >= 18 ? 4 : lv >= 13 ? 3 : lv >= 7 ? 2 : 1}d8${sgn(wis(by)!)}` : undefined);
/** a Monk's Martial Arts die at its level */
const martial = (level: number) => (level >= 17 ? 12 : level >= 11 ? 10 : level >= 5 ? 8 : 6);

/** dice: the feature's dice from the sheet ("": none; undefined: the sheet lacks what they read, named by needs); shape and says: what typed
 * dice must look like then */
export interface Dice { dice?: (by: Combatant) => string | undefined; /** (C23b) dice the rule fixes for anyone (a poison's, Caltrops') */ fixed?: string; shape?: RegExp; says?: string; needs?: string }

/** a feature's save. dc: "spell" (its user's spell save DC) or the ability of 8 + modifier + Proficiency Bonus; types: its damage type, the
 * user's choice among several (the first by default), or "breath" (the sheet's); only: the creature type it can target; spares: a creature of
 * this type takes no damage */
/** (C23b) dc as a number: the item's or hazard's own, with no user needed (by); trait: its user needs it; pay: its cost, taken on the scene
 * the save runs on; also: more on a failure's lasting record; note: what the tool leaves to the table, said in the result; targets as a
 * function: from its user's sheet (Abjure Foes: the CHA modifier) */
export interface FeatureSave extends Dice {
  trait?: string; pay?: Pay; also?: Partial<Lasting>; note?: string;
  /** (C26) conditions a save failed by 5 or more also gives, while the failure's own last, until the creature takes damage or is shaken awake (Spider's Sting) */
  deep?: string[];
  /** (C30) using it isn't the turn's action: it takes none, or pay takes its Bonus Action. A listed use then adds no action either */
  noAction?: true;
  name: string; ability: Ability; dc: "spell" | Ability | number; types?: string[] | "breath"; half?: false; conditions?: string[]; rounds?: number; repeat?: true; hurtEnds?: true;
  until?: "start" | "end"; only?: string; spares?: string; targets?: number | ((by: Combatant) => number); magical?: true;
}

/** (C25) "Once you use this feature, you can't use it again until you finish a Long Rest unless you expend a use of your Rage (no action
 * required) to restore your use of it" (Intimidating Presence); "unless you expend a Pact Magic spell slot" (Hurl Through Hell). A uses
 * entry of its name is the save tool's to spend; with none, the sheet's spent list holds the one use and alt pays for another */
const again = (name: string, alt: (by: Combatant) => string | undefined): Pay => (_s, by, o) => {
  if (!by || o.free || usesOf(by, name)) return undefined;
  if (!has(by.spent, name.toLowerCase())) { by.spent = [...(by.spent ?? []), name]; return { text: ` ${name}: used until ${by.name} finishes a Long Rest.` }; }
  const paid = alt(by);
  return paid ? { text: paid } : { error: `${by.name} has used ${name}: it comes back when it finishes a Long Rest${name === "Hurl Through Hell" ? ", or for a Pact Magic slot (it has none left in the scene)" : ", or for a use of its Rage (it has none left in the scene's uses)"}.` };
};
const rageUse = (by: Combatant) => { const u = usesOf(by, "Rage"); if (!u || u.left < 1 || u.away) return undefined; u.left -= 1; return ` Intimidating Presence again, for a use of Rage (${u.left} of ${u.max} left).`; };
const pactSlot = (by: Combatant) => { const p = by.slots?.find((x) => x.pact && x.left > 0); if (!p) return undefined; p.left -= 1; return ` Hurl Through Hell again, for a Pact Magic slot (${p.left} left).`; };

export const FEATURE_SAVES: Record<string, FeatureSave> = {
  // Sear Undead (the trait): WIS modifier d8s (at least one) of Radiant damage on a failure, which doesn't end the turning (it lands first)
  "turn undead": { name: "Turn Undead", ability: "wis", dc: "spell", conditions: ["Frightened", "Incapacitated"], rounds: 10, hurtEnds: true, only: "undead", half: false, types: ["radiant"],
    dice: (by) => (!has(by.traits, "sear undead") ? "" : wis(by) === undefined ? undefined : `${Math.max(1, wis(by)!)}d8`), shape: /^[1-5]d8$/,
    says: "Sear Undead's d8s, one for each point of the WIS modifier (at least 1d8)", needs: "checks.wis or spellMod" },
  "divine spark": { name: "Divine Spark", ability: "con", dc: "spell", types: ["radiant", "necrotic"], targets: 1, dice: spark, shape: /^[1-4]d8(?:[+-]\d)?$/,
    says: "1d8 to 4d8 (by Cleric level: 2d8 at 7, 3d8 at 13, 4d8 at 18) plus the WIS modifier", needs: "level, and checks.wis or spellMod" },
  // (C30) it replaces an attack, so Halt and a Confused turn bar it, listed in uses or not
  "breath weapon": { name: "Breath Weapon", ability: "dex", dc: "con", types: "breath", magical: true, pay: (s, by) => barredAction(s, by!, "Breath Weapon"), dice: (by) => (by.level === undefined ? undefined : `${tier(by.level)}d10`), shape: /^[1-4]d10$/,
    says: "1d10 to 4d10 (by character level: 2d10 at 5, 3d10 at 11, 4d10 at 17)", needs: "level" },
  "intimidating presence": { name: "Intimidating Presence", ability: "wis", dc: "str", conditions: ["Frightened"], rounds: 10, repeat: true, noAction: true,
    pay: (s, by, o) => (by ? takeBonus(s, by, "Intimidating Presence", !!o.free) : undefined) ?? again("Intimidating Presence", rageUse)(s, by, o) },
  ...MORE_SAVES,
  "hurl through hell": { name: "Hurl Through Hell", ability: "cha", dc: "spell", types: ["psychic"], half: false, conditions: ["Incapacitated"], until: "end", spares: "fiend", targets: 1, dice: () => "8d10", noAction: true, pay: again("Hurl Through Hell", pactSlot) },
};

/** a feature's healing or temporary HP (temp); min1: at least 1 */
export interface FeatureHeal extends Dice { name: string; temp?: true; min1?: true; /** (C23b) as FeatureSave's; self: only its user */ trait?: string; pay?: Pay; self?: true }
export const FEATURE_HEALS: Record<string, FeatureHeal> = {
  ...MORE_HEALS,
  "second wind": { name: "Second Wind", dice: (by) => (classLevel(by, "fighter") === undefined ? undefined : `1d10+${classLevel(by, "fighter")}`), shape: /^1d10\+(?:[1-9]|1\d|20)$/, says: "1d10 + its level", needs: "level" },
  "divine spark": { name: "Divine Spark", dice: spark, shape: /^[1-4]d8(?:[+-]\d)?$/, says: "1d8 to 4d8 (by Cleric level) plus the WIS modifier", needs: "level, and checks.wis or spellMod" },
  "adrenaline rush": { name: "Adrenaline Rush", temp: true, dice: (by) => (by.prof === undefined ? undefined : `${by.prof}`), shape: /^[2-6]$/, says: "its Proficiency Bonus", needs: "prof" },
  "wholeness of body": { name: "Wholeness of Body", min1: true, dice: (by) => (classLevel(by, "monk") === undefined || wis(by) === undefined ? undefined : `1d${martial(classLevel(by, "monk")!)}${sgn(wis(by)!)}`), shape: /^1d(?:6|8|10|12)(?:[+-]\d)?$/,
    says: "its Martial Arts die plus the WIS modifier", needs: "level and checks.wis" },
  "tireless": { name: "Tireless", temp: true, min1: true, dice: (by) => (wis(by) === undefined ? undefined : `1d8${sgn(wis(by)!)}`), shape: /^1d8(?:[+-]\d)?$/, says: "1d8 plus the WIS modifier", needs: "checks.wis" },
  "dark one's blessing": { name: "Dark One's Blessing", temp: true, min1: true, dice: (by) => (classLevel(by, "warlock") === undefined || by.checks?.cha === undefined ? undefined : `${by.checks.cha + classLevel(by, "warlock")!}`), shape: /^(?:[1-9]|[12]\d)$/,
    says: "its CHA modifier plus its level", needs: "level and checks.cha" },
};

/** the feature's dice: the sheet's, a typed one refused unless it is the same; with a sheet that lacks them, the typed one in the rule's shape */
function fixDice(f: Dice & { name: string }, by: Combatant | undefined, typed: string | undefined): { dice: string } | { error: string } {
  const own = f.fixed ?? (by ? f.dice?.(by) : undefined), given = typed?.replace(/\s+/g, "");
  if (own !== undefined) return given !== undefined && given !== own ? { error: `${f.name} is ${own || "no damage"}${f.says ? ` (${f.says})` : ""}${by && !f.fixed ? ` for ${by.name}` : ""}: the tool rolls it. Leave its dice out.` } : { dice: own };
  if (given === undefined) return { error: `${f.name} needs ${by ? `${by.name}'s ${f.needs} on its sheet` : "by (who uses it)"}, or its dice typed: ${f.says}.` };
  return f.shape!.test(given) ? { dice: given } : { error: `${f.name} is ${f.says}: "${given.slice(0, 20)}" isn't.` };
}

/** a typed input the table or the feature fixes, when it says something else: the refusal */
export function clash(name: string, typed: SaveInput, fix: { ability: Ability; half?: boolean; conditions?: string[]; repeat?: boolean; until?: string; rounds?: number; hurtEnds?: boolean; conc?: boolean }): { error: string } | undefined {
  const set = (x?: string[]) => [...new Set((x ?? []).map((k) => k.trim().toLowerCase()).filter(Boolean))].sort().join(", ");
  const off = (what: string, is: string) => ({ error: `${name}'s ${what} ${is}: the tool knows it. Leave ${what} out.` });
  if (typed.ability !== undefined && typed.ability !== fix.ability) return { error: `${name}'s save is ${fix.ability.toUpperCase()}: the tool knows it. Leave ability out.` };
  if (typed.half !== undefined && typed.half !== (fix.half ?? true)) return off("half", fix.half ?? true ? "is true (a success takes half)" : "is false (a success takes none)");
  if (typed.conditions?.length && set(typed.conditions) !== set(fix.conditions)) return off("conditions", fix.conditions?.length ? `are ${fix.conditions.join(" and ")}` : "are none");
  if (typed.repeat !== undefined && typed.repeat !== !!fix.repeat) return off("repeat", fix.repeat ? "is true" : "is not set");
  if (typed.hurtEnds !== undefined && typed.hurtEnds !== !!fix.hurtEnds) return off("hurtEnds", fix.hurtEnds ? "is true" : "is not set");
  if (typed.until !== undefined && typed.until !== fix.until) return off("until", fix.until ? `is ${fix.until}` : "is not set");
  if (typed.rounds !== undefined && typed.rounds !== fix.rounds) return off("rounds", fix.rounds ? `is ${fix.rounds}` : "is not set");
  if (typed.concentration && !fix.conc) return off("concentration", "is not set");
  return undefined;
}

export const BOOSTS = ["Empowered Evocation", "Elemental Affinity", "Overchannel"] as const;
/** what fixSave settled: the request with its DC (and a feature's fields filled in); notes for the text; plus and max: a boost on the damage */
/** (C23b) own: the tool's own numbers, not a spell's (no spell lookup; a lasting failure needs no caster); pay, also: a feature's or stat
 * action's cost and its lasting record's extras; sculpt: Sculpt Spells' creatures */
export interface FixedSave { request: SaveInput & { dc: number }; notes: string[]; plus?: number; max?: true; own?: true; pay?: Pay; also?: Partial<Lasting>; sculpt?: string[]; deep?: string[]; noAction?: true }

/** a save call with what the rules fix settled (the scene isn't changed): a feature's ability, DC, dice, conditions and duration
 * (FEATURE_SAVES); a table spell's typed dice, ability, conditions and duration refused; the DC from the caster's sheet; a boost checked */
/** by's stat block lists an action of this name itself (a Recharge part; a monster's, one with a cr, limited use): its numbers are the
 * stat block's, typed, not a class or species feature's */
export const ownAction = (by: Combatant | undefined, source: string | undefined): boolean => {
  const is = (x: { name: string }) => x.name.trim().toLowerCase() === source?.trim().toLowerCase();
  return !!by && ((by.recharge ?? []).some(is) || (by.cr !== undefined && (by.uses ?? []).some(is)));
};
const ANCESTRY = ["acid", "cold", "fire", "lightning", "poison"];

/** (C27) source is the tool's own for by, never a spell looked up by that name: an action on its stat block, a listed ability, a feature */
export const ownSave = (by: Combatant | undefined, source: string | undefined): boolean =>
  !!source && (!!statAction(by, source) || notSpell(by, source) || ownAction(by, source) || !!entry(FEATURE_SAVES, source));

export function fixSave(s: Scene, given: SaveInput): FixedSave | { error: string } {
  let req = given;
  const by = req.by ? find(s, req.by) : undefined, notes: string[] = [];
  // (C23b) a creature's own action of that name (actions, a Recharge part) is never the spell: a Giant Spider's Web
  const act = statAction(by, req.source), def = req.source && !notSpell(by, req.source) ? saveSpell(req.source, req.choice) : undefined;
  if (/^channel divinity$/i.test(req.source?.trim() ?? "") && req.notSheet) return { error: "Channel Divinity's DC is its user's spell save DC: notSheet is for a spell from an item or a second spellcasting ability." };
  // (C25 review) a class feature's save (Stunning Strike, Quivering Palm) has a user: with none, nothing is owned, paid or held to once a turn
  if (!by && def?.feature && !def.gear) return { error: `${def.name} needs by: who uses it.` };
  let pay: Pay | undefined, also: Partial<Lasting> | undefined, own = false;
  // a creature's own listed ability of the same name (a monster's Recharge "Breath Weapon") is its stat block's, typed as before
  const mine = ownAction(by, req.source);
  const f = req.source && !mine && !act ? entry(FEATURE_SAVES, req.source) : undefined;
  let out: SaveInput = req;
  if (act) {
    if (!act.ability || act.dc === undefined) return { error: `${act.name} has no saving throw on ${by!.name}'s stat block: call damage (source: "${act.name}", by), which deals it.` };
    const bad = clash(act.name, req, { ...act, ability: act.ability }) ?? actionRefused(act, by!, req.targets.map((t) => find(s, t)), req);
    if (bad) return bad;
    if (req.notSheet) return { error: `${act.name}'s DC is ${by!.name}'s stat block's: notSheet is for a spell from an item or a second spellcasting ability.` };
    if (req.dc !== undefined && req.dc !== act.dc) notes.push(`${by!.name}'s ${act.name} is DC ${act.dc} on its stat block: the ${req.dc} given is not used.`);
    out = { ...req, source: act.name, ability: act.ability, dc: act.dc, damage: act.damage, half: act.half ?? true, conditions: act.conditions, rounds: act.rounds, repeat: act.repeat, hurtEnds: act.hurtEnds, until: act.until, escape: act.escape, ...(act.magical ? { magical: true } : {}) };
    pay = actionPay(act); also = actionAlso(act); own = true;
  }
  if (notSpell(by, req.source)) own = true;
  if (f) {
    if (!by && typeof f.dc !== "number") return { error: `${f.name} needs by: who uses it.` };
    if (f.trait && by && !has(by.traits, f.trait.toLowerCase())) return { error: `${by.name} has no ${f.trait} (the trait).` };
    // (C25) a class or species feature with no trait row is its creature's by its uses entry, the trait or its class level (owns.ts)
    const stranger = by && !f.trait && typeof f.dc !== "number" ? lacks(by, f.name, f.name === "Breath Weapon" && !!by.breath) : undefined;
    if (stranger) return stranger;
    pay = f.pay; also = f.also; own = true;
    if (f.note) notes.push(f.note);
    if (req.level !== undefined) return { error: `${f.name} is a feature, not a spell: leave level out (it spends its own use, never a spell slot).` };
    if (req.notSheet) return { error: `${f.name} is ${by?.name ?? "an item"}'s own: notSheet is for a spell from an item or a second spellcasting ability.` };
    const bad = clash(f.name, req, f);
    if (bad) return bad;
    const most = typeof f.targets === "function" ? f.targets(by!) : f.targets;
    if (most && req.targets.length > most) return { error: `${f.name} takes ${most === 1 ? "one creature" : `up to ${most} creatures`}${typeof f.targets === "function" ? ` for ${by!.name}` : ""}.` };
    const ons = req.targets.map((t) => find(s, t));
    const wrong = f.only ? ons.find((on) => on?.type && on.type.trim().toLowerCase() !== f.only) : undefined;
    if (wrong) return { error: `${wrong.name} is ${wrong.type}: ${f.name} works on a creature of the ${f.only![0]!.toUpperCase()}${f.only!.slice(1)} type only.` };
    let damage: Damage[] | undefined;
    if (f.dice || f.fixed !== undefined) {
      if ((req.damage?.length ?? 0) > 1) return { error: `${f.name} deals one kind of damage.` };
      const d = fixDice(f, by, req.damage?.[0]?.dice);
      if ("error" in d) return d;
      const typed = (req.damageType ?? req.damage?.[0]?.type)?.trim().toLowerCase();
      const type = f.types === "breath" ? by!.breath ?? typed : typed ?? f.types?.[0];
      if (d.dice && f.types === "breath" && !by!.breath && typed && !ANCESTRY.includes(typed)) return { error: `A ${f.name}'s damage is acid, cold, fire, lightning or poison (the Draconic Ancestry's): not ${typed}.` };
      if (d.dice && !type) return { error: `${f.name}'s damage type is ${by!.name}'s Draconic Ancestry: put it on its sheet (breath), or give damageType.` };
      if (d.dice && f.types === "breath" && by!.breath && typed && typed !== by!.breath) return { error: `${by!.name}'s ${f.name} is ${by!.breath} (its sheet's breath): not ${typed}.` };
      if (d.dice && Array.isArray(f.types) && !f.types.includes(type!)) return { error: `${f.name}'s damage is ${f.types.join(" or ")}${f.types.length > 1 ? " (damageType)" : ""}: not ${type}.` };
      const spared = f.spares && ons.length > 0 && ons.every((on) => on?.type?.trim().toLowerCase() === f.spares);
      if (spared) notes.push(`A ${f.spares![0]!.toUpperCase()}${f.spares!.slice(1)} takes no damage from ${f.name}.`);
      else if (d.dice) damage = [{ dice: d.dice, type: type! }];
    } else if (req.damage?.length) return { error: `${f.name} deals no damage.` };
    const { damageType: _dt, ...rest } = req;
    out = { ...rest, source: f.name, ability: f.ability, damage, half: f.half ?? true, conditions: f.conditions, rounds: f.rounds, repeat: f.repeat, hurtEnds: f.hurtEnds, until: f.until, ...(f.magical ? { magical: true } : {}) };
  }
  if (def) {
    const bad = clash(def.name, req, { ...def, conc: !!def.conc, until: def.until });
    if (bad) return bad;
    if (req.damage?.length) {
      const base = def.damage, free = !!base && !def.level && !def.feature && by?.level === undefined; // a cantrip whose caster has no level on its sheet
      if (!base) return { error: `${def.name} deals no damage: leave damage out.` };
      const up = def.level ? base.map((p) => p.per).filter(Boolean).join(" and ") : "";
      if (!free) return { error: `${def.name}'s dice are the tool's (${base.map((p) => `${p.dice} ${p.type}`).join(" and ")}${def.level ? (up ? `, ${up} more a slot level above ${def.level}: give level` : "") : `, more of them at its caster's levels 5, 11 and 17`}): leave damage out.` };
      const p = base[0]!, typed = req.damage[0]!, sizes = [0, 1, 2, 3].map((n) => scale(p.dice, p.dice, n));
      if (req.damage.length > 1 || !sizes.includes(typed.dice.replace(/\s+/g, ""))) return { error: `${def.name} is ${sizes[0]} to ${sizes[3]} (${sizes[1]} at its caster's level 5, ${sizes[2]} at 11, ${sizes[3]} at 17): "${typed.dice.slice(0, 20)}" isn't. With the caster's level on its sheet the tool picks.` };
      if (typed.type.trim().toLowerCase() !== p.type) return { error: `${def.name}'s damage is ${p.type}.` };
    }
  }
  // the DC: a feature's own (8 + modifier + Proficiency Bonus), a casting's or Channel Divinity's (the sheet's spell save DC), else the call's
  const casting = (!!def && !def.feature) || !!req.spell || req.level !== undefined || !!req.bonus || /^channel divinity$/i.test(req.source?.trim() ?? "");
  const ownDc = f && f.dc !== "spell" && typeof f.dc !== "number" ? f.dc : def?.name === "Stunning Strike" ? "wis" : undefined;
  let dc = act ? act.dc : req.dc;
  const item = f && typeof f.dc === "number" ? f.dc : undefined;
  if (item !== undefined && req.dc !== undefined && req.dc !== item) return { error: `${f!.name}'s save is DC ${item}: the tool knows it. Leave dc out.` };
  // (C23b) a Spell Scroll's casting (free: "Spell Scroll"): the DC is the scroll's, by its spell's level
  if (scrolled(s) && !f && !act) {
    const level = req.level ?? def?.level;
    if (level === undefined) return { error: "A Spell Scroll's save DC goes by its spell's level: give level." };
    if (req.dc !== undefined && req.dc !== scroll(level).dc) return { error: `A Spell Scroll of a level ${level} spell has save DC ${scroll(level).dc}: the tool knows it. Leave dc out.` };
    req = { ...req, notSheet: "item" }; dc = scroll(level).dc;
  }
  // (C21) thrown gear and Quivering Palm's end: the thrower's or the Monk's own DC, set by saves.ts (gear.ts) whatever the call says, so none is asked for here
  const gear = (!!def?.gear && !!by) || def?.name === "Quivering Palm";
  if (gear) {
    if (req.notSheet) return { error: `${def!.name}'s DC is its user's own (8 + modifier + Proficiency Bonus): notSheet is for a spell from an item or a second spellcasting ability.` };
    dc ??= 0;
  } else if (item !== undefined) dc = item;
  else if (ownDc && by) {
    const own = ownDc, n = abilityDc(by, own);
    if (n !== undefined && dc !== undefined && dc !== n) notes.push(`${by.name}'s ${f?.name ?? def!.name} DC is ${n} (8 + ${own.toUpperCase()} + Proficiency Bonus): the ${dc} given is not used.`);
    dc = n ?? dc;
    if (dc === undefined) return { error: `${f?.name ?? def!.name}'s DC is 8 + ${by.name}'s ${own.toUpperCase()} modifier + Proficiency Bonus: its sheet has no ${by.prof === undefined ? "prof" : `checks.${own}`}. Give dc.` };
  } else if (by && (f || casting) && !act) {
    if (req.notSheet && dc === undefined) return { error: `notSheet: "${req.notSheet}" says the DC isn't ${by.name}'s sheet's: give dc, the ${req.notSheet === "item" ? "item's" : "other ability's"} save DC.` };
    const x = sheetDc(s, by, dc, req.notSheet);
    if (x.note) notes.push(x.note);
    dc = x.dc;
    if (dc === undefined) return { error: `${by.name} has no spell save DC on its sheet (spellDc): give dc.` };
  }
  if (dc === undefined) return { error: "Give dc: the save's DC (a spell's is its caster's, read from the sheet when by is given and has spellDc)." };
  // the class features that add to a table spell's damage roll
  let plus: number | undefined, max: true | undefined;
  const potent = !!by && !!def?.damage && def.level === 0 && !def.feature && has(by.traits, "potent spellcasting");
  if (req.boost || potent) {
    if (req.boost && (!by || !def?.damage || def.feature)) return { error: "boost adds to the damage of a spell this tool knows by name, cast by by." };
    if (req.boost && !has(by!.traits, req.boost.toLowerCase())) return { error: `${by!.name} has no ${req.boost} (the trait).` };
    // (C23b) "a Wizard spell from the Evocation school"; "a spell that deals damage of the type associated with your Draconic Ancestry"
    if (req.boost === "Empowered Evocation" && !isEvocation(def!.name)) return { error: `Empowered Evocation adds to an Evocation spell's damage: ${def!.name} isn't of that school.` };
    if (req.boost === "Elemental Affinity" && by!.affinity && !def!.damage!.some((p) => p.type === by!.affinity!.trim().toLowerCase()) && req.damageType?.trim().toLowerCase() !== by!.affinity.trim().toLowerCase())
      return { error: `${by!.name}'s Elemental Affinity is ${by!.affinity} (its sheet's affinity): ${def!.name} deals ${def!.damage!.map((p) => p.type).join(" and ")}.` };
    const level = req.level ?? def!.level;
    // ponytail: Overchannel's later uses (2d12 Necrotic a slot level, 1d12 more each time) are told, not counted: a uses entry when an app asks
    if (req.boost === "Overchannel") {
      if (level < 1 || level > 5) return { error: "Overchannel is for a spell cast with a level 1 to 5 slot." };
      max = true;
      notes.push("Overchannel: its damage is the maximum. After its first use since a Long Rest, the caster takes 2d12 Necrotic damage per slot level (1d12 more per level each further use), ignoring Resistance and Immunity: call damage.");
    } else {
      const m = sheetMod(by).mod, what = req.boost ?? "Potent Spellcasting";
      if (m === undefined && req.boost) return { error: `${what} adds ${by!.name}'s spellcasting modifier: its sheet has none (spellMod).` };
      if (m === undefined) notes.push(`Potent Spellcasting not applied: ${by!.name} has no spellMod on its sheet.`);
      else if (m > 0) { plus = m; notes.push(`${what}: +${m} damage.`); }
    }
  }
  // (C23b) Sculpt Spells: "choose a number of them equal to 1 plus the spell's level"
  if (req.sculpt?.length) {
    if (!by || !has(by.traits, "sculpt spells")) return { error: `${by?.name ?? "The caster (by)"} has no Sculpt Spells (the trait).` };
    if (!def || def.feature || !isEvocation(def.name)) return { error: `Sculpt Spells shapes an Evocation spell the tool knows by name: ${req.source ?? "this"} isn't one.` };
    const n = 1 + (req.level ?? def.level);
    if (req.sculpt.length > n) return { error: `Sculpt Spells protects up to ${n} creatures (1 + the spell's level).` };
  }
  return { request: { ...out, notSheet: req.notSheet, dc }, notes, ...(plus ? { plus } : {}), ...(max ? { max } : {}), ...(own ? { own: true as const } : {}), ...(pay ? { pay } : {}), ...(f?.noAction ? { noAction: true as const } : {}), ...(also ? { also } : {}), ...(req.sculpt?.length ? { sculpt: req.sculpt } : {}), ...(f?.deep ? { deep: f.deep } : {}) };
}

/** the damage with a boost: the modifier on the first part's roll, or every die at its maximum */
export const boosted = (damage: Damage[] | undefined, fx: FixedSave): Damage[] | undefined =>
  damage?.map((p, i) => ({ ...p, dice: fx.max ? p.dice.replace(/(\d*)d(\d+)/gi, "$1d$2min$2") : fx.plus && !i ? `${p.dice}+${fx.plus}` : p.dice }));

/** a heal call's feature (source, FEATURE_HEALS): its dice from by's sheet, or the typed ones in the rule's shape. undefined: not such a feature */
export function fixHeal(s: Scene, input: HealInput): { dice: string; temp: boolean; min1: boolean; pay?: Pay } | { error: string } | undefined {
  const f = !input.spell && input.source ? entry(FEATURE_HEALS, input.source) : undefined;
  if (!f) return undefined;
  const by = input.by ? find(s, input.by) : undefined;
  if (f.trait && by && !has(by.traits, f.trait.toLowerCase())) return { error: `${by.name} has no ${f.trait} (the trait).` };
  const stranger = by && !f.trait ? lacks(by, f.name) : undefined; // (C25) Second Wind, Wholeness of Body, Tireless: owns.ts
  if (stranger) return stranger;
  if (f.self && by && input.targets.some((t) => find(s, t) !== by)) return { error: `${f.name} is for ${by.name} only, who uses it.` };
  if (input.dice !== undefined && input.amount !== undefined) return { error: "Give dice or amount, not both." };
  const d = fixDice(f, by, input.dice ?? (input.amount === undefined ? undefined : `${input.amount}`));
  return "error" in d ? d : { dice: d.dice, temp: !!f.temp || !!input.temp, min1: !!f.min1, ...(f.pay ? { pay: f.pay } : {}) };
}
