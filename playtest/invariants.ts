// What must hold after every call, whatever the player did. Each is a rule or the library's own promise; a broken one is a bug (or a wrong check
// here: fix whichever is wrong).
import { BEASTS } from "../src/beasts.ts";
import { HIGH_BEASTS } from "../src/beasts-high.ts";
import { KEPT } from "../src/forms.ts";
import { cantAct, inPlay } from "../src/conditions.ts";
import { wildUses } from "../src/wildshape.ts";
import type { Combatant, Scene } from "../src/types.ts";
import { table } from "./party.ts";

const home = table();
const ALL_BEASTS = { ...BEASTS, ...HIGH_BEASTS };
const BEAST_STATS = new Set(Object.values(ALL_BEASTS).map((b) => `${b.ac} ${JSON.stringify(b.attacks)}`));
// keys the tools add to or take off a creature in ordinary play: not part of "its own stat block came back whole"
const COMES_AND_GOES = new Set(["regenOff", "legendarySpent", "legendaryTurn", "legendaryMax", "indomitableMax"]);
const statKeys = (c: Combatant) => Object.keys(c).filter((k) => !KEPT.has(k) && !COMES_AND_GOES.has(k) && (c as unknown as Record<string, unknown>)[k] !== undefined).sort().join(" ");
/** a creature's traits, and under a spell's form those it has at home: the form takes them away for a while, and what it did with one before (a mark's die, Peerless Aim) stands */
const traitsOf = (s: Scene, id: string, at: Scene) => ((s.lasting ?? []).some((l) => l.on === id && !!l.form) ? at.combatants : s.combatants).find((x) => x.id === id)?.traits ?? [];
const between = (x: number, lo: number, hi: number) => Number.isFinite(x) && x >= lo && x <= hi;

