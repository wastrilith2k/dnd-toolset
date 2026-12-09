// Lasting effects (2024): the curated spells and features whose changes to rolls and defenses the tools apply (EFFECTS), the effects a creature
// bears (bearing) and what they add (rollDice, acOf, againstOf, armored), their end (endLasting, endConcentration), concentration's save after
// damage (concentrationSave), the damage-triggered repeat save (damageSaves), and the effect and end tools' handlers. Ported from
// obvious_mimic_runner src/play/spell-effects.ts, rollmods.ts and concentration.ts, onto many creatures. Rules paraphrased from the System Reference
// Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
import { roll, rollPart } from "./dice.ts";
import type { Rng } from "./dice.ts";
import { cantAct, has, inPlay, title } from "./conditions.ts";
import { revive } from "./death.ts";
import { saveThrow } from "./saves.ts";
import type { Thrown } from "./saves.ts";
import { takeAction, takeBonus, takeLegendary, takeMagic } from "./economy.ts";
import { spendCounter, spendUse, usesOf } from "./uses.ts";
import { castSlot } from "./slots.ts";
import { GRANTS, lacks } from "./owns.ts";
import { badCondition, badDamageType } from "./names.ts";
import { apotheosis, spendMeta, incarnate } from "./metamagic.ts";
import { reshapes, shapes, shift, unshift } from "./forms.ts";
import { beginTurn, find, names } from "./scene.ts";
import { holding } from "./ready.ts";
import { BOND, rebond } from "./wards.ts";
import { sheetDc, sheetLevel, sheetMod } from "./sheet.ts";
import type { NotSheet } from "./sheet.ts";
import { FEATURE_EFFECTS, traitMods } from "./feature-effects.ts";
import { scroll, scrolled } from "./freecast.ts";
import { MORE_EFFECTS } from "./effects-more.ts";
import { lingers } from "./spells-more.ts";
import type { Ability, Combatant, Lasting, Mods, Outcome, Scene } from "./types.ts";

/** a curated effect. level: its lowest slot (0: a feature or an action, whose level input is its class level); save: the ability a target saves
 * with, a failure taking it; mods (Rage's from its level); conditions it gives; repeat: a failure's save again at the end of each of its turns
 * (damageSave: and with Advantage each time it takes damage); targets: how many ("self": the user only; "area": any number); more: one more per
 * slot level above its lowest; left, lapse, attackEnds, noSpells: as Lasting's; cantrip: a spell with no slot; only: the creature type it can
 * target (a combatant whose type is set and isn't it is refused) */
export interface Def {
  /** (C23b) a feature's effect (feature-effects.ts): needs, a trait a target must have to take it; also, more on its lasting record; pre, its
   * checks and its cost once the targets are known (mutates s), giving the mods the sheet fixes and its note */
  needs?: string; also?: Partial<Lasting>; pre?: (s: Scene, by: Combatant, ons: Combatant[], input: EffectInput) => { error: string } | { text?: string; mods?: Mods; also?: Partial<Lasting> };
  /** (C23a: effects-more.ts) picks: what its caster chooses among (choice, or damageType), handed to mods; says: what the rules leave to the model; maxHpPer: more HP maximum a slot level above its lowest; maxHpDice: rolled (Heroes' Feast); cures: conditions it ends; each: a die its bearer rolls every turn (Blink); revive: 1 HP at the start of a turn begun at 0 HP (Aura of Life) */
  /** slow: a casting time longer than an action ("1 minute"): no action is taken, the result says so, and it can't be readied */ slow?: string;
  picks?: string[]; says?: string; maxHpPer?: number; maxHpDice?: string; cures?: string[]; each?: "blink"; revive?: true;
  name: string; level: number; cantrip?: true; conc?: true; save?: Ability; mods?: Mods | ((level: number, skill?: string, mod?: number, pick?: string) => Mods); conditions?: string[]; repeat?: true; damageSave?: true;
  /** a feature's effect needs the trait (or lists its uses); next: it is spent by the next attack roll; thisTurn: on its user's own turn, gone when the next one starts */ trait?: string; next?: "attack"; thisTurn?: true;
  unarmored?: true; /** its casting time, or its use, is a Bonus Action */ bonus?: true; targets: number | "self" | "area"; more?: true; left?: number; lapse?: "acts" | "moves"; attackEnds?: true; noSpells?: true; temp?: true; only?: string; /** an unwilling creature's save, rolled when dc is given */ unwilling?: Ability; /** a Rage's clock */ rage?: true; /** the die damage of a chosen type falls by (Resistance); it takes hold only at this many HP or fewer, else Speed 0 (Power Word Stun); a save at the end of each of its turns ends it, with no first save */ reducing?: string; hpAtMost?: number; repeatSave?: Ability; /** a custom effect's: HP maximum, Death Ward, retaliation */ maxHp?: number; ward?: true; retaliate?: { dice: string; type: string } | ((pick?: string) => { dice: string; type: string }); noReact?: true;
  /** Mirror Image's duplicates; wards: Sanctuary, which needs dc (wards.ts) */ images?: number; wards?: true;
  /** a spell that replaces its target's stat block with a form's (forms.ts SHAPES) */ shape?: true;
}

