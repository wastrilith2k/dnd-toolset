// (C23b) The features whose damage or condition has no save and no attack roll of its own, by name, for the damage and condition tools: a
// Goliath's Giant Ancestry, Superior Hunter's Prey, Holy Nimbus's aura, a stat block's unsaved damage (Fire Aura), dropping Prone and
// Dehydration. The dice and the cost are the tool's; typed dice are refused. Rules paraphrased from the System Reference Document 5.2.1 by
// Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
import { actionPay, actionRefused, statAction, tooBig } from "./actions.ts";
import { cantAct, has, ownRow, title } from "./conditions.ts";
import { spendUse } from "./uses.ts";
import type { Combatant, Damage, Scene } from "./types.ts";
import { barredBy } from "./economy.ts";

const key = (x: string | undefined) => x?.trim().toLowerCase().replace(/’/g, "'") ?? "";
interface Asked { source?: string; by?: string; targets: string[]; damage?: Damage[]; level?: number; extraAction?: boolean; free?: boolean; legendaryAction?: boolean }
type Dealt = { damage: Damage[]; text: string; source: string } | { error: string } | undefined;

/** Giant Ancestry: "you can use the chosen benefit a number of times equal to your Proficiency Bonus", spent from a uses entry "Giant Ancestry" when listed */
const GIANT: Record<string, { name: string; dice: string; type: string; note: string; reaction?: true }> = {
  "fire's burn": { name: "Fire's Burn", dice: "1d10", type: "fire", note: " (When it hits a target with an attack roll and deals damage to it.)" },
  "frost's chill": { name: "Frost's Chill", dice: "1d6", type: "cold", note: " The target's Speed is reduced by 10 feet until the start of its user's next turn. (When it hits a target with an attack roll and deals damage to it.)" },
  "storm's thunder": { name: "Storm's Thunder", dice: "1d8", type: "thunder", reaction: true, note: " (Its Reaction, when a creature within 60 feet damages it.)" },
};

/** a damage call the rules fix (mutates s: the cost): its dice, or why not. undefined: not one of these */
export function featureDamage(s: Scene, input: Asked, find: (s: Scene, x: string) => Combatant | undefined): Dealt {
  const k = key(input.source), by = input.by ? find(s, input.by) : undefined, ons = input.targets.map((t) => find(s, t));
  const act = statAction(by, input.source), g = ownRow(GIANT, k), prey = k === "superior hunter's prey", nimbus = k === "holy nimbus";
  if (!act && !g && !prey && !nimbus) return undefined;
  const name = act?.name ?? g?.name ?? (prey ? "Superior Hunter's Prey" : "Holy Nimbus");
  if (!by) return { error: `${name} needs by: who uses it.` };
  if (act) {
    if (act.ability) return { error: `${act.name} is a saving throw on ${by.name}'s stat block: call save (source: "${act.name}", by), which rolls it.` };
    const bad = actionRefused(act, by, ons, input);
    if (bad) return bad;
    const paid = actionPay(act)(s, by, input);
    return paid && "error" in paid ? paid : { damage: act.damage ?? [], text: paid?.text ?? "", source: act.name };
  }
  if (input.damage?.length || input.level !== undefined) return { error: `${name}'s damage is the tool's, from ${by.name}'s sheet: leave damage out (and level).` };
  if (!has(by.traits, k)) return { error: `${by.name} has no ${name} (the trait).` };
  const stuck = cantAct(by);
  if (stuck) return { error: `${by.name} is ${title(stuck)}: it can't use ${name}.` };
  if (ons.length !== 1 && !nimbus) return { error: `${name} takes one creature.` };
  if (g) {
    const barred = g.reaction ? barredBy(s, by, "reaction") : undefined;
    if (barred !== undefined) return { error: `${by.name} can't take reactions (${barred}).` };
    if (g.reaction && s.turn?.tracked) {
      if (by.reacted) return { error: `${by.name} has used its reaction this round: it comes back at the start of its turn.` };
      by.reacted = true;
    }
    const used = input.free ? { text: "" } : spendUse(by, "Giant Ancestry");
    return "error" in used ? used : { damage: [{ dice: g.dice, type: g.type }], text: used.text + g.note, source: g.name };
  }
  if (prey) {
    // "Once per turn when you deal damage to a creature marked by your Hunter's Mark, you can also deal that spell's extra damage to a
    // different creature that you can see within 30 feet of the first creature"
    const mark = s.marks?.find((m) => m.by === by.id && m.spell === "Hunter's Mark"), turn = s.turn ?? (s.turn = { actor: "" }), once = `${by.id}:${name}`;
    if (!mark) return { error: `${name} deals ${by.name}'s Hunter's Mark's extra damage: it has no Hunter's Mark on anyone.` };
    if (ons[0]?.id === mark.on) return { error: `${name} is for a different creature than the marked one, within 30 feet of it.` };
    if (turn.once?.includes(once)) return { error: `${name} is once per turn.` };
    turn.once = [...(turn.once ?? []), once];
    return { damage: [{ dice: mark.die, type: mark.type }], text: ` (After ${by.name} damaged the marked creature this turn.)`, source: name };
  }
  // "Whenever an enemy starts its turn in the aura, that creature takes Radiant damage equal to your Charisma modifier plus your Proficiency Bonus"
  if (!s.lasting?.some((l) => l.name === "Holy Nimbus" && l.by === by.id)) return { error: `${by.name}'s Holy Nimbus isn't running: effect (name: "Holy Nimbus") starts it.` };
  if (by.checks?.cha === undefined || by.prof === undefined) return { error: `Holy Nimbus deals ${by.name}'s CHA modifier plus its Proficiency Bonus: its sheet has no ${by.prof === undefined ? "prof" : "checks.cha"}.` };
  return { damage: [{ dice: `${Math.max(0, by.checks.cha + by.prof)}`, type: "radiant" }], text: " (An enemy that starts its turn in the aura.)", source: name };
}

