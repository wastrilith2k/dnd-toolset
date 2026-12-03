// The Hide action (2024): a DC 15 DEX (Stealth) check; a success gives the Invisible condition while hidden, and the check's total is the DC to
// find the hider with a WIS (Perception) check. It ends once the hider makes an attack roll or casts a spell (lasting.ts reveal), or is found.
// Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under
// CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
import { resolveCheck } from "./checks.ts";
import type { CheckResult } from "./checks.ts";
import type { Rng } from "./dice.ts";
import { cantAct, has, title } from "./conditions.ts";
import { takeAction, takeBonus } from "./economy.ts";
import { find, names } from "./scene.ts";
import type { Asked, Outcome, Scene } from "./types.ts";

/** who hides: d20, the player's own faces; mode: from circumstances only; inspired: its Bardic Inspiration die on a failure; cunning: Cunning Action
 * (a Bonus Action); extraAction: Action Surge pays */
export interface HideInput { who: string; d20?: number[]; mode?: Asked; inspired?: boolean; cunning?: boolean; extraAction?: boolean }

/** who's Stealth check against DC 15: a success is Invisible, as the "Hidden" effect (ends at its attack roll or spell; end it when it's found or
 * makes a noise). Refused while it can't act, already hidden, or off its own tracked turn. ponytail: whether it may hide (out of sight, Heavily
 * Obscured, three-quarters cover) is the DM's */
export function resolveHide(scene: Scene, input: HideInput, rng: Rng = Math.random): Outcome<CheckResult> {
  const c = find(scene, input.who);
  if (!c) return { error: `No combatant "${input.who}". In the scene: ${names(scene)}.` };
  const stuck = cantAct(c);
  if (stuck) return { error: `${c.name} is ${title(stuck)}: it can't act.` };
  if ((scene.lasting ?? []).some((l) => l.on === c.id && l.name === "Hidden")) return { error: `${c.name} is hidden already.` };
  if (scene.turn?.tracked && scene.turn.actor !== c.id) return { error: `It's not ${c.name}'s turn: Hide is an action on its own turn.` };
  // the action, or a Rogue's Cunning Action (a Bonus Action)
  if (input.cunning && !has(c.traits, "cunning action") && !has(c.traits, "nimble escape")) return { error: `${c.name} has no Cunning Action or Nimble Escape (the trait).` };
  const spent = structuredClone(scene), me = find(spent, c.id)!;
  const taken = input.cunning ? takeBonus(spent, me, has(me.traits, "cunning action") ? "Cunning Action" : "Nimble Escape") : takeAction(spent, me, "Hide", input.extraAction, true);
  if (taken) return taken;
  const r = resolveCheck(spent, { who: c.id, ability: "dex", skill: "Stealth", dc: 15, d20: input.d20, mode: input.mode, inspired: input.inspired }, rng);
  if ("error" in r) return r;
  if (!r.result.success) return { ...r, result: { ...r.result, text: `${r.result.text} ${c.name} isn't hidden.` } };
  const s = r.scene, on = find(s, c.id)!;
  s.lasting = [...(s.lasting ?? []), { name: "Hidden", by: on.id, on: on.id, conditions: ["Invisible"], attackEnds: true }];
  if (!has(on.conditions, "invisible")) on.conditions = [...(on.conditions ?? []), "Invisible"];
  return { scene: s, result: { ...r.result, text: `${r.result.text} ${on.name} is hidden: Invisible until it makes an attack roll or casts a spell, or is found ` +
    `(a WIS (Perception) check against DC ${r.result.total}: then end its "Hidden").` } };
}
