// A held hit's landing (attack's hold: a foe's hit on a creature who can still react): as it is, halved (Uncanny Dodge), or against more AC
// (Shield's +5, which turns it into a miss below the new AC, never on a critical hit). The app spends the reaction and the slot. Rules
// paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0
// (https://creativecommons.org/licenses/by/4.0/legalcode).
import { land } from "./attack.ts";
import type { AttackResult } from "./attack.ts";
import { find } from "./scene.ts";
import type { Outcome, Scene } from "./types.ts";

export type Reacted = { kind: "none" } | { kind: "halve" } | { kind: "ac"; ac: number };

/** scene.pending's hit, landed after the target's reaction, and gone from the scene either way */
export function resolvePending(scene: Scene, react: Reacted): Outcome<AttackResult> {
  const s = structuredClone(scene), p = s.pending;
  if (!p) return { error: "No hit is waiting for a reaction." };
  const by = find(s, p.by), on = find(s, p.on);
  delete s.pending;
  if (!by || !on) return { error: "The held hit's attacker or target is gone from the scene." };
  const base = { attacker: by.name, attack: p.attack, target: on.name, d20: p.d20, total: p.total, ac: p.ac, hit: true, crit: p.crit };
  if (react.kind === "ac" && !p.crit && p.total < p.ac + react.ac)
    return { scene: s, result: { ...base, ac: p.ac + react.ac, hit: false, hp: on.hp, dropped: false, text: `With +${react.ac} AC: ${p.total} vs AC ${p.ac + react.ac}, a miss.` } };
  const l = land(s, on, p.parts, react.kind === "halve");
  return { scene: s, result: { ...base, damage: { parts: p.parts, dealt: l.dealt }, hp: on.hp, dropped: l.dropped, text: `${react.kind === "halve" ? "Halved, it lands" : "It lands"}: ${p.dice}. ${l.text}` } };
}
