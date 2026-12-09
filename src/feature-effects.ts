// (C23b) The lasting effects of class, species and feat features, gear and hazards that the effect tool knows by name beside its spells
// (lasting.ts EFFECTS): the trait, the cost and the numbers come from the sheet. Also the traits that ride another effect (Mindless Rage on
// Rage; Aura of Courage and Aura of Devotion on Aura of Protection). Rules paraphrased from the System Reference Document 5.2.1 by Wizards
// of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
import { has } from "./conditions.ts";
import { takeMagic } from "./economy.ts";
import { openHand } from "./hazards.ts";
import { DAMAGE_TYPES } from "./names.ts";
import { spendUse, usesOf } from "./uses.ts";
import { once } from "./freecast.ts";
import type { Def } from "./lasting.ts";
import type { Ability, Combatant, Mods } from "./types.ts";

const but = (...not: string[]) => DAMAGE_TYPES.filter((t) => !not.includes(t));
const ALL: Ability[] = ["str", "dex", "con", "int", "wis", "cha"];
const WARD = ["fire", "cold", "lightning", "poison"]; // Nature's Ward: Arid, Polar, Temperate, Tropical

/** a once-a-Long-Rest feature with no uses entry (lasting.ts spends a listed one): tracked on the sheet's spent list */
const daily = (by: Combatant, name: string, free: boolean | undefined, text: string): { error: string } | { text: string } => {
  const used = free || usesOf(by, name) ? { text: "" } : once(by, name);
  return "error" in used ? used : { text: `${text}${used.text}` };
};

