// The library's own state. Each app maps its storage to and from a Scene (see tools.ts Session).
export type Mode = "normal" | "advantage" | "disadvantage";
/** the mode the model asks for, from circumstances only (the tools add conditions, masteries and effects): both, when it has each */
export type Asked = Mode | "both";
/** cover between the attacker (or the effect's origin) and the target: +2 or +5 to AC and DEX saves */
export type Cover = "half" | "three-quarters";

/** one damage part: its dice (with any numbers: "1d8+3") and its type, lower case ("force") */
export interface Damage { dice: string; type: string }

export type Ability = "str" | "dex" | "con" | "int" | "wis" | "cha";
export type Size = "Tiny" | "Small" | "Medium" | "Large" | "Huge" | "Gargantuan";
/** the 2024 weapon masteries (Nick: the off-hand attack takes no Bonus Action: attack.ts) */
export type Mastery = "Cleave" | "Graze" | "Nick" | "Push" | "Sap" | "Slow" | "Topple" | "Vex";

/** a weapon or spell attack a combatant makes. beams: Eldritch Blast's beams at the caster's level (each its own attack call).
 * mastery: the weapon's, only when the attacker can use it (the Weapon Mastery feature and its chosen weapons).
 * mod: the attack roll's ability modifier, already in the first damage part's dice (Graze deals it, Topple's DC adds it, Cleave's damage drops it).
 * ranged, finesse: the weapon's (Sneak Attack needs one; a smite needs a melee weapon, neither ranged nor a spell) */
export interface Attack { name: string; toHit: number; damage: Damage[]; spell?: boolean; beams?: number; mastery?: Mastery; mod?: number; ranged?: boolean; finesse?: boolean;
  /** the ability the attack uses (a thrown Javelin's STR): Rage's damage is for Strength attacks. Left out: a Finesse weapon uses the higher of STR and DEX, a melee weapon STR, a ranged one DEX */
  ability?: Ability;
  /** a Two-Handed or Versatile weapon held in two hands (Great Weapon Fighting) */
  twoHanded?: boolean;
  /** a hit lowers the target's HP maximum by the damage taken (Life Drain); a damage type: by that type's damage only (a golem's acid) */
  lowersMax?: boolean | string;
  /** the Light property: when set (true or false), the off-hand attack is checked against it */
  light?: boolean;
  /** what a hit does besides its damage, as a stat block's attack says it (riders.ts): the Wolf's Prone, a Crocodile's grapple */
  riders?: Rider[];
  /** "with Advantage if the target doesn't have all its Hit Points" (a shark's Bite) */
  advHurt?: boolean;
  /** a Warlock's pact weapon (Lifedrinker: strikes.ts) */
  pact?: true }
/** (C23b) a stat block's own action that is a saving throw or plain damage, by name, as attacks holds its attack rolls (actions.ts): the
 * save and damage tools read it by source and by, and typed numbers that differ are refused. ability and dc: the save (neither: the damage
 * lands unsaved, a Fire Aura); half: false when a success takes none; conditions with repeat, rounds, until, hurtEnds and escape as the save
 * tool's; then: what a failed repeat save turns the conditions into (a Sleep Breath's Unconscious); size: only a creature of this size or
 * smaller; needs: a condition the target must have (a Trample's Prone); passive: it works while its creature can't act or is dead (a Death
 * Burst, an aura); each: damage a creature that failed takes at the start of each of this creature's turns while the failure's conditions
 * hold (a Swallow's acid); touch: a creature that hits this one with a melee attack roll takes the damage (Heated Body) */
export interface StatAction { name: string; ability?: Ability; dc?: number; damage?: Damage[]; half?: false; conditions?: string[]; repeat?: true; rounds?: number; until?: "start" | "end";
  hurtEnds?: true; escape?: number; then?: string[]; magical?: true; size?: Size; needs?: string; passive?: true; each?: Damage; touch?: true;
  /** (C26) it happens when its creature dies ("Death Burst. The mephit explodes when it dies"): only at 0 Hit Points or dead, and once. An
   * action named Death Burst or Death Throes is one without the flag */
  death?: true }

/** one sentence of a stat block's attack after its damage. conditions: what the hit gives the target (Grappled with escape: held by the
 * attacker); size: only a creature of this size or smaller (one with no size in the scene passes); save: the target saves first, and only a
 * failure takes the rider; until: the conditions last to the start or end of the attacker's next turn, or the end of the target's next turn
 * ("targetEnd"), else until ended; charge: only when the attacker moved this many feet straight toward the target right before the hit (the
 * attack call's charged: true); damage: extra damage with it (a charge's); dice: the attack's first damage part rolls these instead (on a charge,
 * or with bloodied: against a target at half its Hit Points or fewer) */
