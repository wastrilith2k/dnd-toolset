// The playtest's player: a random, mostly sensible tool call for the scene as it stands, schema-valid like a model's. It also plays the app's two
// calls that aren't tools (a held hit and the reaction to it).
import { CUNNING } from "../src/attack.ts";
import { BEASTS } from "../src/beasts.ts";
import { HIGH_BEASTS } from "../src/beasts-high.ts";
import { HEALS } from "../src/heal.ts";
import { EFFECTS } from "../src/lasting.ts";
import { BLOWS } from "../src/brutal.ts";
import { METAMAGIC, TRANSMUTE } from "../src/metamagic.ts";
import { REGAINS } from "../src/regain.ts";
import { GEAR_CHECKS } from "../src/gearcheck.ts";
import { SAVE_SPELLS } from "../src/spells.ts";
import { MORE_SAVES, RUNS } from "../src/spells-more.ts";
import { MORE_EFFECTS } from "../src/effects-more.ts";
import type { Combatant, Lasting, Scene } from "../src/types.ts";
import { table } from "./party.ts";

/** who has a trait at home: a spell's form takes its bearer's traits away for a while (forms.ts) */
const HOME = table();

export type Move = { tool: string; input: Record<string, unknown> };

/** the widths of the slices below, added up: a slice past it would never be played (fight.ts checks every tool succeeded somewhere) */
const TOTAL = 110;
/** the spells the player readies (C18): any caster's, then the Wizard's own spell attacks */
const READY = ["Dispel Magic", "Dimension Door", "Fireball", "Hold Person", "Web", "Cure Wounds", "Mirror Image", "Magic Missile", "Fire Bolt", "Guiding Bolt", "Vampiric Touch"];

/** (C24) the two tools that only read, played on fixed steps so the player's random stream (and so every fight's other moves) stays as it
 * was: status (everyone, or two creatures in detail) and help (each tool and topic in turn, one input now and then) */
const HELP_TOPICS = ["attack", "save", "effect", "heal", "act", "check", "damage", "react", "smite", "mark", "turn", "status", "help", "economy", "free", "names", "rest", "focus", "wild_shape", "grapple"];
export function reader(step: number, scene: Scene): Move | undefined {
  const n = Math.floor(step / 53);
  if (step % 53 === 20) return { tool: "status", input: n % 2 ? { who: scene.combatants.slice(n % 3, (n % 3) + 2).map((c) => c.name) } : {} };
  if (step % 53 === 40) return { tool: "help", input: { topic: HELP_TOPICS[n % HELP_TOPICS.length]!, ...(HELP_TOPICS[n % HELP_TOPICS.length] === "attack" ? { input: "hold" } : {}) } };
  return undefined;
}

