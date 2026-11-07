// The turn's clock (2024): one creature's turn ends and the next one's starts. The ending turn's repeat saves (Hold Person, Hideous Laughter: at
// the end of each of the target's turns), then the new turn's expiries (beginTurn) and its start-of-turn effects: Heroism's temporary HP, Searing
// Smite's burn and its save. Ported from obvious_mimic_runner src/play/timers.ts' tick. Rules paraphrased from the System Reference Document
// 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
import { rollPart } from "./dice.ts";
import type { Rng } from "./dice.ts";
import { endLasting } from "./lasting.ts";
import { saveThrow } from "./saves.ts";
import type { Thrown } from "./saves.ts";
import { beginTurn, find, land, names } from "./scene.ts";
import type { Combatant, Lasting, Outcome, Scene } from "./types.ts";

/** l's repeat save on on (mutates s): a success ends l on on. text, " Hold Person: Orc WIS save ...: success. Hold Person ends on Orc. ..." */
function repeatSave(s: Scene, on: Combatant, l: Lasting, rng: Rng): string {
  const t = saveThrow(s, on, l.repeat!.ability, l.repeat!.dc, rng, { spell: true }) as Thrown; // no player's faces: never an error
  return ` ${l.name}: ${t.text}.${t.saved ? ` ${l.name} ends on ${on.name}.${endLasting(s, (x) => x === l)}` : ""}`;
}

/** the end of who's turn (mutates s): each effect on it with a repeat save at the end of its turns rolls it */
export function endTurn(s: Scene, who: Combatant, rng: Rng): string {
  let text = "";
  for (const l of (s.lasting ?? []).filter((x) => x.on === who.id && x.repeat && !x.repeat.start)) if (s.lasting?.includes(l) && who.hp > 0) text += repeatSave(s, who, l, rng);
  return text;
}

/** the start of who's turn, after beginTurn (mutates s): Heroism's temporary HP (kept when it already has more), then each tick's damage and its
 * repeat save made at the start */
export function startOfTurn(s: Scene, who: Combatant, rng: Rng): string {
  let text = "";
  for (const l of (s.lasting ?? []).filter((x) => x.on === who.id && x.temp)) {
    if ((who.tempHp ?? 0) >= l.temp!) continue;
    who.tempHp = l.temp!;
    text += ` ${l.name}: ${who.name} has ${l.temp} temporary HP.`;
  }
  for (const l of (s.lasting ?? []).filter((x) => x.on === who.id && (x.tick || x.repeat?.start))) {
    if (!s.lasting?.includes(l) || who.hp <= 0) continue;
    if (l.tick) {
      const r = rollPart(l.tick.dice, rng), hit = land(s, who, [{ amount: r.total, type: l.tick.type }], rng);
      text += ` ${l.name}: ${r.text} ${l.tick.type}. ${hit.text}`;
    }
    if (l.repeat?.start && who.hp > 0) text += repeatSave(s, who, l, rng);
  }
  return text;
}

/** the current turn ends (its creature's end-of-turn saves) and actor's starts, tracked (startTurn's: an attack by anyone else until the next call
 * is off-turn): its expiries, then its start-of-turn effects. The app calls it from its initiative order, at every turn */
export function nextTurn(scene: Scene, actor: string, rng: Rng = Math.random): Outcome<{ actor: string; text: string }> {
  const s = structuredClone(scene), who = find(s, actor);
  if (!who) return { error: `No combatant "${actor}". In the scene: ${names(s)}.` };
  const prev = s.turn?.actor ? s.combatants.find((c) => c.id === s.turn!.actor) : undefined;
  let text = prev ? endTurn(s, prev, rng) : "";
  text += beginTurn(s, who.id);
  s.turn!.tracked = true;
  text += startOfTurn(s, who, rng);
  if (who.dying && who.deathSaves && !who.stable && !who.dead && who.hp <= 0) text += ` ${who.name} is dying: its death save is due (death_save).`;
  return { scene: s, result: { actor: who.name, text: `${who.name}'s turn.${text}` } };
}