export interface Rider { conditions?: string[]; size?: Size; save?: { ability: Ability; dc: number }; escape?: number; until?: "start" | "end" | "targetEnd";
  charge?: number; damage?: Damage[]; dice?: string; bloodied?: true }

export interface Combatant {
  id: string;
  name: string;
  ac: number;
  /** it wears armor (Mage Armor refuses it); shield: the bonus of the Shield it holds, already in ac (Mage Armor keeps it) */
  armor?: true;
  shield?: number;
  hp: number;
  maxHp: number;
  tempHp?: number;
  conditions?: string[];
  resist?: string[];
  vuln?: string[];
  /** damage types and conditions ("prone"), as a 2024 stat block's Immunities line lists them */
  immune?: string[];
  attacks?: Attack[];
  /** Proficiency Bonus (Topple's DC) */
  prof?: number;
  /** saving throw bonuses, each ability's whether proficient or not (Topple skips a creature with no con) */
  saves?: Partial<Record<Ability, number>>;
  size?: Size;
  /** at 0 HP and making death saves (a PC, an ally): it can still be attacked. The library counts its death saves when deathSaves is set,
   * else the app does */
  dying?: boolean;
  /** set (even to 0 and 0): it makes death saves (death.ts) instead of dying at 0 HP, and this is its tally */
  deathSaves?: { success: number; fail: number };
  /** at 0 HP after three death save successes: no more death saves until damage */
  stable?: true;
  /** dead by the rules the library keeps (three death save failures, massive damage, Exhaustion 6) */
  dead?: true;
  /** the skills it's proficient in, by name, any case, with their check bonus (Expertise included): "Athletics": 5. Any other skill rolls its
   * ability's check (checks) */
  skills?: Record<string, number>;
  /** the six ability modifiers, plain (C28: Jack of All Trades not included; the check tool adds it). Read as such by more than checks: a
   * spellcasting modifier without spellMod (sheet.ts), Initiative's DEX, Aura of Protection's CHA, Bardic Inspiration's uses, Mage Armor's DEX,
   * a Hit Point Die's CON, and the DCs built on one (an Unarmed Strike's, a thrown flask's) */
  checks?: Partial<Record<Ability, number>>;
  /** its Initiative bonus, when it isn't checks.dex (Alert) */
  initiative?: number;
  /** a Bardic Inspiration die it holds ("1d8"): spent on a failed D20 Test it asks to add it to (inspiration.ts) */
  inspiration?: string;
  /** it has Heroic Inspiration: spent rerolling a failed d20 it asks to reroll (inspiration.ts heroic) */
  heroic?: true;
  /** weapon attacks per Attack action (Extra Attack, a Multiattack's), counted on a tracked turn (turn.attacks): one when unset */
  attacksPerAction?: number;
  /** its reaction is spent this round (an opportunity attack, Shield, Uncanny Dodge); back at the start of its turn */
  reacted?: true;
  /** legendary actions a round, and how many it has spent since its turn started */
  legendaryActions?: number;
  legendarySpent?: number;
  /** whose turn its last legendary action followed (one after each other creature's turn) */
  legendaryTurn?: string;
  /** its Recharge abilities by name ("Fire Breath"): min, the lowest d6 that brings it back (Recharge 5-6: 5); spent, used and not yet back */
  recharge?: { name: string; min: number; spent?: true; /** (C27) the spells this part casts, by name (a Vampire's Charm: ["Charm Person"]): it pays for their casting, with no slot */ casts?: string[]; /** (C27 review) how long those spells last when its stat block says ("the duration is 24 hours": 14400), in rounds */ rounds?: number; /** (C27) with casts: it casts them as a Bonus Action */ bonus?: true; /** it replaces one attack of the Attack action (a dragon's Sleep Breath) */ replaces?: true }[];
  /** Exhaustion's level: -2 per level on its d20 Tests */
  exhaustion?: number;
  /** Sneak Attack's dice ("3d6"), a Rogue's */
  sneak?: string;
  /** creature type, lower case ("undead"): Divine Smite's extra die on a fiend or an undead */
  type?: string;
  /** the features and stat block traits the rules here read, by name, any case: "Evasion", "Danger Sense", "Magic Resistance" */
  traits?: string[];
  /** Legendary Resistance's uses left: each turns a failed save into a success */
  legendary?: number;
  /** the spell it concentrates on (lasting.ts): damage calls for a CON save to keep it */
  concentrating?: string;
  /** the slot level a concentration spell was cast with, when attack or save cast it: its later calls are at that level. It counts only while
   * concentrating names that spell (castAt, spells.ts), so a stale one means nothing */
  concentratingAt?: { spell: string; level: number; /** the damage type its caster chose (Spirit Guardians) */ type?: string };
  /** extra damage on a weapon hit, once a turn each (Colossus Slayer: hurtOnly, the target is missing HP); doubled on a critical hit */
  onceDice?: { name: string; dice: string; type?: string; hurtOnly?: boolean }[];
  /** a player character: once any creature has this, a d20 from the model is taken only for one that does (the tool rolls the rest's dice) */
  player?: boolean;
  /** HP maximum lost to Harm until a Long Rest or Greater Restoration */
  maxHpLoss?: number;
  /** wearing armor it lacks training with: Disadvantage on STR and DEX D20 Tests, no spells */
  untrained?: boolean;
  /** healed by Prayer of Healing since its last Long Rest (heal.ts) */
  prayed?: true;
  /** the Metamagic that lasts as long as that concentration does: Extended (Advantage on the saves to keep it), Heightened's target (an id:
   * Disadvantage on the running spell's later saves). Read only while it concentrates on spell */
  concMeta?: { spell: string; extended?: true; heightened?: string };
  /** the most Legendary Resistance and Indomitable it has held at a use (the library records them): a Long Rest restores them */
  legendaryMax?: number;
  indomitableMax?: number;
  /** its character level (a monster: none): a cantrip's dice (spells.ts), Eldritch Blast's beams when its attack leaves them out */
  level?: number;
  /** its Challenge Rating (a monster's; 1/2 is 0.5): the limit on the form Polymorph or True Polymorph gives it, and Shapechange gives itself
   * (a creature with none goes by its level) (forms.ts) */
  cr?: number;
  /** its Hit Point Dice by size (a multiclass character has several): die, the sides (8: d8); left of max (rest.ts) */
  hitDice?: { die: number; left: number; max: number }[];
  /** Indomitable's uses left (a Fighter's: a failed save rerolled with its level added) */
  indomitable?: number;
  /** Relentless Rage's uses since its last rest: each raises the next one's DC by 5 */
  relentless?: number;
  /** Regeneration: hp at the start of each of its turns; stop: damage types that switch it off on its next turn (a Troll's acid and fire);
   * zero: it works at 0 HP, and the creature dies only when it starts its turn at 0 HP and doesn't regenerate (else it needs 1 HP) */
  regenerate?: { hp: number; stop?: string[]; zero?: true };
  /** Regeneration is off on its next turn (it took a stop type's damage) */
  regenOff?: true;
  /** a Sorcerer's Sorcery Points, and the Metamagic options it knows, by name, any case ("Empowered", "Heightened Spell") (metamagic.ts) */
  sorcery?: { left: number; max: number };
  metamagic?: string[];
  /** a Monk's Focus Points: all back on a Short or Long Rest (focus.ts) */
  focus?: { left: number; max: number };
  /** limited uses by feature, ability or spell name (a pool's left is its points); back: when they return (uses.ts). Only those listed are tracked */
  uses?: { name: string; left: number; max: number; back?: "short" | "long" | "short-one"; /** a spell's uses: the level they cast it at (its lowest when unset) */ level?: number; /** (C26) the spells this entry casts with no slot, by name (a Wand of Fireballs: ["Fireball"]): a call's free naming it pays for these only */ casts?: string[]; /** it replaces one attack of the Attack action (a Breath Weapon), not the whole action */ replaces?: true; /** (C27) a spell's uses: this creature casts it as a Bonus Action */ bonus?: true; /** the feature is its true form's: a spell's form replaced the stat block that has it (forms.ts), so it can't be used */ away?: true }[];
  /** abilities of its uses paid as an attack or a save whose other half may still come (uses.ts spendHalf); cleared at every turn start */
  halves?: { name: string; from: "attack" | "save" }[];
  /** its spell slots by level (pact: Pact Magic's, back on a Short Rest): when set, casting spends them (slots.ts) */
  slots?: { level: number; left: number; max: number; pact?: true }[];
  /** a Wizard's Arcane Recovery: its Wizard level; used, until its next Long Rest (rest.ts) */
  arcane?: { level: number; used?: true };
  /** a Druid's Wild Shape: level, its Druid level; left, its uses left (2, 3 from level 6, 4 from 17; a Short Rest gives one back, a Long Rest all) */
  wild?: { level: number; left: number };
  /** ability scores, set only where a rule reads one (checks holds the modifiers): str for Indomitable Might, str or dex (the one the feat
   * raised) for the Boon of Irresistible Offense's Overwhelming Strike */
  scores?: Partial<Record<Ability, number>>;
  /** its spell save DC and spellcasting ability modifier, as its sheet has them (8 + the modifier + Proficiency Bonus; the modifier): when set, a
   * spell it casts uses them whatever the call says (sheet.ts). spellAbility: its spellcasting ability (Dispel Magic's check; the modifier is
   * checks' for it when spellMod is unset) */
  spellDc?: number;
  spellMod?: number;
  spellAbility?: Ability;
  /** a Dragonborn's Draconic Ancestry damage type, lower case ("fire"): its Breath Weapon's (fixed.ts) */
  breath?: string;
  /** Boon of Combat Prowess: Peerless Aim is used until the start of its next turn (an attack off its turn can use it, so it isn't the Turn's) */
  prowess?: true;
  /** (C23b) its stat block's save and damage actions (StatAction: actions.ts) */
  actions?: StatAction[];
  /** (C23b) its class levels by class name, lower case ({ fighter: 2, wizard: 5 }): a class feature reads its own class's (sheet.ts
   * classLevel), and level, the character's, when its class isn't listed */
  levels?: Record<string, number>;
  /** (C23b) the spells it casts at their lowest level with no slot, by name (Spell Mastery's, a stat block's At Will list): slots.ts */
  atWill?: string[];
  /** (C25) the level its stat block casts a spell at when that isn't the spell's lowest ("Scorching Ray (level 3 version)"), by the spell's
   * name in lower case: the level of a call that gives none, and the level an At Will spell costs no slot at */
  versions?: Record<string, number>;
  /** (C25) what its Multiattack lets it use in place of one attack, by name: a spell ("It can replace one attack with a use of Spellcasting to
   * cast Scorching Ray"), a stat action, or "Spellcasting" for any spell. One swap a turn, counted as one of the Attack action's attacks; an
   * entry as { name, attacks: 2 } takes two, and { name, any: true } may replace every attack (economy.ts) */
  swaps?: (string | { name: string; /** the attacks it takes the place of ("replace two attacks with a use of Sleep Breath": 2) */ attacks?: number; /** "replace any attack": no one-a-turn limit (a Guardian Naga's Poisonous Spittle) */ any?: true })[];
  /** (C27) what its Multiattack uses besides its attacks, by name ("makes two Rotting Fist attacks and uses Dreadful Glare": ["Dreadful
   * Glare"]): a stat action, a spell, "Spellcasting" for any spell, a uses or recharge entry. On its own turn it takes no action of its own while
   * the turn's action is the Attack action. Several names are a choice ("uses Fling, Lightning Strike, or Swallow"): one of them a turn, or
   * alsoTimes of them ("uses Antennae twice": 2). Never an attack roll: that counts in attacksPerAction (economy.ts) */
  also?: string[]; alsoTimes?: number;
  /** (C23b) Elemental Affinity's damage type, lower case (a Draconic Sorcerer's) */
  affinity?: string;
  /** (C23b) the once-a-Long-Rest traits it has used, by name (Relentless Endurance, Divine Intervention with no uses entry): a Long Rest clears it */
  spent?: string[];
}

