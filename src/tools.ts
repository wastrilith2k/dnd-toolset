// The rules as LLM tools, in the AI SDK's shape ({ description, inputSchema, execute }): the AI SDK takes them as they are, a Mastra Agent
// takes them too, and Mastra's createTool takes the same fields (wrap them there when execute needs Mastra's requestContext).
// (C24) The schemas and descriptions written in this file are the reference: the help tool's text (TOOL_REFERENCE). What a model is sent is
// the same schema with brief.ts's short lines (same inputs, same checks), so a rule detail goes here and a "when to use it" line goes there.
import { z } from "zod";
import { resolveAttack } from "./attack.ts";
import type { Rng } from "./dice.ts";
import { resolveInitiative } from "./checks.ts";
import { ATTITUDES, GEAR_CHECKS, checkTool } from "./gearcheck.ts";
import { FEATURE_EFFECTS } from "./feature-effects.ts";
import { resolveDeathSave } from "./death.ts";
import { resolveCondition, resolveDamage } from "./direct.ts";
import { resolveHeal } from "./heal.ts";
import { resolveHide } from "./hide.ts";
import { resolveRest } from "./rest.ts";
import { resolveInspire } from "./inspiration.ts";
import { resolveEffect, resolveEnd } from "./lasting.ts";
import { ACTS, resolveAct } from "./act.ts";
import { resolveRoll } from "./roll.ts";
import { REGAINS, resolveRegain } from "./regain.ts";
import { BLOWS } from "./brutal.ts";
import { resolveReaction } from "./pending.ts";
import { RESTORE_SPELLS, resolveRestore } from "./restore.ts";
import { placeMark } from "./marks.ts";
import { resolveSave } from "./saves.ts";
import { resolveSmite } from "./smite.ts";
import { ATTACK_SPELLS, SAVE_SPELLS } from "./spells.ts";
import { nextTurn } from "./turns.ts";
import { ownRow } from "./conditions.ts";
import { resolveGrapple } from "./unarmed.ts";
import { resolveWildShape } from "./wildshape.ts";
import { resolveFocus } from "./focus.ts";
import { resolveFontOfMagic } from "./slots.ts";
import { CASTS } from "./cast.ts";
import { BOOSTS, FEATURE_HEALS, FEATURE_SAVES } from "./fixed.ts";
import { NOT_SHEET } from "./sheet.ts";
import { CONDITIONS, DAMAGE_TYPES } from "./names.ts";
import { checkScene } from "./traits.ts";
import { statusText, summarize } from "./status.ts";
import { BRIEF, slim } from "./brief.ts";
import { helpText, nearName } from "./help.ts";
import type { ToolDoc } from "./help.ts";
import { find } from "./scene.ts";
import type { Outcome, Scene } from "./types.ts";

/** where a tool call's Scene comes from and goes back to: the app's storage for this call (its user, its encounter) */
export interface Session {
  load(): Scene | Promise<Scene>;
  save(scene: Scene): void | Promise<void>;
  /** the dice; Math.random when unset (a playtest passes seeded(n)) */
  rng?: Rng;
}

const who = (role: string) => z.string().describe(`${role}: a combatant's name or id`);
const cover = z.enum(["half", "three-quarters"]);
const mode = (what: string) => z.enum(["normal", "advantage", "disadvantage", "both"]).optional()
  .describe(`Advantage or Disadvantage on the ${what} from circumstances only; both: it has each. Leave out conditions, traits and masteries: the tool adds them`);

/** said by every tool that can spend part of a turn: what it counts, so a refusal isn't worked around */
const TURN_COSTS = "On a tracked turn (the turn tool) the tool counts the creature's action (one attack for its Attack action unless its sheet gives more), its Magic action, its Bonus Action and one spell slot, and it refuses an action or a Bonus Action off the creature's own turn: off it a creature has only its Reaction (a reaction spell, a readied spell's release, an Opportunity Attack) and its legendary actions. When it refuses for one of these, there is none left: don't work around it. ";
const slot = z.number().int().min(1).max(9);
const surge = z.boolean().optional().describe("true: Action Surge pays for this action, after the turn's Attack action or another (once a turn)");
// (C23b) a string names what pays (freecast.ts); bind turns it into scene.freeCast before the handler runs, so a handler sees a boolean or nothing
const FREE_TEXT = "A name: what pays for this casting instead of a slot, checked and spent by the tool, the casting's action still taken (Divine Intervention's is the Magic action, even for a Bonus Action spell): \"Ritual\" (a spell with the Ritual tag, out of a fight), \"Spell Scroll\" (the tool sets the scroll's own DC), \"Divine Intervention\", \"Natural Recovery\", or an entry in the caster's uses (a stat block's \"Divine Aid\" 2/Day). Never a way past a refusal for an action, a Bonus Action or a slot. true: nothing pays here (a wand or other item the scene doesn't track, a ritual, a trait that casts at will like Armor of Shadows): no slot and no listed use is spent. Off the caster's turn it also says nothing of its turn pays (a spell cast earlier that acts again). For Paladin's Smite, Favored Enemy or a monster's X/Day listed in uses, leave free out: the tool spends the use";
const free = (z.union([z.boolean(), z.string().min(1).max(40)]).optional() as unknown as z.ZodOptional<z.ZodBoolean>).describe(FREE_TEXT);
const meta = (options: string) => z.array(z.string()).optional()
  .describe(`The caster's Sorcerer Metamagic on this spell (by is the caster): ${options}. The tool checks they know it, spends the Sorcery Points, and applies it. One option per spell; Empowered and Seeking can join another. Extended: only a spell lasting 1 minute or longer. Quickened: only a casting time of an action, and no other level 1+ spell that turn`);
const transmute = z.string().optional().describe("With the transmuted option: the new damage type (acid, cold, fire, lightning, poison or thunder)");
const known = (t: Record<string, { name: string }>) => Object.values(t).map((x) => x.name).join(", ");
const dtype = (eg: string) => z.string().describe(`One of ${DAMAGE_TYPES.join(", ")} (e.g. "${eg}"); anything else is refused`);
const CONDS = `one of ${CONDITIONS.join(", ")}; anything else is refused`;

const ability = z.enum(["str", "dex", "con", "int", "wis", "cha"]);
const attackInput = z.strictObject({
  brutal: z.array(z.enum(BLOWS)).max(2).optional().describe("Brutal Strike (the trait), after Reckless Attack: the roll gives up its Advantage; a hit adds 1d10 (2d10 at 17) and this effect (two from level 17; staggering and sundering need Improved Brutal Strike)"),
  cuttingWords: z.string().optional().describe("A Bard with Cutting Words uses its Reaction and a Bardic Inspiration die against this attack: off the roll if it would hit, or with cutDamage off the damage"),
  cutDamage: z.boolean().optional().describe("With cuttingWords: the die comes off the damage instead of the roll"),
  peerless: z.boolean().optional().describe("Peerless Skill (the trait): on a miss, the attacker's own Bardic Inspiration die is added; spent only if it then hits"),
  horde: z.boolean().optional().describe("Horde Breaker (the trait): one more attack this turn with the same weapon on a creature not attacked this turn"),
  attacker: who("Who attacks"),
  charged: z.boolean().optional().describe("true: the attacker moved 20 feet or more straight toward the target right before this hit (a Boar's Gore, a horse's Hooves): the attack's own charge rider then applies"),
  knockOut: z.boolean().optional().describe("true: a melee attack that would reduce the target to 0 HP leaves it at 1 HP and Unconscious instead (Knocking Out a Creature)"),
  hold: z.boolean().optional().describe("Leave it out: the tool holds a hit by itself when the target has a reaction it knows and can still take it (Uncanny Dodge, Deflect Attacks, Parry, Stone's Endurance, Superior Hunter's Defense by the trait; Shield by a \"Shield\" trait or uses entry), and the result says which; then call react. true: hold the hit for another reaction among the target's traits, or a Shield its sheet doesn't list. false: the target declines to react, and the hit lands at once. A held hit's weapon mastery, Cunning Strike and Brutal Strike land with it in react; a Sneak Attack it used stays used even if Shield turns it into a miss"),
  leap: z.boolean().optional().describe("true: Chromatic Orb's leap, when the last hit's result said the orb leaps: the same casting's attack on a creature it hasn't targeted (no action, no slot, the same level)"),
  attack: z.string().describe('The attack\'s name as the attacker\'s attacks list it, e.g. "Rapier", "Eldritch Blast"'),
  target: who("Who is attacked"),
  instead: who("Who is attacked instead if the target is under Sanctuary and the attacker fails its WIS save (the tool rolls it); left out, the attack is lost").optional(),
  mode: mode("attack roll (the Help action, an unseen attacker)"),
  cleave: z.boolean().optional().describe("true: Cleave's extra attack, when the last hit's result offered it"),
  reaction: z.boolean().optional().describe("true: an opportunity attack or other attack off the attacker's turn"),
  offhand: z.boolean().optional().describe("true: the Light weapon's extra attack (two-weapon fighting): no positive ability modifier on its damage; the Bonus Action unless the weapon has Nick"),
  flurry: z.boolean().optional().describe("true: one of Flurry of Blows' Unarmed Strikes, after the focus tool's flurry"),
  martialArts: z.boolean().optional().describe("true: a Monk's Unarmed Strike as its Bonus Action (Martial Arts)"),
  within5: z.boolean().optional().describe("Whether the attacker is within 5 ft of the target (it decides Prone, and the Critical Hit on a Paralyzed or Unconscious one). Left out: yes for a melee weapon or a touch spell the tool knows, no for a ranged attack or any other spell; say so when that is wrong"),
  heroicDamage: z.boolean().optional().describe("true: the attacker rerolls the lowest die of this hit's weapon damage with its Heroic Inspiration (the new roll stands)"),
  legendaryAction: z.boolean().optional().describe("true: a legendary action's attack, at the end of another creature's turn (it spends one legendary action, not the reaction)"),
  extraAction: z.boolean().optional().describe("true: Action Surge (once a turn) pays for this attack's action: another Attack action once the first one's attacks are made, the Attack action after a spell, or a spell attack after the Attack action"),
  inspired: z.boolean().optional().describe("true: the player uses their Bardic Inspiration die if this roll misses"),
  heroic: z.boolean().optional().describe("true: they reroll this d20 with their Heroic Inspiration if it fails (the new roll stands)"),
  cunningAlso: z.enum(["poison", "trip", "withdraw", "daze", "knockout", "obscure", "stealth"]).optional().describe("Improved Cunning Strike (Rogue level 11): a second, different option with cunning, its dice paid too"),
  cunning: z.enum(["poison", "trip", "withdraw", "daze", "knockout", "obscure", "stealth"]).optional()
    .describe("A Rogue's Cunning Strike on this hit's Sneak Attack, the tool rolling the save: poison, trip, withdraw cost 1 Sneak Attack die; daze 2, obscure 3, knockout 6 (Devious Strikes, Rogue level 14); stealth costs 1 (Supreme Sneak, the trait: a hidden attacker stays hidden)"),
  strokeOfLuck: z.boolean().optional().describe("Stroke of Luck (the trait, a Rogue's): if this attack misses, its d20 becomes a 20 (a Critical Hit); the use is spent only then"),
  prowess: z.boolean().optional().describe("Boon of Combat Prowess (the trait): Peerless Aim, a miss becomes a hit, once until the start of the attacker's next turn"),
  fate: z.string().optional().describe("The creature whose Boon of Fate answers this roll (within 60 ft): 2d4 added if it fails, spent only when it can change the result"),
  fatePenalty: z.boolean().optional().describe("With fate: the 2d4 is a penalty if the roll succeeds, instead of a bonus if it fails"),
  strikeType: z.enum(DAMAGE_TYPES).optional().describe("The type of a weapon hit's extra damage where its trait gives a choice: Divine Strike (necrotic or radiant), Primal Strike (cold, fire, lightning or thunder), Lifedrinker (necrotic, psychic or radiant); and Conjure Minor Elementals' extra damage on any attack, a spell attack's too (acid, cold, fire or lightning; left out: the casting's type). The dice are the tool's"),
  ally: z.boolean().optional().describe("true: an ally of the attacker (not Incapacitated) is within 5 ft of the target (Sneak Attack)"),
  d20: z.array(z.number().int().min(1).max(20)).min(1).max(2).optional()
    .describe("The player's own d20 roll for their character's attack: the die's face before any bonus, both faces with Advantage or Disadvantage. Leave out and the tool rolls"),
  cover: cover.optional().describe("The target's cover from the attacker: half (+2 AC) or three-quarters (+5 AC)"),
  level: slot.optional().describe(`A spell attack's slot level, for one cast above its lowest (${known(Object.fromEntries(Object.entries(ATTACK_SPELLS).filter(([, x]) => x.level)))}): the tool adds its dice or rays. For a leveled spell not in that list, give its slot level (its lowest too), or no slot is spent`),
  metamagic: meta("Distant, Empowered, Extended, Quickened, Seeking (a miss rerolls the d20), Subtle, Transmuted"),
  transmute,
  free,
});

