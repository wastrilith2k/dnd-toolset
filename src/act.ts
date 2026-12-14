// The actions with no tool of their own (2024): Dash, Disengage, Help, Ready, Search, Study, Utilize, Influence and Magic, counted as the turn's action;
// the Bonus Action a feature grants; a Bonus Action or a Reaction spent on a feature the tools don't resolve; and a spell no other tool resolves, cast
// (cast.ts: Misty Step, Dimension Door, Feather Fall, Dispel Magic). Rules paraphrased from the System
// Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0
// (https://creativecommons.org/licenses/by/4.0/legalcode).
import { CASTS, castPlain, dispel, dispelChecks } from "./cast.ts";
import { cantAct, has, ownRow, title } from "./conditions.ts";
import type { Rng } from "./dice.ts";
import { barredBy, takeAction, takeBonus, takeLegendary, takeMagic } from "./economy.ts";
import { bearing, entry } from "./lasting.ts";
import { heldLevel, readySpell } from "./ready.ts";
import { beginTurn, find, names } from "./scene.ts";
import { spendUse, usesOf } from "./uses.ts";
import { resolveCheck } from "./checks.ts";
import type { Ability, Outcome, Scene } from "./types.ts";

export const ACTS = ["Dash", "Disengage", "Help", "Ready", "Search", "Study", "Utilize", "Influence", "Magic", "Bonus Action", "Reaction"];
/** what Haste's extra action takes besides one attack and Hide */
const HASTE = ["Dash", "Disengage", "Utilize"];
const CUNNING = ["Dash", "Disengage"];
/** what a feature lets be taken as a Bonus Action, for the ones the tool knows (Hide is the hide tool's) */
const GRANTS: Record<string, string[]> = { "cunning action": CUNNING, "nimble escape": ["Disengage"], "fast hands": ["Utilize", "Magic"] };
/** (C23b) the actions that are a check: "Search: Make a Wisdom (Insight, Medicine, Perception, or Survival) check. Study: Make an Intelligence
 * (Arcana, History, Investigation, Nature, or Religion) check"; Fast Hands' Sleight of Hand ("Make a Dexterity (Sleight of Hand) check to pick
 * a lock or disarm a trap with Thieves' Tools or to pick a pocket") */
const ROLLS: Record<string, [Ability, string[]]> = { Search: ["wis", ["Insight", "Medicine", "Perception", "Survival"]], Study: ["int", ["Arcana", "History", "Investigation", "Nature", "Religion"]] };
/** features with their own tool, which spends them: what to call for each, by who (C30) */
const OWN_TOOL: Record<string, (who: string) => string> = {
  "rage": (who) => `call effect (caster: "${who}", name: "Rage")`,
  "action surge": () => "it is no call of its own: give extraAction: true on the call that takes the extra action (attack, act, save, hide, check and the rest)",
  "second wind": (who) => `call heal (source: "Second Wind", by: "${who}", targets: ["${who}"])`,
  "lay on hands": (who) => `call heal (source: "Lay on Hands", by: "${who}", targets, amount: the points from the pool)`,
  "channel divinity": (who) => `for Divine Spark call heal (source: "Divine Spark", by: "${who}", targets) to restore Hit Points or save (source: "Divine Spark", by: "${who}", targets, damageType: "radiant" or "necrotic") to harm; for Turn Undead call save (source: "Turn Undead", by: "${who}", targets); a Paladin's option goes by its own name (save source: "Abjure Foes"; effect (caster: "${who}", name: "Sacred Weapon", weapon)); for Preserve Life call heal (by: "${who}", spell: "Preserve Life", targets, split: one number for each); Divine Sense has no tool`,
  "bardic inspiration": (who) => `call inspire (bard: "${who}", target)`,
  "wild shape": (who) => `call wild_shape (who: "${who}", beast)`,
};

