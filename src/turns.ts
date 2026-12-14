// The turn's clock (2024): one creature's turn ends and the next one's starts. The ending turn's repeat saves (Hold Person, Hideous Laughter: at
// the end of each of the target's turns), then the new turn's expiries (beginTurn) and its start-of-turn effects: Heroism's temporary HP, Searing
// Smite's burn and its save. Ported from obvious_mimic_runner src/play/timers.ts' tick. Rules paraphrased from the System Reference Document
// 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
import { rollPart } from "./dice.ts";
import type { Rng } from "./dice.ts";
import { exhaustion, has, inPlay } from "./conditions.ts";
import { armored, bearing, checkActs, endLasting } from "./lasting.ts";
import { kill, revive } from "./death.ts";
import { saveThrow } from "./saves.ts";
import { repeated, turnRolls } from "./spells-more.ts";
import type { Thrown } from "./saves.ts";
import { beginTurn, countDown, find, land, names } from "./scene.ts";
import type { Combatant, Lasting, Outcome, Scene } from "./types.ts";

/** l's repeat save on on (mutates s): a success ends l on on; a failure of one with then turns its conditions into those (Sleep's Unconscious),
 * with no more saves. text, " Hold Person: Orc WIS save ...: success. Hold Person ends on Orc. ..." */
function repeatSave(s: Scene, on: Combatant, l: Lasting, rng: Rng): string {
  const t = saveThrow(s, on, l.repeat!.ability, l.repeat!.dc, rng, { against: l.conditions, spell: !!l.repeat!.magic, dis: l.repeat!.dis ? ["Heightened Spell: Disadvantage"] : [] }) as Thrown; // no player's faces: never an error
  const more = repeated(s, on, l, t.saved, rng); // (C23a) a tally of three, a failed repeat's damage
  if (more !== undefined) return ` ${l.name}: ${t.text}.${more}`;
  if (t.saved) return ` ${l.name}: ${t.text}. ${l.name} ends on ${on.name}.${endLasting(s, (x) => x === l)}`;
  if (!l.then) return ` ${l.name}: ${t.text}.`;
  const next = l.then, held = (s.lasting ?? []).filter((x) => x !== l && x.on === on.id).flatMap((x) => x.conditions ?? []).map((k) => k.toLowerCase());
  const drop = (l.conditions ?? []).filter((k) => !held.includes(k.toLowerCase()) && !next.some((n) => n.toLowerCase() === k.toLowerCase())).map((k) => k.toLowerCase());
  on.conditions = [...(on.conditions ?? []).filter((k) => !drop.includes(k.trim().toLowerCase())), ...next.filter((k) => !(on.conditions ?? []).some((x) => x.trim().toLowerCase() === k.toLowerCase()))];
  if (!on.conditions.length) delete on.conditions;
  s.lasting = (s.lasting ?? []).map((x) => (x === l ? { ...x, conditions: next, repeat: undefined, then: undefined } : x)).map((x) => { if (x.repeat === undefined) delete x.repeat; if (x.then === undefined) delete x.then; return x; });
  return ` ${l.name}: ${t.text}. ${on.name} is ${next.join(" and ")}.${checkActs(s, on)}`;
}

/** the end of who's turn (mutates s): who's effects that last until the end of its turn end (endOf), then each effect on it with a repeat save at
 * the end of its turns rolls it */
