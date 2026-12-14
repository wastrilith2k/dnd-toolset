// The Bonus Action (2024): one a turn, on its creature's own turn; and the Unarmed Strikes made outside the Attack action (Flurry of Blows',
// Martial Arts'). Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd),
// licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
import { cantAct, has } from "./conditions.ts";
import type { Rng } from "./dice.ts";
import { bearing } from "./lasting.ts";
import { dropHeld, holding } from "./ready.ts";
import { beginTurn } from "./scene.ts";
import { lacks, owns } from "./owns.ts";
import { spendUse, usesOf } from "./uses.ts";
import type { Bar, Combatant, Scene, Turn } from "./types.ts";

/** what lets by take an action or a Bonus Action on a turn, not both ("Slow", "Dazed"), if anything does */
export const eitherOnly = (s: Scene, by: Combatant): string | undefined =>
  bearing(s, by).some((l) => l.name === "Slow") ? "Slow" : has(by.conditions, "dazed") ? "Dazed" : undefined;

/** (C30) the effect that bars by from kind now, by name. A reaction: for as long as it lasts (Slow's noReact, Confusion). A Bonus Action:
 * Confusion's for as long as it lasts; Command's Halt on the turn it is for. An action: that turn, and a Confusion turn whose d10 was 1 to 6, on
 * by's own tracked turn only (before a turn is tracked nothing says it is its turn) */
export function barredBy(s: Scene, by: Combatant, kind: Bar): string | undefined {
  const own = !!s.turn?.tracked && s.turn.actor === by.id;
  return s.lasting?.find((l) => l.on === by.id && (l.bars?.includes(kind) || (kind === "reaction" && l.noReact))
    // Halt's record is there from the failed save: the turn it is for is the one its start counts down to -1
    && (l.told === undefined ? kind !== "action" || own : own && (l.left ?? 0) < 0))?.name;
}
const cant = (by: Combatant, kind: "an action" | "a Bonus Action", effect: string, what: string) => ({ error: `${by.name} can't take ${kind} (${effect}): ${what} takes one. Nothing was done.` });
/** why by's action for what is barred, if it is */
export const barredAction = (s: Scene, by: Combatant, what: string): { error: string } | undefined => {
  const effect = barredBy(s, by, "action");
  return effect === undefined ? undefined : cant(by, "an action", effect, what);
};

/** by acts on a tracked turn that isn't its own */
export const offTurn = (s: Scene, by: Combatant) => !!s.turn?.tracked && s.turn.actor !== by.id;

/** why by can't take kind ("its action", "a Bonus Action") for what off its own tracked turn: "On your turn, you can move ... and take one
 * action"; "You can take only one Bonus Action on your turn". pass: what the rules do give off a turn went with the call (a legendary action,
 * a Reaction its caller spends and checks), or nothing of by's pays (free: an item, a spell already cast) */
const notTurn = (s: Scene, by: Combatant, what: string, kind: string, pass?: boolean): { error: string } | undefined =>
  !offTurn(s, by) || pass ? undefined : { error: `It's not ${by.name}'s turn (it is ${s.combatants.find((c) => c.id === s.turn!.actor)?.name ?? s.turn!.actor}'s): ${what} takes ${kind}, on its own turn. Off its turn a creature has its Reaction (a reaction spell, a readied spell's release, an Opportunity Attack) and a legendary action if it has them. Call turn when its turn starts.` };

/** (C28) the call's casting is Divine Intervention's (free: "Divine Intervention", tools.ts): "As a Magic action, choose any Cleric spell ... As
 * part of the same action, you cast that spell", so it takes the Magic action whatever the spell's own casting time (Healing Word's Bonus Action).
 * ponytail: that the spell is a Cleric spell and isn't a Reaction is the model's (freecast.ts says so; no class spell list here), and a 1-minute
 * spell's text still says its own casting time; upgrade: a class column and a casting-time column on the spell tables */