/** Hex or Hunter's Mark: by and on are combatant ids */
export interface Mark { /** the slot it was cast with, when above level 1 (Dispel Magic reads it) */ level?: number; spell: string; by: string; on: string; die: string; type: string; /** Hex: the ability whose checks on makes with Disadvantage */ ability?: Ability }

/** a mastery's lasting effect: by put it on on (ids). left: how many of by's turn starts it outlasts (Vex 1: to the end of by's next turn;
 * Sap and Slow 0: to its start) */
export interface Effect { mastery: "Vex" | "Sap" | "Slow"; by: string; on: string; left: number; /** a Vex that is Studied Attacks' */ studied?: true }

/** a lasting effect's changes to its bearer's rolls and defenses: attack, save: dice on its attack rolls and saves ("+1d4", "-1d4"); damage: on its
 * weapon hits (type: the weapon's when unset; melee: melee weapon attacks only); ac: added to its AC; acMin: its AC at least; base: a base AC before its DEX modifier (checks.dex; baseDex when it has none) and its shield, used while higher than its own, the bonuses adding to it (Mage Armor); against: on attack
 * rolls against it; advSaves: Advantage on those saves; advMelee: Advantage on its melee weapon attack rolls; resist: damage types it resists
 * ("all": every damage, untyped too: Warding Bond); immune: conditions it can't have */
