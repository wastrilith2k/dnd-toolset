// (C23b) What pays for a casting when no slot does, named by the call's free: a feature with its own limits (Divine Intervention, Natural
// Recovery), a ritual, a Spell Scroll (its own save DC and attack bonus by the spell's level), or an entry in the caster's uses (a stat
// block's "2/Day"). tools.ts puts the name on scene.freeCast; castSlot (slots.ts), the one place every casting passes, consumes it here. Also
// the SRD's lists a casting is checked against: the spells with the Ritual tag and the Evocation school. Rules paraphrased from the System
// Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0
// (https://creativecommons.org/licenses/by/4.0/legalcode).
import { has } from "./conditions.ts";
import { GRANTS } from "./owns.ts";
import { SRD_SPELLS } from "./srd-spells.ts";
import { TRAITS } from "./traits.ts";
import { spendUse, usesOf } from "./uses.ts";
import type { Combatant, Scene } from "./types.ts";

const key = (x: string) => x.trim().toLowerCase().replace(/’/g, "'");
/** the SRD 5.2.1 spells with the Ritual tag */
const RITUALS = ["alarm", "animal messenger", "augury", "commune", "commune with nature", "comprehend languages", "contact other plane", "detect magic", "detect poison and disease", "divination", "find familiar",
  "floating disk", "forbiddance", "gentle repose", "identify", "illusory script", "instant summons", "locate animals or plants", "magic mouth", "meld into stone", "phantom steed",
  "purify food and drink", "silence", "speak with animals", "telepathic bond", "tiny hut", "unseen servant", "water breathing", "water walk"];
/** the SRD 5.2.1 spells of the Evocation school (Empowered Evocation, Sculpt Spells) */
const EVOCATION = ["acid arrow", "acid splash", "arcane hand", "arcane sword", "blade barrier", "burning hands", "chain lightning", "chromatic orb", "cone of cold", "continual flame", "darkness",
  "daylight", "delayed blast fireball", "divine smite", "divine word", "eldritch blast", "faerie fire", "fireball", "fire bolt", "fire shield", "fire storm", "flame blade", "flame strike", "forcecage",
  "freezing sphere", "guiding bolt", "gust of wind", "hellish rebuke", "ice storm", "light", "lightning bolt", "magic missile", "meteor swarm", "moonbeam", "prismatic spray", "ray of frost",
  "sacred flame", "scorching ray", "searing smite", "shatter", "shocking grasp", "sorcerous burst", "spiritual weapon", "starry wisp", "sunbeam", "sunburst", "thunderwave", "tiny hut",
  "vitriolic sphere", "wall of fire", "wall of force", "wall of ice", "wall of stone", "wind wall"];
export const isEvocation = (spell: string) => EVOCATION.includes(key(spell));

/** a Spell Scroll's save DC and attack bonus by its spell's level ("The level of the spell on the scroll determines the spell's saving throw DC
 * and attack bonus") */
export const scroll = (level: number): { dc: number; toHit: number } => (level <= 2 ? { dc: 13, toHit: 5 } : level <= 4 ? { dc: 15, toHit: 7 } : level <= 6 ? { dc: 17, toHit: 9 } : level <= 8 ? { dc: 18, toHit: 10 } : { dc: 19, toHit: 11 });
export const SCROLL = "spell scroll";
/** the call is a Spell Scroll's casting (scene.freeCast) */
export const scrolled = (s: Scene) => key(s.freeCast ?? "") === SCROLL;

/** the once-a-rest features a Short Rest brings back too (rest.ts); the Boon of Fate's also when its holder rolls Initiative (checks.ts) */
export const SHORT_BACK = ["stroke of luck", "boon of fate"];

/** a use of by's once-a-rest feature name (mutates by): its uses entry when listed, else its trait and the sheet's spent list */
export function once(by: Combatant, name: string, owned = false): { error: string } | { text: string } {
  if (usesOf(by, name)) return spendUse(by, name);
  // owned: its caller checked who has it (a class level's: owns.ts)
  if (!owned && !has(by.traits, key(name))) return { error: `${by.name} has no ${name} (the trait, or an entry in uses).` };
  if (has(by.spent, key(name))) return { error: `${by.name} has used ${name}: it comes back when it finishes a ${SHORT_BACK.includes(key(name)) ? "Short or Long" : "Long"} Rest.` };
  by.spent = [...(by.spent ?? []), name];
  return { text: ` ${name}: used until ${by.name} finishes a ${SHORT_BACK.includes(key(name)) ? "Short or Long" : "Long"} Rest.` };
}

/** (C26) why by's uses entry name can't pay for a casting of what; undefined when it can. An entry that lists its spells (casts) pays for
 * those; one named for a spell is that spell's own uses; one named for a feature the library runs (a trait the rules read, a class feature,
 * Wild Shape) or for the creature's own stat block action or attack casts nothing. Any other (an item, a feat, a species trait) pays.
 * ponytail: an entry with no casts pays for any spell, as free: true does: the tool can't know a staff's list. casts on every item entry when
 * an app wants it held */
