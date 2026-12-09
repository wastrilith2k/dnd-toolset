// A Life Cleric's Preserve Life: a Magic action and a use of Channel Divinity share 5 x the Cleric level in Hit Points among Bloodied creatures, none to
// above half its maximum. Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd),
// licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
import { cantAct, has, inPlay, title } from "./conditions.ts";
import { revive } from "./death.ts";
import { takeMagic } from "./economy.ts";
import type { HealInput, HealResult } from "./heal.ts";
import { bearing, endLasting } from "./lasting.ts";
import { find, names } from "./scene.ts";
import { classLevel } from "./sheet.ts";
import { spendUse } from "./uses.ts";
import type { Combatant, Outcome, Scene } from "./types.ts";

/** ponytail: that the creatures are within 30 feet is the app's */
export function preserveLife(scene: Scene, input: HealInput): Outcome<HealResult> {
  const s = structuredClone(scene), by = input.by ? find(s, input.by) : undefined, split = input.split ?? [];
  if (!by) return { error: input.by ? `No combatant "${input.by}". In the scene: ${names(s)}.` : "Preserve Life names the Cleric (by)." };
  const cleric = classLevel(by, "cleric"); // (C28) its Cleric level, not its character level
  if (!has(by.traits, "preserve life") || !cleric) return { error: `${by.name} needs the Preserve Life trait and its ${by.levels ? "cleric entry in levels" : "level"} in the scene.` };
  const stuck = cantAct(by);
  if (stuck) return { error: `${by.name} is ${title(stuck)}: it can't act.` };
  if (split.length !== input.targets.length || !split.length) return { error: "Preserve Life shares Hit Points: give split, one number for each target, in order." };
  const pool = 5 * cleric, sum = split.reduce((n, x) => n + x, 0);
  if (sum > pool) return { error: `Preserve Life shares ${pool} HP (5 x Cleric level ${cleric}), not ${sum}.` };
  const ons: Combatant[] = [];
  for (const t of input.targets) {
    const on = find(s, t);
    if (!on) return { error: `No combatant "${t}". In the scene: ${names(s)}.` };
    if (ons.includes(on)) return { error: `${on.name} is named twice.` };
    if (on.dead || !inPlay(on)) return { error: `${on.name} is ${on.dead ? "dead" : "out"}: healing can't reach it.` };
    if (on.hp > Math.floor(on.maxHp / 2)) return { error: `${on.name} isn't Bloodied (${on.hp}/${on.maxHp}).` };
    ons.push(on);
  }
  const acted = takeMagic(s, by, "Preserve Life", input.extraAction, input.free);
  if (acted) return acted;
  const paid = input.free ? { text: "" } : spendUse(by, "Channel Divinity");
  if ("error" in paid) return paid;
  const healed: HealResult["healed"] = [], lines: string[] = [];
  ons.forEach((on, i) => {
    const barred = has(on.traits, "swarm") ? "a swarm" : bearing(s, on).find((l) => l.noHeal)?.name;
    const was = on.hp, got = barred ? 0 : Math.max(0, Math.min(split[i]!, Math.floor(on.maxHp / 2) - on.hp)), up = was <= 0 && got > 0;
    on.hp += got;
    if (up) revive(on);
    const woke = got > 0 ? endLasting(s, (l) => l.on === on.id && l.name === "Knocked Out") : "";
    healed.push({ target: on.name, amount: got, hp: on.hp, ...(up ? { up: true as const } : {}) });
    lines.push(barred ? `${on.name} can't regain HP (${barred}).` : `${on.name} regains ${got} HP: ${on.hp}/${on.maxHp}${got < split[i]! ? " (no higher than half)" : ""}.${woke}`);
  });
  return { scene: s, result: { source: "Preserve Life", rolled: sum, dice: `${sum}`, healed, text: `Preserve Life: ${lines.join(" ")}${paid.text}` } };
}