const legendary = z.boolean().optional().describe("true: one of by's legendary actions, at the end of another creature's turn (one after each, one use)");
const saveInput = z.strictObject({
  darkLuck: z.array(z.string()).optional().describe("Targets who add Dark One's Own Luck's 1d10 if they fail"),
  survivor: z.array(z.string()).optional().describe("Targets who spend a Focus Point to reroll a failure (Disciplined Survivor)"),
  strokeOfLuck: z.array(z.string()).optional().describe("Targets who turn a failed save's d20 into a 20 (Stroke of Luck, the trait)"),
  fate: z.string().optional().describe("The creature whose Boon of Fate answers this roll (within 60 ft): 2d4 added if it fails, spent only when it can change the result"),
  fatePenalty: z.boolean().optional().describe("With fate: the 2d4 is a penalty if the roll succeeds, instead of a bonus if it fails"),
  fateOn: z.string().optional().describe("With fate and several targets: the one target whose save it answers"),
  countercharm: z.string().optional().describe("A Bard with Countercharm uses its Reaction: the first target to fail against Charmed or Frightened (conditions) rerolls with Advantage"),
  lowersMax: z.union([z.boolean(), z.enum(["acid", "bludgeoning", "cold", "fire", "force", "lightning", "necrotic", "piercing", "poison", "psychic", "radiant", "slashing", "thunder"])]).optional()
    .describe('The damage each target takes lowers its HP maximum, on a success too: true, or the one damage type that counts ("necrotic"). A Wight\'s Life Drain: with half false. Harm does it by itself'),
  countered: z.enum(["action", "bonus", "reaction"]).optional().describe("Counterspell: what the countered creature was casting with (action when left out): it is wasted"),
  legendaryAction: legendary,
  targets: z.array(who("A creature that saves")).min(1).describe("Every creature that makes this save (everyone in the area)"),
  ability: z.enum(["str", "dex", "con", "int", "wis", "cha"]).optional().describe("The saving throw's ability. Leave out for a spell or feature the tool knows by name: it has its own, and another is refused"),
  dc: z.number().int().min(1).max(40).optional().describe("The save's DC: a trap's, a monster ability's from its stat block. Leave out for a spell by cast or a feature the tool knows: the tool reads by's sheet (its spell save DC, or 8 + modifier + Proficiency Bonus), and a typed one is used only when the sheet has none, or with notSheet (an item's own DC, a second spellcasting ability's)"),
  notSheet: z.enum(NOT_SHEET).optional().describe("The one way a typed dc is used instead of the caster's sheet's: \"item\" for a spell cast from a magic item or Spell Scroll that has its own save DC (a staff's \"save DC 15\"), \"second ability\" for a spell cast with another spellcasting ability than the sheet's (a multiclass character's other class, a species' or a feat's spell). Give that dc with it; the text says which was used. Never to change a number the sheet has right"),
  sculpt: z.array(z.string()).max(10).optional().describe("Sculpt Spells (the trait, an Evocation spell the tool knows): the targets its caster protects, up to 1 + the spell's level. They succeed and take no damage"),
  boost: z.enum(BOOSTS).optional().describe("A feature of the caster's (the trait) that adds to the damage of a spell the tool knows by name: Empowered Evocation or Elemental Affinity (its spellcasting modifier, from its sheet), Overchannel (a level 1 to 5 slot: maximum damage). Potent Spellcasting needs nothing here: the tool adds it to a cantrip by the trait"),
  source: z.string().optional().describe(`What forces the save: "Fireball", "the pit trap". A spell the tool knows by name brings its ability, dice, targets and failure (give by and level): ${known(SAVE_SPELLS)}. So does a feature, item or hazard it knows (give by for a feature): ${known(FEATURE_SAVES)}. So does an action on by's stat block (its actions, by name: "Constrict")`),
  level: slot.optional().describe("The spell's slot level. Left out: a spell the tool knows by name is cast at its lowest. For any other leveled spell give it: a level always means a casting by by (the Magic action and the slot). A cantrip takes none: its dice grow with by's level"),
  bonus: z.boolean().optional().describe("true: a spell this tool doesn't know by name is cast with a Bonus Action, not the Magic action (a smite-like spell right after its weapon hit). With by and level (or spell: true for a cantrip)"),
  spell: z.boolean().optional().describe("true: a spell is being cast (Magic Resistance gives Advantage on its saves); with by it takes the Magic action, and with no level it is a cantrip the tool doesn't know. A magical effect that isn't a spell takes magical instead"),
  magical: z.boolean().optional().describe("true: a magical effect that isn't a spell (a monster's magical glare or burst): Magic Resistance gives Advantage on it, and nothing is cast"),
  damage: z.array(z.strictObject({ dice: z.string().describe('"8d6", "2d10+4"'), type: dtype("fire") })).optional()
    .describe("The effect's damage, rolled once for every target. Never for a spell or feature the tool knows by name: its dice are the tool's (slot level, caster level, sheet) and typed ones are refused. Two exceptions, each in the one shape the rule allows: a cantrip whose caster has no level on its sheet (1 to 4 of its die), a feature whose user's sheet lacks what it reads"),
  half: z.boolean().optional().describe("With damage: true (the default) halves it on a success; false: a success takes none (most cantrips)"),
  conditions: z.array(z.string()).optional().describe(`Conditions a failure gives, e.g. ["Poisoned"] (${CONDS}); "Exhaustion" adds a level`),
  mode: mode("save"),
  cover: z.array(z.strictObject({ target: who("A target"), cover })).optional().describe("A target's cover from the effect's origin: +2 or +5 to its DEX save"),
  rolls: z.array(z.strictObject({ target: who("The player's character"), d20: z.array(z.number().int().min(1).max(20)).min(1).max(2) })).optional()
    .describe("A player's own d20 for their character's save: the face before any bonus, both with Advantage or Disadvantage. The tool rolls the rest"),
  by: who("The spell's caster (a spell the tool knows by name needs it), or who forces a lasting failure or a Recharge ability").optional(),
  choice: z.string().max(20).optional().describe('For a spell whose caster picks one effect (Command: "grovel"): left out, the tool lists the picks'),
  concentration: z.boolean().optional().describe("true (with by and source): by concentrates on it. A failure's conditions last with it; a spell with nothing to hold on anyone (a wall) is concentrated on all the same. A new one the tool doesn't know by name must say what pays: level (its slot), spell: true alone (a cantrip), or free; a later call of the running spell needs none"),
  repeat: z.boolean().optional().describe("true: the target repeats the save at the end of each of its turns, a success ending the conditions"),
  until: z.enum(["start", "end"]).optional().describe("The failure's conditions last until the start or end of by's next turn (Stunning Strike: start)"),
  rounds: z.number().int().min(1).max(1000).optional().describe("The failure's conditions last this many rounds (1 minute: 10)"),
  escape: z.number().int().min(1).max(40).optional().describe("With by, when a failure is Grappled: the grapple's escape DC (a stat block gives it)"),
  damageType: z.enum(DAMAGE_TYPES).optional().describe("A damage type the caster chooses: Spirit Guardians' (radiant or necrotic; later calls keep it), Divine Spark's (radiant or necrotic), a Breath Weapon's when the sheet has no breath"),
  hurtEnds: z.boolean().optional().describe("true: taking damage ends the failure's conditions (Turn Undead)"),
  inspired: z.array(who("A creature using its Bardic Inspiration die")).optional().describe("Creatures that add their Bardic Inspiration die if they fail"),
  cast: z.boolean().optional().describe("true: a new casting of a concentration spell by already concentrates on (a second Web): the first one ends. Left out, a call on that spell continues it (Spirit Guardians' next turn)"),
  heroic: z.array(who("A creature using its Heroic Inspiration")).optional().describe("Creatures that reroll a failed save with their Heroic Inspiration"),
  indomitable: z.array(who("A Fighter using Indomitable")).optional().describe("Fighters who reroll a failed save with their level added (Indomitable): refused for a creature with no Indomitable use in the scene"),
  keepLegendary: z.array(who("A target with Legendary Resistance")).optional().describe("Targets that choose not to spend Legendary Resistance on this save (left out, a failure that changes something spends one)"),
  extraAction: surge,
  free,
  metamagic: meta("Careful, Distant, Empowered, Extended, Heightened, Quickened, Subtle, Transmuted, Twinned (only a spell that targets one more creature per slot level, as Hold Person, Bless and Chain Lightning do: it takes one more)"),
  careful: z.array(who("A creature Careful Spell protects")).optional().describe("With careful: the creatures that automatically succeed and take no damage (up to the caster's CHA modifier, at least 1)"),
  transmute,
});

const diceMod = z.string().regex(/^[+-]?\d{1,2}(d\d{1,3})?([+-]\d{1,2}(d\d{1,3})?)*$/);
const customInput = z.strictObject({
  spellLevel: z.number().int().min(1).max(9).optional().describe("The spell's lowest slot level: it is a spell (a slot, the Magic action, concentration refused in Rage). Left out: a feature or an item"),
  concentration: z.boolean().optional().describe("true: the spell needs the caster's concentration"),
  rounds: z.number().int().min(1).max(14400).optional().describe("How long it lasts in rounds (10 = 1 minute, 600 = 1 hour, 4800 = 8 hours); left out: until ended"),
  bonusAction: z.boolean().optional().describe("true: its casting time is a Bonus Action"),
  attack: diceMod.optional().describe('A bonus on attack rolls: "+1d4", "+1"'), save: diceMod.optional().describe('A bonus on saving throws: "+1d4"'),
  ac: z.number().int().min(-10).max(10).optional(), acMin: z.number().int().min(1).max(30).optional().describe("AC is at least this (Barkskin)"),
  resist: z.array(z.string()).max(13).optional().describe(`Damage types resisted: ["bludgeoning", "piercing", "slashing"], ["fire"] (${DAMAGE_TYPES.join(", ")}; or ["all"])`),
  immune: z.array(z.string()).max(15).optional().describe(`Conditions it can't have (${CONDS})`),
  advSaves: z.array(ability).optional(), advChecks: z.array(ability).optional(),
  saves: z.record(ability, z.number().int().min(-10).max(10)).optional().describe("A number on saves by ability"), saveAll: z.number().int().min(-10).max(10).optional(),
  against: z.enum(["advantage", "disadvantage"]).optional().describe("Attack rolls against it have this"), own: z.enum(["advantage", "disadvantage"]).optional().describe("Its own attack rolls have this"),
  damage: z.strictObject({ dice: diceMod, type: z.string().optional(), weapon: z.boolean().optional() }).optional().describe('Extra damage on its weapon hits: { dice: "+1" } (Magic Weapon), { dice: "1d4", type: "radiant", weapon: true }'),
  maxHp: z.number().int().min(1).max(100).optional().describe("Its HP maximum and current HP rise by this while it lasts (Aid)"),
  ward: z.boolean().optional().describe("The first drop to 0 HP leaves 1 HP instead, and it ends (Death Ward)"),
  retaliate: z.strictObject({ dice: diceMod, type: z.string() }).optional().describe("A melee attacker within 5 ft who hits the bearer takes this (Fire Shield)"),
});

