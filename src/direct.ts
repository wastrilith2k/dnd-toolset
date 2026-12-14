// Damage with no attack roll and no save (Magic Missile's darts, a fall, a trap, a hit's rider), and conditions put on directly (a hit's Grappled,
// Stunning Strike's Stunned), until ended or until the start or end of a creature's next turn. Rules paraphrased from the System Reference
// Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
import { rollPart } from "./dice.ts";
import type { Rng } from "./dice.ts";
import { cantAct, exhaustion, has, inPlay, title } from "./conditions.ts";
import { barredBy, legendaryOf, takeMagic } from "./economy.ts";
import { castSlot } from "./slots.ts";
import { castAs } from "./cast.ts";
import { badCondition, badDamageType } from "./names.ts";
import { heldLevel } from "./ready.ts";
import { kill } from "./death.ts";
import { armored, bearing, charmedBy, checkActs, reveal, endLasting } from "./lasting.ts";
import { usesOf } from "./uses.ts";
import { find, land, names } from "./scene.ts";
import { classLevel } from "./sheet.ts";
import { ATTACK_SPELLS, darts, saveSpell } from "./spells.ts";
import { RUNS, runDamage } from "./spells-more.ts";
import { FEATURE_SAVES, ownAction } from "./fixed.ts";
import { entry, weakened } from "./lasting.ts";
import { sanctuary, unward } from "./wards.ts";
import { featureCondition, featureDamage } from "./features.ts";
import type { Combatant, Damage, Outcome, Scene } from "./types.ts";

/** damage rolled once and dealt to each target named (a creature named twice takes it twice: two darts); source names it. Magic Missile by
 * name (source) with no damage: its darts at level (its slot), a target named for each */
/** by: Magic Missile's caster: its casting takes the Magic action and spends the slot (free: an item or a feature pays) */
export interface DamageInput { /** targets who use Slow Fall (their Reaction) against this fall */ slowFall?: string[]; /** who casts Shield against Magic Missile */ shield?: string[]; targets: string[]; damage?: Damage[]; source?: string; level?: number; fall?: number; by?: string; free?: boolean; extraAction?: boolean; /** a legendary action of by's (economy.ts), as attack's */ legendaryAction?: boolean }
export interface DamageResult { source: string; amount: number; dice: string; hits: { target: string; dealt: number; hp: number; dropped: boolean }[]; text: string }