export function endTurn(s: Scene, who: Combatant, rng: Rng): string {
  const over = (s.lasting ?? []).filter((l) => l.by === who.id && l.endOf && (l.left ?? 0) < 0);
  if (s.effects?.some((e) => e.mastery === "Vex" && e.by === who.id && e.left <= 0)) s.effects = s.effects.filter((e) => !(e.mastery === "Vex" && e.by === who.id && e.left <= 0)); // Vex lasts to this turn's end
  // Rage lasts to the end of its Barbarian's next turn: an attack roll, a forced save or the Bonus Action extends it, else it ends (10 minutes at most)
  const rages = (s.lasting ?? []).filter((l) => l.on === who.id && l.rage);
  let spent = "";
  for (const l of rages) {
    if (l.rage!.fresh) { delete l.rage!.fresh; continue; } // the turn it began on
    const kept = s.turn?.actor === who.id && s.turn.engaged && l.rage!.left > 1;
    if (kept) { l.rage!.left -= 1; continue; }
    spent += ` ${l.name} ends on ${who.name}: ${l.rage!.left > 1 ? "no attack roll, forced save or Bonus Action extended it" : "10 minutes"}.${endLasting(s, (x) => x === l)}`;
  }
  // damage due at the end of this turn (Acid Arrow's and Vitriolic Sphere's later acid: later.ts), dealt as its effect ends
  let acid = "";
  for (const l of over.filter((x) => x.tick?.end && x.on === who.id)) {
    if (!inPlay(who)) continue;
    const r = rollPart(l.tick!.dice, rng), hit = land(s, who, [{ amount: r.total, type: l.tick!.type }], rng);
    acid += ` ${l.name}: ${r.text} ${l.tick!.type}. ${hit.text}`;
  }
  // (C23b) Suffocation: "it gains 1 Exhaustion level at the end of each of its turns"
  for (const l of (s.lasting ?? []).filter((x) => x.on === who.id && x.choke !== undefined)) {
    if (who.dead) continue;
    l.choke! += 1;
    who.exhaustion = Math.min(6, exhaustion(who) + 1);
    acid += ` ${l.name}: ${who.name} gains a level of Exhaustion (${who.exhaustion}${who.exhaustion >= 6 ? ": it dies" : ""}).${who.exhaustion >= 6 ? kill(s, who) : ""}`;
  }
  let text = spent + acid + over.map((l) => ` ${l.name} ends on ${s.combatants.find((c) => c.id === l.on)?.name ?? l.on}.`).join("") + endLasting(s, (l) => over.includes(l));
  for (const l of (s.lasting ?? []).filter((x) => x.on === who.id && x.repeat && !x.repeat.start && !x.repeat.hurtOnly)) if (s.lasting?.includes(l) && who.hp > 0) text += repeatSave(s, who, l, rng);
  return text + turnRolls(s, who, "end", rng);
}

/** the start of who's turn, after beginTurn (mutates s): its spent Recharge abilities roll their d6, Heroism's temporary HP (kept when it already
 * has more), then each tick's damage and its repeat save made at the start */
export function startOfTurn(s: Scene, who: Combatant, rng: Rng): string {
  let text = "";
  // (C25) what a spell told it to do on this turn (Command): said, and its condition given (Grovel's Prone)
  for (const l of (s.lasting ?? []).filter((x) => x.on === who.id && x.told)) {
    if (who.hp <= 0 || who.dead) continue;
    // (C26) {gives}: what its conditions come to on this creature (one immune to Prone can't be made to have it)
    const got = (l.gives ?? []).map((k) => {
      if (has(armored(s, who).immune, k.toLowerCase())) return `can't be ${k} (immune)`;
      if (!has(who.conditions, k.toLowerCase())) who.conditions = [...(who.conditions ?? []), k];
      return `has the ${k} condition`;
    }).join(" and ");
    text += ` ${l.name}: ${l.told!.replaceAll("{who}", who.name).replaceAll("{gives}", got)}`;
  }
  for (const l of (s.lasting ?? []).filter((x) => x.on === who.id && x.temp)) {
    if ((who.tempHp ?? 0) >= l.temp! || has(who.traits, "swarm")) continue; // a swarm gains none
    who.tempHp = l.temp!;
    text += ` ${l.name}: ${who.name} has ${l.temp} temporary HP.`;
  }
  for (const l of (s.lasting ?? []).filter((x) => x.on === who.id && x.mend)) { // (C22) Regenerate: 1 HP at the start of each of its turns
    const block = who.dead ? "dead" : has(who.traits, "swarm") ? "a swarm" : bearing(s, who).find((x) => x.noHeal)?.name;
    if (block || who.hp >= who.maxHp || !inPlay(who) || (l.at0 && who.hp > 0)) continue;
    const up = who.hp <= 0;
    who.hp = Math.min(who.maxHp, who.hp + l.mend!);
    if (up) revive(who);
    text += ` ${l.name}: ${who.name} regains ${l.mend} HP: ${who.hp}/${who.maxHp}${up ? ", and wakes" : ""}.`;
  }
  // (C23b) Heroic Warrior: "you can give yourself Heroic Inspiration whenever you start your turn without it"
  if (has(who.traits, "heroic warrior") && !who.heroic && inPlay(who)) { who.heroic = true; text += ` Heroic Warrior: ${who.name} gives itself Heroic Inspiration.`; }
  // (C23b) damage a creature takes at the start of each of its holder's turns (a Swallow's acid)
  for (const l of (s.lasting ?? []).filter((x) => x.by === who.id && x.tick?.by)) {
    const on = find(s, l.on);
    if (!on || !inPlay(on) || !inPlay(who) || !s.lasting?.includes(l)) continue;
    const r = rollPart(l.tick!.dice, rng), hit = land(s, on, [{ amount: r.total, type: l.tick!.type }], rng);
    text += ` ${l.name}: ${r.text} ${l.tick!.type}. ${hit.text}`;
  }
  for (const l of (s.lasting ?? []).filter((x) => x.on === who.id && ((x.tick && !x.tick.end && !x.tick.by) || x.repeat?.start))) {
    if (!s.lasting?.includes(l) || !inPlay(who)) continue; // a dying creature burns too: a death save failure
    if (l.tick) {
      const r = rollPart(l.tick.dice, rng), hit = land(s, who, [{ amount: r.total, type: l.tick.type }], rng);
      text += ` ${l.name}: ${r.text} ${l.tick.type}. ${hit.text}`;
    }
    if (l.repeat?.start && who.hp > 0) text += repeatSave(s, who, l, rng);
  }
  return text + turnRolls(s, who, "start", rng);
}

