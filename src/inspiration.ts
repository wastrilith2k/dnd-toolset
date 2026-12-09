// Bardic Inspiration (2024): a Bard gives a creature a die (d6, d8 at Bard level 5, d10 at 10, d12 at 15); once, when that creature fails a
// D20 Test, it can roll the die and add it, maybe turning the failure into a success. The tools take the player's choice beforehand
// (inspired: "use it if this fails") and spend the die only on a failure it could still turn around. Heroic Inspiration (2024): spent to
// reroll a die right after rolling it, the new roll standing; the tools reroll a failed d20 when asked (heroic). Rules paraphrased from the System Reference
// Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
import { takeBonus } from "./economy.ts";
import { lacks } from "./owns.ts";
import { spendUse } from "./uses.ts";
import { d20s, roll } from "./dice.ts";
import type { RollResult, Rng } from "./dice.ts";
import { cantAct, has, title } from "./conditions.ts";
import { find, names } from "./scene.ts";
import { classLevel, sheetLevel } from "./sheet.ts";
import type { Combatant, Outcome, Scene } from "./types.ts";

/** the Bardic Inspiration die at a Bard level */
export const inspirationDie = (level: number) => (level >= 15 ? "1d12" : level >= 10 ? "1d10" : level >= 5 ? "1d8" : "1d6");

/** c's failed roll (total, needing need) with its Bardic Inspiration die added, when asked and it has one (mutates c: the die is spent). total:
 * the new one; text: "; Bardic Inspiration 1d8 = [5] = 5: 14", or a note that it has none; "" when not asked */
export function inspired(c: Combatant, asked: boolean | undefined, total: number, rng: Rng): { total: number; text: string } {
  if (!asked) return { total, text: "" };
  if (!c.inspiration) return { total, text: `; ${c.name} has no Bardic Inspiration die` };
  const r = roll(c.inspiration, rng);
  delete c.inspiration;
  return { total: total + r.total, text: `; Bardic Inspiration ${r.text}: ${total + r.total}` };
}

/** c's failed d20 roll d rerolled with its Heroic Inspiration, when asked and it has it (mutates c: spent): the lower d20 (the only one on a
 * straight roll: rerolling the lower is the better pick with Advantage and with Disadvantage) rolled again and the roll kept as its mode keeps it
 * (Reliable Talent's floor too). d: the new roll; text: "; Heroic Inspiration rerolls the 3: 14 = 19", or a note that it has none. ponytail: the
 * tool rolls the new die, even for a player who rolls their own */
export function heroic(c: Combatant, asked: boolean | undefined, d: RollResult, rng: Rng, beats?: (kept: number, total: number) => boolean): { d: RollResult; text: string } {
  if (!asked) return { d, text: "" };
  if (!c.heroic) return { d, text: `; ${c.name} has no Heroic Inspiration` };
  const was = d20s(d), i = was.length === 2 && was[1]! < was[0]! ? 1 : 0, floor = Number(/min(\d+)/i.exec(d.expression)?.[1] ?? 0);
  const kept = (now: number[]) => Math.max(floor, d.mode === "adv" ? Math.max(...now) : d.mode === "dis" ? Math.min(...now) : now[i]!);
  // kept when no reroll could turn it (a 20 on the rerolled die is the best it can do: with Disadvantage the other die caps it)
  const best = kept(was.map((f, j) => (j === i ? 20 : f)));
  if (beats && !beats(best, d.total - d.kept[0]! + best)) return { d, text: `; Heroic Inspiration can't turn it (kept)` };
  delete c.heroic;
  const r = Math.floor(rng() * 20) + 1, now = [...was];
  now[i] = r;
  const keep = kept(now);
  const total = d.total - d.kept[0]! + keep;
  return { d: { ...d, total, dice: [...now, ...d.dice.slice(was.length)], kept: [keep, ...d.kept.slice(1)] },
    text: `; Heroic Inspiration rerolls the ${was[i]}: ${r}${was.length === 2 || keep !== r ? ` (keep ${keep})` : ""} = ${total}` };
}

