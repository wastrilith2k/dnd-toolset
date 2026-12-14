// The common spells by name (2024): a save spell's ability, dice at its slot (or a cantrip's at its caster's level), targets and what a failure
// does (SAVE_SPELLS, read by save); an attack spell's dice at its slot and its rider on a hit (ATTACK_SPELLS, read by attack); Magic Missile's
// darts (read by damage). The model names the spell; the tools do the arithmetic and the bookkeeping. Rules paraphrased from the System Reference
// Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
import { scale } from "./dice.ts";
import { cantAct, has, inPlay } from "./conditions.ts";
import { kill } from "./death.ts";
import { metaName } from "./metamagic.ts";
import { armored, bearing, endConcentration, endLasting, entry, reveal } from "./lasting.ts";
import { find, lowerMax } from "./scene.ts";
import { acidLater } from "./later.ts";
import { MORE_SAVES, grown, laterCall, moreFail, standing } from "./spells-more.ts";
import type { SaveInput } from "./saves.ts";
import type { Ability, Attack, Combatant, Damage, Lasting, Scene } from "./types.ts";
import { barredBy } from "./economy.ts";

/** a damage part at the spell's lowest level; per: what each slot level above it adds (a cantrip's dice grow by its own at levels 5, 11 and 17) */
interface Part { dice: string; type: string; per?: string }
/** a save spell. level: its lowest slot (0: a cantrip); half: false, a success takes none; targets: the most it takes (more: one more a slot level
 * above); conditions a failure gives, lasting with the caster's concentration (holds: "conc"), until the start of its next turn (until), rounds
 * with a repeat save, or until damage (hurtEnds); conc: it's a concentration spell (the caster concentrates from the call that casts it);
 * noCover: cover doesn't help; dis: a creature of this type saves with Disadvantage; fails: one of this type fails; reaction: it's cast as the
 * caster's reaction; fail: a failure's rider (mock: Disadvantage on its next attack roll; flee: its reaction spent moving away; push: 10 ft;
 * dust: 0 HP kills it); win: a success's (stun: Stunning Strike's Advantage); then: a failed repeat save's conditions instead (Sleep); sleeps: a
 * creature that doesn't sleep (Trance, immune to Exhaustion) succeeds; feature: a class feature's save, not a spell's (no slot, no Magic
 * Resistance, Rage doesn't stop it) */
export interface SaveSpell {
  name: string; level: number; ability: Ability; damage?: Part[]; half?: false; targets?: number; more?: true; conditions?: string[]; holds?: "conc";
  // later: what a later call of its concentration costs its caster on its own turn
  later?: "bonus" | "magic";
  // enters: it also forces its save on other turns (a creature enters the area or ends its turn there): off its caster's turn a running
  // call costs nothing. Call Lightning and Sunbeam have no such save: their later call is the Magic action only
  enters?: true;
  // burst: the save half of a spell that also makes an attack (Ice Knife): one casting
  burst?: true;
  until?: "start" | "end"; rounds?: number; repeat?: true; hurtEnds?: true; conc?: true; noCover?: true; dis?: string; fails?: string; reaction?: true;
  fail?: "mock" | "flee" | "push" | "dust" | "revert" | "drain" | "counter" | "acid" | "burn" | "oil" | "net" | "unfocus" | "stink" | "dazzle" | "word"; win?: "stun"; then?: string[]; sleeps?: true; feature?: true;
  // gear: thrown adventuring gear, one of the Attack action's attacks against its thrower's DC (gear.ts); only: the creature types it harms
  // (Holy Water); big: a Huge or larger creature succeeds (a Net)
  gear?: true; only?: string[]; big?: true;
  // area: the spell stays with no one held in it; types: the damage types its caster chooses between (the first by default)
  area?: true; types?: string[];
  // (C23a: the rows of spells-more.ts) bonus: its casting time is a Bonus Action; kinds: the creature types it works on (any other succeeds
  // unrolled; one with no type in the scene passes); immune: a creature immune to this condition succeeds unrolled; options: the caster's
  // choice (save's choice), each a change to the row; stands: an area that stays this many rounds with no concentration (its later calls cost
  // nothing); says: what the rules leave to the model, said in the result; bare: its failure lasts with no condition (Confusion); extra: what
  // else the failure's lasting effect carries (mods, a tick at the start of its turns, a roll each turn); tickPer: the tick's dice a slot level
  // above its lowest; again: its repeat save's own rules (turns.ts); budget: the damage it can deal before it ends (Guardian of Faith)
  bonus?: true; kinds?: string[]; immune?: string; options?: Record<string, Partial<SaveSpell>>; stands?: number; says?: string; bare?: true;
  extra?: Partial<Lasting>; tickPer?: string; again?: Partial<NonNullable<Lasting["repeat"]>>; budget?: number;
  /** (C25) what a creature that failed does on its next turn (Command): recorded on it, said at the start of that turn (turns.ts) */
  nextTurn?: { told: string; gives?: string[]; bars?: Lasting["bars"] };
  // lone: a spell on single creatures that ends once it holds no one; quiet: no save as it is cast, so act (Magic, spell) can cast it with
  // no target; grows: dice its damage gains at the end of each of its caster's turns (Delayed Blast Fireball); ends: its save ends the spell;
  // runOnly: only a call of the running spell (Holy Aura, cast with effect); spares: creature types that succeed unrolled; advBig: a Large
  // or larger creature saves with Advantage
  /** rerun: the SRD gives this row saves after its casting (an area, a later action): a later call by its concentrating caster runs free; without
   * it a later call is refused (a new casting says cast: true). once: such a later call comes once a casting. oneHeld: it holds one creature at a time */
  rerun?: true; once?: true; oneHeld?: true;
  /** (C26) late: the SRD gives it no save as it appears (Stinking Cloud: "Each creature that starts its turn in the Sphere"), so save never
   * casts it (act does); owes: this save is taken with its creature's own action (Irresistible Dance's repeat) */
  late?: true; owes?: true;
  lone?: true; quiet?: true; grows?: true; ends?: true; runOnly?: true; spares?: string[]; advBig?: true;
}