/** the creature whose place in the initiative order the current turn holds. A tracked turn holds its creature's. (C30) An untracked action (before
 * any turn call) holds one only when its creature is first in play in the order, which has then had that turn: anyone later still has its turn to
 * come, and the order starts from the top */
function holder(s: Scene): string | undefined {
  const t = s.turn;
  if (!t || t.tracked) return t?.actor;
  return (s.order ?? []).find((id) => s.combatants.some((c) => c.id === id && inPlay(c))) === t.actor ? t.actor : undefined;
}

/** the creature after the current one in the scene's initiative order, skipping the dead and those out at 0 HP (a dying one still takes its
 * turn: its death save); wrapping to the top starts a new round (mutates s.round) */
function upNext(s: Scene): Combatant | { error: string } {
  const order = (s.order ?? []).map((id) => s.combatants.find((c) => c.id === id)).filter((c): c is Combatant => !!c);
  if (!order.length) return { error: "No initiative order in the scene: roll initiative, or name the actor." };
  const held = holder(s), at = order.findIndex((c) => c.id === held);
  for (let i = 1; i <= order.length; i++) {
    const c = order[(at + i) % order.length]!;
    if (!inPlay(c)) continue;
    if (at >= 0 && at + i >= order.length) s.round = (s.round ?? 1) + 1;
    return c;
  }
  return { error: "No one in the initiative order can take a turn." };
}

/** the current turn ends (its creature's end-of-turn saves) and actor's starts (unset: the next in the initiative order), tracked (startTurn's: an
 * attack by anyone else until the next call is off-turn): its expiries, then its start-of-turn effects. Call it at every turn */
