// One attack roll, resolved whole: to-hit, then (only on a hit) its damage and its riders, applied to the target, with the weapon's mastery
// (masteries.ts). The model never adds dice, decides a hit or applies damage, so a missed Eldritch Blast beam can't deal damage. Ported from
// obvious_mimic_runner src/play/resolve.ts' attack path. Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC
// (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
import { doubled, roll } from "./dice.ts";
import type { Rng } from "./dice.ts";
import { hurt } from "./defenses.ts";
import { conditionSources } from "./conditions.ts";
import { graze, onHit, rollMode } from "./masteries.ts";
import type { Asked } from "./masteries.ts";
import { applyDamage, beginTurn, find, names } from "./scene.ts";
import type { Combatant, Outcome, Scene, Turn } from "./types.ts";

/** mode: from everything but Vex and Sap (the tool adds those). cleave: Cleave's extra attack, after a hit with a Cleave weapon this turn.
 * reaction: an opportunity attack or another attack off the attacker's turn, which starts no turn (a turn the app tracks knows it anyway).
 * d20: the attacker's own d20 faces, when a player rolls for their character (two with Advantage or Disadvantage); else the Rng rolls.
 * offhand: the Light property's extra attack (two-weapon fighting), its damage without a positive ability modifier (the app leaves it off
 * for a character with the Two-Weapon Fighting style). ponytail: no Bonus Action or Light check; the action-economy slice adds them.
 * ally: an ally of the attacker (not Incapacitated) is within 5 ft of the target, for Sneak Attack (the app knows the positions, or asks).
 * hold: on a hit, roll the damage but leave it on scene.pending for the target's reaction (Shield, Uncanny Dodge: pending.ts) */
export interface AttackInput { attacker: string; attack: string; target: string; mode?: Asked; cleave?: boolean; reaction?: boolean; d20?: number[]; offhand?: boolean; ally?: boolean; hold?: boolean }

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
  hp: number;
  dropped: boolean;
  text: string;
}

const sgn = (n: number) => (n < 0 ? `${n}` : `+${n}`);
const flat = /^\s*[+-]?\d+\s*$/;

/** a damage part's roll: dice through roll, a bare number ("1": an Unarmed Strike with STR 10) as itself */
const rollPart = (dice: string, rng: Rng) => (flat.test(dice) ? { total: Number(dice), text: dice.trim() } : roll(dice, rng));

/** parts through on's defenses, merged by type (Resistance halves a type's total, not each part of it: 3 fire + 3 fire resisted is 3); halve:
 * the whole halved first (Uncanny Dodge) */
const defended = (on: Combatant, parts: { amount: number; type: string }[], halve = false) => {
  const byType = new Map<string, number>();
  for (const p of parts) byType.set(p.type.toLowerCase(), (byType.get(p.type.toLowerCase()) ?? 0) + p.amount);
  return hurt([...byType].map(([type, amount]) => ({ amount, type })), on, halve);
};

/** parts onto on: through its defenses (defended), onto its HP (mutates on). text: what landed, its HP, and the marks that can move off it
 * once it drops */
export function land(s: Scene, on: Combatant, parts: { amount: number; type: string }[], halve = false) {
  const h = defended(on, parts, halve), { dropped } = applyDamage(on, h.amount);
  const moves = dropped ? (s.marks ?? []).filter((m) => m.on === on.id).map((m) => ` ${m.spell} can move to another creature (a Bonus Action).`).join("") : "";
  return { dealt: h.amount, dropped, text: `${h.amount} dealt${h.note}. ${on.name} ${on.hp}/${on.maxHp} HP${dropped ? ", down" : ""}.${moves}` };
}

/** attacker's attack (by name) on target. A natural 20 hits and doubles every damage part's dice; a natural 1 misses; else total >= AC hits.
 * The attacker's Hex or Hunter's Mark on the target adds its die to each hit. A beam attack (Eldritch Blast) counts its beams per turn. */
