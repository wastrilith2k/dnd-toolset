// The rest of the SRD's save spells by name (C23a): the rows that were `generic` in docs/coverage/spells.md, in the shape of spells.ts
// SAVE_SPELLS (MORE_SAVES, read by save through saveSpell), the spells whose damage has no save (RUNS, read by damage), and what those rows need
// beyond the core table: a tally of three, a failed repeat's damage, a die rolled every turn, an area that stays without concentration, a
// casting with no save (act). Kept out of spells.ts so the tool descriptions don't list them. Rules paraphrased from the System Reference
// Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
import { roll, rollPart, scale } from "./dice.ts";
import type { Rng } from "./dice.ts";
import { cantAct, has, inPlay } from "./conditions.ts";
import { kill } from "./death.ts";
import { takeBonus } from "./economy.ts";
import { holding } from "./ready.ts";
import { castAs } from "./cast.ts";
import { armored, checkActs, endConcentration, endLasting, entry } from "./lasting.ts";
import { find, land } from "./scene.ts";
import { castAt, concentrate } from "./spells.ts";
import type { SaveSpell } from "./spells.ts";
import type { Combatant, Damage, Lasting, Scene } from "./types.ts";

const d = (dice: string, type: string, per?: string) => ({ dice, type, ...(per ? { per } : {}) });
const ABILITIES = ["str", "dex", "con", "int", "wis", "cha"] as const;
const FIGHT = "If the caster or its allies are fighting the target it saves with Advantage: say so with mode.";
const HURT = "It ends when the caster or its allies damage the target (the tool ends it on any damage).";
const NEXT = "It is recorded on each creature that failed: its turn will say so."; // (C25)
const ORDERS = "The caster orders it on its own turns with no action (a Reaction it orders costs the caster's own Reaction); what it does is yours to narrate. It saves again each time it takes damage: the tool rolls that.";
/** a prismatic ray or layer by colour (Prismatic Spray, Prismatic Wall) */
const ray = (type: string): Partial<SaveSpell> => ({ damage: [d("12d6", type)] });
const RAYS: Record<string, Partial<SaveSpell>> = {
  red: ray("fire"), orange: ray("acid"), yellow: ray("lightning"), green: ray("poison"), blue: ray("cold"),
  indigo: { conditions: ["Restrained"], repeat: true, again: { ability: "con", tally: { need: 3, wins: 0, fails: 0, then: ["Petrified"] } }, says: "Indigo: a CON save at the end of each of its turns (the tool rolls them): three successes end it, three failures leave it Petrified until Greater Restoration or the like." },
  violet: { conditions: ["Blinded"], until: "start", says: "Violet: at the start of the caster's next turn the Blinded ends (the tool ends it) and the creature makes a WIS save (call save: ability wis, by the caster, spell: true, free: true): on a failure it is sent to another plane of existence, the GM's choice." },
};
const dominate = (name: string, level: number, kinds?: string[]): SaveSpell => ({ name, level, ability: "wis", targets: 1, conditions: ["Charmed"], holds: "conc", conc: true, lone: true, repeat: true,
  again: { damage: true, hurtOnly: true, plain: true }, ...(kinds ? { kinds } : {}), says: `${FIGHT} ${ORDERS}` });

