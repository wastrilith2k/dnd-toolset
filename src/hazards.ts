// (C23b) More of what the rules fix, by name, for the save and heal tools (fixed.ts spreads these into FEATURE_SAVES and FEATURE_HEALS): two
// class features with a save (Abjure Foes, Land's Aid), the gear that calls for one (Caltrops, Ball Bearings, a Hunting Trap), Malnutrition,
// the SRD's sample poisons, and four features that heal. Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast
// LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
import { takeMagic } from "./economy.ts";
import { classLevel, sheetMod } from "./sheet.ts";
import { spendUse } from "./uses.ts";
import { find } from "./scene.ts";
import type { Pay } from "./actions.ts";
import type { FeatureHeal, FeatureSave } from "./fixed.ts";
import type { Combatant } from "./types.ts";

const HOUR = 600, DAY = 14400; // in rounds
const wis = (by: Combatant) => by.checks?.wis ?? sheetMod(by).mod;
const druid = (by: Combatant) => by.wild?.level ?? classLevel(by, "druid");
/** Land's Aid: 2d6, 3d6 at Druid level 10, 4d6 at 14 */
const aid = (by: Combatant) => (druid(by) === undefined ? undefined : `${druid(by)! >= 14 ? 4 : druid(by)! >= 10 ? 3 : 2}d6`);

/** Abjure Foes: "As a Magic action ... expending one use of this class's Channel Divinity" */
const abjure: Pay = (s, by, o) => takeMagic(s, by!, "Abjure Foes", o.extraAction, !!o.free) ?? (o.free ? undefined : spendUse(by!, "Channel Divinity"));
/** Land's Aid: "As a Magic action, you can expend a use of your Wild Shape": one use and one action for its save and its healing, whichever
 * is called first (halves, as an attack-and-save ability's: cleared at each turn start) */
const landsAid = (half: "attack" | "save"): Pay => (s, by, o) => {
  const at = (by!.halves ?? []).findIndex((h) => h.name === "land's aid" && h.from !== half);
  if (at >= 0) { by!.halves!.splice(at, 1); if (!by!.halves!.length) delete by!.halves; return undefined; }
  const acted = takeMagic(s, by!, "Land's Aid", o.extraAction, !!o.free);
  if (acted) return acted;
  by!.halves = [...(by!.halves ?? []), { name: "land's aid", from: half }];
  if (o.free || !by!.wild) return undefined;
  if (by!.wild.left < 1) return { error: `${by!.name} has no Wild Shape use left for Land's Aid.` };
  by!.wild.left -= 1;
  return { text: ` Wild Shape: ${by!.wild.left} left.` };
};
/** Lifedrinker's healing: after this turn's Lifedrinker hit (strikes.ts), once, for one Hit Point Die */
const lifedrinker: Pay = (s, by) => {
  const t = s.turn, hit = `${by!.id}:Lifedrinker`, die = [...(by!.hitDice ?? [])].sort((a, b) => b.die - a.die).find((h) => h.left > 0);
  if (!t?.once?.includes(hit)) return { error: `Lifedrinker's healing follows a hit with ${by!.name}'s pact weapon that dealt its extra damage, on the same turn: there is none.` };
  if (t.once.includes(`${hit} heal`)) return { error: "Lifedrinker's healing is once per turn, with its extra damage." };
  if (!die) return { error: `${by!.name} has no Hit Point Die left to expend.` };
  die.left -= 1;
  t.once.push(`${hit} heal`);
  return { text: ` A d${die.die} Hit Point Die expended (${die.left} left).` };
};

/** Open Hand Technique: "Whenever you hit a creature with an attack granted by your Flurry of Blows, you can impose one of the following
 * effects on that target": the hit is marked on the Turn (flurried) and this consumes it, one effect a hit */
