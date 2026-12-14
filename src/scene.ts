// Finding combatants and changing their HP. Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC
// (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
import { roll, rollPart } from "./dice.ts";
import type { Rng } from "./dice.ts";
import { hurt } from "./defenses.ts";
import { afterDamage, kill, revive } from "./death.ts";
import { armored, bearing, checkActs, concentrationSave, damageSaves, endLasting, release } from "./lasting.ts";
import { saveThrow } from "./saves.ts";
import type { Thrown } from "./saves.ts";
import { has } from "./conditions.ts";
import { pierces } from "./boons.ts";
import { rally } from "./capstones.ts";
import { resolvePending } from "./pending.ts";
import { classLevel } from "./sheet.ts";
import { bonded } from "./wards.ts";
import { afterHurt } from "./forms.ts";
import { touchParts } from "./actions.ts";
import type { Combatant, Scene } from "./types.ts";

const key = (s: string) => s.trim().toLowerCase();

/** a combatant by id or name, trimmed, any case: models write "goblin 2 " as often as "Goblin 2" */
export const find = (scene: Scene, who: string): Combatant | undefined =>
  scene.combatants.find((c) => key(c.id) === key(who)) ?? scene.combatants.find((c) => key(c.name) === key(who));

/** the combatants' names, for an error that tells the model what it can use */
export const names = (scene: Scene) => scene.combatants.map((c) => c.name).join(", ");

/** damage on c (mutates it): temporary HP first, then HP, never below 0. lost: what got past the temporary HP */
export function applyDamage(c: Combatant, amount: number): { dropped: boolean; lost: number } {
  const soak = Math.min(c.tempHp ?? 0, amount);
  if (c.tempHp !== undefined) c.tempHp -= soak;
  const wasUp = c.hp > 0;
  c.hp = Math.max(0, c.hp - (amount - soak));
  return { dropped: wasUp && c.hp === 0, lost: amount - soak };
}

/** parts through on's defenses, merged by type (Resistance halves a type's total, not each part of it: 3 fire + 3 fire resisted is 3); halve:
 * the whole halved first (a successful save, Uncanny Dodge) */
export const defended = (on: Combatant, parts: { amount: number; type: string }[], halve = false, less?: Map<string, number>, pierce = false) => {
  const byType = new Map<string, number>();
  for (const p of parts) byType.set(p.type.toLowerCase(), (byType.get(p.type.toLowerCase()) ?? 0) + p.amount);
  return hurt([...byType].map(([type, amount]) => ({ amount, type })), on, halve, less, pierce);
};

/** parts onto on: through its defenses and its effects' (defended, armored), onto its HP (mutates s and on), then the 0 HP rules for a creature
 * that makes death saves (death.ts: dying, a failure, dead), its concentration (a CON save, or 0 HP ends it) and any effect whose save comes again
 * on damage (Hideous Laughter). halve: a successful save's half, Uncanny Dodge's; crit: a Critical Hit's (two death save failures); prior: the
 * same hit's earlier damage and concentration save (a smite after its hit). amount: the parts' sum after any halving, before the defenses;
 * dealt: what landed; conc: the concentration save made. text: what landed, its HP, the marks that can move off it once it drops, and the saves.
 * by: who deals it, when a rule of the dealer's changes the defenses (Overcome Defenses, first: before any Resistance is counted). ponytail: a
 * smite's Radiant or Force and a tick pass no dealer (none is Bludgeoning, Piercing or Slashing) */