/** the broken rules in s, [] when none; at: the same creatures as they started (the random playtest's table, or a scenario's own sheets) */
export function broken(s: Scene, at: Scene = home): string[] {
  const bad: string[] = [], by = new Map(s.combatants.map((c) => [c.id, c]));
  const say = (c: Combatant, what: string) => bad.push(`${c.name}: ${what}`);
  for (const c of s.combatants) {
    if (!between(c.hp, 0, c.maxHp)) say(c, `HP ${c.hp} of ${c.maxHp}`);
    if (c.tempHp !== undefined && !between(c.tempHp, 0, 1000)) say(c, `temporary HP ${c.tempHp}`);
    for (const x of c.slots ?? []) if (!between(x.left, 0, x.max + 9)) say(c, `level ${x.level} slots ${x.left} of ${x.max}`);
    for (const u of c.uses ?? []) if (!between(u.left, 0, u.max)) say(c, `${u.name} ${u.left} of ${u.max}`);
    if (c.sorcery && !between(c.sorcery.left, 0, c.sorcery.max)) say(c, `Sorcery Points ${c.sorcery.left}`);
    if (c.focus && !between(c.focus.left, 0, c.focus.max)) say(c, `Focus Points ${c.focus.left}`);
    if (c.wild && !between(c.wild.left, 0, wildUses(c.wild.level))) say(c, `Wild Shape uses ${c.wild.left}`);
    if (c.exhaustion !== undefined && !between(c.exhaustion, 0, 6)) say(c, `Exhaustion ${c.exhaustion}`);
    if ((c.legendarySpent ?? 0) > (c.legendaryActions ?? 0)) say(c, "more legendary actions spent than it has");
    if (c.prowess && !traitsOf(s, c.id, at).includes("Boon of Combat Prowess")) say(c, "Peerless Aim used without the boon");
    const conditions = (c.conditions ?? []).map((k) => k.toLowerCase());
    if (c.deathSaves && c.hp === 0 && !c.dead && !conditions.includes("unconscious") && !(c.immune ?? []).includes("unconscious")) say(c, "at 0 HP and not Unconscious");
    if (new Set(conditions).size !== conditions.length) say(c, `a condition twice: ${c.conditions}`);
    if (c.dead && c.concentrating) say(c, `dead, still concentrating on ${c.concentrating}`);
    if (c.dead && c.hp > 0) say(c, "dead with HP");
    // one that can't act (Incapacitated and the rest, dead) holds no concentration, no grapple and no Beast form
    const stuck = cantAct(c);
    if (stuck && c.concentrating) say(c, `${stuck}, still concentrating on ${c.concentrating}`);
    if (stuck && (s.lasting ?? []).some((l) => l.by === c.id && l.on !== c.id && l.conditions?.some((k) => k.toLowerCase() === "grappled"))) say(c, `${stuck}, still grappling`);
    if (stuck && (s.lasting ?? []).some((l) => l.on === c.id && l.was && l.name === "Wild Shape")) say(c, `${stuck}, still in a Beast form`); // (a spell's form stays: forms.ts)
    // Wild Shape: in the form, the Beast's AC; out of it, its own statistics
    const form = (s.lasting ?? []).find((l) => l.on === c.id && l.was), own = at.combatants.find((x) => x.id === c.id)!;
    // (a spell's form: its Beast's AC and attacks, then the spell attacks Shapechange keeps)
    const beast = form?.form ? ALL_BEASTS[form.form] : undefined;
    if (form && !(beast ? c.ac === beast.ac && JSON.stringify((c.attacks ?? []).slice(0, beast.attacks.length)) === JSON.stringify(beast.attacks) : BEAST_STATS.has(`${c.ac} ${JSON.stringify(c.attacks)}`))) say(c, "in a form without a Beast's statistics");
    if (form && !inPlay(c)) say(c, `out of play, still in its ${form.form ?? "Beast"} form`);
    if (form?.tempEnds && !c.tempHp) say(c, `in ${form.name}'s form with no temporary HP`);
    if ((s.lasting ?? []).filter((l) => l.on === c.id && l.was).length > 1) say(c, "in two forms at once");
    if (!form?.form && c.uses?.some((u) => u.away)) say(c, "out of a spell's form with a use still marked away");
    if (form?.form && (form.was?.uses ?? []).some((u) => !c.uses?.some((x) => x.name === u.name))) say(c, "in a spell's form with one of its own uses unlisted (free to use)");
    if (!form && statKeys(c) !== statKeys(own)) say(c, `out of a form, its stat block's keys are "${statKeys(c)}", not "${statKeys(own)}"`);
    if (!form && (c.ac !== own.ac || JSON.stringify(c.attacks) !== JSON.stringify(own.attacks) || c.attacksPerAction !== own.attacksPerAction || JSON.stringify(c.saves) !== JSON.stringify(own.saves)))
      say(c, "out of a form, its own statistics didn't come back");
  }
  for (const l of s.lasting ?? []) {
    const on = by.get(l.on), caster = by.get(l.by);
    if (!on || !caster) { bad.push(`${l.name}: on or by someone not in the scene`); continue; }
    if (l.conc && caster.concentrating !== l.name) bad.push(`${l.name} on ${on.name} needs ${caster.name}'s concentration, which is ${caster.concentrating ?? "on nothing"}`);
    // C18: Mirror Image has 1 to 3 duplicates while it lasts; a Warding Bond is between two creatures, its caster alive; a readied spell is held
    // by its own caster, with concentration, until its next turn
    if (l.images !== undefined && !between(l.images, 1, 3)) bad.push(`${l.name} on ${on.name} with ${l.images} duplicates`);
    if (l.name === "Warding Bond" && l.mods?.resist?.includes("all") && (on === caster || caster.dead)) bad.push(`Warding Bond on ${on.name} by ${caster.name}, who is ${on === caster ? "its own target" : "dead"}`);
    if (l.held && (on !== caster || !l.conc || l.left === undefined || !between(l.held.level, 0, 9))) bad.push(`${l.name} held by ${caster.name}: on ${on.name}, conc ${l.conc}, left ${l.left}, level ${l.held.level}`);
    // (C28) unless an immunity on it suppresses it
    const hushed = (k: string) => (s.lasting ?? []).some((x) => x.on === l.on && x.suppressed?.some((y) => y.name.toLowerCase() === k.toLowerCase()));
    for (const k of l.conditions ?? []) if (!(on.conditions ?? []).some((x) => x.toLowerCase() === k.toLowerCase()) && !hushed(k)) bad.push(`${l.name} holds ${k} on ${on.name}, who doesn't have it`);
  }
  for (const m of s.marks ?? []) if (by.get(m.by)?.concentrating !== m.spell) bad.push(`${m.spell} on ${m.on} without ${m.by}'s concentration`);
  // Foe Slayer: Hunter's Mark's die is a d10 for its holder, a d6 for anyone else
  for (const m of s.marks ?? []) if (m.spell === "Hunter's Mark" && (m.die === "1d10") !== traitsOf(s, m.by, at).includes("Foe Slayer")) bad.push(`Hunter's Mark by ${m.by} with a ${m.die}`);
  // Beast Spells: a Wild Shape bars spells below Druid level 18 only
  for (const l of s.lasting ?? []) if (l.was && l.name === "Wild Shape" && !!l.noSpells !== ((by.get(l.on)?.wild?.level ?? 0) < 18)) bad.push(`Wild Shape on ${l.on}: noSpells ${!!l.noSpells} at Druid level ${by.get(l.on)?.wild?.level}`);
  const t = s.turn, actor = t && by.get(t.actor);
  if (t?.tracked && actor?.attacksPerAction !== undefined) {
    const actions = (t.attacks ? t.actions ?? 1 : 0) + (t.magic ? 1 : 0) + (t.acted ? 1 : 0);
    if (actions > 1 + (t.surged ? 1 : 0) + (t.hasted ? 1 : 0)) bad.push(`${actor.name} took ${actions} actions (attacks ${t.attacks ?? 0} in ${t.actions ?? 1}, Magic ${t.magic}, other ${t.acted}; surged ${!!t.surged}, Haste ${!!t.hasted})`);
  }
  return bad;
}

/** every slot c has left, for the one-slot-a-turn check */
export const slotsLeft = (c: Combatant) => (c.slots ?? []).reduce((n, x) => n + x.left, 0);
