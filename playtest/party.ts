// The playtest's table: a party that between them uses every opt-in the tools have, and monsters with theirs. Stats are made up for the test.
// Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under
// CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
import type { Attack, Combatant, Scene } from "../src/types.ts";

const hit = (name: string, dice: string, type: string, more: Partial<Attack> = {}): Attack => ({ name, toHit: 7, damage: [{ dice, type }], mod: 4, ...more });
const spell = (name: string, dice: string, type: string, more: Partial<Attack> = {}): Attack => ({ name, toHit: 7, damage: [{ dice, type }], spell: true, ranged: true, ...more });
const saves = { str: 3, dex: 3, con: 3, int: 1, wis: 2, cha: 2 };
const base = (id: string, name: string, more: Partial<Combatant>): Combatant =>
  ({ id, name, ac: 15, hp: 60, maxHp: 60, prof: 4, saves: { ...saves }, checks: { str: 3, dex: 3, con: 2, wis: 1, cha: 3 }, ...more });
const use = (name: string, max: number, back?: "short" | "long" | "short-one") => ({ name, left: max, max, ...(back ? { back } : {}) });
const slots = () => [{ level: 1, left: 4, max: 4 }, { level: 2, left: 3, max: 3 }, { level: 3, left: 3, max: 3 }, { level: 4, left: 1, max: 1 }];