const divine = (s: Scene) => (s.freeCast ?? "").trim().toLowerCase() === "divine intervention";

/** by's Bonus Action taken for what (mutates s), or why it can't be: one a turn, on by's own tracked turn (off it: refused, unless pass, and
 * then nothing is counted). Slowed or Dazed, not with an action that turn too. Untracked play counts nothing */
export function takeBonus(s: Scene, by: Combatant, what: string, pass?: boolean): { error: string } | undefined {
  if (divine(s)) return takeMagic(s, by, what, undefined, pass);
  const t = s.turn, off = notTurn(s, by, what, "a Bonus Action", pass);
  if (off) return off;
  const barred = offTurn(s, by) ? undefined : barredBy(s, by, "bonus"); // (off its turn, only what passes is left: no Bonus Action of its own)
  if (barred !== undefined) return cant(by, "a Bonus Action", barred, what);
  if (!t?.tracked || t.actor !== by.id) return undefined;
  if (t.bonus) return { error: `${by.name} has used its Bonus Action this turn (${t.bonus}): ${what} takes one too.` };
  const one = t.attacks || t.magic || t.acted || t.also ? eitherOnly(s, by) : undefined;
  if (one) return { error: `${by.name} (${one}) takes an action or a Bonus Action this turn, not both: it has ${t.magic ? "taken the Magic action" : t.acted ? `taken its action (${t.acted})` : "attacked"}.` };
  t.bonus = what;
  return undefined;
}

/** whether by's actions and spell slot are counted: its own tracked turn (C20: with or without attacksPerAction, which only sets how many
 * attacks its Attack action has: one when unset) */
const counted = (s: Scene, by: Combatant) => !!s.turn?.tracked && s.turn.actor === by.id;

/** (C25) by's Multiattack lets it use what in place of one attack: named in its swaps (spell: "Spellcasting" there covers any spell), or a
 * uses or recharge entry with replaces. "It can replace one attack with a use of Spellcasting to cast Scorching Ray" (the SRD 5.2.1's Adult
 * Red Dragon, CC-BY-4.0) */
export const swapOf = (by: Combatant, what: string, spell = false): { attacks: number; any: boolean } | undefined => {
  const k = what.trim().toLowerCase(), same = (x: string) => x.trim().toLowerCase() === k;
  for (const x of by.swaps ?? []) {
    const name = typeof x === "string" ? x : x.name;
    if (same(name) || (spell && name.trim().toLowerCase() === "spellcasting")) return { attacks: typeof x === "string" ? 1 : Math.max(1, x.attacks ?? 1), any: typeof x !== "string" && !!x.any };
  }
  return usesOf(by, what)?.replaces || by.recharge?.some((r) => same(r.name) && r.replaces) ? { attacks: 1, any: false } : undefined;
};

/** (C25) the swap sw taken on by's own tracked turn t (mutates): "It can replace one attack": one swap a turn unless the sheet says any;
 * "replace two attacks": both must be left. text: its sentence, also kept on the turn (swapped) */
export function takeSwap(s: Scene, t: Turn, by: Combatant, what: string, sw: { attacks: number; any: boolean }, extra?: boolean): { error: string } | { text: string } {
  if (t.swapped && !sw.any) return { error: `${by.name}'s Multiattack replaces one attack a turn, and ${t.swapped.name} was it: ${what} now would take its action.` };
  const per = bearing(s, by).some((l) => l.noReact) ? 1 : by.attacksPerAction ?? 1, left = per * (t.actions ?? 1) - (t.attacks ?? 0);
  if (sw.attacks > 1 && left < sw.attacks) return { error: `${what} replaces ${sw.attacks === 2 ? "two" : sw.attacks} attacks of ${by.name}'s Multiattack: it has ${left === 1 ? "one left" : `${Math.max(0, left)} left`} this turn.` };
  let one: { text: string } | { error: string } = { text: "" };
  for (let i = 0; i < sw.attacks; i++) { one = countAttack(t, by, per, extra, eitherOnly(s, by), hasted(s, by), barredBy(s, by, "action")); if ("error" in one) return one; }
  const n = t.attacks ?? 0, of = per * (t.actions ?? 1);
  const text = sw.attacks > 1 ? ` ${what} in place of ${sw.attacks === 2 ? "two" : sw.attacks} attacks (attacks ${n - sw.attacks + 1} ${sw.attacks === 2 ? "and" : "to"} ${n} of ${of}).` : ` ${what} in place of one attack (${one.text.trim().replace(/\.$/, "").toLowerCase()}).`;
  t.swapped = { name: what, text };
  return { text };
}