/** a save spell by a model's name, the core table's or spells-more.ts's, with the caster's choice (options) folded in */
export const saveSpell = (name: string | undefined, choice?: string): SaveSpell | undefined => {
  const def = name ? entry(SAVE_SPELLS, name) ?? entry(MORE_SAVES, name) : undefined, opt = def?.options ? def.options[choice?.trim().toLowerCase() ?? "cast"] : undefined; // ("cast": the option a call with no choice gets, when the row has one)
  return def && opt ? { ...def, ...opt } : def;
};

const d = (dice: string, type: string, per?: string): Part => ({ dice, type, ...(per ? { per } : {}) });

// ponytail: Dragon's Breath (its type is the caster's choice: give damage) isn't the table's; Sleep's two saves and Blindness/Deafness's choice
// go through save's conditions
export const SAVE_SPELLS: Record<string, SaveSpell> = {
  "acid splash": { name: "Acid Splash", level: 0, ability: "dex", damage: [d("1d6", "acid")], half: false },
  "sacred flame": { name: "Sacred Flame", level: 0, ability: "dex", damage: [d("1d8", "radiant")], half: false, targets: 1, noCover: true },
  "vicious mockery": { name: "Vicious Mockery", level: 0, ability: "wis", damage: [d("1d6", "psychic")], half: false, targets: 1, fail: "mock" },
  "burning hands": { name: "Burning Hands", level: 1, ability: "dex", damage: [d("3d6", "fire", "1d6")] },
  "dissonant whispers": { name: "Dissonant Whispers", level: 1, ability: "wis", damage: [d("3d6", "psychic", "1d6")], targets: 1, fail: "flee" },
  "entangle": { name: "Entangle", level: 1, ability: "str", conditions: ["Restrained"], holds: "conc", conc: true, area: true },
  "counterspell": { name: "Counterspell", level: 3, ability: "con", targets: 1, reaction: true, fail: "counter" },
  "hellish rebuke": { name: "Hellish Rebuke", level: 1, ability: "dex", damage: [d("2d10", "fire", "1d10")], targets: 1, reaction: true },
  "ice knife": { name: "Ice Knife", level: 1, ability: "dex", damage: [d("2d6", "cold", "1d6")], half: false, burst: true },
  "inflict wounds": { name: "Inflict Wounds", level: 1, ability: "con", damage: [d("2d10", "necrotic", "1d10")], targets: 1 },
  "thunderwave": { name: "Thunderwave", level: 1, ability: "con", damage: [d("2d8", "thunder", "1d8")], fail: "push" },
  "flaming sphere": { name: "Flaming Sphere", level: 2, ability: "dex", damage: [d("2d6", "fire", "1d6")], conc: true, later: "bonus", enters: true },
  "mind spike": { name: "Mind Spike", level: 2, ability: "wis", damage: [d("3d8", "psychic", "1d8")], targets: 1, conc: true },
  "moonbeam": { name: "Moonbeam", level: 2, ability: "con", damage: [d("2d10", "radiant", "1d10")], conc: true, later: "magic", enters: true, fail: "revert" },
  "sleep": { name: "Sleep", level: 1, ability: "wis", conditions: ["Incapacitated"], holds: "conc", conc: true, repeat: true, then: ["Unconscious"], hurtEnds: true, sleeps: true },
  "stunning strike": { name: "Stunning Strike", level: 0, feature: true, ability: "con", targets: 1, conditions: ["Stunned"], until: "start", win: "stun" },
  "shatter": { name: "Shatter", level: 2, ability: "con", damage: [d("3d8", "thunder", "1d8")], dis: "construct" },
  "web": { name: "Web", level: 2, ability: "dex", conditions: ["Restrained"], holds: "conc", conc: true, area: true },
  "call lightning": { name: "Call Lightning", level: 3, ability: "dex", damage: [d("3d10", "lightning", "1d10")], conc: true, later: "magic" },
  "fireball": { name: "Fireball", level: 3, ability: "dex", damage: [d("8d6", "fire", "1d6")] },
  "hypnotic pattern": { name: "Hypnotic Pattern", level: 3, ability: "wis", conditions: ["Charmed", "Incapacitated"], holds: "conc", conc: true, hurtEnds: true },
  "lightning bolt": { name: "Lightning Bolt", level: 3, ability: "dex", damage: [d("8d6", "lightning", "1d6")] },
  "spirit guardians": { name: "Spirit Guardians", level: 3, ability: "wis", damage: [d("3d8", "radiant", "1d8")], conc: true, types: ["radiant", "necrotic"] },
  "blight": { name: "Blight", level: 4, ability: "con", damage: [d("8d8", "necrotic", "1d8")], targets: 1, fails: "plant" },
  "ice storm": { name: "Ice Storm", level: 4, ability: "dex", damage: [d("2d10", "bludgeoning", "1d10"), d("4d6", "cold")] },
  "vitriolic sphere": { name: "Vitriolic Sphere", level: 4, ability: "dex", damage: [d("10d4", "acid", "2d4")], fail: "acid" },
  "cone of cold": { name: "Cone of Cold", level: 5, ability: "con", damage: [d("8d8", "cold", "1d8")] },
  "flame strike": { name: "Flame Strike", level: 5, ability: "dex", damage: [d("5d6", "fire", "1d6"), d("5d6", "radiant", "1d6")] },
  "chain lightning": { name: "Chain Lightning", level: 6, ability: "dex", damage: [d("10d8", "lightning")], targets: 4, more: true },
  "circle of death": { name: "Circle of Death", level: 6, ability: "con", damage: [d("8d8", "necrotic", "2d8")] },
  "disintegrate": { name: "Disintegrate", level: 6, ability: "dex", damage: [d("10d6+40", "force", "3d6")], half: false, targets: 1, fail: "dust" },
  "harm": { name: "Harm", level: 6, ability: "con", damage: [d("14d6", "necrotic")], targets: 1, fail: "drain" },
  "sunbeam": { name: "Sunbeam", level: 6, ability: "con", damage: [d("6d8", "radiant")], conditions: ["Blinded"], until: "start", conc: true, later: "magic" },
  "finger of death": { name: "Finger of Death", level: 7, ability: "con", damage: [d("7d8+30", "necrotic")], targets: 1 },
  "fire storm": { name: "Fire Storm", level: 7, ability: "dex", damage: [d("7d10", "fire")] },
  "sunburst": { name: "Sunburst", level: 8, ability: "con", damage: [d("12d6", "radiant")], conditions: ["Blinded"], rounds: 10, repeat: true },
  "meteor swarm": { name: "Meteor Swarm", level: 9, ability: "dex", damage: [d("20d6", "fire"), d("20d6", "bludgeoning")] },
  // (C21) a Monk's Quivering Palm, ended (gear.ts), and the gear thrown in place of one of the Attack action's attacks: features, no slot
  "quivering palm": { name: "Quivering Palm", level: 0, feature: true, ability: "con", damage: [d("10d12", "force")], targets: 1 },
  "acid": { name: "Acid", level: 0, feature: true, gear: true, ability: "dex", damage: [d("2d6", "acid")], half: false, targets: 1 },
  "alchemist's fire": { name: "Alchemist's Fire", level: 0, feature: true, gear: true, ability: "dex", damage: [d("1d4", "fire")], half: false, targets: 1, fail: "burn" },
  "holy water": { name: "Holy Water", level: 0, feature: true, gear: true, ability: "dex", damage: [d("2d8", "radiant")], half: false, targets: 1, only: ["fiend", "undead"] },
  "net": { name: "Net", level: 0, feature: true, gear: true, ability: "dex", targets: 1, conditions: ["Restrained"], fail: "net", big: true },
  "oil": { name: "Oil", level: 0, feature: true, gear: true, ability: "dex", targets: 1, fail: "oil" },
};

