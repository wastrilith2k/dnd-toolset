// One attack roll, resolved whole: to-hit, then (only on a hit) its damage and its riders, applied to the target, with the weapon's mastery
// (masteries.ts). The model never adds dice, decides a hit or applies damage, so a missed Eldritch Blast beam can't deal damage. Ported from
// obvious_mimic_runner src/play/resolve.ts' attack path. Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC
// (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
import { d20Expr, d20s, doubled, playerFaces, roll, rollPart } from "./dice.ts";
import type { Rng } from "./dice.ts";
import { COVER, cantAct, conditionSources, exhaustion, has, inPlay } from "./conditions.ts";
import { acOf, againstOf, armored, bearing, checkActs, d20Dis, endLasting, entry, reveal, rollDice, seesInvisible } from "./lasting.ts";
import { graze, onHit, rollMode, study } from "./masteries.ts";
import { FREE, metaName, payMeta, rerollLowest, rollEmpowered, spendMeta, transmuted, incarnate, apotheosis } from "./metamagic.ts";
import { barredBy, bonusStrike, countAttack, eitherOnly, hasted, pair, paired, takeBonus, takeMagic } from "./economy.ts";
import { owns } from "./owns.ts";
import { castSlot, versionOf } from "./slots.ts";
import { spendHalf, spendUse } from "./uses.ts";
import { beginTurn, defended, find, land, names, notPlayer, retaliate, drain } from "./scene.ts";
import { heroic, inspired, luck } from "./inspiration.ts";
import { saveThrow } from "./saves.ts";
import { ATTACK_SPELLS, builtAttack, castAt, castAttack, concentrate, hitRider } from "./spells.ts";
import { bloodied, hitRiders, riderDice } from "./riders.ts";
import type { Thrown } from "./saves.ts";
import type { Asked, Combatant, Cover, Outcome, Scene, Turn, Attack } from "./types.ts";
import { blows, brutalDice, brutalRefused } from "./brutal.ts";
import type { Blow } from "./brutal.ts";
import { boost, boostRefused, cut, cutter } from "./boosts.ts";
import { fate, fateHolder, overwhelm, pierces } from "./boons.ts";
import { stroke, strokeRefused } from "./capstones.ts";
import { holding } from "./ready.ts";
import { mirrored, sanctuary } from "./wards.ts";
import { reactionsOf } from "./reactions.ts";
import { foiled, strikes as strikeParts } from "./strikes.ts";
import { classLevel } from "./sheet.ts";
import { scroll, scrolled } from "./freecast.ts";

/** Potent Cantrip (the trait): whether this attack is a damage cantrip that deals half on a miss */
const potent = (by: Combatant, atk: Attack, level: number) => !!atk.spell && level === 0 && !!atk.damage.length && has(by.traits, "potent cantrip");

/** a Cunning Strike after the hit's damage (asked; done: its Sneak Attack paid the die): DC 8 + DEX (checks.dex) + Proficiency Bonus. Poison: a
 * CON save or Poisoned for 1 minute, the save again at the end of each of its turns; Trip: a DEX save or Prone (Large or smaller); Withdraw: told
 * (no distances here). Devious Strikes (Rogue 14: level 14 or more): Daze (2 dice: a CON save or only one of move, action or Bonus Action on its next
 * turn), Knock Out (6: a CON save or Unconscious for 1 minute), Obscure (3: a DEX save or Blinded until the end of its next turn).
 * Improved Cunning Strike (Rogue 11): cunningAlso, a second option. ponytail: the Poisoner's Kit is the app's */
function strike(s: Scene, by: Combatant, on: Combatant, done: Cunning, rng: Rng): string {
  if (done === "withdraw") return ` Cunning Strike (Withdraw): ${by.name} can move up to half its Speed without provoking Opportunity Attacks.`;
  // Supreme Sneak (Thief 9): the attack left its Hidden in place (resolveAttack). ponytail: "if you end the turn behind Three-Quarters Cover or
  // Total Cover" is the app's (no positions): told; an `end` at the turn's end once the app passes cover would do it
  if (done === "stealth") return ` Cunning Strike (Stealth Attack): ${by.name} stays hidden if it ends the turn behind Three-Quarters or Total Cover; if it doesn't, end its Hidden.`;
  if (on.hp <= 0) return "";
  const e = CUNNING[done]!, dex = by.checks?.dex;
  if (dex === undefined || by.prof === undefined) return ` Cunning Strike (${e.name}) not applied: ${by.name} has no ${dex === undefined ? "DEX (checks.dex)" : "prof"} in the scene.`;
  const dc = 8 + dex + by.prof;
  if (done === "trip" && (on.size === "Huge" || on.size === "Gargantuan")) return ` Cunning Strike (Trip): ${on.name} is ${on.size}: too big to trip.`;
  if (has(on.immune, e.k.toLowerCase())) return ` Cunning Strike (${e.name}): ${on.name} can't be ${e.k} (immune).`;
  const t = saveThrow(s, on, e.save!, dc, rng, { against: [e.k] }) as Thrown;
  let text = ` Cunning Strike (${e.name}): ${t.text}`;
  if (t.saved) return `${text}.`;
  if (!has(on.conditions, e.k.toLowerCase())) on.conditions = [...(on.conditions ?? []), e.k];
  const name = `Cunning Strike (${e.name})`;
  // Poison and Knock Out last 1 minute with a save at the end of each of its turns (Knock Out also ends on damage); Daze and Obscure to the end of its next turn
  if (done === "poison") s.lasting = [...(s.lasting ?? []), { name, by: by.id, on: on.id, conditions: ["Poisoned"], repeat: { ability: "con", dc }, left: 9 }];
  if (done === "knockout") s.lasting = [...(s.lasting ?? []), { name, by: by.id, on: on.id, conditions: ["Unconscious"], repeat: { ability: "con", dc }, left: 9, hurtEnds: true }];
  if (done === "daze" || done === "obscure") s.lasting = [...(s.lasting ?? []), { name, by: on.id, on: on.id, conditions: [e.k], left: 0, endOf: true }];
  const how = { poison: " for 1 minute (a CON save at the end of each of its turns ends it)", knockout: " for 1 minute (damage ends it; a CON save at the end of each of its turns)",
    daze: ": on its next turn it can do only one of move, take an action or take a Bonus Action", obscure: " until the end of its next turn" }[done as string] ?? "";
  text += `, ${e.k}${how}.${done === "knockout" ? checkActs(s, on) : ""}`;
  return text;
}

/** a Cunning Strike's option: its Sneak Attack dice cost, its save, the condition a failure gives; devious: Rogue level 14 (Devious Strikes) */
export const CUNNING: Record<string, { name: string; cost: number; save?: "con" | "dex"; k: string; devious?: true }> = {
  poison: { name: "Poison", cost: 1, save: "con", k: "Poisoned" }, trip: { name: "Trip", cost: 1, save: "dex", k: "Prone" }, withdraw: { name: "Withdraw", cost: 1, k: "" },
  stealth: { name: "Stealth Attack", cost: 1, k: "" }, // Supreme Sneak's (the trait)
  daze: { name: "Daze", cost: 2, save: "con", k: "Dazed", devious: true }, knockout: { name: "Knock Out", cost: 6, save: "con", k: "Unconscious", devious: true },
  obscure: { name: "Obscure", cost: 3, save: "dex", k: "Blinded", devious: true },
};

/** mode: from everything but Vex and Sap (the tool adds those). cleave: Cleave's extra attack, after a hit with a Cleave weapon this turn.
 * reaction: an opportunity attack or another attack off the attacker's turn, which starts no turn (a turn the app tracks knows it anyway).
 * d20: the attacker's own d20 faces, when a player rolls for their character (two with Advantage or Disadvantage); else the Rng rolls.
 * offhand: the Light property's extra attack (two-weapon fighting), its damage without a positive ability modifier (the app leaves it off
 * for a character with the Two-Weapon Fighting style). On a tracked turn it's the Bonus Action, unless the weapon's mastery is Nick; once a
 * turn. flurry: one of Flurry of Blows' Unarmed Strikes; martialArts: a Monk's Unarmed Strike as its Bonus Action. ponytail: Light is checked only
 * on weapons whose light is set, and not that the off-hand weapon is a different one.
 * ally: an ally of the attacker (not Incapacitated) is within 5 ft of the target, for Sneak Attack (the app knows the positions, or asks).
 * hold: on a hit, roll the damage but leave it on scene.pending for the target's reaction (Shield, Uncanny Dodge: pending.ts); left out, a hit
 * is held when the target has a reaction the tool knows and can take it (reactions.ts); false: never.
 * cover: the target's, +2 or +5 to its AC. legendaryAction: a legendary action's attack, off the attacker's turn, spending one of
 * its legendary actions instead of its reaction. extraAction: this attack opens another Attack action (Action Surge), for an attacker whose
 * attacksPerAction is counted. cunning: a Rogue's Cunning Strike on this hit's Sneak Attack (one d6 fewer): Poison, Trip or Withdraw.
 * inspired: the attacker adds its Bardic Inspiration die if the roll misses (not a natural 1); heroic: it rerolls a miss with its Heroic
 * Inspiration first. level: a spell attack's slot (spells.ts: Guiding Bolt
 * at level 2 adds 1d6, Scorching Ray's rays). metamagic: the attacker's Metamagic on a spell attack (metamagic.ts: Empowered, Seeking, Transmuted,
 * with transmute: the new damage type; Seeking's point is spent only on a miss) */
