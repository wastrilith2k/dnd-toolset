// The trait names the rules here read from Combatant.traits (class features, species traits, feats, stat block traits), so an app can check its
// mapping: a name that isn't one of these does nothing. Names from the System Reference Document 5.2.1 by Wizards of the Coast LLC
// (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
import { distance } from "./names.ts";
import type { Scene } from "./types.ts";

/** every trait a rule reads (test/c20-nonsense.test.ts checks the source against it). Any case; a curly apostrophe is read as a straight one.
 * A reaction of a creature's own (react's "a reaction the target has as a trait") and act's feature take any name, so they aren't here */
export const TRAITS = [
  // (C25) the class and species features a tool runs by name, held by the trait when no uses entry or class level says so (owns.ts)
  "Action Surge", "Adrenaline Rush", "Aura of Protection", "Bardic Inspiration", "Breath Weapon", "Channel Divinity", "Dark One's Blessing", "Divine Spark", "Hurl Through Hell", "Intimidating Presence",
  "Lay on Hands", "Rage", "Reckless Attack", "Second Wind", "Stunning Strike", "Turn Undead", "Wholeness of Body", "Jack of All Trades",
  // (C23b)
  "Abjure Foes", "Aura of Courage", "Aura of Devotion", "Blessed Healer", "Boon of the Night Spirit", "Divine Intervention", "Divine Strike", "Escape the Horde", "Fast Hands", "Fiendish Vigor", "Fire's Burn", "Frenzy",
  "Frost's Chill", "Gift of the Protectors", "Gnomish Cunning", "Heroic Warrior", "Hill's Tumble", "Holy Nimbus", "Improved Blessed Strikes", "Improved Elemental Fury", "Land's Aid", "Large Form", "Lifedrinker",
  "Mindless Rage", "Multiattack Defense", "Natural Recovery", "Open Hand Technique", "Nature's Sanctuary", "Nature's Veil", "Powerful Build", "Primal Strike", "Radiant Strikes", "Relentless Endurance", "Resourceful", "Sacred Weapon",
  "Sculpt Spells", "Self-Restoration", "Smite of Protection", "Storm's Thunder", "Sunlight Sensitivity", "Superior Defense", "Superior Hunter's Prey",
  "Arcane Apotheosis", "Blindsight", "Bloodied Fury", "Boon of Combat Prowess", "Boon of Fate", "Boon of Irresistible Offense", "Boon of Spell Recall", "Brave", "Brutal Strike", "Countercharm",
  "Cunning Action", "Cutting Words", "Danger Sense", "Dark One's Own Luck", "Deflect Attacks", "Disciple of Life", "Disciplined Survivor", "Dwarven Resilience", "Eldritch Master", "Elemental Affinity", "Empowered Evocation",
  "Eldritch Smite", "Elusive", "Evasion", "Evergreen Wild Shape", "Feral Instinct", "Fey Ancestry", "Foe Slayer", "Font of Inspiration", "Grappler", "Great Weapon Fighting", "Halfling Luck", "Horde Breaker",
  "Immutable Form", "Improved Brutal Strike", "Improved Critical", "Indomitable Might", "Innate Sorcery", "Magic Resistance", "Magical Cunning", "Martial Arts", "Nimble Escape", "Overchannel",
  "Pack Tactics", "Parry", "Peerless Skill", "Perfect Focus", "Persistent Rage", "Potent Cantrip", "Potent Spellcasting", "Precise Hunter", "Preserve Life", "Quivering Palm", "Relentless Hunter", "Relentless Rage", "Reliable Talent",
  "Remarkable Athlete", "Restoring Touch", "Savage Attacker", "Sear Undead", "See Invisibility", "Shield", "Slow Fall", "Sorcery Incarnate", "Steady Aim", "Stone's Endurance", "Stroke of Luck",
  "Studied Attacks", "Superior Critical", "Superior Hunter's Defense", "Superior Inspiration", "Supreme Healing", "Supreme Sneak", "Survivor", "Swarm", "Tactical Mind", "Tireless", "Trance", "Truesight",
  "Two-Weapon Fighting", "Uncanny Dodge", "Uncanny Metabolism", "Undead Fortitude", "War Caster", "Wild Resurgence",
] as const;

/** the SRD's own name for a trait the library reads under another (lower case both): a Halfling's "Luck" */
export const TRAIT_ALIASES: Record<string, string> = { luck: "halfling luck" };

const key = (x: string) => x.trim().toLowerCase().replace(/’/g, "'");
const bare = (x: string) => key(x).replace(/[^a-z0-9]/g, "");

/** what in the scene looks like a mistake of the app's mapping: a trait one edit from a name the rules read (two for a name of 12 letters or
 * more), or equal to one but for its punctuation. Such a trait does nothing. The tools put these lines on every result (sceneNotes).
 * ponytail: a sheet's own feature one letter from a library name ("Grapple") is reported too; an allow-list input would silence it */
export function checkScene(scene: Scene): string[] {
  const known = [...TRAITS.map(key), ...Object.keys(TRAIT_ALIASES)], notes: string[] = [];
  for (const c of scene.combatants) for (const t of c.traits ?? []) {
    if (known.includes(key(t))) continue;
    const near = TRAITS.find((k) => bare(k) === bare(t) || distance(key(k), key(t)) <= (k.length >= 12 ? 2 : 1));
    if (near) notes.push(`${c.name}'s trait "${t}" isn't one the rules read; "${near}" is. As written it does nothing: fix the scene.`);
  }
  return notes;
}