export interface Mods {
  /** a number added to an attack roll on the bearer (Sundering Blow); Advantage on its spell attacks (Innate Sorcery) */
  plus?: number; advSpell?: true;
  attack?: string; save?: string; damage?: { dice: string; type?: string; melee?: true; /** weapons only: not an Unarmed Strike or a Beast form's attacks */ weapon?: true; /** attacks using Strength (Rage) */ strength?: true;
    /** (C28) on any attack, a spell attack's too, of the attack's strikeType when it is one of these (Conjure Minor Elementals) */ choose?: string[] };
  /** Haste: one more action each turn (one attack, Hide, ...) and lethargy when it ends; Faerie Fire's glow: nothing from the Invisible condition */
  haste?: true; noInvisible?: true; /** it sees the Invisible; Disadvantage on those saves and checks; its weapon damage falls by this die (Reduce) */ seesInvisible?: true; disSaves?: Ability[]; disChecks?: Ability[]; shrink?: string; /** (C26) every damage roll of its own falls by this die (Ray of Enfeeblement) */ weaken?: string; /** Disadvantage on all its D20 Tests (Resurrection's toll on its caster) */ d20dis?: true; ac?: number; acMin?: number; base?: number; baseDex?: number;
  against?: "advantage" | "disadvantage"; advSaves?: Ability[]; advMelee?: true; resist?: string[]; immune?: string[];
  /** check: dice on its ability checks (with skill: that skill's only: Guidance); advChecks: Advantage on those abilities' checks */
  check?: { dice: string; skill?: string }; advChecks?: Ability[];
  /** against applies only to attackers of these creature types (Protection from Evil and Good) */
  foes?: string[];
  /** Advantage or Disadvantage on its own attack rolls (Vicious Mockery's) */
  own?: "advantage" | "disadvantage";
  /** a number on its saves by ability (Slow: DEX -2) */
  saves?: Partial<Record<Ability, number>>;
  /** a number on all its saving throws, death saves included (Aura of Protection) */
  saveAll?: number;
  /** (C23b) attack applies only to attack rolls with the attack of this name (Sacred Weapon) */
  with?: string;
  /** (C23a) Advantage on saves against these conditions (Protection from Poison); any healing it receives is the dice's maximum (Beacon of Hope) */
  advVs?: string[]; maxHeal?: true;
}

