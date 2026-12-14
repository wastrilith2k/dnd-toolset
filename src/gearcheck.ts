// (C23b) The checks whose ability, skill and DC the rules fix, for the check tool: binding gear (Manacles, a Chain, a Rope), a Lock, a
// Hunting Trap, and the Influence action (DC 15 or the creature's Intelligence score, the attitude's Advantage or Disadvantage). Any other
// check goes to checks.ts as typed. Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC
// (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
import { resolveCheck } from "./checks.ts";
import type { CheckInput, CheckResult } from "./checks.ts";
import { cantAct, has, ownRow, title } from "./conditions.ts";
import type { Rng } from "./dice.ts";
import { takeAction } from "./economy.ts";
import { endLasting } from "./lasting.ts";
import { find, land, names } from "./scene.ts";
import type { Ability, Combatant, Mods, Outcome, Scene } from "./types.ts";

export const ATTITUDES = ["friendly", "indifferent", "hostile"] as const;
/** the check tool's input: CheckInput with the ability left to the tool where gear or influence fixes it */
export interface CheckAsk extends Omit<CheckInput, "ability" | "adv" | "dis"> { ability?: Ability; gear?: string; bound?: string; influence?: string; attitude?: (typeof ATTITUDES)[number] }

interface Gear { ability: Ability; skill: string; dc: number; /** binds bound with the item: sizes it fits, what being bound does */ bind?: { sizes?: string[]; mods?: Mods; note: string }; /** a success ends the item's hold on who */ frees?: true; /** a failure deals this much Piercing to the trapped creature */ hurts?: number; note?: string }
const LEGS = " If its legs are bound it has the Restrained condition until it escapes: condition (add Restrained, by its binder, source the item's name, so it reads as the bind's).";
const GEAR: Record<string, Gear> = {
  "manacles: bind": { ability: "dex", skill: "Sleight of Hand", dc: 13, bind: { sizes: ["Small", "Medium"], mods: { own: "disadvantage" }, note: " While bound it has Disadvantage on attack rolls, and is Restrained if the manacles are attached to a chain or hook fixed in place (condition)." } },
  "manacles: escape": { ability: "dex", skill: "Sleight of Hand", dc: 20, frees: true },
  "manacles: burst": { ability: "str", skill: "Athletics", dc: 25, frees: true },
  "chain: bind": { ability: "str", skill: "Athletics", dc: 13, bind: { note: LEGS } },
  "chain: escape": { ability: "dex", skill: "Acrobatics", dc: 18, frees: true },
  "chain: burst": { ability: "str", skill: "Athletics", dc: 20, frees: true },
  "rope: bind": { ability: "dex", skill: "Sleight of Hand", dc: 10, bind: { note: LEGS } },
  "rope: escape": { ability: "dex", skill: "Acrobatics", dc: 15, frees: true },
  "rope: burst": { ability: "str", skill: "Athletics", dc: 20, frees: true },
  "lock: pick": { ability: "dex", skill: "Sleight of Hand", dc: 15, note: " (With Thieves' Tools.)" },
  "hunting trap: free": { ability: "str", skill: "Athletics", dc: 13, hurts: 1 },
};
export const GEAR_CHECKS = Object.keys(GEAR).map((k) => k.replace(/(^|: )(\w)/g, (_, a: string, b: string) => a + b.toUpperCase()));
const ABILITY: Record<Ability, string> = { str: "Strength", dex: "Dexterity", con: "Constitution", int: "Intelligence", wis: "Wisdom", cha: "Charisma" };
const INFLUENCE: Record<string, Ability> = { deception: "cha", intimidation: "cha", performance: "cha", persuasion: "cha", "animal handling": "wis" };