/** Halfling Luck: c's natural 1 on a d20 Test rerolled, the new roll standing (c has the trait "Halfling Luck"). The die showing the 1 is rolled again and
 * the roll kept as its mode keeps it (Reliable Talent's floor too). The raw die decides, not the kept total. ponytail: the tool rolls the new die, even
 * for a player who rolled their own */
export function luck(c: Combatant, d: RollResult, rng: Rng): { d: RollResult; text: string } {
  const raw = d20s(d), shown = d.mode === "adv" ? Math.max(...raw) : d.mode === "dis" ? Math.min(...raw) : raw[0];
  if (!has(c.traits, "halfling luck") || shown !== 1) return { d, text: "" };
  const was = raw, i = Math.max(0, was.indexOf(1)), floor = Number(/min(\d+)/i.exec(d.expression)?.[1] ?? 0);
  const r = Math.floor(rng() * 20) + 1, now = [...was];
  now[i] = r;
  const keep = Math.max(floor, d.mode === "adv" ? Math.max(...now) : d.mode === "dis" ? Math.min(...now) : now[i]!), total = d.total - d.kept[0]! + keep;
  return { d: { ...d, total, dice: [...now, ...d.dice.slice(was.length)], kept: [keep, ...d.kept.slice(1)] }, text: `; Halfling Luck rerolls the 1: ${r}${was.length === 2 ? ` (keep ${keep})` : ""} = ${total}` };
}

/** a Bard's Bardic Inspiration on another creature: its die by the Bard's level (it replaces one the creature already holds from it) */
export function resolveInspire(scene: Scene, input: { bard?: string; target: string; level?: number; heroic?: boolean }): Outcome<{ die?: string; text: string }> {
  const s = structuredClone(scene), on = find(s, input.target);
  if (!on) return { error: `No combatant "${input.target}". In the scene: ${names(s)}.` };
  if (input.heroic) { // Heroic Inspiration: one at a time
    if (on.heroic) return { error: `${on.name} has Heroic Inspiration already: it can't have more than one.` };
    on.heroic = true;
    return { scene: s, result: { text: `${on.name} has Heroic Inspiration: it can reroll a die it just rolled, once.` } };
  }
  const by = input.bard ? find(s, input.bard) : undefined;
  if (!by) return { error: input.bard ? `No combatant "${input.bard}". In the scene: ${names(s)}.` : "Name the Bard (bard), or give heroic: true for Heroic Inspiration." };
  const stranger = lacks(by, "Bardic Inspiration"); // (C25) owns.ts. (C28) first: a sheet with levels and no Bard among them has no Bard level either
  if (stranger) return stranger;
  const lv = sheetLevel(by, input.level, "its Bardic Inspiration", "bard"); // (C22) the sheet's level wins; the call's only when the sheet has none. (C28) its Bard level
  const level = "error" in lv ? classLevel(by, "bard") : lv.level; // a claimed level the sheet contradicts is refused below, after every other refusal
  if (level === undefined) return { error: `${by.name} has no level on its sheet: give level, the Bard's level, 1 to 20.` };
  if (by === on) return { error: "Bardic Inspiration goes to another creature, not the Bard." };
  if (!Number.isInteger(level) || level < 1 || level > 20) return { error: "level is the Bard's level, 1 to 20." };
  const stuck = cantAct(by);
  if (stuck) return { error: `${by.name} is ${title(stuck)}: it can't act.` };
  const taken = takeBonus(s, by, "Bardic Inspiration");
  if (taken) return taken;
  const paid = spendUse(by, "Bardic Inspiration");
  if ("error" in paid) return paid;
  if ("error" in lv) return lv;
  const die = inspirationDie(level);
  on.inspiration = die;
  return { scene: s, result: { die, text: `${on.name} has a Bardic Inspiration die (${die}): once, when it fails a D20 Test, it can add it.${paid.text}` } };
}
