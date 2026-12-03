// The rule paths the gate insists were played, not only offered. Each is seen by what happened in a call that succeeded: what its text reports,
// or what changed between the scene before and after. Never by the input alone: asking for a Surge, a Cleave or an ending proves nothing.
import { slotsLeft } from "./invariants.ts";
import type { Move } from "./moves.ts";
import type { Combatant, Scene, Turn } from "../src/types.ts";

interface Call { tool: string; input: Record<string, unknown>; text: string; before: Scene; after: Scene }
type Seen = (c: Call) => boolean;

const says = (re: RegExp): Seen => (c) => re.test(c.text);
/** the turn's flag or count changed in this call */
const turned = (of: (t: Turn | undefined) => unknown, to: (was: unknown, now: unknown) => boolean): Seen => (c) => to(of(c.before.turn), of(c.after.turn));
const set = (of: (t: Turn | undefined) => unknown): Seen => turned(of, (was, now) => !was && !!now);
const named = (s: Scene, who: unknown): Combatant | undefined => s.combatants.find((x) => x.id === who || x.name === who);
const spentSorcery: Seen = (c) => c.after.combatants.some((x) => (x.sorcery?.left ?? 0) < (named(c.before, x.id)?.sorcery?.left ?? 0));
const metamagic = (tool: string): Seen => (c) => c.tool === tool && !!c.input.metamagic && spentSorcery(c);
const poisoned = (x: Combatant | undefined) => !!x?.conditions?.includes("Poisoned");