export function resolveAttack(scene: Scene, input: AttackInput, rng: Rng = Math.random): Outcome<AttackResult> {
  const s = structuredClone(scene), by = find(s, input.attacker), on = find(s, input.target);
  if (!by) return { error: `No combatant "${input.attacker}". In the scene: ${names(s)}.` };
  if (!on) return { error: `No combatant "${input.target}". In the scene: ${names(s)}.` };
  const found = by.attacks?.find((a) => a.name.toLowerCase() === input.attack.trim().toLowerCase());
  if (!found) return { error: `${by.name} has no attack "${input.attack}". Its attacks: ${by.attacks?.map((a) => a.name).join(", ") || "none"}.` };
  // a dying creature (a PC, an ally making death saves) can be attacked: the app counts the failures, the conditions make it Advantage and a crit
  if (on.hp <= 0 && !on.dying) return { error: `${on.name} is at 0 HP: choose another target.` };
  const cond = conditionSources(by, on, found.ranged === true); // the conditions (conditions.ts): a melee attack is within 5 ft
  if (cond.refuse) return { error: cond.refuse };
  const atk = found.spell ? { ...found, mastery: undefined } : found; // a mastery is a weapon's: never Graze on a missed beam

  // off-turn (an opportunity attack): during another's turn the app tracks (startTurn), or with reaction during one it doesn't. It starts no turn
  const off = s.turn?.actor !== by.id && (!!s.turn?.tracked || !!input.reaction);
  if (!off && s.turn?.actor !== by.id) beginTurn(s, by.id);
  // ponytail: off-turn there's no Cleave and no beam attack (War Caster's spell would be one); its scratch turn keeps the actor's turn untouched
  if (off && (atk.beams ?? 1) > 1) return { error: `${atk.name} can't be made off ${by.name}'s turn.` };
  const turn: Turn = off ? { actor: by.id } : s.turn!;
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
    const used = turn.beams?.[atk.name] ?? 0, of = atk.beams!;
    if (used >= of) return { error: `No beams left this turn (${atk.name}: ${used} of ${of} used).` };
    turn.beams = { ...turn.beams, [atk.name]: used + 1 };
    beam = { n: used + 1, of };
  }

  const m = rollMode(s, by.id, on.id, input.mode, cond), exh = Math.max(0, Math.min(6, by.exhaustion ?? 0));
  const why = [m.note, exh && `Exhaustion ${exh}: -${2 * exh}`].filter(Boolean).join("; ");
  if (input.d20) {
    const bad = input.d20.find((f) => !Number.isInteger(f) || f < 1 || f > 20), need = m.mode === "normal" ? 1 : 2;
    if (bad !== undefined) return { error: `A d20 shows 1 to 20, not ${bad}.` };
    if (input.d20.length !== need) return { error: need === 1 ? `${by.name}'s attack roll is a straight roll (no Advantage or Disadvantage): one d20, not ${input.d20.length}.`
      : `${by.name}'s attack roll has ${m.mode === "advantage" ? "Advantage" : "Disadvantage"}${m.note && ` (${m.note})`}: it takes two d20s, the player's both.` };
  }
  const faces = input.d20 && [...input.d20], d20rng: Rng = faces ? () => (faces.shift()! - 0.5) / 20 : rng; // the player's faces, in the order rolled
  const d = roll(`1d20${sgn(atk.toHit - 2 * exh)}${m.mode === "advantage" ? " adv" : m.mode === "disadvantage" ? " dis" : ""}`, d20rng);
  const nat = d.kept[0]!, hit = nat === 20 || (nat !== 1 && d.total >= on.ac), crit = nat === 20 || (hit && cond.crit);
  const beamText = beam ? ` Beam ${beam.n} of ${beam.of}.` : "";
  const base = { attacker: by.name, attack: atk.name, target: on.name, d20: d.dice, total: d.total, ac: on.ac, hit, crit, beam };
  if (!hit) {
    const g = graze(atk), miss = `Miss: ${d.total} vs AC ${on.ac} (${d.text}${why && `; ${why}`}).`;
    if (!g.part) return { scene: s, result: { ...base, hp: on.hp, dropped: false, text: `${miss}${g.note}${beamText}` } };
    const l = land(s, on, [g.part]);
    return { scene: s, result: { ...base, damage: { parts: [g.part], dealt: l.dealt }, hp: on.hp, dropped: l.dropped, text: `${miss} Graze: ${g.part.amount} ${g.part.type}. ${l.text}${beamText}` } };
  }

  const marks = (s.marks ?? []).filter((mk) => mk.by === by.id && mk.on === on.id);
  // Cleave's attack and the off-hand attack add no ability modifier unless it is negative: the first part's dice carry it, so take it back off
  const lose = (input.cleave || input.offhand) && (atk.mod ?? 0) > 0 ? sgn(-atk.mod!) : "";
  const parts = [...atk.damage.map((p, i) => ({ ...p, dice: i ? p.dice : p.dice + lose, label: atk.name })), ...marks.map((mk) => ({ dice: mk.die, type: mk.type, label: mk.spell }))]
    .map((p) => ({ ...p, r: rollPart(crit ? doubled(p.dice) : p.dice, rng) }));
  // Sneak Attack: once per turn (the turn it is made on, an opportunity attack's included), a Finesse or Ranged weapon, Advantage or an ally by
  // the target without Disadvantage; not spent on a blow that drops the target by itself. ponytail: no Cunning Strike
  // with no turn in the scene at all (a reaction before anyone's turn), one with no actor keeps the count until a turn starts
  const qualifies = !!by.sneak && !atk.spell && (atk.finesse || atk.ranged) && (m.mode === "advantage" || (input.ally === true && m.mode !== "disadvantage"));
  const used = s.turn ?? (s.turn = { actor: "" }), type = atk.damage[0]!.type, lands = defended(on, [{ amount: 1, type }]).amount > 0; // not on an immunity
  if (qualifies && lands && !(used.sneak ?? []).includes(by.id) && defended(on, parts.map((p) => ({ amount: p.r.total, type: p.type }))).amount < on.hp + (on.tempHp ?? 0)) {
    parts.push({ dice: by.sneak!, type, label: "Sneak Attack", r: roll(crit ? doubled(by.sneak!) : by.sneak!, rng) });
    used.sneak = [...(used.sneak ?? []), by.id];
  }
  const dice = parts.map((p) => `${p.label} ${p.r.text} ${p.type}`).join("; ");
  if (input.hold) { // ponytail: no mastery, Cleave or smite on a held hit (a foe's, on a PC who can react)
    s.pending = { by: by.id, on: on.id, attack: atk.name, d20: d.dice, total: d.total, ac: on.ac, crit, parts: parts.map((p) => ({ type: p.type, amount: p.r.total })), dice };
    return { scene: s, result: { ...base, pending: true, hp: on.hp, dropped: false,
      text: `${crit ? "Critical hit" : "Hit"}: ${d.total} vs AC ${on.ac}${why && ` (${why})`}. Damage rolled, not applied yet: ${dice}. It waits for ${on.name}'s reaction.${beamText}` } };
  }
  const l = land(s, on, parts.map((p) => ({ amount: p.r.total, type: p.type })));
  if (!off && !atk.spell && !atk.ranged) turn.lastHit = { by: by.id, on: on.id, crit, dealt: l.dealt }; // a smite can follow it (smite.ts)
  let mastery = input.cleave ? "" : onHit(s, by, on, atk, l.dealt, rng);
  if (atk.mastery === "Cleave" && !input.cleave && !off && turn.cleave !== "used") {
    if (atk.mod === undefined) mastery = ` Cleave not applied: ${atk.name} has no mod in the scene.`;
    else {
      turn.cleave = { from: [...(turn.cleave?.attack === atk.name ? turn.cleave.from : []), on.id], attack: atk.name }; // Extra Attack's hits each count
      mastery = ` Cleave: ${by.name} can make one more ${atk.name} attack roll on a second creature within 5 ft of ${on.name} (attack with cleave: true).`;
    }
  }
  const text = `${crit ? "Critical hit" : "Hit"}: ${d.total} vs AC ${on.ac}${why && ` (${why})`}. Damage: ${dice}. ` +
    `${l.text}${mastery}${beamText}`;
  return { scene: s, result: { ...base, damage: { parts: parts.map((p) => ({ type: p.type, amount: p.r.total })), dealt: l.dealt }, hp: on.hp, dropped: l.dropped, text } };
}
