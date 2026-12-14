// Saving throws (2024): one creature's (saveThrow: its conditions, traits, effects, cover, Exhaustion and Legendary Resistance) and a whole
// effect's (resolveSave: one creature or many, the damage rolled once for all of them, half or none on a success, conditions on a failure, lasting
// ones with a caster's concentration or a repeat save). Ported from obvious_mimic_runner src/play/conditions.ts' saveRule and rollmods.ts'
// checkMods. Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed
// under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
import { d20Expr, d20s, playerFaces, roll, rollPart } from "./dice.ts";
import type { Rng } from "./dice.ts";
import type { NotSheet } from "./sheet.ts";
import { classLevel } from "./sheet.ts";
import { COVER, cantAct, exhaustion, fold, has, inPlay, title } from "./conditions.ts";
import { kill } from "./death.ts";
import { armored, bearing, charmedBy, checkActs, d20Dis, endConcentration, rollDice, endLasting, weakened } from "./lasting.ts";
import { heroic, inspired, luck } from "./inspiration.ts";
import { defended, find, land, names, notPlayer, drain } from "./scene.ts";
import { barredBy, eitherOnly, hasted, offTurn, pair, paired, swapOf, takeAction, takeBonus, takeLegendary, takeMagic, takeSwap } from "./economy.ts";
import { lacks } from "./owns.ts";
import { castSlot, versionOf } from "./slots.ts";
import { badCondition, badDamageType } from "./names.ts";
import { spendAbility, spendCounter, spendHalf, spendUse, usesOf } from "./uses.ts";
import { spendFocus } from "./focus.ts";
import { apotheosis, rollEmpowered, spendMeta, transmuted, incarnate } from "./metamagic.ts";
import { fate, fateHolder, pierces } from "./boons.ts";
import { might, stroke, strokeRefused } from "./capstones.ts";
import { ONCE_A_TURN, castAt, castSave, failRider, spellThrow, winRider } from "./spells.ts";
import { holding } from "./ready.ts";
import { afterSave, budgetOf, lastingMore, repeatNote, standing, stand } from "./spells-more.ts";
import { PALM, thrown } from "./gear.ts";
import type { Ability, Asked, Combatant, Cover, Damage, Outcome, Scene } from "./types.ts";
import { boost, boostRefused } from "./boosts.ts";
import { boosted, fixSave, ownSave } from "./fixed.ts";
import { sanctuary, unward } from "./wards.ts";
import { strayCast } from "./save-names.ts";

const AUTO_FAIL = ["paralyzed", "petrified", "stunned", "unconscious"];

/** one creature's save: saved; the d20s rolled (none on an automatic failure, auto naming its condition); legendary: Legendary Resistance turned a
 * failure into it */
export interface Thrown { saved: boolean; d20: number[]; total?: number; auto?: string; legendary?: true; text: string }
/** spell: a spell's save, or another magical effect's (Magic Resistance); mode: from circumstances only; cover: its (DEX saves); d20: the player's own faces; adv, dis: more named
 * Advantage (War Caster, a damage-triggered repeat save) and Disadvantage (Shatter on a Construct); fails: it fails unrolled, and why (Blight on a
 * Plant); succeeds: it succeeds unrolled, and why (Sleep on an elf); keep: Legendary Resistance isn't spent (failing changes nothing);
 * indomitable: a failure is rerolled with its level added (Indomitable, while it has a use); moot: the save's stated stakes (damage,
 * conditions) are the same either way, so a player's die (Heroic, Bardic, Indomitable) isn't spent on it */
export interface ThrowOpts { /** (C23b) who forces the save (Holy Ward) */ from?: Combatant; moot?: boolean; heroic?: boolean; spell?: boolean; mode?: Asked; cover?: Cover; d20?: number[]; adv?: string[]; dis?: string[]; fails?: string; succeeds?: string; keep?: boolean; inspired?: boolean; indomitable?: boolean; careful?: boolean; /** a failure rerolled or added to: Dark One's Own Luck, Disciplined Survivor, a Bard's Countercharm */ darkLuck?: boolean; survivor?: boolean; charm?: { bard: Combatant; sung?: true }; /** Stroke of Luck: a failure's d20 becomes a 20; the Boon of Fate's holder and its choice (a penalty on a success, else a bonus on a failure) */ stroke?: boolean; fate?: { holder: Combatant; penalty?: boolean }; /** the conditions a failure would give, or this save would end (Fey Ancestry and the rest) */ against?: string[] }

/** the traits that give Advantage on saves against one condition */
const RESILIENT: [string, string][] = [["poisoned", "Dwarven Resilience"], ["charmed", "Fey Ancestry"], ["frightened", "Brave"]];

/** a save rolled again with its own modifiers: more added to it; advantage: one more source of it */
type Reroll = (more: number, advantage?: string) => Thrown & { total: number };

/** a failed, rolled save turned around: Dark One's Own Luck's die, then Disciplined Survivor's reroll (a Focus Point), then a Bard's Countercharm
 * (its Reaction: a reroll with Advantage against Charmed or Frightened). mutates the uses. ponytail: not on death saves or the saves the library rolls
 * by itself (repeats, concentration), and a reroll's d20 is the tool's, even for a player who rolled their own */
function rescued(s: Scene, on: Combatant, dc: number, was: Thrown, rng: Rng, o: ThrowOpts, reroll: Reroll): Thrown {
  let r = was;
  if (o.darkLuck) {
    const x = boost(on, ["darkLuck"], r.total!, dc, rng);
    r = { ...r, saved: x.total >= dc, total: x.total, text: `${r.text}${x.text}, ${x.total >= dc ? "success" : "fail"}` };
  }
  const again = (label: string, advantage?: string) => { const x = reroll(0, advantage); r = { ...x, text: `${r.text}; ${label}: ${x.text}` }; };
  if (!r.saved && o.survivor && (on.focus?.left ?? 0) > 0) { on.focus!.left -= 1; again(`Disciplined Survivor (${on.focus!.left} Focus left)`); }
  if (!r.saved && o.charm && !o.charm.sung && o.against?.some((x) => /^(charmed|frightened)$/i.test(x.trim()))) {
    o.charm.sung = true; // one Reaction, one reroll
    if (s.turn?.tracked) o.charm.bard.reacted = true;
    again(`${o.charm.bard.name}'s Countercharm`, "Countercharm: Advantage");
  }
  return r;
}

/** on's save against dc (mutates on: a Legendary Resistance use). Paralyzed, Petrified, Stunned and Unconscious fail STR and DEX saves unrolled;
 * Restrained: Disadvantage on DEX saves; Magic Resistance: Advantage on a spell's; Danger Sense: Advantage on DEX saves unless it can't act;
 * its effects (lasting.ts): Bless's and Bane's dice, Haste's and Dodge's Advantage; cover on DEX saves; Exhaustion -2 per level. No save bonus in
 * the scene rolls +0, and the text says so. Legendary Resistance, while it has a use, turns a failure into a success. ponytail: it's spent on any
 * failure that changes something, unless the call keeps it (resolveSave's keep: nothing to change, or keepLegendary names the creature) */