/** (C27) by's Multiattack uses what besides its attacks (Combatant.also; spell: "Spellcasting" there covers any spell): "The mummy makes two
 * Rotting Fist attacks and uses Dreadful Glare" (the SRD 5.2.1's Mummy, CC-BY-4.0). Taken on by's own tracked turn (mutates s): true when it
 * came with the Multiattack, so it takes no action of its own; undefined when it is no part of one (not named, or the turn's action is
 * already another: then it is an action like any other).
 * ponytail: counted, not sequenced: nothing checks that the attacks are made too, which of a choice is "available", or a second Attack action's
 * second use (Action Surge on a monster); a per-action count on the Turn would */
function takeAlso(s: Scene, by: Combatant, what: string, spell: boolean): { error: string } | true | undefined {
  const t = s.turn!, k = what.trim().toLowerCase(), names = by.also ?? [];
  if (!names.some((n) => n.trim().toLowerCase() === k || (spell && n.trim().toLowerCase() === "spellcasting")) || t.magic || t.acted) return undefined;
  const times = Math.max(1, by.alsoTimes ?? 1);
  if ((t.also ?? 0) >= times) return { error: `${by.name}'s Multiattack uses ${names.join(" or ")} ${times === 1 ? "once" : `${times} times`} besides its attacks, and it has this turn (${t.alsoWhat}): ${what} now would take another action.` };
  t.also = (t.also ?? 0) + 1;
  t.alsoWhat = what;
  return true;
}

/** (C27) by's sheet says it casts what as a Bonus Action: a uses entry named for the spell, or a recharge entry that casts it, with bonus */
const bonusCast = (by: Combatant, what: string): boolean => {
  const k = what.trim().toLowerCase(), is = (x: string) => x.trim().toLowerCase() === k;
  return !!usesOf(by, what)?.bonus || !!by.recharge?.some((r) => r.bonus && r.casts?.some(is));
};

/** the Magic action taken for what (mutates s): one a turn, as Action Surge's action can't be it. After an Attack action it needs extra: Action
 * Surge (once a turn). Off by's own tracked turn: refused unless pass (notTurn) */
export function takeMagic(s: Scene, by: Combatant, what: string, extra?: boolean, pass?: boolean): { error: string } | undefined {
  if (holding(s, by, what)) return undefined; // a readied spell's release: its Reaction, no action (ready.ts)
  if (bonusCast(by, what) && !divine(s)) return takeBonus(s, by, what, pass); // (C27) "Bonus Actions: Charm. The vampire casts Charm Person"
  const off = notTurn(s, by, what, "the Magic action", pass) ?? barredAction(s, by, what);
  if (off) return off;
  if (!counted(s, by)) return undefined;
  const t = s.turn!;
  const also = takeAlso(s, by, what, true); // (C27) a spell its Multiattack uses besides its attacks
  if (also) return also === true ? undefined : also;
  // (C25) a spell its Multiattack takes in place of one attack: one of the Attack action's attacks, not the Magic action. One a turn
  const sw = swapOf(by, what, true);
  if (sw && !t.acted && (!t.magic || t.attacks)) {
    const one = takeSwap(s, t, by, what, sw, extra); // (the casting says it: slots.ts castSlot)
    return "error" in one ? one : undefined;
  }
  if (t.magic) return { error: `${by.name} has taken its Magic action this turn (${t.magic}): Action Surge's extra action can't be the Magic action.` };
  const one = t.bonus ? eitherOnly(s, by) : undefined;
  if (one) return { error: `${by.name} (${one}) takes an action or a Bonus Action this turn, not both: its Bonus Action is used (${t.bonus}).` };
  if (t.attacks || t.acted || t.also) {
    if (!extra || t.surged) return { error: `${by.name} ${t.attacks ? "has attacked" : t.also ? `has begun its Multiattack (${t.alsoWhat})` : `has taken its action (${t.acted})`} this turn: ${what} takes the Magic action too.${t.surged ? " Action Surge is used." : hint(by, " Only Action Surge (once a turn) gives another action: extraAction: true.")}` };
    const paid = surge(s, by);
    if (paid) return paid;
  }
  t.magic = what;
  return undefined;
}