export const MORE_SAVES: Record<string, SaveSpell> = {
  // level 1
  "animal friendship": { name: "Animal Friendship", level: 1, ability: "wis", targets: 1, more: true, kinds: ["beast"], conditions: ["Charmed"], rounds: 14400, hurtEnds: true, says: HURT },
  "charm person": { name: "Charm Person", level: 1, ability: "wis", targets: 1, more: true, kinds: ["humanoid"], conditions: ["Charmed"], rounds: 600, hurtEnds: true, says: `${FIGHT} ${HURT} The Charmed creature is Friendly to the caster.` },
  "color spray": { name: "Color Spray", level: 1, ability: "con", conditions: ["Blinded"], until: "end" },
  "command": { name: "Command", level: 1, ability: "wis", targets: 1, more: true, options: {
    approach: { says: `Approach: on its next turn a creature that failed moves toward the caster by the shortest and most direct route, and its turn ends if it comes within 5 feet. ${NEXT}`, nextTurn: { told: "{who} moves toward the caster by the shortest and most direct route, and its turn ends if it comes within 5 feet of the caster." } },
    drop: { says: `Drop: on its next turn a creature that failed drops whatever it is holding, and then its turn ends. ${NEXT}`, nextTurn: { told: "{who} drops whatever it is holding and then its turn ends." } },
    flee: { says: `Flee: a creature that failed spends its next turn moving away from the caster by the fastest available means. ${NEXT}`, nextTurn: { told: "{who} spends this turn moving away from the caster by the fastest available means." } },
    grovel: { says: `Grovel: on its next turn a creature that failed has the Prone condition and its turn ends. ${NEXT}`, nextTurn: { told: "{who} {gives} and then its turn ends.", gives: ["Prone"] } },
    halt: { says: `Halt: on its next turn a creature that failed doesn't move and takes no action or Bonus Action. ${NEXT}`, nextTurn: { told: "{who} doesn't move and takes no action or Bonus Action this turn.", bars: ["action", "bonus"] } } } },
  "ensnaring strike": { name: "Ensnaring Strike", level: 1, ability: "str", bonus: true, targets: 1, conditions: ["Restrained"], holds: "conc", conc: true, lone: true, advBig: true,
    extra: { tick: { dice: "1d6", type: "piercing" } }, tickPer: "1d6", says: "Cast right after its caster hit with a weapon. The Restrained creature, or one within its reach, can take an action for a Strength (Athletics) check against the caster's spell save DC: a success ends the spell (end)." },
  "grease": { name: "Grease", level: 1, ability: "dex", conditions: ["Prone"], stands: 10, says: "For 1 minute a creature that enters the grease or ends its turn there saves too: call save again (by, source), at no cost. The area is Difficult Terrain." },
  // level 2
  "blindness/deafness": { name: "Blindness/Deafness", level: 2, ability: "con", targets: 1, more: true, rounds: 10, repeat: true, options: { blinded: { conditions: ["Blinded"] }, deafened: { conditions: ["Deafened"] } } },
  "phantasmal force": { name: "Phantasmal Force", level: 2, ability: "int", targets: 1, conc: true, holds: "conc", bare: true, lone: true,
    says: "On each of the caster's turns a phantasm that is a dangerous creature or hazard deals 2d8 Psychic to the target in its area or within 5 feet of it: call damage (source: \"Phantasmal Force\", by the caster), no dice. The target's Study action is an Intelligence (Investigation) check against the caster's spell save DC: a success ends the spell (end)." },
  "suggestion": { name: "Suggestion", level: 2, ability: "wis", targets: 1, conditions: ["Charmed"], holds: "conc", conc: true, lone: true, hurtEnds: true, says: `${HURT} The suggestion (25 words at most, achievable, not obviously harmful) and how the target pursues it are yours; the spell ends for it when the activity is done.` },
  "enthrall": { name: "Enthrall", level: 2, ability: "wis", conc: true, holds: "conc", bare: true, says: "A creature the caster or its companions are fighting succeeds automatically: leave it out of targets. A failure has -10 on Wisdom (Perception) checks and Passive Perception until the spell ends (subtract it yourself: check knows no flat penalty)." },
  // level 3
  "conjure animals": { name: "Conjure Animals", level: 3, ability: "dex", damage: [d("3d10", "slashing", "1d10")], half: false, conc: true, quiet: true, says: "The caster has Advantage on STR saves while within 5 feet of the pack (mode); moving the pack 30 feet goes with the caster's own move." },
  "fear": { name: "Fear", level: 3, ability: "wis", conditions: ["Frightened"], holds: "conc", conc: true, options: {
    cast: { says: "A creature that failed drops whatever it is holding. While Frightened it takes the Dash action and moves away from the caster by the safest route on each of its turns. When one ends its turn with no line of sight to the caster, call save again with choice: \"repeat\": a success ends the spell on it." },
    repeat: { conditions: undefined, holds: undefined, rerun: true } } },
  "sleet storm": { name: "Sleet Storm", level: 3, ability: "dex", conditions: ["Prone"], conc: true, quiet: true, late: true, fail: "unfocus", says: "A creature saves when it enters the storm for the first time on a turn or starts its turn there. The area is Heavily Obscured and Difficult Terrain." },
  "stinking cloud": { name: "Stinking Cloud", level: 3, ability: "con", conc: true, quiet: true, late: true, fail: "stink", says: "Only a creature that starts its turn in the cloud saves: call save at the start of its turn. Poisoned this way, it can't take an action or a Bonus Action that turn." },
  // level 4
  "banishment": { name: "Banishment", level: 4, ability: "cha", targets: 1, more: true, conditions: ["Incapacitated"], holds: "conc", conc: true, lone: true, says: "A banished creature is on a harmless demiplane until the spell ends: nothing can target it. An Aberration, Celestial, Elemental, Fey or Fiend doesn't return if the spell lasts its full minute." },
  "black tentacles": { name: "Black Tentacles", rerun: true, level: 4, ability: "str", damage: [d("3d6", "bludgeoning")], half: false, conditions: ["Restrained"], holds: "conc", conc: true, area: true, says: "A Restrained creature can take an action for a Strength (Athletics) check against the caster's spell save DC to end it on itself. The area is Difficult Terrain." },
  "charm monster": { name: "Charm Monster", level: 4, ability: "wis", targets: 1, more: true, conditions: ["Charmed"], rounds: 600, hurtEnds: true, says: `${FIGHT} ${HURT} The Charmed creature is Friendly to the caster.` },
  "confusion": { name: "Confusion", level: 4, ability: "wis", conc: true, holds: "conc", bare: true, repeat: true, extra: { each: "confusion", bars: ["bonus", "reaction"] }, says: "A confused creature can't take Bonus Actions or Reactions. The turn tool rolls its d10 at the start of each of its turns and says what it does, and its save at the end of each." },
  "conjure woodland beings": { name: "Conjure Woodland Beings", level: 4, ability: "wis", damage: [d("5d8", "force", "1d8")], conc: true, quiet: true, says: "While it lasts the caster can take the Disengage action as a Bonus Action." },
  "dominate beast": dominate("Dominate Beast", 4, ["beast"]),
  "guardian of faith": { name: "Guardian of Faith", level: 4, ability: "dex", damage: [d("20", "radiant")], stands: 4800, quiet: true, budget: 60, says: "An enemy saves when it first moves within 10 feet of the guardian on a turn or starts its turn there." },
  "phantasmal killer": { name: "Phantasmal Killer", level: 4, ability: "wis", damage: [d("4d10", "psychic", "1d10")], targets: 1, conc: true, holds: "conc", bare: true, lone: true, repeat: true,
    extra: { mods: { own: "disadvantage", disChecks: [...ABILITIES] } }, again: { hurt: { dice: "", type: "" } } },
  "wall of fire": { name: "Wall of Fire", level: 4, ability: "dex", damage: [d("5d8", "fire", "1d8")], conc: true, says: "Afterward its chosen side deals the same damage with no save to a creature that ends its turn within 10 feet of that side or inside the wall, or enters the wall for the first time on a turn: call damage (source: \"Wall of Fire\", by the caster), no dice." },
  // level 5
  "cloudkill": { name: "Cloudkill", rerun: true, level: 5, ability: "con", damage: [d("5d8", "poison", "1d8")], conc: true, says: "The Sphere moves 10 feet away from the caster at the start of each of its turns; a creature it moves onto saves too." },
  "conjure elemental": { name: "Conjure Elemental", oneHeld: true, level: 5, ability: "dex", damage: [d("8d8", "lightning", "1d8")], types: ["lightning", "thunder", "fire", "cold"], half: false, targets: 1, conditions: ["Restrained"], holds: "conc", conc: true, quiet: true, area: true, repeat: true,
    again: { start: true, hurt: { dice: "4d8", type: "" } }, says: "The spirit holds one creature at a time: force this save only while no one is Restrained by it. The held creature saves again at the start of each of its turns (the tool rolls it): 4d8 on a failure, free on a success." },
  "contagion": { name: "Contagion", level: 5, ability: "con", damage: [d("11d8", "necrotic")], half: false, targets: 1, conditions: ["Poisoned"], repeat: true, again: { tally: { need: 3, wins: 0, fails: 0 } },
    options: Object.fromEntries(ABILITIES.map((a) => [a, { extra: { mods: { disSaves: [a] } } }])),
    says: "choice is the ability whose saves the Poisoned target makes with Disadvantage. It saves at the end of each of its turns (the tool rolls and counts): three successes end the spell, three failures make it last 7 days. An effect that would end its Poisoned condition first needs a CON save from it against this DC." },
  "dominate person": dominate("Dominate Person", 5, ["humanoid"]),
  "insect plague": { name: "Insect Plague", rerun: true, level: 5, ability: "con", damage: [d("4d10", "piercing", "1d10")], conc: true },
  "telekinesis": { name: "Telekinesis", rerun: true, level: 5, ability: "str", targets: 1, conditions: ["Restrained"], until: "end", conc: true, later: "magic", says: "A creature (Huge or smaller) that failed is moved up to 30 feet in any direction within range. Moving an object nobody wears or carries needs no save; one worn or carried is this save with no condition (narrate it)." },
  // level 6
  "blade barrier": { name: "Blade Barrier", rerun: true, level: 6, ability: "dex", damage: [d("6d10", "force")], conc: true, says: "The wall gives Three-Quarters Cover and its space is Difficult Terrain." },
  "eyebite": { name: "Eyebite", rerun: true, level: 6, ability: "wis", targets: 1, holds: "conc", conc: true, later: "magic", options: {
    asleep: { conditions: ["Unconscious"], hurtEnds: true, says: "Asleep: it wakes if it takes damage (the tool's) or another creature takes an action to shake it awake (end)." },
    panicked: { conditions: ["Frightened"], says: "Panicked: on each of its turns it must take the Dash action and move away from the caster by the safest and shortest route; it ends if it gets at least 60 feet away where it can't see the caster (end)." },
    sickened: { conditions: ["Poisoned"] } },
    says: "A creature that has succeeded on a save against this casting can't be targeted by it again." },
  "flesh to stone": { name: "Flesh to Stone", level: 6, ability: "con", targets: 1, spares: ["construct"], conditions: ["Restrained"], holds: "conc", conc: true, lone: true, repeat: true, again: { tally: { need: 3, wins: 0, fails: 0, then: ["Petrified"] } },
    says: "On a success the target's Speed is 0 until the start of the caster's next turn. A Restrained target saves at the end of each of its turns (the tool rolls and counts): three successes end the spell, three failures leave it Petrified while the concentration lasts (after the full minute: until Greater Restoration)." },
  "freezing sphere": { name: "Freezing Sphere", level: 6, ability: "con", damage: [d("10d6", "cold", "1d6")], says: "Water it strikes freezes for 1 minute, and a creature swimming at its surface is Restrained until an action's Strength (Athletics) check against the caster's spell save DC frees it (condition, check). A globe held back instead explodes when thrown, or after 1 minute: call this save then, free: true." },
  "irresistible dance": { name: "Irresistible Dance", level: 6, ability: "wis", targets: 1, conditions: ["Charmed"], holds: "conc", conc: true, lone: true, options: {
    cast: { extra: { mods: { disSaves: ["dex"], own: "disadvantage", against: "advantage" } }, says: "A creature that succeeds still dances in place until the end of its next turn, spending all its movement. A Charmed dancer uses all its movement to dance; on each of its turns it can take an action to repeat the save: call save with choice: \"repeat\" on its turn (the tool takes its action)." },
    repeat: { conditions: undefined, holds: undefined, rerun: true, owes: true } } },
  "wall of ice": { name: "Wall of Ice", level: 6, ability: "dex", conc: true, options: {
    appears: { damage: [d("10d6", "cold", "2d6")], says: "Each 10-foot section is an object with AC 12, 30 HP, Immunity to Cold, Poison and Psychic and Vulnerability to Fire; a destroyed section leaves frigid air (choice: \"air\" for a creature moving through it for the first time on a turn)." },
    air: { ability: "con", damage: [d("5d6", "cold", "1d6")], rerun: true, runOnly: true } } },
  "wall of thorns": { name: "Wall of Thorns", level: 6, ability: "dex", conc: true, options: {
    appears: { damage: [d("7d8", "piercing", "1d8")], says: "Later, the first time a creature enters the wall on a turn or ends its turn there: choice: \"enters\". Each foot moved through it costs 4 feet of movement." },
    enters: { damage: [d("7d8", "slashing", "1d8")], rerun: true, runOnly: true } } },
  // level 7
  "conjure celestial": { name: "Conjure Celestial", level: 7, ability: "dex", damage: [d("6d12", "radiant", "1d12")], conc: true, quiet: true, says: "This is the Searing Light. The Healing Light (4d12 plus the spellcasting modifier, 1d12 more a slot level above 7) is a heal call; a creature is affected by either only once per turn." },
  "delayed blast fireball": { name: "Delayed Blast Fireball", level: 7, ability: "dex", damage: [d("12d6", "fire", "1d6")], conc: true, quiet: true, grows: true, ends: true,
    says: "The bead exploded: the spell is over." },
  "divine word": { name: "Divine Word", level: 7, ability: "cha", bonus: true, fail: "word", says: "A Celestial, Elemental, Fey or Fiend that failed is also forced back to its plane of origin and can't return for 24 hours." },
  "prismatic spray": { name: "Prismatic Spray", level: 7, ability: "dex", stands: 1, options: RAYS,
    says: "Each creature in the Cone has its own ray: roll 1d8 for it with roll (1 red, 2 orange, 3 yellow, 4 green, 5 blue, 6 indigo, 7 violet; 8: two rays, roll twice more, rerolling an 8), then call save for the creatures of each colour. The calls after the first cost nothing this round." },
  // level 8
  "befuddlement": { name: "Befuddlement", level: 8, ability: "int", damage: [d("10d12", "psychic")], targets: 1, bare: true, rounds: 432000, extra: { noSpells: true },
    says: "A creature that failed can't cast spells or take the Magic action. It repeats the save at the end of every 30 days; Greater Restoration, Heal or Wish ends it (end)." },
  "dominate monster": dominate("Dominate Monster", 8),
  "earthquake": { name: "Earthquake", level: 8, ability: "dex", conc: true, options: {
    tremor: { rerun: true, conditions: ["Prone"], fail: "unfocus", says: "Each creature on the ground in the area saves again at the end of each of the caster's turns: call save again (at no cost). The ground is Difficult Terrain. Fissures (1d6 of them, each 1d10 x 10 feet deep) and the 50 Bludgeoning to structures each turn are yours to place; a creature in a fissure's space makes a DEX save or falls in." },
    collapse: { rerun: true, damage: [d("12d6", "bludgeoning")], conditions: ["Prone"], says: "A creature that failed is buried: a DC 20 Strength (Athletics) check as an action to escape." } } },
  "holy aura": { name: "Holy Aura", rerun: true, level: 8, ability: "con", conc: true, runOnly: true, targets: 1, fail: "dazzle", kinds: ["fiend", "undead"] },
  "incendiary cloud": { name: "Incendiary Cloud", rerun: true, level: 8, ability: "dex", damage: [d("10d8", "fire")], conc: true, says: "The cloud moves 10 feet away from the caster, in a direction it chooses, at the start of each of its turns." },
  // level 9
  "prismatic wall": { name: "Prismatic Wall", level: 9, ability: "dex", stands: 100, quiet: true, options: { ...RAYS, blinds: { ability: "con", conditions: ["Blinded"], rounds: 10, says: "For a creature that can see the wall and moves within 20 feet of it or starts its turn there." } },
    says: "A creature reaching into or passing through the wall crosses its layers one at a time, red to violet: one save call for each layer still standing (choice: the colour). What destroys each layer is yours to track." },
  "storm of vengeance": { name: "Storm of Vengeance", level: 9, ability: "con", conc: true, options: {
    appears: { damage: [d("2d6", "thunder")], half: false, conditions: ["Deafened"], holds: "conc", says: "At the start of each of the caster's later turns: turn 2, 4d6 Acid; turn 4, 2d6 Bludgeoning; turns 5 to 10, 1d6 Cold, each with no save (damage, source: \"Storm of Vengeance\", by the caster, that turn's dice); turn 3, six bolts (choice: \"bolts\", six different creatures, once)." },
    bolts: { ability: "dex", damage: [d("10d6", "lightning")], targets: 6, half: undefined, conditions: undefined, holds: undefined, rerun: true, runOnly: true, once: true } } },
  "weird": { name: "Weird", level: 9, ability: "wis", damage: [d("10d10", "psychic")], conditions: ["Frightened"], holds: "conc", conc: true, repeat: true, again: { hurt: { dice: "5d10", type: "psychic" } } },
};

