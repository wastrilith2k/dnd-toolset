// One attack roll, resolved whole: to-hit, then (only on a hit) its damage and its riders, applied to the target. The model never adds dice,
// decides a hit or applies damage, so a missed Eldritch Blast beam can't deal damage. Ported from obvious_mimic_runner src/play/resolve.ts'
// attack path. Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd),
// licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
import { doubled, roll } from "./dice.ts";
import type { Rng } from "./dice.ts";
import { hurt } from "./defenses.ts";
import { applyDamage, find, names } from "./scene.ts";
import type { Mode, Outcome, Scene } from "./types.ts";

export interface AttackInput { attacker: string; attack: string; target: string; mode?: Mode }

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
  /** on a hit: each part as rolled, and what landed after the target's defenses */
  damage?: { parts: { type: string; amount: number }[]; dealt: number };
  hp: number;
  dropped: boolean;
  text: string;
}

const sgn = (n: number) => (n < 0 ? `${n}` : `+${n}`);
const flat = /^\s*[+-]?\d+\s*$/;

/** a damage part's roll: dice through roll, a bare number ("1": an Unarmed Strike with STR 10) as itself */
const rollPart = (dice: string, rng: Rng) => (flat.test(dice) ? { total: Number(dice), text: dice.trim() } : roll(dice, rng));

/** attacker's attack (by name) on target. A natural 20 hits and doubles every damage part's dice; a natural 1 misses; else total >= AC hits.
 * The attacker's Hex or Hunter's Mark on the target adds its die to each hit. A beam attack (Eldritch Blast) counts its beams per turn. */
export function resolveAttack(scene: Scene, input: AttackInput, rng: Rng = Math.random): Outcome<AttackResult> {
  const s = structuredClone(scene), by = find(s, input.attacker), on = find(s, input.target);
  if (!by) return { error: `No combatant "${input.attacker}". In the scene: ${names(s)}.` };
  if (!on) return { error: `No combatant "${input.target}". In the scene: ${names(s)}.` };
  const atk = by.attacks?.find((a) => a.name.toLowerCase() === input.attack.trim().toLowerCase());
  if (!atk) return { error: `${by.name} has no attack "${input.attack}". Its attacks: ${by.attacks?.map((a) => a.name).join(", ") || "none"}.` };
  // ponytail: refused for everyone; a foe's attack on a PC at 0 HP (a death save failure, a crit within 5 ft) comes with the death-save slice
  if (on.hp <= 0) return { error: `${on.name} is at 0 HP: choose another target.` };

  if (s.turn?.actor !== by.id) s.turn = { actor: by.id };
  let beam: AttackResult["beam"];
  if ((atk.beams ?? 1) > 1) {
    const used = s.turn.beams?.[atk.name] ?? 0, of = atk.beams!;
    if (used >= of) return { error: `No beams left this turn (${atk.name}: ${used} of ${of} used).` };
    s.turn.beams = { ...s.turn.beams, [atk.name]: used + 1 };
    beam = { n: used + 1, of };
  }

  const d = roll(`1d20${sgn(atk.toHit)}${input.mode === "advantage" ? " adv" : input.mode === "disadvantage" ? " dis" : ""}`, rng);
  const nat = d.kept[0]!, crit = nat === 20, hit = crit || (nat !== 1 && d.total >= on.ac);
  const beamText = beam ? ` Beam ${beam.n} of ${beam.of}.` : "";
  const base = { attacker: by.name, attack: atk.name, target: on.name, d20: d.dice, total: d.total, ac: on.ac, hit, crit, beam };
  if (!hit) return { scene: s, result: { ...base, hp: on.hp, dropped: false, text: `Miss: ${d.total} vs AC ${on.ac} (${d.text}).${beamText}` } };

  const marks = (s.marks ?? []).filter((m) => m.by === by.id && m.on === on.id);
  const parts = [...atk.damage.map((p) => ({ ...p, label: atk.name })), ...marks.map((m) => ({ dice: m.die, type: m.type, label: m.spell }))]
    .map((p) => ({ ...p, r: rollPart(crit ? doubled(p.dice) : p.dice, rng) }));
  const byType = new Map<string, number>(); // Resistance halves a type's total, not each part of it (3 fire + 3 fire resisted is 3)
  for (const p of parts) byType.set(p.type.toLowerCase(), (byType.get(p.type.toLowerCase()) ?? 0) + p.r.total);
  const h = hurt([...byType].map(([type, amount]) => ({ amount, type })), on), { dropped } = applyDamage(on, h.amount);
  const moves = dropped ? (s.marks ?? []).filter((m) => m.on === on.id).map((m) => ` ${m.spell} can move to another creature (a Bonus Action).`).join("") : "";
  const text = `${crit ? "Critical hit" : "Hit"}: ${d.total} vs AC ${on.ac}. Damage: ${parts.map((p) => `${p.label} ${p.r.text} ${p.type}`).join("; ")}. ` +
    `${h.amount} dealt${h.note}. ${on.name} ${on.hp}/${on.maxHp} HP${dropped ? ", down" : ""}.${moves}${beamText}`;
  return { scene: s, result: { ...base, damage: { parts: parts.map((p) => ({ type: p.type, amount: p.r.total })), dealt: h.amount }, hp: on.hp, dropped, text } };
}