/** the spells whose text says "A creature makes this save only once per turn" (an emanation or an area that asks its save when a creature
 * enters it and when it ends its turn there), the table's own and those save takes dice for: saves.ts keeps the count */
export const ONCE_A_TURN = ["black tentacles", "blade barrier", "cloudkill", "conjure animals", "conjure celestial", "conjure woodland beings", "incendiary cloud", "insect plague", "moonbeam", "spirit guardians", "wall of thorns"];

/** an attack spell. level: its lowest slot (0: a cantrip); per: what each slot level above it adds to its first damage part; rays: its rays at its
 * lowest level, one more a slot level above (each its own attack call, counted as beams); beams: its beams grow with its caster's level
 * (Eldritch Blast); hit: its rider on a hit; miss: half its damage on a miss (Acid Arrow); leaps: a pair on its damage dice sends it on to
 * another creature (Chromatic Orb: attack.ts) */
interface AttackSpell { /** (C25) its damage at its lowest level, for a caster whose attacks list leaves the spell out (builtAttack) */ dice?: [dice: string, type: string]; /** a melee spell attack (touch): within 5 ft unless the call says not */ melee?: true; name: string; level: number; per?: string; rays?: number; beams?: true; conc?: true; hit?: "guiding" | "chill" | "sickness" | "shock" | "frost" | "vampiric" | "acid" | "wisp"; burst?: true; miss?: "half"; leaps?: true }