const effectInput = z.strictObject({
  damageType: z.string().optional().describe("Resistance (the cantrip): the damage type it is against. Nature's Sanctuary: its Nature's Ward's type"),
  weapon: z.string().optional().describe("Sacred Weapon: the Melee weapon imbued, one of the caster's attacks; Magic Weapon: the weapon touched, one of the target's attacks"),
  legendaryAction: legendary,
  custom: customInput.optional().describe("For a spell or feature the tool doesn't know by name (an item's, a monster's): its mods. name is then its own name; the tool records and applies them as for the table's effects, and spends the slot, concentration and Bonus Action as the SRD spell costs (you say which). Not for a name the table knows"),
  caster: who("Who casts the spell or uses the feature"),
  careful: z.array(who("A creature Careful Spell protects")).optional().describe("With careful: the targets that automatically succeed (up to the caster's CHA modifier, at least 1)"),
  name: z.string().describe('The effect: "Bless", "Bane", "Shield of Faith", "Faerie Fire", "Haste", "Heroism", "Blur", "Mage Armor", "Barkskin", "Hold Person", "Hold Monster", ' +
    '"Hideous Laughter", "Invisibility", "Greater Invisibility", "Enlarge", "Guidance", "Divine Favor", "Protection from Evil and Good", "Slow", "Dodge", "Rage", "Reckless Attack", "Aura of Protection", "See Invisibility", "Resistance" (the cantrip), "Reduce", "Power Word Stun", "Steady Aim", "Innate Sorcery", "Mirror Image", "Sanctuary" (dc), "Warding Bond" (another creature), "Polymorph", "Animal Shapes", "Shapechange", "True Polymorph". A feature or item the tool knows (its cost and numbers are the tool\'s): ' + Object.values(FEATURE_EFFECTS).map((d) => d.name).join(", ")),
  form: z.union([z.string().min(1).max(60), z.array(z.string().min(1).max(60)).min(1).max(20)]).optional().describe('Polymorph, Animal Shapes, Shapechange, True Polymorph: the form\'s name ("Giant Ape", "Wolf"): an SRD Beast, or a creature the app put in the scene\'s forms. One name for every target, or (Animal Shapes) one for each target in targets\' order. A name only: never a stat block'),
  permanent: z.boolean().optional().describe("True Polymorph only, with caster alone: its concentration has lasted the full hour, so the spell now lasts until dispelled (no more concentration; nothing is spent)"),
  targets: z.array(who("A creature it's on")).optional().describe("The creatures it's on (the caster when left out); for a save spell, every creature it targets"),
  level: z.number().int().min(1).max(20).optional().describe("The spell slot's level (its lowest when left out). For Rage, the Barbarian's level, only when its sheet has none: the tool reads the sheet's, and another is refused. A custom effect is a spell only with custom.spellLevel: level without it is refused"),
  dc: z.number().int().min(1).max(40).optional().describe("The caster's spell save DC, for a spell with a save (Bane, Faerie Fire, Hold Person, Hideous Laughter, Power Word Stun, Sanctuary): the tool reads it from the caster's sheet when it is there (then a typed one is not used), so leave it out unless the tool asks. For Enlarge or Reduce, give it (any value when the sheet has one) only for an unwilling target, which then makes a CON save; for Polymorph or True Polymorph, only for an unwilling target, which then makes a WIS save (left out: the target is willing)"),
  mod: z.number().int().min(-5).max(10).optional().describe("The caster's spellcasting ability modifier (Heroism's temporary HP each turn; Aura of Protection: the Paladin's CHA): the tool reads it from the caster's sheet when it is there (then a typed one is not used). Mage Armor reads the target's own DEX: leave mod out unless the tool says the target has none, then give the target's DEX modifier"),
  notSheet: z.enum(NOT_SHEET).optional().describe("The one way a typed dc or mod is used instead of the caster's sheet's: \"item\" for a spell cast from a magic item or Spell Scroll that has its own save DC (a staff's \"save DC 15\"), \"second ability\" for a spell cast with another spellcasting ability than the sheet's (a multiclass character's other class, a species' or a feat's spell). Give that dc or mod with it; the text says which was used. Never to change a number the sheet has right"),
  skill: z.string().optional().describe("Guidance's skill"),
  choice: z.string().max(20).optional().describe('For a spell whose caster picks (Fire Shield: "warm"); a damage type goes in damageType. Left out, the tool lists the picks'),
  extraAction: surge,
  free,
  metamagic: meta("Careful and Heightened (a save spell; careful names Careful's creatures), Distant, Extended, Quickened, Subtle, Twinned (only a spell that targets one more creature per slot level, as Hold Person, Bless and Chain Lightning do: it takes one more)"),
});

const restoreInput = z.strictObject({
  caster: who("Who casts the spell"),
  target: who("The creature it's on (a dead one, for Revivify, Raise Dead and Resurrection)"),
  spell: z.string().describe(`The spell: ${RESTORE_SPELLS.join(", ")}`),
  level: z.number().int().min(1).max(9).optional().describe("The slot's level (its lowest when left out)"),
  deadMinutes: z.number().int().min(0).optional().describe("A dead target: how long it has been dead, in minutes (Revivify: 1 at most; Raise Dead: 10 days; Resurrection: a century; True Resurrection: 200 years)"),
  remove: z.string().optional().describe("Lesser Restoration: Blinded, Deafened, Paralyzed or Poisoned. Greater Restoration: Exhaustion (one level), Charmed, Petrified or HP maximum"),
  extraAction: surge,
  free,
});

const rollInput = z.strictObject({
  dice: z.string().describe('The dice: "1d10", "1d6", "2d8+3"'),
  reason: z.string().optional().describe('What it is for: "Confusion", "Prismatic Spray, the Orc\'s ray"'),
});

const regainInput = z.strictObject({
  who: z.string().describe("Who uses the feature"),
  feature: z.enum(REGAINS).describe("The trait: Font of Inspiration (a slot for a Bardic Inspiration use), Wild Resurgence (a slot for a Wild Shape use when none is left, or with toSlot a use for a level 1 slot), Magical Cunning (half the Pact slots back), Uncanny Metabolism (all Focus Points and some HP), Persistent Rage (every Rage use)"),
  level: z.number().int().min(1).max(9).optional().describe("The spell slot spent (Font of Inspiration, Wild Resurgence)"),
  toSlot: z.boolean().optional().describe("Wild Resurgence: spend a Wild Shape use for a level 1 slot"),
});

const actInput = z.strictObject({
  spell: z.string().optional().describe(`With Ready: the spell readied, cast now and held ("Fireball", "Hold Person", "Fire Bolt"); its casting time must be an action. With Magic, Bonus Action or Reaction: a spell no other tool resolves, cast now (the tool knows the level and casting time of ${known(CASTS)}; for any other, say level and how it is cast)`),
  level: slot.optional().describe("With spell: the slot it is cast with (left out: its lowest for a spell the tools know by name; none for a cantrip)"),
  ability: ability.optional().describe("Dispel Magic only: the caster's spellcasting ability, for its check on a spell above the slot's level, when its sheet has none (the tool says when it is needed)"),
  who: who("Who acts"),
  action: z.string().describe(`The action: ${ACTS.join(", ")}`),
  bonus: z.boolean().optional().describe("true: taken as a Bonus Action (Cunning Action's Dash or Disengage, or the feature named)"),
  feature: z.string().optional().describe('What grants a Bonus Action or a Reaction: a trait or a uses entry ("Nimble Escape", "Redirect Attack"; "Ready" for a readied action taken); its uses are spent. A reaction that casts a spell goes through that tool instead (Counterspell: save; Shield: react), which spends the reaction: list such uses under the spell\'s name'),
  target: who("Help: the enemy distracted (the next attack roll on it by another creature has Advantage). Dispel Magic: the creature whose ongoing spells it ends").optional(),
  ally: who("Help: the ally whose next check has Advantage").optional(),
  skill: z.string().optional().describe("Help: the skill of the ally's check. Search, Study (or Utilize with Fast Hands): the skill of the check the tool then rolls"),
  extraAction: surge,
  legendaryAction: legendary,
  free,
});

const reactInput = z.strictObject({
  reduce: z.string().optional().describe('A trait\'s own reaction: dice or a number off the damage ("6", "1d8+3")'),
  resist: z.boolean().optional().describe("A trait's own reaction: Resistance to this damage"),
  reaction: z.string().describe('"none" (the hit lands as it is), "Shield", "Uncanny Dodge", "Deflect Attacks", "Parry", "Stone\'s Endurance", "Superior Hunter\'s Defense", or a reaction the target has as a trait (say what it does: ac, reduce or resist)'),
  ac: z.number().int().min(1).max(9).optional().describe("Parry, or a trait's own reaction that adds to AC: the bonus its stat block gives (2 for a Bandit, 4 for an Erinyes)"),
  redirect: who("Deflect Attacks only: the creature the Monk sends the attack at if its damage falls to 0, for 1 Focus Point (within 5 ft for a melee attack, 60 ft and not behind Total Cover for a ranged one). Ask before the roll; nothing is spent when damage gets through").optional(),
  free,
});

const endInput = z.strictObject({
  who: who("Whose concentration, effect or condition ends"),
  what: z.string().optional().describe('Left out: their concentration. Else an effect\'s name ("Rage", "Bless"), a mark ("Hex") or a condition on them ("Prone": they stand up)'),
});

const smiteInput = z.strictObject({
  notSheet: z.enum(NOT_SHEET).optional().describe("With dc: \"item\" for a smite cast from a Spell Scroll or item with its own save DC, \"second ability\" for another spellcasting ability than the sheet's"),
  caster: who("Who smites"),
  spell: z.string().describe('"Divine Smite", "Searing Smite", "Shining Smite", or a Warlock\'s "Eldritch Smite" (level: the Pact slot spent)'),
  level: z.number().int().min(1).max(9).optional().describe("The spell slot's level (left out: the level its own uses cast it at, a Warlock's Pact slot for Eldritch Smite, else the smite's lowest)"),
  target: who("The creature just hit (defaults to it)").optional(),
  dc: z.number().int().min(1).max(40).optional().describe("The caster's spell save DC, for Searing Smite (its burn and the target's save then run by themselves each turn): the tool reads it from the caster's sheet when it is there (then a typed one is not used)"),
  free,
});

const turnInput = z.strictObject({ actor: who("Whose turn starts; left out, the next in the initiative order").optional(), skip: z.boolean().optional().describe("With actor: pass over the creatures in play between, which get no turn") });
const d20 = (what: string) => z.array(z.number().int().min(1).max(20)).min(1).max(2).describe(`The player's own d20 for their character's ${what}: the face before any bonus, both with Advantage or Disadvantage`);