/** a spell's damage with no saving throw, dealt through the damage tool by the spell's name. level: set when damage (or act) can cast it; parts:
 * its dice (several: the call's damage must be one of them); later: what a later call costs its caster ("bonus": Heat Metal) */
interface Run { name: string; level?: number; parts: { dice: string; type: string; per?: string }[]; from?: number; later?: "bonus"; says?: string;
  /** (C26) target: only the creature the spell is on, once on each of its caster's turns (Phantasmal Force); twice: at most two a turn on one
   * creature (Wall of Fire: entering it, and ending its turn there) */
  target?: true; twice?: true }
export const RUNS: Record<string, Run> = {
  "heat metal": { name: "Heat Metal", level: 2, parts: [d("2d8", "fire", "1d8")], later: "bonus", says: "A creature holding or wearing the object that took this damage makes a CON save (save: ability con, by the caster, spell: true, free: true) or drops it if it can; one that doesn't drop it has Disadvantage on attack rolls and ability checks until the start of the caster's next turn." },
  "spike growth": { name: "Spike Growth", level: 2, parts: [d("2d4", "piercing")], says: "One call for every 5 feet a creature travels into or within the area." },
  "wall of fire": { name: "Wall of Fire", from: 4, parts: [d("5d8", "fire", "1d8")], twice: true },
  "phantasmal force": { name: "Phantasmal Force", parts: [d("2d8", "psychic")], target: true },
  "storm of vengeance": { name: "Storm of Vengeance", parts: [d("4d6", "acid"), d("2d6", "bludgeoning"), d("1d6", "cold")] },
};

