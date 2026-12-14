// A held hit's landing (attack's hold: a foe's hit on a creature who can still react): as it is, halved (Uncanny Dodge), or against more AC
// (Shield's +5, which turns it into a miss below the new AC, never on a critical hit, and lasts to the start of the target's next turn as an
// effect: lasting.ts). The reaction is spent here, and Shield's slot when the scene has the caster's slots. Rules
// paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0
// (https://creativecommons.org/licenses/by/4.0/legalcode).
import { cleaveOffer, followHit } from "./attack.ts";
import type { AttackResult } from "./attack.ts";
import { spendFocus } from "./focus.ts";
import { ownDc } from "./gear.ts";
import { saveThrow } from "./saves.ts";
import type { Thrown } from "./saves.ts";
import { roll, rollPart } from "./dice.ts";
import type { Rng } from "./dice.ts";
import { cantAct, has } from "./conditions.ts";
import { entry, release, reveal } from "./lasting.ts";
import { find, land, retaliate, drain } from "./scene.ts";
import { classLevel } from "./sheet.ts";
import { castSlot } from "./slots.ts";
import { spendUse, usesOf } from "./uses.ts";
import { ATTACK_SPELLS, hitRider } from "./spells.ts";
import { hitRiders } from "./riders.ts";
import type { Outcome, Scene } from "./types.ts";
import { graze, study } from "./masteries.ts";
import { barredBy } from "./economy.ts";

/** ac: more AC against it; name: the reaction's (Shield), which keeps the AC on the target until the start of its next turn */
export type Reacted = { kind: "none" } | { kind: "halve" } | { kind: "resist"; why: string } | { kind: "reduce"; dice: string; why: string } | { kind: "ac"; ac: number; name?: string; free?: boolean } | { kind: "deflect"; /** the creature the Monk sends a hit it reduced to 0 at, for 1 Focus Point */ redirect?: string };