const checkInput = z.strictObject({
  tacticalMind: z.boolean().optional().describe("Tactical Mind (the trait): on a failure, 1d10 more for a Second Wind use, kept if it still fails (give dc)"),
  peerless: z.boolean().optional().describe("Peerless Skill: on a failure, the Bard's own Bardic Inspiration die, spent only if it succeeds (give dc)"),
  darkLuck: z.boolean().optional().describe("Dark One's Own Luck: on a failure, 1d10 more (give dc)"),
  strokeOfLuck: z.boolean().optional().describe("Stroke of Luck (the trait): on a failure, the d20 becomes a 20 (give dc)"),
  fate: z.string().optional().describe("The creature whose Boon of Fate answers this check (within 60 ft; give dc): 2d4 added if it fails, spent only when it can change the result"),
  fatePenalty: z.boolean().optional().describe("With fate: the 2d4 is a penalty if the roll succeeds, instead of a bonus if it fails"),

  cuttingWords: z.string().optional().describe("A Bard with Cutting Words uses its Reaction to take its Bardic Inspiration die off this check if it succeeds"),
  who: who("Who makes the check"),
  ability: ability.optional().describe("The check's ability (left out with gear or influence: the tool knows it; left out with stabilize: Wisdom, with Medicine)"),
  gear: z.string().optional().describe(`A check an item fixes (ability, skill and DC are the tool's; an action): ${GEAR_CHECKS.join(", ")}. A bind needs bound, Grappled, Incapacitated or Restrained; a success records it, and an escape or burst ends it`),
  bound: who("With a gear bind: the creature tied up. With Hunting Trap: free, the trapped creature when another frees it").optional(),
  influence: who("The Influence action: the creature urged, with skill (Deception, Intimidation, Performance, Persuasion, Animal Handling) and attitude. The tool sets the DC (15 or its Intelligence score) and the Advantage or Disadvantage").optional(),
  attitude: z.enum(ATTITUDES).optional().describe("With influence: the creature's attitude toward who"),
  skill: z.string().optional().describe('The skill, if any: "Athletics", "Stealth", "Perception". With an ability that isn\'t the skill\'s own (a Barbarian\'s Primal Knowledge: str with Stealth), the tool moves the skill\'s proficiency onto that ability'),
  dc: z.number().int().min(1).max(40).optional().describe("The DC it's against (left out: the total is the answer, as for a contest you judge)"),
  ends: z.string().optional().describe('A condition a success ends on them: "Grappled" (escaping: the tool knows the grapple\'s DC and takes only Athletics or Acrobatics), "Restrained" (out of Entangle\'s vines). It is their action, on their turn'),
  kit: z.boolean().optional().describe("With stabilize: they use a Healer's Kit, so the creature becomes Stable with no check"),
  stabilize: who("The dying or knocked out creature they try to help: the Help action, a DC 10 Wisdom (Medicine) check (a dying creature becomes Stable, a knocked out one wakes)").optional(),
  extraAction: surge,
  inspired: z.boolean().optional().describe("true: they add their Bardic Inspiration die if the check fails"),
  heroic: z.boolean().optional().describe("true: they reroll this d20 with their Heroic Inspiration if it fails (the new roll stands)"),
  mode: mode("check (the Help action)"),
  d20: d20("check").optional(),
});

const initiativeInput = z.strictObject({
  newFight: z.boolean().optional().describe("true: the fight being tracked is over (its enemies fled or surrendered, a truce broke) and a new one starts. Its turn order ends and everyone rolls; no rest is needed. Never to refresh a turn in a fight still going"),
  who: z.array(who("A creature in the fight")).optional().describe("Who rolls (everyone in the scene still up when left out)"),
  rolls: z.array(z.strictObject({ who: who("A player's character"), d20: d20("Initiative") })).optional(),
  surprised: z.array(who("A surprised creature")).optional().describe("Creatures taken by surprise: Disadvantage on their Initiative"),
});

const damageInput = z.strictObject({
  slowFall: z.array(z.string()).optional().describe("With fall: targets who use Slow Fall (their Reaction): 5 x their level less"),
  targets: z.array(who("A creature hit")).min(1).describe("Each creature the damage hits; name one twice for two hits (two Magic Missile darts)"),
  damage: z.array(z.strictObject({ dice: z.string().describe('"1d4+1", "3d6", "10"'), type: dtype("force") })).optional()
    .describe("The damage (left out for Magic Missile: the tool knows its darts)"),
  source: z.string().optional().describe('What deals it: "Magic Missile", "a 30-foot fall". With by, the tool rolls these itself (leave damage out): an unsaved action on by\'s stat block ("Fire Aura"), "Fire\'s Burn", "Frost\'s Chill", "Storm\'s Thunder", "Superior Hunter\'s Prey", "Holy Nimbus"'),
  level: slot.optional().describe("Magic Missile's slot level: 3 darts, one more a level above 1 (name a target for each). With any other source: the slot of a damaging spell the tools don't know, cast by by (the Magic action and the slot are spent)"),
  fall: z.number().int().min(1).max(10000).optional().describe("A fall's height in feet, for falling damage (left out damage): 1d6 a 10 ft, at most 20d6, and Prone"),
  shield: z.array(who("A target casting Shield against the missiles")).optional().describe("Magic Missile only: targets who answer with Shield (their reaction and a slot): they take none"),
  by: who("Who deals it: Magic Missile's caster (give it: the tool spends the slot when the scene has the caster's slots), or any creature, so a Charmed one can't hurt its charmer").optional(),
  legendaryAction: legendary,
  free,
  extraAction: surge,
});

const conditionInput = z.strictObject({
  who: who("Who takes the conditions"),
  add: z.array(z.string()).min(1).describe(`The conditions: ["Grappled"], ["Stunned"] (${CONDS}); "Exhaustion" adds a level`),
  escape: z.number().int().min(1).max(40).optional().describe("With by and Grappled: the grapple's escape DC (a monster's stat block gives it)"),
  source: z.string().optional().describe('What gives them: "Stunning Strike". The tool checks "Hill\'s Tumble" (by; a use spent), "Dropping Prone" (who drops itself) and "Dehydration" (Exhaustion)'),
  by: who("Who holds them (the grappler, the charmer), or whose next turn they last to").optional(),
  until: z.enum(["start", "end"]).optional().describe("With by: they last until the start or the end of by's next turn. Left out: until ended (by holds them: a grapple ends when by can't act)"),
});

const deathInput = z.strictObject({
  indomitable: z.boolean().optional().describe("true: a Fighter rerolls a failed death save with their level added (Indomitable, while they have a use)"),
  strokeOfLuck: z.boolean().optional().describe("Stroke of Luck (the trait): a failed death save's d20 becomes a 20 (1 HP back)"),
  fate: z.string().optional().describe("The creature whose Boon of Fate answers this roll (within 60 ft): 2d4 added if it fails, spent only when it can change the result"),
  fatePenalty: z.boolean().optional().describe("With fate: the 2d4 is a penalty if the roll succeeds, instead of a bonus if it fails"),

  who: who("The dying creature"),
  d20: z.array(z.number().int().min(1).max(20)).min(1).max(2).optional().describe("The player's own d20 for their character's death save. Leave out and the tool rolls"),
  inspired: z.boolean().optional().describe("true: they add their Bardic Inspiration die if the death save fails"),
  heroic: z.boolean().optional().describe("true: they reroll this d20 with their Heroic Inspiration if it fails (the new roll stands)"),
  mode: mode("death save"),
});

const CURES = ["Poisoned", "Blinded", "Charmed", "Deafened", "Frightened", "Paralyzed", "Stunned"] as const;

const healInput = z.strictObject({
  targets: z.array(who("A creature healed")).min(1),
  cure: z.union([z.enum(CURES), z.array(z.enum(CURES))]).optional().describe('With source "Lay on Hands" (by the Paladin): 5 more points from the pool for each condition ended (amount may be 0). Poisoned; with Restoring Touch also Blinded, Charmed, Deafened, Frightened, Paralyzed, Stunned'),
  split: z.array(z.number().int().min(0)).optional().describe('With spell "Preserve Life" (by the Cleric): each target\'s share of 5 x Cleric level HP, in order. With spell "Mass Heal": each target\'s share of its 700 HP'),
  legendaryAction: legendary,
  extraAction: surge,
  free,
  by: who("Who casts the healing spell, uses the feature (Second Wind, Lay on Hands, Divine Spark) or gives the potion: give it, or nothing of theirs is spent").optional(),
  spell: z.string().optional().describe('A healing spell or potion: "Cure Wounds", "Healing Word", "Mass Cure Wounds", "Mass Healing Word", "Prayer of Healing", "Heal", "Mass Heal" (split), "Power Word Heal", "Regenerate", "False Life", "Goodberry" (one berry eaten: by the eater; casting it is act\'s), "Potion of Healing" (Greater, Superior, Supreme)'),
  level: z.number().int().min(1).max(9).optional().describe("The spell slot's level (its lowest when left out). With dice or amount it is a healing spell the tool doesn't know, cast by by with this slot and the Magic action; never give it for a feature"),
  mod: z.number().int().min(-5).max(10).optional().describe("The caster's spellcasting ability modifier, for a spell that adds it: the tool reads it from the caster's sheet when it is there (then a typed one is not used)"),
  notSheet: z.enum(NOT_SHEET).optional().describe("The one way a typed mod is used instead of the caster's sheet's: \"item\" for a spell cast from a magic item or Spell Scroll that has its own save DC (a staff's \"save DC 15\"), \"second ability\" for a spell cast with another spellcasting ability than the sheet's (a multiclass character's other class, a species' or a feat's spell). Give that mod with it; the text says which was used. Never to change a number the sheet has right"),
  dice: z.string().optional().describe(`Dice for a healing the tool doesn't know by name. Leave out (and amount too) for a feature it knows, named in source with by: ${known(FEATURE_HEALS)}. It rolls theirs from by's sheet, and typed dice are taken only when the sheet lacks what they read, in the rule's own shape`),
  amount: z.number().int().min(0).optional().describe("A fixed amount: Lay on Hands' points spent"),
  temp: z.boolean().optional().describe("true: temporary HP instead of healing (they don't stack: the higher stays, unless replaceTemp)"),
  replaceTemp: z.boolean().optional().describe("true: the creature takes the new temporary HP even when they're fewer than it has (its choice)"),
  source: z.string().optional().describe('What heals: "Lay on Hands", "Second Wind", "Divine Spark" or an ability of its own name. With by, the tool spends its listed uses (Lay on Hands: amount from the pool)'),
});

const grappleInput = z.strictObject({
  punch: z.boolean().optional().describe("Grappler's Punch and Grab: grapple with the Unarmed Strike that just hit this target (no further attack, once a turn)"),
  attacker: who("Who grapples"),
  target: who("Who is grabbed (no more than one size larger)"),
  ability: z.enum(["str", "dex"]).optional().describe("The target's pick of a STR or DEX save, when a player picks for their character (left out: its better save)"),
  d20: d20("save").optional(),
  mode: mode("target's save"),
  extraAction: z.boolean().optional().describe("true: this opens another Attack action (Action Surge) once the first one's attacks are made"),
  flurry: z.boolean().optional().describe("true: this is one of Flurry of Blows' Unarmed Strikes"),
  martialArts: z.boolean().optional().describe("true: this is a Monk's Bonus Action Unarmed Strike (Martial Arts)"),
});
const shoveInput = grappleInput.omit({ punch: true }).extend({
  attacker: who("Who shoves"),
  target: who("Who is shoved (no more than one size larger)"),
  prone: z.boolean().describe("true: knock it Prone; false: push it 5 ft away"),
});

