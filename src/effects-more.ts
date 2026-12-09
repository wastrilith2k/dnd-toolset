// The rest of the SRD's lasting spells by name (C23a): the rows that went through effect's custom, in the shape of lasting.ts EFFECTS
// (MORE_EFFECTS, read by effect through effectDef). Kept out of lasting.ts so the tool descriptions don't list them. Rules paraphrased from
// the System Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0
// (https://creativecommons.org/licenses/by/4.0/legalcode).
import { endLasting } from "./lasting.ts";
import type { Def } from "./lasting.ts";
import type { Ability } from "./types.ts";

const SIX: Ability[] = ["str", "dex", "con", "int", "wis", "cha"];
const OUTSIDERS = ["celestial", "elemental", "fey", "fiend", "undead"];

// ponytail: an hour and more is counted in rounds (600 an hour) on the caster's turn starts, as Mage Armor's 8 hours are; a concentration
// spell lasts until its concentration ends
export const MORE_EFFECTS: Record<string, Def> = {
  "aid": { name: "Aid", level: 2, targets: 3, left: 4799, maxHp: 5, maxHpPer: 5 },
  "calm emotions": { name: "Calm Emotions", level: 2, conc: true, save: "cha", targets: "area", only: "humanoid", mods: { immune: ["charmed", "frightened"] },
    says: "This is its first effect (the tool suppresses Charmed and Frightened until the spell ends on the creature, then puts back what still holds them). The other, chosen for each creature, makes it Indifferent to creatures it is Hostile toward until it takes damage or sees its allies take it: narrate that, and end the effect on it." },
  // ponytail: Dragon's Breath's exhale (the bearer's own Magic action against the caster's DC) is a save call with typed dice: no call has both a user and another's DC
  "dragon's breath": { name: "Dragon's Breath", level: 2, bonus: true, conc: true, targets: 1, picks: ["acid", "cold", "fire", "lightning", "poison"],
    says: "The bearer can take a Magic action to exhale a 15-foot Cone: each creature in it makes a DEX save against the caster's spell save DC, 3d6 of the chosen type (1d6 more a slot level above 2), half on a success." },
  // ponytail: one ability a call (the SRD lets each target of an upcast have its own)
  "enhance ability": { name: "Enhance Ability", level: 2, conc: true, targets: 1, more: true, picks: ["str", "dex", "int", "wis", "cha"], mods: (_l, _s, _m, pick) => ({ advChecks: [pick as Ability] }) },
  // (C28) "You touch a nonmagical weapon ... The spell ends early if you cast it again": the weapon named (one of the target's attacks), and a
  // second casting ends the first. ponytail: that the weapon is nonmagical is the model's
  "magic weapon": { name: "Magic Weapon", level: 2, bonus: true, targets: 1, left: 599, pre: (s, by, ons, input) => {
    const on = ons[0]!, atk = on.attacks?.find((a) => a.name.trim().toLowerCase() === input.weapon?.trim().toLowerCase());
    if (!atk) return { error: `Magic Weapon touches one weapon: name it (weapon), one of ${on.name}'s attacks (${on.attacks?.filter((a) => !a.spell).map((a) => a.name).join(", ") || "none"}).` };
    if (atk.spell || /unarmed strike/i.test(atk.name)) return { error: `Magic Weapon touches a weapon: ${atk.name} isn't a weapon.` };
    const n = (input.level ?? 2) >= 6 ? 3 : (input.level ?? 2) >= 3 ? 2 : 1, again = endLasting(s, (l) => l.by === by.id && l.name === "Magic Weapon");
    return { text: `${again ? `The first Magic Weapon ends.${again}` : ""}`, mods: { attack: `+${n}`, damage: { dice: `+${n}`, weapon: true }, with: atk.name } };
  }, says: "The bonus is on that weapon's attacks only." },
  "protection from poison": { name: "Protection from Poison", level: 2, targets: 1, left: 599, cures: ["Poisoned"], mods: { resist: ["poison"], advVs: ["poisoned"] } },
  "ray of enfeeblement": { name: "Ray of Enfeeblement", level: 2, conc: true, save: "con", repeat: true, targets: 1, mods: { disSaves: ["str"], disChecks: ["str"], weaken: "1d8" },
    says: "A creature that failed also has Disadvantage on attack rolls that use Strength (mode on those attacks), and the tool takes 1d8 off every damage roll it makes (attack, save and damage with it as by). One that succeeded has Disadvantage on its next attack roll before the start of the caster's next turn (mode)." },
  "beacon of hope": { name: "Beacon of Hope", level: 3, conc: true, targets: "area", mods: { advSaves: ["wis"], maxHeal: true }, says: "Healing its bearers receive is the dice's maximum (the heal tool's). Their Death Saving Throws have Advantage: death_save with mode: \"advantage\"." },
  "blink": { name: "Blink", level: 3, targets: "self", left: 9, each: "blink", says: "The turn tool rolls the d6 at the end of each of the caster's turns and says whether it vanishes." },
  "protection from energy": { name: "Protection from Energy", level: 3, conc: true, targets: 1, picks: ["acid", "cold", "fire", "lightning", "thunder"], mods: (_l, _s, _m, pick) => ({ resist: [pick!] }) },
  "aura of life": { name: "Aura of Life", level: 4, conc: true, targets: "area", mods: { resist: ["necrotic"] }, revive: true,
    says: "targets are the caster and its allies in the 30-foot Emanation (end it on one that leaves). Their HP maximums can't be reduced while in it (don't apply a reduction), and one at 0 HP regains 1 HP at the start of its turn (the turn tool's)." },
  // (C28) on any attack of the caster's, a spell attack's too, of the type each attack's strikeType chooses (the casting's damageType when it
  // gives none). ponytail: the target being in the 15-foot Emanation is the model's (a hit outside it: end the spell first, or narrate)
  "conjure minor elementals": { name: "Conjure Minor Elementals", level: 4, conc: true, targets: "self", picks: ["acid", "cold", "fire", "lightning"],
    mods: (l, _s, _m, pick) => ({ damage: { dice: `${l - 2}d8`, type: pick, choose: ["acid", "cold", "fire", "lightning"] } }),
    says: "The extra damage is for a hit on a creature in the 15-foot Emanation, of the type each attack's strikeType chooses (else this one); the ground there is Difficult Terrain for the caster's enemies." },
  "death ward": { name: "Death Ward", level: 4, targets: 1, left: 4799, ward: true },
  "fire shield": { name: "Fire Shield", level: 4, targets: "self", left: 99, picks: ["warm", "chill"], mods: (_l, _s, _m, pick) => ({ resist: [pick === "warm" ? "cold" : "fire"] }), retaliate: (pick) => ({ dice: "2d8", type: pick === "warm" ? "fire" : "cold" }) },
  "freedom of movement": { name: "Freedom of Movement", level: 4, targets: 1, more: true, left: 599, mods: { immune: ["paralyzed", "restrained"] },
    says: "Its movement ignores Difficult Terrain, magic can't reduce its Speed, and it can spend 5 feet of movement to escape nonmagical restraints or a grapple (end)." },
  "stoneskin": { name: "Stoneskin", level: 4, conc: true, targets: 1, mods: { resist: ["bludgeoning", "piercing", "slashing"] } },
  "dispel evil and good": { name: "Dispel Evil and Good", level: 5, conc: true, targets: "self", mods: { against: "disadvantage", foes: OUTSIDERS },
    says: "Its caster can end it early with a Magic action: Break Enchantment (a touched creature is no longer possessed, Charmed or Frightened by those creature types: end) or Dismissal (one of those types within 5 feet makes a CHA save or is sent back to its home plane: save, ability cha, by the caster, spell: true, free: true); then end the spell." },
  // ponytail: the 10 minutes' casting and the hour's eating aren't counted (the result says them): the call is the feast's end, when its benefits set in; one 2d10 for all who ate
  "heroes' feast": { name: "Heroes' Feast", slow: "10 minutes", level: 6, targets: 12, left: 14399, maxHpDice: "2d10", mods: { resist: ["poison"], immune: ["frightened", "poisoned"] } },
  "holy aura": { name: "Holy Aura", level: 8, conc: true, targets: "area", mods: { advSaves: SIX, against: "disadvantage" },
    says: "When a Fiend or an Undead hits a bearer with a melee attack roll, call save (source: \"Holy Aura\", by the caster, the attacker as target): the tool rolls its CON save and blinds it until the end of its next turn." },
  "maze": { name: "Maze", level: 8, conc: true, targets: 1, says: "The target is in a demiplane until the spell ends: nothing here can target it. Its Study action is a DC 20 Intelligence (Investigation) check (check): on a success it escapes and the spell ends (end)." },
  "mind blank": { name: "Mind Blank", level: 8, targets: 1, left: 14399, mods: { immune: ["psychic", "charmed"] } },
  "foresight": { name: "Foresight", slow: "1 minute", level: 9, targets: 1, left: 4799, mods: { own: "advantage", against: "disadvantage", advSaves: SIX, advChecks: SIX },
    says: "Advantage on every D20 Test: the tool gives it on attack rolls, saves and ability checks; say mode: \"advantage\" on its Initiative and death saves. Casting it again ends this one." },
};
