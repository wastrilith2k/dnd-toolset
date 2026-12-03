// Dropping to 0 HP and death saves (2024), for a creature that makes them (deathSaves set: a PC, an important NPC); any other is out at 0 HP.
// Damage at 0 HP is a failure (two on a Critical Hit), damage left over that reaches the HP maximum kills, and a death save is a d20 at 10 or
// higher (a natural 1 two failures, a natural 20 1 HP back). Ported from obvious_mimic_runner src/play/death.ts. Rules paraphrased from the System
// Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
import { d20Expr, d20s, playerFaces, roll } from "./dice.ts";
import type { Rng } from "./dice.ts";
import { exhaustion, fold, has } from "./conditions.ts";
import { heroic, inspired, luck } from "./inspiration.ts";
import { spendCounter } from "./uses.ts";
import { bearing, d20Dis, endConcentration, endLasting, release, rollDice } from "./lasting.ts";
import { find, names, notPlayer } from "./scene.ts";
import type { Asked, Combatant, Outcome, Scene } from "./types.ts";

const NONE = { success: 0, fail: 0 };
const tally = (c: Combatant) => `${c.deathSaves!.success} success${c.deathSaves!.success === 1 ? "" : "es"}, ${c.deathSaves!.fail} failure${c.deathSaves!.fail === 1 ? "" : "s"}`;

/** c dies (mutates c): no longer dying or Stable, at 0 HP */
function dies(c: Combatant): void {
  c.dead = true;
  c.hp = 0;
  delete c.dying;
  delete c.stable;
}

/** c dies of something other than damage (Exhaustion 6; mutates s): dies, its concentration ends and its grapples let go. text */
export function kill(s: Scene, c: Combatant): string {
  dies(c);
  return endConcentration(s, c, " (dead)") + release(s, c);
}

/** c back up from 0 HP (mutates c, after its HP rose): no longer dying or Stable, the tally reset, its Unconscious gone, leaving it Prone (unless
 * immune or already) */
export function revive(c: Combatant): void {
  delete c.dying;
  delete c.stable;
  if (c.deathSaves) c.deathSaves = { ...NONE };
  if (!has(c.conditions, "unconscious")) return;
  c.conditions = c.conditions!.filter((k) => k.trim().toLowerCase() !== "unconscious");
  if (!has(c.conditions, "prone") && !has(c.immune, "prone")) c.conditions.push("Prone");
  if (!c.conditions.length) delete c.conditions;
}

/** damage's 0 HP rules on c, after applyDamage (mutates c): before, its HP before; lost, the HP the damage took (after temp HP); crit, a Critical
 * Hit's. Only a creature with deathSaves: dropped to 0, it is Unconscious and dying, or dead when the damage left over reaches its HP maximum;
 * damaged at 0, one failure (two on a crit, Stable no more), or dead when the damage reaches its HP maximum. text, "" for any other */
export function afterDamage(c: Combatant, before: number, lost: number, crit = false): string {
  if (!c.deathSaves || c.dead || lost <= 0) return "";
  if (before > 0) {
    if (c.hp > 0) return "";
    if (lost - before >= c.maxHp) { dies(c); return ` ${c.name} dies: the damage left over reaches its HP maximum.`; }
    c.dying = true;
    delete c.stable;
    c.deathSaves = { ...NONE };
    if (!has(c.conditions, "unconscious")) c.conditions = [...(c.conditions ?? []), "Unconscious"];
    return ` ${c.name} is Unconscious and dying: a death save at the start of each of its turns.`;
  }
  if (lost >= c.maxHp) { dies(c); return ` ${c.name} dies: the damage reaches its HP maximum.`; }
  const was = c.deathSaves.fail, fail = Math.min(3, was + (crit ? 2 : 1));
  c.deathSaves = { success: c.stable ? 0 : c.deathSaves.success, fail };
  delete c.stable;
  c.dying = true;
  if (fail >= 3) { dies(c); return ` ${c.name}: death save failures ${was} → 3. ${c.name} dies.`; }
  return ` ${c.name}: death save failure${crit ? "s" : ""} ${was} → ${fail}${crit ? " (a critical hit)" : ""}.`;
}

/** who's death save; d20: the player's own face (two with Advantage or Disadvantage); mode: from circumstances only */
export interface DeathSaveInput { who: string; d20?: number[]; mode?: Asked; inspired?: boolean; heroic?: boolean; /** reroll a failure with the Fighter level added */ indomitable?: boolean }
export interface DeathSaveResult { who: string; d20: number[]; total: number; deathSaves: { success: number; fail: number }; stable?: true; dead?: true; up?: true; text: string }

/** who's death save: at 0 HP, dying, neither Stable nor dead. A natural 20 regains 1 HP (it wakes); a natural 1 is two failures; else 10 or
 * higher (with Exhaustion's penalty and Bless's die: it's a saving throw) succeeds. Three successes: Stable, the tally reset; three failures: dead */
