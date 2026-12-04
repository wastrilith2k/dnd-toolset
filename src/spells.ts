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
import type { SaveInput } from "./saves.ts";
import type { Ability, Attack, Combatant, Damage, Lasting, Scene } from "./types.ts";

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
interface SaveSpell {
  name: string; level: number; ability: Ability; damage?: Part[]; half?: false; targets?: number; more?: true; conditions?: string[]; holds?: "conc";
  // later: what a later call of its concentration costs its caster on its own turn
  later?: "bonus" | "magic";
  // enters: it also forces its save on other turns (a creature enters the area or ends its turn there): off its caster's turn a running
  // call costs nothing. Call Lightning and Sunbeam have no such save: their later call is the Magic action only
  enters?: true;
  // burst: the save half of a spell that also makes an attack (Ice Knife): one casting
  burst?: true;
  until?: "start"; rounds?: number; repeat?: true; hurtEnds?: true; conc?: true; noCover?: true; dis?: string; fails?: string; reaction?: true;
  fail?: "mock" | "flee" | "push" | "dust" | "revert" | "drain" | "counter"; win?: "stun"; then?: string[]; sleeps?: true; feature?: true;
  // area: the spell stays with no one held in it; types: the damage types its caster chooses between (the first by default)
  area?: true; types?: string[];
}

const d = (dice: string, type: string, per?: string): Part => ({ dice, type, ...(per ? { per } : {}) });

// ponytail: Vitriolic Sphere's later 5d4, Harm's lower HP maximum and Dragon's Breath (its type is the caster's choice: give damage) aren't the
// table's; Sleep's two saves and Blindness/Deafness's choice go through save's conditions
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
  "vitriolic sphere": { name: "Vitriolic Sphere", level: 4, ability: "dex", damage: [d("10d4", "acid", "2d4")] },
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
};

/** an attack spell. level: its lowest slot (0: a cantrip); per: what each slot level above it adds to its first damage part; rays: its rays at its
 * lowest level, one more a slot level above (each its own attack call, counted as beams); beams: its beams grow with its caster's level
 * (Eldritch Blast); hit: its rider on a hit */
interface AttackSpell { /** a melee spell attack (touch): within 5 ft unless the call says not */ melee?: true; name: string; level: number; per?: string; rays?: number; beams?: true; conc?: true; hit?: "guiding" | "chill" | "sickness" | "shock" | "frost" | "vampiric"; burst?: true }

// ponytail: Acid Arrow's miss and later damage, Chromatic Orb's leap, Sorcerous Burst's exploding d8s and Starry Wisp's light are the DM's; a
// cantrip's dice are the attacks list's (an app's sheet has them at the caster's level)
export const ATTACK_SPELLS: Record<string, AttackSpell> = {
  "chill touch": { name: "Chill Touch", melee: true, level: 0, hit: "chill" },
  "eldritch blast": { name: "Eldritch Blast", level: 0, beams: true },
  "ray of frost": { name: "Ray of Frost", level: 0, hit: "frost" },
  "shocking grasp": { name: "Shocking Grasp", melee: true, level: 0, hit: "shock" },
  "chromatic orb": { name: "Chromatic Orb", level: 1, per: "1d8" },
  "ice knife": { name: "Ice Knife", level: 1, burst: true },
  "guiding bolt": { name: "Guiding Bolt", level: 1, per: "1d6", hit: "guiding" },
  "ray of sickness": { name: "Ray of Sickness", level: 1, per: "1d8", hit: "sickness" },
  "acid arrow": { name: "Acid Arrow", level: 2, per: "1d4" },
  "scorching ray": { name: "Scorching Ray", level: 2, rays: 3 },
  "spiritual weapon": { name: "Spiritual Weapon", level: 2, per: "1d8", conc: true },
  "vampiric touch": { name: "Vampiric Touch", melee: true, level: 3, per: "1d6", conc: true, hit: "vampiric" },
};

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
  const def = input.source ? entry(SAVE_SPELLS, input.source) : undefined;
  if (input.damageType && !def?.types) return { error: "damageType is for a spell whose caster chooses it (Spirit Guardians: radiant or necrotic); for any other, damage says its type." };
  if (!def) return input.ability ? { input: input as SaveInput & { ability: Ability }, text: "" } : { error: "Give the save's ability (ability), or a spell this tool knows by name as source: " + Object.values(SAVE_SPELLS).map((x) => x.name).join(", ") + "." };
  const by = input.by ? find(s, input.by) : undefined, given = !!input.damage?.length;
  const needs = !def.level && !given && def.damage ? "level, which sets its dice" : "";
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
  if (by && def.reaction && (s.lasting ?? []).some((l) => l.on === by.id && l.noReact)) return { error: `${by.name} can't take reactions (Slow).` };
  if (by && def.reaction && s.turn?.tracked) {
    if (by.reacted) return { error: `${by.name} has used its reaction this round: ${def.name} waits for its next turn.` };
    by.reacted = true;
  }
  let damage = input.damage;
  if (!given && def.damage) {
    if (!def.level && by!.level === undefined) return { error: `${def.name}'s dice grow with its caster's level, and ${by!.name} has no level in the scene: give damage (at level 5, 2 of its dice).` };
    const n = def.level ? level - def.level : tier(by!.level!) - 1;
    const chosen = input.damageType?.trim().toLowerCase() ?? (running && by!.concentratingAt?.spell === def.name ? by!.concentratingAt.type : undefined);
    if (chosen && !def.types?.includes(chosen)) return { error: `${def.name}'s damageType is ${def.types!.join(" or ")}.` };
    damage = def.damage.map((p): Damage => ({ dice: scale(p.dice, def.level ? p.per : p.dice, n), type: chosen ?? p.type }));
  }
  // a casting, or a later call that deals damage, ends the caster's Invisibility; a creature entering the Web doesn't
  const conc = by && def.conc ? concentrate(s, by, def.name, input.cast) : undefined;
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
export const spellThrow = (def: SaveSpell | undefined, on: Combatant): { dis?: string[]; fails?: string; succeeds?: string } => ({
  ...(def?.sleeps && (has(on.traits, "trance") || has(on.immune, "exhaustion")) ? { succeeds: `${def.name}: it doesn't sleep` } : {}),
  ...(def?.dis && on.type?.trim().toLowerCase() === def.dis ? { dis: [`${def.name}: a ${def.dis} has Disadvantage`] } : {}),
  ...(def?.fails && on.type?.trim().toLowerCase() === def.fails ? { fails: `${def.name}: a ${def.fails} fails` } : {}),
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
      if (on.reacted || cantAct(on) || (s.lasting ?? []).some((l) => l.on === on.id && l.noReact)) return ` ${on.name} has no reaction to flee with.`;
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
    default:
      return "";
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
  if (def.rays) out.beams = def.rays + n;
  if (def.beams && atk.beams === undefined && by.level !== undefined) out.beams = tier(by.level);
  return { atk: out, def };
}

/** a table attack spell's rider on a hit that dealt dealt (mutates s): text */
export function hitRider(s: Scene, def: AttackSpell | undefined, by: Combatant, on: Combatant, dealt: number): string {
  if (!def?.hit) return "";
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