export const PATHS: Record<string, Seen> = {
  "off-hand attack": set((t) => t?.offhand),
  "Nick": says(/Nick: part of the Attack action/),
  "Cleave's second attack": turned((t) => t?.cleave, (was, now) => was !== "used" && now === "used"),
  "Flurry strike": turned((t) => t?.flurry, (was, now) => Number(now) < Number(was)),
  "Martial Arts strike": turned((t) => t?.bonus, (was, now) => !was && now === "Martial Arts"),
  "legendary action": says(/Legendary action: \d/),
  "Action Surge": set((t) => t?.surged),
  "beam": says(/Beam [2-9] of/),
  "Sneak Attack": says(/Sneak Attack \d/),
  "Cunning Strike": says(/Cunning Strike \((Poison|Trip|Daze|Knock Out|Obscure)\): [^.]*save|Cunning Strike \(Withdraw\)/),
  "Metamagic on an attack": metamagic("attack"),
  "Metamagic on a save": metamagic("save"),
  "Metamagic on an effect": metamagic("effect"),
  // a smite is always a slot's casting: free, by a caster with slots, spends neither a slot nor a listed use
  "free casting": (c) => {
    const by = named(c.before, c.input.caster), now = by && named(c.after, by.id);
    return c.tool === "smite" && !!c.input.free && !!by?.slots && slotsLeft(now!) === slotsLeft(by) && JSON.stringify(now!.uses) === JSON.stringify(by.uses);
  },
  "slot spent": says(/Level \d slot spent/),
  "uses spent": says(/: \d+ of \d+ left\./),
  "Lay on Hands' cure": (c) => c.tool === "heal" && !!c.input.cure && c.before.combatants.some((x) => poisoned(x) && !poisoned(named(c.after, x.id))),
  "Arcane Recovery": says(/Arcane Recovery:/),
  "held hit": (c) => c.tool === "attack" && !!c.input.hold && /waits for/.test(c.text),
  "Deflect Attacks": says(/Deflect Attacks:/),
  "Halfling Luck": says(/Halfling Luck rerolls the 1/),
  "Savage Attacker": says(/Savage Attacker: the (first|second) roll/),
  "once-a-turn dice": says(/Colossus Slayer \d/),
  "Heroic Inspiration on a damage die": says(/Heroic Inspiration: \d+→\d+/),
  "a listed ability is the monster's action": (c) => c.tool === "save" && c.input.source === "Fire Breath" && c.after.turn?.acted === "Fire Breath",
  "a legendary save": (c) => c.tool === "save" && !!c.input.legendaryAction,
  "a knock-out": says(/is knocked out instead/),
  "Harm's HP maximum": says(/HP maximum falls by/),
  "Spare the Dying": (c) => c.tool === "restore" && c.input.spell === "Spare the Dying",
  "a revival": (c) => c.tool === "restore" && ["Revivify", "Raise Dead", "Resurrection"].includes(String(c.input.spell)),
  "Lesser Restoration": (c) => c.tool === "restore" && c.input.spell === "Lesser Restoration",
  "Greater Restoration": (c) => c.tool === "restore" && c.input.spell === "Greater Restoration",
  "an action with no tool of its own": (c) => c.tool === "act" && !!c.after.turn?.acted,
  "a Help used": says(/Help target: Advantage|Help: Advantage/),
  "a Disengage": (c) => c.tool === "act" && c.input.action === "Disengage",
  "a trait's own reaction": says(/off the damage\. /),
  "a Counterspell": (c) => c.tool === "save" && c.input.source === "Counterspell",
  "concentration with nothing to hold": (c) => (c.tool === "save" || c.tool === "effect") && c.before.combatants.some((x) => !x.concentrating && !!named(c.after, x.id)?.concentrating && !(c.after.lasting ?? []).some((l) => l.by === x.id && l.conc)),
  "the Resistance cantrip": says(/Resistance: \d+ less\./),
  "Reduce": says(/Reduce -\d/),
  "Great Weapon Fighting": says(/\[(\d+(→\d+)?, )*[12]→3/),
  "Sorcerous Burst's 8s": says(/Sorcerous Burst's 8s add/),
  "Power Word Kill": (c) => c.tool === "damage" && c.input.source === "Power Word Kill",
  "Punch and Grab": (c) => c.tool === "grapple" && !!c.input.punch,
  "a Healer's Kit": (c) => c.tool === "check" && !!c.input.kit,
  "a custom effect": (c) => c.tool === "effect" && !!c.input.custom,
  "Haste's lethargy": says(/Haste's lethargy/),
  "Rage ends unextended": says(/no attack roll, forced save or Bonus Action extended it/),
  "a Death Ward": says(/drops to 1 HP instead, and it ends/),
  "Uncanny Dodge": (c) => c.tool === "react" && c.input.reaction === "Uncanny Dodge" && /Halved/.test(c.text),
  "Parry": (c) => c.tool === "react" && c.input.reaction === "Parry" && !c.after.pending && (c.after.lasting ?? []).length === (c.before.lasting ?? []).length,
  "Shield": (c) => c.tool === "react" && (c.after.lasting ?? []).some((l) => l.name === "Shield" && !(c.before.lasting ?? []).some((x) => x.name === "Shield" && x.on === l.on)),
  "recharge roll": says(/recharge \d?d6/),
  "Regeneration": says(/Regeneration: /),
  "concentration broken or replaced": says(/concentration on [^.]+ ends/),
  "dying": says(/is Unconscious and dying/),
  "Stable": says(/is Stable \(/),
  "death": says(/ dies\./),
  "a check ending a condition": (c) => c.tool === "check" && !!c.input.ends && / is no longer | ends on /.test(c.text),
  "Undead Fortitude": says(/Undead Fortitude:/),
  "Relentless Rage": says(/Relentless Rage:/),
  "Brutal Strike": says(/(Forceful|Hamstring) Blow:/),
  "Staggering Blow's save": (c) => (c.before.lasting ?? []).some((l) => l.name === "Staggering Blow" && !(c.after.lasting ?? []).some((x) => x.name === l.name && x.on === l.on)) && c.tool === "save",
  "Sundering Blow's +5": says(/Sundering Blow: \+5/),
  "Studied Attacks": says(/Studied Attacks: Advantage on .* next/),
  "Precise Hunter": says(/Precise Hunter: Advantage/),
  "Horde Breaker": (c) => c.tool === "attack" && !!c.input.horde,
  "Steady Aim": says(/Steady Aim: Advantage/),
  "Innate Sorcery": says(/Innate Sorcery: Advantage/),
  "two Metamagic options": (c) => c.tool === "attack" && Array.isArray(c.input.metamagic) && c.input.metamagic.join() === "distant,extended",
  "Potent Cantrip": says(/Potent Cantrip, half/),
  "Eldritch Smite": says(/Eldritch Smite \(a level/),
  "Tactical Mind": says(/Tactical Mind \d/),
  "Peerless Skill": says(/Peerless Skill \d/),
  "Dark One's Own Luck": says(/Dark One's Own Luck \d/),
  "Cutting Words on a roll": (c) => c.tool !== "save" && !c.input.cutDamage && /Cutting Words -/.test(c.text),
  "Cutting Words on damage": (c) => !!c.input.cutDamage && /Cutting Words -/.test(c.text),
  "Countercharm": says(/Countercharm: /),
  "Disciplined Survivor": says(/Disciplined Survivor \(/),
  "Preserve Life": says(/^Preserve Life: /),
  "Restoring Touch": (c) => c.tool === "heal" && Array.isArray(c.input.cure) && /no longer/.test(c.text),
  "Disciple of Life": says(/Disciple of Life \+/),
  "Slow Fall": says(/Slow Fall: \d+ less/),
  "Tireless": says(/Tireless: /),
  "Relentless Hunter": (c) => c.tool === "damage" && c.before.combatants.some((x) => x.concentrating === "Hunter's Mark" && x.traits?.includes("Relentless Hunter") && (named(c.after, x.id)?.hp ?? 0) < x.hp && named(c.after, x.id)?.concentrating === "Hunter's Mark"),
  "Font of Inspiration": says(/^Font of Inspiration: /),
  "Wild Resurgence's use": says(/^Wild Resurgence: a level/),
  "Wild Resurgence's slot": says(/becomes a level 1 slot/),
  "Magical Cunning": says(/^Magical Cunning: /),
  "Uncanny Metabolism": says(/^Uncanny Metabolism: /),
  "Persistent Rage's uses": says(/^Persistent Rage: every use/),
  // C17: features of level 17 and higher, and the epic boons
  "Beast Spells": says(/spells allowed \(Beast Spells/),
  "Indomitable Might": says(/Indomitable Might: \d+ in place of/),
  "Defy Death": says(/Defy Death: Advantage/),
  "Heroic Rally": says(/Heroic Rally: \S+ regains \d/),
  "Foe Slayer": (c) => c.tool === "mark" && /adds 1d10 /.test(c.text),
  "Elusive": says(/Elusive: no Advantage/),
  "Stealth Attack": says(/Cunning Strike \(Stealth Attack\)/),
  "Stroke of Luck": says(/Stroke of Luck: the d20 becomes 20/),
  "Arcane Apotheosis": says(/free \(Arcane Apotheosis\)/),
  "Eldritch Master": says(/Eldritch Master: all of them/),
  "Peerless Aim": says(/Peerless Aim: a hit instead/),
  "Boon of Fate": says(/Boon of Fate [+-]2d4/),
  "Resistance ignored": says(/Resistance ignored: /),
  "Overwhelming Strike": says(/Overwhelming Strike \d/),
  "Spell Recall kept a slot": says(/Boon of Spell Recall [^.]*slot isn't expended/),
  // C18: the wards and a readied spell
  "a duplicate takes a hit": says(/a duplicate is hit instead of/),
  "Mirror Image ends with its last duplicate": says(/\(0 left\)\. Mirror Image ends/),
  "Sanctuary's save": says(/Sanctuary: [^.]* save/),
  "an attack lost to Sanctuary": says(/is lost: no attack roll/),
  "an attack turned to another target": says(/attacks \S+ instead\. /),
  "a spell lost to Sanctuary": (c) => (c.tool === "save" || c.tool === "damage") && /Sanctuary: [^.]*fail\. [^.]* is lost on/.test(c.text),
  "Sanctuary ends on dealing damage": (c) => (c.tool === "save" || c.tool === "damage") && /Sanctuary ends on/.test(c.text),
  "Warding Bond's share": says(/Warding Bond: \S+ takes the same \d/),
  "a spell readied": (c) => c.tool === "act" && c.after.lasting?.some((l) => l.held) === true && !c.before.lasting?.some((l) => l.held),
  "a readied spell released": says(/readied, is released/),
  // C19: the shape-changing spells
  "Polymorph takes hold": (c) => c.input.name === "Polymorph" && /takes a new form, /.test(c.text),
  "Polymorph refused by its save": (c) => c.input.name === "Polymorph" && c.input.dc !== undefined && /Polymorph takes hold on no one/.test(c.text),
  "Animal Shapes takes hold": (c) => c.input.name === "Animal Shapes" && /Animal Shapes on /.test(c.text) && (c.after.lasting ?? []).some((l) => l.name === "Animal Shapes" && !!l.form),
  "Animal Shapes again": says(/Animal Shapes again \(a Magic action/),
  "Shapechange takes hold": (c) => c.input.name === "Shapechange" && /Shapechange on /.test(c.text),
  "True Polymorph takes hold": (c) => c.input.name === "True Polymorph" && /takes a new form, /.test(c.text),
  "True Polymorph until dispelled": says(/now lasts until dispelled/),
  "a form ends at 0 temporary HP": says(/\(no temporary HP left\)/),
  "a form ends with its bearer out of play": (c) => (c.before.lasting ?? []).some((l) => !!l.form && !l.tempEnds && !(c.after.lasting ?? []).some((x) => !!x.form && x.on === l.on)
    && c.after.combatants.some((x) => x.id === l.on && x.hp <= 0 && (x.dead || !x.deathSaves))),
  "a form restored": (c) => /leaves its [^.]+ form: its own statistics are back/.test(c.text) && (c.before.lasting ?? []).filter((l) => l.form).length > (c.after.lasting ?? []).filter((l) => l.form).length,
  "one form at a time": (c) => c.tool === "effect" && (c.before.lasting ?? []).some((l) => l.name === "Wild Shape" && !(c.after.lasting ?? []).some((x) => x.name === "Wild Shape" && x.on === l.on) && (c.after.lasting ?? []).some((x) => !!x.form && x.on === l.on)),
};

export const pathsOf = (move: Move, text: string, before: Scene, after: Scene): string[] => {
  const call: Call = { tool: move.tool, input: move.input, text, before, after };
  return Object.keys(PATHS).filter((k) => PATHS[k]!(call));
};