export function land(s: Scene, on: Combatant, parts: { amount: number; type: string }[], rng: Rng, o: { halve?: boolean; crit?: boolean; knockOut?: boolean; prior?: { dealt: number; conc?: { total?: number } }; by?: Combatant } = {}) {
  const before = on.hp, less = new Map<string, number>();
  // the Resistance cantrip: damage of its type taken falls by its die, once a turn
  let eased = "";
  // (C21) a creature covered in oil (a thrown Oil flask) takes 5 more Fire damage from the next Fire damage it takes, and the oil is gone
  const oil = (s.lasting ?? []).find((l) => l.on === on.id && l.oil);
  if (oil && !has(on.immune, "fire") && parts.some((p) => p.type.trim().toLowerCase() === "fire" && p.amount > 0)) { // (immune: nothing burns, the oil stays)
    parts = [...parts, { amount: o.halve ? 10 : 5, type: "fire" }]; // (the 5 is no part of what a save halves)
    s.lasting = s.lasting!.filter((l) => l !== oil);
    if (!s.lasting.length) delete s.lasting;
    eased += ` Oil: the burning oil adds 5 Fire damage.`;
  }
  for (const l of (s.lasting ?? []).filter((x) => x.on === on.id && x.reduce)) {
    const key = `${on.id}:${l.name}`, type = l.reduce!.type, of = parts.filter((p) => p.type.trim().toLowerCase() === type);
    if (s.turn?.warded?.includes(key) || defended(armored(s, on), of, o.halve).amount <= 0) continue;
    const off = Math.min(of.reduce((n, p) => n + p.amount, 0), roll(l.reduce!.dice, rng).total);
    less.set(type, (less.get(type) ?? 0) + off);
    eased += ` ${l.name}: ${off} less.`;
    if (s.turn) s.turn.warded = [...(s.turn.warded ?? []), key];
  }
  const h = defended(armored(s, on), parts, o.halve, less, pierces(o.by));
  const hit = applyDamage(on, h.amount), lost = hit.lost;
  let dropped = hit.dropped, fort = "";
  // Knocking Out a Creature: a melee attack that would reduce it to 0 HP leaves 1 HP and the Unconscious condition, which ends at a Short Rest, on any
  // healing, or with first aid (a DC 10 Wisdom (Medicine) check)
  if (dropped && o.knockOut) {
    on.hp = 1;
    dropped = false;
    if (!has(on.conditions, "unconscious")) on.conditions = [...(on.conditions ?? []), "Unconscious"];
    if (!(s.lasting ?? []).some((l) => l.on === on.id && l.name === "Knocked Out")) s.lasting = [...(s.lasting ?? []), { name: "Knocked Out", by: on.id, on: on.id, conditions: ["Unconscious"] }];
    fort += ` ${on.name} is knocked out instead: 1 HP and Unconscious until a Short Rest, any healing, or first aid (a DC 10 Wisdom (Medicine) check).${checkActs(s, on)}`; // Unconscious: its concentration ends
  }
  // Undead Fortitude: dropped to 0 by damage that isn't Radiant or a Critical Hit, a CON save (DC 5 + the damage) leaves it at 1 HP
  if (dropped && has(on.traits, "undead fortitude") && !o.crit && !parts.some((p) => p.type.trim().toLowerCase() === "radiant" && p.amount > 0)) {
    const t = saveThrow(s, on, "con", 5 + h.amount, rng) as Thrown;
    fort = ` Undead Fortitude: ${t.text}${t.saved ? `, ${on.name} drops to 1 HP instead` : ""}.`;
    if (t.saved) { on.hp = 1; dropped = false; }
  }
  // Relentless Rage: a raging creature dropped to 0 (not killed outright) makes a CON save, DC 10 and 5 more for each use since its last rest,
  // and stays up at twice its Barbarian level (C28: classLevel, not the character's)
  const outright = !!on.deathSaves && lost - before >= on.maxHp, raging = bearing(s, on).some((l) => l.name === "Rage") // not while it lapses (Incapacitated)
    || !!s.lasting?.some((l) => l.on === on.id && l.name === "Rage" && l.lapse === "out"); // Persistent Rage lapses at 0 HP itself: it was running when the blow landed
  const barb = classLevel(on, "barbarian");
  if (dropped && !outright && raging && barb && has(on.traits, "relentless rage")) {
    const dc = 10 + 5 * (on.relentless ?? 0), t = saveThrow(s, on, "con", dc, rng) as Thrown;
    on.relentless = (on.relentless ?? 0) + 1;
    fort += ` Relentless Rage: ${t.text}${t.saved ? `, ${on.name} stays up at ${Math.min(on.maxHp, 2 * barb)} HP` : ""}.`;
    if (t.saved) { on.hp = Math.min(on.maxHp, 2 * barb); dropped = false; }
  }
  // (C23b) Relentless Endurance: "reduced to 0 Hit Points but not killed outright, you can drop to 1 Hit Point instead. Once you use this
  // trait, you can't do so again until you finish a Long Rest". ponytail: always taken at the first drop; a decline input if a player wants to save it
  if (dropped && !outright && has(on.traits, "relentless endurance") && !has(on.spent, "relentless endurance")) {
    on.hp = 1; dropped = false; on.spent = [...(on.spent ?? []), "Relentless Endurance"];
    fort += ` Relentless Endurance: ${on.name} drops to 1 HP instead (used until it finishes a Long Rest).`;
  }
  // Death Ward: the first drop to 0 HP leaves 1 HP instead, and the spell ends
  const ward = dropped ? (s.lasting ?? []).find((l) => l.on === on.id && l.ward) : undefined;
  if (ward?.name === "Gift of the Protectors") { const giver = find(s, ward.by ?? ""); if (giver) giver.spent = [...(giver.spent ?? []), ward.name]; } // (C23b) "Once this magic is triggered, no creature can benefit from it until you finish a Long Rest"
  if (ward) { on.hp = 1; dropped = false; fort += ` ${ward.name}: ${on.name} drops to 1 HP instead, and it ends.${endLasting(s, (l) => l === ward || (ward.name === "Gift of the Protectors" && l.name === ward.name && l.by === ward.by))}`; } // (C23b) the gift is triggered once for every name on the page
  // at 0 HP all of it is damage taken, temporary HP's share too
  if (dropped && s.turn) s.turn.felled = [...(s.turn.felled ?? []), on.id];
  const dying = afterDamage(on, before, before > 0 ? lost : h.amount, o.crit) + (dropped ? release(s, on) : "");
  const moves = dropped ? (s.marks ?? []).filter((m) => m.on === on.id).map((m) => ` ${m.spell} can move to another creature (a Bonus Action).`).join("") : "";
  // Regeneration's stop types (a Troll's acid and fire) switch it off on its next turn
  if (on.regenerate?.stop && parts.some((p) => p.amount > 0 && has(on.regenerate!.stop, p.type.trim().toLowerCase())) && h.amount > 0) on.regenOff = true;
  // a creature that regenerates from 0 HP isn't dead there: Unconscious until its turn, when it regenerates or dies
  if (dropped && on.regenerate?.zero && !on.deathSaves && !has(on.conditions, "unconscious")) on.conditions = [...(on.conditions ?? []), "Unconscious"];
  const regen = !dropped || !on.regenerate?.zero ? "" : on.regenOff ? ` Its Regeneration is off: it dies at the start of its turn unless healed first.`
    : ` It regenerates at the start of its turn${on.regenerate.stop?.length ? ` unless it takes ${on.regenerate.stop.join(" or ")} damage first, else it dies then` : ""}.`;
  // a smite after its hit is that hit's damage: one damage-triggered save (Hideous Laughter), made on the hit unless it dealt none
  const c = concentrationSave(s, on, h.amount, rng, o.prior), again = h.amount > 0 && on.hp > 0 && !(o.prior && o.prior.dealt > 0) ? damageSaves(s, on, rng) : "";
  if (h.amount > 0 && on.regenerate?.stop && parts.some((p) => p.amount > 0 && has(on.regenerate!.stop, p.type.trim().toLowerCase()))) on.regenOff = true; // (a smite's part too)
  const hurt = h.amount > 0 ? (s.lasting ?? []).filter((l) => l.on === on.id && l.hurtEnds) : [];
  const broke = hurt.map((l) => ` ${l.name} ends on ${on.name} (damage).`).join("") + endLasting(s, (l) => hurt.includes(l));
  const shed = afterHurt(s, on); // a form that ends at 0 temporary HP (Polymorph), or with its bearer out of play (forms.ts): before the bond's share
  const shared = bonded(s, on, h.amount, dropped, rng); // Warding Bond, last: its caster takes the same amount (wards.ts)
  return { amount: h.halved, dealt: h.amount, dropped, ...(c.conc ? { conc: c.conc } : {}),
    text: `${h.amount} dealt${h.note}.${eased}${fort} ${on.name} ${on.hp}/${on.maxHp} HP${dropped ? ", down" : ""}.${dying}${regen}${moves}${c.text}${again}${broke}${shed}${shared}` };
}