// ponytail: a concentration spell lasts until its concentration ends (its 1 minute or 1 hour isn't counted); Haste's extra action
// and lethargy, Faerie Fire's end of Invisible, Blur's Blindsight and Truesight, and Dodge's seeing the attacker are the DM's; Rage lasts until it is
// ended (its extension each turn isn't checked) and only lapses while Incapacitated; its damage counts on melee weapon attacks (a Finesse weapon's
// DEX attack too)
export const EFFECTS: Record<string, Def> = {
  "bless": { name: "Bless", level: 1, conc: true, mods: { attack: "+1d4", save: "+1d4" }, targets: 3, more: true },
  "bane": { name: "Bane", level: 1, conc: true, save: "cha", mods: { attack: "-1d4", save: "-1d4" }, targets: 3, more: true },
  "shield of faith": { name: "Shield of Faith", level: 1, bonus: true, conc: true, mods: { ac: 2 }, targets: 1 },
  "faerie fire": { name: "Faerie Fire", level: 1, conc: true, save: "dex", mods: { against: "advantage", noInvisible: true }, targets: "area" },
  "haste": { name: "Haste", level: 3, conc: true, mods: { ac: 2, advSaves: ["dex"], haste: true }, targets: 1 },
  "heroism": { name: "Heroism", level: 1, conc: true, mods: { immune: ["frightened"] }, temp: true, targets: 1, more: true },
  "blur": { name: "Blur", level: 2, conc: true, mods: { against: "disadvantage" }, targets: "self" },
  // ponytail: armor put on later doesn't end Mage Armor (the app ends it), and its 8 hours run as 4800 rounds. mod: the target's DEX, only for one with no checks.dex
  "mage armor": { name: "Mage Armor", level: 1, mods: (_l, _s, dex) => ({ base: 13, ...(dex === undefined ? {} : { baseDex: dex }) }), unarmored: true, targets: 1, left: 4799 },
  "barkskin": { name: "Barkskin", level: 2, bonus: true, mods: { acMin: 17 }, targets: 1, left: 599 }, // (C27) "Duration: 1 hour"
  "hold person": { name: "Hold Person", level: 2, conc: true, save: "wis", conditions: ["Paralyzed"], repeat: true, targets: 1, more: true, only: "humanoid" },
  "hold monster": { name: "Hold Monster", level: 5, conc: true, save: "wis", conditions: ["Paralyzed"], repeat: true, targets: 1, more: true },
  "hideous laughter": { name: "Hideous Laughter", level: 1, conc: true, save: "wis", conditions: ["Prone", "Incapacitated"], repeat: true, damageSave: true, targets: 1, more: true },
  "invisibility": { name: "Invisibility", level: 2, conc: true, conditions: ["Invisible"], attackEnds: true, targets: 1, more: true },
  "greater invisibility": { name: "Greater Invisibility", level: 4, conc: true, conditions: ["Invisible"], targets: 1 },
  "enlarge": { name: "Enlarge", level: 2, conc: true, unwilling: "con", mods: { damage: { dice: "1d4" }, advSaves: ["str"], advChecks: ["str"] }, targets: 1 },
  "guidance": { name: "Guidance", level: 0, cantrip: true, conc: true, mods: (_, skill) => ({ check: { dice: "+1d4", ...(skill ? { skill } : {}) } }), targets: 1 },
  "divine favor": { name: "Divine Favor", level: 1, bonus: true, mods: { damage: { dice: "1d4", type: "radiant", weapon: true } }, targets: "self", left: 9 },
  "see invisibility": { name: "See Invisibility", level: 2, mods: { seesInvisible: true }, targets: "self", left: 599 },
  // the wards (wards.ts): attack rolls Mirror Image's d6s; attack, save and damage roll Sanctuary's save; land shares Warding Bond's damage
  "mirror image": { name: "Mirror Image", level: 2, targets: "self", left: 9, images: 3 },
  "sanctuary": { name: "Sanctuary", level: 1, bonus: true, targets: 1, left: 9, attackEnds: true, wards: true },
  "warding bond": { name: BOND, level: 2, targets: 1, left: 599, mods: { ac: 1, saveAll: 1, resist: ["all"] } },
  "resistance": { name: "Resistance", level: 0, cantrip: true, conc: true, targets: 1, reducing: "1d4" },
  "reduce": { name: "Reduce", level: 2, conc: true, unwilling: "con", targets: 1, mods: { shrink: "1d4", disSaves: ["str"], disChecks: ["str"] } },
  // no save to resist it: it goes by Hit Points; the Stunned creature saves at the end of each of its turns
  "power word stun": { name: "Power Word Stun", level: 8, targets: 1, conditions: ["Stunned"], hpAtMost: 150, repeatSave: "con" },
  // ponytail: Steady Aim's "hasn't moved" and Speed 0 are the app's; Innate Sorcery's +1 to the save DC is in the dc the caller gives
  "steady aim": { name: "Steady Aim", level: 0, bonus: true, targets: "self", left: 0, mods: { own: "advantage" }, next: "attack", trait: "Steady Aim", thisTurn: true },
  "innate sorcery": { name: "Innate Sorcery", level: 0, bonus: true, targets: "self", left: 9, mods: { advSpell: true }, trait: "Innate Sorcery" },
  "dodge": { name: "Dodge", level: 0, mods: { against: "disadvantage", advSaves: ["dex"] }, targets: "self", left: 0, lapse: "moves" },
  "rage": { name: "Rage", level: 0, bonus: true, mods: (l) => ({ resist: ["bludgeoning", "piercing", "slashing"], damage: { dice: `+${l >= 16 ? 4 : l >= 9 ? 3 : 2}`, strength: true }, advSaves: ["str"], advChecks: ["str"] }),
    targets: "self", lapse: "acts", noSpells: true, rage: true },
  "protection from evil and good": { name: "Protection from Evil and Good", level: 1, conc: true, targets: 1,
    mods: { against: "disadvantage", foes: ["aberration", "celestial", "elemental", "fey", "fiend", "undead"] } },
  // a Paladin's aura: its CHA modifier (mod, at least +1) on the saves of the creatures within 10 ft (the app names them: no distances here)
  "aura of protection": { name: "Aura of Protection", level: 0, targets: "area", mods: (_l, _s, mod) => { return { saveAll: Math.max(1, mod ?? 0) }; } },
  "slow": { name: "Slow", level: 3, conc: true, save: "wis", mods: { ac: -2, saves: { dex: -2 } }, repeat: true, targets: 6, noReact: true },
  "reckless attack": { name: "Reckless Attack", level: 0, mods: { advMelee: true, against: "advantage" }, targets: "self", left: 0 },
  // the spells that replace a stat block with a form's (forms.ts: what each allows and keeps is SHAPES'). Animal Shapes' 24 hours run as 14400 rounds
  "polymorph": { name: "Polymorph", level: 4, conc: true, unwilling: "wis", targets: 1, shape: true },
  "animal shapes": { name: "Animal Shapes", level: 8, targets: "area", left: 14399, shape: true },
  "shapechange": { name: "Shapechange", level: 9, conc: true, targets: "self", shape: true },
  "true polymorph": { name: "True Polymorph", level: 9, conc: true, unwilling: "wis", targets: 1, shape: true },
};

const norm = (n: string) => n.trim().toLowerCase().replace(/’/g, "'");
/** a table's entry by a model's name: its own keys only ("constructor" and "__proto__" are no effects) */
export const entry = <T>(t: Record<string, T>, name: string): T | undefined => { const k = norm(name); return Object.hasOwn(t, k) ? t[k] : undefined; };
/** an effect by a model's name: the core table's or effects-more.ts's */
export const effectDef = (name: string): Def | undefined => entry(EFFECTS, name) ?? entry(MORE_EFFECTS, name);
const sgn = (n: number) => (n < 0 ? `${n}` : `+${n}`);
const lapsed = (c: Combatant, l: Lasting) => l.lapse === "out" ? c.hp <= 0 || has(c.conditions, "unconscious") : !!l.lapse && (!!cantAct(c) || (l.lapse === "moves" && (has(c.conditions, "grappled") || has(c.conditions, "restrained"))));

/** an Aura of Protection is inactive while its Paladin can't act, or is out. ponytail: (C28) a condition its Aura of Courage or Devotion
 * suppressed (Lasting.suppressed) stays off while the Paladin is Incapacitated, though "the aura is inactive" then; upgrade: re-check the
 * suppressed conditions when the Paladin's state changes (condition, damage, turn) */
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

/** the damage types the Resistance cantrip can be against: not Force or Psychic */
export const WARDABLE = ["acid", "bludgeoning", "cold", "fire", "lightning", "necrotic", "piercing", "poison", "radiant", "slashing", "thunder"];

/** c sees creatures with the Invisible condition (a sense, or See Invisibility): Invisible gives them nothing against it. ponytail: a sense's range is the app's */
export const seesInvisible = (s: Scene, c: Combatant) => ["see invisibility", "truesight", "blindsight"].some((k) => has(c.traits, k)) || bearing(s, c).some((l) => l.mods?.seesInvisible);