/** scene.pending's hit, landed after the target's reaction (its damage through land: concentration too), and gone from the scene either way */
export function resolvePending(scene: Scene, react: Reacted, rng: Rng = Math.random): Outcome<AttackResult> {
  const s = structuredClone(scene), p = s.pending;
  if (!p) return { error: "No hit is waiting for a reaction." };
  const by = find(s, p.by), on = find(s, p.on);
  delete s.pending;
  if (!by || !on) return { error: "The held hit's attacker or target is gone from the scene." };
  const base = { attacker: by.name, attack: p.attack, target: on.name, d20: p.d20, total: p.total, ac: p.ac, hit: true, crit: p.crit };
  const barred = react.kind !== "none" ? barredBy(s, on, "reaction") : undefined;
  if (barred !== undefined) return { error: `${on.name} can't take reactions (${barred}): the hit lands as it is (react with reaction "none").` };
  const stuck = react.kind !== "none" ? cantAct(on) : undefined;
  if (stuck) return { error: `${on.name} is ${stuck[0]!.toUpperCase()}${stuck.slice(1)}: it can't take a reaction (the hit lands as it is: react with reaction "none").` };
  if (react.kind !== "none" && on.reacted) return { error: `${on.name} has used its reaction this round: the hit lands as it is (kind: none).` };
  if (react.kind !== "none") on.reacted = true; // Shield, Uncanny Dodge: its reaction
  // a named reaction (Shield) already up was in the held hit's AC: it adds nothing again
  const up = react.kind === "ac" && !!react.name && (s.lasting ?? []).some((l) => l.on === on.id && l.name === react.name), plus = react.kind === "ac" && !up ? react.ac : 0;
  const rage = react.kind === "ac" && react.name ? (s.lasting ?? []).find((l) => l.on === on.id && l.noSpells) : undefined;
  if (rage && /^shield$/i.test((react as { name: string }).name.trim())) return { error: `${on.name} is in a ${rage.name}: it can't cast Shield.` };
  if (on.untrained && react.kind === "ac" && !up && /^shield$/i.test(react.name?.trim() ?? "")) return { error: `${on.name} wears armor without training: it can't cast Shield.` };
  // Shield is a level 1 spell: its slot is spent when the scene has the caster's (the lowest it has left)
  let shown = "";
  if (react.kind === "ac" && /^shield$/i.test(react.name?.trim() ?? "") && !up && !react.free && (on.slots || usesOf(on, "Shield"))) {
    // its own uses (an innate or item's Shield listed in uses), else the lowest slot it has left
    const own = usesOf(on, "Shield"), lowest = own && (own.left > 0 || !on.slots) ? own.level ?? 1 : on.slots?.filter((x) => x.left > 0).sort((a, b) => a.level - b.level)[0]?.level;
    if (lowest === undefined) return { error: `${on.name} has no spell slot left for Shield: the hit lands as it is (react with reaction "none").` };
    const slot = castSlot(s, on, "Shield", lowest, rng, false, 1);
    if ("error" in slot) return slot;
    shown = slot.text;
  }
  if (react.kind === "ac" && react.name && !up) {
    s.lasting = [...(s.lasting ?? []), { name: react.name, by: on.id, on: on.id, mods: { ac: react.ac }, left: 0 }];
    shown += reveal(s, on); // a spell cast (Shield) ends the caster's Invisibility
  }
  // (C21) a hit turned into a miss ends a Stealth Attack's Hidden after all, as any attack roll does
  const unhid = () => (p.after?.cunning?.includes("stealth") ? reveal(s, by) : "");
  // a hit Peerless Aim made stays one whatever the AC. ponytail: an ordinary held hit that Shield or Parry turns into a miss can't be answered
  // with Peerless Aim afterwards (it is asked on the attack call); a prowess input on react would
  const sure = p.crit || !!p.prowess;
  if (react.kind === "ac" && p.prowess) shown += ` Peerless Aim: still a hit, whatever the AC.`;
  if (react.kind === "ac" && !sure && p.total < p.ac + plus && p.potent) {
    const parts = p.parts.slice(0, p.potent), l = land(s, on, parts, rng, { halve: true, by });
    return { scene: s, result: { ...base, ac: p.ac + plus, hit: false, damage: { parts, dealt: l.dealt }, hp: on.hp, dropped: l.dropped, text: `With +${plus} AC: ${p.total} vs AC ${p.ac + plus}, a miss.${shown} ${entry(ATTACK_SPELLS, p.attack)?.miss ? `${p.attack}'s splash` : "Potent Cantrip"}, half: ${l.text}${study(s, by, on)}${unhid()}` } };
  }
  if (react.kind === "ac" && !sure && p.total < p.ac + plus) {
    // (C21 review) Graze is a miss's: "If your attack roll with this weapon misses a creature, you can deal damage to that creature equal to
    // the ability modifier you used to make the attack roll", whatever made it a miss
    const missed = `With +${plus} AC: ${p.total} vs AC ${p.ac + plus}, a miss.${shown}${study(s, by, on)}${unhid()}`, weapon = by.attacks?.find((x) => x.name === p.attack);
    const g = weapon && !weapon.spell ? graze(weapon) : { note: "" };
    if (!g.part) return { scene: s, result: { ...base, ac: p.ac + plus, hit: false, hp: on.hp, dropped: false, text: `${missed}${g.note}` } };
    const l = land(s, on, [g.part], rng, { by });
    return { scene: s, result: { ...base, ac: p.ac + plus, hit: false, damage: { parts: [g.part], dealt: l.dealt }, hp: on.hp, dropped: l.dropped, text: `${missed} Graze: ${g.part.amount} ${g.part.type}. ${l.text}` } };
  }
  let reduced = "";
  // a reaction that takes dice off the damage (Stone's Endurance, a stat block's own)
  let cut0 = p.parts;
  if (react.kind === "reduce") {
    let r: { total: number; text: string };
    try { r = rollPart(react.dice, rng); }
    catch (e) { return { error: `${(e as Error).message}: reduce is dice or a number ("1d12+3", "6").` }; }
    let left = Math.max(0, r.total);
    cut0 = p.parts.map((x) => { const took = Math.min(left, x.amount); left -= took; return { ...x, amount: x.amount - took }; });
    reduced = `${react.why}: ${r.text} off the damage. `;
  }
  // Deflect Attacks (a Monk's reaction): 1d10 + DEX modifier + Monk level off the hit's damage (Bludgeoning, Piercing and Slashing; any type from level 13)
  let parts = cut0, deflected = reduced, sent = "";
  if (react.kind === "deflect") {
    // (C21) the redirect: "If you reduce the damage to 0, you can expend 1 Focus Point to redirect some of the attack's force" at a creature,
    // which makes a Dexterity save (DC 8 + the Monk's Wisdom modifier + Proficiency Bonus) or takes two rolls of the Martial Arts die + the
    // Monk's Dexterity modifier, of the attack's damage type. Refused before any die when it couldn't be paid or rolled.
    // ponytail: that the creature is within 5 ft (a melee attack) or 60 ft and out of Total Cover (a ranged one) is the app's
    const to = react.redirect === undefined ? undefined : find(s, react.redirect);
    if (react.redirect !== undefined) {
      if (!to) return { error: `No combatant "${react.redirect}" (redirect).` };
      if (to === on) return { error: `${on.name} redirects the attack at another creature, not itself.` };
      if (to.dead || to.hp <= 0) return { error: `${to.name} is ${to.dead ? "dead" : "at 0 HP"}: redirect names a creature still up.` };
      if (on.focus && on.focus.left < 1) return { error: `${on.name} has no Focus Point left to redirect the attack with: react with Deflect Attacks and no redirect.` };
      const dc = ownDc(on, "wis", "Deflect Attacks' redirect");
      if (typeof dc === "object") return dc;
    }
    if (!has(on.traits, "deflect attacks")) return { error: `${on.name} has no Deflect Attacks (the trait).` };
    const monk = classLevel(on, "monk"); // (C28) its Monk level, not its character level
    if (monk === undefined || on.checks?.dex === undefined) return { error: `Deflect Attacks adds ${on.name}'s Monk level and DEX modifier: it has no ${monk === undefined ? (on.levels ? "monk entry in levels" : "level") : "DEX (checks.dex)"} in the scene.` };
    // the attack qualifies when its damage includes Bludgeoning, Piercing or Slashing (any type from level 13: Deflect Energy); the cut is off its total
    if (monk < 13 && !p.parts.some((x) => ["bludgeoning", "piercing", "slashing"].includes(x.type.trim().toLowerCase()))) return { error: `Deflect Attacks needs an attack whose damage includes Bludgeoning, Piercing or Slashing (any damage from level 13): this one's is ${p.parts.map((x) => x.type).join(", ")}.` };
    const d = roll("1d10", rng), cut = d.total + on.checks.dex + monk;
    let left = cut;
    parts = p.parts.map((x) => {
      const took = Math.min(left, x.amount);
      left -= took;
      return { ...x, amount: x.amount - took };
    });
    const none = parts.every((x) => x.amount === 0);
    deflected = `Deflect Attacks: ${d.text} + DEX ${on.checks.dex} + level ${monk} = ${cut} off${none ? `: no damage gets through${to ? "" : " (the Monk may spend 1 Focus Point to redirect it at another creature: react's redirect, asked with the reaction)"}` : ""}. `;
    if (to && !none) sent = ` The damage isn't reduced to 0: no redirect, and no Focus Point spent.`;
    else if (to) {
      const paid = on.focus ? spendFocus(on, "redirect") : { text: "(No Focus Points in the scene: the app spends the point.)" }, dc = ownDc(on, "wis", "Deflect Attacks") as number;
      const t = saveThrow(s, to, "dex", dc, rng) as Thrown, die = monk >= 17 ? 12 : monk >= 11 ? 10 : monk >= 5 ? 8 : 6, type = p.parts[0]?.type ?? "bludgeoning";
      sent = ` Redirected at ${to.name}: ${t.text}.`;
      if (!t.saved) {
        const r = rollPart(`2d${die}${on.checks.dex < 0 ? on.checks.dex : `+${on.checks.dex}`}`, rng), hit = land(s, to, [{ amount: Math.max(0, r.total), type }], rng, { by: on });
        sent += ` ${r.text} ${type}. ${hit.text}`;
      }
      sent += ` ${"text" in paid ? paid.text : ""}`;
    }
  }
  // a reaction's Resistance (Superior Hunter's Defense) is Resistance: it counts once with the target's own
  const guard = react.kind === "resist" ? { name: react.why, by: on.id, on: on.id, mods: { resist: parts.map((x) => x.type.trim().toLowerCase()) } } : undefined;
  if (guard) { s.lasting = [...(s.lasting ?? []), guard]; deflected = `${react.kind === "resist" ? react.why : ""}: Resistance to this damage. `; }
  const l = land(s, on, parts, rng, { halve: react.kind === "halve", crit: p.crit, knockOut: p.knockOut, by });
  // (C21) what an unheld hit does once its damage lands: Brutal Strike, the weapon's mastery, the Cunning Strikes, Cleave's offer; then a spell's rider
  const atk = by.attacks?.find((x) => x.name === p.attack), a = p.after ?? {};
  let follow = atk ? followHit(s, by, on, atk.spell ? { ...atk, mastery: undefined } : atk, l.dealt, a, rng) : "";
  if (atk && !atk.spell && !a.cleave && !a.off && s.turn?.actor === by.id) follow += cleaveOffer(by, on, atk, s.turn) ?? "";
  const rider = follow + hitRider(s, entry(ATTACK_SPELLS, p.attack), by, on, l.dealt, p.level) + hitRiders(s, by, on, atk, { charged: p.charged, crit: p.crit }, rng); // a spell's (Chill Touch), a stat block's (C22, riders.ts)
  if (guard) { s.lasting = (s.lasting ?? []).filter((x) => x !== guard); if (!s.lasting.length) delete s.lasting; }
  // (C27 review, playtest seed 532287) the attacker dropped by its own redirected hit holds nothing its rider just gave it (a Bite's grapple)
  if (by.hp <= 0 || by.dead) sent += release(s, by);
  // the attacker's own turn's hit, landed: a smite or Punch and Grab follows it as it would an unheld one
  if (s.turn?.actor === by.id) {
    if (p.flurry) s.turn.flurried = [...(s.turn.flurried ?? []), on.id]; // (C23b) Open Hand Technique follows a held Flurry hit too
    if (/unarmed strike/i.test(p.attack)) s.turn.fist = on.id; // Quivering Palm can follow it (focus.ts)
    if (p.smitable) s.turn.lastHit = { ...(p.great ? { great: true as const } : {}), by: by.id, on: on.id, crit: p.crit, dealt: l.dealt, ...(l.conc ? { conc: l.conc } : {}), ...(p.knockOut ? { knockOut: true } : {}) };
    if (!p.outside && /unarmed strike/i.test(p.attack)) s.turn.unarmed = on.id;
  }
  const retort = (p.melee && p.near ? retaliate(s, by, on, rng) : "") + drain(s, on, l.dealt, parts, by.attacks?.find((x) => x.name === p.attack)?.lowersMax); // Fire Shield; Life Drain
  return { scene: s, result: { ...base, damage: { parts, dealt: l.dealt }, hp: on.hp, dropped: l.dropped, text: `${deflected}${react.kind === "halve" ? "Halved, it lands" : "It lands"}: ${p.dice}. ${l.text}${rider}${retort}${shown}${sent}` } };
}

/** what a reaction takes off the damage: positive dice or a number */
const REDUCE = /^([1-9]\d?d\d{1,3}|[1-9]\d{0,2})(\+\d{1,3})?$/;

/** react's reaction: what the tool offers, by name */
export interface ReactionInput { /** a trait's own reaction: dice or a number off the damage, or Resistance to it */ reduce?: string; resist?: boolean; reaction: string; /** Parry's bonus to AC, from the stat block */ ac?: number; free?: boolean; /** Deflect Attacks: the creature a hit reduced to 0 is sent at, for 1 Focus Point */ redirect?: string }

/** the waiting hit's reaction by name: none, Shield (+5 AC), Uncanny Dodge (half the damage), Deflect Attacks, Parry (ac more AC against a melee hit).
 * Uncanny Dodge, Deflect Attacks and Parry need the trait on the target. ponytail: that the target can see the attacker (Uncanny Dodge) and holds
 * a weapon (Parry) is the app's; Shield's trigger is the held hit itself */
export function resolveReaction(scene: Scene, input: ReactionInput, rng: Rng = Math.random): Outcome<AttackResult> {
  const p = scene.pending;
  if (!p) return { error: "No hit is waiting for a reaction." };
  const on = find(scene, p.on), name = input.reaction.trim().toLowerCase().replace(/’/g, "'");
  if (!on) return { error: "The held hit's target is gone from the scene." };
  const traits = on.traits?.map((t) => t.replace(/’/g, "'"));
  const need = (trait: string) => (has(traits, trait) ? undefined : { error: `${on.name} has no ${input.reaction.trim()} (the trait): leave it out of its traits and the reaction isn't its. Reactions it can take: none${has(on.traits, "uncanny dodge") ? ", Uncanny Dodge" : ""}${has(on.traits, "deflect attacks") ? ", Deflect Attacks" : ""}${has(on.traits, "parry") ? ", Parry" : ""}, Shield.` });
  // a reaction listed in uses (Stone's Endurance's per Long Rest, a stat block's X/Day) spends one
  const paid = (react: Reacted) => {
    const spent = structuredClone(scene), who = find(spent, p.on)!, use = input.free ? { text: "" } : spendUse(who, input.reaction.trim().replace(/’/g, "'"));
    if ("error" in use) return use;
    const out = resolvePending(spent, react, rng);
    return "error" in out ? out : { ...out, result: { ...out.result, text: `${out.result.text}${use.text}` } };
  };
  if (input.redirect !== undefined && name !== "deflect attacks") return { error: "redirect is Deflect Attacks': the creature a Monk sends a hit it reduced to 0 at." };
  switch (name) {
    case "none": return resolvePending(scene, { kind: "none" }, rng);
    case "shield":
      if ((scene.lasting ?? []).some((l) => l.on === on.id && l.name === "Shield")) return { error: `${on.name} has Shield up already: its AC is in this hit (react none lands it, or Uncanny Dodge and the rest).` };
      // (C25) Shield is a spell: a creature that casts it has slots, the trait (an innate one) or a "Shield" entry in uses
      if (!input.free && !on.slots && !has(traits, "shield") && !usesOf(on, "Shield")) return { error: `${on.name} has no Shield: nothing on its sheet casts it (slots, the trait "Shield", or a "Shield" entry in uses). The hit lands as it is: react with reaction "none".` };
      return resolvePending(scene, { kind: "ac", ac: 5, name: "Shield", ...(input.free ? { free: true } : {}) }, rng);
    case "uncanny dodge": return need("uncanny dodge") ?? resolvePending(scene, { kind: "halve" }, rng);
    case "deflect attacks": return resolvePending(scene, { kind: "deflect", ...(input.redirect !== undefined ? { redirect: input.redirect } : {}) }, rng);
    case "parry": {
      const missing = need("parry");
      if (missing) return missing;
      if (!p.melee) return { error: "Parry answers a melee attack roll: this hit isn't one." };
      if (!Number.isInteger(input.ac) || input.ac! < 1 || input.ac! > 9) return { error: "Parry adds its stat block's bonus to AC: give ac (2 for a Bandit, 4 for an Erinyes)." };
      return resolvePending(scene, { kind: "ac", ac: input.ac! }, rng); // for this hit only: no lasting effect
    }
    case "stone's endurance": case "superior hunter's defense": {
      const missing = need(name);
      if (missing) return missing;
      if (name === "stone's endurance" && on.checks?.con === undefined) return { error: `Stone's Endurance adds ${on.name}'s CON modifier: it has no checks.con.` };
      const con = on.checks?.con ?? 0;
      return paid(name === "stone's endurance" ? { kind: "reduce", dice: `1d12${con < 0 ? con : `+${con}`}`, why: "Stone's Endurance" } : { kind: "resist", why: "Superior Hunter's Defense" });
    }
    default: {
      // any reaction the target's stat block or sheet has: its trait by name, and what it does
      if (!has(traits, name)) return { error: `${input.reaction.trim().slice(0, 30)} isn't a reaction this tool knows (none, Shield, Uncanny Dodge, Deflect Attacks, Parry, Stone's Endurance, Superior Hunter's Defense), nor one of ${on.name}'s traits.` };
      const given = [input.ac !== undefined, input.reduce !== undefined, !!input.resist].filter(Boolean).length;
      if (given !== 1) return { error: `Say what ${input.reaction.trim()} does to this hit, one of: ac (a bonus to AC), reduce (dice or a number off the damage) or resist (half).` };
      if (input.reduce !== undefined && !REDUCE.test(input.reduce.replace(/\s+/g, ""))) return { error: `"${input.reduce.slice(0, 20)}" isn't what a reaction takes off: positive dice or a number ("1d8+3", "6").` };
      return paid(input.ac !== undefined ? { kind: "ac", ac: input.ac } : input.reduce !== undefined ? { kind: "reduce", dice: input.reduce.replace(/\s+/g, ""), why: input.reaction.trim() } : { kind: "resist", why: input.reaction.trim() });
    }
  }
}
