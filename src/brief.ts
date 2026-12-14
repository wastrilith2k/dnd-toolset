// What a model is sent on every request (C24): one short description a tool and one short line an input. The full text (tools.ts: every rule
// detail, every name) is the help tool's, on demand, and the refusals name the fix. A line here says when to use the input and what to put in
// it; anything that only explains what the tool then does is help's. Keep it short: test/c24-help.test.ts pins the total.
// Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under
// CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
import type { z } from "zod";

/** said by every tool that can spend part of a turn (test/docs.test.ts) */
const TURN = "A turn-cost refusal is final: don't work around it.";
const END = "An {error} changed nothing.";
const more = (tool: string) => `More: help "${tool}".`;

const FREE = 'A name pays instead of a slot ("Spell Scroll", "Ritual": help "free"); true: an untracked item. Never a way past a refusal';
const SURGE = "true: Action Surge pays for this action";
const LEGENDARY = "true: one of its legendary actions";
const MODE = "Circumstances only: the tool adds conditions, traits";
const D20 = "A player's own d20 face(s); else the tool rolls";
const FATE = "Whose Boon of Fate answers this roll";
const FATE_PENALTY = "With fate: a penalty on a success instead";
const HEROIC = "true: reroll a failed d20 with Heroic Inspiration";
const INSPIRED = "true: add their Bardic Inspiration die if it fails";
const LUCK = "Stroke of Luck (trait): a failure's d20 becomes 20";
const NOT_SHEET = 'The typed dc or mod is used, not the sheet\'s: an item\'s own, or a second spellcasting ability\'s';
const META = "Metamagic options, by name: the tool spends the points";
const TRANSMUTE = "With Transmuted: the new damage type";
const SLOT = "The slot level (its lowest when left out)";