/** (C25) what a refusal says of Action Surge: nothing to a creature that has none (owns.ts) */
const hint = (by: Combatant, text: string) => (owns(by, "Action Surge") ? text : "");

/** Action Surge used for this turn (mutates s): by must have it (owns.ts); its use is spent when by lists it (uses.ts) */
function surge(s: Scene, by: Combatant): { error: string } | undefined {
  const paid = lacks(by, "Action Surge") ?? spendUse(by, "Action Surge");
  if ("error" in paid) return paid;
  s.turn!.surged = true;
  return undefined;
}

/** one of by's Attack-action attacks on its turn (attacksPerAction: per), counted (mutates turn): extraAction opens another Attack action once
 * the first one's attacks are made (Action Surge, once a turn). text: " Attack 2 of 3." */
export function countAttack(turn: Turn, by: Combatant, per: number, extraAction?: boolean, one?: string, haste?: boolean, /** (C30) barredBy's "action" */ barred?: string): { text: string } | { error: string } {
  if (barred !== undefined) return cant(by, "an action", barred, "an attack");
  if (one && turn.bonus) return { error: `${by.name} (${one}) takes an action or a Bonus Action this turn, not both: its Bonus Action is used (${turn.bonus}).` };
  // after the Magic action, the Attack action itself is Action Surge's
  const surging = !turn.attacks && !!(turn.magic || turn.acted);
  if (surging && (!extraAction || turn.surged) && haste && !turn.hasted) { // Haste's one attack, after Hide or a spell
    turn.hasted = true;
    return { text: " Haste's one attack." };
  }
  if (surging && (!extraAction || turn.surged)) return { error: `${by.name} has taken ${turn.magic ? "its Magic action" : "its action"} this turn (${turn.magic ?? turn.acted}): ${turn.surged ? "Action Surge is used" : owns(by, "Action Surge") ? "only Action Surge (once a turn) gives another action: extraAction: true" : "that is its one action"}.` };
  const more = !surging && !!extraAction && !turn.surged && (turn.actions ?? 1) < 2 && (turn.attacks ?? 0) >= per * (turn.actions ?? 1);
  const actions = (turn.actions ?? 1) + (more ? 1 : 0);
  if ((turn.attacks ?? 0) >= per * actions && haste && !turn.hasted && !surging && !more) { // Haste's action: one attack, apart from the Attack action's
    turn.hasted = true;
    return { text: " Haste's one attack." };
  }
  if ((turn.attacks ?? 0) >= per * actions)
    return { error: `${by.name} has made its ${per * actions} attack${per * actions === 1 ? "" : "s"} for its Attack action${actions > 1 ? "s" : ""} this turn.${actions < 2 && !turn.surged ? (owns(by, "Action Surge") ? " Only Action Surge (once a turn) gives another: extraAction: true." : "") : turn.surged && actions < 2 ? " Action Surge is used." : ""}${by.attacksPerAction === undefined ? ` If ${by.name}'s sheet or stat block gives it more attacks an action (Extra Attack, Multiattack), the scene says so in its attacksPerAction, which is unset: the app sets it, this call can't.` : ""}` };
  if (surging || more) {
    const paid = lacks(by, "Action Surge") ?? spendUse(by, "Action Surge");
    if ("error" in paid) return paid;
    turn.surged = true;
  }
  turn.actions = actions;
  turn.attacks = (turn.attacks ?? 0) + 1;
  return { text: ` Attack ${turn.attacks} of ${per * actions}.` };
}