/** (C26 review) the spells a library feature's use casts by the rules, when its entry lists none. Wild Companion: "expend a spell slot or a
 * use of Wild Shape to cast the Find Familiar spell" */
const CASTS: Record<string, string[]> = { "wild shape": ["Find Familiar"] };
const NOT_CASTING = [...TRAITS.map(key), ...Object.keys(GRANTS), "wild shape", "giant ancestry", "sorcerous restoration"];
function cantPay(by: Combatant, name: string, what: string): { error: string } | undefined {
  const u = usesOf(by, name)!, k = key(name), w = key(what), is = (x: { name: string }) => key(x.name) === k;
  const casts = u.casts ?? CASTS[k];
  if (casts) return casts.some((x) => key(x) === w) ? undefined : { error: `${u.name} casts ${casts.join(", ") || "nothing"} (${u.casts ? "its entry's casts" : "by the rules; list more in its entry's casts"}): not ${what}. Nothing was spent.` };
  if (k === w) return undefined;
  if (SRD_SPELLS.some((x) => key(x) === k)) return { error: `"${u.name}" in ${by.name}'s uses is that spell's own uses: it casts ${u.name}, not ${what}. Nothing was spent.` };
  if ([...(by.actions ?? []), ...(by.attacks ?? []), ...(by.recharge ?? [])].some(is)) return { error: `${u.name} is ${by.name}'s own action on its stat block, not something that casts ${what}: it pays for no spell. Nothing was spent.` };
  if (NOT_CASTING.includes(k)) return { error: `${u.name} is a feature with its own use, not a spell's: it casts no spell the tools know of, so ${what} isn't cast with it. If this sheet's ${u.name} does cast it, list the spell in the entry's casts (uses: { name, casts: ["${what}"] }). Nothing was spent.` };
  return undefined;
}

/** the casting of what at level paid by scene.freeCast (mutates s: the name is consumed, the use spent). lowest: the spell's own level */
export function freeCast(s: Scene, by: Combatant, what: string, level: number, lowest?: number): { error: string } | { text: string } {
  const name = s.freeCast!.trim(), k = key(name);
  delete s.freeCast;
  if (level < 1 && k !== SCROLL) return { error: `free: "${name}" pays for a spell of level 1 or higher: ${what} is cast as a cantrip, which nothing pays for. Leave free out.` };
  if (k === "ritual") {
    if (!RITUALS.includes(key(what))) return { error: `${what} has no Ritual tag: a ritual casting is for ${RITUALS.join(", ")}.` };
    if (lowest !== undefined && level !== lowest) return { error: `A ritual spends no slot, so ${what} is cast at its own level (${lowest}): leave level out.` };
    if (s.turn?.tracked) return { error: `A ritual takes 10 minutes longer to cast than normal: ${what} can't be cast as one on a turn in a fight (end the fight's turns first, or cast it with a slot).` };
    return { text: ` ${what} is cast as a ritual: 10 minutes longer, no slot spent (${by.name} must have it prepared).` };
  }
  if (k === SCROLL) return { text: ` ${what} is cast from a Spell Scroll, which crumbles to dust: no slot spent; save DC ${scroll(level).dc} and attack bonus +${scroll(level).toHit} are the scroll's. (The spell must be on ${by.name}'s spell list; one above the level it can cast needs a DC ${10 + level} check with its spellcasting ability first: check.)` };
  // (review) "cast that spell without expending a spell slot": with no slot there is nothing to cast it higher with
  if (lowest !== undefined && level !== lowest) return { error: `free: "${name}" spends no slot, so ${what} is cast at its own level (${lowest}): leave level out.` };
  if (k === "divine intervention" && level > 5) return { error: `Divine Intervention casts a Cleric spell of level 5 or lower: ${what} is cast at level ${level}.` };
  if (k === "divine intervention" || k === "natural recovery") {
    const used = once(by, k === "divine intervention" ? "Divine Intervention" : "Natural Recovery");
    return "error" in used ? used : { text: `${used.text} No slot spent${k === "divine intervention" ? " (a Cleric spell that isn't a Reaction, cast as part of its Magic action; no Material components needed)" : " (a spell prepared from its Circle Spells)"}.` };
  }
  if (!usesOf(by, name)) return { error: `free: "${name}" names what pays for the casting: Ritual, Spell Scroll, Divine Intervention, Natural Recovery, or an entry in ${by.name}'s uses (it lists ${by.uses?.map((u) => u.name).join(", ") || "none"}). free: true when nothing the scene tracks pays.` };
  const used = cantPay(by, name, what) ?? spendUse(by, name);
  return "error" in used ? used : { text: `${used.text} No slot spent.` };
}