/** the damage on each target through land (its defenses, concentration, death saves). A target at 0 HP that isn't dying, or dead, is skipped */
export function resolveDamage(scene: Scene, input: DamageInput, rng: Rng = Math.random): Outcome<DamageResult> {
  const s = structuredClone(scene), ons: Combatant[] = [];
  if (!input.targets.length) return { error: "Name at least one creature the damage hits." };
  const typed = badDamageType(input.damage?.map((p) => p.type));
  if (typed) return typed;
  const fd = featureDamage(s, input, find); // (C23b) a feature's or stat block's damage the rules fix (features.ts)
  if (fd && "error" in fd) return fd;
  const kill_ = /^power word kill$/i.test(input.source?.trim() ?? "");
  if (kill_ && (!input.by || input.targets.length !== 1 || input.damage?.length)) return { error: "Power Word Kill takes its caster (by) and one target, and no damage: the tool goes by the target's HP." };
  // (C22) a spell the tools know by name never comes through here with typed dice
  const run = input.source ? entry(RUNS, input.source) : undefined; // (C23a) a spell's damage with no save (Heat Metal, Spike Growth, Wall of Fire's side)
  const sv = run ? undefined : saveSpell(input.source);
  const user = input.by ? find(s, input.by) : undefined, fs = input.source && !ownAction(user, input.source) ? entry(FEATURE_SAVES, input.source) : undefined;
  if (fs) return { error: `${fs.name} is a feature the save tool computes: call save (source: "${fs.name}", by its user), which rolls its dice from the sheet. (A stat block's own action of that name, on a creature with it in recharge or a monster's uses, and a trap under its own name still take typed dice here.)` };
  const as = input.source ? entry(ATTACK_SPELLS, input.source) ?? user?.attacks?.find((a) => a.spell && a.name.trim().toLowerCase() === input.source!.trim().toLowerCase()) : undefined; // a spell the table knows, or one on its caster's sheet (a cantrip)
  if (as) return { error: `${as.name} is a spell attack: call attack (attack: "${as.name}"), which rolls the hit and its dice. A trap or hazard takes its own name here.` };
  if (sv && !sv.feature) return { error: `${sv.name} forces a saving throw: call save (source: "${sv.name}", by its caster), which rolls its dice and its saves.` };
  if (/^magic missile$/i.test(input.source?.trim() ?? "") && input.damage?.length && !(input.damage.length === 1 && input.damage[0]!.dice.replace(/\s/g, "") === "1d4+1" && input.damage[0]!.type.toLowerCase() === "force")) return { error: "Magic Missile's darts are the tool's (1d4+1 Force each; 3 at level 1, one more a slot level above): leave damage out and name a target for each dart." };
  const mmLevel = input.level ?? heldLevel(s, input.by, "Magic Missile"); // readied: released at its own level
  const missile = darts(input.source, input.damage, input.targets, mmLevel);
  if (missile && "error" in missile) return missile;
  // a fall: 1d6 Bludgeoning a 10 ft, at most 20d6; it lands Prone unless it took none
  if (input.fall !== undefined && input.damage?.length) return { error: "Give fall or damage, not both." };
  const fallen = input.fall === undefined ? 0 : Math.min(20, Math.floor(input.fall / 10));
  if (input.fall !== undefined && !fallen) return { error: `A fall of ${input.fall} ft deals no damage (1d6 a 10 ft).` };
  const ran = run ? runDamage(s, run, input, rng) : undefined;
  if (ran && "error" in ran) return ran;
  const damage = fd?.damage ?? ran?.damage ?? missile ?? (kill_ ? [{ dice: "12d12", type: "psychic" }] : undefined) ?? (fallen ? [{ dice: `${fallen}d6`, type: "bludgeoning" }] : input.damage ?? []);
  if (!damage.length) return { error: "Give the damage: its dice and type." };
  for (const t of input.targets) {
    const on = find(s, t);
    if (!on) return { error: `No combatant "${t}". In the scene: ${names(s)}.` };
    ons.push(on);
  }
  const dealer = input.by ? find(s, input.by) : undefined;
  if (input.by && !dealer) return { error: `No combatant "${input.by}". In the scene: ${names(s)}.` };
  const charmer = dealer && ons.find((on) => charmedBy(s, dealer, on));
  if (charmer) return { error: `${dealer!.name} is Charmed by ${charmer.name}: it can't target it with damage.` };
  let slotted = fd?.text ?? "", shields = "";
  const darted = !!missile || /^magic missile$/i.test(input.source?.trim() ?? ""); // its damage given or the tool's
  if (input.shield?.length && !darted) return { error: "shield names who casts Shield against Magic Missile: against an attack it answers a held hit." };
  for (const name of input.shield ?? []) {
    const on = find(s, name);
    if (!on || !ons.includes(on)) return { error: `Shield answers the missiles aimed at its caster: ${name} isn't a target.` };
    const stuck = cantAct(on), mute = (s.lasting ?? []).find((l) => l.on === on.id && l.noSpells)?.name ?? barredBy(s, on, "reaction");
    if (stuck) return { error: `${on.name} is ${title(stuck)}: it can't cast Shield.` };
    if (on.untrained) return { error: `${on.name} wears armor without training: it can't cast Shield.` };
    if (mute !== undefined) return { error: `${on.name} can't cast Shield (${mute}).` };
    if (on.reacted) return { error: `${on.name} has used its reaction: it comes back at the start of its turn.` };
    // its own uses (an innate or item's Shield), else the lowest slot left; with neither in the scene, the slot is the app's
    const own = usesOf(on, "Shield"), lowest = own && (own.left > 0 || !on.slots) ? own.level ?? 1 : on.slots?.filter((x) => x.left > 0).sort((a, b) => a.level - b.level)[0]?.level;
    if (lowest === undefined && (on.slots || own)) return { error: `${on.name} has no spell slot left for Shield.` };
    const paid = castSlot(s, on, "Shield", lowest ?? 1, rng, false, 1);
    if ("error" in paid) return paid;
    on.reacted = true;
    s.lasting = [...(s.lasting ?? []), { name: "Shield", by: on.id, on: on.id, mods: { ac: 5 }, left: 0 }];
    shields += ` ${on.name} casts Shield (+5 AC to the start of its turn).${paid.text}${reveal(s, on)}`;
  }
  const lg = input.legendaryAction ? legendaryOf(s, dealer) : undefined, pass = input.free || input.legendaryAction; // (C21) a legendary action pays for the turn's part
  if (lg) return lg;
  if (kill_) {
    const caster = find(s, input.by!), on = ons[0]!;
    if (!caster) return { error: `No combatant "${input.by}". In the scene: ${names(s)}.` };
    const stuck = cantAct(caster), mute = (s.lasting ?? []).find((l) => l.on === caster.id && l.noSpells);
    if (stuck) return { error: `${caster.name} is ${title(stuck)}: it can't act.` };
    if (mute) return { error: `${caster.name} is in a ${mute.name}: it can't cast spells.` };
    if (input.level !== undefined && input.level !== 9) return { error: "Power Word Kill takes a level 9 slot." };
    if (on.dead) return { error: `${on.name} is dead already.` };
    const acted = takeMagic(s, caster, "Power Word Kill", input.extraAction, pass);
    if (acted) return acted;
    const slot = castSlot(s, caster, "Power Word Kill", input.level ?? 9, rng, input.free, 9);
    if ("error" in slot) return slot;
    slotted = slot.text + reveal(s, caster);
    const turned = sanctuary(s, caster, on, rng); // a damaging spell (it deals 12d12 above 100 HP): the caster's WIS save, or it is lost
    if (turned && !turned.saved) return { scene: s, result: { source: "Power Word Kill", amount: 0, dice: "", hits: [], text: `Power Word Kill: ${turned.text} Power Word Kill is lost on ${on.name}.${slotted}` } };
    if (turned) slotted += ` ${turned.text}`;
    if (inPlay(on) && on.hp <= 100) {
      const ward = (s.lasting ?? []).find((l) => l.on === on.id && l.ward); // Death Ward negates an effect that would kill without damage
      const end = ward ? ` ${ward.name} negates it, and ends.${endLasting(s, (l) => l === ward)}` : ` ${on.name} dies.${kill(s, on)}`;
      return { scene: s, result: { source: "Power Word Kill", amount: 0, dice: "", hits: [{ target: on.name, dealt: 0, hp: on.hp, dropped: !ward }], text: `Power Word Kill:${end}${slotted}` } };
    }
  }
  if (missile && input.by) {
    const by = find(s, input.by);
    if (!by) return { error: `No combatant "${input.by}". In the scene: ${names(s)}.` };
    const stuck = cantAct(by), mute = (s.lasting ?? []).find((l) => l.on === by.id && l.noSpells);
    if (stuck) return { error: `${by.name} is ${title(stuck)}: it can't act.` };
    if (mute) return { error: `${by.name} is in a ${mute.name}: it can't cast spells.` };
    const acted = takeMagic(s, by, "Magic Missile", input.extraAction, pass);
    if (acted) return acted;
    const slot = castSlot(s, by, "Magic Missile", mmLevel ?? 1, rng, input.free, 1);
    if ("error" in slot) return slot;
    slotted = slot.text + reveal(s, by); // casting it ends the caster's Invisibility
  }
  // (C20) a level always means a casting: a damaging spell the tools don't know, cast by by (the Magic action and the slot)
  if (ran) slotted = ran.text;
  if (input.level !== undefined && !missile && !kill_ && !ran) {
    if (!dealer) return { error: "level is a spell slot's: give by, the caster who spends it (Magic Missile takes its own level)." };
    const stuck = cantAct(dealer);
    if (stuck) return { error: `${dealer.name} is ${title(stuck)}: it can't act.` };
    const cast = castAs(s, dealer, input.source?.trim() || "a spell", input.level, "action", rng, { extra: input.extraAction, free: input.free, pass: input.legendaryAction });
    if ("error" in cast) return cast;
    slotted = cast.text;
  }
  let rolled: { type: string; r: { total: number; text: string } }[];
  try { rolled = damage.map((p) => ({ type: p.type.trim().toLowerCase(), r: rollPart(p.dice, rng) })); }
  catch (e) { return { error: `${(e as Error).message}: give dice as "1d4+1" or "3d6".` }; }
  // (C26) Ray of Enfeeblement on the one who deals it: 1d8 off this damage roll
  const lessened = rolled.map((x) => ({ amount: x.r.total })), weak = weakened(s, dealer, lessened, rng);
  if (weak) { rolled = rolled.map((x, i) => ({ ...x, r: { ...x.r, total: lessened[i]!.amount } })); slotted += weak; }
  const soft: Combatant[] = [];
  for (const x of input.slowFall ?? []) {
    const on = find(s, x);
    if (!fallen || !on || !ons.includes(on)) return { error: `slowFall names a target of a fall: ${x} isn't one.` };
    if (!has(on.traits, "slow fall") || !classLevel(on, "monk")) return { error: `${on.name} needs the Slow Fall trait and its ${on.levels ? "monk entry in levels" : "level"} in the scene.` };
    const barred = barredBy(s, on, "reaction");
    const stuck = cantAct(on) ?? (s.turn?.tracked && on.reacted ? "out of its reaction" : barred !== undefined ? `unable to take reactions (${barred})` : undefined);
    if (stuck) return { error: `${on.name} is ${stuck}: no Slow Fall.` };
    if (s.turn?.tracked) on.reacted = true;
    soft.push(on);
  }
  const parts = rolled.map((p) => ({ type: p.type, amount: Math.max(0, p.r.total) })), dice = rolled.map((p) => `${p.r.text} ${p.type}`).join("; ");
  const hits: DamageResult["hits"] = [], lines: string[] = [], turned = new Map<string, boolean>();
  for (const on of ons) {
    if (!inPlay(on)) { lines.push(`${on.name} is ${on.dead ? "dead" : "at 0 HP"}: skipped.`); continue; }
    // Sanctuary (wards.ts): Magic Missile's caster saves once for each warded creature its darts name; a failure loses them on it
    if (darted && dealer && !turned.has(on.id)) {
      const ward = sanctuary(s, dealer, on, rng);
      turned.set(on.id, !!ward && !ward.saved);
      if (ward) lines.push(ward.saved ? ward.text : `${ward.text} Magic Missile is lost on ${on.name}.`);
    }
    if (turned.get(on.id)) continue;
    if (darted && bearing(s, on).some((l) => l.name.trim().toLowerCase() === "shield")) { lines.push(`${on.name}'s Shield: no damage from Magic Missile.`); continue; }
    const eased = soft.includes(on) ? 5 * classLevel(on, "monk")! : 0; // (C28) "five times your Monk level"
    if (eased) lines.push(`${on.name}'s Slow Fall: ${Math.min(eased, parts[0]!.amount)} less.`);
    const l = land(s, on, eased ? parts.map((p) => ({ ...p, amount: Math.max(0, p.amount - eased) })) : parts, rng, { by: dealer }); // (by: Overcome Defenses)
    hits.push({ target: on.name, dealt: l.dealt, hp: on.hp, dropped: l.dropped });
    const prone = fallen && l.dealt > 0 && !on.dead && !has(armored(s, on).immune, "prone") && !has(on.conditions, "prone");
    if (prone) on.conditions = [...(on.conditions ?? []), "Prone"];
    lines.push(l.text + (prone ? ` ${on.name} lands Prone.` : ""));
  }
  const freed = dealer && hits.some((h) => h.dealt > 0) ? unward(s, dealer) : ""; // dealing damage ends a Sanctuary on the dealer
  const source = missile ? "Magic Missile" : fd?.source ?? input.source ?? (fallen ? `A ${input.fall}-foot fall` : "Damage");
  return { scene: s, result: { source, amount: parts.reduce((n, p) => n + p.amount, 0), dice, hits, text: `${source}: ${dice}.${shields} ${lines.join(" ")}${slotted}${freed}` } };
}