export const FEATURE_EFFECTS: Record<string, Def> = {
  // "you can expend one use of your Channel Divinity to imbue one Melee weapon ... For 10 minutes ... you add your Charisma modifier to attack
  // rolls you make with that weapon (minimum bonus of +1)". ponytail: its Radiant damage option and its light aren't applied (the weapon's
  // type stays); a strikeType-like choice on attack if a table wants it
  "sacred weapon": { name: "Sacred Weapon", level: 0, trait: "Sacred Weapon", targets: "self", left: 99, pre: (_s, by, _ons, input) => {
    const atk = by.attacks?.find((a) => a.name.trim().toLowerCase() === input.weapon?.trim().toLowerCase());
    if (!atk) return { error: `Sacred Weapon imbues one weapon ${by.name} holds: name it (weapon), one of its attacks (${by.attacks?.map((a) => a.name).join(", ") || "none"}).` };
    if (atk.spell || atk.ranged || /unarmed strike/i.test(atk.name)) return { error: `Sacred Weapon imbues a Melee weapon: ${atk.name} isn't one.` };
    const used = input.free ? { text: "" } : spendUse(by, "Channel Divinity");
    if ("error" in used) return used;
    return { text: `${used.text.trim()} As part of the Attack action; with each attack with it, it can deal Radiant damage instead of its own type (say so yourself).`.trim(), mods: { attack: `+${Math.max(1, by.checks?.cha ?? 1)}`, with: atk.name } };
  } },
  // "At the start of your turn, you can expend 3 Focus Points to bolster yourself against harm for 1 minute or until you have the
  // Incapacitated condition. During that time, you have Resistance to all damage except Force damage"
  "superior defense": { name: "Superior Defense", level: 0, trait: "Superior Defense", targets: "self", left: 9, lapse: "acts", mods: { resist: but("force") }, pre: (_s, by, _ons, input) => {
    if (input.free) return {};
    if ((by.focus?.left ?? 0) < 3) return { error: `Superior Defense costs 3 Focus Points: ${by.name} has ${by.focus?.left ?? "none in the scene"}.` };
    by.focus!.left -= 3;
    return { text: `3 Focus Points spent (${by.focus!.left} left). It is used at the start of its turn.` };
  } },
  // "As a Bonus Action, you can give yourself the Invisible condition until the end of your next turn" (its uses: the WIS modifier, a Long Rest)
  "nature's veil": { name: "Nature's Veil", level: 0, trait: "Nature's Veil", bonus: true, targets: "self", conditions: ["Invisible"], left: 0, also: { endOf: true } },
  // "Starting at character level 5 ... as a Bonus Action ... For that duration, you have Advantage on Strength checks, and your Speed
  // increases by 10 feet" (10 minutes; once a Long Rest: list its use). ponytail: the size and the Speed are the table's
  "large form": { name: "Large Form", level: 0, trait: "Large Form", bonus: true, targets: "self", left: 99, mods: { advChecks: ["str"] },
    pre: (_s, by, _ons, input) => (by.level !== undefined && by.level < 5 ? { error: `Large Form starts at character level 5: ${by.name} is level ${by.level}.` } : daily(by, "Large Form", input.free, "Its size is Large and its Speed 10 feet more, for 10 minutes.")) },
  // "As a Magic action, you can expend a use of your Wild Shape and cause spectral trees and vines to appear in a 15-foot Cube ... for 1
  // minute ... You and your allies have Half Cover while in that area, and your allies gain the current Resistance of your Nature's Ward"
  "nature's sanctuary": { name: "Nature's Sanctuary", level: 0, trait: "Nature's Sanctuary", targets: "area", left: 9, lapse: "acts", pre: (s, by, _ons, input) => {
    const type = input.damageType?.trim().toLowerCase(), own = WARD.filter((t) => has(by.resist, t));
    if (!type || !WARD.includes(type)) return { error: `Nature's Sanctuary gives the Resistance of ${by.name}'s Nature's Ward: give damageType (${(own.length ? own : WARD).join(", ")}).` };
    if (own.length && !own.includes(type)) return { error: `${by.name}'s Nature's Ward is ${own.join(" or ")} on its sheet (resist): not ${type}.` };
    const acted = takeMagic(s, by, "Nature's Sanctuary", input.extraAction, !!input.free);
    if (acted) return acted;
    if (!input.free && by.wild) { if (by.wild.left < 1) return { error: `${by.name} has no Wild Shape use left for Nature's Sanctuary.` }; by.wild.left -= 1; }
    return { text: `${by.wild && !input.free ? `Wild Shape: ${by.wild.left} left. ` : ""}Name the Druid and its allies in the 15-foot Cube; end it on one that leaves, and call again for one that enters or when the Cube moves (a Bonus Action).`, mods: { ac: 2, saves: { dex: 2 }, resist: [type] } };
  } },
  // "As a Bonus Action, you can imbue your Aura of Protection with holy power ... for 10 minutes"; Holy Ward is the save tool's, its Radiant
  // damage the damage tool's (source: "Holy Nimbus")
  "holy nimbus": { name: "Holy Nimbus", level: 0, trait: "Holy Nimbus", bonus: true, targets: "self", left: 99,
    pre: (_s, by, _ons, input) => daily(by, "Holy Nimbus", input.free, "An enemy that starts its turn in the aura takes Radiant damage: damage (source: \"Holy Nimbus\", by). Advantage on saves a Fiend or an Undead forces is the tool's. Once a Long Rest; a level 5 slot restores its use (no action): free: true then, the slot the table's.") },
  // Boon of the Night Spirit: "while within Dim Light or Darkness, you can give yourself the Invisible condition as a Bonus Action. The
  // condition ends on you immediately after you take an action, a Bonus Action, or a Reaction"; "Resistance to all damage except Psychic and Radiant"
  "merge with shadows": { name: "Merge with Shadows", level: 0, trait: "Boon of the Night Spirit", bonus: true, targets: "self", conditions: ["Invisible"], attackEnds: true,
    pre: () => ({ text: "Only in Dim Light or Darkness. It ends right after its next action, Bonus Action or Reaction: the tool ends it on an attack roll; end it yourself after any other." }) },
  "shadowy form": { name: "Shadowy Form", level: 0, trait: "Boon of the Night Spirit", targets: "self", mods: { resist: but("psychic", "radiant") }, pre: () => ({ text: "While it is in Dim Light or Darkness: end it when it leaves." }) },
  // "choose a number of them equal to your Charisma modifier (minimum of one) ... When any creature whose name is on the page is reduced to 0
  // Hit Points but not killed outright, the creature magically drops to 1 Hit Point instead. Once this magic is triggered, no creature can
  // benefit from it until you finish a Long Rest"
  "gift of the protectors": { name: "Gift of the Protectors", level: 0, trait: "Gift of the Protectors", targets: "area", ward: true, pre: (_s, by, ons) => {
    if (has(by.spent, "gift of the protectors")) return { error: `${by.name}'s Gift of the Protectors has been triggered: no creature can benefit from it until ${by.name} finishes a Long Rest.` };
    const n = Math.max(1, by.checks?.cha ?? 1);
    return ons.length > n ? { error: `Gift of the Protectors holds up to ${n} name${n === 1 ? "" : "s"} for ${by.name} (its CHA modifier, at least one).` } : { text: "The first of them reduced to 0 Hit Points drops to 1 instead, and the gift is spent for all until its Warlock finishes a Long Rest (1 hour, and a Book of Shadows, to write the names)." };
  } },
  // "As a Bonus Action, you can use a vial of Basic Poison to coat one weapon or up to three pieces of ammunition ... retains potency for 1
  // minute or until its damage is dealt" (the attack tool adds it: strikes.ts)
  "basic poison": { name: "Basic Poison", level: 0, bonus: true, targets: "self", left: 9, pre: () => ({ text: "Its next hit that deals Piercing or Slashing damage adds 1d4 Poison, and the poison is spent." }) },
  // Open Hand Technique, Addle: "The target can't make Opportunity Attacks until the start of its next turn." ponytail: it lasts to the start
  // of the Monk's next turn (an effect counts on its maker's turns), a little longer: end it at the target's turn if it matters
  "addle": { name: "Addle", level: 0, trait: "Open Hand Technique", targets: 1, left: 0, also: { noOA: true }, pre: (s, by, ons, input) => {
    const paid = openHand(s, by, { targets: ons.map((o) => o.id) });
    return paid && "error" in paid ? paid : ons[0] === by && !input.targets?.length ? { error: "Addle is on the creature the Flurry of Blows strike hit: name it in targets." } : { text: "It can't make Opportunity Attacks." };
  } },
  // "As a Bonus Action, you can drink a vial of Antitoxin to gain Advantage on saving throws to avoid or end the Poisoned condition for 1 hour"
  "antitoxin": { name: "Antitoxin", level: 0, bonus: true, targets: "self", left: 599, mods: { advVs: ["poisoned"] } },
  // "Sunlight Sensitivity. While in sunlight, the [creature] has Disadvantage on ability checks and attack rolls"
  "sunlight": { name: "Sunlight", level: 0, targets: "area", needs: "Sunlight Sensitivity", mods: { own: "disadvantage", disChecks: ALL }, pre: () => ({ text: "End it on a creature that leaves the sunlight." }) },
  // "A burning creature or object takes 1d4 Fire damage at the start of each of its turns" (an action to put it out: end)
  "burning": { name: "Burning", level: 0, targets: "area", also: { tick: { dice: "1d4", type: "fire" } }, pre: () => ({ text: "1d4 Fire at the start of each of its turns, until an action puts it out (end)." }) },
  // "When a creature runs out of breath or is choking, it gains 1 Exhaustion level at the end of each of its turns. When a creature can
  // breathe again, it removes all levels of Exhaustion it gained from suffocating"
  "suffocating": { name: "Suffocating", level: 0, targets: "area", also: { choke: 0 }, pre: () => ({ text: "1 Exhaustion level at the end of each of its turns, all gone when it breathes again (end). It can hold its breath 1 + its CON modifier minutes first: the table's clock." }) },
};

/** def's mods with what by's traits add: "You have Immunity to the Charmed and Frightened conditions while your Rage is active"; "You and
 * your allies have Immunity to the Frightened [Aura of Courage] / Charmed [Aura of Devotion] condition while in your Aura of Protection".
 * (C28) the aura's suppresses a condition already there ("that condition has no effect on that ally while there": back when the aura ends
 * on it, lasting.ts unsuppress); Mindless Rage's ends it ("the condition ends on you") */
export function traitMods(by: Combatant, name: string, mods: Mods | undefined): Mods | undefined {
  const immune = name === "Rage" && has(by.traits, "mindless rage") ? ["charmed", "frightened"]
    : name === "Aura of Protection" ? [...(has(by.traits, "aura of courage") ? ["frightened"] : []), ...(has(by.traits, "aura of devotion") ? ["charmed"] : [])] : [];
  return immune.length ? { ...mods, immune: [...(mods?.immune ?? []), ...immune] } : mods;
}