/** c's own d20 from the model, refused for a creature that isn't a player once the scene marks any (`player`): the tool rolls the rest's dice */
export const notPlayer = (s: Scene, c: Combatant): { error: string } | undefined =>
  s.combatants.some((x) => x.player) && !c.player ? { error: `${c.name} isn't a player character: the tool rolls its dice (d20 is a player's own).` } : undefined;

/** on's HP maximum lowered by a drain of dealt damage, never below 1, until a Long Rest or Greater Restoration (mutates on): Harm, Life Drain */
export function lowerMax(on: Combatant, dealt: number): string {
  const loss = Math.min(dealt, on.maxHp - 1);
  if (loss <= 0) return "";
  on.maxHp -= loss;
  on.maxHpLoss = (on.maxHpLoss ?? 0) + loss;
  on.hp = Math.min(on.hp, on.maxHp);
  return ` ${on.name}'s HP maximum falls by ${loss} to ${on.maxHp}.`;
}

/** a drain after damage (mutates on): all of what was dealt, or one type's share of it. ponytail: a halved mixed hit counts the type before the halving, capped at what was dealt */
export const drain = (s: Scene, on: Combatant, dealt: number, parts: { amount: number; type: string }[], by: boolean | string | undefined): string =>
  by ? lowerMax(on, typeof by === "string" ? Math.min(dealt, defended(armored(s, on), parts.filter((x) => x.type.trim().toLowerCase() === by.trim().toLowerCase())).amount) : dealt) : "";