const same = (a: string | undefined, b: string) => a?.trim().toLowerCase() === b.toLowerCase();

/** what a table spell's failure carries besides its conditions (mutates nothing): the row's extra with its tick at the slot level, and its
 * repeat save's rules, a failed repeat's damage filled from the spell's own where the row leaves it blank */
export function lastingMore(def: SaveSpell | undefined, level: number, damage?: Damage[]): { extra: Partial<Lasting>; again: Partial<NonNullable<Lasting["repeat"]>> } {
  if (!def) return { extra: {}, again: {} };
  const extra = structuredClone(def.extra ?? {}), again = structuredClone(def.again ?? {});
  if (extra.tick && def.tickPer) extra.tick.dice = scale(extra.tick.dice, def.tickPer, level - def.level);
  if (again.hurt) again.hurt = { dice: again.hurt.dice || damage?.[0]?.dice || "0", type: again.hurt.type || damage?.[0]?.type || "force" };
  return { extra, again };
}

/** a repeat save with its own rules, resolved (mutates s); undefined: an ordinary one (turns.ts goes on). A tally: need successes end the
 * effect, need failures turn its conditions into then (or leave it with no more saves). hurt: a failure deals it, a success ends the effect */
export function repeated(s: Scene, on: Combatant, l: Lasting, saved: boolean, rng: Rng): string | undefined {
  const r = l.repeat!, over = () => ` ${l.name} ends on ${on.name}.${endLasting(s, (x) => x === l)}`;
  if (r.tally) {
    const t = r.tally;
    if (saved) t.wins += 1; else t.fails += 1;
    const count = ` (${t.wins} of ${t.need} successes, ${t.fails} of ${t.need} failures)`;
    if (t.wins >= t.need) return count + over();
    if (t.fails < t.need) return count;
    delete l.repeat;
    if (!t.then) return `${count} ${l.name} stays on ${on.name}: no more saves.`;
    const held = (s.lasting ?? []).filter((x) => x !== l && x.on === on.id).flatMap((x) => x.conditions ?? []).map((k) => k.toLowerCase());
    const drop = (l.conditions ?? []).map((k) => k.toLowerCase()).filter((k) => !held.includes(k)), next = t.then.filter((k) => !has(armored(s, on).immune, k.toLowerCase()));
    on.conditions = [...(on.conditions ?? []).filter((k) => !drop.includes(k.trim().toLowerCase())), ...next.filter((k) => !has(on.conditions, k.toLowerCase()))];
    l.conditions = next;
    return `${count} ${on.name} is ${next.join(" and ") || "unchanged (immune)"}.${checkActs(s, on)}`;
  }
  if (!r.hurt) return undefined;
  if (saved) return over();
  const x = rollPart(r.hurt.dice, rng), hit = land(s, on, [{ amount: x.total, type: r.hurt.type }], rng);
  return ` ${x.text} ${r.hurt.type}. ${hit.text}`;
}

