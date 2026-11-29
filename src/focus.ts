// A Monk's Focus Points (2024): Flurry of Blows, Patient Defense and Step of the Wind, each a Bonus Action (Stunning Strike's point is save's,
// Martial Arts' strike attack's). Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC
// (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
import type { Rng } from "./dice.ts";
import { cantAct, title } from "./conditions.ts";
import { takeBonus } from "./economy.ts";
import { resolveEffect } from "./lasting.ts";
import { beginTurn, find, names } from "./scene.ts";
import type { Combatant, Outcome, Scene } from "./types.ts";

export type FocusUse = "flurry" | "patient_defense" | "step_of_the_wind";
const NAMES: Record<FocusUse, string> = { flurry: "Flurry of Blows", patient_defense: "Patient Defense", step_of_the_wind: "Step of the Wind" };
/** spend: Patient Defense and Step of the Wind with a Focus Point (Flurry of Blows always takes one) */
export interface FocusInput { who: string; use: FocusUse; spend?: boolean }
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
 * only (no distances here). ponytail: Patient Defense's temporary HP and the level 10 Step of the Wind's passenger are the app's */
export function resolveFocus(scene: Scene, input: FocusInput, rng: Rng = Math.random): Outcome<FocusResult> {
  let s = structuredClone(scene);
  let c = find(s, input.who);
  if (!c) return { error: `No combatant "${input.who}". In the scene: ${names(s)}.` };
  const name = NAMES[input.use];
  if (!c.focus) return { error: `${c.name} has no Focus Points in the scene (focus).` };
  const stuck = cantAct(c);
  if (stuck) return { error: `${c.name} is ${title(stuck)}: it can't act.` };
  if (s.turn?.tracked && s.turn.actor !== c.id) return { error: `It's not ${c.name}'s turn: ${name} is a Bonus Action.` };
  const began = !s.turn?.tracked && s.turn?.actor !== c.id ? beginTurn(s, c.id, rng) : "";
  if (!s.turn) return { error: "No turn to act in." };
  const taken = takeBonus(s, c, name);
  if (taken) return taken;
  const pays = input.use === "flurry" || !!input.spend, paid = pays ? spendFocus(c, name) : { text: "" };
  if ("error" in paid) return paid;
  let text = "";
  if (input.use === "flurry") {
    const strikes = (c.level ?? 0) >= 10 ? 3 : 2;
    s.turn.flurry = strikes;
    text = `${name}: ${c.name} makes ${strikes} Unarmed Strikes (attack with flurry: true).`;
  } else if (input.use === "patient_defense") {
    text = `${name}: ${c.name} takes the Disengage action${pays ? " and the Dodge action" : ""}.`;
    if (pays) {
      const dodge = resolveEffect(s, { caster: c.id, name: "Dodge" }, rng);
      if ("error" in dodge) return dodge;
      s = dodge.scene;
      c = find(s, c.id)!;
      text += ` ${dodge.result.text}`;
    }
  } else text = `${name}: ${c.name} takes the ${pays ? "Disengage and Dash actions, and its jump distance doubles this turn" : "Dash action"}.`;
  return { scene: s, result: { who: c.name, use: input.use, left: c.focus!.left, text: `${text}${paid.text ? ` ${paid.text}` : ""}${began}` } };
}