/** who's action (ACTS). bonus: as a Bonus Action, with feature (or Cunning Action for Dash and Disengage); feature: what grants a Bonus Action or a
 * Reaction (a trait, or an entry in uses, which it spends); target: Help's enemy (the next attack roll on it by another creature has Advantage);
 * ally and skill: Help's check. ponytail: a readied action's trigger is the app's (it takes its reaction later); who is the helper's ally too.
 * spell (with level, its slot): Ready's spell, cast now and held (ready.ts): the spell's own tool releases it. With Magic, Bonus Action (or
 * bonus) or Reaction: a spell no other tool resolves, cast (cast.ts); Dispel Magic takes target and, for a spell above its slot, ability */
export interface ActInput { ability?: Ability; spell?: string; level?: number; who: string; action: string; bonus?: boolean; feature?: string; target?: string; ally?: string; skill?: string; extraAction?: boolean; free?: boolean; /** a legendary action of who's (economy.ts), as attack's */ legendaryAction?: boolean }

export function resolveAct(scene: Scene, input: ActInput, rng: Rng = Math.random): Outcome<{ who: string; action: string; /** (C23b) the check an action rolled */ total?: number; d20?: number[]; text: string }> {
  const s = structuredClone(scene), c = find(s, input.who), action = ACTS.find((a) => a.toLowerCase() === input.action.trim().toLowerCase());
  if (!c) return { error: `No combatant "${input.who}". In the scene: ${names(s)}.` };
  if (!action) return { error: `"${input.action.slice(0, 30)}" isn't an action this tool counts: ${ACTS.join(", ")}. Attacks, spells, Dodge, Hide, grapples and checks have their own tools.` };
  const spell = input.spell?.trim() || undefined;
  const casts = !!spell && action !== "Ready"; // a plain cast (cast.ts), which keeps the turn itself (a Reaction, a readied release)
  if (spell && action === "Ready" && entry(CASTS, spell) && entry(CASTS, spell)!.time !== "action") return { error: `${entry(CASTS, spell)!.name} can't be readied: Ready holds a spell with a casting time of an action.` };
  if (spell && action === "Ready" && input.bonus) return { error: 'A readied spell goes with the Ready action itself (action: "Ready", not a Bonus Action).' };
  if (casts && !["Magic", "Bonus Action", "Reaction"].includes(action)) return { error: `spell casts a spell no other tool resolves: with action "Magic" (bonus: true for a Bonus Action spell), "Bonus Action" or "Reaction"; or it is the spell the Ready action holds. ${action} takes none.` };
  if (casts && input.feature?.trim()) return { error: "One of spell or feature: a spell is cast, a feature is used." };
  if (input.level !== undefined && !spell) return { error: "level is a spell's slot: name the spell (spell)." };
  if (input.ability !== undefined && !(casts && entry(CASTS, spell!)?.name === "Dispel Magic")) return { error: "ability is Dispel Magic's: its caster's spellcasting ability, for the check on a spell above its slot." };
  const stuck = cantAct(c);
  if (stuck) return { error: `${c.name} is ${title(stuck)}: it can't act.` };
  const lg = !!input.legendaryAction;
  if (lg && action === "Reaction") return { error: "One of a Reaction or a legendary action." };
  if (!casts && !lg && s.turn?.tracked && s.turn.actor !== c.id && action !== "Reaction") return { error: `It's not ${c.name}'s turn: ${action} is taken on its own turn.` };
  const feature = input.feature?.trim() || undefined;
  const own = feature ? ownRow(OWN_TOOL, feature.toLowerCase()) : undefined;
  if (own) return { error: `${feature} has its own tool or input, which spends it: ${own(c.name)}. Nothing was done.` };
  const readied = feature?.toLowerCase() === "ready" && action === "Reaction"; // the readied action, taken
  const owns = feature ? readied || has(c.traits, feature.toLowerCase()) || !!usesOf(c, feature) : false;
  if (feature && !owns) return { error: `${c.name} has no "${feature}" (a trait, or an entry in uses).` };
  const target = input.target === undefined ? undefined : find(s, input.target), ally = input.ally === undefined ? undefined : find(s, input.ally);
  if (input.target !== undefined && !target) return { error: `No combatant "${input.target}". In the scene: ${names(s)}.` };
  if (input.ally !== undefined && !ally) return { error: `No combatant "${input.ally}". In the scene: ${names(s)}.` };
  if (action === "Help") {
    if (!target === !ally) return { error: "Help is one of two: a target (an enemy: the next attack roll on it by another creature has Advantage) or an ally (its next check with the skill you help with)." };
    if (target === c || ally === c) return { error: "Help is for others: not the helper itself." };
    if (ally && !input.skill?.trim()) return { error: "Helping a check names the skill you help with (skill)." };
  }
  if (casts) {
    const dm = entry(CASTS, spell!)?.name === "Dispel Magic", slot = input.level ?? heldLevel(s, c.id, "Dispel Magic") ?? 3;
    if (dm && !target) return { error: "Dispel Magic takes target: the creature whose ongoing spells it ends." };
    if (!dm && (target || ally || input.skill !== undefined)) return { error: "target is Help's or Dispel Magic's, ally and skill are Help's: a spell cast here has nothing the tools resolve on a creature." };
    if (dm && (ally || input.skill !== undefined)) return { error: "ally and skill are Help's." };
    if (dm && input.ability === undefined && c.spellAbility === undefined && dispelChecks(s, target!, slot)) return { error: `${target!.name} bears a spell above level ${slot}: Dispel Magic ends it on an ability check with the caster's spellcasting ability. Give ability ("int", "wis", "cha").` };
    const spent = lg ? takeLegendary(s, c) : undefined;
    if (spent) return spent;
    const cast = castPlain(s, c, spell!, { level: input.level, time: action === "Reaction" ? "reaction" : action === "Bonus Action" || input.bonus ? "bonus" : "action", extra: input.extraAction, free: input.free, pass: lg }, rng);
    if ("error" in cast) return cast;
    const ended = dm ? dispel(s, c, target!, slot, c.spellAbility ?? input.ability, rng) : "";
    return { scene: s, result: { who: c.name, action: cast.name, text: `${c.name} uses ${cast.how}: ${cast.name}.${cast.text}${ended}` } };
  }
  const granted = feature ? ownRow(GRANTS, feature.toLowerCase()) : undefined;
  if (granted && action !== "Bonus Action" && action !== "Reaction" && !granted.includes(action)) return { error: `${feature} lets only ${granted.join(" or ")} be taken as a Bonus Action (and Hide, through hide).` };
  const fast = feature?.toLowerCase() === "fast hands" && action === "Utilize", rolls = !casts && input.skill?.trim() && action !== "Help" ? (fast ? (["dex", ["Sleight of Hand"]] as [Ability, string[]]) : ROLLS[action]) : undefined;
  const skill = rolls?.[1].find((k) => k.toLowerCase() === input.skill!.trim().toLowerCase());
  if (rolls && !skill) return { error: `${fast ? "Fast Hands' check" : `The ${action} action`} is ${rolls[0] === "wis" ? "a Wisdom" : rolls[0] === "int" ? "an Intelligence" : "a Dexterity"} (${rolls[1].join(", ")}) check: "${input.skill!.trim().slice(0, 30)}" isn't one of them.` };
  let how: string;
  const spent = lg ? takeLegendary(s, c) : undefined;
  if (spent) return spent;
  if (action === "Reaction") {
    if (!feature) return { error: "A reaction names the feature that is it (a trait, or an entry in uses)." };
    const barred = barredBy(s, c, "reaction");
    if (barred !== undefined) return { error: `${c.name} can't take reactions (${barred}).` };
    if (s.turn?.tracked) {
      if (c.reacted) return { error: `${c.name} has used its reaction this round: it comes back at the start of its turn.` };
      c.reacted = true;
    }
    how = "its Reaction";
  } else if (action === "Bonus Action" || input.bonus) {
    const cunning = CUNNING.includes(action) && has(c.traits, "cunning action");
    if (action === "Bonus Action" && !feature) return { error: "A Bonus Action names the feature that grants it (a trait, or an entry in uses)." };
    if (input.bonus && !feature && !cunning) return { error: `${action} as a Bonus Action takes what grants it: ${CUNNING.includes(action) ? "Cunning Action (the trait), or " : ""}a feature (feature).` };
    const taken = takeBonus(s, c, feature ?? "Cunning Action", lg);
    if (taken) return taken;
    how = "its Bonus Action";
  } else {
    const taken = action === "Magic" ? takeMagic(s, c, feature ?? "a magic action", input.extraAction, lg) : takeAction(s, c, action, input.extraAction, HASTE.includes(action), lg);
    if (taken) return taken;
    how = lg ? "a legendary action" : "its action";
  }
  if (action === "Influence" && s.turn?.actor === c.id) (s.turn.once ??= []).push(`${c.id}:Influence`); // (C30) paid: its check takes none (gearcheck.ts)
  let used = "";
  if (feature && !input.free) {
    const paid = spendUse(c, feature);
    if ("error" in paid) return paid;
    used = paid.text;
  }
  const what = action === "Bonus Action" || action === "Reaction" ? feature! : action;
  let more = "";
  if (action === "Disengage") {
    if (!s.turn) more += beginTurn(s, c.id, rng); // (no turn yet: this is its turn)
    if (s.turn!.actor === c.id) s.turn!.disengaged = true;
    more += " Its movement provokes no Opportunity Attacks for the rest of the turn.";
  }
  if (action === "Help" && target) {
    s.lasting = [...(s.lasting ?? []), { name: "Help", by: c.id, on: target.id, mods: { against: "advantage" }, next: "against", allyOnly: true, left: 0 }];
    more = ` The next attack roll on ${target.name} by another creature before ${c.name}'s next turn has Advantage.`;
  }
  if (action === "Help" && ally) {
    s.lasting = [...(s.lasting ?? []), { name: "Help (check)", by: c.id, on: ally.id, helpCheck: input.skill?.trim() || "", left: 0 }];
    more += ` ${ally.name}'s next ${input.skill?.trim() || "ability"} check before ${c.name}'s next turn has Advantage.`;
  }
  if (action === "Ready" && spell) {
    const held = readySpell(s, c, spell, input.level, input.free, rng, entry(CASTS, spell));
    if ("error" in held) return held;
    more = held.text;
  }
  else if (action === "Ready") {
    // (C23b) remembered until its next turn starts: an attack it then makes off its turn (attack, reaction: true) is the readied one
    s.lasting = [...(s.lasting ?? []).filter((l) => !(l.name === "Ready" && l.by === c.id && !l.held)), { name: "Ready", by: c.id, on: c.id, left: 0 }];
    more = " It acts with its Reaction when its trigger comes, before its next turn (readied: an attack it then makes with reaction: true is this one, not an Opportunity Attack).";
  }
  const text = `${c.name} uses ${how}: ${what}.${more}${used}`;
  if (rolls) { // (C23b) the action's check, rolled with it
    const out = resolveCheck(s, { who: c.id, ability: rolls[0], skill }, rng);
    return "error" in out ? out : { scene: out.scene, result: { who: c.name, action: what, total: out.result.total, d20: out.result.d20, text: `${text} ${out.result.text} (What it finds or learns at that total is yours to judge.)` } };
  }
  return { scene: s, result: { who: c.name, action: what, text: ROLLS[action] && !casts ? `${text} (Give skill and the tool rolls its ${ROLLS[action]![0] === "wis" ? "Wisdom" : "Intelligence"} check: ${ROLLS[action]![1].join(", ")}.)` : text } };
}