const restInput = z.strictObject({
  fightOver: z.boolean().optional().describe("true: the fight is over. A rest is refused while a turn is tracked (rolling Initiative interrupts a rest); this ends the turn order, then the rest starts. Only when no enemy is left to fight"),
  kind: z.enum(["short", "long"]).describe("A Short Rest (1 hour) or a Long Rest (8 hours)"),
  who: z.array(who("A creature that rests")).min(1),
  spend: z.array(z.strictObject({ who: who("A resting creature"), count: z.number().int().min(1).max(20).describe("How many Hit Point Dice it spends"),
    die: z.string().optional().describe('Which size, "d10" (left out: its biggest first)') })).optional().describe("A Short Rest's Hit Point Dice, spent by each creature that wants HP"),
  recover: z.array(z.strictObject({ who: who("A resting Wizard"), levels: z.array(z.number().int().min(1).max(9)).min(1).describe("The spent slots it brings back, one level each: [2, 1]") })).optional().describe("Arcane Recovery, on a Short Rest"),
});
const hideInput = z.strictObject({ who: who("Who hides"), cunning: z.boolean().optional().describe("true: a Rogue's Cunning Action or a goblin's Nimble Escape (a Bonus Action)"), extraAction: surge,d20: d20("Stealth check").optional(), mode: mode("Stealth check"), inspired: z.boolean().optional().describe("true: they add their Bardic Inspiration die if the check fails") });

const wildInput = z.strictObject({ who: who("The Druid"), beast: z.string().describe('The Beast form, an SRD Beast of the Druid level\'s CR: "Wolf", "Brown Bear", "Giant Hyena"') });
const WILD =
  "Wild Shape (a Druid's Bonus Action): the Druid takes a Beast form. The tool checks the Beast against the Druid level (CR 1/4 at level 2, 1/2 at 4, " +
  "1 at 8, no Fly Speed before 8) and its uses, gives temporary HP equal to the Druid level, and swaps in the Beast's AC, attacks, STR, DEX and CON: from " +
  "then on attack uses the Beast's attacks (a Multiattack's count included). No spells in the form (Concentration holds) before Druid level 18 (Beast Spells: then any spell but one with a costly or consumed Material component, which you refuse). The form ends by itself when the " +
  "Druid can't act, drops to 0 HP or dies, when its hours run out (a Short Rest counts an hour), at the Druid's Long Rest (asleep), and with end (what: \"Wild Shape\"); the Druid's own HP carry over. It is a Bonus Action. Never swap the statistics yourself. " + TURN_COSTS + "An {error} changed nothing.";

const focusInput = z.strictObject({
  who: who("The Monk"),
  use: z.enum(["flurry", "patient_defense", "step_of_the_wind", "quivering_palm"]).describe("Flurry of Blows (1 Focus Point), Patient Defense (Disengage), Step of the Wind (Dash), or Quivering Palm (the trait: 4 Focus Points, no Bonus Action, right after the Monk's Unarmed Strike hit target)"),
  target: who("Quivering Palm only: the creature the Unarmed Strike just hit").optional(),
  spend: z.boolean().optional().describe("true: Patient Defense or Step of the Wind with a Focus Point (Disengage and Dodge; Disengage and Dash)"),
});
const FOCUS =
  "A Monk's Bonus Action feature. The tool checks the Bonus Action and the Focus Points and spends them. Flurry of Blows: then call attack with flurry: true for each of its " +
  "Unarmed Strikes. Patient Defense with a point adds the Dodge action's effect itself. Stunning Strike's point is save's, Martial Arts' strike is attack's martialArts, Deflect Attacks' redirect is react's. " +
  "Quivering Palm sets its vibrations in the creature just hit; to end them call save with source \"Quivering Palm\" and by (the tool sets the DC and rolls 10d12), or end for a harmless end. " +
  "Never count Focus Points yourself. " + TURN_COSTS + "An {error} changed nothing.";

const markInput = z.strictObject({
  caster: who("Who cast it"),
  ability: ability.optional().describe("Hex: the ability whose checks its creature makes with Disadvantage, chosen as it is cast"),
  spell: z.string().describe('"Hex" or "Hunter\'s Mark"'),
  target: who("The creature it marks"),
  level: slot.optional().describe("The slot level it's cast with (1 when left out, or the level of a Warlock's Pact slots when those are all it has); moving it spends none"),
  free,
});
const fontInput = z.strictObject({ who: who("The Sorcerer"), to: z.enum(["points", "slot"]).describe("points: a slot becomes Sorcery Points; slot: Sorcery Points become a slot (a Bonus Action)"), level: slot.describe("The slot's level") });
const FONT =
  "A Sorcerer's Font of Magic: a spell slot into Sorcery Points equal to its level, or Sorcery Points into a slot of level 1 to 5 (2, 3, 5, 6 or 7 points, a " +
  "Bonus Action; the slot goes at a Long Rest). The tool checks the points, the slots and the Sorcerer level. Never move them yourself. " + TURN_COSTS + "An {error} changed nothing.";

const ATTACK =
  "One attack roll. The tool holds a hit by itself when its target has a reaction that can answer it (the result says which: its damage waits for the react tool; hold: false when the target declines). An Unarmed Strike needs no entry on a sheet (Strength + Proficiency Bonus; a Monk's is its sheet's). An attack cantrip the tool knows by name (" + known(Object.fromEntries(Object.entries(ATTACK_SPELLS).filter(([, x]) => !x.level && !x.beams))) + ") rolls its caster's level's dice when the scene has the level, whatever count the sheet lists. Acid Arrow's half damage on a miss and its acid at the end of the target's next turn, Starry Wisp's light, and Chromatic Orb's leap (a pair on its d8s: the result offers it, then call again with leap: true) are the tool's. knockOut: true on a melee attack knocks a creature out at 1 HP instead of reducing it to 0. The tool applies the attacker's Improved or Superior Critical range, Halfling Luck, Savage Attacker, once-a-turn dice (Colossus Slayer) and Rage by itself: never add or reroll them. A weapon attack, or a spell attack such as Eldritch Blast or Fire Bolt. The tool rolls to hit against the target's AC and, " +
  "only on a hit, rolls the damage (with the attacker's Hex or Hunter's Mark when it is on the target, and doubled dice on a critical hit), " +
  "applies the target's resistances and changes its HP. Each Eldritch Blast beam and Scorching Ray ray is its own call; the tool counts them. " +
  "A spell attack above its lowest slot takes level. A Sorcerer's Metamagic on it (metamagic: Empowered, Seeking, Transmuted) is the tool's: it spends the points. Spells' riders are the tool's (Guiding Bolt's Advantage, Chill Touch's no healing, Ray of Sickness's Poisoned). The weapon's " +
  "mastery is the tool's too (Vex, Sap, Slow, Topple, Graze, Push; Advantage and Disadvantage from Vex and Sap included): narrate what the " +
  "text says. When a hit offers Cleave, call again on the second creature with cleave: true. An opportunity attack takes reaction: true. " +
  "A Rogue's Sneak Attack is the tool's too, once per turn (say ally: true when an ally is next to the target; Pack Tactics reads it too). " +
  "A stat block's rider on a hit (a Wolf's Prone on a Medium or smaller creature, a Crocodile's grapple, a save against a poison) is the tool's by the attack: never add the condition yourself; say charged: true for a charge. Bloodied Fury is the tool's by the trait. " +
  "Elusive (no Advantage against it), the Boon of Irresistible Offense (Resistance to Bludgeoning, Piercing and Slashing ignored; its ability score added on a 20) and the Boon of Spell Recall's 1d4 for the slot are the tool's by the trait: never apply them. " +
  "What answers the roll after it is seen is asked beforehand and spent only when it changes the result: strokeOfLuck, prowess (Peerless Aim), fate (a Boon of Fate, with fatePenalty against a hit). " +
  "An attack off the attacker's turn spends its reaction (one a round, back on its turn); a Recharge attack waits for its recharge. A creature can't attack itself, and one at 0 HP that makes no death saves can't act. " +
  "Mirror Image and Sanctuary on the target are the tool's: on a hit it rolls a d6 for each duplicate, and a hit a duplicate takes reads hit: false with mirror (no damage: never apply any); against Sanctuary it rolls the attacker's WIS save first, and a failure attacks instead (when given) or loses the attack (sanctuary: lost, no roll). Never roll either yourself. " +
  "A readied spell attack (act Ready with spell) is released by this call with the spell's name: the tool finds it held and spends the Reaction, no slot. " +
  "A spell attack spends the caster's slot or its listed uses of the spell, whichever the scene has; for a leveled spell the tool doesn't know by name give level, even its lowest, or no slot is spent. " +
  "A hit's extra dice by a trait are the tool's too (Frenzy, Divine Strike, Primal Strike, Radiant Strikes, Lifedrinker, a coat of Basic Poison): never add them. " +
  "A spell attack the tool knows by name needs no entry in the attacker's attacks when its sheet has prof and spellMod: the tool builds it (to hit: their sum; Chromatic Orb and Sorcerous Burst need the entry, with the damage type chosen). " +
  TURN_COSTS + "Never roll or apply this attack's damage yourself: narrate from the result's text. An {error} changed nothing.";

const SAVE =
  "A saving throw for one creature or many (Halfling Luck is the tool's): a spell's (Fireball, Hold Person), a trap's, a monster's breath or poison. A spell the tool knows by " +
  "name (source, with by and level) brings its own ability, dice at that slot or at by's level, and failure (Vicious Mockery's Disadvantage, " +
  "Hypnotic Pattern's Charmed, Spirit Guardians' concentration, Vitriolic Sphere's acid at the end of the target's next turn, which the turn tool deals): never give its damage, ability, conditions or duration (typed ones that aren't the tool's are refused). " +
  "A class or species feature it knows by name (Turn Undead: Undead only; Divine Spark; a Dragonborn's Breath Weapon; Intimidating Presence; Hurl Through Hell) is the same: source and by, and the tool computes the rest from by's sheet. " +
  "The DC of a spell by casts, and of Channel Divinity, is its sheet's spell save DC: leave dc out. A spell from a magic item or scroll with its own save DC, or cast with a second spellcasting ability, is the exception: give that dc with notSheet. " +
  "Command's failed outcome is recorded on its creature and said when its turn starts (Grovel's Prone is the tool's then): never track it yourself. " +
  "Spirit Guardians, Moonbeam, Cloudkill and the other spells whose text says a creature makes the save only once per turn are counted with by on a tracked turn: a second save for the same creature that turn is refused. " +
  "Nearly every other SRD save spell is known by name too (Command, Banishment, Cloudkill and the like): give source, by, targets, level and, where the tool asks, choice, nothing else; the result says what is left for you. One with no save as it appears (Stinking Cloud) is cast with act (Magic, spell); its saves come here afterward, at no cost. " +
  "Thrown gear is here too, by name with by (the thrower) and one target: Acid, Alchemist's Fire, Holy Water, Net, Oil. It is one of the Attack action's attacks, the tool sets the DC (8 + DEX + Proficiency Bonus, whatever dc says) and applies what a failure does; Quivering Palm (by the Monk) ends its vibrations the same way. keepLegendary names a target that chooses not to spend Legendary Resistance. The tool rolls each " +
  "save with its bonus, conditions (Paralyzed fails STR and DEX saves), traits (Evasion, Magic Resistance, Legendary Resistance), cover and " +
  "Exhaustion; rolls the damage once for all of them; applies half on a success (or none with half: false) through each one's resistances; and " +
  "gives a failure the conditions you name (with by and concentration or repeat, they last; Bane, Faerie Fire, Hold Person and the effect " +
  "tool's other save spells go through effect). With by and source naming a Recharge ability (Fire Breath), the tool spends it and rolls its " +
  "recharge at the start of by's turn. A Sorcerer's Metamagic (metamagic, with by) is the tool's too: it spends the points and applies it (Arcane Apotheosis's free option included). Indomitable Might's Strength score as a STR save's least total is the tool's; strokeOfLuck and fate (fateOn with several targets) are asked beforehand and spent only when they change the result. With by, a spell spends the caster's slot or listed uses, and an ability listed in uses (a monster's X/Day, Turn Undead's Channel Divinity) spends one. For a leveled spell the tool doesn't know by name, give its level: the tool then takes the Magic action and the slot (a level always means a casting); without one no slot is spent (it is cast as a cantrip). A spell another tool resolves (Hold Person: effect; Power Word Kill: damage; Fire Bolt: attack) is refused here with that tool's name, whatever numbers are typed. An SRD spell no tool has numbers for (Tsunami, Levitate, Bestow Curse) is a casting by by: give level (at least the spell's own), unless by's sheet pays (its uses, its At Will list) or free: true says nothing does (an item, or the spell was cast earlier and acts again); the tool sets its concentration where the spell has it. A trap or homebrew power takes a name of its own. " +
  "A damaging spell the tool knows that is aimed at a creature under Sanctuary (Sacred Flame, Inflict Wounds, Disintegrate) rolls its caster's WIS save first, and is lost on that creature on a failure; an area never asks. A spell readied with act (Ready, spell) is released by this call as usual, with by: its Reaction, no slot, no action. " +
  TURN_COSTS + "Never roll a save or its damage yourself, and never halve it: narrate from the result's text. " +
  "An {error} changed nothing.";

