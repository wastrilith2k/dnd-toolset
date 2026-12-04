// (C25) The SRD 5.2.1 spells whose Duration is "Concentration, up to ...", each with its level: 133 of the 339, read from the SRD's text by
// scripts/srd-conc.py. A spell here that no table resolves (Fly, Levitate, Darkness, Fog Cloud, Silence, Wall of Force) is cast through act,
// which records the concentration (cast.ts). From the System Reference Document 5.2.1 by Wizards of the Coast LLC
// (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
export const SRD_CONCENTRATION: Record<string, number> = {
  "alter self": 2, "animate objects": 5, "antilife shell": 5, "antimagic field": 8, "arcane eye": 4, "arcane hand": 5, "arcane sword": 7, "aura of life": 4, "bane": 1, "banishment": 4,
  "beacon of hope": 3, "bestow curse": 3, "black tentacles": 4, "blade barrier": 6, "bless": 1, "blur": 2, "call lightning": 3, "calm emotions": 2, "clairvoyance": 3, "cloudkill": 5,
  "compulsion": 4, "confusion": 4, "conjure animals": 3, "conjure celestial": 7, "conjure elemental": 5, "conjure fey": 6, "conjure minor elementals": 4, "conjure woodland beings": 4,
  "control water": 4, "control weather": 8, "dancing lights": 0, "darkness": 2, "delayed blast fireball": 7, "detect evil and good": 1, "detect magic": 1, "detect poison and disease": 1,
  "detect thoughts": 2, "dispel evil and good": 5, "dominate beast": 4, "dominate monster": 8, "dominate person": 5, "dragon's breath": 2, "earthquake": 8, "enhance ability": 2,
  "enlarge/reduce": 2, "ensnaring strike": 1, "entangle": 1, "enthrall": 2, "expeditious retreat": 1, "eyebite": 6, "faerie fire": 1, "fear": 3, "find the path": 6, "flame blade": 2,
  "flaming sphere": 2, "flesh to stone": 6, "fly": 3, "fog cloud": 1, "forcecage": 7, "gaseous form": 3, "gate": 9, "giant insect": 4, "globe of invulnerability": 6,
  "greater invisibility": 4, "guidance": 0, "gust of wind": 2, "haste": 3, "heat metal": 2, "heroism": 1, "hex": 1, "hideous laughter": 1, "hold monster": 5, "hold person": 2, "holy aura": 8,
  "hunter's mark": 1, "hypnotic pattern": 3, "incendiary cloud": 8, "insect plague": 5, "invisibility": 2, "irresistible dance": 6, "levitate": 2, "locate creature": 4, "locate object": 2,
  "major image": 3, "maze": 8, "mind spike": 2, "mislead": 5, "modify memory": 5, "moonbeam": 2, "move earth": 6, "pass without trace": 2, "phantasmal force": 2, "phantasmal killer": 4,
  "polymorph": 4, "project image": 7, "protection from energy": 3, "protection from evil and good": 1, "ray of enfeeblement": 2, "resilient sphere": 4, "resistance": 0, "reverse gravity": 7,
  "scrying": 5, "shapechange": 9, "shield of faith": 1, "shining smite": 2, "silence": 2, "silent image": 1, "sleep": 1, "sleet storm": 3, "slow": 3, "spider climb": 2, "spike growth": 2,
  "spirit guardians": 3, "spiritual weapon": 2, "stinking cloud": 3, "stoneskin": 4, "storm of vengeance": 9, "suggestion": 2, "summon dragon": 5, "sunbeam": 6, "telekinesis": 5,
  "tree stride": 5, "true polymorph": 9, "tsunami": 8, "vampiric touch": 3, "wall of fire": 4, "wall of force": 5, "wall of ice": 6, "wall of stone": 5, "wall of thorns": 6, "web": 2,
  "weird": 9, "wind wall": 3,
};
/** the slot level from which a spell above stops needing Concentration: "If you use a level 5+ spell slot, the spell doesn't require
 * Concentration" (Bestow Curse); "The spell lasts until dispelled, without requiring Concentration, if cast with a level 4+ spell slot"
 * (Major Image). The SRD's only two */
const UNBOUND: Record<string, number> = { "bestow curse": 5, "major image": 4 };

/** the level of an SRD spell that needs Concentration when cast with a slot of level (its own when left out); undefined: it needs none */
export function concentrationOf(spell: string, level?: number): number | undefined {
  const k = spell.trim().toLowerCase().replace(/’/g, "'");
  if (!Object.hasOwn(SRD_CONCENTRATION, k)) return undefined;
  return level !== undefined && Object.hasOwn(UNBOUND, k) && level >= UNBOUND[k]! ? undefined : SRD_CONCENTRATION[k];
}