export function saveThrow(s: Scene, on: Combatant, ability: Ability, dc: number, rng: Rng, o: ThrowOpts = {}): Thrown | { error: string } {
  const a = ability.toUpperCase(), cond = ability === "str" || ability === "dex" ? AUTO_FAIL.find((k) => has(on.conditions, k)) : undefined, auto = o.careful ? undefined : cond ? title(cond) : o.fails; // Careful Spell beats an automatic failure
  let r: Thrown, reroll: Reroll | undefined, kept = 0; // kept: the d20 of the roll that stands (Stroke of Luck turns it)
  const fl = (t: number) => might(on, ability, t).total; // Indomitable Might's floor on a rolled STR save (an automatic failure has no total)
  if (auto) r = { saved: false, d20: [], auto, text: `${on.name} ${a} save vs DC ${dc}: fails automatically (${auto})` };
  else if (o.succeeds) r = { saved: true, d20: [], text: `${on.name} ${a} save vs DC ${dc}: succeeds automatically (${o.succeeds})` };
  else {
    const adv = [...(o.adv ?? [])], dis = [...(o.dis ?? []), ...d20Dis(s, on)];
    if (ability === "dex" && has(on.conditions, "restrained")) dis.push("Restrained: Disadvantage");
    if (o.spell && has(on.traits, "magic resistance")) adv.push("Magic Resistance: Advantage");
    if (ability === "dex" && !cantAct(on) && has(on.traits, "danger sense")) adv.push("Danger Sense: Advantage");
    // (C23b) Gnomish Cunning; Holy Nimbus's Holy Ward: "any saving throw you are forced to make by a Fiend or an Undead"
    if (ability !== "str" && ability !== "dex" && ability !== "con" && has(on.traits, "gnomish cunning")) adv.push("Gnomish Cunning: Advantage");
    if (o.from && /^(?:fiend|undead)$/i.test(o.from.type?.trim() ?? "") && bearing(s, on).some((l) => l.name === "Holy Nimbus" && l.by === on.id)) adv.push("Holy Nimbus: Advantage");
    for (const [k, trait] of RESILIENT) if (has(on.traits, trait.toLowerCase()) && o.against?.some((x) => x.trim().toLowerCase() === k)) adv.push(`${trait}: Advantage`);
    if (on.untrained && (ability === "str" || ability === "dex")) dis.push("Armor without training: Disadvantage");
    for (const l of bearing(s, on)) if (l.mods?.disSaves?.includes(ability)) dis.push(`${l.name}: Disadvantage`);
    for (const l of bearing(s, on)) if (l.mods?.advSaves?.includes(ability)) adv.push(`${l.name}: Advantage`);
    for (const l of bearing(s, on)) if (l.mods?.advVs?.some((k) => o.against?.some((x) => x.trim().toLowerCase() === k))) adv.push(`${l.name}: Advantage`);
    const m = fold(adv, dis, o.mode), fx = rollDice(s, on, "save"), exh = exhaustion(on), cov = ability === "dex" && o.cover ? COVER[o.cover] : 0, bonus = on.saves?.[ability];
    const flat = bearing(s, on).map((l) => ({ name: l.name, n: (l.mods?.saves?.[ability] ?? 0) + (l.mods?.saveAll ?? 0) })).filter((x) => x.n), plus = flat.reduce((n, x) => n + x.n, 0);
    const why = [m.note, ...fx.notes, ...flat.map((x) => `${x.name}: ${x.n < 0 ? "" : "+"}${x.n}`), exh && `Exhaustion ${exh}: -${2 * exh}`,
      cov && `${o.cover} cover: +${cov}`, bonus === undefined && `no ${a} save in the scene: +0`].filter(Boolean).join("; ");
    const own = o.d20 && playerFaces(o.d20, m.mode, `${on.name}'s ${a} save`, m.note, rng);
    if (own && "error" in own) return own;
    const first = roll(d20Expr((bonus ?? 0) - 2 * exh + cov + plus, m.mode, fx.dice), own || rng), lk = luck(on, first, rng), d0 = lk.d;
    const h = fl(d0.total) < dc && !o.moot ? heroic(on, o.heroic, d0, rng, (_, t) => t >= dc) : { d: d0, text: "" }, d = h.d;
    // no player's die is spent when the stated stakes are the same either way (moot)
    const bi = fl(d.total) >= dc || o.moot ? { total: d.total, text: "" } : inspired(on, o.inspired, d.total, rng), mt = might(on, ability, bi.total), saved = mt.total >= dc;
    kept = d.kept[0]!;
    r = { saved, d20: d20s(d), total: bi.total, text: `${on.name} ${a} save ${d0.text}${lk.text}${h.text}${bi.text}${mt.text} vs DC ${dc}${[why, mt.note].filter(Boolean).join("; ") && ` (${[why, mt.note].filter(Boolean).join("; ")})`}: ${saved ? "success" : "fail"}` };
    reroll = (more, advantage) => {
      const x = roll(d20Expr((bonus ?? 0) - 2 * exh + cov + plus + more, advantage ? fold([...adv, advantage], dis, o.mode).mode : m.mode, fx.dice), rng), t = might(on, ability, x.total);
      kept = x.kept[0]!;
      return { saved: t.total >= dc, d20: d20s(x), total: x.total, text: `${x.text}${t.text}, ${t.total >= dc ? "success" : "fail"}` };
    };
    // Indomitable: the failed save rerolled with its Fighter level added, and the new roll stands
    // ponytail: the tool rolls the new d20, even for a player who rolled their own
    const fighter = classLevel(on, "fighter"); // (C28) its Fighter level, not its character level
    if (!saved && o.indomitable && !o.moot && (on.indomitable ?? 0) > 0 && fighter) {
      spendCounter(on, "indomitable");
      const again = reroll(fighter);
      r = { ...again, text: `${r.text}; Indomitable (+${fighter}, ${on.indomitable} left): ${again.text}` };
    }
    else if (!saved && o.indomitable && !o.moot) r = { ...r, text: `${r.text}; Indomitable: no use left, no reroll` }; // (C21) said, not passed over
  }
  endLasting(s, (l) => l.on === on.id && l.next === "save"); // Staggering Blow: only the next one, rolled or not
  if (!r.saved && !o.moot && reroll) r = rescued(s, on, dc, r, rng, o, reroll);
  // last, on a rolled save that matters: the Boon of Fate's 2d4 (a penalty can't pull the total under Indomitable Might's floor), then Stroke of
  // Luck's 20 on what is still a failure (a 20 is no automatic success on a save)
  if (reroll && !o.moot && r.total !== undefined) {
    const f = fate(o.fate?.holder, o.fate?.penalty, r.total, dc, r.saved, rng, !!o.fate?.penalty && fl(-99) >= dc);
    // (saved is asked of the floored total, as everywhere: a 2d4 that can't turn it, or one that leaves the score above the DC, changes nothing)
    if (f.text) r = { ...r, saved: fl(f.total) >= dc, total: f.total, text: `${r.text}${f.text}${f.total === r.total ? "" : `, ${fl(f.total) >= dc ? "success" : "fail"}`}` };
    if (!r.saved && o.stroke) {
      const st = stroke(on, r.total!, kept, (t) => t >= dc);
      r = { ...r, saved: st.turned, total: st.total, text: `${r.text}${st.text}${st.turned ? ", success" : ""}` };
    }
  }
  else if (!o.moot && (o.stroke || o.fate)) r = { ...r, text: `${r.text}; ${[o.stroke && "Stroke of Luck", o.fate && "the Boon of Fate"].filter(Boolean).join(" and ")} not applied: no roll` };
  if (r.total !== undefined) r = { ...r, total: fl(r.total) }; // (the totals above are as rolled: a die or a 2d4 adds to the roll, not to the floor)
  if (!r.saved && !o.keep && (on.legendary ?? 0) > 0) {
    spendCounter(on, "legendary");
    r = { ...r, saved: true, legendary: true, text: `${r.text}; Legendary Resistance: success instead (${on.legendary} left)` };
  }
  return r;
}