const EFFECT =
  "A spell or feature that lasts, on creatures: Bless, Bane, Shield of Faith, Faerie Fire, Haste, Heroism, Blur, Mage Armor, Barkskin, Hold Person, Hold " +
  "Monster, Hideous Laughter, Invisibility, Greater Invisibility, Enlarge, Divine Favor, Protection from Evil and Good, Slow, the Dodge action, Rage, Reckless Attack, " +
  "See Invisibility, Resistance (damageType), Reduce (dc for an unwilling target), Power Word Stun (dc; it goes by the target's HP), " +
  "a Paladin's Aura of Protection (mod: its CHA modifier; targets: the creatures within 10 ft; end it when the Paladin can't act), " +
  "Mirror Image (attack rolls the d6s on each hit: never roll them), Sanctuary (give dc; attack, save and damage roll the attacker's WIS save themselves; for a damaging spell with no attack roll that the save tool doesn't know, roll save (WIS) for its caster first), " +
  "Warding Bond (on another creature: +1 AC and saves, Resistance to all damage, and its caster takes the same damage by itself: never apply it; end it when they are more than 60 feet apart). The other SRD spells that last are known by name as well, with their own numbers (Aid, Stoneskin, Death Ward, Magic Weapon, Protection from Energy with damageType, Fire Shield with choice and the like): name them, never use custom for them. Anything the tool still doesn't know " +
  "(a homebrew or item effect) goes through custom, with its mods: the tool applies them like the table's. Haste gives its extra action and its lethargy; a Rage ends unless an attack roll, a forced save or the Bonus Action (effect Rage again) extends it each turn. The tool " +
  "rolls a save spell's saves, records the effect, and from then on attack and save apply it themselves (Bless's d4, Shield of Faith's AC, " +
  "Faerie Fire's Advantage, Hold Person's Paralyzed). It keeps the caster's concentration: a new concentration spell ends the old one, and " +
  "damage rolls the CON save. Never add these to a roll yourself. " +
  "Polymorph, Animal Shapes, Shapechange and True Polymorph (creature into creature) take form, the new form's name: the tool checks it against the spell's limits (a Beast, its Challenge Rating against the target's cr or level, " +
  "Animal Shapes' Large and CR 4), replaces the target's whole stat block with the form's (AC, attacks, saves, checks, traits, resistances, class resources), gives the form's Hit Points as temporary HP, keeps what the spell says it keeps, " +
  "and puts everything back when the spell ends: at its caster's concentration's end, with end, at 0 temporary HP (Polymorph), when the creature dies, on a failed save against Moonbeam, or when its time runs out (a rest counts its hours: Animal Shapes' 24 outlast a Long Rest; a permanent True Polymorph has none). In a form the creature has only the form's features: its own limited uses (Action Surge, Rage, Second Wind, Lay on Hands, a Breath Weapon) and traits are refused until it is back. Polymorph and True Polymorph take dc for an unwilling target; Animal Shapes takes willing creatures only (no dc). Never swap the statistics yourself, and never type a stat block. " +
  "Calling Animal Shapes or Shapechange again on creatures already in it transforms them again (a Magic action, no slot). True Polymorph with permanent: true (after a full hour's concentration) makes it last until dispelled. " +
  "A creature turned into an object is a save call instead (WIS, source True Polymorph, concentration, Incapacitated), and an object turned into a creature is a combatant the app adds. " + TURN_COSTS + "The tool spends the caster's slot or listed uses when the scene has them (a Rage use for Rage; else spend it yourself). An {error} changed nothing.";

const END =
  "End something early: a creature's concentration (it drops the spell, and its effects end), an effect (Rage, Dodge, Bless), a mark (Hex), " +
  "or a condition on it (Prone, when it stands up; a grappler letting go). A creature escaping a grapple uses check (its action), never this. A condition a spell holds ends with the spell, not here. An {error} changed nothing.";

const TURN =
  "Start the next creature's turn, in initiative order (left out: the next in the order initiative rolled), every turn, one with no attack too. The tool ends the last turn first: its " +
  "creature's repeat saves (Hold Person, Hideous Laughter). Then the new turn's effects: Dodge and Shield end, Heroism's temporary HP, " +
  "Searing Smite's burn and save. A creature at 0 HP that makes no death saves is out: it takes no turn and can't act. Naming an actor out of the order would pass over the creatures in play between (no turn this round: no death save, no start or end of turn effects): that is refused and says who, and only skip: true (with actor) does it, the result then naming them (skipped). Leave actor out to follow the order. Never roll these yourself: narrate from the result's text. An {error} changed nothing.";

const CHECK =
  "An ability check, with a skill or not: the tool adds the creature's bonus, its conditions (Poisoned, Frightened), Exhaustion, Rage and " +
  "Guidance, Reliable Talent and Indomitable Might (a Strength check is at least the Strength score); strokeOfLuck and fate (a Boon of Fate) answer a failure against a dc and are spent only when they change it; against a dc it says success or failure, and a success can end a condition (ends: escaping a grapple). " +
  "A skill named with another ability than its own is rolled with that ability and the skill's proficiency (never add either yourself). Ending a condition, or stabilizing a dying creature (stabilize), is the creature's action. With gear (Manacles, Chain, Rope, a Lock, a Hunting Trap) or influence (the Influence action) the ability, skill and DC are the tool's: leave them out. Never roll a check yourself. " + TURN_COSTS + "An {error} changed nothing.";

const REACT =
  "The target's reaction to a hit that is waiting (attack holds a hit by itself when the target has a reaction it knows, or with hold: true): none lands it as it is; Shield adds 5 AC until the start of its turn (a hit " +
  "that falls below the new AC becomes a miss; it spends a slot when the scene has them); Uncanny Dodge halves the damage; Deflect Attacks takes the " +
  "Monk's roll off it (with redirect, a hit it reduces to 0 is sent at that creature for 1 Focus Point: the tool rolls the DEX save and the damage); Parry adds its stat block's ac to the AC against a melee attack. Stone's Endurance takes 1d12 + CON off it, Superior Hunter's Defense gives Resistance to it, and any other reaction among the target's traits takes what it does (ac, reduce or resist). " +
  "The reaction is one a round; Uncanny Dodge, Deflect Attacks and Parry " +
  "need the trait. What the held hit carried (a weapon mastery, Cunning Strike, Brutal Strike, Cleave's offer, a spell's rider) lands here with it. Never decide whether a reaction saves the target yourself. An {error} changed nothing: the hit still waits (call react again, or none).";

const RESTORE =
  "A restoring spell: Spare the Dying (a creature at 0 HP that isn't dead becomes Stable), Revivify (dead a minute at most: back with 1 HP), Raise Dead (dead 10 days " +
  "at most, not Undead: 1 HP and a -4 penalty to D20 Tests that a Long Rest lowers by 1), Resurrection (all HP, the same penalty), Lesser Restoration (remove: " +
  "Blinded, Deafened, Paralyzed or Poisoned), Greater Restoration (remove: Exhaustion, Charmed, Petrified or HP maximum). Say how long a dead creature has been dead " +
  "(deadMinutes). The tool does the casting: its slot and action (Lesser Restoration is a Bonus Action). Never restore a creature by editing it yourself. An {error} changed nothing.";

const ACT =
  "An action with no tool of its own: Dash, Disengage (no Opportunity Attacks on it for the rest of the turn), Help (target: the next attack roll on it by another " +
  "creature has Advantage; ally and skill: that ally's next check does), Ready, Search, Study, Utilize, Influence, Magic (a magic item or a magic ability with no tool). " +
  "Ready with spell (and level) casts the spell now: its slot is spent and the caster concentrates on holding it until the start of its next turn (its earlier concentration ends). To release it, call the spell's own tool as usual before then (attack, save, effect, damage, heal, restore, with the caster): it takes the Reaction and nothing else. Not released, it is lost. A release that gives no level is at the level readied. Ice Knife's attack and its burst (save) are both released by the one Reaction, in either order. A spell with two or more beams or rays can't be released off the caster's turn. " +
  "bonus: true takes it as a Bonus Action (Cunning Action, or the feature named). Bonus Action or Reaction with a feature spends one on a trait the tools don't resolve. " +
  "With spell on Magic (bonus: true for a Bonus Action spell), Bonus Action or Reaction it casts a spell no other tool resolves, one with no attack roll, save or modifier (Misty Step, Dimension Door, Feather Fall, Knock, Teleport, Identify, Fly, Darkness, Wall of Force): the tool spends its slot or listed uses, its action, Bonus Action or Reaction and the turn's one slot, and refuses a spell another tool casts. An SRD spell that needs Concentration is cast at its own level when none is given (a lower slot is refused) and the caster's concentration on it is recorded, ending an earlier one (Bestow Curse at level 5 and Major Image at level 4 need none); what the spell does is yours to narrate. Never cast such a spell without it. " +
  "Dispel Magic (spell, target, level for a higher slot) ends every ongoing spell on the target of the slot's level or lower, and for each higher one rolls the caster's ability check (ability) against DC 10 + that spell's level: never decide what it ends yourself. A spell that is on no creature (a wall) you then end with end. " +
  "Search or Study with skill rolls the action's check too, as does Utilize with feature: \"Fast Hands\" and Sleight of Hand: never roll it yourself. Influence's check is the check tool's (influence). " +
  "Call it for every such action, so the turn's economy stays true. " + TURN_COSTS + "An {error} changed nothing.";

const ROLL =
  "Roll dice that no other tool rolls: a table's die (Confusion's d10, Blink's d6, Prismatic Spray's d8) or any other the rules ask for. Never roll one " +
  "yourself; use the right tool instead when one covers the roll (attack, save, check, damage, heal). An {error} changed nothing.";

const REGAIN =
  "Bring a resource back with a class feature, off a rest: Font of Inspiration, Wild Resurgence, Magical Cunning (with Eldritch Master, every Pact slot), Uncanny Metabolism or Persistent Rage. " +
  "The tool checks and spends what it costs; never edit uses, slots or points yourself. An {error} changed nothing.";

