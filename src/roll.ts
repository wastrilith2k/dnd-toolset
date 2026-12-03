// Dice with no target: a table's d6, d8 or d10 (Confusion, Blink, Prismatic Spray), or any roll the rules ask for that no other tool makes, so the
// model never rolls one itself.
import { rollPart } from "./dice.ts";
import type { Rng } from "./dice.ts";
import type { Outcome, Scene } from "./types.ts";

export interface RollInput { dice: string; reason?: string }

/** dice, with more dice or numbers added: "d6", "1d10", "2d6+3", "1d100" */
const DICE = /^\d{0,2}d\d{1,3}([+-]\d{1,3}(d\d{1,3})?)*$/;

export function resolveRoll(scene: Scene, input: RollInput, rng: Rng = Math.random): Outcome<{ total: number; dice: string; text: string }> {
  const expr = input.dice.replace(/\s+/g, "");
  if (!DICE.test(expr)) return { error: `"${input.dice.slice(0, 30)}" isn't dice: give "1d10", "1d6" or "2d8+3".` };
  let r: { total: number; text: string };
  try { r = rollPart(expr, rng); }
  catch (e) { return { error: `${(e as Error).message}: give "1d10", "1d6" or "2d8+3".` }; }
  return { scene, result: { total: r.total, dice: r.text, text: `${input.reason?.trim() ? `${input.reason.trim().slice(0, 80)}: ` : "Roll: "}${r.text}.` } };
}