/** targets save against dc. damage: rolled once for all of them, each target's share through its own defenses; half (the default with damage):
 * a success takes half, else none; conditions: what a failure gives each target ("Exhaustion": a level of it). source names it ("Fireball").
 * cover: a target's own. rolls: a player's own d20 faces for their character. by and source: who forces it and what (a Recharge ability of by's,
 * Fire Breath, is spent: refused until it's back). A lasting failure, named source (lasting.ts, turns.ts): concentration (by's concentration
 * holds the conditions), repeat (a save at the end of each of the target's turns ends them), until (the start or end of by's next turn: Stunning
 * Strike), rounds (counted on by's turn starts: 1 minute is 10), hurtEnds (taking damage ends them: Turn Undead) */
export interface SaveInput {
  /** the typed dc is an item's own or a second spellcasting ability's, used instead of the sheet's (sheet.ts) */ notSheet?: NotSheet;
  /** (C23b) Sculpt Spells: the creatures its caster protects (fixed.ts) */ sculpt?: string[];
  targets: string[]; ability?: Ability; /** left out: by's sheet's (a spell's: spellDc; a feature's own), fixed.ts */ dc?: number; /** a class feature that adds to a table spell's damage (fixed.ts BOOSTS) */ boost?: "Empowered Evocation" | "Elemental Affinity" | "Overchannel"; level?: number; source?: string; spell?: boolean; /** a spell the table doesn't know, cast with a Bonus Action */ bonus?: boolean; /** a magical effect that isn't a spell (Magic Resistance) */ magical?: boolean; damage?: Damage[]; half?: boolean; conditions?: string[];
  mode?: Asked; cover?: { target: string; cover: Cover }[]; rolls?: { target: string; d20: number[] }[]; by?: string; concentration?: boolean; repeat?: boolean; /** the caster's pick among a table spell's effects (Command, Blindness/Deafness) */ choice?: string;
  until?: "start" | "end"; rounds?: number; hurtEnds?: boolean; /** a Grappled failure's escape DC (checks.ts): by holds it */ escape?: number; /** the damage type of a spell whose caster chooses it */ damageType?: string; inspired?: string[]; indomitable?: string[]; heroic?: string[];
  /** a new casting of a concentration spell by already concentrates on (a second Web): the first one ends */
  cast?: boolean;
  /** by's Metamagic on this spell (metamagic.ts): Careful's chosen creatures (careful), Transmuted's new damage type (transmute) */
  metamagic?: string[]; careful?: string[]; transmute?: string;
  /** Action Surge pays for this casting's action, after an Attack action (economy.ts) */
  extraAction?: boolean;
  /** a feature or an item casts it: no slot spent (slots.ts) */
  free?: boolean;
  /** a legendary action of by's (economy.ts), as attack's */
  legendaryAction?: boolean;
  /** creatures who add Dark One's Own Luck, or reroll with Disciplined Survivor, if they fail; the Bard whose Countercharm answers */
  darkLuck?: string[]; survivor?: string[]; countercharm?: string;
  /** targets who turn a failed save's d20 into a 20 (Stroke of Luck); the Boon of Fate's holder, whose roll it answers (fateOn: required with
   * several targets) and whether its 2d4 is a penalty on a success (left out: a bonus on a failure) */
  strokeOfLuck?: string[]; fate?: string; fatePenalty?: boolean; fateOn?: string;
  /** Counterspell: what the countered creature was casting with (its action by default) */
  countered?: "action" | "bonus" | "reaction";
  /** the damage taken lowers the HP maximum, whether or not the save succeeds (Draining Kiss; for the Wight's Life Drain give half: false); a damage type: that type's only */
  lowersMax?: boolean | string;
  /** targets with Legendary Resistance that choose not to spend it on this save ("it can choose to succeed instead") */
  keepLegendary?: string[];
}
/** one target's save: damage: its share before and after its defenses; conditions: the ones a failure gave it (none when immune or already in them) */
export interface TargetSave {
  target: string; saved: boolean; d20: number[]; total?: number; auto?: string; legendary?: true; damage?: { amount: number; dealt: number }; conditions?: string[];
  hp: number; dropped: boolean; text: string;
}
export interface SaveResult { source?: string; ability: Ability; dc: number; damage?: { amount: number; dice: string }; saves: TargetSave[]; text: string }

/** Counterspell's waste on the countered creature (mutates s): the action, Bonus Action or Reaction it cast with, so its turn can't use it again */
function waste(s: Scene, on: Combatant, with_: "action" | "bonus" | "reaction"): string {
  if (with_ === "reaction") { if (s.turn?.tracked) on.reacted = true; return ""; }
  const t = s.turn?.tracked && s.turn.actor === on.id ? s.turn : undefined;
  if (!t) return "";
  if (with_ === "bonus") t.bonus ??= "a countered spell";
  else if (t.attacks || t.acted || t.magic) return ""; // its action is used already: nothing more to take
  else t.magic = "a countered spell";
  return ` Its ${with_ === "bonus" ? "Bonus Action" : "Magic action"} this turn is spent.`;
}

/** a saving throw effect on its targets. A target at 0 HP that isn't dying is skipped. Evasion (not while it can't act): on a DEX save for half,
 * none on a success and half on a failure. Legendary Resistance is kept when failing would change nothing (the same damage, no condition).
 * source naming a spell the table knows (spells.ts: Fireball, Sacred Flame) fills the rest from it, at level (its slot) */