const CONFUSED = ["", "it takes no action and uses all its movement to move", "it doesn't move or take actions", "it doesn't move or take actions", "it doesn't move or take actions", "it doesn't move or take actions", "it doesn't move or take actions",
  "it doesn't move, and takes the Attack action to make one melee attack against a random creature within reach (none in reach: no action)", "it doesn't move, and takes the Attack action to make one melee attack against a random creature within reach (none in reach: no action)", "it chooses its behavior", "it chooses its behavior"];
/** the dice who's effects roll every turn (mutates nothing but the rng): Confusion's d10 at the start, Blink's d6 at the end */
export function turnRolls(s: Scene, who: Combatant, when: "start" | "end", rng: Rng): string {
  let text = "";
  for (const l of (s.lasting ?? []).filter((x) => x.on === who.id && x.each === (when === "start" ? "confusion" : "blink"))) {
    if (l.each === "confusion") l.bars = ["bonus", "reaction"]; // (C30) the last turn's d10 is over
    if (!inPlay(who) || who.hp <= 0) continue;
    if (l.each === "confusion") {
      const x = roll("1d10", rng), way = x.total === 1 ? ` ${["north", "east", "south", "west"][roll("1d4", rng).total - 1]}` : "";
      // ponytail: at 7 and 8 the one melee attack at a random creature, and the movement every result says, are the table's to hold to
      if (x.total <= 6) l.bars = ["action", "bonus", "reaction"];
      text += ` ${l.name}: ${who.name} rolls ${x.total} on the d10: ${CONFUSED[x.total]}${way}. It can't take Bonus Actions or Reactions.`;
    } else {
      const x = roll("1d6", rng);
      text += ` ${l.name}: ${who.name} rolls ${x.total} on the d6: ${x.total >= 4 ? "it vanishes to the Ethereal Plane until the start of its next turn (nothing here can affect it or be affected by it; it returns to an unoccupied space within 10 feet of where it left)" : "it stays"}.`;
    }
  }
  return text;
}