/** conditions put on who. by and until: they last until the start or the end of by's next turn (Stunning Strike: the Monk's start), as an effect
 * named source; by alone: by holds them until ended (Grappled by the Orc: Disadvantage on attacks but on it, and it lets go when it can't act;
 * Charmed by the Vampire: no attack on it); else until ended (the end tool, a check's ends). "Exhaustion" adds a level */
export interface ConditionInput { who: string; add: string[]; source?: string; by?: string; until?: "start" | "end"; /** a grapple's escape DC (with by) */ escape?: number }

/** who's new conditions, each unless it's immune or already in it; an Incapacitating one ends its concentration */
export function resolveCondition(scene: Scene, input: ConditionInput): Outcome<{ who: string; added: string[]; text: string }> {
  const s = structuredClone(scene), on = find(s, input.who), by = input.by ? find(s, input.by) : undefined;
  if (!on) return { error: `No combatant "${input.who}". In the scene: ${names(s)}.` };
  if (input.by && !by) return { error: `No combatant "${input.by}". In the scene: ${names(s)}.` };
  if (input.until && !by) return { error: "until needs by: whose next turn the conditions last to." };
  if (on.dead) return { error: `${on.name} is dead.` };
  if (input.escape !== undefined && !(by && input.add.some((k) => k.trim().toLowerCase() === "grappled"))) return { error: "escape is a grapple's escape DC: give by, and Grappled among the conditions." };
  const limp = by && input.add.some((k) => k.trim().toLowerCase() === "grappled") ? cantAct(by) : undefined;
  if (limp) return { error: `${by!.name} is ${title(limp)}: it can't hold a grapple.` };
  const unknown = badCondition(input.add);
  if (unknown) return unknown;
  const fc = featureCondition(s, input, on, by); // (C23b) Hill's Tumble, Dropping Prone, Dehydration (features.ts)
  if (fc && "error" in fc) return fc;
  const holder = fc && "self" in fc ? undefined : by;
  const want = [...new Set(input.add.map((k) => k.trim().toLowerCase()).filter(Boolean))], tired = want.includes("exhaustion"), ks = want.filter((k) => k !== "exhaustion").map(title);
  if (!want.length) return { error: "Name the conditions to add." };
  const immune = armored(s, on, by).immune, given = ks.filter((k) => !has(immune, k.toLowerCase()) && !has(on.conditions, k.toLowerCase())), lines: string[] = [];
  if (given.length) {
    on.conditions = [...(on.conditions ?? []), ...given];
    const until = input.until && by ? ` until the ${input.until} of ${by.name}'s next turn` : "";
    lines.push(`${on.name} is ${given.join(" and ")}${until || (by ? ` (by ${by.name})` : "")}.`);
    if (fc?.text) lines.push(fc.text);
  }
  const held = ks.filter((k) => !has(immune, k.toLowerCase())); // it holds them even where another effect gave them first
  if (holder && held.length) s.lasting = [...(s.lasting ?? []), { name: input.source ?? held.join(" and "), by: holder.id, on: on.id, conditions: held,
    ...(input.escape !== undefined ? { escape: input.escape } : {}), ...(input.until ? { left: 0, ...(input.until === "end" ? { endOf: true as const } : {}) } : {}) }];
  for (const k of ks.filter((k) => !given.includes(k))) lines.push(has(immune, k.toLowerCase()) ? `${on.name} can't be ${k} (immune).` : `${on.name} is already ${k}.`);
  if (tired) { on.exhaustion = Math.min(6, exhaustion(on) + 1); lines.push(`${on.name} gains a level of Exhaustion (${on.exhaustion}${on.exhaustion >= 6 ? ": it dies" : ""}).${on.exhaustion >= 6 ? kill(s, on) : ""}`); }
  const after = checkActs(s, on).trim();
  return { scene: s, result: { who: on.name, added: given, text: [...lines, after].filter(Boolean).join(" ") } };
}
