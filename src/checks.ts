// Ability checks and Initiative (2024). A check's bonus is its skill's (proficient: Combatant.skills) or its ability's (checks, plus Jack of All Trades for a skill it lacks: C28); Poisoned and
// Frightened give Disadvantage, Exhaustion -2 per level, effects their Advantage (Rage, Enlarge: STR) and dice (Guidance), Reliable Talent
// floors a proficient skill's d20 at 10. Initiative is a DEX check: Invisible gives Advantage, Incapacitated Disadvantage. Ported from
// obvious_mimic_runner src/play/conditions.ts' checkSources and initiativeSources and rollmods.ts' checkMods. Rules paraphrased from the System
// Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
import { d20s, playerFaces, roll } from "./dice.ts";
import type { Rng } from "./dice.ts";
import { SKILL_ABILITY } from "./names.ts";
import { cantAct, exhaustion, fold, has, inPlay, ownRow, title } from "./conditions.ts";
import { heroic, inspired, luck } from "./inspiration.ts";
import { takeAction } from "./economy.ts";
import { owns } from "./owns.ts";
import { spendUse, usesOf } from "./uses.ts";
import { bearing, endLasting, d20Dis } from "./lasting.ts";
import { find, names, notPlayer } from "./scene.ts";
import type { Ability, Asked, Combatant, Outcome, Scene } from "./types.ts";
import { boost, boostRefused, cut, cutter } from "./boosts.ts";
import { fate, fateHolder } from "./boons.ts";
import { might, stroke, strokeRefused } from "./capstones.ts";

const sgn = (n: number) => (n < 0 ? `${n}` : `+${n}`);
const suffix = (mode: string) => (mode === "advantage" ? " adv" : mode === "disadvantage" ? " dis" : "");

/** who's check: ability, with a skill ("Athletics"); dc: the DC it's against; ends: a condition a success ends on who (escaping Grappled, an
 * effect's Restrained: the effect ends on it); mode: from circumstances only; d20: the player's own faces */
export interface CheckInput { /** (C23b) Advantage and Disadvantage the tool itself found (gearcheck.ts: an attitude, a charm), by note; never the model's */ adv?: string[]; dis?: string[]; who: string; ability: Ability; skill?: string; dc?: number; ends?: string; mode?: Asked; d20?: number[]; inspired?: boolean; heroic?: boolean;
  /** Stroke of Luck: a failure's d20 becomes a 20 (capstones.ts); the Boon of Fate's holder, and its 2d4 as a penalty on a success instead of a bonus on a failure (boons.ts) */ strokeOfLuck?: boolean; fate?: string; fatePenalty?: boolean;
  /** a feature's die on a failure (boosts.ts); the Bard whose Cutting Words answers a success */ tacticalMind?: boolean; peerless?: boolean; darkLuck?: boolean; cuttingWords?: string;
  /** the Help action to stabilize this dying creature: DC 10 Wisdom (Medicine) */ stabilize?: string; /** with stabilize: a Healer's Kit, no check (a use spent when listed) */ kit?: boolean; /** Action Surge pays for the action ends or stabilize takes */ extraAction?: boolean }
export interface CheckResult { who: string; ability: Ability; skill?: string; d20: number[]; total: number; dc?: number; success?: boolean; text: string }

