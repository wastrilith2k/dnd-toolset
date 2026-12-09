// Short and Long Rests (2024). A Short Rest spends Hit Point Dice: each die rolled plus the CON modifier, at least 1 HP a die. A Long Rest brings
// back all HP and all spent Hit Point Dice, ends temporary HP, and takes a level of Exhaustion off. Either needs at least 1 HP to start. Rules
// paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0
// (https://creativecommons.org/licenses/by/4.0/legalcode).
import { roll } from "./dice.ts";
import type { Rng } from "./dice.ts";
import { endConcentration, endLasting } from "./lasting.ts";
import { find, names } from "./scene.ts";
import { restWild } from "./wildshape.ts";
import { formOf } from "./forms.ts";
import { restEnds } from "./rest-ends.ts";
import { restUses } from "./uses.ts";
import { SHORT_BACK } from "./freecast.ts";
import type { Combatant, Outcome, Scene } from "./types.ts";
import { has } from "./conditions.ts";
import { classLevel } from "./sheet.ts";

/** kind: short or long; who: the creatures resting; spend (a Short Rest): Hit Point Dice a rester spends, count of them, of die's size ("d10"; left
 * out: the biggest it has left first) */
export interface RestInput { /** the fight is over: its turn tracking ends, and the rest starts */ fightOver?: boolean; kind: "short" | "long"; who: string[]; spend?: { who: string; count: number; die?: string }[]; recover?: { who: string; levels: number[] }[] }
export interface RestResult { kind: "short" | "long"; rested: { who: string; hp: number; healed: number; hitDice?: string }[]; text: string }

const dice = (c: Combatant) => (c.hitDice ?? []).map((h) => `${h.left}/${h.max} d${h.die}`).join(", ");

/** (C25) fightOver is the caller's word (the library has no sides): the creatures still up that don't rest are named, so a fight ended with
 * an enemy standing shows in the result. ponytail: a note, not a refusal, until the scene has sides */
const standing = (s: Scene, resting: Combatant[]): string => {
  const up = s.combatants.filter((c) => c.hp > 0 && !c.dead && !resting.includes(c)).map((c) => c.name);
  return up.length ? ` ${up.join(", ")} ${up.length > 1 ? "are" : "is"} still up and not resting: if ${up.length > 1 ? "one is" : "it is"} an enemy, the fight isn't over (call turn to go on).` : "";
};

/** (C25) Indomitable's uses by Fighter level (one at 9, two at 13, three at 17), when the sheet has the level */
export const indomitableUses = (c: Combatant): number | undefined => { const lv = classLevel(c, "fighter"); return lv === undefined || lv < 9 ? undefined : lv >= 17 ? 3 : lv >= 13 ? 2 : 1; };

/** c's pools a rest refills (mutates c's pools): a Recharge, Legendary Resistance and Indomitable (Long), spell slots (Pact Magic's on a Short
 * Rest), Arcane Recovery's use, limited uses and Sorcerous Restoration, Focus Points, Sorcery Points (Long). (C28) Run on a form's kept stat
 * block too. lines: what came back */
function refill(c: Combatant, kind: "short" | "long"): string[] {
  const lines: string[] = [];
  for (const r of c.recharge ?? []) delete r.spent; // a Recharge part comes back on either rest
  // Legendary Resistance and Indomitable: their counts back on a Long Rest
  if (kind === "long") for (const k of ["legendary", "indomitable"] as const) if (c[`${k}Max`] !== undefined) c[k] = c[`${k}Max`]!;
  // (C25) a sheet with its Indomitable count and no maximum: the Fighter's level says how many come back
  if (kind === "long" && c.indomitable !== undefined && c.indomitableMax === undefined && indomitableUses(c)) c.indomitable = indomitableUses(c)!;
  // spell slots: every one on a Long Rest (a created one goes), Pact Magic's on a Short Rest too
  const back = (c.slots ?? []).filter((x) => (kind === "long" || x.pact) && x.left !== x.max);
  for (const x of back) x.left = x.max;
  if (back.length) lines.push(`${c.name}'s ${kind === "long" ? "spell" : "Pact Magic"} slots are back.`);
  if (kind === "long" && typeof c.arcane === "object") delete c.arcane.used;
  const again = restUses(c, kind); // limited uses by their kind, and Sorcerous Restoration (uses.ts)
  if (again) lines.push(again);
  if (c.focus && c.focus.left < c.focus.max) { c.focus.left = c.focus.max; lines.push(`${c.name}'s Focus Points: ${c.focus.max}/${c.focus.max}.`); } // either rest
  if (kind === "long" && c.sorcery) { c.sorcery.left = c.sorcery.max; lines.push(`${c.name}'s Sorcery Points ${c.sorcery.max}/${c.sorcery.max}.`); }
  return lines;
}