export type Bar = "action" | "bonus" | "reaction";

/** a spell's or feature's lasting effect: by (its caster or user) put it on on (ids). conc: it ends with by's concentration. conditions: the ones
 * it gave on, which go when it ends. repeat: on saves again at the end of each of its turns (damage: and each time it takes damage, with
 * Advantage), a success ending it on on. left: as Effect's, counted on by's turn starts; unset: until something ends it. lapse: its mods don't
 * apply while on can't act ("acts"), nor while it can't move either ("moves": Grappled, Restrained). attackEnds: it ends once on makes an attack
 * roll (Invisibility). noSpells: on can't cast or concentrate (Rage). temp: temporary HP on gains at the start of each of its turns (Heroism);
 * tick: damage it takes at the start of each of its turns (Searing Smite), before a repeat save made then (repeat.start). endOf: it ends at the end of
 * by's turn once left is below 0 (until the end of by's next turn), not at a turn's start */
export interface Lasting {
  name: string; by: string; on: string; conc?: true; mods?: Mods; conditions?: string[];
  /** (C28) conditions this effect's immunity suppresses (Calm Emotions, an aura): off the bearer while it lasts, back when it ends if their
   * source still holds them (another effect lists them) or they had none (plain) */
  suppressed?: { name: string; plain?: true }[]; repeat?: { ability: Ability; dc: number; damage?: true; start?: true; /** a spell's or another magical effect's save (Magic Resistance); Heightened Spell's target: Disadvantage */ magic?: true; dis?: true;
    /** (C23a) hurt: a failed repeat deals this (Phantasmal Killer); tally: the repeats stop at need successes (it ends) or need failures (its conditions become then, or it stays with no more saves); hurtOnly: repeated only when it takes damage, not at its turn's end; plain: that one has no Advantage (Dominate Person) */
    hurt?: { dice: string; type: string }; tally?: { need: number; wins: number; fails: number; then?: string[] }; hurtOnly?: true; plain?: true };
  left?: number; lapse?: "acts" | "moves" | "out"; attackEnds?: true; noSpells?: true; temp?: number; tick?: { dice: string; type: string; /** (C23b) dealt at the start of each of by's turns, not its bearer's (a Swallow's acid) */ by?: true; /** dealt once, when the effect ends at the end of its bearer's turn (Acid Arrow's later acid: later.ts), not at each turn's start */ end?: true }; endOf?: true;
  /** a grapple's escape DC (checks.ts) */
  escape?: number;
  /** (C25) what its bearer's turn says at its start ({who}: the bearer), and the conditions that turn gives it (Command's Grovel: Prone) */
  told?: string; gives?: string[];
  /** (C30) what its bearer can't take (economy.ts barredBy): Command's Halt on the turn it is told for, Confusion's Bonus Actions and Reactions
   * for as long as it lasts, with "action" on a turn whose d10 was 1 to 6 */
  bars?: Bar[];
  /** (C23b) Suffocating: the bearer gains 1 Exhaustion level at the end of each of its turns; the count so far, taken off when it ends */
  choke?: number;
  /** it lasts until its bearer finishes a Long Rest (Resurrection's toll) */
  untilRest?: true;
  /** Help: its maker doesn't benefit from it; helpCheck: the helped creature's next check with this skill ("": any) has Advantage */
  allyOnly?: true;
  helpCheck?: string;
  /** damage of this type taken by the bearer falls by this die, once a turn (the Resistance cantrip) */
  reduce?: { dice: string; type: string };
  /** a penalty to D20 Tests that a Long Rest lowers by 1 (Raise Dead's -4): the effect's mods say it */
  penalty?: number;
  /** its HP maximum bonus (Aid): the bearer's maximum and current HP rose by it, and fall when it ends */
  maxHp?: number;
  /** HP the bearer regains at the start of each of its turns (Regenerate: 1) */
  mend?: number;
  /** (C23a) mend only at 0 HP (Aura of Life); each: a die its bearer rolls every turn (spells-more.ts turnRolls: Confusion's d10 at the start, Blink's d6 at the end); budget: the damage its spell can still deal before it ends (Guardian of Faith) */
  at0?: true; each?: "confusion" | "blink"; budget?: number;
  /** drops the bearer to 1 HP instead of 0, once, and ends (Death Ward) */
  ward?: true;
  /** a melee attacker within 5 ft who hits the bearer takes this (Fire Shield) */
  retaliate?: { dice: string; type: string };
  /** when it ends the bearer is Incapacitated until the end of its next turn (Haste) */
  lethargy?: true;
  /** a Rage's clock: fresh on the turn it began; left: turns of its bearer it can still be extended for (10 minutes) */
  rage?: { fresh?: true; left: number };
  /** it ends when on takes damage (Turn Undead) */
  hurtEnds?: true;
  /** (C26 review) it lasts only while a sibling effect does (the same name on the same creature, without this flag): Spider's Sting's
   * Unconscious "while Poisoned in this way" */
  tied?: true;
  /** it's spent by on's next attack roll ("attack": Vicious Mockery) or by the next attack roll against on ("against": Guiding Bolt) */
  next?: "attack" | "against" | "save";
  /** it lasts no longer than the turn it was made on (Steady Aim) */
  thisTurn?: true;
  /** on can't regain HP (Chill Touch); on can't make Opportunity Attacks (Shocking Grasp) */
  noHeal?: true; noOA?: true;
  /** on can't take reactions at all (Slow) */
  noReact?: true;
  /** a failed repeat save turns its conditions into these and ends its repeat saves (Sleep: Incapacitated, then Unconscious) */
  then?: string[];
  /** a form: what on had before the form's statistics replaced them; they come back when it ends. Wild Shape's (wildshape.ts): seven keys. A
   * spell's (form set; forms.ts): every key that isn't the creature's own state (FormKept) */
  was?: Partial<Combatant>;
  /** a spell's form (Polymorph, Animal Shapes, Shapechange, True Polymorph): the form's name. Set: was holds the whole stat block */
  form?: string;
  /** it ends once its bearer has no temporary HP left (Polymorph) */
  tempEnds?: true;
  /** a spell's area holds it (Web, Entangle): the caster keeps concentrating with no one in it */
  area?: true;
  /** Mirror Image's duplicates left (wards.ts): a hit rolls a d6 for each */
  images?: number;
  /** Sanctuary's save DC (wards.ts): a creature that targets on with an attack roll or a damaging spell makes a WIS save against it first */
  sanctuary?: number;
  /** a spell's effect: the slot level it was cast with (0: a cantrip), kept when it is above the spell's lowest or the tables don't know the
   * spell. Dispel Magic reads it (cast.ts), else the table's lowest level for the name */
  level?: number;
  /** covered in oil (a thrown Oil flask): the next Fire damage its bearer takes deals 5 more, and it ends (later.ts) */
  oil?: true;
  /** a spell cast with the Ready action and held by its caster's concentration (ready.ts): the slot level it was cast with; keep: the spell is
   * itself a concentration spell of the save or attack tables, so its release goes on under the same concentration */
  held?: { level: number; keep?: true; /** a spell made as an attack and a save (Ice Knife): "both" halves still held, else the half released: the other one comes free */ half?: "both" | "attack" | "save" };
}