/** c's d20 for an ability check (mutates nothing): the expression, its note and the proficient skill's name, if any */
export function checkRoll(s: Scene, c: Combatant, ability: Ability, skill: string | undefined, mode: Asked | undefined, extra: { adv: string[]; dis: string[] } = { adv: [], dis: [] }) {
  const key = skill && Object.keys(c.skills ?? {}).find((k) => k.trim().toLowerCase() === skill.trim().toLowerCase());
  // a proficient skill with another ability than its own (Primal Knowledge's Strength (Stealth), a GM's Intelligence (Athletics)): the skill's
  // proficiency part (its bonus less its own ability's modifier: Expertise stays in) on the ability asked for
  const own = key ? ownRow(SKILL_ABILITY, key.trim().toLowerCase()) : undefined, moved = !!own && own !== ability;
  // (C28) Jack of All Trades: "half your Proficiency Bonus (round down) to any ability check you make that uses a skill proficiency you lack"
  // (checks is the plain modifier: not Initiative, which uses no skill)
  const jack = skill && !key && c.prof && owns(c, "Jack of All Trades") ? Math.floor(c.prof / 2) : 0;
  const bonus = key ? (moved ? c.skills![key]! - (c.checks?.[own!] ?? 0) + (c.checks?.[ability] ?? 0) : c.skills![key]!) : c.checks?.[ability] === undefined && !jack ? undefined : (c.checks?.[ability] ?? 0) + jack, adv = [...extra.adv], dis = [...extra.dis];
  for (const k of ["poisoned", "frightened"]) if (has(c.conditions, k)) dis.push(`${title(k)}: Disadvantage`);
  if (ability === "str" && skill?.trim().toLowerCase() === "athletics" && has(c.traits, "remarkable athlete")) adv.push("Remarkable Athlete: Advantage");
  dis.push(...d20Dis(s, c));
  if (c.untrained && (ability === "str" || ability === "dex")) dis.push("Armor without training: Disadvantage");
  for (const l of bearing(s, c)) if (l.mods?.disChecks?.includes(ability)) dis.push(`${l.name}: Disadvantage`);
  const fx = bearing(s, c);
  for (const l of fx) if (l.mods?.advChecks?.includes(ability)) adv.push(`${l.name}: Advantage`);
  if (s.marks?.some((m) => m.on === c.id && m.ability === ability)) dis.push("Hex: Disadvantage");
  const dice = fx.filter((l) => l.mods?.check && (!l.mods.check.skill || (!!skill && l.mods.check.skill.toLowerCase() === skill.trim().toLowerCase())));
  const m = fold(adv, dis, mode), exh = exhaustion(c), reliable = !!key && has(c.traits, "reliable talent");
  const note = [m.note, jack && `Jack of All Trades +${jack}`, ...dice.map((l) => `${l.name} ${l.mods!.check!.dice}`), exh && `Exhaustion ${exh}: -${2 * exh}`, reliable && "Reliable Talent: at least 10",
    (bonus === undefined || (jack && c.checks?.[ability] === undefined)) && `no ${skill ? `${skill} or ` : ""}${ability.toUpperCase()} check bonus in the scene: +0`].filter(Boolean).join("; ");
  return { m, note, expr: `1d20${reliable ? "min10" : ""}${sgn((bonus ?? 0) - 2 * exh)}${dice.map((l) => l.mods!.check!.dice).join("")}${suffix(m.mode)}` };
}

/** the skill each ability escapes a grapple with */
const ESCAPE: Partial<Record<Ability, string>> = { str: "Athletics", dex: "Acrobatics" };

/** who's ability check: against dc a success or not, and a success ends ends on who (the condition, and any effect on who that holds it). Ending a
 * condition, and stabilizing a creature (stabilize), is an action: who must be able to act, on its own tracked turn. ponytail: two grapplers' holds
 * end on one check, against the higher DC; a Stable creature's 1 HP after 1d4 hours is the app's clock */