/** a typed ability, skill or dc that isn't the rule's: the refusal */
function typedWrong(what: string, ask: CheckAsk, ability: Ability, skill: string, dc: number): { error: string } | undefined {
  const is = `a DC ${dc} ${ABILITY[ability]} (${skill}) check`;
  return (ask.ability !== undefined && ask.ability !== ability) || (ask.skill !== undefined && ask.skill.trim().toLowerCase() !== skill.toLowerCase()) || (ask.dc !== undefined && ask.dc !== dc)
    ? { error: `${what} is ${is}: the tool knows it. Leave ability, skill and dc out.` } : undefined;
}

export function checkTool(scene: Scene, ask: CheckAsk, rng: Rng = Math.random): Outcome<CheckResult> {
  const { gear, bound, influence, attitude, ...rest } = ask;
  if ((bound !== undefined && !gear) || (attitude !== undefined && !influence)) return { error: "bound goes with gear (a bind), attitude with influence." };
  const c = find(scene, ask.who);
  if (!c) return { error: `No combatant "${ask.who}". In the scene: ${names(scene)}.` };
  if (gear !== undefined) {
    const g = ownRow(GEAR, gear.trim().toLowerCase());
    if (!g) return { error: `"${gear.slice(0, 30)}" isn't a gear check this tool knows: ${GEAR_CHECKS.join(", ")}.` };
    const item = title(gear.trim().toLowerCase().split(":")[0]!).replace(/ (\w)/g, (x) => x.toUpperCase());
    if (influence !== undefined || ask.ends !== undefined || ask.stabilize !== undefined) return { error: "A gear check is its own: no influence, ends or stabilize with it." };
    const wrong = typedWrong(GEAR_CHECKS.find((k) => k.toLowerCase() === gear.trim().toLowerCase())!, ask, g.ability, g.skill, g.dc);
    if (wrong) return wrong;
    const s = structuredClone(scene), who = find(s, ask.who)!, on = bound === undefined ? undefined : find(s, bound);
    if (bound !== undefined && !on) return { error: `No combatant "${bound}". In the scene: ${names(s)}.` };
    if (g.bind && !on) return { error: `${item}: name the creature bound (bound).` };
    if (!g.bind && !g.hurts && on) return { error: "bound is the creature a bind check ties up, or the one a Hunting Trap holds." };
    if (g.bind && on) {
      // "bind an unwilling Small or Medium creature within 5 feet of yourself that has the Grappled, Incapacitated, or Restrained condition"
      if (g.bind.sizes && on.size && !g.bind.sizes.includes(on.size)) return { error: `${item} fit a Small or Medium creature: ${on.name} is ${on.size}.` };
      if (!has(on.conditions, "grappled") && !has(on.conditions, "restrained") && !has(on.conditions, "incapacitated") && !cantAct(on)) return { error: `${item} can bind an unwilling creature only while it is Grappled, Incapacitated or Restrained: ${on.name} is none of them.` };
    }
    // binding, escaping, bursting, picking and freeing are each an action
    const stuck = cantAct(who);
    if (stuck) return { error: `${who.name} is ${title(stuck)}: it can't act.` };
    if (s.turn?.tracked && s.turn.actor !== who.id) return { error: `${gear.trim()} is an action, taken on ${who.name}'s own turn.` };
    const acted = takeAction(s, who, `Utilize (${item})`, ask.extraAction, true);
    if (acted) return acted;
    const out = resolveCheck(s, { ...rest, ability: g.ability, skill: g.skill, dc: g.dc }, rng);
    if ("error" in out) return out;
    let more = g.note ?? "";
    if (g.bind && on && out.result.success) {
      const held = find(out.scene, on.id)!;
      out.scene.lasting = [...(out.scene.lasting ?? []).filter((l) => !(l.name === item && l.on === held.id)), { name: item, by: who.id, on: held.id, ...(g.bind.mods ? { mods: g.bind.mods } : {}) }];
      more += ` ${held.name} is bound with the ${item}.${g.bind.note}`;
    }
    if (g.frees && out.result.success) {
      const me = find(out.scene, who.id)!, had = (out.scene.lasting ?? []).some((l) => l.name === item && l.on === me.id);
      more += had ? ` ${me.name} is out of the ${item}.${endLasting(out.scene, (l) => l.name === item && l.on === me.id)}` : ` (No ${item} is recorded on ${me.name}: nothing ended.)`;
    }
    if (g.hurts && out.result.success === false) {
      const hurt = find(out.scene, (on ?? who).id)!;
      more += ` The failed check deals ${g.hurts} Piercing damage to ${hurt.name}. ${land(out.scene, hurt, [{ amount: g.hurts, type: "piercing" }], rng).text}`;
    }
    return { scene: out.scene, result: { ...out.result, text: out.result.text + more } };
  }
  if (influence !== undefined) {
    // "a default DC equal to 15 or the monster's Intelligence score, whichever is higher"; Friendly: Advantage, Hostile: Disadvantage;
    // Charmed: "The charmer has Advantage on any ability check to interact with you socially"
    const on = find(scene, influence), skill = ask.skill?.trim().toLowerCase() ?? "", ability = ownRow(INFLUENCE, skill);
    if (!on) return { error: `No combatant "${influence}". In the scene: ${names(scene)}.` };
    if (!ability) return { error: "The Influence action is a Charisma (Deception, Intimidation, Performance, Persuasion) or Wisdom (Animal Handling) check: give that skill." };
    if (!attitude) return { error: `Influence goes by ${on.name}'s attitude toward ${c.name}: give attitude (friendly, indifferent or hostile).` };
    if (ask.ends !== undefined || ask.stabilize !== undefined) return { error: "An Influence check is its own: no ends or stabilize with it." };
    const int = on.scores?.int, dc = Math.max(15, int ?? 0);
    const wrong = typedWrong(`Influencing ${on.name} with ${title(skill)}`, { ...ask, skill: undefined }, ability, title(skill), dc);
    if (wrong) return wrong;
    const charmed = (scene.lasting ?? []).some((l) => l.on === on.id && l.by === c.id && has(l.conditions, "charmed"));
    // (C30) the check is the Influence action's. act (Influence) may have taken it already: its mark pays for this one check
    const s = structuredClone(scene), who = find(s, ask.who)!, t = s.turn, stuck = cantAct(who), mark = `${who.id}:Influence`;
    if (stuck) return { error: `${who.name} is ${title(stuck)}: it can't act.` };
    const paid = t?.actor === who.id ? t.once?.indexOf(mark) ?? -1 : -1;
    if (paid >= 0) t!.once!.splice(paid, 1);
    else { const acted = takeAction(s, who, "Influence", ask.extraAction); if (acted) return acted; }
    const out = resolveCheck(s, { ...rest, ability, dc, adv: [...(attitude === "friendly" ? ["Friendly: Advantage"] : []), ...(charmed ? [`Charmed by ${c.name}: Advantage`] : [])], dis: attitude === "hostile" ? ["Hostile: Disadvantage"] : [] }, rng);
    return "error" in out ? out : { scene: out.scene, result: { ...out.result, text: `${out.result.text} (DC ${dc}: 15 or ${on.name}'s Intelligence score${int === undefined ? ", which the scene doesn't have (scores.int)" : ` ${int}`}, whichever is higher. A request it is willing to do needs no check, one it won't do fails without one: yours to judge.)` } };
  }
  // (C25) "make a DC 10 Wisdom (Medicine) check" to stabilize: the rule's ability and skill when the call gives none
  if (ask.ability === undefined && rest.stabilize !== undefined) return resolveCheck(scene, { ...rest, ability: "wis", skill: rest.skill ?? "Medicine" }, rng);
  if (ask.ability === undefined) return { error: "Give the check's ability (ability), or gear or influence, whose ability the tool knows." };
  return resolveCheck(scene, { ...rest, ability: ask.ability }, rng);
}