export type Cunning = "poison" | "trip" | "withdraw" | "daze" | "knockout" | "obscure" | "stealth";
export interface AttackInput { /** the attacker moved straight toward the target right before this hit (a rider's charge: riders.ts) */ charged?: boolean; /** who is attacked instead if the attacker fails Sanctuary's save (wards.ts); left out, the attack is lost */ instead?: string;
  /** Stroke of Luck: a miss's d20 becomes a 20 (capstones.ts); prowess: the Boon of Combat Prowess's Peerless Aim, a miss is a hit, once until the attacker's next turn starts; fate: the Boon of Fate's holder, its 2d4 a bonus on a miss or with fatePenalty a penalty on a hit (boons.ts) */ strokeOfLuck?: boolean; prowess?: boolean; fate?: string; fatePenalty?: boolean;
  /** Brutal Strike's effects (brutal.ts) */ brutal?: Blow[]; /** the Bard whose Cutting Words answers: off the roll, or with cutDamage off the damage */ cuttingWords?: string; cutDamage?: boolean;
  /** Chromatic Orb's leap: the same casting's attack on another creature, after a hit that rolled a pair (no action, no slot) */ leap?: boolean;
  /** (C23b) the damage type of a strike with a choice (strikes.ts) */ strikeType?: string;
  /** Peerless Skill: the Bard's own die on a miss */ peerless?: boolean; /** Horde Breaker: one more attack with the same weapon on a creature not attacked this turn */ horde?: boolean; /** a melee attack that would reduce the target to 0 HP knocks it out instead (1 HP, Unconscious) */ knockOut?: boolean; /** reroll the lowest die of the hit's weapon damage with Heroic Inspiration */ heroicDamage?: boolean; /** the attacker is within 5 ft of the target (left out: a melee attack is) */ within5?: boolean; level?: number; heroic?: boolean; attacker: string; attack: string; target: string; mode?: Asked; cleave?: boolean; reaction?: boolean; d20?: number[]; offhand?: boolean; ally?: boolean; hold?: boolean; cover?: Cover; legendaryAction?: boolean; extraAction?: boolean; cunning?: Cunning; cunningAlso?: Cunning; inspired?: boolean; metamagic?: string[]; transmute?: string; flurry?: boolean; martialArts?: boolean; free?: boolean }

export interface AttackResult {
  attacker: string;
  attack: string;
  target: string;
  /** the d20s rolled (two with Advantage or Disadvantage) */
  d20: number[];
  total: number;
  ac: number;
  hit: boolean;
  crit: boolean;
  /** a beam attack's beam this turn: n of of */
  beam?: { n: number; of: number };
  /** on a hit, or Graze's on a miss: each part as rolled, and what landed after the target's defenses */
  damage?: { parts: { type: string; amount: number }[]; dealt: number };
  /** hold: the hit's damage waits on scene.pending */
  pending?: true;
  /** Mirror Image: a duplicate took the hit (hit is false, no damage): the d6s rolled and the duplicates left */
  mirror?: { d6: number[]; left: number };
  /** Sanctuary on the target named: the attacker's save was made, the attack went to `instead`, or it was lost (no attack roll) */
  sanctuary?: "saved" | "redirected" | "lost";
  hp: number;
  dropped: boolean;
  text: string;
}

const sgn = (n: number) => (n < 0 ? `${n}` : `+${n}`);

/** (C21) the Unarmed Strike of a creature that lists none: "your bonus to the roll equals your Strength modifier plus your Proficiency Bonus.
 * On a hit, your target takes Bludgeoning damage equal to 1 plus your Strength modifier". A Monk's (Dexterity, its Martial Arts die) and a
 * monster's natural weapons are their sheets': list them */
function bareFist(by: Combatant): Attack | { error: string } {
  // (C23b) Martial Arts: "You can roll 1d6 in place of the normal damage of your Unarmed Strike ... You can use your Dexterity modifier instead
  // of your Strength modifier for the attack and damage rolls"; the die is 1d8 at Monk level 5, 1d10 at 11, 1d12 at 17
  if (has(by.traits, "martial arts")) {
    const lv = classLevel(by, "monk"), s_ = by.checks?.str, d = by.checks?.dex, mod = s_ === undefined ? d : d === undefined ? s_ : Math.max(s_, d);
    const lacks = lv === undefined ? "level (its Monk level: level, or levels.monk)" : mod === undefined ? "checks.str or checks.dex" : by.prof === undefined ? "prof" : undefined;
    if (lacks) return { error: `${by.name} has Martial Arts and lists no Unarmed Strike: the scene has no ${lacks} to make a Monk's from (the higher of STR and DEX + Proficiency Bonus to hit, its Martial Arts die + that modifier).` };
    return { name: "Unarmed Strike", toHit: mod! + by.prof!, mod: mod!, ability: d !== undefined && d === mod ? "dex" : "str", damage: [{ dice: `1d${lv! >= 17 ? 12 : lv! >= 11 ? 10 : lv! >= 5 ? 8 : 6}${sgn(mod!)}`, type: "bludgeoning" }] };
  }
  const str = by.checks?.str, lacks = str === undefined ? "checks.str" : by.prof === undefined ? "prof" : undefined;
  if (lacks) return { error: `${by.name} lists no Unarmed Strike, and the scene has no ${lacks} to make one from (Strength modifier + Proficiency Bonus to hit, 1 + Strength modifier Bludgeoning). Its attacks: ${by.attacks?.map((a) => a.name).join(", ") || "none"}.` };
  return { name: "Unarmed Strike", toHit: str! + by.prof!, damage: [{ dice: `${Math.max(0, 1 + str!)}`, type: "bludgeoning" }] };
}

/** what a hit does once its damage has landed, an unheld one here and a held one when react lands it (pending.ts): Brutal Strike's effects, the
 * weapon's mastery (not on Cleave's own attack), the Cunning Strikes its Sneak Attack paid for (Knock Out last: an Unconscious target would
 * fail a Trip's save unrolled) */
export function followHit(s: Scene, by: Combatant, on: Combatant, atk: Attack, dealt: number, a: { cunning?: string[]; brutal?: string[]; cleave?: true }, rng: Rng): string {
  const struck = (a.cunning ?? []).slice().sort((x, y) => Number(x === "knockout") - Number(y === "knockout")).map((k) => strike(s, by, on, k as Cunning, rng)).join("");
  return (a.brutal ? blows(s, by, on, a.brutal as Blow[]) : "") + (a.cleave ? "" : onHit(s, by, on, atk, dealt, rng)) + struck;
}

/** Cleave's offer after a hit with a Cleave weapon on by's own turn (mutates turn), or undefined: not a Cleave weapon, or Cleave is used */
export function cleaveOffer(by: Combatant, on: Combatant, atk: Attack, turn: Turn): string | undefined {
  if (atk.mastery !== "Cleave" || turn.cleave === "used") return undefined;
  if (atk.mod === undefined) return ` Cleave not applied: ${atk.name} has no mod in the scene.`;
  turn.cleave = { from: [...(turn.cleave?.attack === atk.name ? turn.cleave.from : []), on.id], attack: atk.name }; // Extra Attack's hits each count
  return ` Cleave: ${by.name} can make one more ${atk.name} attack roll on a second creature within 5 ft of ${on.name} (attack with cleave: true).`;
}

/** attacker's attack (by name) on target. A natural 20 hits and doubles every damage part's dice; a natural 1 misses; else total >= AC hits.
 * The attacker's Hex or Hunter's Mark on the target adds its die to each hit. A beam attack (Eldritch Blast) counts its beams per turn. The
 * lasting effects (lasting.ts) count: the attacker's dice (Bless, Bane), the target's AC (Shield of Faith, Barkskin), Advantage or Disadvantage
 * against the target (Faerie Fire, Blur, Dodge), Reckless Attack's, a weapon hit's extra damage (Rage, Enlarge, Divine Favor); Invisibility ends
 * once its bearer has attacked. */