/** the rest, for each creature in who. (C27) Its hour or 8 hours pass for the whole scene: the effects it outlasts end, and the result says
 * which (rest-ends.ts). ponytail: features not listed in uses are the app's, as is a reduced HP maximum; a Long Rest ends a rester's every
 * concentration */
export function resolveRest(scene: Scene, input: RestInput, rng: Rng = Math.random): Outcome<RestResult> {
  const s = structuredClone(scene), ons: Combatant[] = [];
  if (!input.who.length) return { error: "Name the creatures that rest." };
  // (C20) "Rolling Initiative" interrupts a rest, Short or Long: none starts while a turn is tracked. fightOver is the caller's word that the
  // fight has ended (the library has no sides to tell by): the turn, the order and the round go, and everyone's reaction is back
  const fought = s.turn?.tracked ? s.combatants.find((c) => c.id === s.turn!.actor)?.name ?? s.turn.actor : undefined;
  if (fought && !input.fightOver) return { error: `A fight is being tracked (${s.round ? `round ${s.round}, ` : ""}${fought}'s turn): a rest can't start in one. If the fight is over, say fightOver: true: it ends the turn tracking, then the rest starts.` };
  if (s.pending) return { error: `A hit is held, waiting for its reaction: land it first (react), then ${input.fightOver ? "the fight can be over" : "the rest can start"}.` };
  if (input.fightOver) { delete s.turn; delete s.order; delete s.round; delete s.rolled; for (const c of s.combatants) delete c.reacted; }
  for (const w of input.who) {
    const c = find(s, w);
    if (!c) return { error: `No combatant "${w}". In the scene: ${names(s)}.` };
    if (ons.includes(c)) return { error: `${c.name} is named twice.` };
    if (c.dead) return { error: `${c.name} is dead.` };
    if (c.hp < 1) return { error: `${c.name} has 0 HP: a rest needs at least 1 HP to start (heal it, or stabilize it and wait).` };
    ons.push(c);
  }
  // (C27) what the rest outlasts ends, on anyone. (C28) A form too, only when its own time runs out (Animal Shapes' 24 hours, Polymorph's
  // concentration hour, a Wild Shape's hours); a Long Rest's sleep ends a resting Druid's Wild Shape, whose uses come back (wildshape.ts)
  const ended = restEnds(s, input.kind, input.kind === "long" ? ons : []);
  const shed = [ended].filter(Boolean);
  const wilds = new Map(ons.map((c) => [c, restWild(s, c, input.kind)] as const));
  if (input.kind === "long" && input.spend?.length) return { error: "A Long Rest brings back every Hit Point Die and all HP: spending them is a Short Rest's." };
  const spent = new Map<Combatant, number[]>(), lines: string[] = [...(fought ? [`The fight is over: its turn order ends.${standing(s, ons)}`] : []), ...shed];
  for (const x of input.spend ?? []) {
    const c = find(s, x.who);
    if (!c || !ons.includes(c)) return { error: `${c?.name ?? x.who} isn't resting: name it in who.` };
    if (!Number.isInteger(x.count) || x.count < 1) return { error: "count is a whole number of Hit Point Dice, 1 or more." };
    if (!c.hitDice?.length) return { error: `${c.name} has no Hit Point Dice in the scene (hitDice).` };
    if (c.checks?.con === undefined) return { error: `${c.name} has no CON modifier in the scene (checks.con): each Hit Point Die adds it.` };
    const size = x.die === undefined ? undefined : Number(/^\s*d?(\d+)\s*$/i.exec(x.die)?.[1]);
    if (size !== undefined && !c.hitDice.some((h) => h.die === size)) return { error: `${c.name} has no ${x.die} Hit Point Dice: it has ${dice(c)}.` };
    const pool = c.hitDice.filter((h) => size === undefined || h.die === size).sort((a, b) => b.die - a.die), left = pool.reduce((n, h) => n + h.left, 0);
    if (x.count > left) return { error: `${c.name} has ${left} ${size ? `d${size} ` : ""}Hit Point Dice left, not ${x.count}: ${dice(c)}.` };
    const got = spent.get(c) ?? [];
    for (let i = 0; i < x.count; i++) { const h = pool.find((p) => p.left > 0)!; h.left--; got.push(h.die); }
    spent.set(c, got);
  }
  // Arcane Recovery (a Wizard's, on a Short Rest): spent slots back, their levels adding to at most half the Wizard level rounded up, none of 6+
  const recovered = new Map<Combatant, string>();
  for (const x of input.recover ?? []) {
    const c = find(s, x.who);
    if (!c || !ons.includes(c)) return { error: `${c?.name ?? x.who} isn't resting: name it in who.` };
    if (input.kind !== "short") return { error: "Arcane Recovery is a Short Rest's (a Long Rest brings back every slot)." };
    // (C23b) Natural Recovery (the trait): "recover expended spell slots ... a combined level that is equal to or less than half your Druid
    // level (round up), and none of the slots can be level 6 or higher", once a Long Rest (spent)
    // (C27) arcane is { level, used? }: another shape (true) is no Arcane Recovery, and auditScene says so
    const arcane = typeof c.arcane === "object" && typeof c.arcane?.level === "number" ? c.arcane : undefined;
    const druid = !arcane && has(c.traits, "natural recovery") ? c.wild?.level ?? classLevel(c, "druid") : undefined, what = druid !== undefined ? "Natural Recovery" : "Arcane Recovery";
    const rec = arcane ?? (druid !== undefined ? { level: druid, used: has(c.spent, "natural recovery (slots)") } : undefined);
    if (!rec || !c.slots) return { error: `${c.name} has no Arcane Recovery in the scene (arcane, with slots), nor Natural Recovery (the trait, with wild or level, and slots).` };
    if (rec.used) return { error: `${c.name} has used ${what}: once between Long Rests.` };
    const most = Math.ceil(rec.level / 2), sum = x.levels.reduce((n, l) => n + l, 0);
    if (!x.levels.length) return { error: "Name the slot levels Arcane Recovery brings back." };
    if (x.levels.some((l) => l >= 6)) return { error: "Arcane Recovery brings back no slot of level 6 or higher." };
    if (sum > most) return { error: `Arcane Recovery brings back slot levels adding to at most ${most} for a level ${rec.level} ${druid !== undefined ? "Druid" : "Wizard"}, not ${sum}.` };
    for (const level of x.levels) {
      const slot = c.slots.find((y) => y.level === level && !y.pact && y.left < y.max);
      if (!slot) return { error: `${c.name} has no spent level ${level} slot to recover.` };
      slot.left += 1;
    }
    if (arcane) arcane.used = true; else c.spent = [...(c.spent ?? []), "Natural Recovery (slots)"];
    recovered.set(c, `${what}: ${c.name} regains ${x.levels.map((l) => `a level ${l} slot`).join(" and ")}.`);
  }
  const rested: RestResult["rested"] = [];
  if (s.turn) delete s.turn.felled; // a rest is later than any drop: Hex can move
  for (const c of ons) {
    const was = c.hp;
    delete c.relentless; // Relentless Rage's DC is back to 10
    const woke = endLasting(s, (l) => l.on === c.id && l.name === "Knocked Out"); // a knocked out creature's Short Rest ends its Unconscious
    if (woke) lines.push(woke.trim());
    if (input.kind === "long") {
      const taxed = endLasting(s, (l) => l.on === c.id && !!l.untilRest); // Resurrection's toll
      if (taxed) lines.push(taxed.trim());
      if (c.maxHpLoss) { c.maxHp += c.maxHpLoss; delete c.maxHpLoss; } // Harm's loss
      // Raise Dead's penalty to D20 Tests falls by 1
      for (const l of (s.lasting ?? []).filter((x) => x.on === c.id && x.penalty)) {
        l.penalty! -= 1;
        l.mods = l.penalty ? { attack: `-${l.penalty}`, save: `-${l.penalty}`, check: { dice: `-${l.penalty}` } } : undefined;
        if (!l.penalty) s.lasting = s.lasting!.filter((x) => x !== l);
      }
      if (s.lasting && !s.lasting.length) delete s.lasting;
    }
    if (input.kind === "long") delete c.prayed; // Prayer of Healing can reach it again
    if (input.kind === "long") delete c.spent; // (C23b) the once-a-Long-Rest traits
    else if (c.spent) { c.spent = c.spent.filter((x) => !SHORT_BACK.includes(x.trim().toLowerCase())); if (!c.spent.length) delete c.spent; } // (C25)
    // (C23b) Resourceful: "You gain Heroic Inspiration whenever you finish a Long Rest"
    if (input.kind === "long" && has(c.traits, "resourceful") && !c.heroic) { c.heroic = true; lines.push(`Resourceful: ${c.name} has Heroic Inspiration.`); }
    const wild = wilds.get(c);
    lines.push(...refill(c, input.kind));
    if (recovered.has(c)) lines.push(recovered.get(c)!);
    // (C28) a rester still in a form: the stat block the form keeps for its end (was: its own slots, uses, Focus, Sorcery Points, Recharge,
    // Legendary Resistance) is refilled too. Its HP and Hit Point Dice are its own throughout ("retains ... Hit Points; Hit Point Dice")
    const form = formOf(s, c), own = form?.was;
    if (own) {
      const view = { ...own, name: c.name, level: c.level, levels: c.levels } as Combatant, more = refill(view, input.kind); // nested pools shared with own
      for (const k of ["legendary", "indomitable"] as const) if (view[k] !== undefined) own[k] = view[k];
      if (more.length) lines.push(`For when ${c.name}'s ${form!.form ?? "Beast"} form ends: ${more.join(" ")}`);
    }
    if (input.kind === "long") {
      c.hp = c.maxHp;
      for (const h of c.hitDice ?? []) h.left = h.max;
      const parts = [`${c.name} regains all HP: ${c.hp}/${c.maxHp}`];
      if (c.hitDice?.length) parts.push("and all its Hit Point Dice");
      let more = "";
      if (c.tempHp) { delete c.tempHp; more += ` Its temporary HP end.`; }
      if (c.exhaustion) { c.exhaustion -= 1; if (!c.exhaustion) delete c.exhaustion; more += ` Exhaustion ${c.exhaustion ?? 0}.`; }
      if (c.deathSaves) c.deathSaves = { success: 0, fail: 0 };
      for (const l of s.lasting ?? []) if (l.by === c.id) delete l.lethargy; // a rest is no Haste ending: no lethargy
      more += endConcentration(s, c, " (the Long Rest)");
      lines.push(`${parts.join(" ")}.${more}`);
    } else {
      if (c.exhaustion && has(c.traits, "tireless")) { c.exhaustion -= 1; lines.push(`Tireless: ${c.name}'s Exhaustion ${c.exhaustion}.`); if (!c.exhaustion) delete c.exhaustion; }
      const got = spent.get(c) ?? [];
      const rolls = got.map((d) => { const r = roll(`1d${d}`, rng).total; return { d, r, hp: Math.max(1, r + c.checks!.con!) }; });
      const sum = rolls.reduce((n, x) => n + x.hp, 0), con = c.checks?.con ?? 0;
      c.hp = Math.min(c.maxHp, c.hp + sum);
      lines.push(got.length
        ? `${c.name} spends ${got.length} Hit Point ${got.length === 1 ? "Die" : "Dice"}: ${rolls.map((x) => `d${x.d} ${x.r}${con < 0 ? con : `+${con}`}${x.r + con < 1 ? " (at least 1)" : ""}`).join(", ")} = ${sum}. ${c.name} ${c.hp}/${c.maxHp} HP (${dice(c)} left).`
        : `${c.name} rests, spending no Hit Point Dice.`);
    }
    if (wild) lines.push(wild);
    rested.push({ who: c.name, hp: c.hp, healed: c.hp - was, ...(c.hitDice?.length ? { hitDice: dice(c) } : {}) });
  }
  return { scene: s, result: { kind: input.kind, rested, text: `${input.kind === "long" ? "Long" : "Short"} Rest. ${lines.join(" ")}` } };
}
