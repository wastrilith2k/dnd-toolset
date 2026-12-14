// (C23b) A stat block's own save and damage actions (Combatant.actions), read by name as attacks are: "Constrict. Strength Saving Throw: DC 18,
// one Large or smaller creature ... Failure: 28 (5d8 + 6) Bludgeoning damage. The target has the Grappled condition (escape DC 16)". The
// save and damage tools take the ability, DC, dice, conditions and duration from the sheet, and refuse typed ones that differ. Rules
// paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under
// CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
import { cantAct, has, title } from "./conditions.ts";
import type { Rng } from "./dice.ts";
import { rollPart } from "./dice.ts";
import { barredAction, swapOf, takeAction, takeSwap } from "./economy.ts";
import { usesOf } from "./uses.ts";
import type { Combatant, Damage, Lasting, Scene, Size, StatAction } from "./types.ts";

const key = (x: string | undefined) => x?.trim().toLowerCase().replace(/’/g, "'") ?? "";
const SIZES: Size[] = ["Tiny", "Small", "Medium", "Large", "Huge", "Gargantuan"];
/** on is bigger than size (a creature with no size in the scene passes) */
export const tooBig = (on: Combatant, size: Size) => !!on.size && SIZES.indexOf(on.size) > SIZES.indexOf(size);
const same = (a: Damage[] | undefined, b: Damage[] | undefined) => JSON.stringify((a ?? []).map((p) => [p.dice.replace(/\s+/g, ""), key(p.type)])) === JSON.stringify((b ?? []).map((p) => [p.dice.replace(/\s+/g, ""), key(p.type)]));
const shown = (d: Damage[] | undefined) => (d ?? []).map((p) => `${p.dice} ${p.type}`).join(" and ") || "none";

/** by's stat block action named source */
export const statAction = (by: Combatant | undefined, source: string | undefined): StatAction | undefined => (source ? by?.actions?.find((a) => key(a.name) === key(source)) : undefined);
/** by lists source as a Recharge part or a stat action: never a spell of the same name (a Giant Spider's Web) */
export const notSpell = (by: Combatant | undefined, source: string | undefined) => !!statAction(by, source) || !!by?.recharge?.some((r) => key(r.name) === key(source));

export type Pay = (s: Scene, by: Combatant | undefined, o: { extraAction?: boolean; free?: boolean; legendaryAction?: boolean; targets?: string[] }) => { error: string } | { text: string } | undefined;

/** what the action is checked against before anything is spent: typed dice, its size limit, the condition it needs */
export function actionRefused(a: StatAction, by: Combatant, ons: (Combatant | undefined)[], typed: { damage?: Damage[]; escape?: number; level?: number; spell?: boolean }): { error: string } | undefined {
  if (typed.level !== undefined || typed.spell) return { error: `${a.name} is ${by.name}'s own action on its stat block, not a spell: leave level and spell out.` };
  if (typed.damage?.length && !same(typed.damage, a.damage)) return { error: `${a.name}'s damage is ${shown(a.damage)} on ${by.name}'s stat block (actions): the tool rolls it. Leave damage out.` };
  if (typed.escape !== undefined && typed.escape !== a.escape) return { error: `${a.name}'s escape DC is ${a.escape ?? "not set"} on ${by.name}'s stat block: leave escape out.` };
  const big = a.size ? ons.find((on) => on && tooBig(on, a.size!)) : undefined;
  if (big) return { error: `${a.name} takes a ${a.size} or smaller creature: ${big.name} is ${big.size}.` };
  const lacks = a.needs ? ons.find((on) => on && !has(on.conditions, key(a.needs))) : undefined;
  if (lacks) return { error: `${a.name} is for a creature that has the ${title(key(a.needs))} condition: ${lacks.name} doesn't.` };
  return undefined;
}

/** the action's cost on its creature's turn: it must be able to act (unless passive), and an action neither listed in uses or recharge (the
 * save tool counts those) nor passive takes its action */
export const actionPay = (a: StatAction): Pay => (s, by, o) => {
  // (C26) "Death Burst. The mephit explodes when it dies": not while it lives, and once (its sheet's spent list)
  if (by && (a.death ?? /^death (?:burst|throes)$/i.test(a.name.trim()))) {
    if (by.hp > 0 && !by.dead) return { error: `${a.name} happens when ${by.name} dies: it has ${by.hp} Hit Points. Call it once it is at 0.` };
    if (has(by.spent, key(a.name))) return { error: `${by.name}'s ${a.name} has happened: it comes once, when it dies.` };
    by.spent = [...(by.spent ?? []), a.name];
    return undefined;
  }
  if (!by || a.passive) return undefined;
  const stuck = cantAct(by);
  if (stuck) return { error: `${by.name} is ${title(stuck)}: it can't act.` };
  const listed = !!usesOf(by, a.name) || !!by.recharge?.some((r) => key(r.name) === key(a.name));
  if (o.legendaryAction) return undefined;
  if (listed) return barredAction(s, by, a.name); // its uses or Recharge pay for it; (C30) Halt and Confusion still bar it
  // (C25) "It can replace one attack with a use of Vortex": named in the sheet's swaps, it is one of the Attack action's attacks
  const turn = s.turn?.tracked && s.turn.actor === by.id ? s.turn : undefined;
  const sw = swapOf(by, a.name);
  if (turn && sw) {
    const one = takeSwap(s, turn, by, a.name, sw, o.extraAction);
    if (!("error" in one)) turn.swapped!.said = true;
    return one;
  }
  return takeAction(s, by, a.name, o.extraAction, false, !!o.free);
};

/** what a failure's lasting record carries besides the save tool's own fields */
export const actionAlso = (a: StatAction): Partial<Lasting> | undefined =>
  a.then || a.each ? { ...(a.then ? { then: a.then } : {}), ...(a.each ? { tick: { ...a.each, by: true as const } } : {}) } : undefined;

/** the damage a melee attacker takes for hitting on, from on's touch actions (Heated Body): parts and their text */
export function touchParts(on: Combatant, rng: Rng): { name: string; type: string; r: { total: number; text: string } }[] {
  return (on.actions ?? []).filter((a) => a.touch).flatMap((a) => (a.damage ?? []).map((p) => ({ name: a.name, type: key(p.type), r: rollPart(p.dice, rng) })));
}