/** Disadvantage on every D20 Test c has from its effects (Resurrection's toll), by name */
export const d20Dis = (s: Scene, c: Combatant): string[] => bearing(s, c).filter((l) => l.mods?.d20dis).map((l) => `${l.name}: Disadvantage`);

/** the dice c's effects add to its attack rolls or saves ("+1d4-1d4") and their notes ("Bless +1d4") */
export function rollDice(s: Scene, c: Combatant, kind: "attack" | "save", weapon?: string, spell?: boolean): { dice: string; notes: string[] } {
  // (with: Sacred Weapon's one weapon; a weapon's bonus, Magic Weapon, isn't on a spell attack)
  const fx = bearing(s, c).filter((l) => l.mods?.[kind] && (!l.mods.with || l.mods.with.toLowerCase() === weapon?.toLowerCase()) && !(spell && l.mods.damage?.weapon));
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
  const kind = attacker?.type?.trim().toLowerCase(), fx = bearing(s, c).filter((l) => (!l.mods?.foes || (!!kind && l.mods.foes.includes(kind))) && !(l.allyOnly && l.by === attacker?.id));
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
  // (C26 review) what lasted only while one of these did goes with it
  let text = endLasting(s, (x) => !!x.tied && gone.some((l) => !l.tied && l.name === x.name && l.on === x.on));
  const tired: Combatant[] = [];
  for (const l of gone) {
    const on = s.combatants.find((c) => c.id === l.on);
    if (!on) continue;
    if (l.maxHp) { on.maxHp = Math.max(1, on.maxHp - l.maxHp); on.hp = Math.min(on.hp, on.maxHp); text += ` ${on.name}'s HP maximum is back to ${on.maxHp}.`; }
    if (l.choke) { on.exhaustion = Math.max(0, (on.exhaustion ?? 0) - l.choke); if (!on.exhaustion) delete on.exhaustion; text += ` ${on.name} can breathe again: the ${l.choke} Exhaustion level${l.choke === 1 ? "" : "s"} from suffocating ${l.choke === 1 ? "is" : "are"} gone.`; } // (C23b)
    if (l.lethargy && inPlay(on) && on.hp > 0) tired.push(on);
    if (l.suppressed) text += unsuppress(s, on, l);
    if (l.was && l.form) { // a spell's form: its whole stat block is back, and the form's temporary HP are gone (forms.ts)
      unshift(on, l);
      text += ` ${on.name} leaves its ${l.form} form: its own statistics are back, and the form's temporary HP are gone.`;
    } else if (l.was) { // Wild Shape: its own statistics are back (a key it didn't have goes)
      for (const k of ["ac", "size", "attacks", "attacksPerAction", "saves", "checks", "recharge", "traits"] as const) { if (l.was[k] === undefined) delete on[k]; else Object.assign(on, { [k]: l.was[k] }); }
      text += ` ${on.name} leaves its Beast form: its own AC, attacks and statistics are back.`;
    }
    // (C23b) the grapples the form's body held end with it. ponytail: every grapple it holds, as none can be told from the form's own
    if (l.was) { const grip = (s.lasting ?? []).filter((x) => x.by === on.id && x.on !== on.id && x.escape !== undefined); text += grip.map((x) => ` ${on.name} lets go of ${s.combatants.find((c) => c.id === x.on)?.name ?? x.on}.`).join("") + endLasting(s, (x) => grip.includes(x)); }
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
  // Haste ends: the creature is Incapacitated, with Speed 0, until the end of its next turn
  for (const on of tired) {
    s.lasting = [...(s.lasting ?? []), { name: "Haste (lethargy)", by: on.id, on: on.id, conditions: ["Incapacitated"], left: 0, endOf: true }];
    if (!has(on.conditions, "incapacitated")) on.conditions = [...(on.conditions ?? []), "Incapacitated"];
    text += ` ${on.name} is Incapacitated and has Speed 0 until the end of its next turn (Haste's lethargy).${checkActs(s, on)}`; // Incapacitated: concentration ends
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

/** (C28) the conditions on on that an immunity suppresses ("those conditions are suppressed for the duration"), taken off it (mutates on);
 * each plain when no effect on it holds it. ponytail: a suppressed condition is out of a cure's reach (Lesser Restoration finds none); the
 * table ends its source instead */
function suppress(s: Scene, on: Combatant, conditions: string[]): { name: string; plain?: true }[] {
  const off = conditions.filter((k) => has(on.conditions, k.toLowerCase())), low = off.map((k) => k.toLowerCase());
  if (!off.length) return [];
  on.conditions = on.conditions!.filter((k) => !low.includes(k.trim().toLowerCase()));
  if (!on.conditions.length) delete on.conditions;
  return off.map((k) => ({ name: k, ...((s.lasting ?? []).some((l) => l.on === on.id && has(l.conditions, k.toLowerCase())) ? {} : { plain: true as const }) }));
}

/** (C28 review) the conditions named that effects on on suppress, back on it (mutates s) when their source still holds them (or they are plain),
 * so a cure then ends them for good: Mindless Rage's "the condition ends on you" reaches a suppressed one */
function unhush(s: Scene, on: Combatant, names: string[]): void {
  const low = names.map((k) => k.toLowerCase()), held = (k: string) => (s.lasting ?? []).some((x) => x.on === on.id && has(x.conditions, k));
  for (const l of s.lasting ?? []) {
    if (l.on !== on.id || !l.suppressed) continue;
    const back = l.suppressed.filter((k) => low.includes(k.name.toLowerCase()));
    l.suppressed = l.suppressed.filter((k) => !back.includes(k));
    if (!l.suppressed.length) delete l.suppressed;
    for (const k of back) if ((k.plain || held(k.name.toLowerCase())) && !has(on.conditions, k.name.toLowerCase())) on.conditions = [...(on.conditions ?? []), k.name];
  }
}

/** (C28) l's suppressed conditions back on on as l ends (mutates s): each one its source still holds (or a plain one), unless another immunity
 * on it still suppresses it (that effect keeps it now). text: " Goblin is Frightened again (Calm Emotions ended)." */
function unsuppress(s: Scene, on: Combatant, l: Lasting): string {
  const back: string[] = [];
  for (const k of l.suppressed ?? []) {
    const low = k.name.toLowerCase();
    if (has(on.conditions, low) || (!k.plain && !(s.lasting ?? []).some((x) => x.on === on.id && has(x.conditions, low)))) continue; // its source ended
    const still = bearing(s, on).find((x) => has(x.mods?.immune, low));
    if (still) still.suppressed = [...(still.suppressed ?? []), k];
    else { on.conditions = [...(on.conditions ?? []), k.name]; back.push(k.name); }
  }
  return back.length ? ` ${on.name} is ${back.join(" and ")} again (${l.name} ended).` : "";
}

/** c's effects that end once it attacks, casts a spell or deals damage (Invisibility) ended (mutates s): text. ponytail: the tools end it on c's
 * attack roll, its spell through effect, mark, smite, heal or a named reaction (Shield); a save's or damage's source isn't tied to a caster */
export function reveal(s: Scene, c: Combatant, keep?: string): string {
  const gone = (s.lasting ?? []).filter((l) => l.on === c.id && l.attackEnds && l.name !== keep); // keep: the Hidden of a Stealth Attack (attack.ts)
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
  return ` ${c.name}'s concentration on ${spell} ends${why}.${endLasting(s, (l) => l.by === c.id && !!l.conc)}${lingers(s, c, spell)}`;
}

/** c lets go (mutates s), once it can't act or has dropped: the grapples it holds, its Wild Shape, its Rage and the Undead it turned. A spell's
 * form (Polymorph) stays through Incapacitated and through 0 HP while it is dying: it ends only once c is out of play ("You revert to your true
 * form if you die") */
export function release(s: Scene, c: Combatant): string {
  const held = (s.lasting ?? []).filter((l) => l.by === c.id && l.on !== c.id && has(l.conditions, "grappled"));
  // (C23b) "If the [swallower] dies, any swallowed creature is no longer Restrained by it": what it holds with damage each turn ends with it
  const gut = !inPlay(c) ? (s.lasting ?? []).filter((l) => l.by === c.id && l.on !== c.id && l.tick?.by) : [];
  held.push(...gut.filter((l) => !held.includes(l)));
  return held.map((l) => ` ${c.name} lets go of ${s.combatants.find((x) => x.id === l.on)?.name ?? l.on}.`).join("") + endLasting(s, (l) => held.includes(l) || (l.on === c.id && ((!!l.was && (l.name === "Wild Shape" || !inPlay(c))) || (l.name === "Rage" && (l.lapse !== "out" || lapsed(c, l))))) || (l.by === c.id && norm(l.name) === "turn undead"));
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
  if (spell === "Hunter's Mark" && has(c.traits, "relentless hunter")) return { text: "" }; // damage can't break it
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
    const t = saveThrow(s, on, l.repeat!.ability, l.repeat!.dc, rng, { against: l.conditions, spell: !!l.repeat!.magic, adv: l.repeat!.plain ? [] : ["taking damage: Advantage"], dis: l.repeat!.dis ? ["Heightened Spell: Disadvantage"] : [] }) as Thrown;
    text += ` ${l.name}: ${t.text}.${t.saved ? ` ${l.name} ends on ${on.name}.${endLasting(s, (x) => x === l)}` : ""}`;
  }
  return text;
}

/** (C26) Ray of Enfeeblement: "it also subtracts 1d8 from all its damage rolls". One damage roll of by's (parts, mutated): the die is rolled
 * once and taken off, never below 0. text: " Ray of Enfeeblement: -5 (off Wolf's damage roll)." ponytail: a roll dealt to several creatures
 * loses it once, as it is one roll; the attack tool takes it off each attack's roll itself (attack.ts) */
export function weakened(s: Scene, by: Combatant | undefined, parts: { amount: number }[], rng: Rng): string {
  let text = "";
  for (const l of by && parts.length ? bearing(s, by).filter((x) => x.mods?.weaken) : []) {
    let left = roll(l.mods!.weaken!, rng).total;
    const sum = parts.reduce((n, p) => n + p.amount, 0), cut = Math.min(left, Math.max(0, sum));
    for (const p of parts) { const took = Math.min(left, Math.max(0, p.amount)); p.amount -= took; left -= took; }
    text += ` ${l.name}: -${cut} (off ${by!.name}'s damage roll).`;
  }
  return text;
}

/** the effect's mods in words: "+1d4 on attack rolls and saves", "AC +2" */
function describe(m: Mods = {}): string[] {
  return [
    m.attack && m.attack === m.save ? `${m.attack} on attack rolls and saves` : "", m.attack !== m.save && m.attack ? `${m.attack} on attack rolls` : "",
    m.attack !== m.save && m.save ? `${m.save} on saves` : "", m.ac ? `AC ${sgn(m.ac)}` : "", m.acMin ? `AC at least ${m.acMin}` : "", m.base ? `base AC ${m.base} + its DEX modifier` : "",
    m.against ? `attack rolls against it ${m.foes ? `by ${m.foes.join(", ")} ` : ""}have ${title(m.against)}` : "", m.advSaves ? `Advantage on ${m.advSaves.map((a) => a.toUpperCase()).join(" and ")} saves` : "",
    m.advSpell ? "Advantage on its spell attack rolls" : "", m.own ? `${title(m.own)} on its attack rolls` : "",
    m.advMelee ? "Advantage on its melee attack rolls" : "", m.damage ? `${m.damage.dice.startsWith("+") ? m.damage.dice : `+${m.damage.dice}`}${m.damage.type ? ` ${m.damage.type}` : ""} on ${m.damage.melee ? "melee " : m.damage.strength ? "Strength " : ""}weapon hits` : "",
    m.resist ? `Resistance to ${m.resist.join(", ")} damage` : "", m.immune ? `immune to ${m.immune.map(title).join(", ")}` : "",
    m.seesInvisible ? "it sees the Invisible" : "", m.shrink ? `its weapon damage falls by ${m.shrink} (at least 1)` : "", m.weaken ? `every damage roll of its own falls by ${m.weaken}` : "", m.disSaves ? `Disadvantage on ${m.disSaves.map((a) => a.toUpperCase()).join(" and ")} saves` : "", m.disChecks ? `Disadvantage on ${m.disChecks.map((a) => a.toUpperCase()).join(" and ")} checks` : "",
    m.check ? `${m.check.dice} on ${m.check.skill ? `${m.check.skill} checks` : "ability checks"}` : "", m.advChecks ? `Advantage on ${m.advChecks.map((a) => a.toUpperCase()).join(" and ")} checks` : "",
    ...Object.entries(m.saves ?? {}).map(([a, n]) => `${sgn(n)} on ${a.toUpperCase()} saves`),
  ].filter(Boolean);
}

/** a custom effect (effect's custom): what the existing effects' mods already say, plus an HP maximum, a Death Ward and a retaliation. spellLevel makes
 * it a spell (a slot, the Magic action, concentration, Rage refuses it); without it, a feature or an item. rounds: 10 is a minute. ponytail: the tool
 * doesn't check it against the SRD spell it stands for; how many creatures it takes is the model's */
export interface CustomEffect {
  spellLevel?: number; concentration?: boolean; rounds?: number; bonusAction?: boolean;
  attack?: string; save?: string; ac?: number; acMin?: number; resist?: string[]; immune?: string[]; advSaves?: Ability[]; advChecks?: Ability[];
  saves?: Partial<Record<Ability, number>>; saveAll?: number; against?: "advantage" | "disadvantage"; own?: "advantage" | "disadvantage";
  damage?: { dice: string; type?: string; weapon?: boolean }; maxHp?: number; ward?: boolean; retaliate?: { dice: string; type: string };
}
const DICE = /^[+-]?\d{1,2}(d\d{1,3})?([+-]\d{1,2}(d\d{1,3})?)*$/;

/** a custom effect as the table's own kind of Def, or why it isn't one */
function customDef(name: string, given: CustomEffect): Def | { error: string } {
  // an unsigned attack or save mod is added (a bare "2" was glued to the d20's number); both must roll with the d20
  const signed = (x?: string) => (x === undefined || /^[+-]/.test(x) ? x : `+${x}`);
  const c: CustomEffect = { ...given, ...(given.attack !== undefined ? { attack: signed(given.attack) } : {}), ...(given.save !== undefined ? { save: signed(given.save) } : {}) };
  const unrollable = [c.attack, c.save].filter((x) => x !== undefined).find((x) => { try { roll(`1d20${x}`, () => 0.5); return false; } catch { return true; } });
  if (unrollable) return { error: `"${unrollable.slice(0, 20)}" isn't dice a roll can add: give "+1d4", "-1d4" or "+2".` };
  const bad = [c.attack, c.save, c.damage?.dice, c.retaliate?.dice].filter((x) => x !== undefined).find((x) => !DICE.test(x!));
  if (bad) return { error: `"${bad.slice(0, 20)}" isn't dice for a mod: give "+1d4", "-1d4", "+2" or "2d8".` };
  const unrolled = [c.damage?.dice, c.retaliate?.dice].filter((x) => x !== undefined).find((x) => { try { rollPart(x!, () => 0.5); return false; } catch { return true; } }); // damage dice are rolled: no leading sign
  if (unrolled) return { error: `"${unrolled.slice(0, 20)}" isn't damage dice: a damage mod is positive dice or a number ("1d4", "+1", "2d8").` };
  const many = [c.attack, c.save, c.damage?.dice, c.retaliate?.dice].filter((x) => x !== undefined).find((x) => [...x!.matchAll(/(\d+)d\d+/g)].reduce((n, m) => n + Number(m[1]), 0) > 10);
  if (many) return { error: `"${many.slice(0, 20)}" has more than 10 dice: a mod is a few dice (Fire Shield's 2d8, Bless's 1d4).` };
  const named = badDamageType([...(c.resist ?? []), c.damage?.type, c.retaliate?.type], true) ?? badCondition(c.immune);
  if (named) return named;
  const mods: Mods = {
    ...(c.attack ? { attack: c.attack } : {}), ...(c.save ? { save: c.save } : {}), ...(c.ac ? { ac: c.ac } : {}), ...(c.acMin ? { acMin: c.acMin } : {}),
    ...(c.resist?.length ? { resist: c.resist.map((x) => x.trim().toLowerCase()) } : {}), ...(c.immune?.length ? { immune: c.immune.map((x) => x.trim().toLowerCase()) } : {}),
    ...(c.advSaves?.length ? { advSaves: c.advSaves } : {}), ...(c.advChecks?.length ? { advChecks: c.advChecks } : {}), ...(c.saves ? { saves: c.saves } : {}),
    ...(c.saveAll ? { saveAll: c.saveAll } : {}), ...(c.against ? { against: c.against } : {}), ...(c.own ? { own: c.own } : {}),
    ...(c.damage ? { damage: { dice: c.damage.dice, ...(c.damage.type ? { type: c.damage.type } : {}), ...(c.damage.weapon ? { weapon: true as const } : {}) } } : {}),
  };
  if (!Object.keys(mods).length && !c.maxHp && !c.ward && !c.retaliate && !c.concentration && !c.rounds) return { error: `${name}'s custom changes nothing: give some mods (resist, ac, attack, save, damage, maxHp, ward, retaliate...).` };
  return { name, level: c.spellLevel ?? 0, ...(c.concentration ? { conc: true as const } : {}), ...(c.bonusAction ? { bonus: true as const } : {}), targets: "area",
    ...(c.rounds ? { left: c.rounds - 1 } : {}), ...(Object.keys(mods).length ? { mods } : {}), ...(c.maxHp ? { maxHp: c.maxHp } : {}), ...(c.ward ? { ward: true as const } : {}), ...(c.retaliate ? { retaliate: c.retaliate } : {}) };
}

/** caster's curated effect (EFFECTS, by name) on targets (the caster when none). level: the slot level (its lowest by default), or Rage's
 * Barbarian level; dc: a save spell's DC; mod: the caster's spellcasting ability modifier (Heroism's temp HP each turn); skill: Guidance's */
/** metamagic: the caster's Metamagic on a spell (metamagic.ts: Distant and Subtle are spent and said, with no distances here) */
export interface EffectInput { /** (C23b) Sacred Weapon: the attack it imbues */ weapon?: string; /** the typed dc or mod is an item's own or a second spellcasting ability's, used instead of the sheet's (sheet.ts) */ notSheet?: NotSheet; caster: string; name: string; targets?: string[]; level?: number; dc?: number; mod?: number; skill?: string; metamagic?: string[]; /** Resistance: the damage type chosen */ damageType?: string; /** a legendary action of the caster's */ legendaryAction?: boolean; /** a name the table doesn't know: its mods */ custom?: CustomEffect; /** Careful Spell's creatures */ careful?: string[]; /** what the caster picks for a spell with a choice (Enhance Ability's ability, Fire Shield's warm or chill) */ choice?: string; extraAction?: boolean; free?: boolean; /** Polymorph, Animal Shapes, Shapechange, True Polymorph: the form's name (Scene.forms, or an SRD Beast), one for all targets or one each; permanent: True Polymorph kept for its full duration lasts until dispelled (forms.ts) */ form?: string | string[]; permanent?: boolean; /** Patient Defense's Dodge: its Bonus Action paid, no action (not a tool input) */ noAction?: boolean }
export interface EffectResult { name: string; caster: string; on: string[]; text: string }

/** caster's effect, applied: a save spell's targets save (saveThrow) and a failure takes it; a concentration spell (or Rage) ends the caster's
 * earlier concentration, and the caster concentrates on it once it takes hold; the same caster's same effect again replaces its earlier one.
 * With no tracked turn (startTurn), it starts the caster's turn, as an attack does (so its "until the start of your next turn" counts from it) */
export function resolveEffect(scene: Scene, typed: EffectInput, rng: Rng = Math.random): Outcome<EffectResult> {
  const s = structuredClone(scene), by = find(s, typed.caster), known = effectDef(typed.name) ?? entry(FEATURE_EFFECTS, typed.name);
  if (!by) return { error: `No combatant "${typed.caster}". In the scene: ${names(s)}.` };
  // (C22) the caster's sheet's numbers win (sheet.ts): its spell save DC where the effect needs one (or one was typed: an unwilling target's
  // save), its spellcasting modifier (Heroism), its CHA modifier (Aura of Protection), its level (Rage)
  const sheet: string[] = [], needsDc = !!known && (!!known.save || !!known.wards || !!known.repeatSave);
  if (typed.notSheet && typed.dc === undefined && typed.mod === undefined) return { error: `notSheet: "${typed.notSheet}" says a number isn't ${by.name}'s sheet's: give that dc or mod.` };
  const dcx = scrolled(s) && needsDc ? { dc: scroll(typed.level ?? known!.level).dc, note: "" } // (C23b) a Spell Scroll's own DC, by its spell's level
    : typed.dc !== undefined || needsDc ? sheetDc(s, by, typed.dc, typed.notSheet) : { dc: undefined, note: "" };
  const cha = by.checks?.cha; // (C28) Aura of Protection: "your Charisma modifier", not the spellcasting one (a Paladin may cast with another)
  const modx = known?.temp ? sheetMod(by, typed.mod, typed.notSheet) : known?.name === "Aura of Protection"
    ? { mod: cha ?? typed.mod, note: cha !== undefined && typed.mod !== undefined && typed.mod !== cha ? `${by.name}'s CHA modifier is ${cha} on its sheet: the ${typed.mod} given is not used.` : "" } : { mod: typed.mod, note: "" };
  const lvx = known?.rage ? sheetLevel(by, typed.level, "its Rage", "barbarian") : { level: typed.level };
  if ("error" in lvx) return lvx;
  sheet.push(...[dcx.note, modx.note].filter(Boolean));
  const input: EffectInput = { ...typed, dc: dcx.dc, mod: modx.mod, level: lvx.level };
  if (known && input.custom) return { error: `${known.name} is an effect the table knows: custom is for a name it doesn't (Stoneskin, Aid, Magic Weapon).` };
  const made = !known && input.custom ? (/^[^\n]{1,40}$/.test(input.name.trim()) ? customDef(input.name.trim(), input.custom) : { error: "A custom effect's name is 1 to 40 characters." }) : undefined;
  if (made && "error" in made) return made;
  const def = known ?? made;
  const halves = !def && input.name.includes("/") ? input.name.split("/").map((x) => effectDef(x.trim())?.name).filter(Boolean) : []; // (C26) "Enlarge/Reduce"
  if (halves.length) return { error: `${input.name.trim()} is cast as one of its halves: give name ${halves.map((x) => `"${x}"`).join(" or ")}.` };
  if (!def) return { error: `${input.name} isn't an effect this tool knows: ${Object.values(EFFECTS).map((d) => d.name).join(", ")}. A save spell's lasting condition goes through save (by, concentration, repeat).` };
  if (input.legendaryAction) {
    const lg = takeLegendary(s, by);
    if (lg) return lg;
  }
  // (a spell held readied is released at the level it was readied with)
  const level = input.level ?? (holding(s, by, def.name)?.held!.level || Math.max(1, def.level)), stuck = cantAct(by);
  if (def.level && (!Number.isInteger(level) || level < def.level || level > 9)) return { error: `${def.name} takes a level ${def.level} or higher slot.` };
  if (stuck) return { error: `${by.name} is ${title(stuck)}: it can't act.` };
  // transforming a form spell's bearers again is a Magic action, not a casting: a caster in its own Animal Shapes can still do it
  const rage = def.shape && reshapes(s, by, def.name, input.targets?.length ? input.targets : [by.id]) ? undefined : (s.lasting ?? []).find((l) => l.on === by.id && l.noSpells);
  if ((def.level || def.cantrip) && by.untrained) return { error: `${by.name} wears armor without training: it can't cast spells.` };
  if ((def.level || def.cantrip) && rage) return { error: `${by.name} is in a ${rage.name}: it can't cast spells.` };
  if (def.conc && !def.noSpells && rage) return { error: `${by.name} is in a ${rage.name}: it can't concentrate.` };
  if (def.thisTurn && s.turn?.tracked && s.turn.actor !== by.id) return { error: `${def.name} is taken on ${by.name}'s own turn.` };
  if (def.trait && !has(by.traits, def.trait.toLowerCase()) && !usesOf(by, def.trait)) return { error: `${by.name} has no ${def.trait} (the trait).` };
  const stranger = !def.trait && Object.hasOwn(GRANTS, def.name.toLowerCase()) ? lacks(by, def.name) : undefined; // (C25) Rage, Reckless Attack, Aura of Protection: owns.ts
  if (stranger) return stranger;
  const pick = (input.choice ?? input.damageType)?.trim().toLowerCase();
  if (def.picks && !def.picks.includes(pick ?? "")) return { error: `${def.name} needs ${def.picks.includes("fire") ? "damageType" : "choice"}: ${def.picks.join(", ")}.` };
  if (!def.picks && input.choice !== undefined) return { error: `choice is for a spell whose caster picks (Enhance Ability, Fire Shield): ${def.name} has none.` };
  if (def.name === "Guidance" && !input.skill?.trim()) return { error: "Guidance needs the skill it helps (skill)." };
  if (def.reducing && !WARDABLE.includes(input.damageType?.trim().toLowerCase() ?? "")) return { error: `${def.name} is against one damage type: give damageType (${WARDABLE.join(", ")}).` };
  if (def.repeatSave && input.dc === undefined) return { error: `${def.name} needs the caster's spell save DC (dc) when its sheet has no spellDc: the creature saves against it at the end of its turns.` };
  if (def.wards && input.dc === undefined) return { error: `${def.name} needs the caster's spell save DC (dc) when its sheet has no spellDc: a creature that targets the warded one saves against it.` };
  if (def.save && input.dc === undefined) return { error: `${def.name} needs the caster's spell save DC (dc).` };
  if (def.save && !input.targets?.length) return { error: `Name the creatures ${def.name} targets.` };
  if (def.level && made && !Number.isInteger(def.level)) return { error: "spellLevel is a whole number, 1 to 9." };
  if (made && !def.level && input.level !== undefined) return { error: `level is a spell slot's: say ${def.name} is a spell with custom.spellLevel (its lowest slot), or leave level out for a feature or an item.` };
  const ons: Combatant[] = [];
  for (const t of input.targets?.length ? input.targets : [by.id]) {
    const on = find(s, t);
    if (!on) return { error: `No combatant "${t}". In the scene: ${names(s)}.` };
    if (ons.includes(on)) return { error: `${on.name} is named twice.` };
    if (def.only && on.type && on.type.trim().toLowerCase() !== def.only) return { error: `${def.name} targets a ${title(def.only)}: ${on.name} is ${on.type}.` };
    ons.push(on);
  }
  if (def.targets === "self" && (ons.length !== 1 || ons[0] !== by)) return { error: `${def.name} is on ${by.name} only.` };
  if (def.name === BOND && ons.includes(by)) return { error: `${BOND} is on another creature, never its caster: name it in targets.` };
  // a form spell (forms.ts): each target's form checked before anything is spent; permanent and transforming again finish the call here
  const forms = def.shape || input.form !== undefined || input.permanent ? shapes(s, by, ons, def, input) : undefined;
  if (forms && !(forms instanceof Map)) return "error" in forms ? forms : { scene: s, result: { name: def.name, caster: by.name, on: forms.on, text: forms.text } };
  const meta = def.level || def.cantrip ? spendMeta(by, input.metamagic, "effect", { grows: !!def.more, two: incarnate(s, by), freeOn: apotheosis(s, by) }) : input.metamagic?.length ? { error: `Metamagic changes a spell: ${def.name} isn't one.` } : undefined;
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
  const pass = !!input.free || !!input.legendaryAction; // off by's turn (economy.ts notTurn)
  const taken = def.bonus || quick ? takeBonus(s, by, def.bonus ? def.name : "Quickened Spell", pass) : undefined;
  if (taken) return taken;
  const pre = def.pre?.(s, by, ons, input); // (C23b) a feature's own checks and cost
  if (pre && "error" in pre) return pre;
  let slotted = "";
  if (!def.level && !def.cantrip) { // a feature or an action: its own uses (Rage), and Dodge takes the action
    const acted = def.name === "Dodge" && !input.noAction ? takeAction(s, by, def.name, input.extraAction, false, pass) : undefined;
    if (acted) return acted;
    const running = (s.lasting ?? []).some((l) => l.by === by.id && l.on === by.id && l.name === def.name); // Rage while raging: no second use
    if (def.rage && running) { // the Bonus Action that extends a Rage: it goes on as it was (its 10 minutes keep counting)
      if (s.turn?.actor === by.id) s.turn.engaged = true;
      return { scene: s, result: { name: def.name, caster: by.name, on: [by.name], text: `${by.name} extends its Rage (a Bonus Action).` } };
    }
    // Sorcery Incarnate: with no use of Innate Sorcery left, 2 Sorcery Points activate it
    const dry = def.name === "Innate Sorcery" && usesOf(by, def.name)?.left === 0 && has(by.traits, "sorcery incarnate") && (by.sorcery?.left ?? 0) >= 2;
    if (dry && !input.free) by.sorcery!.left -= 2;
    const own = input.free ? { text: "" } : dry ? { text: ` Sorcery Incarnate: 2 Sorcery Points (${by.sorcery!.left} left).` } : spendUse(by, def.name);
    if ("error" in own) return own;
    slotted = own.text.trim();
  }
  if (def.level || def.cantrip) { // a spell: the Magic action unless it's a Bonus Action, and a slot unless a cantrip
    const refused = !def.bonus && !quick && !def.slow ? takeMagic(s, by, def.name, input.extraAction, pass) : undefined;
    if (refused) return refused;
    const slot = castSlot(s, by, def.name, def.level ? level : 0, rng, input.free, def.level, quick);
    if ("error" in slot) return slot;
    slotted = slot.text.trim();
  }
  // Twinned Spell: one effective level higher, for a spell that takes one more creature a level
  const max = def.targets === "self" ? 1 : def.targets === "area" ? Infinity : def.targets + (def.more ? level - def.level + (meta?.has("twinned") ? 1 : 0) : 0);
  if (ons.length > max) return { error: `${def.name}${def.more ? ` at level ${level}` : ""} takes up to ${max} creature${max === 1 ? "" : "s"}.` };
  if (meta?.has("extended") && def.left !== undefined && def.left < 9) return { error: `Extended Spell doubles a duration of 1 minute or longer: ${def.name} lasts less.` };
  const began = s.turn?.actor !== by.id && !s.turn?.tracked ? beginTurn(s, by.id).trim() : "";
  const mods = pre?.mods ?? traitMods(by, def.name, typeof def.mods === "function" ? def.mods(level, input.skill?.trim(), input.mod, pick) : def.mods), lines: string[] = [], took: Combatant[] = [];
  const hpUp = (def.maxHp ?? 0) + (def.maxHpPer ?? 0) * Math.max(0, level - def.level) + (def.maxHpDice ? roll(def.maxHpDice, rng).total : 0), back = typeof def.retaliate === "function" ? def.retaliate(pick) : def.retaliate;
  let text = (def.conc || def.noSpells) && by.concentrating ? endConcentration(s, by, ` (${def.name} replaces it)`).trim() : "";
  const old = (def.name === BOND ? rebond(s, ons) : "") // cast again on either creature of a bond: that bond ends
    + endLasting(s, (l) => l.by === by.id && l.name === def.name && ons.some((o) => o.id === l.on)); // Barkskin twice: one each
  const shown = def.level || def.cantrip ? reveal(s, by) : ""; // casting a spell ends the caster's Invisibility
  for (const on of ons) {
    if (!inPlay(on)) { lines.push(`${on.name} is ${on.dead ? "dead" : "at 0 HP"}: skipped.`); continue; }
    if (def.needs && !has(on.traits, def.needs.toLowerCase())) { lines.push(`${on.name} has no ${def.needs}: ${def.name} does nothing to it.`); continue; }
    if (def.unarmored && on.armor) return { error: `${def.name} is for a creature not wearing armor: ${on.name} wears it.` };
    if (def.unarmored && on.checks?.dex === undefined && input.mod === undefined) return { error: `${def.name} sets the target's AC to 13 + its DEX modifier: ${on.name} has no DEX (checks.dex) in the scene; give mod.` };
    const want = def.conditions ?? [], immune = (k: string) => has(armored(s, on).immune, k.toLowerCase()), none = !mods && want.length > 0 && want.every(immune);
    if (def.hpAtMost !== undefined && on.hp > def.hpAtMost) { lines.push(`${on.name} has more than ${def.hpAtMost} HP: its Speed is 0 until the start of ${by.name}'s next turn.`); continue; }
    if (def.unwilling && input.dc !== undefined && on !== by) { // a dc says the creature is unwilling
      const t = saveThrow(s, on, def.unwilling, input.dc, rng, { spell: true, ...(spared.has(on) ? { succeeds: "Careful Spell", careful: true } : {}), ...(on === heightened ? { dis: ["Heightened Spell: Disadvantage"] } : {}) }) as Thrown;
      lines.push(`${t.text}.`);
      if (t.saved) continue;
    }
    if (def.save) {
      const t = saveThrow(s, on, def.save, input.dc!, rng, { against: def.conditions, spell: true, keep: none, // no player's faces: never an error; keep: failing changes nothing
        ...(spared.has(on) ? { succeeds: "Careful Spell", careful: true } : {}), ...(on === heightened ? { dis: ["Heightened Spell: Disadvantage"] } : {}) }) as Thrown;
      lines.push(`${t.text}.`);
      if (t.saved) continue;
    }
    // the effect holds every condition it imposes (another effect may already give one: it stays while either does); given: the new ones
    const held = want.filter((k) => !immune(k)), given = held.filter((k) => !has(on.conditions, k.toLowerCase()));
    for (const k of want.filter(immune)) lines.push(`${on.name} can't be ${k} (immune).`);
    if (none) continue;
    // (C28) Mindless Rage: "the condition ends on you"; any other immunity suppresses it while it lasts (Calm Emotions, an aura, Heroism)
    const immuneTo = (mods?.immune ?? []).map(title);
    if (def.rage) unhush(s, on, immuneTo);
    const lifted = def.rage ? cureConditions(s, on, immuneTo) : "", hushed = def.rage ? [] : suppress(s, on, immuneTo);
    if (lifted) lines.push(lifted.trim());
    if (hushed.length) lines.push(`${on.name}'s ${hushed.map((k) => k.name).join(" and ")} ${hushed.length > 1 ? "are" : "is"} suppressed while ${def.name} lasts.`);
    if (def.cures) { const c = cureConditions(s, on, def.cures); if (c) lines.push(c.trim()); }
    const shaped = forms ? shift(s, on, forms.get(on)!, def.name, lines) : {}; // its own statement: it ends an earlier form, which rewrites s.lasting
    s.lasting = [...(s.lasting ?? []), {
      name: def.name, by: by.id, on: on.id, ...((def.level || def.cantrip) && (made || level > def.level) ? { level: def.level ? level : 0 } : {}), ...(def.conc ? { conc: true as const } : {}), ...(mods ? { mods: structuredClone(mods) } : {}), ...(held.length ? { conditions: held } : {}),
      ...(def.repeat && def.save ? { repeat: { ability: def.save, dc: input.dc!, magic: true as const, ...(on === heightened ? { dis: true as const } : {}), ...(def.damageSave ? { damage: true as const } : {}) } } : {}),
      ...(def.left !== undefined ? { left: meta?.has("extended") ? Math.min(2 * def.left + 1, 14399) : def.left } : {}), ...(def.next ? { next: def.next } : {}), ...(def.thisTurn ? { thisTurn: true as const } : {}), ...(def.rage && has(by.traits, "persistent rage") ? { lapse: "out" as const, left: 99 } : def.lapse ? { lapse: def.lapse } : {}), ...(def.attackEnds ? { attackEnds: true as const } : {}), ...(def.noSpells ? { noSpells: true as const } : {}),
      ...(def.temp && (input.mod ?? 0) > 0 ? { temp: input.mod! } : {}), ...(def.noReact ? { noReact: true as const } : {}),
      ...(def.images ? { images: def.images } : {}), ...(def.wards ? { sanctuary: input.dc! } : {}),
      ...(hpUp ? { maxHp: hpUp } : {}), ...(hushed.length ? { suppressed: hushed } : {}), ...(def.ward ? { ward: true as const } : {}), ...(back ? { retaliate: back } : {}), ...(mods?.haste ? { lethargy: true as const } : {}),
      ...(def.rage && !has(by.traits, "persistent rage") ? { rage: { fresh: true as const, left: 100 } } : {}), // Persistent Rage needs no extending
      ...(def.reducing ? { reduce: { dice: def.reducing, type: input.damageType!.trim().toLowerCase() } } : {}), ...(def.repeatSave ? { repeat: { ability: def.repeatSave, dc: input.dc!, magic: true as const } } : {}),
      ...(def.each ? { each: def.each } : {}), ...(def.revive ? { mend: 1, at0: true as const } : {}),
      ...shaped, ...def.also, ...pre?.also,
    }];
    if (hpUp) { const was = on.hp; on.maxHp += hpUp; if (!has(on.traits, "swarm")) on.hp += hpUp; if (was <= 0) revive(on); endLasting(s, (l) => l.on === on.id && l.name === "Knocked Out"); } // Aid: the maximum and the current HP rise together, a dying creature wakes
    if (given.length) on.conditions = [...(on.conditions ?? []), ...given];
    took.push(on);
  }
  if (def.conc && took.length) {
    by.concentrating = def.name;
    if (meta?.has("extended")) by.concMeta = { spell: def.name, extended: true };
    else delete by.concMeta;
  }
  const what = [...describe(mods), ...(def.temp ? [(input.mod ?? 0) > 0 ? `${input.mod} temporary HP at the start of each of its turns` : "no temporary HP (no mod given)"] : []), ...(def.conditions ? [def.conditions.join(" and ")] : []), ...(def.repeat && def.save ? [`a ${def.save.toUpperCase()} save at the end of each of its turns ends it`] : []),
    ...(def.images ? [`${def.images} duplicates: attack rolls a d6 for each on every hit against it, and on a 3 or higher a duplicate is hit instead`] : []),
    ...(def.wards ? [`a creature that targets it with an attack roll or a damaging spell first makes a DC ${input.dc} WIS save (attack, save and damage roll it; for a damaging spell they don't know, roll save for its caster first) or loses the attack or spell; it ends once the bearer makes an attack roll, casts a spell or deals damage`] : []),
    ...(def.name === BOND ? [`+1 on saves; each time it takes damage ${by.name} takes the same amount (the tools apply it); it ends if ${by.name} drops to 0 HP, and end it yourself when they are more than 60 feet apart`] : []),
    ...(def.attackEnds && !def.wards ? ["it ends once the bearer makes an attack roll"] : []), ...(hpUp ? [`HP maximum and current HP +${hpUp} while it lasts`] : []), ...(def.ward ? ["the first drop to 0 HP leaves 1 HP, and it ends"] : []), ...(def.reducing ? [`${input.damageType!.trim()} damage it takes falls by ${def.reducing}, once a turn`] : []), ...(def.repeatSave ? [`a ${def.repeatSave.toUpperCase()} save at the end of each of its turns ends it`] : []), ...(back ? [`a melee attacker within 5 ft who hits it takes ${back.dice} ${back.type}`] : []),
    ...(def.noReact ? ["no reactions; one attack an Attack action; half Speed; a spell it casts with a Somatic component fails 25% of the time (roll that yourself: the tools don't know components)"] : []), ...(def.thisTurn ? ["this turn only"] : def.left === 0 ? [`until the ${def.also?.endOf ? "end" : "start"} of ${by.name}'s next turn`] : []), ...(def.conc ? ["concentration"] : [])];
  lines.push(took.length ? `${def.name} on ${took.map((c) => c.name).join(", ")}${what.length ? `: ${what.join("; ")}` : " (recorded)"}.` : `${def.name} takes hold on no one.`);
  if (def.says && took.length) lines.push(def.says);
  if (def.slow) lines.push(`${def.name} takes ${def.slow} to cast (not within a fight's turn: no action was taken).`);
  for (const on of took) { const t = checkActs(s, on); if (t) lines.push(t.trim()); }
  if (!took.includes(by)) { const t = checkActs(s, by).trim(); if (t) lines.push(t); } // the caster's Haste ended as it cast: Incapacitated
  text = [began, ...sheet, slotted, meta?.text, text, old.trim(), shown.trim(), ...lines, pre?.text].filter(Boolean).join(" ");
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
    // (C23b) "you can spend half your Speed to right yourself ... if your Speed is 0, you can't right yourself"
    const pinned = w === "prone" ? ["grappled", "restrained"].find((k) => has(c.conditions, k)) : undefined;
    if (pinned) return { error: `${c.name}'s Speed is 0 (${title(pinned)}): it can't stand up until that ends.` };
    // (C23b) Self-Restoration: "you can remove one of the following conditions from yourself at the end of each of your turns: Charmed,
    // Frightened, or Poisoned", whatever holds it. ponytail: asked any time in its own turn, once a turn; the tool doesn't know the turn's end
    if (has(c.traits, "self-restoration") && ["charmed", "frightened", "poisoned"].includes(w) && (!s.turn?.tracked || s.turn.actor === c.id)) {
      const t = s.turn ?? (s.turn = { actor: "" }), k = `${c.id}:Self-Restoration`;
      if (t.once?.includes(k)) return { error: `Self-Restoration removes one condition at the end of each of ${c.name}'s turns: it has this turn${timed ? ` (its ${title(w)} is ${timed.name}'s)` : ""}.` };
      t.once = [...(t.once ?? []), k];
      for (const l of holds) l.conditions = l.conditions!.filter((x) => x.trim().toLowerCase() !== w);
      const empty = holds.filter((l) => !l.conditions!.length), more = endLasting(s, (l) => empty.includes(l));
      c.conditions = c.conditions!.filter((x) => x.trim().toLowerCase() !== w);
      if (!c.conditions.length) delete c.conditions;
      return done(`Self-Restoration: ${c.name} is no longer ${title(w)}.${more}`);
    }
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