export function resolveDeathSave(scene: Scene, input: DeathSaveInput, rng: Rng = Math.random): Outcome<DeathSaveResult> {
  const s = structuredClone(scene), c = find(s, input.who);
  if (!c) return { error: `No combatant "${input.who}". In the scene: ${names(s)}.` };
  if (c.dead) return { error: `${c.name} is dead.` };
  if (c.hp > 0) return { error: `${c.name} has ${c.hp} HP: no death save.` };
  if (!c.deathSaves) return { error: `${c.name} makes no death saves here: at 0 HP it's out.` };
  if (c.stable) return { error: `${c.name} is Stable: no death saves until it takes damage.` };
  if (s.turn?.actor === c.id && s.turn.deathSave) return { error: `${c.name} has made its death save this turn.` };
  if (s.turn?.actor === c.id) s.turn.deathSave = true;
  const m = fold([], d20Dis(s, c), input.mode), fx = rollDice(s, c, "save"), exh = exhaustion(c);
  const unplayed = input.d20 ? notPlayer(s, c) : undefined;
  if (unplayed) return unplayed;
  const own = input.d20 && playerFaces(input.d20, m.mode, `${c.name}'s death save`, m.note, rng);
  if (own && "error" in own) return own;
  const aura = bearing(s, c).filter((l) => l.mods?.saveAll).map((l) => ({ name: l.name, n: l.mods!.saveAll! })), plus = aura.reduce((n, x) => n + x.n, 0);
  fx.notes.push(...aura.map((x) => `${x.name}: +${x.n}`));
  const first = roll(d20Expr(plus - 2 * exh, m.mode, fx.dice), own || rng), lk = luck(c, first, rng), d0 = lk.d, failed = d0.kept[0] !== 20 && (d0.kept[0] === 1 || d0.total < 10);
  const h = failed ? heroic(c, input.heroic, d0, rng, (k, t) => k === 20 || (k !== 1 && t >= 10)) : { d: d0, text: "" };
  let d = h.d, nat = d.kept[0]!;
  const why = [...fx.notes, exh && `Exhaustion ${exh}: -${2 * exh}`].filter(Boolean).join("; ");
  let head = `${c.name}'s death save: ${d0.text}${lk.text}${h.text}${why && ` (${why})`}`;
  c.dying = true;
  const base = { who: c.name, d20: d20s(d), total: d.total };
  const noHeal = bearing(s, c).find((l) => l.noHeal), block = nat === 20 ? noHeal : undefined; // Chill Touch: no HP back, a success instead
  if (block) head += `, a natural 20 (${block.name}: no HP regained)`;
  if (nat === 20 && !block) { // (the die isn't needed)
    c.hp = 1;
    revive(c);
    endLasting(s, (l) => l.on === c.id && l.name === "Knocked Out"); // any healing ends a knock-out
    return { scene: s, result: { ...base, deathSaves: c.deathSaves!, up: true, text: `${head}, a natural 20: ${c.name} regains 1 HP and wakes.` } };
  }
  const bi = nat === 1 || d.total >= 10 ? { total: d.total, text: "" } : inspired(c, input.inspired, d.total, rng), was = c.deathSaves;
  let ok = nat !== 1 && bi.total >= 10;
  head += bi.text;
  // Indomitable: the failed save rerolled with the Fighter level added, and the new roll stands
  if (!ok && input.indomitable && (c.indomitable ?? 0) > 0 && c.level) {
    spendCounter(c, "indomitable");
    d = roll(d20Expr(plus - 2 * exh + c.level, m.mode, fx.dice), rng);
    nat = d.kept[0]!;
    ok = nat !== 1 && d.total >= 10;
    head += `; Indomitable (+${c.level}, ${c.indomitable} left): ${d.text}`;
    Object.assign(base, { d20: d20s(d), total: d.total }); // the new roll stands
    if (nat === 20 && noHeal) { ok = true; head += `, a natural 20 (${noHeal.name}: no HP regained)`; }
    else if (nat === 20) {
      c.hp = 1;
      revive(c);
      endLasting(s, (l) => l.on === c.id && l.name === "Knocked Out"); // any healing ends a knock-out
      return { scene: s, result: { ...base, deathSaves: c.deathSaves!, up: true, text: `${head}, a natural 20: ${c.name} regains 1 HP and wakes.` } };
    }
  }
  c.deathSaves = ok ? { ...was, success: was.success + 1 } : { ...was, fail: Math.min(3, was.fail + (nat === 1 ? 2 : 1)) };
  const what = ok ? "a success" : nat === 1 ? "a natural 1: two failures" : "a failure";
  if (c.deathSaves.success >= 3) {
    c.deathSaves = { ...NONE };
    c.stable = true;
    return { scene: s, result: { ...base, deathSaves: c.deathSaves, stable: true, text: `${head}, ${what}. ${c.name} is Stable (still at 0 HP and Unconscious).` } };
  }
  if (c.deathSaves.fail >= 3) {
    const t = c.deathSaves, gone = kill(s, c); // its concentration ends and its grapples let go
    return { scene: s, result: { ...base, deathSaves: t, dead: true, text: `${head}, ${what}. ${c.name} dies.${gone}` } };
  }
  return { scene: s, result: { ...base, deathSaves: c.deathSaves, text: `${head}, ${what}. Death saves: ${tally(c)}.` } };
}