/** by's area spell that stays without concentration (Grease, Guardian of Faith, a Prismatic Wall), still standing */
const marker = (s: Scene, by: Combatant | undefined, name: string | undefined) => (by && name ? (s.lasting ?? []).find((l) => l.by === by.id && l.on === by.id && !!l.area && same(l.name, name.trim())) : undefined);
/** (C26) what by's standing spell can still deal (Guardian of Faith's 60); undefined: no such count */
export const budgetOf = (s: Scene, by: Combatant | undefined, name: string | undefined): number | undefined => marker(s, by, name)?.budget;
export const standing = (s: Scene, by: Combatant | undefined, name: string | undefined): boolean => { const m = marker(s, by, name); return !!m && !m.conc; };
/** the area set down (mutates s): its later calls find it and cost nothing, until its rounds run out on its caster's turn starts */
export function stand(s: Scene, by: Combatant, def: SaveSpell, level: number): void {
  endLasting(s, (l) => l === marker(s, by, def.name));
  s.lasting = [...(s.lasting ?? []), { name: def.name, by: by.id, on: by.id, area: true, left: def.stands! - 1, ...(level > def.level ? { level } : {}), ...(def.budget ? { budget: def.budget } : {}) }];
}

/** the d6s a Delayed Blast Fireball has gained: one at the end of each of its caster's turns since the bead was set (its marker counts them) */
export function grown(s: Scene, by: Combatant | undefined, def: SaveSpell): number {
  const m = def.grows ? marker(s, by, def.name) : undefined;
  return m ? Math.max(0, 9 - (m.left ?? 9)) : 0;
}

/** conditions on on that end with its own turn (mutates s): at the end of the current one (left -1) or of its next (0) */
function own(s: Scene, name: string, on: Combatant, conditions: string[], left: number): string {
  const held = conditions.filter((k) => !has(armored(s, on).immune, k.toLowerCase()));
  if (!held.length) return ` ${on.name} can't be ${conditions.join(" or ")} (immune).`;
  s.lasting = [...(s.lasting ?? []), { name, by: on.id, on: on.id, conditions: held, left, endOf: true }];
  on.conditions = [...(on.conditions ?? []), ...held.filter((k) => !has(on.conditions, k.toLowerCase()))];
  return ` ${on.name} is ${held.join(" and ")} until the end of its ${left < 0 ? "turn" : "next turn"}.${checkActs(s, on)}`;
}

/** the failure riders of this file's rows (spells.ts failRider falls through to it; mutates s) */
export function moreFail(s: Scene, def: SaveSpell | undefined, by: Combatant | undefined, on: Combatant): string {
  if (!def?.fail || !inPlay(on)) return "";
  if (def.fail === "unfocus") return on.concentrating ? endConcentration(s, on, ` (${def.name})`) : "";
  if (def.fail === "stink") return own(s, def.name, on, ["Poisoned"], s.turn?.actor === on.id ? -1 : 0);
  if (def.fail === "dazzle") return own(s, def.name, on, ["Blinded"], 0);
  if (def.fail !== "word") return "";
  // Divine Word: by the target's current Hit Points
  if (on.hp > 50) return ` ${on.name} has more than 50 HP: no effect.`;
  if (on.hp <= 20) {
    const ward = (s.lasting ?? []).find((l) => l.on === on.id && l.ward); // Death Ward negates an effect that would kill without damage
    return ward ? ` ${ward.name} negates it, and ends.${endLasting(s, (l) => l === ward)}` : ` ${on.name} dies.${kill(s, on)}`;
  }
  const [conditions, rounds, long] = on.hp <= 30 ? [["Blinded", "Deafened", "Stunned"], 600, "1 hour"] as const : on.hp <= 40 ? [["Blinded", "Deafened"], 100, "10 minutes"] as const : [["Deafened"], 10, "1 minute"] as const;
  const held = conditions.filter((k) => !has(armored(s, on).immune, k.toLowerCase()));
  if (!held.length) return ` ${on.name} is immune.`;
  s.lasting = [...(s.lasting ?? []), { name: def.name, by: by?.id ?? on.id, on: on.id, conditions: held, left: rounds - 1 }];
  on.conditions = [...(on.conditions ?? []), ...held.filter((k) => !has(on.conditions, k.toLowerCase()))];
  return ` ${on.name} (${on.hp} HP) is ${held.join(", ")} for ${long}.${checkActs(s, on)}`;
}

/** after a table spell's saves (mutates s): a repeat asked for by the call ends the spell on those who succeeded; Guardian of Faith's 60
 * damage; a spell whose save ends it; a single-target spell left holding no one; and what the row leaves to the model */
