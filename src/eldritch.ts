// A Warlock's Eldritch Smite invocation: once a turn on a hit with the pact weapon, a Pact Magic slot adds 1d8 Force + 1d8 a slot level, and can knock a
// Huge or smaller target Prone. Not a spell, no Bonus Action. Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC
// (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
import { cantAct, has, title } from "./conditions.ts";
import { roll } from "./dice.ts";
import type { Rng } from "./dice.ts";
import { armored, checkActs } from "./lasting.ts";
import { find, land, names } from "./scene.ts";
import type { SmiteInput, SmiteResult } from "./smite.ts";
import type { Outcome, Scene } from "./types.ts";

/** ponytail: that the hit was with the pact weapon is the caller's; a ranged pact weapon's hit isn't remembered */
export function eldritchSmite(scene: Scene, input: SmiteInput & { level: number }, rng: Rng = Math.random): Outcome<SmiteResult> {
  const s = structuredClone(scene), by = find(s, input.caster);
  if (!by) return { error: `No combatant "${input.caster}". In the scene: ${names(s)}.` };
  if (!has(by.traits, "eldritch smite")) return { error: `${by.name} has no Eldritch Smite (the trait).` };
  const stuck = cantAct(by);
  if (stuck) return { error: `${by.name} is ${title(stuck)}: it can't act.` };
  const t = s.turn?.actor === by.id ? s.turn : undefined;
  if (t?.eldritch) return { error: "Eldritch Smite is once a turn." };
  const last = t?.lastHit, on = last && find(s, last.on);
  if (!t || !last || !on) return { error: `Eldritch Smite follows a melee weapon hit, right after it: ${by.name}'s last attack this turn wasn't one.` };
  if (input.target && find(s, input.target)?.id !== on.id) return { error: `Eldritch Smite strikes the creature just hit: ${on.name}.` };
  if (on.hp <= 0) return { error: `${on.name} is at 0 HP: no smite needed.` };
  const slot = by.slots?.find((x) => x.pact && x.level === input.level && x.left > 0);
  if (!slot) return { error: `${by.name} has no level ${input.level} Pact Magic slot left.` };
  slot.left -= 1;
  t.eldritch = true;
  const dice = `${(1 + input.level) * (last.crit ? 2 : 1)}d8${last.great ? "min3" : ""}`, r = roll(dice, rng);
  const l = land(s, on, [{ amount: r.total, type: "force" }], rng, { prior: last, crit: last.crit, knockOut: last.knockOut });
  last.dealt += l.dealt;
  if (l.conc) last.conc = l.conc;
  let prone = "";
  if (on.hp > 0 && on.size !== "Gargantuan" && !has(on.conditions, "prone") && !has(armored(s, on).immune, "prone")) {
    on.conditions = [...(on.conditions ?? []), "Prone"];
    prone = ` ${on.name} is Prone.`;
  }
  const text = `Eldritch Smite (a level ${input.level} Pact slot, ${slot.left} left): ${r.text} force. ${l.text}${prone}${checkActs(s, on)}`;
  return { scene: s, result: { caster: by.name, spell: "Eldritch Smite", level: input.level, target: on.name, dice: r.text, damage: { amount: l.amount, dealt: l.dealt }, hp: on.hp, dropped: l.dropped, text } };
}