export const openHand: Pay = (s, by, o) => {
  const on = o.targets?.length === 1 ? find(s, o.targets[0]!) : undefined;
  const at = on && s.turn?.actor === by!.id ? (s.turn.flurried ?? []).indexOf(on.id) : -1;
  if (at < 0) return { error: `Open Hand Technique follows a hit with a Flurry of Blows strike on ${by!.name}'s turn (attack, flurry: true), one effect for each hit: no such hit on ${on?.name ?? "that one creature"} is waiting.` };
  s.turn!.flurried = s.turn!.flurried!.filter((_, i) => i !== at);
  return undefined;
};
const poison = (name: string, dc: number, more: Partial<FeatureSave>): FeatureSave => ({ name, ability: "con", dc, types: ["poison"], ...more });
const con = ["Poisoned"];
export const MORE_SAVES: Record<string, FeatureSave> = {
  "abjure foes": { name: "Abjure Foes", ability: "wis", dc: "spell", trait: "Abjure Foes", conditions: ["Frightened"], rounds: 10, hurtEnds: true, targets: (by) => Math.max(1, by.checks?.cha ?? sheetMod(by).mod ?? 1), pay: abjure,
    note: "While Frightened this way, a target can do only one of these on its turns: move, take an action, or take a Bonus Action (the table holds it to that)." },
  "land's aid": { name: "Land's Aid", ability: "con", dc: "spell", trait: "Land's Aid", types: ["necrotic"], dice: aid, shape: /^[2-4]d6$/, says: "2d6 (3d6 at Druid level 10, 4d6 at 14)", needs: "wild or level", pay: landsAid("save"),
    note: "Name the creatures of the Druid's choice in the 10-foot-radius Sphere; one creature there regains as much: heal (source: \"Land's Aid\")." },
  "open hand technique: topple": { name: "Open Hand Technique: Topple", ability: "dex", dc: "wis", trait: "Open Hand Technique", conditions: ["Prone"], targets: 1, pay: openHand },
  "open hand technique: push": { name: "Open Hand Technique: Push", ability: "str", dc: "wis", trait: "Open Hand Technique", targets: 1, pay: openHand, note: "On a failure the Monk can push it up to 15 feet away: the map's." },
  "caltrops": { name: "Caltrops", ability: "dex", dc: 15, fixed: "1", types: ["piercing"], half: false, note: "A creature that fails has its Speed reduced to 0 until the start of its next turn (the first time it enters the area each turn)." },
  "ball bearings": { name: "Ball Bearings", ability: "dex", dc: 10, conditions: ["Prone"], note: "The first time a creature enters the area each turn." },
  "hunting trap": { name: "Hunting Trap", ability: "dex", dc: 13, fixed: "1d4", types: ["piercing"], half: false, targets: 1,
    note: "A creature that fails has its Speed 0 until it or a creature within reach gets it out: an action and a DC 13 Strength (Athletics) check (check, gear: \"Hunting Trap: free\"), each failed check dealing 1 Piercing damage to it." },
  "malnutrition": { name: "Malnutrition", ability: "con", dc: 10, conditions: ["Exhaustion"], note: "At the end of each day on less than half the food it needs (the days are the table's to count); 5 days with none: 1 Exhaustion level with no save (condition)." },
  "assassin's blood": poison("Assassin's Blood", 10, { fixed: "1d12", conditions: con, rounds: DAY }),
  "burnt othur fumes": poison("Burnt Othur Fumes", 13, { fixed: "3d6", half: false, note: "A creature that fails repeats the save at the start of each of its turns (save, source: \"Burnt Othur Fumes, later\"), until it has succeeded three times: the table counts them." }),
  "burnt othur fumes, later": poison("Burnt Othur Fumes, later", 13, { fixed: "1d6", half: false }),
  "crawler mucus": poison("Crawler Mucus", 13, { conditions: ["Poisoned", "Paralyzed"], rounds: 10, repeat: true }),
  "essence of ether": poison("Essence of Ether", 15, { conditions: ["Poisoned", "Unconscious"], rounds: 8 * HOUR, hurtEnds: true, note: "Another creature can take an action to shake it awake: end." }),
  "malice": poison("Malice", 15, { conditions: ["Poisoned", "Blinded"], rounds: HOUR }),
  "midnight tears": poison("Midnight Tears", 17, { fixed: "9d6", note: "The save comes at the stroke of midnight, unless the poison was neutralized first." }),
  "oil of taggit": poison("Oil of Taggit", 13, { conditions: ["Poisoned", "Unconscious"], rounds: DAY, hurtEnds: true }),
  "pale tincture": poison("Pale Tincture", 16, { fixed: "1d6", half: false, conditions: con, note: "It repeats the save every 24 hours (call again), and seven successes end it; the damage can't be healed while it is Poisoned: the table keeps both." }),
  "purple worm poison": poison("Purple Worm Poison", 21, { fixed: "10d6" }),
  "serpent venom": poison("Serpent Venom", 11, { fixed: "3d6" }),
  "spider's sting": poison("Spider's Sting", 13, { conditions: con, rounds: HOUR, note: "A save failed by 5 or more (a total of 8 or lower) also leaves it Unconscious while Poisoned, until it takes damage or is shaken awake: condition." }),
  "torpor": poison("Torpor", 15, { conditions: con, note: "Poisoned for 4d6 hours (roll), its Speed halved: end it then." }),
  "truth serum": poison("Truth Serum", 11, { conditions: con, rounds: HOUR, note: "It can't knowingly communicate a lie." }),
  "wyvern poison": poison("Wyvern Poison", 14, { fixed: "7d6" }),
};

export const MORE_HEALS: Record<string, FeatureHeal> = {
  // "you don't roll the die for the Temporary Hit Points; you automatically get the highest number on the die" (False Life: 2d4 + 4)
  "fiendish vigor": { name: "Fiendish Vigor", temp: true, self: true, trait: "Fiendish Vigor", fixed: "12", says: "False Life's 2d4 + 4 at its highest" },
  "land's aid": { name: "Land's Aid", trait: "Land's Aid", dice: aid, shape: /^[2-4]d6$/, says: "2d6 (3d6 at Druid level 10, 4d6 at 14)", needs: "wild or level", pay: landsAid("attack") },
  "improved blessed strikes": { name: "Improved Blessed Strikes", temp: true, trait: "Improved Blessed Strikes", dice: (by) => (wis(by) === undefined ? undefined : `${Math.max(0, 2 * wis(by)!)}`), shape: /^\d{1,2}$/,
    says: "twice the WIS modifier, when a Cleric cantrip deals damage (Potent Spellcasting)", needs: "checks.wis" },
  "lifedrinker": { name: "Lifedrinker", self: true, min1: true, trait: "Lifedrinker", pay: lifedrinker, shape: /^1d(?:6|8|10|12)(?:[+-]\d)?$/, says: "one Hit Point Die plus the CON modifier", needs: "hitDice and checks.con",
    dice: (by) => { const d = [...(by.hitDice ?? [])].sort((a, b) => b.die - a.die).find((h) => h.left > 0) ?? by.hitDice?.[0], c = by.checks?.con; return d && c !== undefined ? `1d${d.die}${c ? (c < 0 ? c : `+${c}`) : ""}` : undefined; } },
};