/** legendaryAction on a call that may name no creature (heal, damage): by is needed, able to act, and its legendary action is taken */
export const legendaryOf = (s: Scene, by: Combatant | undefined): { error: string } | undefined =>
  !by ? { error: "legendaryAction needs by: the creature taking it." } : cantAct(by) ? { error: `${by.name} is ${cantAct(by)}: it can't take a legendary action.` } : takeLegendary(s, by);

/** a legendary action of by's taken (mutates s): its own checks and its use, as attack's. Counted on a tracked turn only */
export function takeLegendary(s: Scene, by: Combatant): { error: string } | undefined {
  if (!by.legendaryActions) return { error: `${by.name} has no legendary actions.` };
  const t = s.turn;
  if (!t?.tracked) return undefined;
  if (t.actor === by.id) return { error: `A legendary action comes at the end of another creature's turn, not ${by.name}'s own.` };
  if (by.legendaryTurn === t.actor) return { error: `${by.name} has taken a legendary action after this turn already: one after each other creature's turn.` };
  if (by.legendaryActions - (by.legendarySpent ?? 0) < 1) return { error: `${by.name} has no legendary action left this round: they come back at the start of its turn.` };
  by.legendarySpent = (by.legendarySpent ?? 0) + 1;
  by.legendaryTurn = t.actor;
  return undefined;
}

/** by is under Haste: one more action each turn, for one attack, Dash, Disengage, Hide or Utilize */
export const hasted = (s: Scene, by: Combatant) => bearing(s, by).some((l) => l.mods?.haste);

/** any other action (Hide, Dodge) taken for what (mutates s): the turn's one action, or after another, Action Surge's (extra). Off by's own
 * tracked turn: refused unless pass (notTurn) */
export function takeAction(s: Scene, by: Combatant, what: string, extra?: boolean, hasteOk?: boolean, pass?: boolean): { error: string } | undefined {
  const off = notTurn(s, by, what, "its action", pass) ?? barredAction(s, by, what);
  if (off) return off;
  if (!counted(s, by)) return undefined;
  const t = s.turn!;
  const also = takeAlso(s, by, what, false); // (C27) an action its Multiattack uses besides its attacks
  if (also) return also === true ? undefined : also;
  const one = t.bonus ? eitherOnly(s, by) : undefined, had = t.magic ?? t.acted ?? (t.attacks ? "an attack" : t.also ? `its Multiattack's ${t.alsoWhat}` : undefined);
  if (one) return { error: `${by.name} (${one}) takes an action or a Bonus Action this turn, not both: its Bonus Action is used (${t.bonus}).` };
  if (had) {
    if (!extra && hasteOk && hasted(s, by) && !t.hasted) t.hasted = true; // Haste's extra action: Hide, Dash, Disengage, Utilize, or one attack
    else {
      if (!extra || t.surged) return { error: `${by.name} has taken its action this turn (${had}): ${what} needs another.${t.surged ? " Action Surge is used." : hint(by, " Only Action Surge (once a turn) gives one: extraAction: true.")}${hasted(s, by) && !t.hasted ? " Haste's action takes only Hide, Dash, Disengage, Utilize or one attack." : ""}` };
      const paid = surge(s, by);
      if (paid) return paid;
    }
  }
  t.acted = what; // ponytail: a third action can't happen (one Surge a turn), so one name is enough
  return undefined;
}

/** a spell made as an attack and a save (Ice Knife and its burst) is one casting: whether this half's other half already paid for it (mutates s,
 * using it up). Else the caller takes the casting's action and slot, then pairs this half (pair) */