export function nextTurn(scene: Scene, actor?: string, rng: Rng = Math.random, skip = false): Outcome<{ actor: string; round?: number; /** the creatures in play a named actor jumped over */ skipped?: string[]; text: string }> {
  const wait = scene.pending && find(scene, scene.pending.by) && find(scene, scene.pending.on) ? scene.pending : undefined; // (a hit whose creature is gone blocks nothing)
  if (wait) return { error: `A hit on ${find(scene, wait.on)!.name} is waiting for its reaction: call react (none lands it as it is) before the next turn.` };
  const s = structuredClone(scene), round = s.round, next = actor === undefined ? upNext(s) : find(s, actor);
  if (!next) return { error: `No combatant "${actor}". In the scene: ${names(s)}.` };
  if ("error" in next) return next;
  const who = next;
  if (who.dead) return { error: `${who.name} is dead: it takes no turns.` };
  if (!inPlay(who)) return { error: `${who.name} is at 0 HP and makes no death saves: it's out, and takes no turns.` };
  // (C26 review) a tracked turn named again for its own creature would hand it a fresh action, Bonus Action and slot: refused while another
  // creature can take a turn, with an initiative order or none. The only one able to act goes on to its next turn
  const others = s.combatants.filter((c) => c.id !== who.id && inPlay(c));
  if (actor !== undefined && s.turn?.tracked && s.turn.actor === who.id && others.length) return { error: `It is ${who.name}'s turn already, and ${others.map((c) => c.name).join(", ")} can still take a turn: ${who.name}'s next turn comes after another creature's. Name that creature${(s.order ?? []).length ? " (or leave actor out to follow the order)" : ""}. Nothing was refreshed.` };
  const order = s.order ?? [], held = holder(s), from = held === undefined ? -1 : order.indexOf(held), to = order.indexOf(who.id);
  // a named actor at or above the place the last turn held is a new round
  if (actor !== undefined && from >= 0 && to >= 0 && to <= from) s.round = (s.round ?? 1) + 1;
  const prev = s.turn?.actor ? s.combatants.find((c) => c.id === s.turn!.actor) : undefined;
  // (C20) a named actor out of order: the creatures still in play whose places are passed over would get no turn. (C29) That is refused unless
  // skip: true, before anything rolls (the ending turn's saves are the table's dice): the real model skipped creatures 8 times in 10 fights and
  // never read the notice
  const skipped: string[] = [];
  // (C20 review, C21) with no place held yet (the fight's first turn, or after an untracked action that holds none), everyone before the named
  // actor in the order is passed over. (C29 review) only a named actor skips anyone (the order's next never does), and the creature whose
  // untracked action it was has acted
  if (actor !== undefined && held === undefined && to > 0) for (const id of order.slice(0, to)) { const gone = find(s, id); if (gone && inPlay(gone) && gone !== prev) skipped.push(gone.name); }
  if (from >= 0 && to >= 0) for (let i = (from + 1) % order.length; i !== to; i = (i + 1) % order.length) {
    const gone = find(s, order[i]!);
    if (gone && inPlay(gone)) skipped.push(gone.name);
  }
  // ponytail: decided before the ending turn's dice, as upNext is: a creature that turn drops (a Warding Bond's share) still counts. Re-filter by inPlay after endTurn if it matters
  if (skipped.length && !skip) return { error: `Naming ${who.name} now would skip ${skipped.join(", ")}: still in play, and getting no turn this round (no death save, no start or end of turn effects). Name ${skipped[0]} (or leave actor out to follow the order). Only if the table really passes ${skipped.length > 1 ? "them" : "it"} over, repeat with skip: true. Nothing was done.` };
  // (C30) an untracked actor whose turn is still to come hasn't had it: nothing ends
  let text = prev && !(held === undefined && order.includes(prev.id)) ? endTurn(s, prev, rng) : "";
  // those out of play (dead, or at 0 HP with no death saves: upNext skips them) take no turn when their places in the order pass, but what lasts
  // to their turns still runs out, what lasts to a turn's end too. The same actor again is a whole round
  if (from >= 0 && to >= 0) for (let i = (from + 1) % order.length; i !== to; i = (i + 1) % order.length) {
    const gone = find(s, order[i]!);
    if (!gone || inPlay(gone)) continue;
    text += countDown(s, gone.id);
    const over = (s.lasting ?? []).filter((l) => l.by === gone.id && l.endOf && (l.left ?? 0) < 0);
    text += over.map((l) => ` ${l.name} ends on ${find(s, l.on)?.name ?? l.on}.`).join("") + endLasting(s, (l) => over.includes(l));
  }
  text += beginTurn(s, who.id, rng);
  s.turn!.tracked = true;
  text += startOfTurn(s, who, rng);
  if (who.deathSaves && !who.stable && !who.dead && who.hp <= 0) text += ` ${who.name} is dying: its death save is due (death_save).`;
  const head = s.round !== undefined && s.round !== round ? `Round ${s.round}. ` : "";
  const passed = skipped.length ? ` Skipped in the initiative order, with no turn this round: ${skipped.join(", ")} (call turn with no actor to follow the order).` : "";
  return { scene: s, result: { actor: who.name, ...(s.round !== undefined ? { round: s.round } : {}), ...(skipped.length ? { skipped } : {}), text: `${head}${who.name}'s turn.${passed}${text}` } };
}
