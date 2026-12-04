// A stat block's hit riders (C22): what an attack's hit does besides its damage, as the sentence after "Hit:" says it (Attack.riders). "If the
// target is a Medium or smaller creature, it has the Prone condition" (a Wolf's Bite); "it has the Grappled condition (escape DC 12). While
// Grappled, the target has the Restrained condition" (a Crocodile's); "if ... moved 20+ feet straight toward it immediately before the hit,
// the target takes an extra 3 (1d6) Piercing damage and has the Prone condition" (a Boar's Gore). The attack tool applies them on a hit, and
// on a held hit when it lands (pending.ts). Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC
// (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
import { doubled, rollPart } from "./dice.ts";
import type { Rng } from "./dice.ts";
import { has, inPlay, title } from "./conditions.ts";
import { armored, checkActs } from "./lasting.ts";
import { saveThrow } from "./saves.ts";
import type { Thrown } from "./saves.ts";
import { land } from "./scene.ts";
import type { Attack, Combatant, Rider, Scene, Size } from "./types.ts";

const SIZES: Size[] = ["Tiny", "Small", "Medium", "Large", "Huge", "Gargantuan"];
/** Bloodied: at half its Hit Points or fewer */
export const bloodied = (c: Combatant) => c.hp <= c.maxHp / 2;
/** a target with no size in the scene passes (as a grapple's size check does) */
const tooBig = (r: Rider, on: Combatant) => !!r.size && !!on.size && SIZES.indexOf(on.size) > SIZES.indexOf(r.size);
const meets = (r: Rider, on: Combatant, charged?: boolean) => (!r.charge || !!charged) && (!r.bloodied || bloodied(on)) && !tooBig(r, on);

/** atk with the dice this hit rolls: a rider's other dice for its first damage part, on a charge (a Goat's Ram) or against a Bloodied target
 * (a Blood Hawk's Beak) */
export function riderDice(atk: Attack, on: Combatant, charged?: boolean): Attack {
  const r = (atk.riders ?? []).find((x) => x.dice && meets(x, on, charged));
  return r ? { ...atk, damage: atk.damage.map((p, i) => (i ? p : { ...p, dice: r.dice! })) } : atk;
}

/** atk's riders on on, after by's hit dealt its damage (mutates s): each rider's size limit, its save, its extra damage (doubled on a
 * Critical Hit) and its conditions. A Grappled is held by the attacker with the rider's escape DC (it ends when the attacker can't act, or by
 * check's ends); a timed one ends by itself; any other (Prone) is just the condition. text, "" with none.
 * ponytail: "from one of two claws" (a Giant Crab) isn't counted: a second grapple on another creature is the model's to refuse */
export function hitRiders(s: Scene, by: Combatant, on: Combatant, atk: Attack | undefined, o: { charged?: boolean; crit?: boolean }, rng: Rng): string {
  let text = "";
  for (const r of atk?.riders ?? []) {
    if ((!r.conditions?.length && !r.damage?.length) || !inPlay(on) || (r.charge && !o.charged) || (r.bloodied && !bloodied(on))) continue;
    if (tooBig(r, on)) { text += ` ${on.name} is ${on.size}: ${atk!.name}'s ${r.conditions?.join(" and ") ?? "extra damage"} is for a ${r.size} or smaller creature.`; continue; }
    if (r.save) {
      const t = saveThrow(s, on, r.save.ability, r.save.dc, rng, { against: r.conditions }) as Thrown; // no player's faces: never an error
      text += ` ${t.text}.`;
      if (t.saved) continue;
    }
    for (const d of r.damage ?? []) {
      const x = rollPart(o.crit ? doubled(d.dice) : d.dice, rng), l = land(s, on, [{ amount: x.total, type: d.type }], rng, { by });
      text += ` ${r.charge ? "On the charge" : atk!.name}: ${x.text} ${d.type}. ${l.text}`;
    }
    const want = (r.conditions ?? []).map((k) => title(k.trim().toLowerCase()));
    if (!want.length || !inPlay(on)) continue;
    const immune = armored(s, on, by).immune, held = want.filter((k) => !has(immune, k.toLowerCase())), given = held.filter((k) => !has(on.conditions, k.toLowerCase()));
    const how = r.escape !== undefined ? ` (escape DC ${r.escape})` : r.until === "targetEnd" ? " until the end of its next turn" : r.until ? ` until the ${r.until} of ${by.name}'s next turn` : "";
    if (given.length) { on.conditions = [...(on.conditions ?? []), ...given]; text += ` ${on.name} is ${given.join(" and ")}${how}.`; }
    for (const k of want.filter((k) => !given.includes(k))) text += has(immune, k.toLowerCase()) ? ` ${on.name} can't be ${k} (immune).` : ` ${on.name} is already ${k}.`;
    if (held.length && (r.until || held.includes("Grappled"))) {
      const name = `${by.name}'s ${atk!.name}`, holder = r.until === "targetEnd" ? on.id : by.id;
      s.lasting = [...(s.lasting ?? []).filter((l) => !(l.name === name && l.by === holder && l.on === on.id)), { name, by: holder, on: on.id, conditions: held,
        ...(r.escape !== undefined ? { escape: r.escape } : {}), ...(r.until ? { left: 0, ...(r.until === "start" ? {} : { endOf: true as const }) } : {}) }];
    }
    text += checkActs(s, on);
  }
  return text;
}