export function afterSave(s: Scene, def: SaveSpell | undefined, by: Combatant | undefined, saves: { target: string; saved: boolean; damage?: { dealt: number } }[], choice?: string): string {
  if (!def) return "";
  let text = "";
  if (by && choice?.trim().toLowerCase() === "repeat") for (const x of saves.filter((y) => y.saved)) {
    const on = s.combatants.find((c) => c.name === x.target), mine = (l: Lasting) => l.by === by.id && l.on === on?.id && same(l.name, def.name);
    if (on && (s.lasting ?? []).some(mine)) text += ` ${def.name} ends on ${on.name}.${endLasting(s, mine)}`;
  }
  if (def.once && by) s.lasting = [...(s.lasting ?? []), { name: onceName(def, choice), by: by.id, on: by.id, conc: true }];
  // (C25) Command: what a creature that failed does on its next turn is recorded on it until that turn ends, and that turn says it (turns.ts)
  if (def.nextTurn) for (const x of saves.filter((y) => !y.saved)) {
    const on = s.combatants.find((c) => c.name === x.target);
    if (!on || !inPlay(on)) continue;
    s.lasting = [...(s.lasting ?? []).filter((l) => !(l.on === on.id && l.told && l.name.startsWith(def.name))),
      { name: `${def.name}${choice ? ` (${choice.trim()[0]!.toUpperCase()}${choice.trim().slice(1).toLowerCase()})` : ""}`, by: on.id, on: on.id, left: 0, endOf: true, told: def.nextTurn.told, ...(def.nextTurn.gives ? { gives: def.nextTurn.gives } : {}), ...(def.nextTurn.bars ? { bars: def.nextTurn.bars } : {}) }];
  }
  const m = marker(s, by, def.name);
  if (m?.budget !== undefined) {
    m.budget -= saves.reduce((n, x) => n + (x.damage?.dealt ?? 0), 0);
    text += m.budget > 0 ? ` ${def.name} can deal ${m.budget} more damage.` : ` ${def.name} has dealt its ${def.budget} damage: it vanishes.${endLasting(s, (l) => l === m)}`;
  }
  if (def.ends && by) text += endLasting(s, (l) => l === marker(s, by, def.name)) + (by.concentrating === def.name ? endConcentration(s, by, " (it exploded)") : "");
  if (def.lone && by?.concentrating === def.name && !(s.lasting ?? []).some((l) => l.by === by.id && same(l.name, def.name))) text += endConcentration(s, by, " (it holds no one)");
  return text + (def.says ? ` ${def.says}` : "");
}

/** a spell act can cast with no target: a row with no save as it appears (quiet), or one whose damage has no save and its own level (RUNS) */
export const quietOf = (spell: string): { name: string; level: number; conc?: true; bonus?: true; stands?: number; budget?: number; grows?: true } | undefined => {
  const save = entry(MORE_SAVES, spell), run = entry(RUNS, spell);
  return save?.quiet ? save : run?.level ? { name: run.name, level: run.level, conc: true } : undefined;
};

/** a quiet spell cast by by (mutates s): its action and slot, its concentration or its standing area. Its saves and damage come in later calls */
export function castQuiet(s: Scene, by: Combatant, q: NonNullable<ReturnType<typeof quietOf>>, o: { level?: number; extra?: boolean; free?: boolean; pass?: boolean }, rng: Rng): { error: string } | { name: string; how: string; text: string } {
  const level = o.level ?? q.level;
  if (!Number.isInteger(level) || level < q.level || level > 9) return { error: `${q.name} takes a level ${q.level} to 9 slot.` };
  const cast = castAs(s, by, q.name, level, q.bonus ? "bonus" : "action", rng, { extra: o.extra, free: o.free, lowest: q.level, pass: o.pass });
  if ("error" in cast) return cast;
  let text = cast.text;
  if (q.conc) { text += concentrate(s, by, q.name, true).text; by.concentratingAt = { spell: q.name, level }; }
  if (q.stands) stand(s, by, q as SaveSpell, level);
  if (q.grows) { endLasting(s, (l) => l === marker(s, by, q.name)); s.lasting = [...(s.lasting ?? []), { name: q.name, by: by.id, on: by.id, area: true, left: 9 }]; } // not conc: the bead outlives its concentration, to explode
  const tool = entry(MORE_SAVES, q.name) ? "save" : "damage";
  return { name: q.name, how: q.bonus ? "its Bonus Action" : "its action", text: `${text} ${q.name} is in place: when a creature meets it, call ${tool} (source: "${q.name}", by: ${by.name}), which spends nothing more.` };
}

/** a RUNS spell's damage for a damage call (mutates s): cast now (Heat Metal: the action, the slot, concentration) or, running, at the level
 * it was cast with. The dice are the table's: typed ones are refused unless they pick among a spell's several (Storm of Vengeance's turns) */