export function resolveCheck(scene: Scene, input: CheckInput, rng: Rng = Math.random): Outcome<CheckResult> {
  const s = structuredClone(scene), c = find(s, input.who), ends = input.ends?.trim().toLowerCase() || undefined;
  let skill = input.skill?.trim() || undefined, dc = input.dc;
  if (!c) return { error: `No combatant "${input.who}". In the scene: ${names(s)}.` };
  if (c.dead) return { error: `${c.name} is dead.` };
  if (!inPlay(c)) return { error: `${c.name} is at 0 HP and makes no death saves: it's out, and makes no checks.` };
  // (C20) a skill moved to another ability needs both check bonuses, to take the proficiency out of one and put it on the other
  const prof = input.skill && Object.keys(c.skills ?? {}).find((k) => k.trim().toLowerCase() === input.skill!.trim().toLowerCase()), home = prof ? ownRow(SKILL_ABILITY, prof.trim().toLowerCase()) : undefined;
  const lacks = home && home !== input.ability ? [home, input.ability].find((a) => c.checks?.[a] === undefined) : undefined;
  if (lacks) return { error: `${c.name}'s ${prof} bonus is its ${home!.toUpperCase()} check with its proficiency: to roll it with ${input.ability.toUpperCase()} the scene needs its ${lacks.toUpperCase()} check bonus (checks.${lacks}). Roll ${home!.toUpperCase()} (${prof}), or ${input.ability.toUpperCase()} with no skill.` };
  if (ends && !has(c.conditions, ends)) return { error: `${c.name} isn't ${title(ends)}.` };
  if (ends && input.stabilize) return { error: "One of ends or stabilize: each is its own action." };
  // ending what a grapple holds (Grappled, or a Restrained that comes with it) is escaping that grapple
  const holds = ends ? (s.lasting ?? []).filter((l) => l.on === c.id && has(l.conditions, ends)) : [];
  if (ends === "grappled" || holds.some((l) => l.escape !== undefined || has(l.conditions, "grappled"))) {
    const with_ = ESCAPE[input.ability];
    if (!with_ || (skill && skill.toLowerCase() !== with_.toLowerCase())) return { error: "Escaping a grapple is a Strength (Athletics) or Dexterity (Acrobatics) check." };
    skill = with_;
    const own = holds.filter((l) => l.escape !== undefined).map((l) => l.escape!);
    if (own.length) dc = Math.max(...own); // the grapple's own DC, whatever the call says
  }
  if (ends && dc === undefined) return { error: "ends takes a dc: the check ends the condition on a success." };
  const patient = input.stabilize === undefined ? undefined : find(s, input.stabilize);
  if (input.stabilize !== undefined) {
    if (!patient) return { error: `No combatant "${input.stabilize}". In the scene: ${names(s)}.` };
    if (input.ability !== "wis" || (skill && skill.toLowerCase() !== "medicine")) return { error: "Stabilizing a creature is a Wisdom (Medicine) check." };
    const knocked = (s.lasting ?? []).some((l) => l.on === patient.id && l.name === "Knocked Out");
    if (patient.dead || (!knocked && (patient.hp > 0 || (!patient.dying && !patient.deathSaves)))) return { error: `${patient.name} ${patient.dead ? "is dead" : "is neither at 0 HP making death saves nor knocked out"}: nothing to administer first aid to.` };
    if (patient.stable && !knocked) return { error: `${patient.name} is Stable already.` };
    skill = "Medicine";
    dc = 10;
  }
  if (ends === "unconscious" && c.hp <= 0) return { error: `${c.name} is at 0 HP: no check ends its Unconscious (heal does).` };
  if (ends || patient) {
    const doing = patient ? "stabilize a creature" : `end its ${title(ends!)} condition`, stuck = cantAct(c);
    if (stuck) return { error: `${c.name} is ${title(stuck)}: it can't take the action to ${doing}.` };
    if (s.turn?.tracked && s.turn.actor !== c.id) return { error: `The action to ${doing} is taken on ${c.name}'s own turn.` };
    const acted = takeAction(s, c, input.kit ? "Utilize (Healer's Kit)" : patient ? "Help (stabilize)" : `ending ${title(ends!)}`, input.extraAction, !!input.kit); // Haste's extra action can Utilize
    if (acted) return acted;
  }
  if (input.kit) {
    if (!patient) return { error: "kit is the Healer's Kit's way to stabilize: give stabilize." };
    if (patient.hp > 0) return { error: `${patient.name} has ${patient.hp} HP: a Healer's Kit stabilizes a creature at 0 HP.` };
    const used = spendUse(c, "Healer's Kit");
    if ("error" in used) return used;
    patient.stable = true;
    patient.deathSaves &&= { success: 0, fail: 0 };
    return { scene: s, result: { who: c.name, ability: input.ability, d20: [], total: 0, success: true, text: `${c.name} uses a Healer's Kit: ${patient.name} is Stable (still at 0 HP and Unconscious).${used.text}` } };
  }
  const asked = (["tacticalMind", "peerless", "darkLuck"] as const).filter((k) => input[k]);
  if (asked.length && dc === undefined) return { error: "A feature's die goes on a failed check: give dc." };
  const refused = boostRefused(c, [...asked]);
  if (refused) return refused;
  const bard = input.cuttingWords ? cutter(s, input.cuttingWords, c) : undefined;
  if (bard && "error" in bard) return bard;
  if ((input.strokeOfLuck || input.fate) && dc === undefined) return { error: "Stroke of Luck and the Boon of Fate answer a check that fails or succeeds: give dc." };
  if (input.fatePenalty && !input.fate) return { error: "fatePenalty goes with fate: the Boon of Fate's holder." };
  const unlucky = input.strokeOfLuck ? strokeRefused(c) : undefined;
  if (unlucky) return unlucky;
  const seer = input.fate ? fateHolder(s, input.fate) : undefined;
  if (seer && "error" in seer) return seer;
  // Indomitable Might's floor counts wherever "did it fail?" is asked, so no die is spent on a check the score already passes
  const fl = (t: number) => might(c, input.ability, t).total;
  const helped = (s.lasting ?? []).find((l) => l.on === c.id && l.helpCheck !== undefined && (!l.helpCheck || l.helpCheck.toLowerCase() === skill?.toLowerCase()));
  const r = checkRoll(s, c, input.ability, skill, input.mode, { adv: [...(helped ? ["Help: Advantage"] : []), ...(input.adv ?? []), ...(ends === "grappled" && has(c.traits, "powerful build") ? ["Powerful Build: Advantage"] : [])], dis: input.dis ?? [] }), what = `${c.name}'s ${input.ability.toUpperCase()}${skill ? ` (${title(skill)})` : ""} check`;
  const unplayed = input.d20 ? notPlayer(s, c) : undefined;
  if (unplayed) return unplayed;
  const own = input.d20 && playerFaces(input.d20, r.m.mode, what, r.m.note, rng);
  if (own && "error" in own) return own;
  const first = roll(r.expr, own || rng), lk = luck(c, first, rng), d0 = lk.d, h = dc !== undefined && fl(d0.total) < dc ? heroic(c, input.heroic, d0, rng, (_, t) => t >= dc!) : { d: d0, text: "" }, d = h.d;
  const bi = dc === undefined || fl(d.total) >= dc ? { total: d.total, text: "" } : inspired(c, input.inspired, d.total, rng);
  const more = dc !== undefined && fl(bi.total) < dc ? boost(c, [...asked], bi.total, dc, rng) : { total: bi.total, text: "" };
  const words = bard && (dc === undefined || fl(more.total) >= dc) ? cut(s, bard, rng) : undefined;
  let raw = more.total - (words?.off ?? 0), late = "";
  // Boon of Fate's 2d4 (a penalty can't pull the total under Indomitable Might's floor), then Stroke of Luck: a 20 is no automatic success on a check
  if (seer && dc !== undefined) { const f = fate(seer, input.fatePenalty, raw, dc, fl(raw) >= dc, rng, !!input.fatePenalty && fl(-99) >= dc); raw = f.total; late += f.text; }
  if (input.strokeOfLuck && dc !== undefined && fl(raw) < dc) { const st = stroke(c, raw, d.kept[0]!, (t) => t >= dc!); raw = st.total; late += st.text; }
  const floor = might(c, input.ability, raw), total = floor.total, success = dc === undefined ? undefined : total >= dc;
  if (helped) endLasting(s, (l) => l === helped); // the next check uses it
  const notes = [r.note, floor.note].filter(Boolean).join("; ");
  let text = `${what}: ${d0.text}${lk.text}${h.text}${bi.text}${more.text}${words ? `${words.text}: ${more.total - words.off}` : ""}${late}${floor.text}${dc !== undefined ? ` vs DC ${dc}` : ""}${notes && ` (${notes})`}${success === undefined ? "" : success ? ": success" : ": fail"}.`;
  if (success && ends) {
    const held = (s.lasting ?? []).filter((l) => l.on === c.id && has(l.conditions, ends));
    text += held.map((l) => ` ${l.name} ends on ${c.name}.`).join("") + endLasting(s, (l) => held.includes(l));
    if (has(c.conditions, ends)) { c.conditions = c.conditions!.filter((k) => k.trim().toLowerCase() !== ends); if (!c.conditions.length) delete c.conditions; text += ` ${c.name} is no longer ${title(ends)}.`; }
  }
  if (success && patient) {
    if ((s.lasting ?? []).some((l) => l.on === patient.id && l.name === "Knocked Out")) text += ` ${patient.name} wakes.${endLasting(s, (l) => l.on === patient.id && l.name === "Knocked Out")}`;
    else {
      patient.stable = true;
      patient.deathSaves &&= { success: 0, fail: 0 };
      text += ` ${patient.name} is Stable (still at 0 HP and Unconscious).`;
    }
  }
  return { scene: s, result: { who: c.name, ability: input.ability, ...(skill ? { skill } : {}), d20: d20s(d), total, ...(dc !== undefined ? { dc, success } : {}), text } };
}