export function paired(s: Scene, by: Combatant, name: string, half: "attack" | "save", level?: number): boolean | { error: string } {
  const h = holding(s, by, name)?.held!.half ? holding(s, by, name)! : undefined; // readied (ready.ts): the hold keeps the pairing, on any turn
  if (h && h.held!.half !== "both" && h.held!.half !== half) {
    if (level !== undefined && level !== h.held!.level) return { error: `${name}'s attack and burst are one casting, at the same slot level: ${h.held!.level}, not ${level}.` };
    dropHeld(s, by, h);
    return true;
  }
  const p = s.turn?.paired;
  if (!p || p.by !== by.id || p.name !== name || p.half === half) return false;
  if (level !== undefined && level !== p.level) return { error: `${name}'s attack and burst are one casting, at the same slot level: ${p.level}, not ${level}.` };
  delete s.turn!.paired;
  return true;
}
export const pair = (s: Scene, by: Combatant, name: string, half: "attack" | "save", level: number, rng?: Rng): string => {
  const h = holding(s, by, name);
  if (h?.held!.half === "both") { h.held!.half = half; return ""; } // a readied release: the other half is still held
  const began = s.turn ? "" : beginTurn(s, by.id, rng); // untracked, before any turn: the caster's turn starts, as its attack would start it
  if (s.turn!.actor === by.id) s.turn!.paired = { name, half, by: by.id, level };
  return began;
};

/** Quickened Spell's rule: it can't follow a level 1+ spell on the same turn, and none can follow it. Kept on any tracked turn, for its own
 * creature (mutates s). level: this casting's (0: a cantrip, or a spell already running) */
export function spellRule(s: Scene, by: Combatant, what: string, level: number, quick?: boolean): { error: string } | undefined {
  const t = s.turn;
  if (!t?.tracked || t.actor !== by.id) return undefined;
  if (quick && t.leveled) return { error: `${by.name} has cast a level 1+ spell this turn (${t.leveled}): Quickened Spell can't be used after it.` };
  if (level >= 1 && t.quickened) return { error: `${by.name} used Quickened Spell this turn (${t.quickened}): no level 1+ spell after it, so ${what} can't be cast.` };
  if (quick) t.quickened = what;
  if (level >= 1) t.leveled = what;
  return undefined;
}

/** this turn's one spell slot spent on what (mutates s) */
export function takeSlot(s: Scene, by: Combatant, what: string): { error: string } | undefined {
  if (!counted(s, by)) return undefined;
  const t = s.turn!;
  if (t.slot) return { error: `On a turn ${by.name} can spend only one spell slot: ${t.slot} spent it, so ${what} can't be cast.` };
  t.slot = what;
  return undefined;
}

/** a Flurry of Blows strike or Martial Arts' Bonus Action strike (mutates s), refused when by can't make it. off: it's off by's turn */
export function bonusStrike(s: Scene, by: Combatant, o: { flurry?: boolean; martialArts?: boolean }, off = false): { error: string } | undefined {
  if (o.flurry && o.martialArts) return { error: "One of flurry or martialArts: each is its own strike." };
  const own = !off && s.turn?.actor === by.id ? s.turn : undefined;
  if (o.flurry) {
    if (!own?.flurry) return { error: `${by.name} has no Flurry of Blows strike to make (the focus tool's flurry, on its turn).` };
    own.flurry! -= 1;
  }
  if (o.martialArts) {
    if (!has(by.traits, "martial arts")) return { error: `${by.name} has no Martial Arts (the trait).` };
    if (by.armor || by.shield) return { error: `Martial Arts needs no armor and no Shield: ${by.name} has ${by.armor ? "armor" : "a Shield"}.` };
    if (off) return { error: `Martial Arts' strike is a Bonus Action: on ${by.name}'s own turn.` };
    return takeBonus(s, by, "Martial Arts");
  }
  return undefined;
}
