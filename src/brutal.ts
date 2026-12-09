// A Barbarian's Brutal Strike (9) and Improved Brutal Strike (13, 17): with Reckless Attack, one Strength attack roll gives up its Advantage; a hit adds
// 1d10 (2d10 at 17) and one effect (two at 17). Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC
// (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
import { has } from "./conditions.ts";
import { bearing } from "./lasting.ts";
import { classLevel } from "./sheet.ts";
import type { Ability, Combatant, Scene, Turn } from "./types.ts";

export const BLOWS = ["forceful", "hamstring", "staggering", "sundering"] as const;
export type Blow = (typeof BLOWS)[number];
const SAVES: Ability[] = ["str", "dex", "con", "int", "wis", "cha"];

/** why by's attack can't be a Brutal Strike with these effects. strong: it uses Strength; off: off by's turn */
export function brutalRefused(s: Scene, by: Combatant, asked: Blow[], strong: boolean, off: boolean, turn: Turn): { error: string } | undefined {
  if (!has(by.traits, "brutal strike")) return { error: `${by.name} has no Brutal Strike (the trait).` };
  if (!bearing(s, by).some((l) => l.mods?.advMelee)) return { error: "Brutal Strike gives up Reckless Attack's Advantage: use Reckless Attack first (effect)." };
  if (!strong || off) return { error: "Brutal Strike is on a Strength attack roll on the Barbarian's own turn." };
  if (turn.brutal) return { error: "Brutal Strike is once a turn." };
  const improved = has(by.traits, "improved brutal strike");
  if (!improved && asked.some((b) => b === "staggering" || b === "sundering")) return { error: "Staggering and Sundering Blow are Improved Brutal Strike's (the trait, level 13)." };
  if (new Set(asked).size !== asked.length || asked.length > ((classLevel(by, "barbarian") ?? 0) >= 17 && improved ? 2 : 1)) return { error: "One Brutal Strike effect (two different ones from Barbarian level 17: level, or levels' barbarian, on the combatant)." };
  return undefined;
}

/** (C28) by its Barbarian level, not its character level */
export const brutalDice = (by: Combatant) => `${(classLevel(by, "barbarian") ?? 0) >= 17 ? 2 : 1}d10`;

/** the chosen effects on a hit target (mutates s). ponytail: the push, the Speed cut and "no Opportunity Attacks" are said, the app's to move */
export function blows(s: Scene, by: Combatant, on: Combatant, asked: Blow[]): string {
  const add = (l: Omit<NonNullable<Scene["lasting"]>[number], "by" | "on">) => {
    s.lasting = [...(s.lasting ?? []).filter((x) => !(x.name === l.name && x.on === on.id)), { ...l, by: by.id, on: on.id }];
  };
  return asked.map((b) => {
    if (b === "forceful") return ` Forceful Blow: ${on.name} is pushed 15 ft; ${by.name} can move half its Speed toward it without Opportunity Attacks.`;
    if (b === "hamstring") return ` Hamstring Blow: ${on.name}'s Speed is 15 ft less until the start of ${by.name}'s next turn.`;
    if (b === "staggering") {
      add({ name: "Staggering Blow", mods: { disSaves: SAVES }, next: "save" }); // no count: it waits for that save
      add({ name: "Staggering Blow (no Opportunity Attacks)", noOA: true, left: 0 });
      return ` Staggering Blow: Disadvantage on ${on.name}'s next saving throw; it can't make Opportunity Attacks until the start of ${by.name}'s next turn.`;
    }
    add({ name: "Sundering Blow", mods: { plus: 5 }, next: "against", allyOnly: true, left: 0 });
    return ` Sundering Blow: the next attack roll on ${on.name} by another creature gains +5.`;
  }).join("");
}