/** the retaliation of on's effects (Fire Shield) on by, who hit on with a melee attack roll from within 5 ft (mutates s): text */
export function retaliate(s: Scene, by: Combatant, on: Combatant, rng: Rng): string {
  let text = "";
  for (const fs of (s.lasting ?? []).filter((x) => x.on === on.id && x.retaliate)) {
    const back = rollPart(fs.retaliate!.dice, rng), hurt = land(s, by, [{ amount: back.total, type: fs.retaliate!.type }], rng);
    text += ` ${fs.name}: ${back.text} ${fs.retaliate!.type} on ${by.name}. ${hurt.text}`;
  }
  for (const p of touchParts(on, rng)) { // (C23b) a stat block's touch action (Heated Body)
    const hurt = land(s, by, [{ amount: p.r.total, type: p.type }], rng);
    text += ` ${p.name}: ${p.r.text} ${p.type} on ${by.name}. ${hurt.text}`;
  }
  return text;
}

/** a fresh turn for actor (an id or name), on s itself: the actor's effects (the masteries' and the lasting ones with a count) that end at its
 * turn's start go, the rest count one down. text: the conditions that went with them.
 * ponytail: a creature out of play still counts down as its place in the order passes (turns.ts); one the app removes from the scene, or from a
 * scene with no order, doesn't: drop its effects when removing it */
export function beginTurn(s: Scene, actor: string, rng?: Rng): string {
  const who = find(s, actor), id = who?.id ?? actor;
  if (who) { delete who.reacted; delete who.legendarySpent; delete who.legendaryTurn; delete who.prowess; } // its reaction, legendary actions and Peerless Aim come back
  let charged = ""; // its spent Recharge abilities roll their d6 (with an rng: nextTurn, startTurn, an attack's turn start)
  for (const r of rng ? who?.recharge ?? [] : []) {
    if (!r.spent) continue;
    const d = roll("1d6", rng!), back = d.total >= r.min;
    if (back) delete r.spent;
    charged += ` ${r.name}: recharge ${d.text}, ${back ? "back" : `not back (it needs ${r.min}+)`}.`;
  }
  s.turn = { actor: id };
  for (const l of s.lasting ?? []) if (l.each === "confusion" && l.on === id) l.bars = ["bonus", "reaction"]; // (C30) the last turn's d10 is over
  if (s.lasting?.some((l) => l.thisTurn)) s.lasting = s.lasting.filter((l) => !l.thisTurn);
  for (const c of s.combatants) delete c.halves; // an ability's second half comes with its first, not a turn later
  return charged + countDown(s, id) + (who ? regenerate(s, who) + rally(s, who) : ""); // (Heroic Rally at every turn start, the fallback ones too)
}

