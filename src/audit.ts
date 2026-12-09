// The scene check (C24): what the tools will not count, will pass unchecked, will roll at +0 or will ask the model for, creature by creature,
// from the fields the handlers read. Enforcement is per creature and silent when a field is missing (a Fireball with no `slots` spends
// nothing; a Barbarian's Rage with no "Rage" entry in `uses` is never counted), so an app runs this over its mapping once, and the status tool shows the
// lines to the model. Nothing is listed for src/example.ts. The class features and the levels they come at are from the System Reference
// Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0
// (https://creativecommons.org/licenses/by/4.0/legalcode).
import { ownRow } from "./conditions.ts";
import { distance } from "./names.ts";
import { indomitableUses } from "./rest.ts";
import { TRAITS, TRAIT_ALIASES } from "./traits.ts";
import { usesOf } from "./uses.ts";
import { srdLevel } from "./srd-levels.ts";
import type { Ability, Combatant, Scene } from "./types.ts";

/** who: the creature's name ("" for the scene); field: the Combatant or Scene key to set; note: what happens without it */
export interface SceneNote { who: string; field: string; note: string }

const key = (x: string) => x.trim().toLowerCase().replace(/’/g, "'");
const title = (n: string) => n.replace(/(^|[ /-])([a-z])/g, (_, a: string, b: string) => a + b.toUpperCase());
const ABILITIES: Ability[] = ["str", "dex", "con", "int", "wis", "cha"];
/** the uses entries whose Short Rest return the library knows by name (uses.ts BACK), so they need no back */
const KNOWN_BACK = ["rage", "second wind", "channel divinity", "action surge", "stroke of luck", "adrenaline rush", "bardic inspiration"];

type Need = { field: string; from?: number; has: (c: Combatant) => boolean; note: string };
const uses = (name: string, from?: number): Need => ({ field: "uses", ...(from ? { from } : {}), has: (c) => !!usesOf(c, name),
  note: `no "${name}" entry in uses: ${name} is never counted (it has it, with no limit on its uses)` });
// (C26) every sheet says its slots: with none set, any spell cast in its name (by, with a typed dc) spends nothing at any level, whatever
// else the sheet lists. [] is the answer for a creature with none (an SRD 5.2.1 stat block casts At Will and X/Day, never from slots)
const SLOTS: Need = { field: "slots", has: (c) => c.slots !== undefined, note: "no slots: a leveled spell cast in its name spends nothing and is never refused, at any level" };
/** what each SRD class's sheet must carry for its features to be counted, from the level the class gets it.
 * ponytail: the SRD's twelve classes by name; a homebrew class in levels is not checked (add a row) */
const CLASS: Record<string, Need[]> = {
  barbarian: [uses("Rage")],
  bard: [uses("Bardic Inspiration"), SLOTS],
  cleric: [uses("Channel Divinity", 2), SLOTS],
  druid: [{ field: "wild", from: 2, has: (c) => !!c.wild, note: "no wild: Wild Shape is refused" }, SLOTS],
  fighter: [uses("Second Wind"), uses("Action Surge", 2), { field: "indomitable", from: 9, has: (c) => c.indomitable !== undefined, note: "no indomitable: Indomitable is refused" }],
  monk: [{ field: "focus", from: 2, has: (c) => !!c.focus, note: "no focus: Stunning Strike, Flurry of Blows, Patient Defense and Step of the Wind are refused" }, uses("Wholeness of Body", 6)],
  paladin: [uses("Lay on Hands"), uses("Channel Divinity", 3), SLOTS],
  ranger: [SLOTS, uses("Tireless", 10)],
  rogue: [{ field: "sneak", has: (c) => !!c.sneak, note: "no sneak: Sneak Attack is never added" }],
  sorcerer: [{ field: "sorcery", from: 2, has: (c) => !!c.sorcery, note: "no sorcery: Metamagic and Font of Magic are refused" }, SLOTS],
  warlock: [SLOTS],
  wizard: [{ field: "arcane", has: (c) => !!c.arcane, note: "no arcane: Arcane Recovery is refused" }, SLOTS],
};
/** a trait whose rule reads another field and passes silently without it */
const TRAIT_NEEDS: Record<string, Need> = {
  // (C25) a feature held by its trait (owns.ts) is counted only by its uses entry
  ...Object.fromEntries(["Action Surge", "Second Wind", "Rage", "Lay on Hands", "Channel Divinity", "Bardic Inspiration", "Adrenaline Rush", "Wholeness of Body", "Tireless", "Breath Weapon"].map((n) => [n.toLowerCase(), uses(n)])),
  "turn undead": uses("Channel Divinity"), "divine spark": uses("Channel Divinity"),
  "stunning strike": { field: "focus", has: (c) => !!c.focus, note: "no focus: Stunning Strike expends a Focus Point and is refused" },
  "stroke of luck": uses("Stroke of Luck"), "boon of fate": uses("Boon of Fate"), "tactical mind": uses("Second Wind"), "uncanny metabolism": uses("Uncanny Metabolism"),
  "innate sorcery": uses("Innate Sorcery"), "cutting words": uses("Bardic Inspiration"), "peerless skill": uses("Bardic Inspiration"),
  // (C26) the features spent "when their entry is listed" that nothing else on the sheet stops
  ...Object.fromEntries(["Fire's Burn", "Frost's Chill", "Hill's Tumble", "Storm's Thunder"].map((n) => [n.toLowerCase(), uses("Giant Ancestry")])),
  "stone's endurance": uses("Stone's Endurance"), "dark one's own luck": uses("Dark One's Own Luck"), "nature's veil": uses("Nature's Veil"),
  "sacred weapon": uses("Channel Divinity"), "abjure foes": uses("Channel Divinity"), "preserve life": uses("Channel Divinity"),
  "indomitable might": { field: "scores", has: (c) => c.scores?.str !== undefined, note: "no scores.str: Indomitable Might is not applied" },
  "boon of irresistible offense": { field: "scores", has: (c) => c.scores?.str !== undefined || c.scores?.dex !== undefined, note: "no scores.str or scores.dex: Overwhelming Strike adds nothing" },
  "elemental affinity": { field: "affinity", has: (c) => !!c.affinity, note: "no affinity: Elemental Affinity's damage type is not checked" },
  "land's aid": { field: "wild", has: (c) => !!c.wild, note: "no wild: Land's Aid spends no Wild Shape use" },
  "nature's sanctuary": { field: "wild", has: (c) => !!c.wild, note: "no wild: Nature's Sanctuary spends no Wild Shape use" },
};