export const table = (): Scene => ({
  combatants: [
    base("fighter", "Brann", { traits: ["Fire's Burn", "Powerful Build", /* (C23b) */ "Improved Critical", "Savage Attacker", "Stone's Endurance", "Great Weapon Fighting", "Two-Weapon Fighting", "Grappler", "Studied Attacks", "Tactical Mind", "Remarkable Athlete", "Tireless", "Horde Breaker", "Survivor", "Indomitable Might", "Boon of Combat Prowess", "Boon of Irresistible Offense"], checks: { str: 4, con: 3 }, scores: { str: 18 }, level: 11, deathSaves: { success: 0, fail: 0 }, attacksPerAction: 3, indomitable: 2, heroic: true,
      hitDice: [{ die: 10, left: 11, max: 11 }], uses: [use("Action Surge", 1, "short"), use("Second Wind", 3, "short-one"), use("Breath Weapon", 3, "long"), use("Giant Ancestry", 4, "long")], breath: "fire", // (C22) a Dragonborn: its Breath Weapon is the save tool's
      attacks: [hit("Unarmed Strike", "1d4+4", "bludgeoning"), hit("Longsword", "1d8+4", "slashing", { mastery: "Sap" }), hit("Dagger", "1d4+4", "piercing", { mastery: "Nick", light: true, finesse: true }),
        hit("Shortsword", "1d6+4", "piercing", { mastery: "Vex", light: true, finesse: true }), hit("Greataxe", "1d12+4", "slashing", { mastery: "Cleave", light: false, twoHanded: true }),
        hit("Maul", "2d6+4", "bludgeoning", { mastery: "Topple" })] }),
    base("rogue", "Vesh", { level: 14, deathSaves: { success: 0, fail: 0 }, attacksPerAction: 1, sneak: "7d6", traits: ["Heroic Warrior", /* (C23b) */ "Cunning Action", "Evasion", "Reliable Talent", "Uncanny Dodge", "Halfling Luck", "Steady Aim", "Precise Hunter", "Dark One's Own Luck", "Elusive", "Supreme Sneak", "Stroke of Luck"],
      uses: [use("Stroke of Luck", 1, "short")], skills: { Stealth: 12 }, attacks: [hit("Rapier", "1d8+4", "piercing", { finesse: true }), hit("Shortbow", "1d6+4", "piercing", { ranged: true, mastery: "Slow" })] }),
    base("wizard", "Orla", { level: 9, spellDc: 15, spellMod: 4, spellAbility: "int", /* (C22) the sheet's spell numbers: a typed DC or modifier is not used */ deathSaves: { success: 0, fail: 0 }, attacksPerAction: 1, slots: slots(), arcane: { level: 9 }, concentrating: undefined,
      traits: ["Sorcery Incarnate", "Potent Cantrip", "Arcane Apotheosis", "Boon of Spell Recall"], sorcery: { left: 9, max: 9 }, metamagic: ["Careful", "Distant", "Empowered", "Extended", "Heightened", "Quickened", "Seeking", "Subtle", "Transmuted", "Twinned"],
      uses: [use("Sorcerous Restoration", 1), use("Shield", 1), use("Innate Sorcery", 2)], hitDice: [{ die: 6, left: 9, max: 9 }],
      attacks: [hit("Sorcerous Burst", "2d8", "fire", { spell: true, ranged: true }), spell("Eldritch Blast", "1d10", "force", { beams: 2 }), spell("Fire Bolt", "1d10", "fire"), spell("Chromatic Orb", "3d8", "thunder"), spell("Acid Arrow", "4d4", "acid"), spell("Starry Wisp", "1d8", "radiant"), /* (C21: Fire Bolt as a level 1 sheet lists it; the tool rolls level 9's 2d10) */ spell("Scorching Ray", "2d6", "fire"),
        spell("Guiding Bolt", "4d6", "radiant"), spell("Ice Knife", "1d10", "piercing"), spell("Chill Touch", "2d10", "necrotic", { ranged: false }),
        spell("Vampiric Touch", "3d6", "necrotic", { ranged: false }), spell("Spiritual Weapon", "1d8+3", "force", { ranged: false }), hit("Staff", "1d6", "bludgeoning")] }),
    base("monk", "Ito", { level: 13, deathSaves: { success: 0, fail: 0 }, attacksPerAction: 2, focus: { left: 13, max: 13 }, traits: ["Open Hand Technique", /* (C23b) */ "Martial Arts", "Deflect Attacks", "Evasion", "Slow Fall", "Uncanny Metabolism", "Disciplined Survivor", "Quivering Palm", "Perfect Focus"],
      uses: [use("Uncanny Metabolism", 1)],
      attacks: [hit("Unarmed Strike", "1d10+4", "bludgeoning"), hit("Spear", "1d6+4", "piercing", { light: true })] }),
    base("druid", "Fen", { onceDice: [{ name: "Colossus Slayer", dice: "1d8", hurtOnly: true }], level: 8, spellDc: 14, spellMod: 3, spellAbility: "wis", deathSaves: { success: 0, fail: 0 }, attacksPerAction: 1, wild: { level: 8, left: 3 }, slots: slots(), size: "Medium", traits: ["Primal Strike", "Natural Recovery", /* (C23b) */ "Evergreen Wild Shape", "Wild Resurgence", "Persistent Rage", "Disciple of Life", "Supreme Healing", "Font of Inspiration"],
      uses: [use("Wild Resurgence", 1), use("Rage", 2), use("Persistent Rage", 1), use("Bardic Inspiration", 2)],
      attacks: [hit("Quarterstaff", "1d6+2", "bludgeoning")] }),
    base("paladin", "Ada", { level: 7, spellDc: 13, wild: { level: 18, left: 4 }, // (a second shape-changer: Beast Spells, and Fen below 18 still barred from spells)
      deathSaves: { success: 0, fail: 0 }, attacksPerAction: 2, slots: slots().slice(0, 2),
      uses: [use("Lay on Hands", 35), use("Channel Divinity", 2, "short-one"), use("Divine Smite", 1), use("Hunter's Mark", 2), use("Rage", 2, "short-one"), use("Bardic Inspiration", 3)],
      traits: ["Radiant Strikes", /* (C25) a feature needs its owner */ "Reckless Attack", "Second Wind", "Tireless", "Adrenaline Rush", "Dark One's Blessing", "Intimidating Presence", "Hurl Through Hell", /* (C23b) */ "Superior Inspiration", "Relentless Rage", "Danger Sense", "Feral Instinct", "Brutal Strike", "Improved Brutal Strike", "Restoring Touch", "Preserve Life", "Peerless Skill", "Relentless Hunter", "Foe Slayer"], attacks: [hit("Warhammer", "1d8+4", "bludgeoning", { mastery: "Push" }), hit("Javelin", "1d6+4", "piercing", { ranged: true, mastery: "Graze" })] }),
    base("goblin", "Goblin", { ac: 13, hp: 40, maxHp: 40, size: "Small", traits: ["Multiattack Defense", "Gnomish Cunning", /* (C23b) */ "Pack Tactics", "Parry", "Shield Wall", "Nimble Escape", "Fey Ancestry", "Cutting Words", "Countercharm", "Eldritch Smite", "Magical Cunning", "Eldritch Master", "Boon of Fate"],
      level: 9, slots: [{ level: 3, left: 2, max: 2, pact: true }], uses: [use("Bardic Inspiration", 3, "short"), use("Magical Cunning", 1), use("Boon of Fate", 1, "short")], attacks: [hit("Scimitar", "1d6+2", "slashing"), hit("Bite", "1d6+2", "piercing", { riders: [{ conditions: ["Grappled", "Restrained"], size: "Medium", escape: 12 }] })] }), // (C22) a Crocodile's rider
    base("troll", "Troll", { cr: 5, ac: 15, hp: 90, maxHp: 90, size: "Large", attacksPerAction: 3, also: ["Frightful Presence"], /* (C27) "makes three Rend attacks and uses Frightful Presence" */ regenerate: { hp: 10, stop: ["acid", "fire"], zero: true }, scores: { int: 7 },
      actions: [{ name: "Frightful Presence", ability: "wis", dc: 14, conditions: ["Frightened"], repeat: true, rounds: 10 }, { name: "Fire Aura", damage: [{ dice: "1d6", type: "fire" }], passive: true }], /* (C23b) a stat block's own actions, by name */ attacks: [hit("Rend", "2d6+4", "slashing")] }),
    base("dragon", "Dragon", { cr: 10, attacksPerAction: 2, ac: 18, hp: 200, maxHp: 200, size: "Huge", legendary: 3, legendaryActions: 3, recharge: [{ name: "Fire Breath", min: 5 }], resist: ["cold"], immune: ["poison", "poisoned"],
      swaps: ["Scorching Ray"], atWill: ["Scorching Ray"], spellMod: 5, // (C25) "It can replace one attack with a use of Spellcasting to cast Scorching Ray", built from prof and spellMod
      traits: ["Magic Resistance"], uses: [use("Gore", 2), use("Wing Buffet", 1)], attacks: [hit("Bite", "2d10+6", "piercing"), hit("Gore", "2d8+6", "piercing", { riders: [{ conditions: ["Prone"], size: "Huge", charge: 20, damage: [{ dice: "2d8", type: "piercing" }] }] })] }), // (C22) a Triceratops's
    base("zombie", "Zombie", { cr: 0.25, ac: 8, hp: 30, maxHp: 30, type: "undead", traits: ["Undead Fortitude"], immune: ["poison"], resist: ["bludgeoning"], vuln: ["radiant"], attacks: [hit("Slam", "1d6+1", "bludgeoning", { lowersMax: true, riders: [{ conditions: ["Poisoned"], save: { ability: "con", dc: 12 }, until: "targetEnd" }] })] }), // (C22) a rider behind a save
  ],
});