// A cantrip's first damage part has its caster's level's number of dice (Cantrip Upgrade: castAttack), when the scene has the level.
// ponytail: True Strike (a weapon's attack with the spell's extra dice) is its sheet's entry
export const ATTACK_SPELLS: Record<string, AttackSpell> = {
  "chill touch": { name: "Chill Touch", melee: true, level: 0, hit: "chill", dice: ["1d10", "necrotic"] },
  "eldritch blast": { name: "Eldritch Blast", level: 0, beams: true, dice: ["1d10", "force"] },
  "fire bolt": { name: "Fire Bolt", level: 0, dice: ["1d10", "fire"] },
  "poison spray": { name: "Poison Spray", level: 0, dice: ["1d12", "poison"] },
  "produce flame": { name: "Produce Flame", level: 0, dice: ["1d8", "fire"] },
  "ray of frost": { name: "Ray of Frost", level: 0, hit: "frost", dice: ["1d8", "cold"] },
  "shocking grasp": { name: "Shocking Grasp", melee: true, level: 0, hit: "shock", dice: ["1d8", "lightning"] },
  "sorcerous burst": { name: "Sorcerous Burst", level: 0 },
  "starry wisp": { name: "Starry Wisp", level: 0, hit: "wisp", dice: ["1d8", "radiant"] },
  "chromatic orb": { name: "Chromatic Orb", level: 1, per: "1d8", leaps: true },
  "ice knife": { name: "Ice Knife", level: 1, burst: true, dice: ["1d10", "piercing"] },
  "guiding bolt": { name: "Guiding Bolt", level: 1, per: "1d6", hit: "guiding", dice: ["4d6", "radiant"] },
  "ray of sickness": { name: "Ray of Sickness", level: 1, per: "1d8", hit: "sickness", dice: ["2d8", "poison"] },
  "acid arrow": { name: "Acid Arrow", level: 2, per: "1d4", hit: "acid", miss: "half", dice: ["4d4", "acid"] },
  "scorching ray": { name: "Scorching Ray", level: 2, rays: 3, dice: ["2d6", "fire"] },
  "spiritual weapon": { name: "Spiritual Weapon", level: 2, per: "1d8", conc: true, melee: true, dice: ["1d8", "force"] },
  "vampiric touch": { name: "Vampiric Touch", melee: true, level: 3, per: "1d6", conc: true, hit: "vampiric", dice: ["3d6", "necrotic"] },
};

/** (C25) an attack spell of the table for a caster whose attacks list leaves it out: "Spell attack modifier = your spellcasting ability
 * modifier + your Proficiency Bonus", and the spell's dice at its lowest level (castAttack scales them). undefined: not a spell of the table.
 * ponytail: Chromatic Orb and Sorcerous Burst deal a type their caster picks, so they stay the sheet's; a damageType on the call if apps ask */
export function builtAttack(by: Combatant, name: string): Attack | { error: string } | undefined {
  const def = entry(ATTACK_SPELLS, name);
  if (!def) return undefined;
  if (!def.dice) return { error: `${by.name} has no attack "${def.name}". ${def.name}'s damage type is its caster's choice: list it in ${by.name}'s attacks with the type chosen ({ name, toHit, damage, spell: true }).` };
  if (by.spellMod === undefined || by.prof === undefined) return { error: `${by.name} has no attack "${def.name}". ${def.name} is a spell this tool knows: with spellMod and prof on the sheet it builds the attack (to hit: prof + spellMod), or list it in attacks.` };
  const dice = def.name === "Spiritual Weapon" ? `${def.dice[0]}${by.spellMod < 0 ? "" : "+"}${by.spellMod}` : def.dice[0]; // "1d8 plus your spellcasting ability modifier"
  return { name: def.name, toHit: by.prof + by.spellMod, spell: true, ...(def.melee ? {} : { ranged: true as const }), damage: [{ dice, type: def.dice[1] }] };
}

/** the level by's running concentration spell name was cast with, when attack or save cast it */
export const castAt = (by: Combatant | undefined, name: string | undefined): number | undefined => {
  const at = by?.concentratingAt, same = (x: string | undefined) => !!x && x.trim().toLowerCase() === name?.trim().toLowerCase();
  return at && same(at.spell) && same(by!.concentrating) ? at.level : undefined;
};