/** what isn't switched on in scene: one line a gap, none for a fully mapped scene (src/example.ts). It reads the scene and changes nothing */
export function auditScene(scene: Scene): SceneNote[] {
  const out: SceneNote[] = [], known = [...TRAITS.map(key), ...Object.keys(TRAIT_ALIASES)];
  if (!scene.combatants.some((c) => c.player)) out.push({ who: "", field: "player", note: "no creature is marked player: a d20 the model types is taken for any creature, a monster too" });
  for (const c of scene.combatants) {
    const add = (field: string, note: string) => out.push({ who: c.name, field, note });
    const missing = (have: Partial<Record<Ability, number>> | undefined) => ABILITIES.filter((a) => have?.[a] === undefined).map((a) => a.toUpperCase()).join(", ");
    if (missing(c.saves)) add("saves", `no ${missing(c.saves)} save bonus: that save rolls at +0`);
    if (missing(c.checks)) add("checks", `no ${missing(c.checks)} modifier: that check rolls at +0 (DEX: Initiative), and a DC or an Unarmed Strike built on it is refused`);
    if (c.prof === undefined) add("prof", "no Proficiency Bonus: a DC of 8 + modifier + Proficiency Bonus (Grapple, Shove, Topple, thrown gear, a feature's save) is refused or skipped");
    if (c.level === undefined && c.cr === undefined) add("level", "no level and no cr: a cantrip rolls the dice its sheet lists whatever its level, a class feature asks the model for the level, and Polymorph on it is refused");
    if (c.size === undefined) add("size", "no size: a size limit (Grapple, Shove, Push, a stat block's \"Large or smaller\") passes it");
    if (c.type === undefined) add("type", "no creature type: a rule for one type (Hold Person's Humanoid, Turn Undead's Undead, Divine Smite's Fiend or Undead) is not checked against it");
    if (c.player && !c.deathSaves) add("deathSaves", "a player character with no deathSaves: at 0 HP it is out of the fight and makes no death saves");
    if (c.player && !c.hitDice) add("hitDice", "no hitDice: a Short Rest can't spend Hit Point Dice for it");
    // (C25) a count with no maximum never comes back on a Long Rest (Indomitable's is the Fighter's level's when the sheet has it)
    if (c.legendary !== undefined && c.legendaryMax === undefined) add("legendaryMax", "legendary (Legendary Resistance) with no legendaryMax: a Long Rest doesn't bring its uses back");
    if (c.indomitable !== undefined && c.indomitableMax === undefined && !indomitableUses(c)) add("indomitableMax", "indomitable with no indomitableMax and no Fighter level: a Long Rest doesn't bring its uses back");
    // (C27) a field in a shape no handler reads
    if (c.arcane !== undefined && (typeof c.arcane !== "object" || typeof (c.arcane as { level?: unknown })?.level !== "number")) add("arcane", "arcane is { level: the Wizard level }: in any other shape Arcane Recovery is refused");
    // (C27) a stat block mapping the tools would refuse, or never reach: a name its Multiattack uses or swaps in that is nothing on the sheet
    // and no SRD spell, an attack in also, a spell cast below its own level, casts that names no spell
    const on = (n: string) => key(n) === "spellcasting" || srdLevel(n) !== undefined || [...(c.actions ?? []), ...(c.uses ?? []), ...(c.recharge ?? [])].some((x) => key(x.name) === key(n)) || (c.atWill ?? []).some((x) => key(x) === key(n));
    const attack = (n: string) => (c.attacks ?? []).some((a) => key(a.name) === key(n));
    for (const n of c.also ?? []) {
      if (attack(n)) add("also", `"${n}" is an attack: an attack roll counts in attacksPerAction (raise it by one), and also is for what the Multiattack uses besides its attacks (a stat action, a spell)`);
      else if (!on(n)) add("also", `"${n}" is nothing on its sheet (an entry in actions, uses, recharge or atWill, an SRD spell, or "Spellcasting"): its Multiattack never uses it`);
    }
    if (c.alsoTimes !== undefined && !c.also?.length) add("alsoTimes", "alsoTimes with no also: it counts nothing");
    for (const x of c.swaps ?? []) { const n = typeof x === "string" ? x : x.name; if (!on(n) && !attack(n)) add("swaps", `"${n}" is nothing on its sheet (an entry in actions, uses, recharge or atWill, an SRD spell, or "Spellcasting"): its Multiattack never swaps it in`); }
    const low = (field: string, n: string, lv: number | undefined) => { const own = srdLevel(n); if (own !== undefined && lv !== undefined && lv < own) add(field, `${title(n)} is a level ${own} spell: at level ${lv} it is refused`); };
    for (const [n, lv] of Object.entries(c.versions ?? {})) low("versions", n, lv);
    for (const u of c.uses ?? []) low("uses", u.name, u.level);
    for (const r of c.recharge ?? []) for (const n of r.casts ?? []) if (srdLevel(n) === undefined) add("recharge", `"${n}" in ${r.name}'s casts is no SRD spell: no casting is paid by it`);
    // a caster: its sheet has a spell number, or a class that casts
    const caster = c.spellDc !== undefined || c.spellMod !== undefined || c.spellAbility !== undefined || !!c.slots?.length || !!c.atWill?.length;
    if (!SLOTS.has(c)) add("slots", `${SLOTS.note} (set slots: [] for a creature with none; a stat block's X/Day spells go in uses, its At Will ones in atWill)`);
    // (C26) a Dragonborn's breath is its Breath Weapon (fixed.ts), counted only by its uses entry
    if (c.breath !== undefined && !usesOf(c, "Breath Weapon") && !c.recharge?.some((r) => key(r.name) === "breath weapon")) add("uses", uses("Breath Weapon").note);
    if (caster && c.spellDc === undefined) add("spellDc", "no spellDc: a spell with a save asks the model for dc");
    if (caster && c.spellMod === undefined && (c.spellAbility === undefined || c.checks?.[c.spellAbility] === undefined)) add("spellMod", "no spellMod: a spell that adds the spellcasting modifier (a healing spell, Heroism) asks the model for mod or adds 0");
    for (const a of c.attacks ?? []) if (a.mastery && a.mod === undefined) add("attacks", `${a.name} has a mastery and no mod: Graze and Topple are skipped`);
    for (const u of c.uses ?? []) if (c.cr === undefined && !u.back && !KNOWN_BACK.includes(key(u.name))) add("uses", `"${u.name}" has no back: it returns only on a Long Rest (say back: "long", "short" or "short-one")`);
    // class resources, by the classes the sheet names
    const classes = Object.entries(c.levels ?? {});
    if (c.level !== undefined && !classes.length) add("levels", "no levels (its classes by name: { fighter: 5 }): this check can't tell which class resources are missing, and a class feature (Rage, Second Wind, Lay on Hands, Channel Divinity, Bardic Inspiration, Action Surge) is refused unless its uses entry or trait is mapped, and Jack of All Trades isn't added without its trait");
    // (C28 review) a class feature reads its class's levels entry by the bare class name
    for (const [cls] of classes) if (!Object.hasOwn(CLASS, key(cls))) add("levels", `"${cls}" is no class name: no class feature reads a level from it (the bare name: { fighter: 5 }; a subclass is a trait)`);
    const told = new Set<string>();
    const need = (n: Need) => { if (!n.has(c) && !told.has(n.note)) { told.add(n.note); if (!(n === SLOTS && out.some((x) => x.who === c.name && x.field === "slots"))) add(n.field, n.note); } };
    for (const [cls, lv] of classes) for (const n of ownRow(CLASS, key(cls)) ?? []) if (lv >= (n.from ?? 1)) need(n);
    for (const t of (c.traits ?? []).filter((x) => typeof x === "string")) {
      const k = ownRow(TRAIT_ALIASES, key(t)) ?? key(t), wants = ownRow(TRAIT_NEEDS, k);
      if (wants) need({ ...wants, note: `${t}: ${wants.note}` });
      if (known.includes(key(t))) continue;
      const near = TRAITS.find((x) => distance(key(x), key(t)) <= (x.length >= 12 ? 2 : 1));
      add("traits", `"${t}" is not a trait the rules read${near ? ` ("${near}" is)` : ""}: as a trait it switches nothing on. If the tools run the feature from another field (Lay on Hands and the like: uses; Extra Attack: attacksPerAction; Legendary Resistance: legendary; Stunning Strike: focus), map that field, and never rule it by hand (act's feature and react can still name it; TRAITS lists the names read)`);
    }
  }
  return out;
}