/** a condition call the rules fix (mutates by: the cost): "" or its note, or why not. undefined: not one of these */
export function featureCondition(s: Scene, input: { source?: string; add: string[]; by?: string }, on: Combatant, by: Combatant | undefined): { error: string } | { text: string; self?: true } | undefined {
  const k = key(input.source), only = (c: string) => input.add.length === 1 && key(input.add[0]) === c;
  if (k === "hill's tumble") {
    // "When you hit a Large or smaller creature with an attack roll and deal damage to it, you can give that target the Prone condition"
    if (!by || !has(by.traits, k)) return { error: by ? `${by.name} has no Hill's Tumble (the trait).` : "Hill's Tumble needs by: who uses it." };
    if (!only("prone")) return { error: "Hill's Tumble gives the Prone condition, and no other." };
    if (tooBig(on, "Large")) return { error: `Hill's Tumble works on a Large or smaller creature: ${on.name} is ${on.size}.` };
    const used = spendUse(by, "Giant Ancestry");
    return "error" in used ? used : { text: used.text.trim(), self: true };
  }
  if (k === "dropping prone") {
    // "On your turn, you can give yourself the Prone condition without using an action or any of your Speed, but you can't do so if your Speed is 0"
    if (by && by !== on) return { error: `Dropping Prone is what a creature does to itself: who is the one that drops (${on.name}), with no by.` };
    if (!only("prone")) return { error: "Dropping Prone gives the Prone condition, and no other." };
    const held = speedZero(on);
    if (held) return { error: `${on.name}'s Speed is 0 (${held}): it can't drop Prone.` };
    return { text: "", self: true };
  }
  if (k === "dehydration") return only("exhaustion") ? { text: "Dehydration: at the end of a day on less than half the water it needs (the days are the table's to count)." } : { error: "Dehydration gives 1 Exhaustion level, and no other condition." };
  return undefined;
}

/** the condition that sets c's Speed to 0, if one does */
export const speedZero = (c: Combatant) => ["grappled", "restrained", "paralyzed", "petrified", "stunned", "unconscious"].find((x) => has(c.conditions, x));