/** the current turn: whose it is; tracked: the app started it (startTurn), so an attack by anyone else is off-turn; the beams of each beam
 * attack used in it; Cleave's extra attack (after hits on from, with attack) or "used"; sneak: who used Sneak Attack in it (an opportunity
 * attack's counts on this turn); smite: the actor's smite (a Bonus Action); lastHit: the actor's last attack, when it was a melee weapon hit, and
 * what it dealt (a smite is that hit's damage too: one concentration save for both); conc: the target's concentration save on it (total: its roll;
 * none: Legendary Resistance kept it) */
export interface Turn {
  actor: string; tracked?: true; beams?: Record<string, number>; cleave?: { from: string[]; attack: string } | "used";
  sneak?: string[]; smite?: true; lastHit?: { great?: true; by: string; on: string; crit: boolean; dealt: number; conc?: { total?: number }; /** the hit knocked its target out: a smite after it does too */ knockOut?: boolean };
  /** the actor's Attack-action attacks this turn, the Attack actions it has taken (Action Surge: 2), its off-hand attack (attacksPerAction set) */
  attacks?: number; actions?: number; offhand?: true;
  /** (C27) how many times the actor's Multiattack has used what it uses besides its attacks (Combatant.also), and the last one's name */
  also?: number; alsoWhat?: string;
  /** (C25) what the actor used in place of one attack this turn (Combatant.swaps); text: its sentence for the result, said once */
  swapped?: { name: string; text: string; said?: true };
  /** (C25) a legendary action's beam spell after this turn (a dragon's Fiery Rays): the rays the one action has left */
  rays?: { by: string; name: string; left: number; of: number; level?: number };
  /** a beam attack's beams this turn, set by its first (Scorching Ray at its slot: later rays needn't repeat level) */
  beamsOf?: Record<string, number>;
  /** the actor's death save is made this turn */
  deathSave?: true;
  /** what took the actor's Bonus Action this turn (tracked turns: economy.ts) */
  bonus?: string;
  /** Flurry of Blows' Unarmed Strikes still to make this turn (focus.ts) */
  flurry?: number;
  /** the actor's Stunning Strike is made this turn */
  stunned?: true;
  /** Haste's extra action used this turn; the actor made an attack roll, forced a save or extended its Rage (Rage's clock) */
  hasted?: true;
  /** the actor has taken the Disengage action: no Opportunity Attacks on it for the rest of the turn */
  disengaged?: true;
  /** once-a-turn features used: Brutal Strike, Horde Breaker, Eldritch Smite, Wild Resurgence's use; the creatures attacked and the last weapon (Horde Breaker) */
  brutal?: true; horde?: true; eldritch?: true; resurged?: true; swung?: string[]; weapon?: string;
  /** once-a-turn damage reductions used (by creature and effect); the creature the actor's Unarmed Strike last hit; Punch and Grab used */
  warded?: string[];
  unarmed?: string;
  punched?: true;
  /** the attackers who used Savage Attacker this turn; the once-a-turn extra dice used (by id and name) */
  savage?: string[];
  once?: string[];
  engaged?: true;
  /** the creatures dropped to 0 HP on this turn (Hex moves from one only on a later turn) */
  felled?: string[];
  /** the level 1+ spell the actor has cast this turn, and the spell it cast with Quickened Spell (economy.ts: they never share a turn) */
  leveled?: string;
  quickened?: string;
  /** beam attacks cast with Quickened Spell this turn, and those that have had their second casting */
  quickBeams?: string[];
  recast?: string[];
  /** each beam attack's current casting: the Metamagic it carries (Empowered and Seeking once used), Transmuted's damage type */
  beamMeta?: Record<string, { names: string[]; transmute?: string; level?: number }>;
  /** the spell that took the actor's Magic action, its Action Surge used, and the spell that spent the turn's one slot (economy.ts) */
  magic?: string;
  /** another action taken (Hide, Dodge): it shares the turn's one action with the Attack and Magic actions */
  acted?: string;
  surged?: true;
  slot?: string;
  /** half of a spell made as an attack and a save (Ice Knife), waiting for its other half */
  paired?: { name: string; half: "attack" | "save"; by: string; level: number };
  /** the actor attacked with a Light weapon this turn (the off-hand attack follows one) */
  light?: true;
  /** Arcane Apotheosis's free Metamagic option is used this turn (metamagic.ts) */
  apotheosis?: true;
  /** the saves made this turn against an effect a creature saves against only once per turn (Spirit Guardians): "caster:spell:creature" (saves.ts) */
  saved?: string[];
  /** a Chromatic Orb that rolled a pair and can leap (attack.ts): its caster, slot level, the leaps it has left and the creatures it has targeted */
  leap?: { by: string; name: string; level: number; left: number; hit: string[] };
  /** the creature the actor's Unarmed Strike last hit this turn, any strike (Quivering Palm: focus.ts) */
  fist?: string;
  /** (C23b) the creature each Flurry of Blows strike hit, one entry a hit, until Open Hand Technique's effect on it is used (hazards.ts openHand) */
  flurried?: string[];
  /** (C23b) who has hit whom with an attack roll this turn, "attacker:target" (Multiattack Defense) */
  hitters?: string[];
}