export const BRIEF: Record<string, { description: string; inputs: Record<string, string> }> = {
  status: {
    description: `Read the scene, changing nothing: whose turn and what of it is spent, a held hit, each creature's HP, AC, conditions, concentration, slots, uses and effects, and what the tools don't count. Call it when unsure: never guess. ${END}`,
    inputs: { who: "Only these creatures, in more detail (left out: everyone)" },
  },
  help: {
    description: `A tool's full reference: every rule it applies, every input, every name it knows. Call it before using a tool or input you are unsure of, or when a refusal isn't clear. ${END}`,
    inputs: { topic: 'A tool\'s name ("save"), or "economy" (a turn\'s costs), "free", "names" (what each tool knows by name)', input: "With a tool: only this input" },
  },
  attack: {
    description: `One attack roll, a weapon's or a spell's (each beam or ray its own call). The tool rolls to hit and, on a hit, rolls and applies the damage with all that the sheets and scene fix: weapon mastery (Vex, Sap, Slow, Topple, Graze, Push, Cleave: cleave: true when offered), Sneak Attack, riders, Savage Attacker, resistances. It holds a hit by itself when the target has a reaction to it (the result says so): then call react. Off the attacker's turn: reaction: true. Never roll, add or apply anything yourself. ${TURN} ${END} ${more("attack")}`,
    inputs: {
      attacker: "Who attacks (name or id)", attack: 'Its name on the attacker\'s sheet ("Rapier", "Fire Bolt"), or "Unarmed Strike"', target: "Who is attacked",
      mode: MODE, d20: D20, cover: "The target's cover", within5: "Only if the default (melee yes, ranged no) is wrong", ally: "true: an ally is within 5 ft of the target (Sneak Attack)",
      reaction: "true: an attack off the attacker's turn (an Opportunity Attack)", cleave: "true: Cleave's extra attack, when offered", offhand: "true: the Light weapon's extra attack", leap: "true: Chromatic Orb's leap, when offered",
      flurry: "true: a Flurry of Blows strike, after focus", martialArts: "true: a Monk's Bonus Action Unarmed Strike", legendaryAction: LEGENDARY, extraAction: SURGE,
      hold: "Leave out. true: hold for any reaction of the target's; false: it declines", knockOut: "true: a melee hit to 0 HP knocks out instead", charged: "true: it moved 20 ft straight at the target first",
      instead: "Who is attacked instead if Sanctuary's save fails", level: "A spell's slot level above its lowest; for one the tool doesn't know give it, or no slot is spent", metamagic: META, transmute: TRANSMUTE, free: FREE,
      strikeType: "The type where a strike gives a choice (Divine Strike, Conjure Minor Elementals)", cunning: "Cunning Strike on this hit's Sneak Attack", cunningAlso: "Improved Cunning Strike: a second option",
      brutal: "Brutal Strike's effects, after Reckless Attack", horde: "Horde Breaker: one more attack, another creature", heroicDamage: "true: Heroic Inspiration rerolls the lowest damage die", inspired: INSPIRED, heroic: HEROIC,
      strokeOfLuck: LUCK, prowess: "Boon of Combat Prowess: a miss becomes a hit", peerless: "Peerless Skill: the attacker's own Bardic die on a miss", fate: FATE, fatePenalty: FATE_PENALTY,
      cuttingWords: "The Bard using Cutting Words against this attack", cutDamage: "With cuttingWords: off the damage, not the roll",
    },
  },
  save: {
    description: `A saving throw for one creature or many: a spell's, a feature's, a stat block action's, thrown gear's, a trap's. For a name the tool knows (nearly every SRD save spell: help "names") give only source, by, targets and level: its ability, DC, dice and conditions are the tool's, and typed ones are refused. Otherwise give ability, dc and what a failure does, and for a leveled spell give level or no slot is spent. The tool rolls the saves and the damage (once), deals half on a success and applies conditions: never roll or halve yourself. ${TURN} ${END} ${more("save")}`,
    inputs: {
      targets: "Every creature that makes this save", source: 'What forces it: "Fireball", "Turn Undead", a stat block action, "the pit trap"', by: "The caster or user: its sheet gives the DC and pays",
      level: "The spell's slot level (a known spell's lowest when left out): a casting by by", ability: "The save's ability; not for a name the tool knows", dc: "The DC; leave out when by's sheet gives it (a spell, a feature)", notSheet: NOT_SHEET,
      damage: "The damage, rolled once; never for a name the tool knows", half: "false: a success takes none (default: half)", conditions: "What a failure gives; never for a name the tool knows", choice: "The caster's pick, for a spell with one (left out: the tool lists them)",
      damageType: "A damage type the caster chooses (Spirit Guardians)", spell: "true: a spell; with by and no level, a cantrip the tool doesn't know", magical: "true: a magical effect that isn't a spell", bonus: "true: an unknown spell cast with a Bonus Action",
      concentration: "true (with by): by concentrates on it, even with nothing to hold on anyone", cast: "true: a new casting of the spell by concentrates on (left out: its later call)", repeat: "true: the save repeats at the end of the target's turns",
      until: "The conditions last to the start or end of by's next turn", rounds: "They last this many rounds (1 minute: 10)", hurtEnds: "true: damage ends them", escape: "A Grappled failure's escape DC", lowersMax: "The damage lowers the HP maximum: true, or the one type that does",
      mode: MODE, cover: "A target's cover (its DEX save)", rolls: "A player's own d20 for their character", countered: "Counterspell: what the countered casting used", legendaryAction: LEGENDARY, extraAction: SURGE, free: FREE,
      metamagic: META, careful: "With Careful: the creatures it protects", transmute: TRANSMUTE, sculpt: "Sculpt Spells: the targets protected", boost: "The caster's feature that adds to a known spell's damage",
      keepLegendary: "Targets that don't spend Legendary Resistance", inspired: "Targets adding their Bardic Inspiration die", heroic: "Targets rerolling with Heroic Inspiration", indomitable: "Fighters rerolling with Indomitable",
      darkLuck: "Targets adding Dark One's Own Luck", survivor: "Targets rerolling with Disciplined Survivor", strokeOfLuck: "Targets using Stroke of Luck", fate: FATE, fatePenalty: FATE_PENALTY, fateOn: "With fate and several targets: whose save",
      countercharm: "The Bard using Countercharm (its Reaction)",
    },
  },
  effect: {
    description: `A spell or feature that lasts on creatures: Bless, Haste, Hold Person, Mage Armor, Rage, Reckless Attack, Dodge, Polymorph (with form). Name it: the tool rolls its saves, records it, keeps the caster's concentration and from then on applies it. Never add these to a roll yourself, and never swap a stat block. Nearly every lasting SRD spell is known by name (Aid, Stoneskin: help "names"); custom is only for a homebrew or item effect. ${TURN} ${END} ${more("effect")}`,
    inputs: {
      caster: "Who casts the spell or uses the feature", name: 'Its name: "Bless", "Rage", "Dodge"; an unknown one is refused with the list', targets: "The creatures it's on (left out: the caster)", level: SLOT,
      dc: "Only when the tool asks (the sheet gives it), or for an unwilling target of Enlarge, Reduce or Polymorph", mod: "The spellcasting modifier, only when the tool asks", notSheet: NOT_SHEET,
      form: "A shape-changing spell's new form, by name only; a list for Animal Shapes", permanent: "True Polymorph after a full hour's concentration", choice: "The caster's pick, for a spell with one (left out: the tool lists them)",
      damageType: "The damage type of an effect against one (Resistance)", skill: "Guidance's skill", weapon: "Sacred or Magic Weapon: the weapon", custom: "Only for an effect the tool doesn't know by name: its numbers",
      "custom.spellLevel": "Its lowest slot level: it is a spell", "custom.rounds": "Rounds it lasts (1 minute: 10)", "custom.attack": 'On attack rolls: "+1d4"', "custom.damage": "On weapon hits",
      "custom.ward": "0 HP leaves 1 HP, once", "custom.retaliate": "A melee attacker who hits takes it", "custom.against": "Attack rolls against it", "custom.own": "Its own attack rolls",
      metamagic: META, careful: "With Careful: the targets it protects", legendaryAction: LEGENDARY, extraAction: SURGE, free: FREE,
    },
  },
  restore: {
    description: `A restoring spell, cast by the tool (slot, action): Spare the Dying, Revivify, Raise Dead, Resurrection, True Resurrection, Lesser or Greater Restoration. Never restore a creature by hand. ${END} ${more("restore")}`,
    inputs: { caster: "Who casts", target: "The creature (a dead one for the raising spells)", spell: "The spell's name", level: SLOT, deadMinutes: "A dead target: minutes since it died", remove: "What a Restoration ends (a condition, Exhaustion, HP maximum)", extraAction: SURGE, free: FREE },
  },
  roll: {
    description: `Roll dice no other tool rolls (a table's die: Confusion's d10). Not when another tool covers the roll. Never roll yourself. ${END}`,
    inputs: { dice: '"1d10", "2d8+3"', reason: "What it is for" },
  },
  regain: {
    description: `Bring a resource back off a rest with a class feature (the trait). The tool checks and spends the cost: never edit uses, slots or points yourself. ${END} ${more("regain")}`,
    inputs: { who: "Who uses it", feature: "The feature", level: "The slot spent (Font of Inspiration, Wild Resurgence)", toSlot: "Wild Resurgence: a Wild Shape use for a level 1 slot" },
  },
  act: {
    description: `An action no other tool takes: Dash, Disengage, Help, Ready (with spell: cast now, released later by its own tool), Search, Study, Utilize, Influence, Magic; a trait's Bonus Action or Reaction; a spell no other tool resolves (Misty Step, Dispel Magic). Call it for each, so the turn's count stays true. ${TURN} ${END} ${more("act")}`,
    inputs: {
      who: "Who acts", action: "An action named above, or Bonus Action or Reaction (with feature or spell)", bonus: "true: as a Bonus Action (Cunning Action, a Bonus Action spell)", feature: "The trait or uses entry that gives the Bonus Action or Reaction",
      spell: "The spell readied (Ready), or one no other tool resolves, cast now", level: "With spell: its slot level (none: a cantrip, unless the tool knows the spell)", target: "Help: the enemy distracted. Dispel Magic: the creature", ally: "Help: the ally whose next check has Advantage",
      skill: "Help: the ally's check. Search, Study: the check the tool rolls", ability: "Dispel Magic: the spellcasting ability, when the tool asks", extraAction: SURGE, legendaryAction: LEGENDARY, free: FREE,
    },
  },
  react: {
    description: `The target's answer to a held hit (attack says when one waits): "none" lands it, or Shield, Uncanny Dodge and the like. The tool works out what gets through: never decide it yourself. ${END} ${more("react")}`,
    inputs: {
      reaction: '"none", "Shield", "Uncanny Dodge", "Deflect Attacks", "Parry", "Stone\'s Endurance", "Superior Hunter\'s Defense", or a trait of the target\'s (with ac, reduce or resist)', ac: "Parry or a trait's reaction: its AC bonus",
      reduce: "A trait's reaction: dice or a number off the damage", resist: "A trait's reaction: Resistance to this damage", redirect: "Deflect Attacks: who the attack is sent at if its damage falls to 0", free: FREE,
    },
  },
  end: {
    description: `End something early: a creature's concentration, an effect or mark on it, or a condition (Prone, when it stands up). Escaping a grapple is check's. ${END}`,
    inputs: { who: "Whose", what: 'Left out: their concentration. Else an effect ("Rage"), a mark ("Hex") or a condition ("Prone")' },
  },
  smite: {
    description: `Divine Smite, Searing Smite, Shining Smite or a Warlock's Eldritch Smite, right after the caster's melee weapon hit. The tool rolls it on the creature just hit and spends the slot or uses. Never roll it by hand. ${TURN} ${END} ${more("smite")}`,
    inputs: { caster: "Who smites", spell: "The smite's name", level: "The slot's level", target: "The creature just hit (the default)", dc: "Searing Smite: leave out unless the tool asks", notSheet: NOT_SHEET, free: FREE },
  },
  turn: {
    description: `Start the next creature's turn, at every turn, one with no attack too. The tool ends the last turn (repeat saves) and starts the new one (effects ending, burns, a death save due); from then the turn's action, Bonus Action and slot are counted. Never roll these yourself. ${END}`,
    inputs: { actor: "Whose turn starts (default: next in order)", skip: "Only if the table passes over those between" },
  },
  check: {
    description: `An ability check: the tool adds the bonus, conditions and effects, and against a dc says success or failure. Also escaping a grapple (ends), stabilizing, a check gear fixes and the Influence action (the DC is then the tool's). Never roll a check yourself. ${TURN} ${END} ${more("check")}`,
    inputs: {
      who: "Who makes the check", ability: "The ability (left out with gear or influence)", skill: 'The skill, if any: "Stealth"', dc: "The DC (left out: the total is the answer)", mode: MODE, d20: D20,
      ends: 'A condition a success ends on them: "Grappled" (escaping), "Restrained"', stabilize: "The dying creature they tend", kit: "With stabilize: a Healer's Kit, no check", gear: 'An item\'s check: "Manacles: Escape", "Lock: Pick"',
      bound: "With a gear bind: the creature tied up", influence: "The Influence action: the creature urged (with skill and attitude)", attitude: "With influence: its attitude", extraAction: SURGE, inspired: INSPIRED, heroic: HEROIC,
      tacticalMind: "Tactical Mind: 1d10 on a failure (give dc)", peerless: "Peerless Skill: the Bard's own die on a failure (give dc)", darkLuck: "Dark One's Own Luck on a failure (give dc)", strokeOfLuck: `${LUCK} (give dc)`, fate: `${FATE} (give dc)`, fatePenalty: FATE_PENALTY,
      cuttingWords: "The Bard using Cutting Words against this check",
    },
  },
  initiative: {
    description: `Roll Initiative for the fight: turn follows the order. In a fight, who names arrivals: they join. Never roll Initiative yourself. ${END}`,
    inputs: { newFight: "true: that fight is over; a new one", who: "Who rolls (left out: everyone still up)", rolls: "A player's own d20 for their character", surprised: "Surprised creatures" },
  },
  damage: {
    description: `Damage with no attack roll and no save: Magic Missile (source, by, level: the dice are the tool's), a fall, a trap, a stat block's unsaved action or a running spell's damage by name. A save's damage is save's, an attack's is attack's. For a leveled spell the tools don't know, give level with by or nothing is spent. Never apply damage yourself. ${TURN} ${END} ${more("damage")}`,
    inputs: {
      targets: "Each creature hit; twice for two hits", damage: "The dice and type (left out for a source the tool knows)", source: 'What deals it: "Magic Missile", "a 30-foot fall", a stat block action', by: "Who deals it (a spell's caster: it pays)",
      level: "A spell's slot level", fall: "A fall's height in feet (no damage given)", shield: "Magic Missile: targets answering with Shield", slowFall: "With fall: targets using Slow Fall", legendaryAction: LEGENDARY, free: FREE, extraAction: SURGE,
    },
  },
  condition: {
    description: `Put conditions on a creature directly (a hit's Grappled or Prone). A save's conditions go through save; end them with end or check's ends. ${END}`,
    inputs: { who: "Who takes them", add: 'The conditions: ["Prone"]', by: "Who holds them (the grappler, the charmer)", until: "With by: to the start or end of by's next turn", escape: "With by and Grappled: the escape DC", source: "What gives them" },
  },
  death_save: {
    description: `A dying creature's death save, at the start of its turn (turn says when one is due). The tool rolls and counts successes and failures. Never roll or count death saves yourself. ${END}`,
    inputs: { who: "The dying creature", d20: D20, mode: MODE, inspired: INSPIRED, heroic: HEROIC, indomitable: "true: Indomitable rerolls a failure", strokeOfLuck: LUCK, fate: FATE, fatePenalty: FATE_PENALTY },
  },
  heal: {
    description: `Healing or temporary HP: a healing spell or potion by name (spell), a feature by name (source), or dice for anything else. Give by, or nothing of the healer's is spent; for a healing spell the tool doesn't know give level too. Never roll healing yourself. ${TURN} ${END} ${more("heal")}`,
    inputs: {
      targets: "Who is healed", by: "Who casts, uses the feature or gives the potion", spell: 'A healing spell or potion by name: "Cure Wounds", "Potion of Healing"', source: 'A feature: "Second Wind", "Lay on Hands"', level: SLOT,
      dice: "Dice, for a healing the tool doesn't know by name", amount: "A fixed amount: Lay on Hands' points", temp: "true: temporary HP", replaceTemp: "true: take the new temporary HP even if fewer", mod: "The spellcasting modifier, when the sheet has none",
      notSheet: NOT_SHEET, cure: "Lay on Hands: conditions ended, 5 points each", split: "Preserve Life, Mass Heal: each target's share", legendaryAction: LEGENDARY, extraAction: SURGE, free: FREE,
    },
  },
  grapple: {
    description: `Grapple a creature: one of the Attack action's attacks. The tool rolls the target's save against the attacker's DC and applies Grappled. Never roll it yourself. ${TURN} ${END}`,
    inputs: { attacker: "Who grapples", target: "Who is grabbed", ability: "The target's pick: STR or DEX (else its better)", d20: D20, mode: MODE, extraAction: SURGE, flurry: "true: a Flurry of Blows strike", martialArts: "true: a Monk's Bonus Action strike", punch: "Grappler: with the Unarmed Strike that just hit" },
  },
  shove: {
    description: `Shove a creature Prone or 5 ft away: one of the Attack action's attacks. The tool rolls the target's save. Never roll it yourself. ${TURN} ${END}`,
    inputs: { attacker: "Who shoves", target: "Who is shoved", prone: "true: Prone; false: pushed 5 ft", ability: "The target's pick: STR or DEX (else its better)", d20: D20, mode: MODE, extraAction: SURGE, flurry: "true: a Flurry of Blows strike", martialArts: "true: a Monk's Bonus Action strike" },
  },
  rest: {
    description: `A Short or Long Rest, never in a fight (fightOver: true ends the turn order first). The tool spends Hit Point Dice, brings back HP, slots and uses, and ends effects it outlasts. Never roll Hit Point Dice yourself. ${END} ${more("rest")}`,
    inputs: { kind: "short or long", who: "Who rests", spend: "A Short Rest's Hit Point Dice, by creature", recover: "Arcane Recovery's slots", fightOver: "true: the fight is over" },
  },
  hide: {
    description: `The Hide action: the tool rolls the DC 15 Stealth check and makes the creature Invisible until it is found or attacks. Never roll it yourself. ${TURN} ${END}`,
    inputs: { who: "Who hides", cunning: "true: as a Bonus Action (Cunning Action, Nimble Escape)", extraAction: SURGE, d20: D20, mode: MODE, inspired: INSPIRED },
  },
  wild_shape: {
    description: `A Druid's Wild Shape (a Bonus Action): the tool checks the Beast against the Druid's level, spends the use and swaps in its statistics. Never swap them yourself. ${TURN} ${END} ${more("wild_shape")}`,
    inputs: { who: "The Druid", beast: 'An SRD Beast: "Wolf"' },
  },
  focus: {
    description: `A Monk's Focus Point features: Flurry of Blows (then attack with flurry: true for each strike), Patient Defense, Step of the Wind, Quivering Palm. Never count the points yourself. ${TURN} ${END} ${more("focus")}`,
    inputs: { who: "The Monk", use: "The feature", target: "Quivering Palm: the creature just hit", spend: "true: Patient Defense or Step of the Wind with a Focus Point" },
  },
  mark: {
    description: `Hex or Hunter's Mark: cast it on a creature, or move it once that creature is at 0 HP (no slot). The tool then adds its die to the caster's hits: never roll it. ${TURN} ${END} ${more("mark")}`,
    inputs: { caster: "Who cast it", spell: '"Hex" or "Hunter\'s Mark"', target: "The creature marked", ability: "Hex: the ability whose checks have Disadvantage", level: SLOT, free: FREE },
  },
  font_of_magic: {
    description: `A Sorcerer's Font of Magic: a slot into Sorcery Points, or points into a slot (a Bonus Action). Never move them yourself. ${TURN} ${END}`,
    inputs: { who: "The Sorcerer", to: "points: a slot becomes points; slot: points become a slot", level: "The slot's level" },
  },
  inspire: {
    description: `Give a Bardic Inspiration die (the Bard's Bonus Action), or Heroic Inspiration (heroic: true). Later a roll's inspired or heroic spends it: never roll either yourself. ${TURN} ${END}`,
    inputs: { bard: "The Bard", target: "Who gets it", level: "The Bard's level, when its sheet has none", heroic: "true: Heroic Inspiration instead (no bard)" },
  },
};

