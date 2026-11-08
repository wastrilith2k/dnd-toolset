// The turn's clock (2024): one creature's turn ends and the next one's starts. The ending turn's repeat saves (Hold Person, Hideous Laughter: at
// the end of each of the target's turns), then the new turn's expiries (beginTurn) and its start-of-turn effects: Heroism's temporary HP, Searing
// Smite's burn and its save. Ported from obvious_mimic_runner src/play/timers.ts' tick. Rules paraphrased from the System Reference Document
// 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
import { rollPart } from "./dice.ts";
import type { Rng } from "./dice.ts";
import { inPlay } from "./conditions.ts";
import { kill } from "./death.ts";
import { checkActs, endLasting } from "./lasting.ts";
import { saveThrow } from "./saves.ts";
import type { Thrown } from "./saves.ts";
import { beginTurn, find, land, names } from "./scene.ts";
import type { Combatant, Lasting, Outcome, Scene } from "./types.ts";

/** l's repeat save on on (mutates s): a success ends l on on; a failure of one with then turns its conditions into those (Sleep's Unconscious),
 * with no more saves. text, " Hold Person: Orc WIS save ...: success. Hold Person ends on Orc. ..." */
function repeatSave(s: Scene, on: Combatant, l: Lasting, rng: Rng): string {
  const t = saveThrow(s, on, l.repeat!.ability, l.repeat!.dc, rng, { spell: true }) as Thrown; // no player's faces: never an error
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
  let text = over.map((l) => ` ${l.name} ends on ${s.combatants.find((c) => c.id === l.on)?.name ?? l.on}.`).join("") + endLasting(s, (l) => over.includes(l));
  for (const l of (s.lasting ?? []).filter((x) => x.on === who.id && x.repeat && !x.repeat.start)) if (s.lasting?.includes(l) && who.hp > 0) text += repeatSave(s, who, l, rng);
  return text;
}

/** who's Regeneration at the start of its turn (mutates s): its HP back, unless a stop type's damage switched it off or it needs 1 HP and is
 * at 0; one that works at 0 HP dies when it starts its turn at 0 and doesn't regenerate */
function regenerate(s: Scene, who: Combatant): string {
  const r = who.regenerate, off = !!who.regenOff;
  delete who.regenOff;
  if (!r || who.dead) return "";
  const works = !off && (who.hp > 0 || !!r.zero);
  if (!works) return who.hp <= 0 && r.zero ? ` ${who.name} doesn't regenerate at 0 HP: it dies.${kill(s, who)}` : off ? ` ${who.name}'s Regeneration doesn't work this turn.` : "";
  const was = who.hp;
  who.hp = Math.min(who.maxHp, who.hp + r.hp);
  return who.hp > was ? ` Regeneration: ${who.name} regains ${who.hp - was} HP: ${who.hp}/${who.maxHp}${was <= 0 ? ", back up" : ""}.` : "";
}

/** the start of who's turn, after beginTurn (mutates s): its spent Recharge abilities roll their d6, Heroism's temporary HP (kept when it already
 * has more), then each tick's damage and its repeat save made at the start */
export function startOfTurn(s: Scene, who: Combatant, rng: Rng): string {
  let text = regenerate(s, who);
  for (const l of (s.lasting ?? []).filter((x) => x.on === who.id && x.temp)) {
    if ((who.tempHp ?? 0) >= l.temp!) continue;
    who.tempHp = l.temp!;
    text += ` ${l.name}: ${who.name} has ${l.temp} temporary HP.`;
  }
  for (const l of (s.lasting ?? []).filter((x) => x.on === who.id && (x.tick || x.repeat?.start))) {
    if (!s.lasting?.includes(l) || !inPlay(who)) continue; // a dying creature burns too: a death save failure
    if (l.tick) {
      const r = rollPart(l.tick.dice, rng), hit = land(s, who, [{ amount: r.total, type: l.tick.type }], rng);
      text += ` ${l.name}: ${r.text} ${l.tick.type}. ${hit.text}`;
    }
    if (l.repeat?.start && who.hp > 0) text += repeatSave(s, who, l, rng);
  }
  return text;
}

/** the creature after the current one in the scene's initiative order, skipping the dead and those out at 0 HP (a dying one still takes its
 * turn: its death save); wrapping to the top starts a new round (mutates s.round) */
function upNext(s: Scene): Combatant | { error: string } {
  const order = (s.order ?? []).map((id) => s.combatants.find((c) => c.id === id)).filter((c): c is Combatant => !!c);
  if (!order.length) return { error: "No initiative order in the scene: roll initiative, or name the actor." };
  const at = s.turn ? order.findIndex((c) => c.id === s.turn!.actor) : -1;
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
export function nextTurn(scene: Scene, actor?: string, rng: Rng = Math.random): Outcome<{ actor: string; round?: number; text: string }> {
  const s = structuredClone(scene), round = s.round, next = actor === undefined ? upNext(s) : find(s, actor);
  if (!next) return { error: `No combatant "${actor}". In the scene: ${names(s)}.` };
  if ("error" in next) return next;
  const who = next;
  if (who.dead) return { error: `${who.name} is dead: it takes no turns.` };
  // a named actor at or above the last one in the initiative order is a new round
  const at = (id?: string) => (id ? (s.order ?? []).indexOf(id) : -1), was = at(s.turn?.actor), now = at(who.id);
  if (actor !== undefined && was >= 0 && now === was && (s.order ?? []).length > 1 && s.turn?.tracked) return { error: `It is ${who.name}'s turn already: name the next creature (or leave actor out).` };
  if (actor !== undefined && was >= 0 && now >= 0 && now <= was) s.round = (s.round ?? 1) + 1;
  const prev = s.turn?.actor ? s.combatants.find((c) => c.id === s.turn!.actor) : undefined;
  let text = prev ? endTurn(s, prev, rng) : "";
  text += beginTurn(s, who.id, rng);
  s.turn!.tracked = true;
  text += startOfTurn(s, who, rng);
  if (who.deathSaves && !who.stable && !who.dead && who.hp <= 0) text += ` ${who.name} is dying: its death save is due (death_save).`;
  const head = s.round !== undefined && s.round !== round ? `Round ${s.round}. ` : "";
  return { scene: s, result: { actor: who.name, ...(s.round !== undefined ? { round: s.round } : {}), text: `${head}${who.name}'s turn.${text}` } };
}
