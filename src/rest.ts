// Short and Long Rests (2024). A Short Rest spends Hit Point Dice: each die rolled plus the CON modifier, at least 1 HP a die. A Long Rest brings
// back all HP and all spent Hit Point Dice, ends temporary HP, and takes a level of Exhaustion off. Either needs at least 1 HP to start. Rules
// paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0
// (https://creativecommons.org/licenses/by/4.0/legalcode).
import { roll } from "./dice.ts";
import type { Rng } from "./dice.ts";
import { endConcentration } from "./lasting.ts";
import { find, names } from "./scene.ts";
import { restWild } from "./wildshape.ts";
import type { Combatant, Outcome, Scene } from "./types.ts";

/** kind: short or long; who: the creatures resting; spend (a Short Rest): Hit Point Dice a rester spends, count of them, of die's size ("d10"; left
 * out: the biggest it has left first) */
export interface RestInput { kind: "short" | "long"; who: string[]; spend?: { who: string; count: number; die?: string }[] }
export interface RestResult { kind: "short" | "long"; rested: { who: string; hp: number; healed: number; hitDice?: string }[]; text: string }

const dice = (c: Combatant) => (c.hitDice ?? []).map((h) => `${h.left}/${h.max} d${h.die}`).join(", ");

/** the rest, for each creature in who. ponytail: spell slots and features' uses are the app's (Sorcery Points aside), as is Sorcerous Restoration's half on a Short Rest, as are a reduced HP maximum and effects with a
 * duration; a Long Rest ends concentration (8 hours outlast nearly every concentration spell), a Short Rest leaves it */
export function resolveRest(scene: Scene, input: RestInput, rng: Rng = Math.random): Outcome<RestResult> {
  const s = structuredClone(scene), ons: Combatant[] = [];
  if (!input.who.length) return { error: "Name the creatures that rest." };
  for (const w of input.who) {
    const c = find(s, w);
    if (!c) return { error: `No combatant "${w}". In the scene: ${names(s)}.` };
    if (ons.includes(c)) return { error: `${c.name} is named twice.` };
    if (c.dead) return { error: `${c.name} is dead.` };
    if (c.hp < 1) return { error: `${c.name} has 0 HP: a rest needs at least 1 HP to start (heal it, or stabilize it and wait).` };
    ons.push(c);
  }
  // a Druid's form ends first (its Beast's CON mustn't pay for Hit Point Dice), and a use or all its uses come back (wildshape.ts)
  const wilds = new Map(ons.map((c) => [c, restWild(s, c, input.kind)] as const));
  if (input.kind === "long" && input.spend?.length) return { error: "A Long Rest brings back every Hit Point Die and all HP: spending them is a Short Rest's." };
  const spent = new Map<Combatant, number[]>(), lines: string[] = [];
  for (const x of input.spend ?? []) {
    const c = find(s, x.who);
    if (!c || !ons.includes(c)) return { error: `${c?.name ?? x.who} isn't resting: name it in who.` };
    if (!Number.isInteger(x.count) || x.count < 1) return { error: "count is a whole number of Hit Point Dice, 1 or more." };
    if (!c.hitDice?.length) return { error: `${c.name} has no Hit Point Dice in the scene (hitDice).` };
    if (c.checks?.con === undefined) return { error: `${c.name} has no CON modifier in the scene (checks.con): each Hit Point Die adds it.` };
    const size = x.die === undefined ? undefined : Number(/^\s*d?(\d+)\s*$/i.exec(x.die)?.[1]);
    if (size !== undefined && !c.hitDice.some((h) => h.die === size)) return { error: `${c.name} has no ${x.die} Hit Point Dice: it has ${dice(c)}.` };
    const pool = c.hitDice.filter((h) => size === undefined || h.die === size).sort((a, b) => b.die - a.die), left = pool.reduce((n, h) => n + h.left, 0);
    if (x.count > left) return { error: `${c.name} has ${left} ${size ? `d${size} ` : ""}Hit Point Dice left, not ${x.count}: ${dice(c)}.` };
    const got = spent.get(c) ?? [];
    for (let i = 0; i < x.count; i++) { const h = pool.find((p) => p.left > 0)!; h.left--; got.push(h.die); }
    spent.set(c, got);
  }
  const rested: RestResult["rested"] = [];
  for (const c of ons) {
    const was = c.hp;
    delete c.relentless; // Relentless Rage's DC is back to 10
    const wild = wilds.get(c);
    if (c.focus && c.focus.left < c.focus.max) { c.focus.left = c.focus.max; lines.push(`${c.name}'s Focus Points: ${c.focus.max}/${c.focus.max}.`); } // either rest
    if (input.kind === "long") {
      c.hp = c.maxHp;
      for (const h of c.hitDice ?? []) h.left = h.max;
      const parts = [`${c.name} regains all HP: ${c.hp}/${c.maxHp}`];
      if (c.hitDice?.length) parts.push("and all its Hit Point Dice");
      let more = "";
      if (c.sorcery) { c.sorcery.left = c.sorcery.max; more += ` Sorcery Points ${c.sorcery.max}/${c.sorcery.max}.`; }
      if (c.tempHp) { delete c.tempHp; more += ` Its temporary HP end.`; }
      if (c.exhaustion) { c.exhaustion -= 1; if (!c.exhaustion) delete c.exhaustion; more += ` Exhaustion ${c.exhaustion ?? 0}.`; }
      if (c.deathSaves) c.deathSaves = { success: 0, fail: 0 };
      more += endConcentration(s, c, " (the Long Rest)");
      lines.push(`${parts.join(" ")}.${more}`);
    } else {
      const got = spent.get(c) ?? [];
      const rolls = got.map((d) => { const r = roll(`1d${d}`, rng).total; return { d, r, hp: Math.max(1, r + c.checks!.con!) }; });
      const sum = rolls.reduce((n, x) => n + x.hp, 0), con = c.checks?.con ?? 0;
      c.hp = Math.min(c.maxHp, c.hp + sum);
      lines.push(got.length
        ? `${c.name} spends ${got.length} Hit Point ${got.length === 1 ? "Die" : "Dice"}: ${rolls.map((x) => `d${x.d} ${x.r}${con < 0 ? con : `+${con}`}${x.r + con < 1 ? " (at least 1)" : ""}`).join(", ")} = ${sum}. ${c.name} ${c.hp}/${c.maxHp} HP (${dice(c)} left).`
        : `${c.name} rests, spending no Hit Point Dice.`);
    }
    if (wild) lines.push(wild);
    rested.push({ who: c.name, hp: c.hp, healed: c.hp - was, ...(c.hitDice?.length ? { hitDice: dice(c) } : {}) });
  }
  return { scene: s, result: { kind: input.kind, rested, text: `${input.kind === "long" ? "Long" : "Short"} Rest. ${lines.join(" ")}` } };
}
