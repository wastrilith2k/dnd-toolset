// A Monk's Focus Points (2024): Flurry of Blows, Patient Defense and Step of the Wind, each a Bonus Action (Stunning Strike's point is save's,
// Martial Arts' strike attack's, Deflect Attacks' redirect react's), and Quivering Palm's four after an Unarmed Strike hits. Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC
// (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
import { roll } from "./dice.ts";
import type { Rng } from "./dice.ts";
import { cantAct, has, title } from "./conditions.ts";
import { takeBonus } from "./economy.ts";
import { resolveEffect } from "./lasting.ts";
import { beginTurn, find, names } from "./scene.ts";
import { classLevel } from "./sheet.ts";
import type { Combatant, Outcome, Scene } from "./types.ts";

export type FocusUse = "flurry" | "patient_defense" | "step_of_the_wind" | "quivering_palm";
const NAMES: Record<FocusUse, string> = { flurry: "Flurry of Blows", patient_defense: "Patient Defense", step_of_the_wind: "Step of the Wind", quivering_palm: "Quivering Palm" };
/** spend: Patient Defense and Step of the Wind with a Focus Point (Flurry of Blows always takes one); target: Quivering Palm's creature */
export interface FocusInput { who: string; use: FocusUse; spend?: boolean; target?: string }

/** Quivering Palm (Warrior of the Open Hand, level 17: the trait): "When you hit a creature with an Unarmed Strike, you can expend 4 Focus
 * Points to start these imperceptible vibrations", in one creature at a time. No action of its own: it rides the hit (turn.fist, which
 * attack and react set). Ending them is save's (source "Quivering Palm": gear.ts); ending them harmlessly is the end tool's.
 * ponytail: the vibrations' days (the Monk's level) aren't counted, and a strike off the Monk's own turn can't start them (no turn to read) */
function palm(s: Scene, c: Combatant, target: string | undefined): Outcome<FocusResult> {
  if (!has(c.traits, "quivering palm")) return { error: `${c.name} has no Quivering Palm (the trait).` };
  const on = target === undefined ? undefined : find(s, target);
  if (!on) return { error: target === undefined ? "Quivering Palm takes target: the creature the Unarmed Strike just hit." : `No combatant "${target}". In the scene: ${names(s)}.` };
  if (s.turn?.actor !== c.id || s.turn.fist !== on.id) return { error: `Quivering Palm follows a hit with an Unarmed Strike: ${c.name}'s Unarmed Strike hasn't hit ${on.name} this turn.` };
  if (c.focus!.left < 4) return { error: `Quivering Palm takes 4 Focus Points: ${c.name} has ${c.focus!.left}.` };
  c.focus!.left -= 4;
  const old = (s.lasting ?? []).filter((l) => l.name === "Quivering Palm" && l.by === c.id);
  s.lasting = [...(s.lasting ?? []).filter((l) => !old.includes(l)), { name: "Quivering Palm", by: c.id, on: on.id }];
  return { scene: s, result: { who: c.name, use: "quivering_palm", left: c.focus!.left, text: `Quivering Palm: ${c.name} sets the vibrations in ${on.name}${old.length ? " (the earlier ones end: one creature at a time)" : ""}. Ending them (save with source "Quivering Palm" and by, in place of one attack or as its action) makes it roll a CON save: 10d12 Force, half on a success. 4 Focus Points spent, ${c.focus!.left} left.` } };
}
export interface FocusResult { who: string; use: FocusUse; left: number; text: string }

/** a Focus Point of c's spent (mutates c), or why it can't be. text: " 1 Focus Point spent, 1 left." */
export function spendFocus(c: Combatant, what: string): { error: string } | { text: string } {
  if (!c.focus) return { error: `${c.name} has no Focus Points in the scene (focus).` };
  if (c.focus.left < 1) return { error: `${c.name} has no Focus Points left (a Short or Long Rest brings them back): no ${what}.` };
  c.focus.left -= 1;
  return { text: `1 Focus Point spent, ${c.focus.left} left.` };
}

/** who's Bonus Action feature. flurry: two Unarmed Strikes (three from level 10), made with attack's flurry (turn.flurry); patient_defense:
 * Disengage, with a point Dodge too; step_of_the_wind: Dash, with a point Disengage too and double jumps. Disengage, Dash and jumps are said
 * only (no distances here). From level 10 Patient Defense with a
 * point gives temporary HP. ponytail: the level 10 Step of the Wind's passenger is the app's */
export function resolveFocus(scene: Scene, input: FocusInput, rng: Rng = Math.random): Outcome<FocusResult> {
  let s = structuredClone(scene);
  let c = find(s, input.who);
  if (!c) return { error: `No combatant "${input.who}". In the scene: ${names(s)}.` };
  const name = NAMES[input.use];
  if (!c.focus) return { error: `${c.name} has no Focus Points in the scene (focus).` };
  const stuck = cantAct(c);
  if (stuck) return { error: `${c.name} is ${title(stuck)}: it can't act.` };
  if (input.use === "quivering_palm") return palm(s, c, input.target);
  if (input.target !== undefined) return { error: "target is Quivering Palm's: the creature the Unarmed Strike hit." };
  if (s.turn?.tracked && s.turn.actor !== c.id) return { error: `It's not ${c.name}'s turn: ${name} is a Bonus Action.` };
  const began = !s.turn?.tracked && s.turn?.actor !== c.id ? beginTurn(s, c.id, rng) : "";
  if (!s.turn) return { error: "No turn to act in." };
  const taken = takeBonus(s, c, name);
  if (taken) return taken;
  const pays = input.use === "flurry" || !!input.spend, paid = pays ? spendFocus(c, name) : { text: "" };
  if ("error" in paid) return paid;
  let text = "";
  const monk = classLevel(c, "monk") ?? 0; // (C28) its Monk level (Heightened Focus at 10), not its character level
  if (input.use === "flurry") {
    const strikes = monk >= 10 ? 3 : 2;
    s.turn.flurry = strikes;
    text = `${name}: ${c.name} makes ${strikes} Unarmed Strikes (attack with flurry: true).`;
  } else if (input.use === "patient_defense") {
    if (s.turn?.actor === c.id) s.turn.disengaged = true;
    text = `${name}: ${c.name} takes the Disengage action${pays ? " and the Dodge action" : ""}.`;
    if (pays) {
      const dodge = resolveEffect(s, { caster: c.id, name: "Dodge", noAction: true }, rng);
      if ("error" in dodge) return dodge;
      s = dodge.scene;
      c = find(s, c.id)!;
      text += ` ${dodge.result.text}`;
      if (monk >= 10) { // Heightened Focus: temporary HP of two Martial Arts dice (they don't stack: the higher stays)
        const r = roll(`2d${monk >= 17 ? 12 : monk >= 11 ? 10 : 8}`, rng);
        c.tempHp = Math.max(c.tempHp ?? 0, r.total);
        text += ` Heightened Focus: ${r.text}; ${c.name} has ${c.tempHp} temporary HP.`;
      }
    }
  } else if (pays && s.turn?.actor === c.id) s.turn.disengaged = true; // Step of the Wind: with a point, Disengage too
  if (!text) text = `${name}: ${c.name} takes the ${pays ? "Disengage and Dash actions, and its jump distance doubles this turn" : "Dash action"}.`;
  return { scene: s, result: { who: c.name, use: input.use, left: c.focus!.left, text: `${text}${paid.text ? ` ${paid.text}` : ""}${began}` } };
}
