// (C27) The level of every spell of the SRD 5.2.1 (339; 0: a cantrip), and how long its Concentration spells of an hour or more can last, read from
// the SRD's text by scripts/srd-levels.py. A spell here that no table resolves is still known to be a casting with a price (saves.ts), and a
// rest knows which concentration it outlasts (rest-ends.ts). From the System Reference Document 5.2.1 by Wizards of the Coast LLC
// (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
export const SRD_LEVELS: Record<string, number> = {
  "acid arrow": 2, "acid splash": 0, "aid": 2, "alarm": 1, "alter self": 2, "animal friendship": 1, "animal messenger": 2, "animal shapes": 8, "animate dead": 3,
  "animate objects": 5, "antilife shell": 5, "antimagic field": 8, "antipathy/sympathy": 8, "arcane eye": 4, "arcane hand": 5, "arcane lock": 2, "arcane sword": 7,
  "arcanist's magic aura": 2, "astral projection": 9, "augury": 2, "aura of life": 4, "awaken": 5, "bane": 1, "banishment": 4, "barkskin": 2, "beacon of hope": 3,
  "befuddlement": 8, "bestow curse": 3, "black tentacles": 4, "blade barrier": 6, "bless": 1, "blight": 4, "blindness/deafness": 2, "blink": 3, "blur": 2,
  "burning hands": 1, "call lightning": 3, "calm emotions": 2, "chain lightning": 6, "charm monster": 4, "charm person": 1, "chill touch": 0, "chromatic orb": 1,
  "circle of death": 6, "clairvoyance": 3, "clone": 8, "cloudkill": 5, "color spray": 1, "command": 1, "commune": 5, "commune with nature": 5, "comprehend languages": 1,
  "compulsion": 4, "cone of cold": 5, "confusion": 4, "conjure animals": 3, "conjure celestial": 7, "conjure elemental": 5, "conjure fey": 6,
  "conjure minor elementals": 4, "conjure woodland beings": 4, "contact other plane": 5, "contagion": 5, "contingency": 6, "continual flame": 2, "control water": 4,
  "control weather": 8, "counterspell": 3, "create food and water": 3, "create or destroy water": 1, "create undead": 6, "creation": 5, "cure wounds": 1,
  "dancing lights": 0, "darkness": 2, "darkvision": 2, "daylight": 3, "death ward": 4, "delayed blast fireball": 7, "demiplane": 8, "detect evil and good": 1,
  "detect magic": 1, "detect poison and disease": 1, "detect thoughts": 2, "dimension door": 4, "disguise self": 1, "disintegrate": 6, "dispel evil and good": 5,
  "dispel magic": 3, "dissonant whispers": 1, "divination": 4, "divine favor": 1, "divine smite": 1, "divine word": 7, "dominate beast": 4, "dominate monster": 8,
  "dominate person": 5, "dragon's breath": 2, "dream": 5, "druidcraft": 0, "earthquake": 8, "eldritch blast": 0, "elementalism": 0, "enhance ability": 2,
  "enlarge/reduce": 2, "ensnaring strike": 1, "entangle": 1, "enthrall": 2, "etherealness": 7, "expeditious retreat": 1, "eyebite": 6, "fabricate": 4, "faerie fire": 1,
  "faithful hound": 4, "false life": 1, "fear": 3, "feather fall": 1, "find familiar": 1, "find steed": 2, "find the path": 6, "find traps": 2, "finger of death": 7,
  "fire bolt": 0, "fire shield": 4, "fire storm": 7, "fireball": 3, "flame blade": 2, "flame strike": 5, "flaming sphere": 2, "flesh to stone": 6, "floating disk": 1,
  "fly": 3, "fog cloud": 1, "forbiddance": 6, "forcecage": 7, "foresight": 9, "freedom of movement": 4, "freezing sphere": 6, "gaseous form": 3, "gate": 9, "geas": 5,
  "gentle repose": 2, "giant insect": 4, "glibness": 8, "globe of invulnerability": 6, "glyph of warding": 3, "goodberry": 1, "grease": 1, "greater invisibility": 4,
  "greater restoration": 5, "guardian of faith": 4, "guards and wards": 6, "guidance": 0, "guiding bolt": 1, "gust of wind": 2, "hallow": 5, "hallucinatory terrain": 4,
  "harm": 6, "haste": 3, "heal": 6, "healing word": 1, "heat metal": 2, "hellish rebuke": 1, "heroes' feast": 6, "heroism": 1, "hex": 1, "hideous laughter": 1,
  "hold monster": 5, "hold person": 2, "holy aura": 8, "hunter's mark": 1, "hypnotic pattern": 3, "ice knife": 1, "ice storm": 4, "identify": 1, "illusory script": 1,
  "imprisonment": 9, "incendiary cloud": 8, "inflict wounds": 1, "insect plague": 5, "instant summons": 6, "invisibility": 2, "irresistible dance": 6, "jump": 1,
  "knock": 2, "legend lore": 5, "lesser restoration": 2, "levitate": 2, "light": 0, "lightning bolt": 3, "locate animals or plants": 2, "locate creature": 4,
  "locate object": 2, "longstrider": 1, "mage armor": 1, "mage hand": 0, "magic circle": 3, "magic jar": 6, "magic missile": 1, "magic mouth": 2, "magic weapon": 2,
  "magnificent mansion": 7, "major image": 3, "mass cure wounds": 5, "mass heal": 9, "mass healing word": 3, "mass suggestion": 6, "maze": 8, "meld into stone": 3,
  "mending": 0, "message": 0, "meteor swarm": 9, "mind blank": 8, "mind spike": 2, "minor illusion": 0, "mirage arcane": 7, "mirror image": 2, "mislead": 5,
  "misty step": 2, "modify memory": 5, "moonbeam": 2, "move earth": 6, "nondetection": 3, "pass without trace": 2, "passwall": 5, "phantasmal force": 2,
  "phantasmal killer": 4, "phantom steed": 3, "planar ally": 6, "planar binding": 5, "plane shift": 7, "plant growth": 3, "poison spray": 0, "polymorph": 4,
  "power word heal": 9, "power word kill": 9, "power word stun": 8, "prayer of healing": 2, "prestidigitation": 0, "prismatic spray": 7, "prismatic wall": 9,
  "private sanctum": 4, "produce flame": 0, "programmed illusion": 6, "project image": 7, "protection from energy": 3, "protection from evil and good": 1,
  "protection from poison": 2, "purify food and drink": 1, "raise dead": 5, "ray of enfeeblement": 2, "ray of frost": 0, "ray of sickness": 1, "regenerate": 7,
  "reincarnate": 5, "remove curse": 3, "resilient sphere": 4, "resistance": 0, "resurrection": 7, "reverse gravity": 7, "revivify": 3, "rope trick": 2,
  "sacred flame": 0, "sanctuary": 1, "scorching ray": 2, "scrying": 5, "searing smite": 1, "secret chest": 4, "see invisibility": 2, "seeming": 5, "sending": 3,
  "sequester": 7, "shapechange": 9, "shatter": 2, "shield": 1, "shield of faith": 1, "shillelagh": 0, "shining smite": 2, "shocking grasp": 0, "silence": 2,
  "silent image": 1, "simulacrum": 7, "sleep": 1, "sleet storm": 3, "slow": 3, "sorcerous burst": 0, "spare the dying": 0, "speak with animals": 1, "speak with dead": 3,
  "speak with plants": 3, "spider climb": 2, "spike growth": 2, "spirit guardians": 3, "spiritual weapon": 2, "starry wisp": 0, "stinking cloud": 3, "stone shape": 4,
  "stoneskin": 4, "storm of vengeance": 9, "suggestion": 2, "summon dragon": 5, "sunbeam": 6, "sunburst": 8, "symbol": 7, "telekinesis": 5, "telepathic bond": 5,
  "teleport": 7, "teleportation circle": 5, "thaumaturgy": 0, "thunderwave": 1, "time stop": 9, "tiny hut": 3, "tongues": 3, "transport via plants": 6, "tree stride": 5,
  "true polymorph": 9, "true resurrection": 9, "true seeing": 6, "true strike": 0, "tsunami": 8, "unseen servant": 1, "vampiric touch": 3, "vicious mockery": 0,
  "vitriolic sphere": 4, "wall of fire": 4, "wall of force": 5, "wall of ice": 6, "wall of stone": 5, "wall of thorns": 6, "warding bond": 2, "water breathing": 3,
  "water walk": 3, "web": 2, "weird": 9, "wind walk": 6, "wind wall": 3, "wish": 9, "word of recall": 6, "zone of truth": 2,
};