/** a hit rolled with hold: its damage parts rolled, not yet applied, waiting for the target's reaction (resolvePending); dice: their roll text */
export interface PendingHit { /** (C23b) a Flurry of Blows strike: Open Hand Technique follows it once it lands */ flurry?: true; /** the attacker charged (a rider's charge) */ charged?: true; /** Peerless Aim made it a hit: a reaction's AC can't turn it into a miss */ prowess?: true; /** Potent Cantrip: how many of parts are the cantrip's own dice, half of which land if it turns into a miss */ potent?: number; /** a melee weapon or Unarmed Strike hit: a smite follows it once it lands */ smitable?: true; /** Great Weapon Fighting's attack: a smite's dice are floored too */ great?: true; /** a Bonus Action's or Flurry's strike: Punch and Grab can't follow it */ outside?: true; /** the attacker chose to knock the target out instead of reducing it to 0 HP */ knockOut?: boolean; /** a melee attack roll (Parry, Fire Shield) */ melee?: boolean; /** the slot level a spell attack was cast with (Acid Arrow's later acid) */ level?: number; /** what an unheld hit would have done once its damage landed, done when react lands this one: the weapon's mastery always; cunning: the Cunning Strikes its Sneak Attack paid for; brutal: Brutal Strike's effects; cleave: it was Cleave's own attack (no mastery, no new offer); off: made off its attacker's turn */ after?: { cunning?: string[]; brutal?: string[]; cleave?: true; off?: true }; /** from within 5 ft (Fire Shield) */ near?: boolean; by: string; on: string; attack: string; d20: number[]; total: number; ac: number; crit: boolean; parts: { type: string; amount: number }[]; dice: string }