/** a cantrip's dice count (or Eldritch Blast's beams) at a character level: 1, 2 at 5, 3 at 11, 4 at 17 */
export const tier = (level: number) => 1 + (level >= 5 ? 1 : 0) + (level >= 11 ? 1 : 0) + (level >= 17 ? 1 : 0);
const slot = (name: string, lowest: number, level: number | undefined, by?: Combatant, feature?: true): string | undefined => {
  if (level === undefined) return undefined;
  if (feature) return `${name} is a feature: it takes no slot.`;
  if (!lowest) return `${name} is a cantrip: it takes no slot (its dice grow with ${by?.name ?? "its caster"}'s level).`;
  return !Number.isInteger(level) || level < lowest || level > 9 ? `${name} takes a level ${lowest} to 9 slot.` : undefined;
};

/** by's concentration spell name (mutates s): a new casting (recast, or by isn't concentrating on it) ends its earlier concentration (the same
 * spell's too) and starts this one, said in the text; a later call on the spell it concentrates on (Spirit Guardians' next turn, a creature
 * entering the Web, Vampiric Touch's next attack) continues it. fresh: it was cast now */
export function concentrate(s: Scene, by: Combatant, name: string, recast?: boolean): { text: string; fresh: boolean } {
  const on = by.concentrating?.trim().toLowerCase() === name.toLowerCase();
  if (on && !recast) return { text: "", fresh: false };
  const text = endConcentration(s, by, on ? " (cast again)" : ` (${name} replaces it)`);
  by.concentrating = name;
  return { text: `${text} ${by.name} concentrates on ${name}.`, fresh: true };
}

/** what save's input becomes for a table spell (source, by name): its ability, damage at the slot level (given damage wins, unscaled), half,
 * conditions and how long they last, spell: true. by casts it: its Rage refuses it, its Invisibility ends, Hellish Rebuke spends its reaction (on
 * a tracked turn), and a concentration spell's first call starts its concentration (a later call on the same spell continues it). by is needed
 * only for a cantrip's dice (its level) when no damage is given; without by, what reads a caster (concentration, how long a failure lasts, the
 * reaction) isn't tracked, and the text says so (an app that keeps those itself, as solo-adventuring's tracker does, needn't name one). Mutates s.
 * def: the spell; text: what casting it did. A source not in the table changes nothing, but then the ability is needed */