/** the SRD's Concentration spells whose Duration is "up to 1 hour" or longer, in hours; every other one lasts 10 minutes or less */
export const SRD_CONC_HOURS: Record<string, number> = {
  "alter self": 1, "antilife shell": 1, "antimagic field": 1, "arcane eye": 1, "control weather": 8, "dominate monster": 1, "enhance ability": 1, "find the path": 24,
  "fog cloud": 1, "forcecage": 1, "gaseous form": 1, "hex": 1, "hunter's mark": 1, "invisibility": 1, "locate creature": 1, "mind spike": 1, "mislead": 1,
  "move earth": 2, "pass without trace": 1, "polymorph": 1, "project image": 24, "protection from energy": 1, "shapechange": 1, "spider climb": 1, "stoneskin": 1,
  "suggestion": 8, "summon dragon": 1, "true polymorph": 1, "web": 1,
};

const key = (x: string) => x.trim().toLowerCase().replace(/’/g, "'");

/** an SRD spell's level (0: a cantrip); undefined: no SRD spell */
export const srdLevel = (spell: string | undefined): number | undefined => (spell !== undefined && Object.hasOwn(SRD_LEVELS, key(spell)) ? SRD_LEVELS[key(spell)] : undefined);

/** "Using a Higher-Level Spell Slot. Your Concentration can last longer": [slot level, hours] rows, the highest row at or under the slot wins */
const LONGER: Record<string, [number, number][]> = {
  "hex": [[2, 4], [3, 8], [5, 24]], "hunter's mark": [[3, 8], [5, 24]],
  "dominate beast": [[6, 1], [7, 8]], "dominate person": [[7, 1], [8, 8]], "dominate monster": [[9, 8]],
};

/** the hours a Concentration spell can last, cast with a slot of level (its own when left out); 0: under an hour (or no SRD spell) */
export function concHours(spell: string, level?: number): number {
  const k = key(spell), base = Object.hasOwn(SRD_CONC_HOURS, k) ? SRD_CONC_HOURS[k]! : 0;
  const more = level === undefined || !Object.hasOwn(LONGER, k) ? undefined : LONGER[k]!.filter(([at]) => level >= at).pop();
  return more ? more[1] : base;
}