export function mover(random: () => number) {
  const pick = <T>(xs: readonly T[]): T => xs[Math.floor(random() * xs.length)]!;
  const chance = (p: number) => random() < p;
  const int = (a: number, b: number) => a + Math.floor(random() * (b - a + 1));
  /** the key set to value() with probability p */
  const maybe = (p: number, key: string, value: () => unknown) => (chance(p) ? { [key]: value() } : {});
  const flag = (p: number, key: string) => maybe(p, key, () => true);
  const meta = (p: number) => (chance(p) ? { metamagic: chance(0.15) ? [pick(METAMAGIC), pick(METAMAGIC)] : [pick(METAMAGIC)], ...maybe(0.4, "transmute", () => pick(TRANSMUTE)) } : {});
  /** effect takes no transmute (it deals no damage) */
  const plain = (m: { metamagic?: string[]; transmute?: string }) => (m.metamagic ? { metamagic: m.metamagic } : {});
  const ability = () => pick(["str", "dex", "con", "int", "wis", "cha"] as const);
  const conditions = ["Prone", "Poisoned", "Frightened", "Stunned", "Restrained", "Grappled", "Blinded", "Charmed", "Paralyzed", "Incapacitated", "Exhaustion", "Invisible"];
  const beasts = Object.keys(BEASTS), shapes = [...beasts, ...Object.keys(HIGH_BEASTS)];

  return (s: Scene): Move => {
    const all = s.combatants, any = () => pick(all), turn = all.find((c) => c.id === s.turn?.actor);
    const actor = (): Combatant => (turn && chance(0.8) ? turn : any());
    const other = (than: Combatant) => pick(all.filter((c) => c !== than));
    const targets = () => [...new Set(Array.from({ length: chance(0.7) ? 1 : int(2, 3) }, () => any().name))];
    const holding = (trait: (c: Combatant) => unknown) => { const xs = all.filter(trait); return xs.length && chance(0.85) ? pick(xs) : actor(); };
    // (C21) the tool holds a hit by itself now: half the time the player answers as the result told it to, with a reaction the target has or none
    if (s.pending && chance(0.5)) {
      const on = all.find((c) => c.id === s.pending!.on), own = (on?.traits ?? []).filter((k) => ["Deflect Attacks", "Uncanny Dodge", "Stone's Endurance"].includes(k));
      const reaction = pick([...own, "none"]);
      return { tool: "react", input: { reaction, ...maybe(reaction === "Deflect Attacks" ? 0.6 : 0, "redirect", () => other(on!).name) } };
    }
    if (s.pending && chance(0.5)) {
      const reaction = pick(["none", "Shield", "Uncanny Dodge", "Deflect Attacks", "Parry", "Stone's Endurance", "Shield Wall"]);
      return { tool: "react", input: { reaction, ...(reaction === "Parry" ? { ac: 2 } : {}), ...(reaction === "Shield Wall" ? { reduce: "1d6" } : {}), ...(reaction === "Shield" ? flag(0.1, "free") : {}), ...maybe(reaction === "Deflect Attacks" ? 0.5 : 0.02, "redirect", () => any().name) } };
    }
    // C20: a rest ended the fight's turn order (fightOver): Initiative again, then the first turn
    if (!s.turn?.tracked && chance(0.5)) return s.order ? { tool: "turn", input: {} } : { tool: "initiative", input: {} };
    // C20: a spell no other tool resolves, cast through act; Feather Fall is a Reaction, off its caster's turn too
    if (turn?.slots && chance(0.04)) { const action = pick(["Magic", "Magic", "Bonus Action", "Reaction"]);
      return { tool: "act", input: { who: turn.name, action, spell: pick(["Misty Step", "Dimension Door", "Feather Fall", "Knock", "Teleport", "Identify", "Far Step", "Fireball"]), ...maybe(0.3, "level", () => int(1, 5)), ...flag(action === "Magic" ? 0.3 : 0, "bonus"), ...flag(0.05, "free") } }; }
    if (chance(0.01)) return { tool: "act", input: { who: holding((c) => c.slots).name, action: "Reaction", spell: "Feather Fall" } };
    // C20: Dispel Magic on a creature that bears an effect or a mark: its slot's level and lower end, a higher one on the caster's check
    { const borne = [...(s.lasting ?? []).filter((l) => !l.held).map((l) => l.on), ...(s.marks ?? []).map((m) => m.on)];
      const on = borne.length ? pick(borne) : "";
      if (turn?.slots && borne.length && chance(0.06)) return { tool: "act", input: { who: turn.name, action: "Magic", spell: "Dispel Magic", target: all.find((c) => c.id === on)!.name, ...maybe(0.3, "level", () => int(3, 4)), ...maybe(0.8, "ability", () => pick(["int", "wis", "cha"])) } }; }
    // C20: a creature that can't act has its turn pass; one with a condition spends its action on ending it
    if (turn && (turn.hp <= 0 || turn.conditions?.some((k) => ["Unconscious", "Stunned", "Paralyzed", "Incapacitated"].includes(k))) && chance(0.5)) return { tool: "turn", input: {} };
    if (turn?.conditions?.length && !s.turn!.attacks && !s.turn!.magic && !s.turn!.acted && chance(0.1)) return { tool: "check", input: { who: turn.name, ability: ability(), dc: int(5, 14), ends: pick(turn.conditions) } };
    // C20 review: a running Moonbeam or Flaming Sphere forces its save on other creatures' turns; a Bonus Action spell the table doesn't know
    { const beamer = all.find((c) => c.concentrating === "Moonbeam" || c.concentrating === "Flaming Sphere");
      if (beamer && chance(0.25)) return { tool: "save", input: { targets: [other(beamer).name], dc: 14, source: beamer.concentrating, by: beamer.name } }; }
    if (turn?.slots && !s.turn!.bonus && chance(0.04)) return chance(0.5) ? { tool: "save", input: { targets: [other(turn).name], dc: 14, source: pick(["Moonbeam", "Flaming Sphere"]), by: turn.name } }
      : chance(0.5) ? { tool: "save", input: { targets: [other(turn).name], source: "Ensnaring Strike", by: turn.name, dc: 14 } } // (C23a) by name: its Bonus Action, its Restrained and its 1d6 each turn are the tool's
      : { tool: "save", input: { targets: [other(turn).name], dc: 14, ability: "str", source: "Snaring Blow", by: turn.name, level: 1, bonus: true, concentration: true, conditions: ["Restrained"] } };
    // C20: a damaging spell the tools don't know, cast by its level
    if (turn?.slots && !s.turn!.attacks && !s.turn!.magic && !s.turn!.acted && chance(0.03)) return { tool: "damage", input: { targets: targets(), damage: [{ dice: "4d6", type: "radiant" }], by: turn.name, source: "Acid Rain", level: int(1, 3) } };
    // C20: on a counted turn the rarer castings need their caster's own turn: Metamagic on an effect or a save, a Wild Shape to spend
    if (turn?.metamagic && !s.turn!.magic && !s.turn!.attacks && chance(0.12)) return { tool: "save", input: { targets: [other(turn).name], dc: 14, source: pick(["Fireball", "Burning Hands", "Sacred Flame"]), by: turn.name, metamagic: [pick(["distant", "empowered", "heightened", "subtle"])] } };
    if (turn?.metamagic && !s.turn!.magic && !s.turn!.attacks && chance(0.05)) return { tool: "effect", input: { caster: turn.name, name: pick(["Bless", "Bane", "Hold Person"]), targets: [other(turn).name], dc: 14, metamagic: [pick(["extended", "subtle", "distant"])] } };
    if (turn?.id === "druid" && turn.wild?.left && !s.turn!.bonus && chance(0.08)) return { tool: "wild_shape", input: { who: turn.name, beast: pick(beasts) } };
    // follow-ups a player makes and a random one hardly ever does: what the last call opened up, and the setups some rules need
    // a restoring spell for whoever needs one: a dead creature, one at 0 HP, one with a condition, one with an HP maximum lost or Exhaustion
    const needy = all.find((x) => x.dead) ?? all.find((x) => x.hp <= 0 && !x.stable) ?? all.find((x) => x.conditions?.some((k) => ["Blinded", "Deafened", "Paralyzed", "Poisoned"].includes(k))) ?? all.find((x) => x.maxHpLoss || x.exhaustion);
    if (needy && chance(0.3)) {
      const caster = actor().name, target = needy.name;
      if (needy.dead) return { tool: "restore", input: { caster, target, spell: pick(["Revivify", "Raise Dead", "Resurrection"]), deadMinutes: pick([1, 1, 30, 14400]), ...flag(0.1, "free") } };
      if (needy.hp <= 0) return { tool: "restore", input: { caster, target, spell: "Spare the Dying" } };
      if (needy.maxHpLoss || needy.exhaustion) return { tool: "restore", input: { caster, target, spell: "Greater Restoration", remove: needy.maxHpLoss ? "HP maximum" : "Exhaustion", ...flag(0.1, "free") } };
      return { tool: "restore", input: { caster, target, spell: pick(["Lesser Restoration", "Greater Restoration"]), remove: pick(["Blinded", "Deafened", "Paralyzed", "Poisoned", "Charmed"]) } };
    }
    if (chance(0.01)) return { tool: "roll", input: { dice: pick(["1d10", "1d6", "1d8", "2d8+3"]), reason: "Confusion" } };
    if (chance(0.01)) return { tool: "damage", input: { targets: [any().name], source: "Power Word Kill", by: actor().name, ...flag(0.5, "free") } };
    if (turn?.id === "fighter" && turn.attacks && chance(0.08)) return chance(0.5) ? { tool: "attack", input: { attacker: turn.name, attack: "Unarmed Strike", target: other(turn).name } } : { tool: "grapple", input: { attacker: turn.name, target: s.turn?.unarmed ? all.find((c) => c.id === s.turn!.unarmed)!.name : other(turn).name, punch: true } };
    { const down = all.find((x) => x.hp <= 0 && !x.dead && x.deathSaves && !x.stable); if (down && chance(0.05)) return { tool: "check", input: { who: actor().name, ability: "wis", stabilize: down.name, kit: true, ...flag(0.5, "extraAction") } }; }
    // C18: a readied spell is released by its own tool, mostly on another creature's turn; a caster readies one on its own
    const named = (id: string) => all.find((c) => c.id === id)!;
    // C21: what the last call opened up (an orb's leap, Quivering Palm after an Unarmed Strike's hit and its end, oil to light), and the calls a
    // random player rarely makes: the Wizard's Orb, Arrow and Wisp, thrown gear, a legendary action that isn't an attack, an unlisted Unarmed
    // Strike, a kept Legendary Resistance
    if (turn && s.turn?.leap && !s.pending && chance(0.7)) {
      const fresh = all.filter((c) => c !== turn && !s.turn!.leap!.hit.includes(c.id));
      if (fresh.length) return { tool: "attack", input: { attacker: turn.name, attack: s.turn.leap.name, target: pick(fresh).name, leap: true } };
    }
    if (turn?.id === "wizard" && !s.turn!.magic && !s.turn!.attacks && !s.pending && chance(0.12)) return { tool: "attack", input: { attacker: turn.name, attack: pick(["Chromatic Orb", "Chromatic Orb", "Acid Arrow", "Starry Wisp", "Scorching Ray"]), target: other(turn).name, ...maybe(0.3, "level", () => int(2, 4)) } };
    if (turn && s.turn?.fist && turn.traits?.includes("Quivering Palm") && chance(0.4)) return { tool: "focus", input: { who: turn.name, use: "quivering_palm", target: named(s.turn.fist).name } };
    { const palm = (s.lasting ?? []).find((l) => l.name === "Quivering Palm");
      if (palm && turn?.id === palm.by && chance(0.4)) return { tool: "save", input: { source: "Quivering Palm", by: turn.name, targets: [named(palm.on).name], dc: 10 } }; }
    { const oil = (s.lasting ?? []).find((l) => l.oil);
      if (oil && chance(0.3)) return { tool: "damage", input: { targets: [named(oil.on).name], damage: [{ dice: "1d6", type: "fire" }], source: "a torch" } }; }
    if (turn && !s.turn!.magic && !s.turn!.acted && chance(0.04)) return { tool: "save", input: { source: pick(["Acid", "Alchemist's Fire", "Holy Water", "Net", "Oil"]), by: turn.name, targets: [other(turn).name], dc: 10 } };
    if (turn && turn.id !== "dragon" && chance(0.02)) {
      const dragon = named("dragon").name;
      return pick<Move>([{ tool: "act", input: { who: dragon, action: "Dash", legendaryAction: true } }, { tool: "heal", input: { targets: [dragon], dice: "2d8", by: dragon, source: "Dark Mending", legendaryAction: true } },
        { tool: "damage", input: { targets: [turn.name], damage: [{ dice: "2d6", type: "bludgeoning" }], by: dragon, source: "Tail Sweep", legendaryAction: true } }]);
    }
    if (turn?.id === "rogue" && !s.turn!.attacks && chance(0.03)) return { tool: "attack", input: { attacker: turn.name, attack: "Unarmed Strike", target: other(turn).name, hold: false } };
    { const hasted = all.find((c) => c.concentrating === "Haste"); // Haste ended by its caster: the lethargy
      if (hasted && chance(0.1)) return { tool: "end", input: { who: hasted.name, what: "Haste" } }; }
    if (chance(0.01)) return { tool: "save", input: { targets: [named("dragon").name], dc: 30, ability: "wis", source: "Dread Gaze", conditions: ["Frightened"], keepLegendary: [named("dragon").name] } };
    const release = (l: Lasting): Move => {
      const by = named(l.by), n = l.name, level = maybe(0.1, "level", () => int(1, 4));
      if (by.attacks?.some((a) => a.name === n)) return { tool: "attack", input: { attacker: by.name, attack: n, target: other(by).name, ...level } };
      if (Object.values(SAVE_SPELLS).some((x) => x.name === n)) return { tool: "save", input: { targets: targets(), dc: 14, source: n, by: by.name, ...level } };
      if (Object.values(HEALS).some((x) => x.name === n)) return { tool: "heal", input: { spell: n, by: by.name, targets: [any().name], mod: 3, ...level } };
      if (n === "Dispel Magic" || n === "Dimension Door") return { tool: "act", input: { who: by.name, action: "Magic", spell: n, ...(n === "Dispel Magic" ? { target: other(by).name, ability: "int" } : {}) } }; // (C21) act's own spells, held at their level
      if (n === "Magic Missile") { const on = other(by).name; return { tool: "damage", input: { targets: Array.from({ length: 2 + l.held!.level }, () => on), source: n, by: by.name, level: l.held!.level } }; }
      return { tool: "effect", input: { caster: by.name, name: n, ...(n === "Mirror Image" ? {} : { targets: [other(by).name], dc: 14 }), ...level } };
    };
    const hold = (s.lasting ?? []).find((l) => l.held);
    if (hold && chance(hold.by === turn?.id ? 0.15 : 0.5)) return release(hold);
    if (turn?.slots && !s.turn!.acted && !s.turn!.magic && !s.turn!.attacks && chance(0.06))
      return { tool: "act", input: { who: turn.name, action: "Ready", spell: pick(turn.id === "wizard" ? READY : READY.slice(0, 8)), ...maybe(0.15, "level", () => int(1, 4)), ...flag(0.05, "free") } };
    // C18: the wards, cast by whoever's turn it is, then what each answers: a hit on the mirrored, an attack on the warded, damage on the bonded
    if (turn?.slots && chance(0.04)) {
      const name = pick(["Mirror Image", "Sanctuary", "Warding Bond"]);
      return { tool: "effect", input: { caster: turn.name, name, ...(name === "Mirror Image" ? {} : { targets: [chance(0.15) ? turn.name : other(turn).name] }), ...maybe(0.9, "dc", () => int(12, 20)), ...flag(0.3, "free") } };
    }
    { const image = (s.lasting ?? []).find((l) => l.images), ward = (s.lasting ?? []).find((l) => l.sanctuary !== undefined), bond = (s.lasting ?? []).find((l) => l.name === "Warding Bond");
      if (turn && image && image.on !== turn.id && turn.attacks?.length && chance(0.3)) return { tool: "attack", input: { attacker: turn.name, attack: pick(turn.attacks).name, target: named(image.on).name, mode: "advantage", ...flag(0.2, "hold") } };
      if (turn && ward && ward.on !== turn.id && turn.attacks?.length && chance(0.3)) return { tool: "attack", input: { attacker: turn.name, attack: pick(turn.attacks).name, target: named(ward.on).name, ...maybe(0.5, "instead", () => any().name) } };
      if (ward && chance(0.15)) { const by = pick(all.filter((c) => c.id !== ward.on)), on = named(ward.on).name;
        return chance(0.3) ? { tool: "damage", input: { targets: [on, on, by.name], source: "Magic Missile", by: by.name, ...flag(0.7, "free") } }
          : { tool: "save", input: { targets: [on], dc: 14, source: pick(["Sacred Flame", "Inflict Wounds", "Inflict Wounds", "Fireball"]), by: by.name, ...flag(0.7, "free") } }; }
      if (ward && chance(0.05)) { const by = named(ward.on); return { tool: "damage", input: { targets: [other(by).name], damage: [{ dice: "1d6", type: "fire" }], by: by.name } }; }
      if (bond && chance(0.2)) return { tool: "damage", input: { targets: [named(bond.on).name], damage: [{ dice: `${int(1, 6)}d6`, type: pick(["fire", "slashing", "psychic"]) }] } }; }
    // the actions with no tool of their own, mostly by whoever's turn it is
    if (chance(0.04)) {
      const by = actor(), action = pick(["Dash", "Disengage", "Help", "Help", "Ready", "Search", "Utilize", "Magic", "Bonus Action", "Reaction"]), trait = by.traits?.length ? pick(by.traits) : undefined;
      return { tool: "act", input: { who: by.name, action, ...(action === "Help" ? (chance(0.7) ? { target: other(by).name } : { ally: any().name, skill: "Stealth" }) : {}),
        ...(action === "Bonus Action" || action === "Reaction" ? { feature: trait ?? "Made Up" } : {}), ...flag(0.2, "bonus"), ...flag(0.1, "extraAction") } };
    }
    { // (C25) the Dragon's Scorching Ray in place of one attack and as a legendary action (its rays one after another); Command, whose outcome
      // the victim's turn reports; an attack spell built from the sheet; a concentration spell cast by act
      const dragon = all.find((c) => c.id === "dragon")!, wizard = all.find((c) => c.id === "wizard")!, ray = { attacker: "Dragon", attack: "Scorching Ray" };
      if (dragon.hp > 0 && s.turn?.rays?.by === "dragon" && s.turn.rays.left > 0 && chance(0.9)) return { tool: "attack", input: { ...ray, target: other(dragon).name, legendaryAction: true } };
      if (turn === dragon && (s.turn?.beams?.["Scorching Ray"] ?? 0) % 3 && chance(0.9)) return { tool: "attack", input: { ...ray, target: other(dragon).name } };
      if (turn === dragon && s.turn?.attacks === 1 && !s.turn.swapped && chance(0.3)) return { tool: "attack", input: { ...ray, target: other(dragon).name } };
      if (turn && turn !== dragon && dragon.hp > 0 && chance(0.02)) return { tool: "attack", input: { ...ray, target: turn.name, legendaryAction: true } };
      if (turn === wizard && chance(0.06)) return { tool: "save", input: { source: "Command", by: wizard.name, targets: [other(wizard).name], choice: pick(["approach", "drop", "flee", "grovel", "halt"]) } };
      if (turn === wizard && chance(0.04)) return pick<Move>([
        { tool: "save", input: { source: "Command", by: wizard.name, targets: [other(wizard).name], choice: pick(["approach", "drop", "flee", "grovel", "halt"]) } },
        { tool: "attack", input: { attacker: wizard.name, attack: pick(["Ray of Frost", "Shocking Grasp", "Ray of Sickness", "Produce Flame"]), target: other(wizard).name } },
        { tool: "act", input: { who: wizard.name, action: "Magic", spell: pick(["Fly", "Darkness", "Fog Cloud", "Major Image"]) } },
        { tool: "save", input: { targets: [other(wizard).name], source: "Burning Hands", by: wizard.name, dc: 13, notSheet: "item", free: true } }]); // (a wand's own DC: the plain pick stopped reaching it within the gate's fights)
    }
    // the Dragon's Fire Breath on its own turn is its action
    if (turn?.id === "dragon" && chance(0.12)) return { tool: "save", input: { targets: targets(), ability: "dex", dc: int(8, 19), by: "Dragon", source: "Fire Breath", damage: [{ dice: "6d6", type: "fire" }] } };
    // the Dragon's legendary action at the end of another creature's turn, as a save (a Tail Sweep)
    { const dragon = all.find((c) => c.id === "dragon")!; // and as an attack (rare by the random flag alone since the form spells share the calls)
      if (turn && turn !== dragon && dragon.legendaryActions && dragon.attacks?.length && chance(0.03)) return { tool: "attack", input: { attacker: "Dragon", attack: dragon.attacks[0]!.name, target: turn.name, legendaryAction: true } }; }
    if (turn && turn.id !== "dragon" && chance(0.08)) return { tool: "save", input: { targets: targets(), ability: "dex", dc: int(8, 19), by: "Dragon", source: "Tail Sweep", damage: [{ dice: "1d6", type: "bludgeoning" }], legendaryAction: true } };
    // (rare since the form spells share the calls) a Rage that nothing extended ends with the turn; the Champion's own death save
    if (turn && (s.lasting ?? []).some((l) => l.on === turn.id && l.name === "Rage") && chance(0.04)) return { tool: "turn", input: {} };
    { const eased = (s.lasting ?? []).find((l) => l.reduce); // the Resistance cantrip's d4 off damage of its type
      if (eased && chance(0.2)) return { tool: "damage", input: { targets: [all.find((c) => c.id === eased.on)!.name], damage: [{ dice: "2d6", type: eased.reduce!.type }] } }; }
    { const defier = all.find((c) => c.dying && c.traits?.includes("Survivor")); if (defier && chance(0.3)) return { tool: "death_save", input: { who: defier.name } }; }
    // a Barbarian on its turn rages, and rages again (the Bonus Action that extends it) while it lasts
    if (turn?.traits?.some((k) => k === "Relentless Rage") && chance(0.05)) return { tool: "effect", input: { caster: turn.name, name: "Rage" } }; // (C22) its level is the sheet's
    const cleave = s.turn?.cleave;
    if (turn && cleave && cleave !== "used" && chance(0.6)) return { tool: "attack", input: { attacker: turn.name, attack: cleave.attack, target: pick(all.filter((c) => c !== turn && !cleave.from.includes(c.id))).name, cleave: true } };
    if (turn && s.turn!.flurry && chance(0.6)) return chance(0.8) ? { tool: "attack", input: { attacker: turn.name, attack: "Unarmed Strike", target: other(turn).name, flurry: true } }
      : { tool: "shove", input: { attacker: turn.name, target: other(turn).name, prone: true, flurry: true } };
    if (turn?.id === "fighter" && s.turn!.light && !s.turn!.offhand && chance(0.5)) return { tool: "attack", input: { attacker: turn.name, attack: "Dagger", target: other(turn).name, offhand: true } };
    if (turn?.id === "fighter" && !s.turn!.attacks && chance(0.25)) return { tool: "attack", input: { attacker: turn.name, attack: "Shortsword", target: other(turn).name } };
    if (turn?.slots && s.turn!.lastHit?.by === turn.id && !s.turn!.bonus && chance(0.4)) return { tool: "smite", input: { caster: turn.name, spell: "Divine Smite", level: 1, ...flag(0.4, "free") } };
    if (turn?.id === "paladin" && !s.turn!.attacks && chance(0.3)) return { tool: "attack", input: { attacker: turn.name, attack: "Warhammer", target: other(turn).name, mode: "advantage" } };
    if (turn?.sneak && chance(0.15)) return { tool: "attack", input: { attacker: turn.name, attack: "Rapier", target: other(turn).name, ally: true, cunning: pick(Object.keys(CUNNING)) } };
    { // (C22 merged with C21) the two paths the merged odds left to luck: a Short Rest for a spent Rage with no back, and Lay on Hands' cure
      const spent = all.find((c) => c.id === "druid")!; if (spent.hp > 0 && spent.uses?.some((u) => u.name === "Rage" && !u.back && u.left < u.max) && chance(0.03)) return { tool: "rest", input: { kind: "short", who: [spent.name], fightOver: true } };
      const healer = all.find((c) => c.id === "paladin")!, ill = all.find((c) => c.conditions?.includes("Poisoned") && c.hp > 0);
      if (ill && turn === healer && !s.turn!.bonus && chance(0.3)) return { tool: "heal", input: { targets: [ill.name], source: "Lay on Hands", amount: 5, cure: "Poisoned", by: healer.name } }; }
    const rager = all.find((c) => c.id === "paladin")!, raging = (s.lasting ?? []).some((l) => l.on === rager.id && l.name === "Rage");
    if (turn === rager && !raging && chance(0.25)) return { tool: "effect", input: { caster: rager.name, name: "Rage" } };
    if (raging && rager.hp > 0 && chance(0.08)) return { tool: "damage", input: { targets: [rager.name], damage: [{ dice: "12d6", type: "psychic" }] } };
    const wizard = all.find((c) => c.id === "wizard")!, low = wizard.slots?.find((x) => x.left < x.max && x.level < 6);
    if (low && !wizard.arcane?.used && wizard.hp > 0 && chance(0.02)) return { tool: "rest", input: { kind: "short", who: [wizard.name], recover: [{ who: wizard.name, levels: [low.level] }], ...flag(0.6, "fightOver") } };
    // a held hit on a creature with a reaction of its own is answered with it, and a foe sometimes holds one on such a creature
    const reacts = all.filter((c) => c.traits?.some((k) => ["Deflect Attacks", "Uncanny Dodge", "Parry", "Stone's Endurance", "Shield Wall"].includes(k)));
    const waiting = all.find((c) => c.id === s.pending?.on);
    if (waiting && chance(0.6)) {
      const own = (waiting.traits ?? []).filter((k) => ["Deflect Attacks", "Uncanny Dodge", "Parry", "Stone's Endurance", "Shield Wall"].includes(k));
      if (own.length) { const reaction = pick(own); return { tool: "react", input: { reaction, ...(reaction === "Parry" ? { ac: 2 } : {}), ...(reaction === "Shield Wall" ? { reduce: "1d6" } : {}), ...maybe(reaction === "Deflect Attacks" ? 0.6 : 0, "redirect", () => other(waiting).name) } }; }
    }
    const victim = pick(reacts);
    if (turn && victim && turn.id !== victim.id && turn.attacks?.length && !s.pending && chance(0.03)) return { tool: "attack", input: { attacker: turn.name, attack: turn.attacks[0]!.name, target: victim.name, hold: true } };
    // the class features by trait: mostly whoever has one, at the moment it can matter
    const bearer = (trait: string) => all.find((c) => c.id === HOME.combatants.find((h) => h.traits?.includes(trait))!.id)!;
    const bard = bearer("Cutting Words"), words = (p: number) => maybe(p, "cuttingWords", () => bard.name);
    // what answers a roll once it is seen (C17): mostly asked by who has it, sometimes by who hasn't (refused)
    const seer = bearer("Boon of Fate"), fated = (p: number) => (chance(p) ? { fate: chance(0.9) ? seer.name : any().name, ...flag(0.4, "fatePenalty") } : {});
    const has = (c: Combatant, trait: string) => !!c.traits?.includes(trait);
    const answers = (by: Combatant) => ({ ...flag(has(by, "Stroke of Luck") ? 0.4 : 0.01, "strokeOfLuck"), ...flag(has(by, "Boon of Combat Prowess") ? 0.4 : 0.01, "prowess"), ...fated(0.08) });
    // Supreme Sneak: hide (the Bonus Action), then the Stealth Attack that keeps the Hidden
    if (turn && has(turn, "Supreme Sneak")) {
      const hidden = (s.lasting ?? []).some((l) => l.on === turn.id && l.name === "Hidden");
      if (hidden && chance(0.6)) return { tool: "attack", input: { attacker: turn.name, attack: "Rapier", target: other(turn).name, ally: true, cunning: "stealth" } };
      if (!hidden && !s.turn!.bonus && chance(0.15)) return { tool: "hide", input: { who: turn.name, cunning: true } };
    }
    if (turn?.wild?.left === 0 && turn.traits?.includes("Wild Resurgence") && !s.turn!.resurged && chance(0.3)) return { tool: "regain", input: { who: turn.name, feature: "Wild Resurgence", level: int(1, 3) } };
    // (C23 merge) a Bard short of Bardic Inspiration trades a slot for one on its turn: the plain pick below stopped reaching it within the gate's 400 fights
    if (turn?.traits?.includes("Font of Inspiration") && turn.uses?.some((u) => u.name === "Bardic Inspiration" && u.left < u.max) && chance(0.2)) return { tool: "regain", input: { who: turn.name, feature: "Font of Inspiration", level: int(1, 3) } };
    if (chance(0.025)) {
      const feature = pick(REGAINS), who = bearer(feature);
      return { tool: "regain", input: { who: who.name, feature, ...(feature === "Font of Inspiration" || feature === "Wild Resurgence" ? { level: int(1, 3) } : {}), ...(feature === "Wild Resurgence" ? flag(0.4, "toSlot") : {}) } };
    }
    if (turn?.traits?.includes("Brutal Strike") && chance(0.2)) {
      if (!(s.lasting ?? []).some((l) => l.on === turn.id && l.name === "Reckless Attack")) return { tool: "effect", input: { caster: turn.name, name: "Reckless Attack" } };
      return { tool: "attack", input: { attacker: turn.name, attack: "Warhammer", target: other(turn).name, brutal: [pick(BLOWS)] } };
    }
    if (turn?.traits?.includes("Horde Breaker") && s.turn!.weapon && !s.turn!.horde && chance(0.2)) return { tool: "attack", input: { attacker: turn.name, attack: s.turn!.weapon, target: other(turn).name, horde: true } };
    if (turn?.traits?.includes("Eldritch Smite")) {
      if (s.turn!.lastHit?.by === turn.id && !s.turn!.eldritch && chance(0.6)) return { tool: "smite", input: { caster: turn.name, spell: "Eldritch Smite", level: 3 } };
      if (!s.turn!.lastHit && chance(0.4)) return { tool: "attack", input: { attacker: turn.name, attack: "Scimitar", target: other(turn).name, mode: "advantage" } };
    }
    if (turn?.traits?.includes("Sorcery Incarnate") && chance(0.12)) {
      if (!(s.lasting ?? []).some((l) => l.on === turn.id && l.name === "Innate Sorcery")) return { tool: "effect", input: { caster: turn.name, name: "Innate Sorcery" } };
      return { tool: "attack", input: { attacker: turn.name, attack: "Fire Bolt", target: other(turn).name, metamagic: ["distant", "subtle"] } }; // (C21: the tool knows Fire Bolt now, and refuses Extended on a spell with no duration)
    }
    if (turn?.traits?.includes("Potent Cantrip") && chance(0.05)) return { tool: "save", input: { targets: [other(turn).name], dc: 12, by: turn.name, source: "Acid Splash" } };
    if (turn?.traits?.includes("Steady Aim") && !s.turn!.bonus && chance(0.1)) return { tool: "effect", input: { caster: turn.name, name: "Steady Aim" } };
    if (chance(0.02)) { const who = pick([bearer("Tactical Mind"), bearer("Peerless Skill"), bearer("Dark One's Own Luck"), any()]);
      return { tool: "check", input: { who: who.name, ability: pick(["str", "wis"] as const), dc: int(12, 22), ...flag(has(who, "Stroke of Luck") ? 0.4 : 0.01, "strokeOfLuck"), ...fated(0.3), ...(who.traits?.includes("Tactical Mind") ? flag(0.8, "tacticalMind") : {}), ...(who.traits?.includes("Peerless Skill") ? flag(0.8, "peerless") : {}), ...(who.traits?.includes("Dark One's Own Luck") ? flag(0.8, "darkLuck") : {}), ...(who === bard ? {} : words(0.4)) } }; }
    if (chance(0.03)) {
      const lucky = bearer("Dark One's Own Luck"), tough = bearer("Disciplined Survivor"), charm = bearer("Countercharm"), sly = bearer("Stroke of Luck"), strong = bearer("Indomitable Might"), who = [...new Set([pick([lucky, tough, sly, strong, any()]).name, any().name])];
      return { tool: "save", input: { targets: who, ability: who.includes(strong.name) ? "str" : "wis", dc: int(14, 22), source: "Dread Aura", conditions: ["Frightened"],
        ...(who.includes(sly.name) && chance(0.8) ? { strokeOfLuck: [sly.name] } : {}), ...(chance(0.3) ? { ...fated(1), ...(who.length > 1 || chance(0.3) ? { fateOn: pick(who) } : {}) } : {}), ...(who.includes(lucky.name) ? { darkLuck: [lucky.name] } : {}), 
        ...(who.includes(tough.name) && chance(0.8) ? { survivor: [tough.name] } : {}), ...maybe(0.6, "countercharm", () => charm.name) } };
    }
    if (turn && turn !== bard && turn.attacks?.length && chance(0.03)) return { tool: "attack", input: { attacker: turn.name, attack: turn.attacks[0]!.name, target: other(turn).name, cuttingWords: bard.name, ...flag(0.4, "cutDamage") } };
    if (turn?.traits?.includes("Peerless Skill") && chance(0.08)) return { tool: "attack", input: { attacker: turn.name, attack: turn.attacks?.[0]?.name ?? "Nothing", target: bearer("Magic Resistance").name, peerless: true } };
    if (chance(0.01)) { const monk = bearer("Slow Fall"); return { tool: "damage", input: { targets: [monk.name], fall: int(20, 100), slowFall: [monk.name] } }; }
    { const saint = bearer("Preserve Life"), hurt = all.filter((c) => !c.dead && c.hp <= c.maxHp / 2);
      if (hurt.length && chance(0.04)) return { tool: "heal", input: { spell: "Preserve Life", by: saint.name, targets: hurt.slice(0, 2).map((c) => c.name), split: hurt.slice(0, 2).map(() => int(1, 17)), ...flag(0.2, "free") } };
      const ill = all.find((c) => c.conditions?.some((k) => ["Blinded", "Frightened", "Charmed", "Stunned", "Paralyzed", "Deafened"].includes(k)));
      if (ill && chance(turn === saint ? 0.4 : 0.03)) return { tool: "heal", input: { targets: [ill.name], by: saint.name, source: "Lay on Hands", amount: 0, cure: [ill.conditions!.find((k) => ["Blinded", "Frightened", "Charmed", "Stunned", "Paralyzed", "Deafened"].includes(k))!] } };
      const life = bearer("Disciple of Life");
      if (turn === life && chance(0.1)) return { tool: "heal", input: { targets: [any().name], by: life.name, spell: "Cure Wounds", mod: 3, level: 1 } };
      const hunter = bearer("Relentless Hunter");
      if (hunter.concentrating === "Hunter's Mark" && chance(0.15)) return { tool: "damage", input: { targets: [hunter.name], damage: [{ dice: "1d6", type: "fire" }] } };
      if (turn === hunter && !hunter.concentrating && chance(0.05)) return { tool: "mark", input: { caster: hunter.name, spell: "Hunter's Mark", target: other(hunter).name } };
      const sly = bearer("Precise Hunter");
      if (turn === sly && chance(0.05)) return { tool: "mark", input: { caster: sly.name, spell: "Hunter's Mark", target: other(sly).name, free: true } };
      const marked = turn === sly ? s.marks?.find((m) => m.by === sly.id) : undefined;
      if (marked && chance(0.3)) return { tool: "attack", input: { attacker: sly.name, attack: "Rapier", target: all.find((c) => c.id === marked.on)!.name } }; }
    if (turn?.id === "wizard" && chance(s.turn!.beams?.["Eldritch Blast"] ? 0.4 : 0.03)) return { tool: "attack", input: { attacker: turn.name, attack: "Eldritch Blast", target: other(turn).name } };
    { const weary = bearer("Tireless"); if (weary.exhaustion && chance(0.05)) return { tool: "rest", input: { kind: "short", who: [weary.name], ...flag(0.6, "fightOver") } };
      if (!weary.exhaustion && chance(0.01)) return { tool: "condition", input: { who: weary.name, add: ["Exhaustion"] } };
      const wildheart = bearer("Persistent Rage"); if (turn === wildheart && chance(0.08)) return { tool: "effect", input: { caster: wildheart.name, name: "Rage" } }; }
    // a form spell's follow-ups (C19): transforming again, True Polymorph kept its full hour, the damage that takes Polymorph's temporary HP
    { const formed = (s.lasting ?? []).filter((l) => l.form), mine = formed.find((l) => (l.name === "Animal Shapes" || l.name === "Shapechange") && (!turn || l.by === turn.id || chance(0.2)));
      if (mine && chance(0.4)) return { tool: "effect", input: { caster: all.find((c) => c.id === mine.by)!.name, name: mine.name, ...(mine.name === "Shapechange" ? {} : { targets: [all.find((c) => c.id === mine.on)!.name] }), form: pick(shapes), ...flag(0.1, "extraAction") } };
      const holder = all.find((c) => c.concentrating === "True Polymorph");
      if (holder && chance(0.2)) return { tool: "effect", input: { caster: holder.name, name: "True Polymorph", permanent: true } };
      const poly = formed.find((l) => l.tempEnds);
      if (poly && chance(0.15)) return { tool: "damage", input: { targets: [all.find((c) => c.id === poly.on)!.name], damage: [{ dice: `${int(2, 12)}d6`, type: "slashing" }] } };
      // and the blow that kills a creature in a form that lasts at 0 temporary HP (it reverts when it dies)
      const lasting = formed.find((l) => !l.tempEnds);
      if (lasting && chance(0.06)) return { tool: "damage", input: { targets: [all.find((c) => c.id === lasting.on)!.name], damage: [{ dice: "60d6", type: "force" }] } }; }
    // C23b: what the rules fix, by name: a stat block's action, gear and Influence checks, the actions that are a check, hazards and trait damage
    { const tied = all.find((c) => c !== turn && c.conditions?.some((k) => ["Grappled", "Restrained", "Incapacitated"].includes(k)));
      if (turn && tied && !s.turn!.attacks && !s.turn!.magic && !s.turn!.acted && chance(0.08)) return { tool: "check", input: { who: turn.name, gear: pick(["Rope: bind", "Chain: bind", "Manacles: bind"]), bound: tied.name } }; }
    // (C26) Ray of Enfeeblement, so its bearer's damage rolls show it
    if (turn?.spellDc && !s.turn!.attacks && !s.turn!.magic && !s.turn!.acted && chance(0.03)) return { tool: "effect", input: { caster: turn.name, name: "Ray of Enfeeblement", targets: [other(turn).name], free: true } };
    if (turn?.slots && !s.turn!.attacks && !s.turn!.magic && !s.turn!.acted && !s.turn!.slot && chance(0.04)) return { tool: "save", input: { source: pick(["Fireball", "Burning Hands"]), by: turn.name, targets: [other(turn).name], free: "Spell Scroll" } };
    if (turn && has(turn, "Open Hand Technique") && s.turn!.flurried?.length && chance(0.5)) { const hit = all.find((c) => c.id === s.turn!.flurried![0])!.name;
      return chance(0.5) ? { tool: "save", input: { source: `Open Hand Technique: ${pick(["Topple", "Push"])}`, by: turn.name, targets: [hit] } } : { tool: "effect", input: { caster: turn.name, name: "Addle", targets: [hit] } }; }
    if (chance(0.1)) {
      const by = actor(), on = other(by).name, n = int(1, 12);
      if (n === 1) return { tool: "save", input: { source: "Frightful Presence", by: "Troll", targets: targets() } };
      if (n === 2) return { tool: "damage", input: { source: "Fire Aura", by: "Troll", targets: [on] } };
      if (n === 3) { const gear = pick(GEAR_CHECKS); return { tool: "check", input: { who: by.name, gear, ...(/bind|Trap/.test(gear) && chance(0.9) ? { bound: on } : {}), ...maybe(0.1, "dc", () => int(5, 25)) } }; }
      if (n === 4) return { tool: "check", input: { who: by.name, influence: on, skill: pick(["Persuasion", "Intimidation", "Deception", "Animal Handling", "Stealth"]), ...maybe(0.9, "attitude", () => pick(["friendly", "indifferent", "hostile"])) } };
      if (n === 5) return { tool: "act", input: { who: by.name, action: pick(["Search", "Study"]), skill: pick(["Perception", "Insight", "Arcana", "Investigation"]) } };
      if (n === 6) return { tool: "act", input: { who: by.name, action: "Ready" } };
      if (n === 7) return { tool: "save", input: { source: pick(["Caltrops", "Ball Bearings", "Hunting Trap", "Serpent Venom", "Malnutrition"]), targets: [on], ...maybe(0.1, "dc", () => int(5, 20)) } };
      if (n === 8) return { tool: "damage", input: { source: "Fire's Burn", by: chance(0.9) ? "Brann" : by.name, targets: [on] } };
      if (n === 9) return { tool: "effect", input: { caster: by.name, name: pick(["Basic Poison", "Burning", "Suffocating", "Antitoxin"]), ...maybe(0.5, "targets", () => [by.name]) } };
      if (n === 10) return { tool: "condition", input: { who: by.name, add: ["Prone"], source: "Dropping Prone" } };
      if (n === 11) return { tool: "save", input: { source: pick(["Fireball", "Burning Hands"]), by: (turn?.slots ? turn : holding((c) => c.slots)).name, targets: [on], free: pick(["Spell Scroll", "Spell Scroll", "Ritual", "Divine Intervention"]) } };
      if (n === 12) { const monk = bearer("Open Hand Technique"), hit = all.find((c) => c.id === s.turn?.flurried?.[0]) ?? other(monk);
        return chance(0.5) ? { tool: "save", input: { source: `Open Hand Technique: ${pick(["Topple", "Push"])}`, by: monk.name, targets: [hit.name] } } : { tool: "effect", input: { caster: monk.name, name: "Addle", targets: [hit.name] } }; }
    }
    if (turn && has(turn, "Primal Strike") && turn.attacks?.length && chance(0.15)) return { tool: "attack", input: { attacker: turn.name, attack: turn.attacks[0]!.name, target: other(turn).name, strikeType: pick(["cold", "fire", "lightning", "thunder", "radiant"]) } };
    const roll = random() * TOTAL;
    let upTo = 0;
    const slice = (width: number) => (upTo += width) > roll;
    if (slice(13)) { // a named actor says skip: true (no extra draw: the seeds keep their moves); the refusal is test/c29-turn-skip.test.ts's
      const named = maybe(0.1, "actor", () => any().name);
      return { tool: "turn", input: "actor" in named ? { ...named, skip: true } : named };
    }
    if (slice(26)) {
      const by = actor(), weapons = by.attacks ?? [];
      const input = {
        attacker: by.name, attack: weapons.length ? pick(weapons).name : "Nothing", target: other(by).name,
        ...maybe(0.2, "mode", () => pick(["advantage", "disadvantage", "both"])), ...flag(0.07, "cleave"), ...flag(turn && by !== turn ? 0.8 : 0.1, "reaction"), ...flag(0.12, "offhand"), // (C28) off its turn an unflagged attack is refused
        ...flag(0.07, "flurry"), ...flag(0.07, "martialArts"), ...flag(0.15, "extraAction"), ...flag(0.3, "ally"), ...maybe(0.1, "cunning", () => pick(Object.keys(CUNNING))),
        ...maybe(0.04, "cunningAlso", () => pick(Object.keys(CUNNING))), ...(by.metamagic ? meta(0.25) : {}), ...maybe(0.15, "level", () => int(1, 5)), ...flag(0.05, "free"),
        ...flag(0.08, "legendaryAction"), ...flag(0.1, "heroicDamage"), ...flag(0.1, "knockOut"), ...flag(0.2, "charged"), ...flag(0.1, "within5"), ...flag(0.1, "inspired"), ...flag(0.1, "heroic"), ...maybe(0.08, "cover", () => pick(["half", "three-quarters"])), ...answers(by), ...maybe(0.04, "instead", () => any().name),
      };
      return { tool: "attack", input: chance(0.08) ? { ...input, hold: true } : chance(0.05) ? { ...input, hold: false } : input }; // (C21) left out: the tool holds a hit by itself
    }
    if (slice(4)) { // (C23a) the rest of the SRD's spells by name: a save (with its choice), an effect, a quiet casting, a running spell's damage
      const by = turn && chance(0.8) ? turn : actor(), kind = random(), cheap = { ...maybe(0.25, "level", () => int(1, 5)), ...flag(0.15, "free") };
      if (kind < 0.04) return { tool: "effect", input: { caster: by.name, name: "Reduce", targets: [by.name], free: true } }; // a willing Reduce, so its bearer's weapon hits show it
      if (kind < 0.5) {
        const def = pick(Object.values(MORE_SAVES)), keys = Object.keys(def.options ?? {});
        return { tool: "save", input: { targets: def.targets === 1 ? [other(by).name] : targets(), source: def.name, by: by.name, dc: 14, ...(keys.length && chance(0.9) ? { choice: pick(keys) } : {}),
          ...maybe(def.types ? 0.5 : 0, "damageType", () => pick(def.types!)), ...maybe(0.06, "damage", () => [{ dice: "9d9", type: "fire" }]), ...maybe(0.06, "ability", ability), ...cheap } };
      }
      if (kind < 0.75) {
        const def = pick(Object.values(MORE_EFFECTS)), dmg = def.picks?.includes("fire");
        return { tool: "effect", input: { caster: by.name, name: def.name, ...maybe(def.targets === "self" ? 0 : 0.8, "targets", () => (def.targets === 1 ? [any().name] : targets())), dc: 14,
          ...(def.picks && chance(0.9) ? { [dmg ? "damageType" : "choice"]: pick(def.picks) } : {}), ...cheap } };
      }
      if (kind < 0.88) return { tool: "act", input: { who: by.name, action: "Magic", spell: pick(["Stinking Cloud", "Sleet Storm", "Guardian of Faith", "Spike Growth", "Conjure Animals", "Delayed Blast Fireball", "Heat Metal"]), ...cheap } };
      const run = pick(Object.values(RUNS));
      return { tool: "damage", input: { targets: [other(by).name], source: run.name, by: by.name, ...maybe(run.parts.length > 1 ? 0.9 : 0.05, "damage", () => { const p = pick(run.parts); return [{ dice: p.dice, type: p.type }]; }), ...maybe(run.level ? 0.4 : 0, "level", () => int(2, 4)), ...flag(0.3, "free") } };
    }
    if (slice(12)) {
      if (chance(0.12)) { // (C22) a feature the tool knows: source and by, the rest from the sheet (a typed dc is replaced or used as the rule allows)
        const source = pick(["Turn Undead", "Divine Spark", "Breath Weapon", "Breath Weapon", "Intimidating Presence", "Hurl Through Hell"]);
        const by = source === "Breath Weapon" ? holding((c) => !!c.breath) : holding((c) => c.uses?.some((u) => u.name === "Channel Divinity"));
        return { tool: "save", input: { targets: source === "Turn Undead" && chance(0.7) ? ["Zombie"] : targets(), source, by: by.name, ...maybe(0.5, "dc", () => int(8, 19)), ...maybe(0.3, "damageType", () => pick(["radiant", "necrotic"])),
          ...maybe(0.1, "damage", () => [{ dice: "20d6", type: "fire" }]), ...flag(0.07, "free") } };
      }
      const by = actor(), table = chance(0.65), source = table ? pick(Object.values(SAVE_SPELLS)).name
        : pick(["Wailing Dirge", "Gore", "Wing Buffet", "Fire Breath", "Pit Trap", "Channel Divinity", "Dread Aura"]);
      return { tool: "save", input: {
        targets: targets(), dc: int(8, 19), source, ...maybe(0.9, "by", () => by.name), ...(table ? {} : { ability: ability(), ...maybe(0.5, "damage", () => [{ dice: "2d6", type: pick(["fire", "necrotic", "cold"]) }]),
          ...maybe(0.5, "conditions", () => [pick(conditions)]), ...flag(0.3, "spell"), ...maybe(0.3, "lowersMax", () => pick<boolean | string>([true, "necrotic", "fire"])), ...flag(0.2, "concentration"), ...flag(0.15, "repeat"),
          ...maybe(0.1, "until", () => pick(["start", "end"])), ...maybe(0.1, "rounds", () => int(1, 12)), ...flag(0.1, "hurtEnds") }),
        ...maybe(0.2, "level", () => int(1, 5)), ...(by.metamagic ? meta(0.2) : {}), ...maybe(0.1, "careful", () => [any().name]), ...flag(0.1, "cast"), ...flag(0.07, "free"), ...maybe(0.08, "notSheet", () => pick(["item", "second ability"])),
        ...flag(0.15, "extraAction"), ...maybe(0.08, "indomitable", () => [any().name]), ...maybe(0.08, "heroic", () => [any().name]), ...maybe(0.08, "inspired", () => [any().name]),
        ...flag(0.04, "legendaryAction"),
      } };
    }
    if (slice(9)) {
      const by = actor(), def = pick(Object.values(EFFECTS));
      if (chance(0.12)) { // a spell or feature the table doesn't know, through custom
        const custom = pick([
          { spellLevel: 4, concentration: true, rounds: 600, resist: ["bludgeoning", "piercing", "slashing"] }, { spellLevel: 2, rounds: 4800, maxHp: 5 }, { spellLevel: 4, rounds: 4800, ward: true }, { rounds: 4800, ward: true }, { rounds: 4800, ward: true },
          { spellLevel: 2, bonusAction: true, rounds: 600, attack: "+1", damage: { dice: "+1" } }, { spellLevel: 4, rounds: 100, resist: ["cold"], retaliate: { dice: "2d8", type: "fire" } },
          { rounds: 10, acMin: 15 }]);
        return { tool: "effect", input: { caster: by.name, name: pick(["Ironhide", "Bolster", "Last Breath", "Keen Edge", "Thorn Mantle", "Warding Light"]), ...maybe(0.8, "targets", targets), ...maybe(0.3, "level", () => int(2, 6)), custom, ...flag(0.07, "free") } };
      }
      return { tool: "effect", input: {
        caster: by.name, name: def.name, ...maybe(0.7, "targets", targets), ...maybe(0.25, "level", () => int(1, 6)), ...maybe(0.85, "dc", () => int(10, 18)),
        ...maybe(0.5, "mod", () => int(-1, 5)), ...maybe(0.7, "skill", () => "Stealth"), ...maybe(0.7, "damageType", () => pick(["fire", "slashing", "piercing", "bludgeoning"])), ...(by.metamagic ? plain(meta(0.2)) : {}), ...flag(0.15, "extraAction"), ...flag(0.07, "free"),
      } };
    }
    if (slice(7)) {
      const by = holding((c) => c.uses?.some((u) => u.name === "Lay on Hands")), kind = pick(["spell", "feature", "dice"]);
      const body = kind === "spell" ? { spell: pick(Object.values(HEALS)).name, mod: 3, ...maybe(0.2, "level", () => int(1, 5)) }
        : kind === "dice" && chance(0.4) ? { source: pick(["Second Wind", "Second Wind", "Divine Spark", "Tireless", "Adrenaline Rush", "Dark One's Blessing"]), ...maybe(0.15, "dice", () => "5d10+50") } // (C22) a feature the tool computes: typed dice are refused
        : kind === "dice" ? { dice: "1d10+5", ...maybe(0.5, "source", () => pick(["Rage", "Gore", "Healing Spirit"])), ...maybe(0.35, "level", () => int(1, 4)) } // (C20) a level: a spell's casting
        : { source: "Lay on Hands", amount: int(0, 20), ...maybe(all.some((c) => c.conditions?.includes("Poisoned")) ? 0.7 : 0.1, "cure", () => "Poisoned") };
      const sick = all.filter((c) => c.conditions?.includes("Poisoned"));
      return { tool: "heal", input: { targets: kind === "feature" && sick.length && chance(0.5) ? [pick(sick).name] : chance(0.8) ? [chance(0.4) ? by.name : any().name] : targets(), ...body, ...maybe(0.85, "by", () => by.name), ...flag(0.1, "temp"), ...flag(0.1, "extraAction"), ...flag(0.07, "free") } };
    }
    if (slice(3)) return { tool: "smite", input: { caster: actor().name, spell: pick(["Divine Smite", "Searing Smite", "Shining Smite"]), level: int(1, 3), ...maybe(0.5, "dc", () => 14), ...flag(0.07, "free") } };
    if (slice(3)) return { tool: "mark", input: { caster: actor().name, spell: pick(["Hex", "Hunter's Mark"]), target: any().name, ...maybe(0.2, "level", () => int(1, 4)), ...flag(0.07, "free") } };
    if (slice(3)) {
      const by = actor(), push = chance(0.5);
      return { tool: push ? "shove" : "grapple", input: { attacker: by.name, target: other(by).name, ...(push ? { prone: chance(0.5) } : {}), ...flag(0.15, "extraAction"), ...flag(0.1, "flurry"), ...flag(0.1, "martialArts") } };
    }
    if (slice(4)) {
      const by = holding((c) => c.focus);
      return { tool: "focus", input: { who: by.name, use: pick(["flurry", "patient_defense", "step_of_the_wind", "quivering_palm"]), ...flag(0.5, "spend"), ...maybe(0.1, "target", () => any().name) } };
    }
    if (slice(3)) { // the shape-changing spells, free half the time (the party's slots stop at level 4)
      const by = actor(), name = pick(["Polymorph", "Polymorph", "Animal Shapes", "Animal Shapes", "True Polymorph", "Shapechange"]), form = () => pick(shapes);
      return { tool: "effect", input: { caster: by.name, name, ...(name === "Shapechange" ? {} : { targets: name === "Animal Shapes" ? targets() : [any().name] }),
        form: name === "Animal Shapes" && chance(0.3) ? [form(), form()] : form(), ...maybe(name === "Polymorph" || name === "True Polymorph" ? 0.5 : 0.05, "dc", () => int(8, 19)), ...flag(0.5, "free"), ...flag(0.1, "extraAction") } };
    }
    if (slice(3)) return { tool: "wild_shape", input: { who: holding((c) => c.wild).name, beast: pick(beasts) } };
    if (slice(2)) return { tool: "font_of_magic", input: { who: holding((c) => c.sorcery).name, to: pick(["points", "slot"]), level: int(1, 5) } };
    if (slice(2)) return { tool: "hide", input: { who: actor().name, ...flag(0.4, "cunning"), ...flag(0.1, "extraAction"), ...flag(0.1, "inspired") } };
    if (slice(2)) {
      // half the time a creature tries to end a condition it has, Unconscious included (at 0 HP that must be refused)
      const stuck = all.filter((c) => c.conditions?.length), mine = actor(), who = mine.conditions?.length && chance(0.7) ? mine : stuck.length && chance(0.5) ? pick(stuck) : any();
      if (chance(0.15)) return { tool: "check", input: { who: mine.name, ability: "wis", ...flag(0.8, "extraAction"), stabilize: (all.find((c) => c.hp <= 0 && !c.dead && c.deathSaves) ?? any()).name } };
      return { tool: "check", input: { who: who.name, ability: ability(), ...maybe(0.8, "dc", () => int(5, 18)), ...maybe(0.5, "ends", () => pick(who.conditions?.length ? who.conditions : conditions)), ...maybe(0.3, "skill", () => "Stealth") } }; // (C20: Stealth on any ability, the Rogue's proficiency moved)
    }
    if (slice(3)) {
      const missile = chance(0.5), who = targets(), by = holding((c) => c.slots);
      return { tool: "damage", input: missile ? { targets: [who[0], who[0], who[0]], source: "Magic Missile", ...maybe(0.85, "by", () => by.name), ...flag(0.1, "free") }
        : chance(0.5) ? { targets: who, fall: int(10, 100) } : { targets: who, damage: [{ dice: `${int(1, 8)}d6`, type: pick(["fire", "acid", "slashing", "radiant", "psychic"]) }], ...(chance(0.4) ? { by: actor().name, source: "Acid Rain", ...maybe(0.9, "level", () => int(1, 4)) } : {}) } }; // (C20) with a level: a spell the tools don't know, cast
    }
    if (chance(0.01)) return { tool: "check", input: { who: bearer("Supreme Sneak").name, ability: pick(["str", "wis", "cha"] as const), skill: "Stealth", dc: 15 } };
    if (slice(2)) return { tool: "condition", input: { who: any().name, add: [pick(conditions)], ...maybe(0.4, "by", () => any().name), ...maybe(0.1, "escape", () => int(8, 15)), ...maybe(0.2, "until", () => pick(["start", "end"])) } };
    if (slice(3)) {
      const who = any(), effects = (s.lasting ?? []).filter((l) => l.on === who.id).map((l) => l.name);
      return { tool: "end", input: { who: who.name, ...maybe(0.8, "what", () => pick([...effects, ...(who.conditions ?? []), "Prone", "Hex"])) } };
    }
    if (slice(2)) { const who = all.find((c) => c.dying) ?? any(); return { tool: "death_save", input: { who: who.name, ...flag(has(who, "Stroke of Luck") ? 0.4 : 0.02, "strokeOfLuck"), ...fated(0.15) } }; }
    if (slice(1.5)) return { tool: "inspire", input: chance(0.3) ? { target: any().name, heroic: true } : { bard: holding((c) => c.uses?.some((u) => u.name === "Bardic Inspiration")).name, target: any().name, ...maybe(0.15, "level", () => int(1, 20)) } }; // (C22) the level is the sheet's: one that differs is refused
    if (slice(0.5) || (s.turn?.tracked && !s.order && chance(0.2))) return { tool: "initiative", input: flag(0.3, "newFight") }; // (C27) a fight begun by named turns gets its order, its turn kept
    if (slice(2)) {
      const who = targets(), short = chance(0.6);
      return { tool: "rest", input: { kind: short ? "short" : "long", who, ...flag(0.6, "fightOver"), ...(short ? { ...maybe(0.3, "spend", () => [{ who: who[0], count: 1 }]), ...maybe(0.2, "recover", () => [{ who: who[0], levels: [int(1, 3)] }]) } : {}) } };
    }
    return { tool: "turn", input: {} };
  };
}