/** a turn start of id's, for its timed effects (mutates s): the masteries' and the lasting ones with a count that end now go, the rest count one
 * down. A dead creature's place in the order does this too (turns.ts): what lasts to its turns still runs out. text: what ended */
export function countDown(s: Scene, id: string): string {
  if (s.effects) s.effects = s.effects.filter((e) => e.by !== id || e.left > 0).map((e) => (e.by === id ? { ...e, left: e.left - 1 } : e));
  // an endOf effect ends at the end of by's turn (turns.ts endTurn); without that call (startTurn), at the start of the one after, as a fallback
  const ended = s.lasting?.filter((l) => l.by === id && l.left !== undefined && (l.endOf ? l.left < 0 : l.left <= 0)) ?? [], text = endLasting(s, (l) => ended.includes(l));
  if (s.lasting) s.lasting = s.lasting.map((l) => (l.by === id && l.left !== undefined ? { ...l, left: l.left - 1 } : l));
  return ended.map((l) => ` ${l.name} ends on ${find(s, l.on)?.name ?? l.on}.`).join("") + text;
}

/** who's Regeneration at the start of its turn (mutates s): its HP back, unless a stop type's damage switched it off, an effect bars regaining
 * HP (Chill Touch), or it needs 1 HP and is at 0; back from 0 HP it wakes (Prone). One that works at 0 HP dies when it starts its turn at 0 and
 * doesn't regenerate */
function regenerate(s: Scene, who: Combatant): string {
  const r = who.regenerate, off = !!who.regenOff, barred = bearing(s, who).find((l) => l.noHeal);
  delete who.regenOff;
  if (!r || who.dead) return "";
  if (off || barred || (who.hp <= 0 && !r.zero)) {
    const why = barred ? `${barred.name}: it can't regain HP` : off ? "it took " + (r.stop ?? []).join(" or ") + " damage" : "";
    return who.hp <= 0 && r.zero ? ` ${who.name} doesn't regenerate at 0 HP (${why}): it dies.${kill(s, who)}` : why ? ` ${who.name}'s Regeneration doesn't work this turn (${why}).` : "";
  }
  const was = who.hp;
  who.hp = Math.min(who.maxHp, who.hp + r.hp);
  if (was <= 0 && who.hp > 0) revive(who);
  const woke = who.hp > was ? endLasting(s, (l) => l.on === who.id && l.name === "Knocked Out") : ""; // any healing ends a knock-out
  return who.hp > was ? ` Regeneration: ${who.name} regains ${who.hp - was} HP: ${who.hp}/${who.maxHp}${was <= 0 ? ", and wakes (Prone)" : ""}.${woke}` : "";
}

/** a fresh turn for actor, tracked: the app calls it from its initiative order, and until its next call an attack by anyone else is off-turn
 * (an opportunity attack), whether or not the model says reaction */
export const startTurn = (scene: Scene, actor: string, rng: Rng = Math.random): Scene => {
  let s = structuredClone(scene);
  // (C21 review) a hit still held (attack holds one by itself now) lands as it is: its target took no reaction. The app that wants the text
  // answers it with react first; no tool starts a turn over one. A hit whose attacker or target is gone is dropped
  if (s.pending) { const landed = resolvePending(s, { kind: "none" }, rng); if ("scene" in landed) s = landed.scene; }
  delete s.pending;
  beginTurn(s, actor, rng);
  s.turn!.tracked = true;
  return s;
};