export function resolveSave(scene: Scene, given: SaveInput, rng: Rng = Math.random): Outcome<SaveResult> {
  // (C22) what the rules fix is settled first: a feature's numbers, a table spell's refusals, the DC from the sheet (fixed.ts)
  // a concentration spell already running (by concentrates on it, not cast anew) is called at the level it was cast with
  const holder = given.by ? find(scene, given.by) : undefined;
  const again = !given.cast && ((!!holder?.concentrating && holder.concentrating.trim().toLowerCase() === given.source?.trim().toLowerCase()) || standing(scene, holder, given.source));
  // (C27) a spell's name this tool has no row for: another tool's is sent there, an SRD spell's is a casting with its price (save-names.ts)
  const stray = strayCast(scene, given, ownSave(holder, given.source), again);
  if (stray && "error" in stray) return stray;
  const fixed = fixSave(scene, stray ? { ...given, ...stray } : given);
  if ("error" in fixed) return fixed;
  // (C27 review) "The vampire casts Charm Person ... and the duration is 24 hours": the Recharge part's own duration for the spell it casts
  const longer = holder?.recharge?.find((r) => r.rounds && r.casts?.some((x) => x.trim().toLowerCase() === given.source?.trim().toLowerCase()));
  const request = fixed.request;
  const s = structuredClone(scene), ons: Combatant[] = [], covers = new Map<string, Cover>(), faces = new Map<string, number[]>();
  const named = badCondition(request.conditions) ?? badDamageType(request.damage?.map((p) => p.type));
  if (named) return named;
  const at = again ? castAt(holder, request.source) : undefined;
  if (at !== undefined && request.level !== undefined && request.level !== at) return { error: `${holder!.concentrating} was cast at level ${at}: its later calls can't be at level ${request.level} (leave level out; a new casting says cast: true).` };
  // (C25) with no level given, a spell its stat block casts at a version's level is cast at that one (Combatant.versions)
  const version = at === undefined && request.level === undefined && !again ? versionOf(holder, request.source) : undefined;
  const asked: SaveInput = at !== undefined ? { ...request, level: at } : version !== undefined ? { ...request, level: version } : request;
  // (C23b) the tool's own numbers (a stat block's action, a feature, gear, a poison) are never looked up as a spell of that name
  const cast: ReturnType<typeof castSave> = !fixed.own ? castSave(s, asked) : asked.ability ? { input: asked as SaveInput & { ability: Ability }, text: "" }
    : { error: `${asked.source} is ${asked.by}'s own action (its Recharge part), not the spell: give its save's ability, DC and what a failure does as its stat block has them, or put it in the creature's actions.` };
  if ("error" in cast) return cast;
  const { def } = cast, input = { ...cast.input, ...(longer && cast.input.rounds ? { rounds: longer.rounds } : {}), dc: request.dc, ...(fixed.plus || fixed.max ? { damage: boosted(cast.input.damage, fixed) } : {}) };
  // Flaming Sphere moved and rammed again: a later call of the spell its caster already concentrates on takes the Bonus Action
  const caster = asked.by ? find(scene, asked.by) : undefined;
  // (C20 review) off its caster's turn a running spell with a save on other turns (Moonbeam, Flaming Sphere: enters) spends nothing
  const entered = !!def?.enters && !asked.cast && caster?.concentrating === def.name && offTurn(s, caster);
  if (asked.bonus && (def || !asked.by || !(asked.spell || asked.level !== undefined))) return { error: def ? `bonus is for a spell this tool doesn't know by name: ${def.name}'s casting time is the table's.` : "bonus is a casting's Bonus Action: give by (the caster) and level (its slot; spell: true alone for a cantrip)." };
  if (def?.later === "bonus" && !asked.cast && caster?.concentrating === def.name && !entered) {
    const taken = takeBonus(s, find(s, asked.by!)!, def.name, !!asked.free);
    if (taken) return taken;
  }
  const pick = (t: string, what: string): Combatant | { error: string } => {
    const on = find(s, t);
    return !on ? { error: `No combatant "${t}". In the scene: ${names(s)}.` } : ons.includes(on) ? on : { error: `${on.name} isn't one of the targets: ${what} is a target's.` };
  };
  if (!input.targets.length) return { error: "Name at least one creature that saves." };
  if (input.by && !find(s, input.by)) return { error: `No combatant "${input.by}". In the scene: ${names(s)}.` }; // (C23b review) it threw on an untracked turn
  if (input.by && s.turn?.actor === find(s, input.by)?.id && input.targets.some((t) => find(s, t)?.id !== s.turn!.actor)) s.turn!.engaged = true; // forcing a save extends a Rage
  for (const t of input.targets) {
    const on = find(s, t);
    if (!on) return { error: `No combatant "${t}". In the scene: ${names(s)}.` };
    if (ons.includes(on)) return { error: `${on.name} is named twice.` };
    ons.push(on);
  }
  const forced = input.by ? find(s, input.by) : undefined, charmer = forced && input.damage?.length ? ons.find((on) => charmedBy(s, forced, on)) : undefined;
  if (charmer) return { error: `${forced!.name} is Charmed by ${charmer.name}: it can't target it with damage.` };
  for (const x of input.cover ?? []) { const on = pick(x.target, "cover"); if ("error" in on) return on; covers.set(on.id, x.cover); }
  for (const x of input.rolls ?? []) { const on = pick(x.target, "a player's roll"); if ("error" in on) return on; const unplayed = notPlayer(s, on); if (unplayed) return unplayed; faces.set(on.id, x.d20); }
  for (const x of input.inspired ?? []) { const on = pick(x, "a Bardic Inspiration die"); if ("error" in on) return on; }
  // (C21) Indomitable asked of a creature that can't have it is refused, not passed over: none in the scene, or no Fighter level to add. One
  // with its uses spent rolls on, and the text says no reroll was made (it is asked before the roll, so a spent Fighter isn't an error)
  for (const x of input.indomitable ?? []) {
    const on = pick(x, "Indomitable");
    if ("error" in on) return on;
    if (on.indomitable === undefined) return { error: `${on.name} has no Indomitable (indomitable, its uses, in the scene): leave it out of indomitable.` };
    if (!classLevel(on, "fighter")) return { error: `Indomitable adds ${on.name}'s Fighter level to the new roll: it has no ${on.levels ? "fighter entry in levels" : "level"} in the scene.` };
  }
  const keepers: Combatant[] = [];
  for (const x of input.keepLegendary ?? []) { const on = pick(x, "keepLegendary"); if ("error" in on) return on; keepers.push(on); }
  for (const x of input.heroic ?? []) { const on = pick(x, "Heroic Inspiration"); if ("error" in on) return on; }
  if (input.escape !== undefined && !input.conditions?.some((k) => k.trim().toLowerCase() === "grappled")) return { error: "escape is a grapple's escape DC: Grappled goes among the conditions." };
  const lasts = !!(input.concentration || input.repeat || input.until || input.rounds || input.hurtEnds || input.escape !== undefined || (fixed.also && input.conditions?.length)), by = input.by ? find(s, input.by) : undefined;
  if (input.by && !by) return { error: `No combatant "${input.by}". In the scene: ${names(s)}.` };
  // (C21) "A creature makes this save only once per turn": Spirit Guardians and the other spells that say it (spells.ts ONCE_A_TURN), by caster,
  // spell and creature. ponytail: kept on a tracked turn and with by (the count lives on the turn); untracked play has no turn to count in
  // (C26) the spell's rule, not a stat block action's of the same name (def is the spell's row, unset for a creature's own action)
  if (by && def && s.turn?.tracked && ONCE_A_TURN.includes(input.source?.trim().toLowerCase() ?? "")) {
    const key = (on: Combatant) => `${by.id}:${input.source!.trim().toLowerCase()}:${on.id}`, again = ons.find((on) => s.turn!.saved?.includes(key(on)));
    if (again) return { error: `${again.name} has made its save against ${input.source!.trim()} this turn: a creature makes that save only once per turn (when it enters the area or the area comes onto it, or when it ends its turn there). Name the others, or wait for the next turn.` };
    s.turn.saved = [...(s.turn.saved ?? []), ...ons.map(key)];
  }
  if (lasts && ((!by && !fixed.own) || !input.source)) return { error: "A lasting failure (concentration, repeat, until, rounds, hurtEnds, escape) needs by (its caster) and source (the spell's name)." };
  // casting a spell, concentrating or using Channel Divinity takes a creature that can act. Another effect with a source may outlast it (a death
  // burst, a lingering aura). ponytail: so a monster's own ability forced while it can't act is the app's to refuse
  const grabs = lasts && !!input.conditions?.some((k) => k.trim().toLowerCase() === "grappled");
  const ownAbility = !!by && !!input.source && !def && (!!usesOf(by, input.source) || (by.recharge ?? []).some((r) => r.name.trim().toLowerCase() === input.source!.trim().toLowerCase())); // a monster's own action
  const down = by && (def || input.spell || input.level !== undefined || grabs || ownAbility || input.concentration || input.metamagic?.length || /^(turn undead|divine spark|channel divinity)$/i.test(input.source?.trim() ?? "")) ? cantAct(by) : undefined;
  if (down) return { error: `${by!.name} is ${title(down)}: it can't act.` };
  // (a creature out of play may still be the by of what it left behind: a Death Burst. Its castings and listed abilities are refused above)
  if (input.until && input.rounds) return { error: "Give until or rounds, not both." };
  if (input.rounds !== undefined && (!Number.isInteger(input.rounds) || input.rounds < 1)) return { error: "rounds is a whole number of rounds, 1 or more (1 minute is 10)." };
  const charge = by && input.source && s.turn?.tracked ? by.recharge?.find((r) => r.name.trim().toLowerCase() === input.source!.trim().toLowerCase()) : undefined; // tracked turns only
  if (charge?.spent) return { error: `${charge.name} hasn't recharged: it comes back on a ${charge.min}+ on the d6 at the start of ${by!.name}'s turn.` };
  if (charge) charge.spent = true;
  if (input.legendaryAction) {
    if (!by) return { error: "legendaryAction needs by: the creature taking it." };
    const stuck = cantAct(by);
    if (stuck) return { error: `${by.name} is ${title(stuck)}: it can't take a legendary action.` };
    const lg = takeLegendary(s, by);
    if (lg) return lg;
  }
  if ((input.metamagic?.length || input.careful?.length) && !by) return { error: "Metamagic needs by: the Sorcerer who casts it." };
  const meta = by ? spendMeta(by, input.metamagic, "save", { two: incarnate(s, by), damage: !!input.damage?.length, transmute: input.transmute,
    types: (input.damage ?? []).map((p) => p.type), grows: def ? !!def.more : true, freeOn: apotheosis(s, by) }) : undefined; // ponytail: whether a spell the table doesn't know can be Twinned is the app's to know
  if (meta && "error" in meta) return meta;
  if (meta?.has("quickened") && def?.reaction) return { error: `Quickened Spell changes a casting time of an action: ${def.name} is a reaction.` };
  if (meta?.has("extended") && def && !def.conc && !input.rounds) return { error: `Extended Spell is for a spell with a duration of 1 minute or longer: ${def.name} has none.` };
  const divine = /^(turn undead|divine spark|channel divinity)$/i.test(input.source?.trim() ?? ""), magic = !!input.spell || !!input.magical || divine;
  if (/^divine spark$/i.test(input.source?.trim() ?? "") && by && ons.includes(by)) return { error: "Divine Spark is pointed at another creature, never its user." };
  if (meta?.has("careful") && !input.careful?.length) return { error: "Careful Spell protects the creatures you name in careful: name them (up to its caster's CHA modifier)." };
  if (meta?.has("extended") && input.rounds && input.rounds < 10) return { error: "Extended Spell doubles a duration of 1 minute or longer: rounds is under 10." };
  const pass = !!asked.free || !!asked.legendaryAction; // off by's turn (economy.ts notTurn)
  const taken = by && meta?.has("quickened") ? takeBonus(s, by, "Quickened Spell", pass) : undefined;
  if (taken) return taken;
  // a spell's casting: the Magic action (a later call of Call Lightning's or Moonbeam's too) and, cast anew above a cantrip, the turn's slot
  // (a reaction spell on its caster's own turn spends the slot, no action)
  // (a spell the table doesn't know spends a slot when it says spell and its level)
  let slotted = "", turnStart = "", castOwn: number | undefined;
  const fee = fixed.pay?.(s, by, asked); // (C23b) a feature's or stat action's own cost
  if (fee && "error" in fee) return fee;
  // the slot a lasting failure's spell was cast with, kept for Dispel Magic when the table can't tell it (an upcast, a spell it doesn't know)
  const spellAt = def ? (def.level && (asked.level ?? def.level) > def.level ? asked.level : undefined) : asked.spell || asked.level !== undefined ? asked.level ?? 0 : undefined;
  if (by && !def?.feature) {
    // (C20) a spell the table doesn't know: spell: true or a level says it is cast (a level alone too: it always means a slot)
    const casts = !def && (!!asked.spell || asked.level !== undefined);
    const level = def ? (def.level ? asked.level ?? def.level : 0) : asked.level ?? 0;
    const half = def?.burst ? paired(s, by, def.name, "save", level) : false;
    if (typeof half === "object") return half;
    if (!half) {
      // a spell the table does not know runs too, when the call says it concentrates
      const going = again && (def ? !!def.conc || (!!def.stands && standing(s, by, def.name)) : true); // (a readied area spell isn't standing yet: its release sets it down)
      // (C26) a spell with no save as it appears isn't cast by a save: no creature saves until its own turn there. (A readied one is released here.)
      if (def?.late && !going && !holding(s, by, def.name)) return { error: `${def.name} has no save as it appears: cast it with act (action: "Magic", spell: "${def.name}"), which rolls none, then call save for a creature when the spell gives it one. ${def.says ?? ""}`.trim() };
      // (C20) a new concentration the table doesn't know costs something: a slot (level), a cantrip's action (spell: true), a listed use, a
      // legendary action, or nothing of the caster's (free)
      if (!def && input.concentration && !going && !casts && !ownAbility && !pass) return { error: `${asked.source} is concentrated on, so it is cast: give its slot level (level), spell: true alone for a cantrip, or free: true when nothing of ${by.name}'s pays for it (an item). A feature listed in its uses pays by itself.` };
      const late = going ? ["quickened", "extended", "heightened"].find((k) => meta?.has(k)) : undefined;
      if (late) return { error: `${title(late)} Spell changes a spell as it is cast: ${def?.name ?? asked.source} is already running.` };
      const acts = def ? !def.reaction && !meta?.has("quickened") && (!going || def.later === "magic") && !entered && !(def.bonus && !going) : casts && !going && !meta?.has("quickened") && !asked.bonus;
      // (C20 review) bonus: a Bonus Action spell the table doesn't know (Ensnaring Strike after its hit, Divine Word)
      const quick = (def?.bonus && !going) || (!def && casts && !going && asked.bonus) ? takeBonus(s, by, def?.name ?? asked.source?.trim() ?? "a spell", pass) : undefined;
      if (quick) return quick;
      const refused = acts ? takeMagic(s, by, def?.name ?? asked.source?.trim() ?? "a spell", asked.extraAction, pass) : undefined;
      if (refused) return refused;
      const slot = castSlot(s, by, def?.name ?? asked.source ?? "the spell", going ? 0 : level, rng, asked.free, def?.level, !!meta?.has("quickened"), going);
      if ("error" in slot) return slot;
      slotted = slot.text.trim();
      if (def?.burst) turnStart = pair(s, by, def.name, "save", level, rng);
      if (def?.stands && !going) stand(s, by, def, level);
      // an ability with its own uses (a monster's X/Day), and Channel Divinity's two saves (the Magic action). A spell of level 1 or higher paid above
      const ability = def?.name ?? asked.source?.trim() ?? "";
      if (!def && /^divine spark$/i.test(ability) && asked.targets.length > 1) return { error: "Divine Spark takes one creature." };
      if (divine) {
        const stranger = /^channel divinity$/i.test(ability) ? lacks(by, "Channel Divinity") : undefined; // (C25) owns.ts; the other two are fixed.ts's
        if (stranger) return stranger;
        const magic = takeMagic(s, by, ability, asked.extraAction, pass);
        if (magic) return magic;
      }
      if (!going && !level && !asked.free && ability) {
        // the save of an ability whose attack paid already (a Gore and its knockdown) spends nothing
        const own: { error: string } | { text: string; paid?: true } = divine ? spendUse(by, "Channel Divinity") : def ? spendAbility(by, ability) : spendHalf(by, ability, "save");
        if ("error" in own) return own;
        slotted += own.text.trim();
        // a monster's listed ability (uses, Recharge) is its action: Fire Breath and a full Multiattack don't share a turn. The second half of an
        // attack-and-save ability is the first's action
        const listed = !def && !input.spell && !divine && !fixed.noAction && (!!usesOf(by, ability) || (by.recharge ?? []).some((r) => r.name.trim().toLowerCase() === ability.toLowerCase()));
        if (listed && !(own as { paid?: true }).paid && !input.legendaryAction) {
          const replaces = swapOf(by, ability); // its uses or recharge entry's replaces, or (C25) the sheet's swaps
          const per = bearing(s, by).some((l) => l.noReact) ? 1 : by.attacksPerAction ?? 1; // (Slow: one attack an Attack action)
          const turn = s.turn?.tracked && s.turn.actor === by.id ? s.turn : undefined;
          // an ability that replaces one attack is one attack of the Attack action; any other takes the action
          const acted = replaces && turn && per ? takeSwap(s, turn, by, ability, replaces, asked.extraAction) : replaces ? undefined : takeAction(s, by, ability, asked.extraAction, false, pass);
          if (acted && "error" in acted) return acted;
          if (acted && replaces) { turn!.swapped!.said = true; slotted = [slotted, acted.text.trim()].filter(Boolean).join(" "); }
        }
        if ((own.text || own.paid) && !def && input.concentration) castOwn ??= 0; // paid and concentrated on, even when every target saves
      }
      if (!going && def?.conc) by.concentratingAt = { spell: def.name, level, ...(request.damageType ? { type: request.damageType.trim().toLowerCase() } : {}) };
      // a spell whose slot was spent here is concentrated on from this casting, even when every target saves
      else if (!going && !def && input.concentration && slot.text) castOwn = level;
    }
  }
  // (C21) thrown gear and Quivering Palm's end: one of the Attack action's attacks, against the thrower's or the Monk's own DC (gear.ts)
  let focused = "";
  if ((def?.gear && by) || def?.name === PALM) { // (gear with no thrower is a hazard's or a trap's: the call's DC, no attack counted)
    const g = thrown(s, def.name, by, ons[0]!, asked.extraAction);
    if ("error" in g) return g;
    input.dc = g.dc;
    focused = g.text;
  } else if (def?.gear) focused = `${def.name} with no thrower (by): no throw was counted against anyone's Attack action, and the DC is the call's.`;
  // (C26) "On each of its turns, the target can take an action to collect itself and repeat the save": the dancer's action, on its own turn
  if (def?.owes) { const one = takeAction(s, ons[0]!, `${def.name}'s repeat save`); if (one) return one; }
  // (C25) Stunning Strike is a Monk's (its Focus Points, the trait or Monk level 5: owns.ts), and it follows a hit: "Once per turn when you
  // hit a creature with a Monk weapon or an Unarmed Strike, you can expend 1 Focus Point to attempt a stunning strike".
  // ponytail: any hit of its user's on the target this turn (the sheet has no Monk-weapon flag), checked on a tracked turn; untracked play
  // has no turn to look in
  if (by && def?.name === "Stunning Strike") {
    const stranger = lacks(by, "Stunning Strike", !!by.focus);
    if (stranger) return stranger;
    // "you can expend 1 Focus Point": with no pool on the sheet there is nothing to expend
    if (!by.focus) return { error: `${by.name} has no Focus Points on its sheet (focus: { left, max }): Stunning Strike expends 1. The scene must say how many it has.` };
    const miss = s.turn?.tracked ? ons.find((on) => !s.turn!.hitters?.includes(`${by.id}:${on.id}`)) : undefined;
    if (miss) return { error: `Stunning Strike follows a hit: ${by.name} hasn't hit ${miss.name} with an attack this turn (attack first; a hit held for a reaction lands with react).` };
  }
  // a Monk with Focus Points in the scene spends one, once a turn
  if (by?.focus && def?.name === "Stunning Strike") {
    // (C26) "Once per turn": on any creature's turn (an Opportunity Attack's hit), so the mark is the Monk's on the turn in progress
    const own = s.turn?.tracked && s.turn.actor === by.id ? s.turn : undefined, mark = `${by.id}:Stunning Strike`;
    if (own?.stunned || (s.turn?.tracked && s.turn.once?.includes(mark))) return { error: "Stunning Strike is once a turn." };
    if (!ons.some(inPlay)) return { error: `Stunning Strike needs a creature still up: ${ons.map((o) => o.name).join(", ")} is ${ons[0]!.dead ? "dead" : "at 0 HP"}.` };
    const paid = spendFocus(by, def.name);
    if ("error" in paid) return paid;
    focused = paid.text;
    if (own) own.stunned = true;
    else if (s.turn?.tracked) s.turn.once = [...(s.turn.once ?? []), mark];
  }
  const first = ons.find(inPlay); // Heightened Spell: the first target that rolls
  const careful = new Set<Combatant>();
  if (input.careful?.length && !meta?.has("careful")) return { error: "careful names Careful Spell's creatures: ask for the careful option in metamagic." };
  for (const x of input.careful ?? []) { const on = pick(x, "Careful Spell"); if ("error" in on) return on; careful.add(on); }
  const sculpted = new Set<Combatant>(); // (C23b) Sculpt Spells: they succeed and take nothing, as Careful Spell's do
  for (const x of fixed.sculpt ?? []) { const on = pick(x, "Sculpt Spells"); if ("error" in on) return on; sculpted.add(on); }
  if (careful.size > (meta?.cha ?? 0)) return { error: `Careful Spell protects up to ${meta?.cha} creature${meta?.cha === 1 ? "" : "s"} (its CHA modifier, at least 1).` };
  if (meta?.has("extended") && input.rounds) input.rounds = Math.min(input.rounds * 2, 14400);
  const wanted = [...new Set((input.conditions ?? []).map((k) => k.trim().toLowerCase()).filter(Boolean))], tired = wanted.includes("exhaustion");
  const wants = wanted.filter((k) => k !== "exhaustion").map(title);
  if ((input.repeat || input.until || input.rounds || input.hurtEnds) && !wants.length && !def?.bare) return { error: `A lasting failure makes its conditions last: name them (conditions).` };
  if (by?.untrained && input.spell) return { error: `${by.name} wears armor without training: it can't cast spells.` };
  const rage = by && (input.concentration || input.spell) ? (s.lasting ?? []).find((l) => l.on === by.id && l.noSpells && !(again && l.was)) : undefined;
  if (rage) return { error: `${by!.name} is in a ${rage.name}: it can't cast spells or concentrate.` };
  let rolled: { type: string; r: { total: number; text: string } }[];
  try {
    const types = (input.damage ?? []).map((p) => (meta?.has("transmuted") ? transmuted(p.type, input.transmute) : p.type).trim().toLowerCase());
    const rolls = rollEmpowered((input.damage ?? []).map((p) => p.dice), rng, meta?.has("empowered") ? meta.cha : 0);
    rolled = rolls.map((r, i) => ({ type: types[i]!, r }));
  }
  catch (e) { return { error: `${(e as Error).message}: give dice as "8d6" or "2d10+4".` }; }
  const potent = def?.level === 0 && !def.feature && !!input.damage?.length && has(by?.traits, "potent cantrip"); // half on a success
  const half = potent || (input.half ?? true), parts = rolled.map((p) => ({ type: p.type, amount: p.r.total })), dice = rolled.map((p) => `${p.r.text} ${p.type}`).join("; ");
  const weak = weakened(s, by, parts, rng).trim(); // (C26) Ray of Enfeeblement on the one who deals it
  const saves: TargetSave[] = [], lines: string[] = [turnStart.trim(), ...fixed.notes, cast.text.trim(), slotted, fee?.text.trim(), meta?.text, focused, weak, meta?.has("extended") && !input.rounds ? "Its duration isn't counted here: double it yourself." : ""].filter(Boolean) as string[];
  // a concentration spell's later call (a creature entering the Web) continues it; another spell replaces it
  if (input.concentration && by!.concentrating && by!.concentrating.trim().toLowerCase() !== input.source!.trim().toLowerCase())
    lines.push(endConcentration(s, by!, ` (${input.source} replaces it)`).trim());
  // Heightened's target keeps its Disadvantage on this spell's later saves; a new concentration casting says what lasts with it
  const marked = again && by!.concMeta?.spell === by!.concentrating ? by!.concMeta?.heightened : undefined;
  if ((input.concentration || def?.conc) && by && !again) {
    const keep = { ...(meta?.has("extended") ? { extended: true as const } : {}), ...(meta?.has("heightened") && first ? { heightened: first.id } : {}) };
    if (Object.keys(keep).length) by.concMeta = { spell: def?.name ?? input.source!, ...keep };
    else delete by.concMeta;
  }
  const pickers = (list: string[] | undefined) => (list ?? []).map((x) => find(s, x));
  const lucky = pickers(input.darkLuck), tough = pickers(input.survivor), struck = pickers(input.strokeOfLuck), fated = pickers(input.fateOn === undefined ? [] : [input.fateOn]);
  for (const [list, asked] of [[lucky, input.darkLuck], [tough, input.survivor], [struck, input.strokeOfLuck], [fated, [input.fateOn]]] as const) {
    const at = list.findIndex((x) => !x || !ons.includes(x));
    if (at >= 0) return { error: `"${asked![at]}" isn't among the targets.` };
  }
  for (const x of lucky) { const no = boostRefused(x!, ["darkLuck"]); if (no) return no; }
  for (const x of struck) { const no = strokeRefused(x!); if (no) return no; }
  if ((input.fatePenalty || input.fateOn !== undefined) && !input.fate) return { error: "fatePenalty and fateOn go with fate: the Boon of Fate's holder." };
  if (input.fate && !fated.length && ons.length > 1) return { error: "The Boon of Fate answers one creature's roll: name it in fateOn." };
  const seer = input.fate ? fateHolder(s, input.fate) : undefined, fatedOn = fated[0] ?? ons[0];
  if (seer && "error" in seer) return seer;
  for (const x of tough) if (!has(x!.traits, "disciplined survivor") || !x!.focus?.left) return { error: `${x!.name} needs the Disciplined Survivor trait and a Focus Point.` };
  const charm = input.countercharm ? find(s, input.countercharm) : undefined;
  if (input.countercharm) {
    if (!charm || !has(charm.traits, "countercharm")) return { error: `${charm?.name ?? input.countercharm} has no Countercharm (the trait).` };
    const barred = barredBy(s, charm, "reaction");
    const mute = cantAct(charm) ?? (s.turn?.tracked && charm.reacted ? "out of its reaction" : barred !== undefined ? `unable to take reactions (${barred})` : undefined);
    if (mute) return { error: `${charm.name} is ${mute}: no Countercharm.` };
    if (!wants.some((k) => k === "Charmed" || k === "Frightened")) return { error: "Countercharm answers a save against being Charmed or Frightened: name it in conditions." };
  }
  const song = charm && { bard: charm };
  let held = false;
  // (C26) "The spirit vanishes when it has dealt a total of 60 damage": the creatures named after that take nothing
  let budget = def?.budget !== undefined ? budgetOf(s, by, def.name) : undefined;
  for (const on of ons) {
    const pressed = (meta?.has("heightened") && on === first) || marked === on.id;
    if (!inPlay(on)) { lines.push(`${on.name} is ${on.dead ? "dead" : "at 0 HP"}: skipped.`); continue; }
    if (budget !== undefined && budget <= 0) { lines.push(`${on.name} makes no save: ${def!.name} has dealt its ${def!.budget} damage before reaching it.`); continue; }
    if (def?.only && !def.only.includes(on.type?.trim().toLowerCase() ?? "")) { lines.push(`${def.name} does nothing to ${on.name}: it harms only a ${def.only.join(" or ")}${on.type ? "" : " (no type in the scene)"}.`); continue; }
    // Sanctuary (wards.ts): a damaging spell aimed at the warded creature asks its caster's WIS save first; an area never does. ponytail: the
    // aimed spells are the table's own with targets (a damaging spell it doesn't know doesn't ask: an `aimed` flag would), and a failure loses
    // the spell on that creature with no new target (`instead` here, as attack has)
    const ward = by && def?.targets && !def.feature && parts.length ? sanctuary(s, by, on, rng) : undefined;
    if (ward && !ward.saved) { lines.push(`${ward.text} ${def!.name} is lost on ${on.name}.`); continue; }
    if (ward) lines.push(ward.text);
    const evasion = input.ability === "dex" && half && has(on.traits, "evasion") && !cantAct(on);
    const care = careful.has(on) || sculpted.has(on), share = (saved: boolean) => (saved ? (half && !evasion && !care ? "half" : "none") : evasion ? "half" : "all");
    const hurts = (x: string) => (x === "none" || !parts.length ? 0 : defended(armored(s, on), parts, x === "half", undefined, pierces(by)).amount);
    // a rider that would change something (Moonbeam's only a shape-shifted creature)
    const rides = !!def?.fail && (def.fail !== "revert" || !!(s.lasting ?? []).some((l) => l.on === on.id && l.was));
    const lands = tired || wants.some((k) => !has(armored(s, on, by).immune, k.toLowerCase()) && !has(on.conditions, k.toLowerCase()));
    const t = saveThrow(s, on, input.ability, input.dc, rng, { stroke: struck.includes(on), ...(seer && on === fatedOn ? { fate: { holder: seer, penalty: input.fatePenalty } } : {}), darkLuck: lucky.includes(on), survivor: tough.includes(on), charm: song, against: wants, spell: magic, mode: input.mode, cover: covers.get(on.id), d20: faces.get(on.id), keep: keepers.includes(on) || (!lands && !rides && hurts(share(false)) === hurts(share(true))),
      moot: (parts.length > 0 || wants.length > 0 || tired) && !lands && !rides && hurts(share(false)) === hurts(share(true)),
      inspired: (input.inspired ?? []).some((x) => find(s, x) === on), indomitable: (input.indomitable ?? []).some((x) => find(s, x) === on), heroic: (input.heroic ?? []).some((x) => find(s, x) === on),
      ...(care ? { succeeds: sculpted.has(on) ? "Sculpt Spells" : "Careful Spell", careful: true } : {}), from: by, ...spellThrow(def, on), ...(pressed ? { dis: ["Heightened Spell: Disadvantage", ...(spellThrow(def, on).dis ?? [])] } : {}) });
    if ("error" in t) return t;
    const out: TargetSave = { target: on.name, ...t, hp: on.hp, dropped: false, text: "" };
    let line = `${t.text}.`;
    const x = share(t.saved);
    if (parts.length && x === "none") line += evasion ? " Evasion: no damage." : "";
    else if (parts.length) {
      const l = land(s, on, parts, rng, { halve: x === "half", by });
      Object.assign(out, { damage: { amount: l.amount, dealt: l.dealt }, dropped: l.dropped });
      if (budget !== undefined) budget -= l.dealt;
      line += ` ${evasion ? "Evasion: half. " : x === "half" ? "Half: " : ""}${l.text}`;
      if (def?.fail !== "drain") line += drain(s, on, l.dealt, parts, input.lowersMax); // a Life Drain (Harm drains on its own)
    }
    if (!t.saved && (wants.length || tired || def?.bare) && inPlay(on)) {
      const given = wants.filter((k) => !has(armored(s, on, by).immune, k.toLowerCase()) && !has(on.conditions, k.toLowerCase()));
      const note = lasts ? ` (${[input.repeat && repeatNote(input.ability, lastingMore(def, 0).again), input.concentration && `${by!.name}'s concentration`,
        input.until && `until the ${input.until} of ${by!.name}'s next turn`, input.rounds && `for ${input.rounds} round${input.rounds === 1 ? "" : "s"}`, input.hurtEnds && "taking damage ends it", input.escape !== undefined && `escape DC ${input.escape}`].filter(Boolean).join("; ")})` : "";
      if (given.length) { on.conditions = [...(on.conditions ?? []), ...given]; line += ` ${on.name} is ${given.join(" and ")}${note}.`; }
      for (const k of wants.filter((k) => !given.includes(k))) line += has(armored(s, on, by).immune, k.toLowerCase()) ? ` ${on.name} can't be ${k} (immune).` : ` ${on.name} is already ${k}.`;
      if (tired) {
        on.exhaustion = Math.min(6, exhaustion(on) + 1);
        line += ` ${on.name} gains a level of Exhaustion (${on.exhaustion}${on.exhaustion >= 6 ? ": it dies" : ""}).`;
        if (on.exhaustion >= 6) line += kill(s, on);
      }
      const holds = wants.filter((k) => !has(armored(s, on, by).immune, k.toLowerCase())); // it holds them even where another effect gave them first
      if (def?.bare && lasts && !given.length) line += ` ${on.name} is under ${def.name}${note}.`;
      if (lasts && (holds.length || def?.bare)) { // (C23b: by?.id ?? on.id and fixed.also, a hazard's own lasting)
        const more = lastingMore(def, spellAt ?? def?.level ?? 0, input.damage);
        s.lasting = [...(s.lasting ?? []), { name: input.source!, by: by?.id ?? on.id, on: on.id, ...fixed.also, ...(spellAt !== undefined ? { level: spellAt } : {}), ...(input.concentration ? { conc: true as const } : {}), ...(holds.length ? { conditions: holds } : {}), ...more.extra,
          ...(input.repeat ? { repeat: { ability: input.ability, dc: input.dc, ...(magic ? { magic: true as const } : {}), ...(pressed ? { dis: true as const } : {}), ...more.again } } : {}), ...(input.until ? { left: 0, ...(input.until === "end" ? { endOf: true as const } : {}) } : {}),
          ...(input.rounds ? { left: input.rounds - 1 } : {}), ...(input.hurtEnds ? { hurtEnds: true as const } : {}), ...(input.escape !== undefined ? { escape: input.escape } : {}), ...(def?.then ? { then: def.then } : {}), ...(def?.area ? { area: true as const } : {}) }];
        held = true;
      }
      // (C26) "If the creature fails the save by 5 or more, the creature also has the Unconscious condition while Poisoned in this way. The
      // creature wakes up if it takes damage or if another creature takes an action to shake it awake" (Spider's Sting)
      const deep = t.total !== undefined && input.dc - t.total >= 5 ? !given.some((k) => fixed.request.conditions?.includes(k)) ? [] /* (review) "while Poisoned in this way": only when this save gave it */ : (fixed.deep ?? []).filter((k) => !has(armored(s, on, by).immune, k.toLowerCase()) && !has(on.conditions, k.toLowerCase())) : [];
      if (deep.length) {
        on.conditions = [...(on.conditions ?? []), ...deep];
        s.lasting = [...(s.lasting ?? []), { name: input.source!, by: by?.id ?? on.id, on: on.id, conditions: deep, hurtEnds: true, tied: true, ...(input.rounds ? { left: input.rounds - 1 } : {}) }];
        given.push(...deep);
        line += ` It failed by 5 or more: ${on.name} is also ${deep.join(" and ")} while that lasts, until it takes damage or a creature takes an action to shake it awake (condition, with ends).`;
      }
      out.conditions = given;
      line += checkActs(s, on);
    }
    line += t.saved ? winRider(s, def, by, on) : failRider(s, def, by, on, out.dropped, out.damage?.dealt ?? 0);
    if (!t.saved && def?.fail === "counter") line += waste(s, on, input.countered ?? "action");
    Object.assign(out, { hp: on.hp, text: line });
    saves.push(out);
    lines.push(line);
  }
  const freed = by && saves.some((x) => (x.damage?.dealt ?? 0) > 0) ? unward(s, by).trim() : ""; // dealing damage ends a Sanctuary on the dealer
  if (freed) lines.push(freed);
  const mine = by?.concentrating;
  const after = afterSave(s, def, by, saves, request.choice).trim(); // (C23a) a spent Guardian of Faith, a spell with no one left to hold, what is left to the model
  if (after) lines.push(after);
  // a spell with nothing to hold on anyone (Wall of Fire, Heat Metal) is concentrated on all the same
  const over = !!mine && mine === input.source && by!.concentrating !== mine; // (C23a review) the spell ended in this call: it holds no one, it exploded
  if (!over && input.concentration && (held || castOwn !== undefined || !wants.length)) {
    if (castOwn !== undefined && by!.concentrating && by!.concentrating !== input.source) endConcentration(s, by!);
    by!.concentrating = input.source!;
    if (castOwn) by!.concentratingAt = { spell: input.source!, level: castOwn };
    const broke = checkActs(s, by!).trim(); // a caster caught by its own spell, left unable to act, loses it at once
    if (broke) lines.push(broke);
  }
  const head = input.source || parts.length ? `${input.source ?? "Damage"}:${parts.length ? ` ${dice}.` : ""} ` : "";
  return { scene: s, result: {
    ...(input.source ? { source: input.source } : {}), ability: input.ability, dc: input.dc,
    ...(parts.length ? { damage: { amount: parts.reduce((n, p) => n + p.amount, 0), dice } } : {}), saves, text: head + lines.join(" "),
  } };
}