const INITIATIVE =
  "In a fight already going (a turn is tracked) it adds to the order and never restarts it: the creatures named that are not in the order roll and join it by their totals, the round and the turn in progress stay, and those already in it are not rolled again; with no one new it is refused. A fight ends, and the next is rolled with everyone, round 1: by itself once the creatures of its order still up are all player characters or all not (scenes with a player marker), with newFight: true on your word (the enemies fled or surrendered), or with rest's fightOver: true. No rest is needed between fights. A new fight rolls everyone still up, whoever who names (the result says so). " +
  "Roll Initiative for the fight: each creature's DEX check (Invisible: Advantage, Incapacitated: Disadvantage). The order becomes the " +
  "scene's, and the turn tool with no actor follows it. What a trait returns on rolling Initiative is the tool's (Superior Inspiration, Perfect Focus, Evergreen Wild Shape). Never roll Initiative yourself. An {error} changed nothing.";

const DAMAGE =
  "Damage with no attack roll and no save: Magic Missile's darts (source and level: the tool knows their dice), Power Word Kill (source, by, one target: 100 HP or fewer dies, else 12d12), a fall (fall: its feet), a trap, a hit's extra damage the attack didn't roll. Rolled once " +
  "and dealt to each creature named (twice for two hits), through its resistances, concentration and death saves. A save's damage goes " +
  "through save, an attack's through attack: a source that names a spell or feature those tools know (Fireball, Divine Spark, a Breath Weapon, Eldritch Blast, a spell attack on its caster's sheet) is refused here, whatever dice are typed; a trap or hazard goes under its own name. " +
  "Magic Missile cast by a creature takes by, with source and no damage: it is the Magic action and spends its slot; against a creature under Sanctuary the tool rolls the caster's WIS save, and the darts on it are lost on a failure. Damage dealt with by ends a Sanctuary on the dealer. A Warding Bond's share to its caster is the tool's. For a leveled spell the tools don't know, give level with by, or nothing is spent for it. Never apply damage yourself. " + TURN_COSTS + "An {error} changed nothing.";

const CONDITION =
  "Put conditions on a creature directly: a hit's Grappled or Prone (Stunning Strike goes through save, which rolls it and spends its Focus Point). Immunities " +
  "count, and an Incapacitating one ends its concentration. A save's conditions go through save. End them with end or a check's ends. " +
  "An {error} changed nothing.";

const inspireInput = z.strictObject({ bard: who("The Bard").optional(), target: who("Who gets the die (another creature), or Heroic Inspiration"),
  level: z.number().int().min(1).max(20).optional().describe("The Bard's level, only when its sheet has none: the tool reads the sheet's, and another is refused"), heroic: z.boolean().optional().describe("true: Heroic Inspiration instead (a DM's reward, a Human's Resourceful): no bard") });
const INSPIRE =
  "Bardic Inspiration: give a creature its die (by the Bard's level). Later, a roll's inspired asks to add it if that roll fails: the tool " +
  "rolls it and spends it then. heroic: true gives Heroic Inspiration instead; a roll's heroic rerolls a failed d20 with it. Never roll either " +
  "yourself. Giving a die is the Bard's Bonus Action. With the Bard's uses in the scene the tool spends one (else spend it yourself). " + TURN_COSTS + "An {error} changed nothing.";

const DEATH_SAVE =
  "A dying creature's death save, at the start of its turn (the turn tool says when one is due). 10 or higher succeeds, a natural 1 is two " +
  "failures, a natural 20 brings it back with 1 HP; three successes make it Stable, three failures kill it. Damage at 0 HP adds failures by " +
  "itself. A Champion's Survivor (Defy Death: Advantage, and an 18 or 19 counts as a 20) is the tool's by the trait; strokeOfLuck and fate answer a failure. Never roll or count death saves yourself. An {error} changed nothing.";

const HEAL =
  "Healing or temporary HP: a healing spell or potion by name (the tool knows its dice), a feature it knows by name in source (Second Wind, Divine Spark, Adrenaline Rush, Wholeness of Body, Tireless, Dark One's Blessing: by and no dice, the tool computes them from the sheet), Lay on Hands' amount, or dice for anything else. " +
  "Rolled once for every target; HP never pass the maximum; a dying creature wakes; temporary HP don't stack. With by, Healing Word and a potion take its Bonus Action. " + TURN_COSTS + "Never roll healing yourself. " +
  "Lay on Hands spends what it restores: no more than the target lacks, and nothing for a creature at full Hit Points (refused; a cure alone costs its 5). " +
  "With by, the tool spends the slot, and a listed feature's uses or Lay on Hands' pool (source names the feature); spend the potion, and anything it doesn't track, yourself. For a healing spell the tool doesn't know (dice or amount), give its level with by, or no slot and no action is spent. An {error} changed nothing.";

const SMITE =
  "Divine Smite, Searing Smite or Shining Smite, right after the caster's melee weapon hit: its dice on the creature just hit, doubled when that " +
  "hit was a critical hit (Divine Smite: 1d8 more on a Fiend or an Undead). One a turn, as a Bonus Action. A Warlock's Eldritch Smite (the trait) is no spell: it spends a Pact slot, takes no Bonus Action, has its own once a turn, and adds 1d8 + 1d8 a slot level Force and Prone. The tool spends the caster's slot or listed uses when the scene has them (else spend it yourself). Never roll it by hand. " + TURN_COSTS + "An {error} changed nothing.";

const GRAPPLE =
  "Grapple a creature (an Unarmed Strike's option, one of the Attack action's attacks): it makes a STR or DEX save (its better one) against " +
  "8 + the attacker's STR + Proficiency Bonus, and a failure is Grappled by the attacker (Disadvantage on its attacks on anyone else; it ends " +
  "when the attacker can't act, or the creature escapes: check with ends: \"Grappled\" against the same DC). Never roll it yourself. " + TURN_COSTS + "An {error} changed nothing.";
const SHOVE =
  "Shove a creature (an Unarmed Strike's option, one of the Attack action's attacks): its STR or DEX save against 8 + the attacker's STR + " +
  "Proficiency Bonus, and a failure knocks it Prone (prone: true) or pushes it 5 ft. Never roll it yourself. " + TURN_COSTS + "An {error} changed nothing.";

const REST =
  "A Short or Long Rest for the creatures named (each needs at least 1 HP), never in a fight: on a tracked turn it is refused unless fightOver: true, which ends the turn order. A Short Rest spends the Hit Point Dice you list: each die rolled + " +
  "the CON modifier, at least 1 HP a die. A Long Rest brings back all HP and all Hit Point Dice, ends temporary HP and concentration, and takes a " +
  "level of Exhaustion off. Spell slots in the scene come back (all on a Long Rest, Pact Magic's on a Short Rest too; recover is Arcane Recovery); features listed in uses come back by their kind; others stay yours to restore. The hour (or eight) passes for the whole scene: an effect with less time left ends, a longer one loses that much, concentration of an hour or less ends on a Short Rest and every rester's on a Long Rest, Rage, a readied spell and until-next-turn effects end, and the result names what ended; an effect with no clock stays. Refused while a hit is held. Never roll Hit Point Dice yourself. An {error} changed nothing.";
const HIDE =
  "The Hide action: a DC 15 DEX (Stealth) check, when the creature is out of sight (Heavily Obscured, or behind three-quarters or total cover). A " +
  "success makes it Invisible (Advantage on its attacks, Disadvantage on attacks at it) until its next attack roll or spell, or until it's found: a " +
  "WIS (Perception) check against its Stealth total, then end its \"Hidden\". It takes the turn's action (with cunning: the Bonus Action). Never roll it yourself. " + TURN_COSTS + "An {error} changed nothing.";

const MARK =
  "Hex or Hunter's Mark: put the caster's mark on a creature. Once that creature drops to 0 HP, calling it again moves the mark and spends no slot (Hex: only on a later turn); " +
  "called while the creature is still up, it is a new casting. Hex takes ability: its creature's checks with that ability have Disadvantage. From then on each of the " +
  "caster's attack hits on that creature adds the mark's die by itself (Hunter's Mark's is a d10 with Foe Slayer): never roll it. Casting or moving it is a Bonus Action. Casting it spends the caster's slot or listed uses of it when the scene has them. " + TURN_COSTS + "An {error} changed nothing.";

const statusInput = z.strictObject({ who: z.array(who("A creature to show")).max(40).optional().describe("Only these creatures, each with what its sheet leaves uncounted in full (left out: everyone, briefly)") });
const STATUS =
  "Read the scene's state, changing nothing: the round and order, whose turn it is, whether the turn is tracked and what of it is spent (action, attacks, Bonus Action, the one spell slot), a held hit waiting for react, readied spells, and for each creature its HP, temporary HP, AC, conditions, Exhaustion, death saves, concentration, spell slots, uses and pools, the effects on it and its Reaction. " +
  "It also lists what the tools do not count or check for a creature because its sheet lacks the field (no slots: a casting spends nothing): keep those yourself. Call it when you are unsure of the state instead of guessing or recounting from memory. An {error} changed nothing.";

const helpInput = z.strictObject({
  topic: z.string().min(1).max(40).describe('A tool\'s name ("attack", "save"): its full reference, every rule it applies and every input. Or a topic: "economy" (what a turn has and what each tool counts), "free" (what can pay for a casting instead of a slot), "names" (every spell, feature and item each tool knows by name)'),
  input: z.string().min(1).max(40).optional().describe('With a tool\'s name: only this input\'s reference ("hold")'),
});
const HELP =
  "The reference for the tools: what each computes and applies, every input in full, and every name it knows. The tool descriptions you are sent are short on purpose; the rules detail is here. " +
  "Call it with a tool's name before you use a tool or an input you are unsure of, and when a refusal isn't clear (input narrows it to one input). Topics besides the tools: economy, free, names. It reads nothing and changes nothing. An {error} changed nothing.";
const ECONOMY = TURN_COSTS + "A creature's Attack action has one attack unless its sheet's attacksPerAction gives more (Extra Attack, Multiattack). extraAction: true is Action Surge (once a turn; its action can't be the Magic action). " +
  "legendaryAction: true spends one of a creature's legendary actions at the end of another creature's turn (a beam spell's rays, a dragon's Fiery Rays, are one legendary action: a call each with legendaryAction: true). " +
  "A stat block whose Multiattack can replace one attack with a spell or an action names it in its sheet's swaps: the tool counts it as one of the Attack action's attacks, once a turn, and says so. " +
  "A class feature a tool runs by name (Action Surge, Rage, Reckless Attack, Second Wind, Lay on Hands, Bardic Inspiration, Channel Divinity, Stunning Strike) is refused for a creature whose sheet doesn't have it: its uses entry, the trait, or the class level in levels. Stunning Strike follows a hit. " +
  "free: true pays nothing, and the result says so: only for what the scene doesn't track (an item, an effect paid earlier). A turn is tracked once the turn tool starts it: before that nothing of a turn is counted. The status tool says whose turn it is and what of it is spent. " +
  "Several calls made in one step run one after another, in the order made, each on the scene the one before left: a later call's result already counts the earlier ones (three attacks in a step are attacks 1, 2 and 3). " +
  "A stat block whose Multiattack uses an action or a spell besides its attacks (\"makes two Rotting Fist attacks and uses Dreadful Glare\") names it in its sheet's also: on its turn that use takes no action of its own, once a turn (or as its sheet counts), while the turn's action is the Attack action.";