export function castSave(s: Scene, input: SaveInput): { input: SaveInput & { ability: Ability }; def?: SaveSpell; text: string } | { error: string } {
  const def = saveSpell(input.source, input.choice);
  if (input.choice !== undefined && !def?.options) return { error: `choice is for a spell whose caster picks one of its effects (Command, Blindness/Deafness, Eyebite): ${def?.name ?? input.source ?? "this save"} has none.` };
  if (def?.options && !Object.hasOwn(def.options, input.choice?.trim().toLowerCase() ?? "cast")) return { error: `${def.name} needs choice: ${Object.keys(def.options).join(", ")}.` };
  if (def?.options && input.choice?.trim().toLowerCase() === "repeat" && (input.by ? find(s, input.by) : undefined)?.concentrating !== def.name) return { error: `choice: "repeat" is a creature's later save against a running ${def.name}: by isn't concentrating on it.` };
  if (input.damageType && !def?.types) return { error: "damageType is for a spell whose caster chooses it (Spirit Guardians: radiant or necrotic); for any other, damage says its type." };
  if (!def) return input.ability ? { input: input as SaveInput & { ability: Ability }, text: "" } : { error: "Give the save's ability (ability), or a spell this tool knows by name as source: " + Object.values(SAVE_SPELLS).map((x) => x.name).join(", ") + "." };
  const by = input.by ? find(s, input.by) : undefined, given = !!input.damage?.length;
  if (def.runOnly && def.options && by?.concentrating !== def.name) return { error: `${def.name}'s ${input.choice} is a later save of the running spell, and ${by?.name ?? "by"} isn't concentrating on it: cast it first with save and choice: "appears".` };
  if (def.runOnly && by?.concentrating !== def.name) return { error: `${def.name} is cast with the effect tool: this save is for a creature its running aura answers (by: the caster concentrating on it).` };
  const late = by ? laterCall(s, def, by, input) : undefined;
  if (late) return { error: late };
  const needs = !def.level && !def.feature && !given && def.damage ? "level, which sets its dice" : "";
  if (!by && (input.by || needs)) return { error: input.by ? `No combatant "${input.by}".` : `${def.name} needs by: who casts it (its ${needs}).` };
  const lasts = !!(def.holds || def.until || def.rounds || def.repeat || def.hurtEnds);
  const skipped = by ? [] : [def.conc && "its concentration", lasts && "how long its failure lasts", def.reaction && "the caster's reaction"].filter(Boolean);
  const bad = slot(def.name, def.level, input.level, by, def.feature);
  if (bad) return { error: bad };
  const twin = (input.metamagic ?? []).some((x) => metaName(x) === "twinned") ? 1 : 0; // Twinned Spell: one effective level higher (spendMeta checks it)
  const level = input.level ?? def.level, max = def.targets && def.targets + (def.more ? level - def.level + twin : 0);
  if (max && input.targets.length > max) return { error: `${def.name}${def.more ? ` at level ${level}` : ""} takes up to ${max} creature${max === 1 ? "" : "s"}.` };
  // in Wild Shape a spell already running can still be called: shape-shifting doesn't break concentration
  const running = !!by && !!def.conc && !input.cast && by.concentrating === def.name;
  if (by?.untrained && !def.feature && !running) return { error: `${by.name} wears armor without training: it can't cast spells.` };
  const rage = by && !def.feature && (s.lasting ?? []).find((l) => l.on === by.id && l.noSpells && !(running && l.was));
  if (rage) return { error: `${by!.name} is in a ${rage.name}: it can't cast spells or concentrate.` };
  const barred = by && def.reaction ? barredBy(s, by, "reaction") : undefined;
  if (barred !== undefined) return { error: `${by!.name} can't take reactions (${barred}).` };
  if (by && def.reaction && s.turn?.tracked) {
    if (by.reacted) return { error: `${by.name} has used its reaction this round: ${def.name} waits for its next turn.` };
    by.reacted = true;
  }
  let damage = input.damage;
  if (!given && def.damage) {
    if (!def.level && !def.feature && by!.level === undefined) return { error: `${def.name}'s dice grow with its caster's level, and ${by!.name} has no level in the scene: give damage (at level 5, 2 of its dice).` };
    const n = (def.feature ? 0 : def.level ? level - def.level : tier(by!.level!) - 1) + grown(s, by, def); // (a feature's dice, a flask's, are its own)
    const chosen = input.damageType?.trim().toLowerCase() ?? (running && by!.concentratingAt?.spell === def.name ? by!.concentratingAt.type : undefined);
    if (chosen && !def.types?.includes(chosen)) return { error: `${def.name}'s damageType is ${def.types!.join(" or ")}.` };
    damage = def.damage.map((p): Damage => ({ dice: scale(p.dice, def.level ? p.per : p.dice, n), type: chosen ?? p.type }));
  }
  // a casting, or a later call that deals damage, ends the caster's Invisibility; a creature entering the Web doesn't
  // (a bead that outlived its concentration explodes from its marker: the caster's current concentration is its own)
  const loose = !!def.grows && !!by && by.concentrating !== def.name && standing(s, by, def.name);
  const conc = by && def.conc && !loose ? concentrate(s, by, def.name, input.cast) : undefined;
  let text = by && !def.feature && (!conc || conc.fresh || !!damage?.length) ? reveal(s, by) : "";
  text += conc?.text ?? "";
  if (skipped.length) text += ` No caster given (by): ${skipped.join(", ")} isn't tracked.`;
  // the table's failure, whatever the model added: its conditions, how long they last, concentration holding them
  return { def, text, input: {
    ...input, source: def.name, spell: !def.feature, ability: def.ability, ...(damage?.length ? { damage } : {}), half: def.half ?? true,
    ...(def.noCover ? { cover: undefined } : {}), conditions: def.conditions, concentration: (by && def.holds === "conc") || undefined, repeat: by && def.repeat, until: by && def.until,
    rounds: by && def.rounds, hurtEnds: by && def.hurtEnds,
  } };
}

/** a table spell's change to on's save: Disadvantage for a creature of its dis type, an automatic failure for its fails type, an automatic
 * success for one that doesn't sleep (Sleep) */
export const spellThrow = (def: SaveSpell | undefined, on: Combatant): { adv?: string[]; dis?: string[]; fails?: string; succeeds?: string } => ({
  ...(def?.advBig && ["Large", "Huge", "Gargantuan"].includes(on.size ?? "") ? { adv: [`${def.name}: a Large or larger creature has Advantage`] } : {}),
  ...(def?.spares && on.type && def.spares.includes(on.type.trim().toLowerCase()) ? { succeeds: `${def.name}: a ${on.type} succeeds` } : {}),
  ...(def?.sleeps && (has(on.traits, "trance") || has(on.immune, "exhaustion")) ? { succeeds: `${def.name}: it doesn't sleep` } : {}),
  ...(def?.big && (on.size === "Huge" || on.size === "Gargantuan") ? { succeeds: `${def.name}: a Huge or larger creature` } : {}),
  ...(def?.dis && on.type?.trim().toLowerCase() === def.dis ? { dis: [`${def.name}: a ${def.dis} has Disadvantage`] } : {}),
  ...(def?.fails && on.type?.trim().toLowerCase() === def.fails ? { fails: `${def.name}: a ${def.fails} fails` } : {}),
  ...(def?.kinds && on.type && !def.kinds.includes(on.type.trim().toLowerCase()) ? { succeeds: `${def.name} works only on a ${def.kinds.join(" or ")}` } : {}),
  ...(def?.immune && has(on.immune, def.immune) ? { succeeds: `${def.name}: immune to ${def.immune}` } : {}),
});