export function runDamage(s: Scene, run: Run, input: { targets?: string[]; by?: string; level?: number; damage?: Damage[]; free?: boolean; extraAction?: boolean; legendaryAction?: boolean }, rng: Rng): { damage: Damage[]; text: string } | { error: string } {
  const by = input.by ? find(s, input.by) : undefined;
  if (!by) return { error: `${run.name} needs by: its caster.` };
  const held = holding(s, by, run.name), running = by.concentrating === run.name && !held; // (readied: this call releases it)
  const key = `${by.id}:${run.name}:dealt`, dealt = () => { if (s.turn) s.turn.saved = [...(s.turn.saved ?? []), key]; };
  let text = "", level = castAt(by, run.name) ?? run.level ?? run.from ?? 0;
  if (running && input.level !== undefined && input.level !== level) return { error: `${run.name} was cast at level ${level}: leave level out.` };
  if (!running) {
    const stuck = cantAct(by) ?? ((s.lasting ?? []).some((l) => l.on === by.id && l.noSpells) ? "unable to cast spells" : undefined);
    if (stuck) return { error: `${by.name} is ${stuck}: it can't cast ${run.name}.` };
    if (!run.level) return { error: `${by.name} isn't concentrating on ${run.name}: cast it with save first (source: "${run.name}").` };
    level = input.level ?? (held?.held!.level || run.level);
    if (!Number.isInteger(level) || level < run.level || level > 9) return { error: `${run.name} takes a level ${run.level} to 9 slot.` };
    const cast = castAs(s, by, run.name, level, "action", rng, { extra: input.extraAction, free: input.free, lowest: run.level, pass: input.legendaryAction });
    if ("error" in cast) return cast;
    text = cast.text + (held ? "" : concentrate(s, by, run.name, true).text); // (readied: its hold's concentration goes on)
    dealt();
    by.concentratingAt = { spell: run.name, level };
  } else if (run.later === "bonus") {
    // the turn it is cast (through act, or damage): its casting's damage once, then nothing more until its caster's later turns
    const casting = !!s.turn?.tracked && s.turn.actor === by.id && s.turn.magic === run.name;
    if (casting && s.turn!.saved?.includes(key)) return { error: `${run.name} was cast this turn: its damage again is a Bonus Action on each of ${by.name}'s later turns.` };
    const taken = casting ? undefined : takeBonus(s, by, run.name, !!input.free);
    if (taken) return taken;
    dealt();
  }
  // (C26) "On each of your turns, such a phantasm can deal 2d8 Psychic damage to the target"; a creature "that ends its turn within 10 feet
  // of that side or inside the wall" or "enters the wall for the first time on a turn". ponytail: counted on a tracked turn (the count
  // lives on the turn), and Wall of Fire's two are by creature, not by which of its two triggers each was
  const ons = (input.targets ?? []).map((t) => find(s, t)).filter((x): x is Combatant => !!x), t = s.turn?.tracked ? s.turn : undefined;
  if (run.target && running) {
    const on = (s.lasting ?? []).filter((l) => l.by === by.id && l.on !== by.id && same(l.name, run.name)).map((l) => find(s, l.on)?.name).filter(Boolean);
    if (ons.length !== 1 || !on.includes(ons[0]!.name)) return { error: `${run.name} deals its damage to its target only: ${on.join(", ") || "no creature is under it"}.` };
    if (t && t.actor !== by.id) return { error: `${run.name} deals its damage on each of ${by.name}'s turns: this is another creature's.` };
    if (t?.saved?.includes(key)) return { error: `${run.name} deals its damage once on each of ${by.name}'s turns: it has this turn.` };
    dealt();
  }
  if (run.twice && t) for (const on of ons) {
    const k = `${key}:${on.id}`;
    if ((t.saved ?? []).filter((x) => x === k).length >= 2) return { error: `${on.name} has taken ${run.name}'s damage twice this turn (entering it for the first time on the turn, and ending its turn there): no more until the next turn.` };
    t.saved = [...(t.saved ?? []), k];
  }
  const typed = input.damage?.[0], is = (p: { dice: string; type: string }) => !!typed && input.damage!.length === 1 && typed.dice.replace(/\s/g, "") === p.dice && typed.type.trim().toLowerCase() === p.type;
  const list = run.parts.map((p) => `${p.dice} ${p.type}`).join(", ");
  if (run.parts.length > 1 && !run.parts.some(is)) return { error: `${run.name} deals one of ${list} (by its turn): give that one as damage.` };
  if (run.parts.length === 1 && typed) return { error: `${run.name}'s dice are the tool's (${list}${run.parts[0]!.per ? `, ${run.parts[0]!.per} more a slot level above ${run.level ?? run.from}` : ""}): leave damage out.` };
  const p = run.parts.find(is) ?? run.parts[0]!;
  return { damage: [{ dice: scale(p.dice, p.per, level - (run.level ?? run.from ?? level)), type: p.type }], text: `${text}${run.says ? ` ${run.says}` : ""}` };
}

const onceName = (def: SaveSpell, choice?: string) => `${def.name}: ${choice?.trim().toLowerCase() ?? "later"}`;
/** why a call of a row its caster already concentrates on is refused (mutates nothing); undefined: it runs. The SRD gives a running spell only
 * some saves after its casting (rerun); a spell with none takes a new casting (cast: true), which pays */
export function laterCall(s: Scene, def: SaveSpell, by: Combatant, input: { cast?: boolean; choice?: string }): string | undefined {
  if (!entry(MORE_SAVES, def.name) || input.cast || !def.conc || by.concentrating !== def.name || holding(s, by, def.name)) return undefined;
  if (!def.rerun && !def.quiet) return `${def.name} is already running (${by.name} concentrates on it), and the spell gives it no new save${def.options ? ` with this choice (${Object.entries(def.options).filter(([, o]) => o.rerun).map(([k]) => k).join(", ") || "none"} come later)` : ""}: what it does on later turns is in its casting's result. A new casting says cast: true, and pays.`;
  if (def.once && (s.lasting ?? []).some((l) => l.by === by.id && l.name === onceName(def, input.choice))) return `${def.name}'s ${input.choice} come once a casting: they have been.`;
  const holds = def.oneHeld ? (s.lasting ?? []).find((l) => l.by === by.id && l.on !== by.id && same(l.name, def.name) && !!l.conditions?.length) : undefined;
  return holds ? `${def.name} holds ${s.combatants.find((c) => c.id === holds.on)?.name ?? "a creature"}: one creature at a time.` : undefined;
}

/** how a failure's note names its repeat save: the row's own ability and moment */
export const repeatNote = (ability: string, again: Partial<NonNullable<Lasting["repeat"]>>): string =>
  `a ${(again.ability ?? ability).toUpperCase()} save ${again.hurtOnly ? "whenever it takes damage" : again.start ? "at the start of each of its turns" : "at the end of each of its turns"} ${again.tally ? `(${again.tally.need} successes end it, ${again.tally.need} failures${again.tally.then ? `: ${again.tally.then.join(" and ")}` : " leave it"})` : "ends it"}`;

/** what the end of by's concentration on spell leaves to do: a Delayed Blast Fireball's bead explodes */
export const lingers = (s: Scene, by: Combatant, spell: string): string =>
  entry(MORE_SAVES, spell)?.grows && marker(s, by, spell) ? ` The bead explodes: call save (source: "${spell}", by: ${by.name}) for the creatures in its 20-foot radius, at no cost.` : "";