/** the Combatant keys that are a creature's own state, not its stat block: a spell's form (forms.ts) leaves them alone and swaps every other */
export type FormKept = "id" | "name" | "hp" | "maxHp" | "tempHp" | "maxHpLoss" | "conditions" | "dying" | "deathSaves" | "stable" | "dead" | "exhaustion" | "concentrating" | "concentratingAt"
  | "concMeta" | "inspiration" | "heroic" | "reacted" | "prowess" | "relentless" | "prayed" | "player" | "level" | "cr" | "hitDice" | "halves" | "levels" | "spent";
/** a stat block a spell's form can take: a Combatant as an app maps a monster, with its Challenge Rating; hp is the form's Hit Points (the
 * temporary HP it gives). An app can pass the object it would put in combatants: its state keys are ignored */
export type Form = Pick<Combatant, "name" | "ac" | "hp"> & { cr: number } & Partial<Omit<Combatant, FormKept>>;

/** order: the initiative order (ids, highest first), round: the current round (the turn tool's next actor and its count); forms: the stat
 * blocks a shape-changing spell can name beyond the SRD Beasts the library holds (a dragon for Shapechange) */
export interface Scene { combatants: Combatant[]; forms?: Form[]; marks?: Mark[]; effects?: Effect[]; lasting?: Lasting[]; turn?: Turn; pending?: PendingHit; order?: string[]; round?: number;
  /** (C27) each creature's Initiative total in this fight, by id: a creature that arrives later is rolled into the order by it (checks.ts) */
  rolled?: Record<string, number>;
  /** (C23b) transient: what the call's free named as paying for its casting (freecast.ts); the casting consumes it, and no saved scene has it */
  freeCast?: string }

/** a handler's answer: the new scene and its result, or why nothing changed */
export type Outcome<R> = { scene: Scene; result: R } | { error: string };