/** l in place of the same caster's same effect on the same creature, unless that one holds a condition (Stunning Strike's Stunned, Ray of
 * Sickness's Poisoned: it ends in its own time, through endLasting) */
const replace = (s: Scene, l: Lasting) => { s.lasting = [...(s.lasting ?? []).filter((x) => !(x.name === l.name && x.by === l.by && x.on === l.on && !x.conditions?.length)), l]; };

/** a table spell's rider on on's failed save (mutates s): text */
export function failRider(s: Scene, def: SaveSpell | undefined, by: Combatant | undefined, on: Combatant, dropped: boolean, dealt = 0): string {
  const from = by?.name ?? "the caster";
  switch (def?.fail) {
    case "mock":
      if (on.hp <= 0) return "";
      replace(s, { name: def.name, by: on.id, on: on.id, left: 0, endOf: true, mods: { own: "disadvantage" }, next: "attack" });
      return ` ${on.name}'s next attack roll before the end of its next turn has Disadvantage.`;
    case "flee":
      if (on.hp <= 0) return "";
      if (on.reacted || cantAct(on) || barredBy(s, on, "reaction") !== undefined) return ` ${on.name} has no reaction to flee with.`;
      on.reacted = true;
      return ` ${on.name} uses its reaction to move as far from ${from} as it can.`;
    case "push":
      return on.hp > 0 ? ` ${on.name} is pushed 10 ft away from ${from}.` : "";
    case "drain": // Harm: the HP maximum falls by the Necrotic damage taken
      return lowerMax(on, dealt);
    case "counter": {
      const h = (s.lasting ?? []).find((l) => !!l.held && l.by === on.id); // a readied spell's release: the hold is lost, and its slot went at Ready
      if (h) { endLasting(s, (l) => l === h); delete on.concentrating; delete on.concentratingAt; delete on.concMeta; return ` ${on.name}'s ${h.name}, readied, dissipates with no effect: its Reaction is wasted, and its slot went when it was readied (don't release it).`; }
    }
      return ` ${on.name}'s spell dissipates with no effect: what it was cast with is wasted, but its slot isn't expended (don't cast it).`;
    case "revert": // Moonbeam: a shape-shifted creature reverts. ponytail: it may shape-shift again at once (no positions to say it left the beam)
      return endLasting(s, (l) => l.on === on.id && !!l.was);
    case "dust":
      return dropped ? ` ${on.name} is disintegrated into dust.${on.dead ? "" : kill(s, on)}` : "";
    case "acid": // Vitriolic Sphere: 5d4 more at the end of its next turn (the slot's level adds to the first damage only)
      return on.dead ? "" : acidLater(s, on, def.name, "5d4", "acid");
    case "burn": // Alchemist's Fire: the Burning hazard, 1d4 Fire at the start of each of its turns until it is put out
      if (on.dead) return "";
      replace(s, { name: "Burning", by: on.id, on: on.id, tick: { dice: "1d4", type: "fire" } });
      return ` ${on.name} is burning: 1d4 Fire at the start of each of its turns, until it takes an action to put the fire out (it has the Prone condition after) or is doused (end, what: "Burning").`;
    case "oil": // covered in oil for 1 minute: the next Fire damage it takes deals 5 more (scene.ts land)
      if (on.dead || !by) return "";
      replace(s, { name: "Oil", by: by.id, on: on.id, left: 9, oil: true });
      return ` ${on.name} is covered in oil for 1 minute: the next Fire damage it takes deals 5 more.`;
    case "net":
      return has(on.conditions, "restrained") ? ` It stays Restrained until it or a creature within 5 ft takes an action and makes a DC 10 Strength (Athletics) check (check with ends: "restrained", dc 10; end when another frees it or the net is destroyed: AC 10, 5 HP).` : "";
    default:
      return moreFail(s, def, by, on);
  }
}

/** a table spell's rider on on's successful save (mutates s): text */
export function winRider(s: Scene, def: SaveSpell | undefined, by: Combatant | undefined, on: Combatant): string {
  if (def?.win !== "stun" || !by || on.hp <= 0) return "";
  replace(s, { name: def.name, by: by.id, on: on.id, left: 0, mods: { against: "advantage" }, next: "against" });
  return ` ${on.name}'s Speed is halved, and the next attack roll against it has Advantage, until the start of ${by.name}'s next turn.`;
}

/** atk cast at a slot level (a table attack spell): its first part's dice with per for each level above its lowest, Scorching Ray's rays, Eldritch
 * Blast's beams from by's level when the attacks list leaves them out. level for an attack the table doesn't know is refused */