/** who: the creatures rolling (everyone not dead or out, by default); rolls: a player's own faces, by creature; surprised: Disadvantage on theirs */
export interface InitiativeInput { /** (C27 review) the fight being tracked is over (the caller's word): its order ends and a new fight is rolled */ newFight?: boolean; who?: string[]; rolls?: { who: string; d20: number[] }[]; surprised?: string[] }

/** Initiative for each creature, a DEX check (its initiative bonus, else checks.dex): Invisible Advantage, Incapacitated Disadvantage. The order
 * (highest first; a tie to the higher bonus, then the order named) becomes the scene's, round 1, for the turn tool.
 * (C27) While a turn is tracked the fight is going: only the creatures not yet in its order roll, and they join it by their totals (after a
 * tie); the round and the turn in progress stay, so no one's turn is refreshed. With no one new it is refused. A fight ends with rest's
 * fightOver, or here (C27 review; "The order of turns is determined at the beginning of combat when everyone rolls Initiative"): with newFight,
 * the caller's word, or by itself once the creatures of its order still up are all player characters or all not (a scene with a player
 * marker: the tool knows no other sides), and then everyone rolls as for any fight's start. ponytail: an ally with no player marker still up
 * keeps the old fight going until newFight says otherwise; an order with no kept totals (a scene stored before C27) takes a newcomer at its end */