/** the reference for each tool: [its full description, its input schema with every input's full line] (help's text; brief.ts holds what is sent) */
const FULL = {
  status: [STATUS, statusInput], help: [HELP, helpInput], attack: [ATTACK, attackInput], restore: [RESTORE, restoreInput], roll: [ROLL, rollInput], regain: [REGAIN, regainInput], act: [ACT, actInput],
  react: [REACT, reactInput], mark: [MARK, markInput], font_of_magic: [FONT, fontInput], smite: [SMITE, smiteInput], save: [SAVE, saveInput], effect: [EFFECT, effectInput], end: [END, endInput],
  turn: [TURN, turnInput], death_save: [DEATH_SAVE, deathInput], check: [CHECK, checkInput], inspire: [INSPIRE, inspireInput], initiative: [INITIATIVE, initiativeInput], damage: [DAMAGE, damageInput],
  condition: [CONDITION, conditionInput], heal: [HEAL, healInput], grapple: [GRAPPLE, grappleInput], rest: [REST, restInput], hide: [HIDE, hideInput], wild_shape: [WILD, wildInput], focus: [FOCUS, focusInput],
  shove: [SHOVE, shoveInput],
} as const;
/** each tool's reference text, as the help tool gives it: the full description and the JSON Schema with every input's full line */
export const TOOL_REFERENCE: Record<string, ToolDoc> = Object.fromEntries(Object.entries(FULL).map(([k, [description, schema]]) => [k, { description, schema: z.toJSONSchema(schema) }]));
const TOPICS = { economy: ECONOMY, free: `free, on a call that casts a spell. ${FREE_TEXT}.` };
/** (C30) what to send instead of a key a tool doesn't take, for the mix-ups the real-model playtests saw */
const RESULT = "Those are a result's: send attacker, attack and target (d20 only for a player's own die).";
const TIMED = "For a spell or feature the tool knows, leave them out: the tool sets concentration and how long it lasts itself. A custom effect takes them inside custom (custom.concentration, custom.rounds, custom.bonusAction).";
const HINTS: Record<string, Record<string, string>> = {
  heal: { who: "No who here: the healer is by, the healed are targets." },
  react: { who: "No who here: the held hit's target is the one reacting." },
  effect: { concentration: TIMED, rounds: TIMED, until: TIMED, bonusAction: "For a spell or feature the tool knows, leave it out: the tool takes the action or Bonus Action itself. A custom effect takes it inside custom (custom.bonusAction)." },
  attack: { total: RESULT, hit: RESULT, ac: RESULT, crit: RESULT, damage: RESULT, hp: RESULT, dropped: RESULT, text: RESULT, held: "Leave held out: the tool holds a hit itself (hold is its input)." },
};
const helpLine = (tool: string) => `help with topic "${tool}" explains each input.`;
/** the whole refusal of keys tool (or the object at path in its input) doesn't take */
function notTaken(tool: string, path: string, takes: string[], keys: string[]): string {
  const hints = [...new Set(path ? [] : keys.map((k) => ownRow(HINTS[tool] ?? {}, k)).filter(Boolean))];
  return [`${tool} doesn't take ${keys.map((k) => `"${path ? `${path}.${k}` : k}"`).join(", ")}: nothing was done (an unknown input is never ignored). It takes: ${takes.join(", ")}.`, ...hints, helpLine(tool)].join(" ");
}
/** what is sent for name: the reference schema's shape with brief.ts's lines. (C30) a key it doesn't take is refused in the library's words,
 * which a framework that checks the input itself (the AI SDK) then hands the model */
const sent = <S extends z.ZodType>(name: keyof typeof FULL, schema: S): { description: string; inputSchema: S } =>
  ({ description: BRIEF[name]!.description, inputSchema: slim(schema, BRIEF[name]!.inputs, "", (path, takes, keys) => notTaken(name, path, takes, keys)) });

/** why input isn't tool's: the keys it doesn't take (each such issue carries notTaken's sentence), then anything else the schema refuses */
function refusal(tool: string, e: z.ZodError): string {
  // (two nested objects with the same stray key say the same thing: once each, and one help line at the end)
  const extra = [...new Set(e.issues.filter((i) => i.code === "unrecognized_keys").map((i) => i.message.replace(` ${helpLine(tool)}`, "")))];
  const wrong = e.issues.filter((i) => i.code !== "unrecognized_keys").map((i) => `${i.path.join(".") || "input"}: ${i.message}`);
  return [...extra, wrong.length ? `${tool}'s input is wrong (${wrong.join("; ")}): nothing was done.` : "", helpLine(tool)].filter(Boolean).join(" ");
}

/** (C27) how an {error} starts when a handler threw: a bug in the library, not the model's input. The playtest counts one as a broken rule */
export const INTERNAL_ERROR = "Internal error";

/** the tools, each loading its Scene from getSession(ctx), where ctx is execute's second argument (Mastra's context with requestContext,
 * or the AI SDK's call options: v7's context, v6's experimental_context). An {error} result is never saved. execute parses its input with the
 * (strict) schema itself, so an unknown key is an {error} whether or not the framework validated; a result carries sceneNotes when the scene
 * has a trait that looks misspelled (traits.ts checkScene). (C24) description and inputSchema are the short ones (brief.ts); status and
 * help only read */
export function dndTools<C = unknown>(getSession: (ctx: C) => Session | Promise<Session>) {
  // (C27) one call at a time: a framework runs a model step's tool calls together (the AI SDK does), and each call loads, runs and saves, so
  // without this the last save wins and the others' damage, slots and uses are lost. A call that throws (its store) rejects to its own
  // caller; the next one starts all the same.
  // ponytail: one queue for this instance. An app that shares one instance across scenes serialises them all (make an instance per request
  // or per scene: it is cheap), and two instances or two processes over one stored scene are not covered: the app serialises those, or uses
  // its store's locking. A queue keyed by scene would need the Session to name its scene.
  let last: Promise<unknown> = Promise.resolve();
  const inTurn = <T>(job: () => Promise<T>): Promise<T> => { const mine = last.then(job, job); last = mine.catch(() => undefined); return mine; };
  const bind = <S extends z.ZodType, R>(name: keyof typeof FULL, _reference: string, full: S, run: (input: z.infer<S>, scene: Scene, rng: Rng) => Outcome<R>) => { const { description, inputSchema } = sent(name, full); return {
    description,
    inputSchema,
    execute: (input: z.infer<S>, ctx: C): Promise<(R & { sceneNotes?: string[] }) | { error: string }> => inTurn(async () => {
      const parsed = inputSchema.safeParse(input);
      if (!parsed.success) return { error: refusal(name, parsed.error) };
      const session = await getSession(ctx);
      // (C23b) free as a name: it pays for the casting (freecast.ts), which must consume it; the handler's own free stays unset, so the turn's action is taken
      const data = parsed.data as z.infer<S> & { free?: unknown }, payer = typeof data.free === "string" ? data.free : undefined, loaded = await session.load();
      const session_ = payer ? { ...loaded, freeCast: payer } : loaded;
      // (C27) a handler that throws is the library's bug (or a scene in a shape no handler reads): an {error} that says so, nothing saved
      let out: Outcome<R>;
      try { out = run((payer ? { ...data, free: undefined } : data) as z.infer<S>, session_, session.rng ?? Math.random); }
      catch (e) { return { error: `${INTERNAL_ERROR} in ${name} (a fault in the rules library or in the stored scene's shape, not in this call's inputs): ${e instanceof Error ? e.message : String(e)}. Nothing was done and nothing was saved. Don't retry it as it is, and don't rule it by hand: tell the user.` }; }
      if ("error" in out) return { error: out.error };
      if (out.scene.freeCast) return { error: `free: "${payer}" pays for a spell's casting: this call cast none that takes a slot, so nothing was done. Leave free out.` };
      await session.save(out.scene);
      const notes = checkScene(out.scene);
      return notes.length ? { ...out.result, sceneNotes: notes } : (out.result as R & { sceneNotes?: string[] });
    }),
  }; };
  /** (C24) a tool that only reads: the scene is loaded and never saved */
  const read = <S extends z.ZodType>(name: keyof typeof FULL, full: S, run: (input: z.infer<S>, ctx: C) => { text: string } | { error: string } | Promise<{ text: string } | { error: string }>) => { const { description, inputSchema } = sent(name, full); return {
    description, inputSchema,
    execute: (input: z.infer<S>, ctx: C): Promise<{ text: string } | { error: string }> => inTurn(async () => { // (C27) after the calls before it
      const parsed = inputSchema.safeParse(input);
      return parsed.success ? run(parsed.data, ctx) : { error: refusal(name, parsed.error) };
    }),
  }; };
  return {
    status: read("status", statusInput, async (i, ctx) => { const st = summarize(await (await getSession(ctx)).load(), i.who); return "error" in st ? st : { text: statusText(st, !!i.who?.length) }; }),
    // (C24) the reference, on demand: it loads no scene
    help: read("help", helpInput, (i) => helpText(TOOL_REFERENCE, TOPICS, i.topic, i.input)),
    attack: bind("attack", ATTACK, attackInput, (i, s, rng) => resolveAttack(s, i, rng)),
    restore: bind("restore", RESTORE, restoreInput, (i, s, rng) => resolveRestore(s, i, rng)),
    roll: bind("roll", ROLL, rollInput, (i, s, rng) => resolveRoll(s, i, rng)),
    regain: bind("regain", REGAIN, regainInput, (i, s, rng) => resolveRegain(s, i, rng)),
    act: bind("act", ACT, actInput, (i, s, rng) => nearName("act", i.spell, find(s, i.who)) ?? resolveAct(s, i, rng)),
    react: bind("react", REACT, reactInput, (i, s, rng) => resolveReaction(s, i, rng)),
    mark: bind("mark", MARK, markInput, (i, s, rng) => placeMark(s, { ...i, by: i.caster }, rng)),
    font_of_magic: bind("font_of_magic", FONT, fontInput, (i, s) => resolveFontOfMagic(s, i)),
    smite: bind("smite", SMITE, smiteInput, (i, s, rng) => resolveSmite(s, i, rng)),
    save: bind("save", SAVE, saveInput, (i, s, rng) => nearName("save", i.source, i.by ? find(s, i.by) : undefined) ?? resolveSave(s, i, rng)),
    effect: bind("effect", EFFECT, effectInput, (i, s, rng) => resolveEffect(s, i, rng)),
    end: bind("end", END, endInput, (i, s) => resolveEnd(s, i)),
    turn: bind("turn", TURN, turnInput, (i, s, rng) => nextTurn(s, i.actor, rng, i.skip)),
    death_save: bind("death_save", DEATH_SAVE, deathInput, (i, s, rng) => resolveDeathSave(s, i, rng)),
    check: bind("check", CHECK, checkInput, (i, s, rng) => checkTool(s, i, rng)),
    inspire: bind("inspire", INSPIRE, inspireInput, (i, s) => resolveInspire(s, i)),
    initiative: bind("initiative", INITIATIVE, initiativeInput, (i, s, rng) => resolveInitiative(s, i, rng)),
    damage: bind("damage", DAMAGE, damageInput, (i, s, rng) => nearName("damage", i.source, i.by ? find(s, i.by) : undefined) ?? resolveDamage(s, i, rng)),
    condition: bind("condition", CONDITION, conditionInput, (i, s) => resolveCondition(s, i)),
    heal: bind("heal", HEAL, healInput, (i, s, rng) => resolveHeal(s, i, rng)),
    grapple: bind("grapple", GRAPPLE, grappleInput, (i, s, rng) => resolveGrapple(s, i, rng)),
    rest: bind("rest", REST, restInput, (i, s, rng) => resolveRest(s, i, rng)),
    hide: bind("hide", HIDE, hideInput, (i, s, rng) => resolveHide(s, i, rng)),
    wild_shape: bind("wild_shape", WILD, wildInput, (i, s) => resolveWildShape(s, i)),
    focus: bind("focus", FOCUS, focusInput, (i, s, rng) => resolveFocus(s, i, rng)),
    shove: bind("shove", SHOVE, shoveInput, (i, s, rng) => resolveGrapple(s, { ...i, shove: i.prone ? "prone" : "push" }, rng)),
  };
}