export function castAttack(atk: Attack, by: Combatant, level?: number): { atk: Attack; def?: AttackSpell } | { error: string } {
  const def = entry(ATTACK_SPELLS, atk.name);
  // with the caster's slots in the scene, level names the slot a spell the table doesn't know is cast with
  if (!def) return level === undefined || (atk.spell && by.slots) ? { atk } : { error: `level is a slot for a spell this tool knows: ${Object.values(ATTACK_SPELLS).filter((x) => x.level).map((x) => x.name).join(", ")}. ${atk.name}'s dice are its attacks list's.` };
  const bad = slot(def.name, def.level, level, by);
  if (bad) return { error: bad };
  const n = (level ?? def.level) - def.level, out = { ...atk, damage: atk.damage.map((p, i) => (i || !def.per ? p : { ...p, dice: scale(p.dice, def.per, n) })) };
  // Cantrip Upgrade: the first part's dice are the caster's level's number of them, whatever count the sheet gave (1d10 or 2d10 at level 5:
  // 2d10). Without a level in the scene the sheet's dice stand; Eldritch Blast grows in beams instead
  if (!def.level && !def.beams && by.level !== undefined && out.damage[0]) out.damage = out.damage.map((p, i) => (i ? p : { ...p, dice: p.dice.trim().replace(/^\d*(?=d\d)/, `${tier(by.level!)}`) }));
  if (def.rays) out.beams = def.rays + n;
  if (def.beams && atk.beams === undefined && by.level !== undefined) out.beams = tier(by.level);
  return { atk: out, def };
}

/** a table attack spell's rider on a hit that dealt dealt (mutates s): text. level: the slot it was cast with (Acid Arrow's later acid) */
export function hitRider(s: Scene, def: AttackSpell | undefined, by: Combatant, on: Combatant, dealt: number, level?: number): string {
  if (!def?.hit) return "";
  if (def.hit === "acid") return on.dead ? "" : acidLater(s, on, def.name, scale("2d4", "1d4", (level ?? def.level) - def.level), "acid");
  if (def.hit === "vampiric") {
    const back = Math.min(Math.floor(dealt / 2), by.maxHp - by.hp), block = bearing(s, by).find((l) => l.noHeal);
    if (by.hp <= 0 || back <= 0) return "";
    if (block) return ` ${by.name} can't regain HP (${block.name}).`;
    by.hp += back;
    return ` ${by.name} regains ${back} HP: ${by.hp}/${by.maxHp}.`;
  }
  if (!inPlay(on)) return ""; // a dying creature still takes it (Chill Touch's no healing matters most there)
  const next = { by: by.id, on: on.id, left: 0, endOf: true as const };
  switch (def.hit) {
    case "guiding":
      replace(s, { name: def.name, ...next, mods: { against: "advantage" }, next: "against" });
      return ` The next attack roll against ${on.name} before the end of ${by.name}'s next turn has Advantage.`;
    case "chill":
      replace(s, { name: def.name, ...next, noHeal: true });
      return ` ${on.name} can't regain HP until the end of ${by.name}'s next turn.`;
    case "sickness": {
      if (has(armored(s, on).immune, "poisoned")) return ` ${on.name} can't be Poisoned (immune).`;
      replace(s, { name: def.name, ...next, conditions: ["Poisoned"] });
      if (has(on.conditions, "poisoned")) return ` ${on.name} is already Poisoned.`;
      on.conditions = [...(on.conditions ?? []), "Poisoned"];
      return ` ${on.name} is Poisoned until the end of ${by.name}'s next turn.`;
    }
    case "shock":
      replace(s, { name: def.name, by: on.id, on: on.id, left: 0, noOA: true });
      return ` ${on.name} can't make Opportunity Attacks until the start of its next turn.`;
    case "frost":
      return ` ${on.name}'s Speed is 10 ft lower until the start of ${by.name}'s next turn.`;
    case "wisp": // Starry Wisp: it sheds light and can't benefit from the Invisible condition
      replace(s, { name: def.name, ...next, mods: { noInvisible: true } });
      return ` ${on.name} sheds Dim Light in a 10 ft radius and can't benefit from the Invisible condition until the end of ${by.name}'s next turn.`;
  }
}

/** Magic Missile's damage when the damage tool's source names it with no damage: 1d4+1 Force a dart, 3 darts and one more a slot level above 1,
 * each dart a target named (a creature twice for two). undefined: not Magic Missile, or damage given */
export function darts(source: string | undefined, damage: Damage[] | undefined, targets: string[], level?: number): Damage[] | { error: string } | undefined {
  if (damage?.length || source?.trim().toLowerCase() !== "magic missile") return undefined;
  const lv = level ?? 1;
  if (!Number.isInteger(lv) || lv < 1 || lv > 9) return { error: "Magic Missile takes a level 1 to 9 slot." };
  const n = 2 + lv;
  if (targets.length !== n) return { error: `Magic Missile at level ${lv} makes ${n} darts: name a target for each (a creature twice for two darts), ${targets.length} named.` };
  return [{ dice: "1d4+1", type: "force" }];
}