export function resolveInitiative(scene: Scene, input: InitiativeInput = {}, rng: Rng = Math.random): Outcome<{ order: { name: string; total?: number }[]; text: string }> {
  const s = structuredClone(scene), ons: Combatant[] = [];
  for (const t of input.who ?? s.combatants.filter(inPlay).map((c) => c.id)) {
    const c = find(s, t);
    if (!c) return { error: `No combatant "${t}". In the scene: ${names(s)}.` };
    if (ons.includes(c)) return { error: `${c.name} is named twice.` };
    ons.push(c);
  }
  if (!ons.length) return { error: "No one to roll Initiative for." };
  // (C27 review) the tracked fight is over: by the caller's word, or with one side of its order left standing
  const up = (s.order ?? []).map((id) => s.combatants.find((c) => c.id === id)).filter((c) => c && c.hp > 0 && !c.dead);
  const won = !!s.order?.length && s.combatants.some((c) => c.player) && new Set(up.map((c) => !!c!.player)).size < 2;
  let ended = !!s.turn?.tracked && (input.newFight || won) ? `The last fight is over (${input.newFight ? "newFight" : "no one of the other side is left standing in its order"}): a new fight, round 1. ` : "";
  // (C27 re-check) "when everyone rolls Initiative": a new fight's order is everyone still up, whoever who named (an arrival alone would be
  // an order of one, and the party gone from it)
  if (ended) {
    const down = ons.filter((c) => !inPlay(c));
    if (input.who) ended += `Everyone still up rolls, whoever who named${down.length ? ` (${down.map((c) => c.name).join(", ")}: down, not rolled)` : ""}. `;
    ons.splice(0, ons.length, ...s.combatants.filter(inPlay));
    if (!ons.length) return { error: "No one to roll Initiative for." };
  }
  const going = !!s.turn?.tracked && !ended, was = going ? s.order ?? [] : [], fresh = ons.filter((c) => !was.includes(c.id)), kept = ons.filter((c) => was.includes(c.id));
  const actor = going ? s.combatants.find((c) => c.id === s.turn!.actor)?.name ?? s.turn!.actor : "";
  if (going && !fresh.length) return { error: `A fight is being tracked (${s.round ? `round ${s.round}, ` : ""}${actor}'s turn), and everyone named is in its order already: Initiative is rolled once a fight, so nothing was rolled and no turn was refreshed. A creature that arrives joins the order: name it in who. If that fight is over (its enemies fled or surrendered, a truce) and a new one starts, say newFight: true: it ends that turn order and everyone rolls, with no rest needed.` };
  for (const x of input.surprised ?? []) { const c = find(s, x); if (!c || !ons.includes(c)) return { error: `"${x}" isn't among those rolling Initiative: surprised names one of them.` }; }
  const rolled: { c: Combatant; total: number; bonus: number; text: string }[] = [], regained: string[] = [];
  for (const c of fresh) {
    const stuck = cantAct(c), surprised = (input.surprised ?? []).some((x) => find(s, x) === c);
    const extra = { adv: [...(has(c.traits, "remarkable athlete") ? ["Remarkable Athlete: Advantage"] : []), ...(has(c.conditions, "invisible") && !bearing(s, c).some((l) => l.mods?.noInvisible) ? ["Invisible: Advantage"] : []), ...(has(c.traits, "feral instinct") ? ["Feral Instinct: Advantage"] : [])], dis: [...(stuck ? [`${title(stuck)}: Disadvantage`] : []), ...(surprised ? ["Surprised: Disadvantage"] : [])] };
    const r = checkRoll(s, { ...c, checks: { ...c.checks, dex: c.initiative ?? c.checks?.dex } } as Combatant, "dex", undefined, undefined, extra);
    const faces = input.rolls?.find((x) => find(s, x.who) === c)?.d20, unplayed = faces ? notPlayer(s, c) : undefined;
    if (unplayed) return unplayed;
    const own = faces && playerFaces(faces, r.m.mode, `${c.name}'s Initiative`, r.m.note, rng);
    if (own && "error" in own) return own;
    const lk = luck(c, roll(r.expr, own || rng), rng), d = lk.d; // (Halfling Luck)
    if (has(c.spent, "boon of fate")) { c.spent = c.spent!.filter((x) => x.trim().toLowerCase() !== "boon of fate"); if (!c.spent.length) delete c.spent; } // (C25) the unlisted use
    const boon = usesOf(c, "Boon of Fate"); // its use comes back when its holder rolls Initiative
    if (boon) boon.left = boon.max;
    // (C21) what comes back "when you roll Initiative", by its trait: Bardic Inspiration up to two uses (Superior Inspiration), Focus Points up
    // to 4 when 3 or fewer are left (Perfect Focus), one Wild Shape use when none is left (Evergreen Wild Shape).
    // (Perfect Focus's "and don't use Uncanny Metabolism": that feature brings every point back, so topping up first loses nothing)
    const bi = usesOf(c, "Bardic Inspiration");
    if (has(c.traits, "superior inspiration") && bi && bi.left < Math.min(2, bi.max)) { bi.left = Math.min(2, bi.max); regained.push(`Superior Inspiration: ${c.name} has ${bi.left} Bardic Inspiration uses`); }
    if (has(c.traits, "perfect focus") && c.focus && c.focus.left <= 3 && c.focus.left < Math.min(4, c.focus.max)) { c.focus.left = Math.min(4, c.focus.max); regained.push(`Perfect Focus: ${c.name} has ${c.focus.left} Focus Points`); }
    if (has(c.traits, "evergreen wild shape") && c.wild && c.wild.left < 1) { c.wild.left = 1; regained.push(`Evergreen Wild Shape: ${c.name} has 1 Wild Shape use`); }
    rolled.push({ c, total: d.total, bonus: c.initiative ?? c.checks?.dex ?? 0, text: `${c.name} ${d.text}${lk.text}${r.note && ` (${r.note.replace(/no DEX check bonus/, "no Initiative bonus")})`}` });
  }
  const order = [...rolled].sort((a, b) => b.total - a.total || b.bonus - a.bonus);
  if (!going) {
    s.order = order.map((x) => x.c.id);
    s.rolled = Object.fromEntries(order.map((x) => [x.c.id, x.total]));
    s.round = 1;
    delete s.turn;
    return { scene: s, result: { order: order.map((x) => ({ name: x.c.name, total: x.total })), text: `${ended}Initiative: ${rolled.map((x) => x.text).join("; ")}. Order: ${order.map((x) => `${x.c.name} ${x.total}`).join(", ")}.${regained.map((x) => ` ${x}.`).join("")}` } };
  }
  // (C27) the fight goes on: each newcomer goes in before the first creature with a lower kept total
  const ids = [...was], totals = { ...(s.rolled ?? {}) };
  for (const x of order) {
    const at = ids.findIndex((id) => totals[id] !== undefined && totals[id]! < x.total);
    if (at < 0) ids.push(x.c.id); else ids.splice(at, 0, x.c.id);
    totals[x.c.id] = x.total;
  }
  s.order = ids;
  s.rolled = totals;
  s.round ??= 1;
  const list = ids.map((id) => ({ name: s.combatants.find((c) => c.id === id)?.name ?? id, ...(totals[id] !== undefined ? { total: totals[id] } : {}) }));
  const called = (cs: Combatant[]) => cs.map((c) => c.name).join(", ");
  return { scene: s, result: { order: list, text: `Initiative: ${rolled.map((x) => x.text).join("; ")}. ${called(fresh)} ${fresh.length > 1 ? "join" : "joins"} the fight${was.length ? " already going" : ""}: its round and turn stay.${kept.length ? ` ${called(kept)} ${kept.length > 1 ? "are" : "is"} already in the order: not rolled again.` : ""} Order: ${list.map((x) => `${x.name}${x.total !== undefined ? ` ${x.total}` : ""}`).join(", ")}. It is still ${actor}'s turn${s.round ? ` (round ${s.round})` : ""}.${was.length ? " (If the earlier fight had ended and this is a new one, say newFight: true instead: everyone rolls.)" : ""}${regained.map((x) => ` ${x}.`).join("")}` } };
}