export function resolveAttack(scene: Scene, request: AttackInput, rng: Rng = Math.random): Outcome<AttackResult> {
  let input = request;
  const wait = scene.pending && find(scene, scene.pending.by) && find(scene, scene.pending.on) ? scene.pending : undefined; // (a hit whose creature is gone blocks nothing)
  if (wait) return { error: `A hit on ${find(scene, wait.on)!.name} is waiting for its reaction: call react (none lands it as it is) before another attack.` };
  const s = structuredClone(scene), by = find(s, input.attacker), on = find(s, input.target);
  if (!by) return { error: `No combatant "${input.attacker}". In the scene: ${names(s)}.` };
  if (!on) return { error: `No combatant "${input.target}". In the scene: ${names(s)}.` };
  if (on === by) return { error: `${by.name} can't attack itself: name another target.` };
  const found = by.attacks?.find((a) => a.name.toLowerCase() === input.attack.trim().toLowerCase()) ?? (/^unarmed strike$/i.test(input.attack.trim()) ? bareFist(by) : undefined)
    ?? builtAttack(by, input.attack); // (C25) an attack spell the table knows, from the caster's prof and spellMod
  if (!found) return { error: `${by.name} has no attack "${input.attack}". Its attacks: ${by.attacks?.map((a) => a.name).join(", ") || "none"}.` };
  if ("error" in found) return found;
  // (C25) a legendary action's beam spell (Fiery Rays): its later rays are the same action's, at the first one's level
  const rays = input.legendaryAction && s.turn?.tracked && s.turn.rays?.by === by.id && s.turn.rays.name.toLowerCase() === found.name.toLowerCase() && s.turn.rays.left > 0 ? s.turn.rays : undefined;
  // (C25) with no level given, a spell its stat block casts at a version's level is cast at that one (Combatant.versions)
  if (found.spell && input.level === undefined && (rays?.level ?? versionOf(by, found.name)) !== undefined) input = { ...input, level: rays?.level ?? versionOf(by, found.name) };
  // (C21) Chromatic Orb's leap: the same casting's next attack, on a creature it hasn't targeted. Taken off the turn here; a hit with a pair
  // and a leap left puts it back (below)
  const lp = input.leap ? s.turn?.leap : undefined;
  if (input.leap) {
    if (!lp || lp.by !== by.id || s.turn!.actor !== by.id || lp.name.toLowerCase() !== found.name.toLowerCase()) return { error: `No leap to make: leap: true follows a Chromatic Orb hit of ${by.name}'s whose result said the orb leaps, on the same turn and before its next attack.` };
    if (lp.hit.includes(on.id)) return { error: `The orb leaps to a different target: this casting has targeted ${on.name} already, and it can target each creature only once.` };
    if (input.level !== undefined && input.level !== lp.level) return { error: `This Chromatic Orb was cast at level ${lp.level}: its leap is at that level (leave level out).` };
    if (input.metamagic?.length || input.transmute || input.reaction || input.legendaryAction) return { error: "A leap is the same casting going on: no Metamagic, Reaction or legendary action goes with it." };
    delete s.turn!.leap;
    input = { ...input, level: lp.level };
  }
  if (!found.damage.length) return { error: `${found.name} has no damage roll: an ability with a saving throw (a breath weapon) goes through save.` };
  // a dying creature (a PC, an ally making death saves) can be attacked: the app counts the failures, the conditions make it Advantage and a crit
  if (on.dead) return { error: `${on.name} is dead: choose another target.` };
  if (!inPlay(on)) return { error: `${on.name} is at 0 HP: choose another target.` };
  // Sanctuary (wards.ts), at targeting: the attacker's WIS save, before anything of the attack is spent. A failure with instead is this whole
  // call again on the new target (one attack counted; a warded new target asks its own save); without it the attack is lost further down, once
  // what it costs is spent. ponytail: the save's d20 is rolled before the call's later refusals, so a refused call rolls it again
  const other = input.instead === undefined ? undefined : find(s, input.instead);
  if (input.instead !== undefined) {
    if (!other) return { error: `No combatant "${input.instead}" (instead). In the scene: ${names(s)}.` };
    if (other === on || other === by) return { error: `instead names a creature other than the ${other === on ? "target" : "attacker"}: who is attacked if ${by.name} fails Sanctuary's save.` };
    if (!inPlay(other)) return { error: `${other.name} is ${other.dead ? "dead" : "at 0 HP"}: instead names a creature that can be attacked.` };
  }
  const ward = sanctuary(s, by, on, rng);
  if (ward && !ward.saved && other) {
    const r = resolveAttack(s, { ...input, target: other.id, instead: undefined }, rng);
    return "error" in r ? r : { scene: r.scene, result: { ...r.result, sanctuary: r.result.sanctuary === "lost" ? "lost" : "redirected", text: `${ward.text} ${by.name} attacks ${other.name} instead. ${r.result.text}` } };
  }
  const lost = !!ward && !ward.saved;
  // within 5 ft (the Prone and Critical Hit rules): as the call says; else a melee weapon, or a melee spell attack the table knows. A spell attack
  // it doesn't know is taken as ranged
  const near = input.within5 ?? (!found.ranged && (!found.spell || !!entry(ATTACK_SPELLS, found.name)?.melee));
  const cond = conditionSources(by, on, !near); // the conditions (conditions.ts)
  // Faerie Fire's and Shining Smite's glow: a creature outlined gets nothing from the Invisible condition, as attacker or as target
  const dim = (c: Combatant) => bearing(scene, c).some((l) => l.mods?.noInvisible);
  if (dim(by) || seesInvisible(scene, on)) cond.adv = cond.adv.filter((x) => !x.startsWith("Invisible: "));
  if (dim(on) || seesInvisible(scene, by)) cond.dis = cond.dis.filter((x) => !x.startsWith("Invisible target"));
  // Grappler: Advantage against a creature it grapples
  if (has(by.traits, "grappler") && (scene.lasting ?? []).some((l) => l.by === by.id && l.on === on.id && has(l.conditions, "grappled"))) cond.adv.push("Grappler: Advantage");
  if (by.untrained) {
    if (found.spell) return { error: `${by.name} wears armor without training: it can't cast spells.` };
    if (!found.ability || found.ability === "str" || found.ability === "dex") cond.dis.push("Armor without training: Disadvantage");
  }
  if (cond.refuse) return { error: cond.refuse };
  // a condition someone holds (condition's by): Charmed bars attacking the charmer; Grappled gives Disadvantage on any target but the grappler
  const from = (k: string) => (s.lasting ?? []).filter((l) => l.on === by.id && l.by !== by.id && has(l.conditions, k) && has(by.conditions, k)).map((l) => l.by);
  if (from("charmed").includes(on.id)) return { error: `${by.name} is Charmed by ${on.name}: it can't attack it.` };
  const grappler = from("grappled");
  if (grappler.length && !grappler.includes(on.id)) cond.dis.push("Grappled: Disadvantage (a target other than its grappler)");
  // a concentration spell already running (Vampiric Touch's next attack) is at the level it was cast with
  const upkeep = found.spell ? castAt(by, found.name) : undefined;
  if (upkeep !== undefined && input.level !== undefined && input.level !== upkeep) return { error: `${found.name} was cast at level ${upkeep}: its later attacks can't be at level ${input.level}.` };
  const cast = castAttack(found, by, input.level ?? upkeep); // a spell the table knows: its dice at the slot, its rays, its rider on a hit
  if ("error" in cast) return cast;
  const atk = riderDice(found.spell ? { ...cast.atk, mastery: undefined, ...(scrolled(s) ? { toHit: scroll(input.level ?? cast.def?.level ?? 0).toHit } : {}) } : cast.atk, // (C23b) a Spell Scroll's own attack bonus
    on, input.charged); // a mastery is a weapon's: never Graze on a missed beam; (C22) a rider's other dice
  if (input.knockOut && (atk.ranged || (atk.spell && !entry(ATTACK_SPELLS, atk.name)?.melee))) return { error: `Knocking out is for a melee attack: ${atk.name} isn't one.` };
  const rage = atk.spell ? (s.lasting ?? []).find((l) => l.on === by.id && l.noSpells) : undefined;
  if (rage) return { error: `${by.name} is in a ${rage.name}: it can't cast spells.` };
  const wants = [input.cunning, input.cunningAlso].filter((k) => k !== undefined);
  if (input.cunningAlso && !input.cunning) return { error: "cunningAlso goes with cunning: it is the second Cunning Strike." };
  if (input.cunningAlso && input.cunningAlso === input.cunning) return { error: "Improved Cunning Strike takes two different options." };
  const rogue = classLevel(by, "rogue"); // (C28) its Rogue level, not its character level
  if (input.cunningAlso && (rogue ?? 0) < 11) return { error: `A second Cunning Strike is Improved Cunning Strike: Rogue level 11 (${by.name}'s Rogue level is ${rogue ?? "not in the scene"}).` };
  if (wants.length && (by.levels ? (rogue ?? 0) < 5 : rogue !== undefined && rogue < 5)) return { error: `Cunning Strike needs Rogue level 5: ${by.name}'s Rogue level is ${rogue ?? 0}.` };
  const devious = wants.find((k) => CUNNING[k]!.devious);
  if (devious && (rogue ?? 0) < 14) return { error: `${CUNNING[devious]!.name} is a Devious Strike: Rogue level 14 (${by.name}'s Rogue level is ${rogue ?? "not in the scene"}).` };
  const stealth = wants.includes("stealth");
  if (stealth && !has(by.traits, "supreme sneak")) return { error: `Stealth Attack is Supreme Sneak's Cunning Strike: ${by.name} has no Supreme Sneak (the trait).` };
  if (stealth && !(s.lasting ?? []).some((l) => l.on === by.id && l.name === "Hidden")) return { error: `Stealth Attack keeps the Hide action's Invisible: ${by.name} isn't hidden.` };
  // what answers the roll once it is known, each refused here, before any die
  const unlucky = input.strokeOfLuck ? strokeRefused(by) : undefined;
  if (unlucky) return unlucky;
  if (input.prowess && !has(by.traits, "boon of combat prowess")) return { error: `${by.name} has no Boon of Combat Prowess (the trait): no Peerless Aim.` };
  if (input.fatePenalty && !input.fate) return { error: "fatePenalty goes with fate: the Boon of Fate's holder." };
  const seer = input.fate ? fateHolder(s, input.fate) : undefined;
  if (seer && "error" in seer) return seer;
  if ((input.metamagic?.length || input.transmute) && !atk.spell) return { error: `Metamagic changes a spell: ${atk.name} isn't one.` };
  // a beam spell is cast once for all its beams (a call each): the Metamagic chosen on its first beam carries to the later ones, paid once. A
  // later beam may add Empowered or Seeking, each once a casting
  const mine = s.turn?.actor === by.id ? s.turn : undefined, made = mine?.beams?.[atk.name] ?? 0;
  const running = (atk.beams ?? 1) > 1 && made > 0 && made < (mine!.beamsOf?.[atk.name] ?? atk.beams!);
  const carried = running ? mine!.beamMeta?.[atk.name] : undefined;
  // a casting's later beams are at its level: a higher one would add rays no slot paid for
  if (running && input.level !== undefined && carried?.level !== undefined && input.level !== carried.level) return { error: `This casting of ${atk.name} was cast at level ${carried.level}: its later beams can't be at level ${input.level}.` };
  const asks = (input.metamagic ?? []).map(metaName).filter(Boolean), fresh = asks.filter((k) => !carried?.names.includes(k));
  if (running) {
    const spentOnce = asks.find((k) => FREE.includes(k) && carried?.names.includes(k));
    if (spentOnce) return { error: `${spentOnce} Spell is once a casting: an earlier beam used it.` };
    const typed = input.transmute?.trim().toLowerCase();
    if (typed && typed !== carried?.transmute?.trim().toLowerCase()) return { error: `Transmuted Spell's damage type is chosen when the spell is cast, on its first beam: this casting's is ${carried?.transmute ?? "not changed"}.` };
    const late = fresh.find((k) => !FREE.includes(k));
    if (late) return { error: `Metamagic is chosen when the spell is cast, on its first beam: ${late} can't be added now (Empowered and Seeking can).` };
  }
  const meta = atk.spell ? spendMeta(by, running ? fresh : input.metamagic, "attack", { two: incarnate(s, by), damage: true, transmute: running ? undefined : input.transmute, types: atk.damage.map((p) => p.type), late: true, freeOn: apotheosis(s, by) }) : undefined;
  if (meta && "error" in meta) return meta;
  const transmuteTo = carried?.transmute ?? (meta?.has("transmuted") ? input.transmute : undefined);

  // off-turn (an opportunity attack): with reaction, or during another's turn the app tracks (startTurn, nextTurn). It starts no turn.
  // The economy (reactions, legendary actions, Recharge, the Attack action's count) is kept on tracked turns only: without them the library
  // never sees a turn with no attack in it, so it couldn't give a reaction or a recharge back
  const tracked = !!s.turn?.tracked, legendary = !!input.legendaryAction;
  // on a tracked turn the tracker says who acts (reaction on the attacker's own turn is that turn's attack: its beams still count); without one,
  // the model's reaction does (the last turn may be the attacker's from a fallback start)
  const off = legendary || (tracked ? s.turn!.actor !== by.id : !!input.reaction);
  const outside = !!(input.martialArts || input.flurry || input.offhand); // not one of the Attack action's own attacks
  if (legendary && !by.legendaryActions) return { error: `${by.name} has no legendary actions.` };
  if (legendary && tracked && !rays) {
    const left = by.legendaryActions! - (by.legendarySpent ?? 0);
    if (s.turn!.actor === by.id) return { error: `A legendary action comes at the end of another creature's turn, not ${by.name}'s own.` };
    if (by.legendaryTurn === s.turn!.actor) return { error: `${by.name} has taken a legendary action after this turn already: one after each other creature's turn.` };
    if (left < 1) return { error: `${by.name} has no legendary action left this round: they come back at the start of its turn.` };
  }
  const hold = atk.spell ? holding(s, by, atk.name) : undefined;
  // (C23b) the Ready action's marker (act.ts): this off-turn attack is the readied one, not an Opportunity Attack
  const ready = off && !legendary ? (s.lasting ?? []).find((l) => l.name === "Ready" && l.by === by.id && l.on === by.id && !l.held) : undefined, readied = !!hold || !!ready;
  // (C28) another creature's tracked turn: an attack is a Reaction or a legendary action only when the call says so (a model that sent a
  // monster's attack on a player's turn as the monster's own got a free attack, and its real Reaction spent); a held spell's release and a
  // later spell (free on a spell attack: a spell cast earlier that acts again, a Glyph's, not the caster's Reaction) still pass
  const later = !!input.free && !!atk.spell;
  if (off && tracked && !legendary && !input.reaction && !hold && !later) return { error: `It's not ${by.name}'s turn (it is ${s.combatants.find((c) => c.id === s.turn!.actor)?.name ?? s.turn!.actor}'s): off its turn an attack is its Reaction (reaction: true: an Opportunity Attack, or the attack it readied) or a legendary action (legendaryAction: true). If ${by.name}'s turn has come, call turn first. Nothing was done.` };
  // (C28) "take a Reaction to make one melee attack with a weapon or an Unarmed Strike": a spell attack off the turn is a spell readied by
  // casting it (act Ready with spell, held; never a beam spell: ready.ts), a ranged one the attack readied (Ready), unless a legendary action
  // or a later spell makes it
  if (off && !legendary && !later && (atk.spell ? !hold : atk.ranged && !readied)) return { error: `${by.name}'s Reaction attack off its turn (an Opportunity Attack) is one melee attack with a weapon or an Unarmed Strike: ${atk.name} is a ${atk.spell ? "spell" : "ranged"} attack. ${atk.spell ? ((atk.beams ?? 1) > 1 ? `A spell of several beams is cast on ${by.name}'s own turn` : `A spell attack off its turn is one it readied by casting it (act with action "Ready" and spell: "${atk.name}" on its turn)`) : "A ranged attack off its turn is the attack it readied (act Ready on its turn)"}, or a legendary action. Nothing was done.` };
  if (ready) endLasting(s, (l) => l === ready); // a readied spell's release isn't an Opportunity Attack
  // (the second half of a readied Ice Knife is the same Reaction as its first)
  if (off && !legendary && !later && tracked && by.reacted && !(hold?.held!.half && hold.held!.half !== "both")) return { error: `${by.name} has used its reaction this round: no attack off its turn until its next turn.` };
  if (off && !legendary && !readied && !later && s.turn?.disengaged && s.turn.actor === on.id) return { error: `${on.name} took the Disengage action: its movement provokes no Opportunity Attacks for the rest of this turn.` };
  const reaction = off && !legendary && !later, barred = reaction ? barredBy(s, by, "reaction") : undefined;
  if (barred !== undefined) return { error: `${by.name} can't take reactions (${barred}).` };
  const noOA = reaction && !readied ? bearing(s, by).find((l) => l.noOA) : undefined; // ponytail: every reaction attack counts as an opportunity attack
  if (noOA) return { error: `${by.name} can't make Opportunity Attacks until the start of its next turn (${noOA.name}).` };
  const charge = tracked ? by.recharge?.find((r) => r.name.trim().toLowerCase() === atk.name.toLowerCase()) : undefined;
  if (charge?.spent) return { error: `${atk.name} hasn't recharged: it comes back on a ${charge.min}+ on the d6 at the start of ${by.name}'s turn.` };
  const began = !off && s.turn?.actor !== by.id ? beginTurn(s, by.id, rng) : "";
  // ponytail: off-turn there's no Cleave and no beam attack (War Caster's spell would be one); its scratch turn keeps the actor's turn untouched
  if (off && !legendary && (atk.beams ?? 1) > 1) return { error: `${atk.name} can't be made off ${by.name}'s turn.` };
  const turn: Turn = off ? { actor: by.id } : s.turn!;
  if (!off) turn.engaged = true; // an attack roll on its own turn extends its Rage
  if (!off) delete turn.leap; // an orb's leap not taken before the next attack is given up
  // the Attack action's attacks, counted on a tracked turn (attacksPerAction of them, one when it is unset): weapon attacks on its own turn but
  // Cleave's and the off-hand one
  const slowed = bearing(s, by).some((l) => l.noReact); // Slow: one attack an Attack action
  const per = tracked ? (slowed ? 1 : by.attacksPerAction ?? 1) : undefined, counts = !!per && !off && !atk.spell && !input.cleave && !input.offhand && !input.flurry && !input.martialArts && !input.horde;
  if (input.horde) {
    if (!has(by.traits, "horde breaker")) return { error: `${by.name} has no Horde Breaker (the trait).` };
    if (off || atk.spell || /unarmed strike/i.test(atk.name) || input.cleave || input.offhand) return { error: "Horde Breaker is one more weapon attack on the Ranger's own turn, by itself." };
    if (turn.horde) return { error: "Horde Breaker is once a turn." };
    if (turn.weapon !== atk.name) return { error: `Horde Breaker's attack is with the weapon just used${turn.weapon ? ` (${turn.weapon})` : ": none yet this turn"}.` };
    if (turn.swung?.includes(on.id)) return { error: `Horde Breaker's attack is on a creature not attacked this turn, not ${on.name}.` };
    turn.horde = true; // ponytail: that it stands within 5 ft of the first target is the app's
  }
  if (!off && has(by.traits, "horde breaker")) { turn.swung = [...(turn.swung ?? []), on.id]; if (!atk.spell && !/unarmed strike/i.test(atk.name)) turn.weapon = atk.name; }
  if ([input.offhand, input.flurry, input.martialArts].filter(Boolean).length > 1) return { error: "One of offhand, flurry or martialArts: each is its own attack." };
  const unarmed = /unarmed strike/i.test(atk.name);
  if ((input.flurry || input.martialArts) && !unarmed) return { error: `${input.flurry ? "Flurry of Blows" : "Martial Arts' Bonus Action strike"} is an Unarmed Strike, not ${atk.name}.` };
  const strikes = bonusStrike(s, by, input, off);
  if (strikes) return strikes;
  // the Bonus Action: the off-hand attack (not with Nick), Spiritual Weapon's, a Quickened spell (Martial Arts' strike: bonusStrike)
  const quick = !!meta?.has("quickened"), spirit = cast.def?.name === "Spiritual Weapon";
  if (quick && spirit) return { error: "Spiritual Weapon is already a Bonus Action: Quickened Spell does nothing for it." };
  let nick = "";
  // the Light property, when the scene says which weapons have it: the extra attack is with a Light weapon
  if (input.offhand && atk.light === false) return { error: `The off-hand attack is with a Light weapon: ${atk.name} isn't Light.` };
  if (!off && input.offhand && tracked) {
    if (per && !turn.attacks) return { error: `The off-hand attack follows an Attack action's attack with a Light weapon: ${by.name} hasn't attacked this turn.` };
    if (turn.offhand) return { error: `${by.name} has made its off-hand attack this turn (a Bonus Action).` };
    turn.offhand = true;
    if (atk.mastery === "Nick") nick = " Nick: part of the Attack action, no Bonus Action.";
  }
  // ... after an attack with one
  if (input.offhand && atk.light && !off && tracked && !turn.light) return { error: `The off-hand attack follows an attack with a Light weapon: ${by.name} hasn't made one this turn.` };
  if (atk.light && !input.offhand && !off) turn.light = true;
  const bonus = off ? "" : input.offhand && !nick ? "the off-hand attack" : spirit ? "Spiritual Weapon" : quick ? "Quickened Spell" : "";
  const taken = bonus ? takeBonus(s, by, bonus) : undefined;
  if (taken) return taken;
  // a spell attack's casting (once for a beam spell's beams): the Magic action unless it's a Bonus Action, and a slot unless it's a cantrip or a
  // concentration spell already running
  // (a spell the table doesn't know is cast at the level given; off by's turn it spends its slot too)
  let slotted = "";
  // (C20, every tracked turn now counted) a casting's beams all made, and no Quickened second casting open: said before another action is asked for
  const beamsOf = mine?.beamsOf?.[atk.name] ?? atk.beams ?? 1;
  if (made > 0 && made >= beamsOf && (atk.beams ?? 1) > 1 && (mine!.recast?.includes(atk.name) || !(quick || mine!.quickBeams?.includes(atk.name)))) return { error: `No beams left this turn (${atk.name}: ${made} of ${beamsOf} used).` };
  if (atk.spell && !running && !lp && !rays) {
    const level = input.level ?? cast.def?.level ?? 0, going = !!cast.def?.conc && by.concentrating === cast.def.name;
    const half = cast.def?.burst ? paired(s, by, cast.def.name, "attack", level) : false;
    if (typeof half === "object") return half;
    if (!half) {
      const refused = !off && !spirit && !quick ? takeMagic(s, by, atk.name, input.extraAction) : undefined;
      if (refused) return refused;
      const slot = castSlot(s, by, atk.name, going ? 0 : level, rng, input.free, cast.def?.level, quick, going);
      if ("error" in slot) return slot;
      slotted = slot.text;
      if ((!off || readied) && cast.def?.burst) pair(s, by, cast.def.name, "attack", level);
    }
  }
  // an ability with its own uses (a monster's X/Day attack, a cantrip so listed): a spell of level 1 or higher paid above (castSlot)
  let theSaveActed = false; // its save already took the action: this attack is the same action
  if (!running && !rays && !input.free && !(atk.spell && (input.level ?? cast.def?.level ?? 0) > 0)) {
    // (an ability whose save paid already, the other half, spends nothing)
    const own = spendHalf(by, atk.name, "attack");
    if ("error" in own) return own;
    slotted += own.text;
    theSaveActed = !!own.paid && turn.acted === atk.name;
  }
  const counted = counts && !theSaveActed ? countAttack(turn, by, per!, input.extraAction, eitherOnly(s, by), hasted(s, by), barredBy(s, by, "action")) : { text: "" };
  if ("error" in counted) return counted;
  const count = counted.text + nick + slotted + (lp ? ` ${atk.name}'s leap: no action, no slot.` : "");
  if (rays) rays.left -= 1;
  else if (legendary && tracked) {
    by.legendarySpent = (by.legendarySpent ?? 0) + 1; by.legendaryTurn = s.turn!.actor;
    if ((atk.beams ?? 1) > 1) s.turn!.rays = { by: by.id, name: atk.name, left: atk.beams! - 1, of: atk.beams!, ...(input.level !== undefined ? { level: input.level } : {}) };
  }
  else if (off && !legendary && !later && tracked) by.reacted = true;
  if (charge) charge.spent = true;
  const spent = rays ? ` ${atk.name}'s ray ${rays.of - rays.left} of ${rays.of}: the same legendary action.` : legendary && tracked ? ` Legendary action: ${by.legendarySpent} of ${by.legendaryActions} spent this round.` : off && !legendary && tracked ? ` ${by.name}'s reaction is spent.` : "";
  if (!off) delete turn.lastHit; // a smite follows only the attack just made
  if (input.cleave) {
    const c = turn.cleave;
    if (c === "used") return { error: "Cleave is used this turn." };
    if (!c) return { error: `No Cleave attack to make: it follows a hit with a Cleave weapon on ${by.name}'s turn.` };
    if (c.attack !== atk.name) return { error: `Cleave's attack is with the ${c.attack}.` };
    if (c.from.every((f) => f === on.id)) return { error: `Cleave's attack is on a second creature, not ${on.name}.` };
    turn.cleave = "used";
  }
  let beam: AttackResult["beam"];
  if ((atk.beams ?? 1) > 1) {
    let used = turn.beams?.[atk.name] ?? 0;
    let of = (used ? turn.beamsOf?.[atk.name] : undefined) ?? atk.beams!;
    // Quickened Spell allows a second casting the same turn (one with the action, one with the Bonus Action), in either order
    if (used >= of && !turn.recast?.includes(atk.name) && (quick || turn.quickBeams?.includes(atk.name))) {
      used = 0;
      of = atk.beams!;
      turn.recast = [...(turn.recast ?? []), atk.name];
    }
    if (quick) turn.quickBeams = [...(turn.quickBeams ?? []), atk.name];
    if (used >= of) return { error: `No beams left this turn (${atk.name}: ${used} of ${of} used).` };
    turn.beams = { ...turn.beams, [atk.name]: used + 1 };
    turn.beamsOf = { ...turn.beamsOf, [atk.name]: of };
    beam = { n: used + 1, of };
    // what this casting has chosen (Empowered and Seeking join it once paid, below)
    turn.beamMeta = { ...turn.beamMeta, [atk.name]: { names: [...(carried?.names ?? []), ...(meta?.names.filter((k) => !FREE.includes(k)) ?? [])], ...(transmuteTo ? { transmute: transmuteTo } : {}), level: carried?.level ?? input.level ?? cast.def?.level ?? 0 } };
    const going = legendary && tracked ? s.turn!.rays : undefined; // (C25) a legendary action's rays are counted on the turn it follows
    if (going) beam = { n: going.of - going.left, of: going.of };
  }
  if (lost) { // Sanctuary: the attack or spell is lost with what it cost, and no attack roll is made
    const cast_ = atk.spell ? reveal(s, by) : ""; // a spell was cast; a weapon attack made no attack roll, so its Hidden or Invisibility stays (board D16)
    return { scene: s, result: { attacker: by.name, attack: atk.name, target: on.name, d20: [], total: 0, ac: acOf(s, on).ac, hit: false, crit: false, beam, sanctuary: "lost", hp: on.hp, dropped: false,
      text: `${ward!.text} ${by.name}'s ${atk.name} on ${on.name} is lost: no attack roll.${beam ? ` Beam ${beam.n} of ${beam.of}.` : ""}${count}${cast_}${began}${spent}${meta?.text ? ` ${meta.text}` : ""}` } };
  }
  const once = (k: string) => { if (beam) turn.beamMeta![atk.name]!.names.push(k); };
  if (meta?.has("extended") && cast.def && !cast.def.conc) return { error: `Extended Spell is for a spell with a duration of 1 minute or longer: ${cast.def.name} has none.` };
  const late = cast.def?.conc && by.concentrating === cast.def.name ? ["extended", "quickened"].find((k) => meta?.has(k)) : undefined;
  if (late) return { error: `${late[0]!.toUpperCase()}${late.slice(1)} Spell changes a spell as it is cast: ${cast.def!.name} is already running.` };
  const glow = cast.def?.conc ? concentrate(s, by, cast.def.name) : undefined; // Vampiric Touch, Spiritual Weapon: its first attack casts it
  if (glow?.fresh) {
    by.concentratingAt = { spell: cast.def!.name, level: input.level ?? cast.def!.level };
    if (meta?.has("extended")) by.concMeta = { spell: cast.def!.name, extended: true };
    else delete by.concMeta;
  }
  const conc = (glow?.text ?? "") + (glow?.fresh ? checkActs(s, by) : ""); // (its Haste ended as it cast: Incapacitated)

  // an attack using Strength (Rage, Reckless Attack): its ability, else a Finesse weapon's better of STR and DEX, a melee weapon's STR, a ranged one's DEX
  const strong = atk.ability ? atk.ability === "str" : atk.finesse ? (by.checks?.str ?? 0) >= (by.checks?.dex ?? 0) : !atk.ranged && !atk.spell;
  const ag = againstOf(s, on, by), melee = !atk.spell && !atk.ranged, reckless = strong && !atk.spell ? bearing(s, by).filter((l) => l.mods?.advMelee).map((l) => `${l.name}: Advantage`) : [];
  if (input.ally && has(by.traits, "pack tactics")) reckless.push("Pack Tactics: Advantage");
  if (has(by.traits, "bloodied fury") && bloodied(by)) reckless.push("Bloodied Fury: Advantage");
  if (atk.advHurt && on.hp < on.maxHp) reckless.push(`${atk.name}: Advantage (${on.name} doesn't have all its Hit Points)`);
  if (has(by.traits, "precise hunter") && s.marks?.some((mk) => mk.by === by.id && mk.on === on.id && mk.spell === "Hunter's Mark")) reckless.push("Precise Hunter: Advantage");
  if (atk.spell) reckless.push(...bearing(s, by).filter((l) => l.mods?.advSpell).map((l) => `${l.name}: Advantage`));
  const brutal = input.brutal?.length ? input.brutal : undefined;
  if (brutal) {
    const refused = brutalRefused(s, by, brutal, strong && !atk.spell, off, turn);
    if (refused) return refused;
  }
  if (input.peerless) { const refused = boostRefused(by, ["peerless"]); if (refused) return refused; }
  const bard = input.cuttingWords ? cutter(s, input.cuttingWords, by) : undefined;
  if (bard && "error" in bard) return bard;
  const own = (k: "advantage" | "disadvantage") => bearing(s, by).filter((l) => l.mods?.own === k).map((l) => `${l.name}: ${k === "advantage" ? "Advantage" : "Disadvantage"}`);
  const hindered = !!brutal && (input.mode === "disadvantage" || !!s.effects?.some((e) => e.mastery === "Sap" && e.on === by.id) || cond.dis.length + ag.dis.length + own("disadvantage").length + d20Dis(s, by).length > 0);
  if (hindered) return { error: "Brutal Strike's attack roll can't have Disadvantage." };
  // Elusive (Rogue 18): no attack roll has Advantage against it unless it is Incapacitated; every source is gathered first, then dropped
  const elusive = has(on.traits, "elusive") && !cantAct(on) ? "Elusive" : undefined;
  let m = rollMode(s, by.id, on.id, input.mode, { adv: [...cond.adv, ...ag.adv, ...reckless, ...own("advantage")], dis: [...cond.dis, ...ag.dis, ...own("disadvantage"), ...d20Dis(s, by), ...foiled(s, by, on, off && !legendary && !readied)], noAdv: elusive });
  if (brutal) { m = { mode: "normal", note: "Brutal Strike: Advantage given up" }; turn.brutal = true; }
  const sunder = (s.lasting ?? []).find((l) => l.on === on.id && l.mods?.plus && l.by !== by.id)?.mods!.plus ?? 0;
  const fx = rollDice(s, by, "attack", atk.name, !!atk.spell), exh = exhaustion(by), cov = input.cover ? COVER[input.cover] : 0, armor = acOf(s, on), ac = armor.ac + cov;
  const why = [m.note, ...fx.notes, sunder && `Sundering Blow: +${sunder}`, exh && `Exhaustion ${exh}: -${2 * exh}`, armor.note, cov && `${input.cover} cover: AC +${cov}`].filter(Boolean).join("; ");
  const unplayed = input.d20 ? notPlayer(s, by) : undefined;
  if (unplayed) return unplayed;
  const faced = input.d20 && playerFaces(input.d20, m.mode, `${by.name}'s attack roll`, m.note, rng); // the player's faces, in the order rolled
  if (faced && "error" in faced) return faced;
  // a Critical Hit hits whatever the AC: on a 20, or on the weapon and Unarmed Strike rolls Improved Critical (19) and Superior Critical (18) allow
  const range = atk.spell ? 20 : has(by.traits, "superior critical") ? 18 : has(by.traits, "improved critical") ? 19 : 20;
  const first = roll(d20Expr(atk.toHit - 2 * exh + sunder, m.mode, fx.dice), faced || rng), lk = luck(by, first, rng), d0 = lk.d;
  const missed = d0.kept[0] === 1 || (d0.kept[0]! < range && d0.total < ac);
  let h = missed ? heroic(by, input.heroic, d0, rng, (k, t) => k >= range || (k !== 1 && t >= ac)) : { d: d0, text: "" };
  // Seeking Spell: a spell attack that still misses rerolls its d20 (the new roll stands), paying its point then
  if (meta?.has("seeking") && (h.d.kept[0] === 1 || (h.d.kept[0] !== 20 && h.d.total < ac))) {
    const sk = meta.late.includes("seeking") ? payMeta(by, "seeking") : "Seeking Spell", again = roll(d20Expr(atk.toHit - 2 * exh + sunder, m.mode, fx.dice), rng); // (freed by Arcane Apotheosis: nothing to pay)
    once("seeking");
    h = { d: again, text: `${h.text}; ${sk}: ${again.text}` };
  }
  const d = h.d, rolledNat = d.kept[0]!;
  const bi = rolledNat === 1 || rolledNat >= range || d.total >= ac ? { total: d.total, text: "" } : inspired(by, input.inspired, d.total, rng);
  const skill = input.peerless && rolledNat !== 1 && rolledNat < range && bi.total < ac ? boost(by, ["peerless"], bi.total, ac, rng) : { total: bi.total, text: "" };
  // Cutting Words: off a roll that succeeded (a Critical Hit's own die hits whatever the total)
  const words = bard && !input.cutDamage && rolledNat < range && rolledNat !== 1 && skill.total >= ac ? cut(s, bard, rng) : undefined;
  const cutTotal = skill.total - (words?.off ?? 0);
  // the roll's last answers, in order: the Boon of Fate's 2d4 on the total (it never mends a natural 1 or undoes a Critical Hit's die), Stroke of
  // Luck's 20 on what is still a miss (a Critical Hit), then Peerless Aim, which makes a miss a hit as it is (a natural 1 too)
  const fated = fate(seer, input.fatePenalty, cutTotal, ac, rolledNat >= range || (rolledNat !== 1 && cutTotal >= ac), rng, rolledNat === 1 || rolledNat >= range);
  const lucky = input.strokeOfLuck && rolledNat < range && (rolledNat === 1 || fated.total < ac) ? stroke(by, fated.total, rolledNat, () => true) : undefined;
  const nat = lucky ? 20 : rolledNat, total = lucky?.total ?? fated.total, landed = nat >= range || (nat !== 1 && total >= ac);
  const aimed = !landed && !!input.prowess && !by.prowess;
  if (aimed) by.prowess = true;
  const tail = fated.text + (lucky?.text ?? "") + (aimed ? "; Peerless Aim: a hit instead" : !landed && input.prowess ? `; Peerless Aim is used until the start of ${by.name}'s next turn` : "");
  const hit = landed || aimed, crit = nat >= range || (hit && cond.crit), rolled = d0.text + lk.text + h.text + bi.text + skill.text + (words ? `${words.text}: ${cutTotal}` : "") + tail;
  // Invisibility ends right after its bearer's attack roll (the roll had its Advantage)
  // so does what this roll spends: Vicious Mockery's Disadvantage on the attacker, Guiding Bolt's Advantage against the target
  const spentFx = (s.lasting ?? []).filter((l) => (l.next === "attack" && l.on === by.id) || (l.next === "against" && l.on === on.id && !(l.allyOnly && l.by === by.id)));
  // a Stealth Attack leaves the Hide action's Invisible ("Hidden") in place through the roll (an Invisibility spell still ends); unhid ends it
  // after all, on a miss or when its Sneak Attack didn't pay the die. (An early return added after the roll must call unhid too: board.md D15)
  const seen = reveal(s, by, stealth ? "Hidden" : undefined) + endLasting(s, (l) => spentFx.includes(l));
  let beamText = (beam ? ` Beam ${beam.n} of ${beam.of}.` : "") + count + seen + conc + began + spent + (meta?.text ? ` ${meta.text}` : "") + (ward ? ` ${ward.text}` : "");
  const unhid = () => { beamText += reveal(s, by); };
  const base = { attacker: by.name, attack: atk.name, target: on.name, d20: d20s(d), total, ac, hit, crit, beam, ...(ward ? { sanctuary: "saved" as const } : {}) };
  if (!hit) {
    unhid();
    const g = graze(atk), miss = `Miss: ${total} vs AC ${ac} (${rolled}${why && `; ${why}`}).${study(s, by, on)}`;
    if (cast.def?.miss === "half") { // (C21) Acid Arrow: "on a miss, the arrow splashes the target with acid for half as much of the initial damage only"
      const rolled = atk.damage.map((p) => ({ type: transmuteTo ? transmuted(p.type, transmuteTo) : p.type, r: rollPart(p.dice, rng) })), parts = rolled.map((p) => ({ type: p.type, amount: p.r.total }));
      const l = land(s, on, parts, rng, { halve: true, by });
      return { scene: s, result: { ...base, damage: { parts, dealt: l.dealt }, hp: on.hp, dropped: l.dropped, text: `${miss} ${atk.name} splashes it for half its initial damage, and no more later: ${rolled.map((p) => `${p.r.text} ${p.type}`).join(", ")}. ${l.text}${beamText}` } };
    }
    if (potent(by, atk, input.level ?? cast.def?.level ?? 0)) {
      const rolled = atk.damage.map((p) => ({ type: transmuteTo ? transmuted(p.type, transmuteTo) : p.type, r: rollPart(p.dice, rng) })), parts = rolled.map((p) => ({ type: p.type, amount: p.r.total }));
      const l = land(s, on, parts, rng, { halve: true, by });
      return { scene: s, result: { ...base, damage: { parts, dealt: l.dealt }, hp: on.hp, dropped: l.dropped, text: `${miss} Potent Cantrip, half: ${rolled.map((p) => `${p.r.text} ${p.type}`).join(", ")}. ${l.text}${beamText}` } };
    }
    if (!g.part) return { scene: s, result: { ...base, hp: on.hp, dropped: false, text: `${miss}${g.note}${beamText}` } };
    const l = land(s, on, [g.part], rng, { by });
    return { scene: s, result: { ...base, damage: { parts: [g.part], dealt: l.dealt }, hp: on.hp, dropped: l.dropped, text: `${miss} Graze: ${g.part.amount} ${g.part.type}. ${l.text}${beamText}` } };
  }

  // Mirror Image (wards.ts): "each time a creature hits you with an attack roll", so once hit is final and before anything a hit spends or rolls
  // (Sneak Attack, Empowered Spell, the once-a-turn dice) and before a hit is held. A duplicate's hit is neither a hit on the creature nor a miss:
  // no damage, no Graze, no Potent Cantrip
  const dup = mirrored(s, by, on, rng);
  if (dup?.left !== undefined) {
    unhid(); // an attack roll was made, and no Sneak Attack paid for a Stealth Attack (board D15)
    return { scene: s, result: { ...base, hit: false, crit: false, mirror: { d6: dup.d6, left: dup.left }, hp: on.hp, dropped: false, text: `Hit: ${total} vs AC ${ac} (${rolled}${why && `; ${why}`}), but${dup.text}${beamText}` } };
  }
  if (dup) beamText += dup.text;
  if (has(on.traits, "multiattack defense") || by.focus || owns(by, "Stunning Strike")) { const t = s.turn ?? turn; t.hitters = [...(t.hitters ?? []), `${by.id}:${on.id}`]; } // (C23b) its later attack rolls against on this turn (Multiattack Defense: strikes.ts); (C25) the hit a Monk's Stunning Strike follows
  const marks = (s.marks ?? []).filter((mk) => mk.by === by.id && mk.on === on.id);
  // Cleave's attack and the off-hand attack add no ability modifier unless it is negative: the first part's dice carry it, so take it back off
  const lose = (input.cleave || (input.offhand && !has(by.traits, "two-weapon fighting"))) && (atk.mod ?? 0) > 0 ? sgn(-atk.mod!) : ""; // Two-Weapon Fighting keeps it
  const bare = /unarmed strike/i.test(atk.name) || (s.lasting ?? []).some((l) => l.on === by.id && l.was); // no weapon: not Divine Favor's. ponytail: a monster's natural attacks still count
  // (C28) a choose mod rides spell attacks too, of the strikeType given when it allows it (Conjure Minor Elementals); a with mod, its weapon's only (Magic Weapon)
  const typed = input.strikeType?.trim().toLowerCase(), extra = bearing(s, by).filter((l) => l.mods?.damage && (!atk.spell || l.mods.damage.choose) && (l.mods.damage.strength ? strong : melee || !l.mods.damage.melee)
    && !(l.mods.damage.weapon && bare) && (!l.mods.with || l.mods.with.toLowerCase() === atk.name.toLowerCase()))
    .map((l) => ({ dice: l.mods!.damage!.dice, type: (typed && l.mods!.damage!.choose?.includes(typed) ? typed : l.mods!.damage!.type) ?? atk.damage[0]!.type, label: l.name })); // Rage, Enlarge, Divine Favor
  const typeTaken = !!typed && bearing(s, by).some((l) => l.mods?.damage?.choose?.includes(typed));
  if (brutal) extra.push({ dice: brutalDice(by), type: atk.damage[0]!.type, label: "Brutal Strike" });
  const strong20 = overwhelm(by, nat, atk.damage[0]!.type); // Overwhelming Strike: a 20 on the d20 (Stroke of Luck's too), a spell attack's as well
  if (strong20.part) extra.push(strong20.part);
  const struck = strikeParts(s, by, atk, turn, { melee, bare, strong, off, type: input.strikeType, taken: typeTaken }); // (C23b) Frenzy, Divine Strike, Primal Strike, Radiant Strikes, Lifedrinker, Basic Poison
  if ("error" in struck) return struck;
  extra.push(...struck);
  // extra dice a creature deals once a turn on a weapon hit (Colossus Slayer: when the target is missing HP)
  const onceKey = (o: { name: string }) => `${by.id}:${o.name}`;
  const rider = atk.spell || bare ? [] : (by.onceDice ?? []).filter((o) => !(turn.once ?? []).includes(onceKey(o)) && (!o.hurtOnly || on.hp < on.maxHp));
  if (rider.length) turn.once = [...(turn.once ?? []), ...rider.map(onceKey)];
  const asked = [...atk.damage.map((p, i) => ({ ...p, dice: i ? p.dice : p.dice + lose, label: atk.name })), ...marks.map((mk) => ({ dice: mk.die, type: mk.type, label: mk.spell })), ...extra,
    ...rider.map((o) => ({ dice: o.dice, type: o.type ?? atk.damage[0]!.type, label: o.name }))]
    .map((p) => ({ ...p, type: transmuteTo ? transmuted(p.type, transmuteTo) : p.type }));
  // Empowered Spell's point is paid now that it hit (a held hit pays when its damage is rolled); the mark's and other extra dice aren't the spell's
  const paid = meta?.late.includes("empowered") ? payMeta(by, "empowered") : "";
  if (meta?.has("empowered")) once("empowered"); // (paid, or freed by Arcane Apotheosis)
  // Great Weapon Fighting: a two-handed weapon's 1s and 2s count as 3
  const great = !atk.spell && !atk.ranged && !!atk.twoHanded && has(by.traits, "great weapon fighting");
  const exprs = asked.map((p, i) => { const e = crit ? doubled(p.dice) : p.dice; return great ? e.replace(/(\d*d\d+)(?!\d|min)/g, "$1min3") : e; });
  let rolls = rollEmpowered(exprs, rng, meta?.has("empowered") ? meta.cha : 0, asked.map((_, i) => i < atk.damage.length));
  // Savage Attacker: once a turn on a weapon hit, the weapon's damage dice rolled twice and the better total used
  let luckyDamage = "";
  if (!atk.spell && !bare && has(by.traits, "savage attacker") && !(turn.savage ?? []).includes(by.id)) {
    turn.savage = [...(turn.savage ?? []), by.id];
    const again = rollEmpowered(exprs.slice(0, atk.damage.length), rng), sum = (xs: { total: number }[]) => xs.reduce((n, x) => n + x.total, 0);
    if (sum(again) > sum(rolls.slice(0, atk.damage.length))) { rolls = [...again, ...rolls.slice(atk.damage.length)]; luckyDamage = ` Savage Attacker: the second roll is better (${sum(again)}).`; }
    else luckyDamage = ` Savage Attacker: the first roll stands (${sum(rolls.slice(0, atk.damage.length))}).`;
  }
  // Heroic Inspiration on a damage die: the lowest of the weapon's dice rolled again
  if (input.heroicDamage) {
    if (!by.heroic) luckyDamage += ` ${by.name} has no Heroic Inspiration.`;
    else {
      const r = rerollLowest(exprs, rolls, rng, atk.damage.length);
      if (r.text) { delete by.heroic; rolls = r.rolls; luckyDamage += ` ${r.text}`; }
      else if (r.declined) luckyDamage += ` Heroic Inspiration can't improve it: the lowest die is at or above its average (kept).`;
    }
  }
  // Sorcerous Burst: each 8 adds another d8, up to the caster's spellcasting modifier
  if (/^sorcerous burst$/i.test(atk.name) && atk.spell) {
    let eights = rolls[0]!.dice.filter((f) => f === 8).length, more = Math.max(0, by.checks?.cha ?? 0), added = 0;
    const shown: number[] = [];
    while (eights > 0 && more > 0) {
      const r = roll("1d8", rng).total;
      eights -= 1; more -= 1; added += r; shown.push(r);
      if (r === 8) eights += 1;
    }
    if (shown.length) rolls = [{ ...rolls[0]!, total: rolls[0]!.total + added, text: `${rolls[0]!.text}; Sorcerous Burst's 8s add ${shown.join(", ")} = ${rolls[0]!.total + added}` }, ...rolls.slice(1)];
  }
  // Reduce: the reduced creature's weapon damage falls by its die, never below 1
  // (C26) Ray of Enfeeblement (weaken): every damage roll of its bearer's, a spell attack's too, with no floor of 1
  for (const l of bearing(s, by).filter((x) => (x.mods?.shrink && !atk.spell) || x.mods?.weaken)) {
    const weak = l.mods!.weaken, less = roll(weak ?? l.mods!.shrink!, rng).total, sum = rolls.reduce((n, x) => n + x.total, 0), cut = Math.min(less, Math.max(0, sum - (weak ? 0 : 1)));
    let left = cut;
    rolls = rolls.map((x) => { const took = Math.min(left, Math.max(0, x.total)); left -= took; return took ? { ...x, total: x.total - took, text: `${x.text}, ${l.name} -${took} = ${x.total - took}` } : x; });
  }
  // Cutting Words on the damage roll: its die now, off the dice once they're all rolled (Sneak Attack's too)
  const dulled = bard && input.cutDamage ? cut(s, bard, rng) : undefined;
  const parts = asked.map((p, i) => ({ ...p, r: rolls[i]! }));
  // Sneak Attack: once per turn (the turn it is made on, an opportunity attack's included), a Finesse or Ranged weapon, Advantage or an ally by
  // the target without Disadvantage; not spent on a blow that drops the target by itself
  // with no turn in the scene at all (a reaction before anyone's turn), one with no actor keeps the count until a turn starts
  let cunning = false; // its Sneak Attack paid the Cunning Strike dice
  const price = wants.reduce((t, k) => t + CUNNING[k]!.cost, 0);
  const qualifies = !!by.sneak && !atk.spell && (atk.finesse || atk.ranged) && (m.mode === "advantage" || (input.ally === true && m.mode !== "disadvantage"));
  const used = s.turn ?? (s.turn = { actor: "" }), type = atk.damage[0]!.type, dfn = armored(s, on), lands = defended(dfn, [{ amount: 100, type }]).amount > 0; // not on an immunity (a probe Resistance can't halve to nothing)
  // against Undead Fortitude a blow that drops it may not keep it down: Sneak Attack raises the save's DC, so it isn't held back
  const fortitude = has(on.traits, "undead fortitude") && !crit && type.trim().toLowerCase() !== "radiant";
  if (qualifies && lands && !(used.sneak ?? []).includes(by.id) && (fortitude || stealth || defended(dfn, parts.map((p) => ({ amount: p.r.total, type: p.type })), false, undefined, pierces(by)).amount - (dulled?.off ?? 0) < on.hp + (on.tempHp ?? 0))) {
    // Cunning Strike: its dice come off before the roll (all of them, when there are just enough). A held hit's lands with it (pending.ts)
    const n = /^\s*(\d+)d6\s*$/.exec(by.sneak!);
    cunning = !!wants.length && !!n && Number(n[1]) >= price;
    const sneak = cunning ? `${Number(n![1]) - price}d6` : by.sneak!;
    if (!sneak.startsWith("0d")) parts.push({ dice: sneak, type, label: "Sneak Attack", r: roll(crit ? doubled(sneak) : sneak, rng) });
    used.sneak = [...(used.sneak ?? []), by.id];
  }
  if (stealth && !cunning) unhid(); // no Stealth Attack after all: the attack ends its Hidden as any does
  if (dulled) {
    let left = dulled.off, said = dulled.text;
    for (const p of parts) {
      const took = Math.min(left, Math.max(0, p.r.total));
      if (!took) continue;
      p.r = { ...p.r, total: p.r.total - took, text: `${p.r.text}${said}: ${p.r.total - took}` };
      left -= took;
      said = "; Cutting Words' rest";
    }
  }
  const dice = parts.map((p) => `${p.label} ${p.r.text} ${p.type}`).join("; ");
  // (C21) Chromatic Orb: "If you roll the same number on two or more of the d8s, the orb leaps to a different target of your choice within 30
  // feet of the target", at most as many leaps as the slot's level, each creature once. The d8s are the spell's own, as rolled (a Critical
  // Hit's too). ponytail: offered at the roll, so also when a reaction then turns a held hit into a miss; not off the caster's turn (a readied
  // Orb's release: the leap lives on the turn)
  if (cast.def?.leaps && !off) {
    const level = lp?.level ?? input.level ?? cast.def.level, left = lp ? lp.left - 1 : level, seen = rolls[0]!.dice;
    if (new Set(seen).size < seen.length && left > 0) {
      turn.leap = { by: by.id, name: atk.name, level, left, hit: [...(lp?.hit ?? []), on.id] };
      beamText += ` ${atk.name} leaps to a different target within 30 ft of ${on.name}: two of its d8s match. Attack again with leap: true on a creature this casting hasn't targeted (no action, no slot; ${left} leap${left === 1 ? "" : "s"} left), or let it go.`;
    }
  }
  const unpaid = wants.length && !cunning ? ` Cunning Strike not applied: it needs this hit's Sneak Attack, with at least the ${price}d6 it costs.` : "";
  const meleeRoll = !atk.ranged && (!atk.spell || !!entry(ATTACK_SPELLS, atk.name)?.melee);
  // (C21) a hit on a creature that can answer it with a reaction the tool knows waits by itself (reactions.ts): hold left out. hold: false
  // lands it (the target declines); hold: true holds it for a reaction of the target's own (a trait the tool can't read)
  const can = input.hold === undefined ? reactionsOf(s, on, { melee: meleeRoll, types: parts.map((p) => p.type) }) : [];
  if (input.hold || can.length) { // what follows the damage (the mastery, Cunning Strike, Brutal Strike, Cleave's offer, a spell's rider) lands with it: pending.ts
    const after = { ...(cunning ? { cunning: wants } : {}), ...(brutal ? { brutal } : {}), ...(input.cleave ? { cleave: true as const } : {}), ...(off ? { off: true as const } : {}) };
    s.pending = { ...(input.flurry && !off ? { flurry: true as const } : {}), ...(input.charged ? { charged: true as const } : {}), ...(aimed ? { prowess: true as const } : {}), ...(input.knockOut ? { knockOut: true } : {}), ...(potent(by, atk, input.level ?? cast.def?.level ?? 0) || cast.def?.miss === "half" ? { potent: atk.damage.length } : {}), ...(melee ? { smitable: true as const } : {}), ...(great ? { great: true as const } : {}), ...(outside ? { outside: true as const } : {}), ...(atk.spell && input.level !== undefined ? { level: input.level } : {}), ...(Object.keys(after).length ? { after } : {}), melee: meleeRoll, near, by: by.id, on: on.id, attack: atk.name, d20: d20s(d), total, ac, crit, parts: parts.map((p) => ({ type: p.type, amount: p.r.total })), dice };
    const waits = can.length ? `${on.name} can answer it with its Reaction: ${can.join(", ")}. Ask its player (or decide for a monster), then call react with that reaction, or with "none" to land the hit as it is.${can.includes("Shield") && (crit || total >= ac + 5) ? ` Shield's +5 would not turn this hit (${crit ? "a Critical Hit" : `${total} vs AC ${ac + 5}`}).` : ""}` : `It waits for ${on.name}'s reaction.`;
    return { scene: s, result: { ...base, pending: true, hp: on.hp, dropped: false,
      text: `${crit ? "Critical hit" : "Hit"}: ${total} vs AC ${ac}${[lk.text.slice(2), h.text.slice(2), bi.text.slice(2), tail.slice(2), why].filter(Boolean).join("; ") && ` (${[lk.text.slice(2), h.text.slice(2), bi.text.slice(2), tail.slice(2), why].filter(Boolean).join("; ")})`}. Damage rolled, not applied yet: ${dice}. ${waits}${unpaid}${strong20.note}${beamText}${luckyDamage}${paid && ` ${paid}.`}` } };
  }
  const l = land(s, on, parts.map((p) => ({ amount: p.r.total, type: p.type })), rng, { crit, knockOut: input.knockOut, by });
  // Fire Shield: a melee attack roll from within 5 ft makes the shield erupt on the attacker
  const retort = (meleeRoll && near ? retaliate(s, by, on, rng) : "") + drain(s, on, l.dealt, parts.map((x) => ({ amount: x.r.total, type: x.type })), atk.lowersMax); // Fire Shield; Life Drain
  if (!off && !outside && /unarmed strike/i.test(atk.name)) turn.unarmed = on.id; // Punch and Grab can follow it
  if (!off && input.flurry) turn.flurried = [...(turn.flurried ?? []), on.id]; // (C23b) Open Hand Technique follows this hit, once
  if (!off && /unarmed strike/i.test(atk.name)) turn.fist = on.id; // Quivering Palm can follow any of them (focus.ts)
  if (!off && melee) turn.lastHit = { ...(great ? { great: true as const } : {}), by: by.id, on: on.id, crit, dealt: l.dealt, ...(l.conc ? { conc: l.conc } : {}), ...(input.knockOut ? { knockOut: true } : {}) }; // a smite can follow it (smite.ts)
  let mastery = followHit(s, by, on, atk, l.dealt, { ...(cunning ? { cunning: wants } : {}), ...(brutal ? { brutal } : {}), ...(input.cleave ? { cleave: true as const } : {}) }, rng) + unpaid + hitRider(s, cast.def, by, on, l.dealt, input.level) + hitRiders(s, by, on, atk, { charged: input.charged, crit }, rng); // (C22) a stat block's riders
  mastery = (!input.cleave && !off ? cleaveOffer(by, on, atk, turn) : undefined) ?? mastery;
  const head = [lk.text.slice(2), h.text.slice(2), bi.text.slice(2), tail.slice(2), why].filter(Boolean).join("; ");
  const text = `${crit ? "Critical hit" : "Hit"}: ${total} vs AC ${ac}${head && ` (${head})`}. Damage: ${dice}. ` +
    `${l.text}${retort}${mastery}${strong20.note}${beamText}${luckyDamage}${paid && ` ${paid}.`}`;
  return { scene: s, result: { ...base, damage: { parts: parts.map((p) => ({ type: p.type, amount: p.r.total })), dealt: l.dealt }, hp: on.hp, dropped: l.dropped, text } };
}