type Node = z.ZodType & { def: { type: string; error?: unknown; shape?: Record<string, z.ZodType>; innerType?: z.ZodType; element?: z.ZodType; options?: z.ZodType[] }; clone(def?: unknown): Node };

/** schema with the same shape and checks and only these descriptions (by input, "custom.rounds" for a nested one): a clone carries no
 * description, so every reference line is dropped and the short one, when there is one, is set. refuse (C30): each object's own words for a key
 * it doesn't take (its error, which JSON Schema doesn't show) */
export function slim<S extends z.ZodType>(schema: S, texts: Record<string, string>, path = "", refuse?: (path: string, takes: string[], keys: string[]) => string): S {
  const s = schema as unknown as Node, d = s.def;
  if (d.type === "optional") return s.clone({ ...d, innerType: slim(d.innerType!, texts, path, refuse) }) as unknown as S;
  const error = refuse && ((i: { code?: string; keys?: unknown }) => (i.code === "unrecognized_keys" ? refuse(path, Object.keys(d.shape!), i.keys as string[]) : undefined));
  const out = d.type === "object" ? s.clone({ ...d, ...(error ? { error } : {}), shape: Object.fromEntries(Object.entries(d.shape!).map(([k, v]) => [k, slim(v, texts, path ? `${path}.${k}` : k, refuse)])) })
    : d.type === "array" ? s.clone({ ...d, element: slim(d.element!, texts, `${path}[]`, refuse) })
    : d.type === "union" ? s.clone({ ...d, options: d.options!.map((o) => slim(o, texts, `${path}|`, refuse)) }) : s.clone(d);
  return (texts[path] ? out.describe(texts[path]!) : out) as unknown as S;
}
