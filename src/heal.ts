// Healing and temporary HP (2024): the SRD healing spells and potions by name, or dice or a number (Lay on Hands, Second Wind), rolled once for
// every target. Healing never passes the HP maximum and wakes a dying creature (death.ts revive); temporary HP don't stack (the higher stays).
// Ported from obvious_mimic_runner src/play/healing.ts. Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC
// (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
import { rollPart, scale } from "./dice.ts";
import type { Rng } from "./dice.ts";
import { cantAct, has, inPlay, title } from "./conditions.ts";
import { revive } from "./death.ts";
import { legendaryOf, takeBonus, takeMagic } from "./economy.ts";
import { castSlot } from "./slots.ts";
import { castAs } from "./cast.ts";
import { heldLevel } from "./ready.ts";
import { bearing, cureConditions, endLasting, entry, reveal } from "./lasting.ts";
import { spendAbility, spendUse, usesOf } from "./uses.ts";
import { find, names } from "./scene.ts";
import { afterHurt } from "./forms.ts";
import type { Combatant, Outcome, Scene } from "./types.ts";
import { preserveLife } from "./preserve.ts";
import { fixHeal } from "./fixed.ts";
import { lacks } from "./owns.ts";
import { sheetMod } from "./sheet.ts";
import type { NotSheet } from "./sheet.ts";

/** a healing spell or potion: dice (and the caster's spellcasting modifier with mod), level: its lowest slot (0: a potion), per: what each slot
 * level above it adds, targets: how many; temp: temporary HP; ends: the conditions it ends */
interface Heal { /** HP shared among the targets as the caster chooses (split): Mass Heal's 700; full: every HP back (Power Word Heal); mend: HP at the start of each of the target's turns for an hour (Regenerate) */ pool?: number; full?: true; mend?: number; name: string; dice: string; level: number; per?: string; mod?: true; targets: number; temp?: true; ends?: string[]; bonus?: true; /** its caster's only */ self?: true; /** 10 minutes to cast; once a Long Rest for each creature; a Short Rest's benefits */ slow?: true; /** 1 minute to cast: no action of a turn */ minute?: true }
export const HEALS: Record<string, Heal> = {
  "cure wounds": { name: "Cure Wounds", dice: "2d8", level: 1, per: "2d8", mod: true, targets: 1 },
  "healing word": { name: "Healing Word", dice: "2d4", level: 1, per: "2d4", mod: true, targets: 1, bonus: true },
  "mass healing word": { name: "Mass Healing Word", dice: "2d4", level: 3, per: "1d4", mod: true, targets: 6, bonus: true },
  "mass cure wounds": { name: "Mass Cure Wounds", dice: "5d8", level: 5, per: "1d8", mod: true, targets: 6 },
  "prayer of healing": { name: "Prayer of Healing", dice: "2d8", level: 2, per: "1d8", targets: 5, slow: true },
  // (C22) the SRD's other healing spells. Goodberry here is eating one berry (the eater's Bonus Action); its casting is act's (cast.ts CASTS)
  "mass heal": { name: "Mass Heal", dice: "0", pool: 700, level: 9, targets: 99, ends: ["Blinded", "Deafened", "Poisoned"] },
  "power word heal": { name: "Power Word Heal", dice: "0", full: true, level: 9, targets: 1, ends: ["Charmed", "Frightened", "Paralyzed", "Poisoned", "Stunned"] },
  "regenerate": { name: "Regenerate", dice: "4d8+15", level: 7, targets: 1, mend: 1, minute: true },
  "goodberry": { name: "Goodberry", dice: "1", level: 0, targets: 1, bonus: true },
  "heal": { name: "Heal", dice: "70", level: 6, per: "10", targets: 1, ends: ["Blinded", "Deafened", "Poisoned"] },
  "false life": { name: "False Life", dice: "2d4+4", level: 1, per: "5", targets: 1, temp: true, self: true },
  "potion of healing": { name: "Potion of Healing", dice: "2d4+2", level: 0, targets: 1, bonus: true },
  "potion of greater healing": { name: "Potion of Greater Healing", dice: "4d4+4", level: 0, targets: 1, bonus: true },
  "potion of superior healing": { name: "Potion of Superior Healing", dice: "8d4+8", level: 0, targets: 1, bonus: true },
  "potion of supreme healing": { name: "Potion of Supreme Healing", dice: "10d4+20", level: 0, targets: 1, bonus: true },
};


/** targets healed. One of: spell (HEALS, by name: a spell or a potion; level, its slot; mod, the caster's spellcasting modifier), dice ("1d10+5":
 * Second Wind), amount (a number: Lay on Hands). temp: temporary HP instead (dice or amount; a temp spell is one already). source names it */
/** by: who casts a healing spell (refused while it can't cast: Rage, Wild Shape) or uses a potion. With it, Healing Word, Mass Healing Word
 * and a potion take its Bonus Action; leave it out for a feature */
export interface HealInput { /** the typed mod is an item's own or a second spellcasting ability's, used instead of the sheet's (sheet.ts) */ notSheet?: NotSheet; /** Preserve Life: each target's share, in order */ split?: number[]; /** take the new temporary HP even when they're fewer */ replaceTemp?: boolean; targets: string[]; spell?: string; level?: number; mod?: number; dice?: string; amount?: number; temp?: boolean; source?: string; by?: string; extraAction?: boolean; free?: boolean; /** a legendary action of by's (economy.ts), as attack's */ legendaryAction?: boolean; cure?: string | string[] }
export interface HealResult { source: string; rolled: number; dice: string; healed: { target: string; amount: number; hp: number; tempHp?: number; up?: true }[]; text: string }

/** the heal, rolled once for all its targets: each regains HP up to its maximum (a dying one wakes), or temporary HP that stay only when higher.
 * Refused for a dead creature, or one at 0 HP that makes no death saves (it's out) */
export function resolveHeal(scene: Scene, typed: HealInput, rng: Rng = Math.random): Outcome<HealResult> {
  // (C22) a feature whose healing the rules fix (Second Wind: 1d10 + level) takes its dice from the sheet (fixed.ts); a table heal never takes typed dice
  const fx = fixHeal(scene, typed);
  if (fx && "error" in fx) { // any other refusal (not its turn, can't act, the wrong target) comes first: the call as the tool would roll it, on a throwaway roll
    const probe = typed.dice === undefined && typed.amount === undefined ? fx : resolveHeal(scene, { ...typed, dice: undefined, amount: undefined }, () => 0);
    return "error" in probe ? probe : fx;
  }
  const input: HealInput = fx ? { ...typed, dice: fx.dice, amount: undefined, temp: fx.temp } : typed;
  const spell = input.spell?.trim() || undefined, dice = input.dice?.trim() || undefined, s = structuredClone(scene), h = spell ? entry(HEALS, spell) : undefined;
  if (input.notSheet && !(h?.mod && input.mod !== undefined)) return { error: "notSheet is for a healing spell that adds a spellcasting modifier (Cure Wounds, Healing Word), with mod: the item's or the other ability's. Leave it out here." };
  if (/^preserve life$/i.test(spell ?? "")) return preserveLife(scene, input);
  const known = !spell && input.source ? entry(HEALS, input.source) : undefined;
  if (known) return { error: `${known.name} is a heal the tool knows: give spell: "${known.name}" and no dice or amount (the tool rolls it).` };
  if (input.split && !h?.pool) return { error: "split is Preserve Life's or Mass Heal's (spell)." };
  if (h?.pool && (input.split?.length !== input.targets.length || input.split.reduce((n, x) => n + x, 0) > h.pool)) return { error: `${h.name} restores up to ${h.pool} HP, divided as its caster chooses: give split, each target's share in order, adding to ${h.pool} at most.` };
  const given = [spell, dice, input.amount].filter((x) => x !== undefined).length;
  if (given !== 1) return { error: "Give one of spell (a healing spell or potion), dice or amount." };
  if (h && input.temp && !h.temp) return { error: `${h.name} heals: it gives no temporary HP.` };
  if (spell && !h) return { error: `${spell} isn't a heal this tool knows: ${Object.values(HEALS).map((x) => x.name).join(", ")}. Give its dice instead.` };
  if (input.amount !== undefined && (!Number.isInteger(input.amount) || input.amount < 0)) return { error: "amount is a whole number, 0 or more." };
  const level = input.level ?? (h ? heldLevel(s, input.by, h.name) : undefined) ?? h?.level ?? 0;
  if (h?.level && (!Number.isInteger(level) || level < h.level || level > 9)) return { error: `${h.name} takes a level ${h.level} or higher slot.` };
  if (!input.targets.length) return { error: "Name at least one creature to heal." };
  const by = input.by ? find(s, input.by) : undefined;
  if (input.by && !by) return { error: `No combatant "${input.by}". In the scene: ${names(s)}.` };
  const mute = by && h?.level ? (s.lasting ?? []).find((l) => l.on === by.id && l.noSpells) : undefined;
  if (mute) return { error: `${by!.name} is in a ${mute.name}: it can't cast spells.` };
  const down = by && spell ? cantAct(by) : undefined; // casting, or drinking
  if (down) return { error: `${by!.name} is ${title(down)}: it can't act.` };
  // ponytail: Prayer of Healing's 10 minutes is said, not refused (a tracked turn can outlast its fight, and the library can't tell)
  const lg = input.legendaryAction ? legendaryOf(s, by) : undefined, pass = input.free || input.legendaryAction; // (C21) a legendary action pays for the turn's part
  if (lg) return lg;
  const taken = by && h?.bonus ? takeBonus(s, by, h.name, pass) : undefined; // Healing Word, a potion
  if (taken) return taken;
  const acted = by && h?.level && !h.bonus && !h.minute ? takeMagic(s, by, h.name, input.extraAction, pass) : undefined; // a healing spell
  if (acted) return acted;
  const slot = by && h?.level ? castSlot(s, by, h.name, level, rng, input.free, h.level) : { text: "" };
  if ("error" in slot) return slot;
  const hidden = by && h?.level ? reveal(s, by) : ""; // casting a spell ends Hidden and Invisibility
  const ons: Combatant[] = [];
  for (const t of input.targets) {
    const on = find(s, t);
    if (!on) return { error: `No combatant "${t}". In the scene: ${names(s)}.` };
    if (ons.includes(on)) return { error: `${on.name} is named twice.` };
    if (on.dead) return { error: `${on.name} is dead: healing can't reach it.` };
    if (!inPlay(on)) return { error: `${on.name} is at 0 HP and makes no death saves: it's out.` };
    ons.push(on);
  }
  if (h?.self && by && ons.some((on) => on !== by)) return { error: `${h.name} is for ${by.name} only, its caster.` };
  const again = h?.slow ? ons.find((on) => on.prayed) : undefined;
  if (again) return { error: `${again.name} has had ${h!.name} since its last Long Rest.` };
  if (h?.slow) for (const on of ons) on.prayed = true;
  if (h && ons.length > h.targets) return { error: `${h.name} heals up to ${h.targets} creature${h.targets === 1 ? "" : "s"}.` };
  // a feature's healing, named by source: Second Wind and Lay on Hands (Bonus Actions), Divine Spark (the Magic action, Channel Divinity), and any
  // other with its own uses
  const feature = by && !spell ? input.source?.trim().toLowerCase() : undefined, hands = feature === "lay on hands";
  let used = "";
  const fee = fx && !("error" in fx) ? fx.pay?.(s, by, input) : undefined; // (C23b) a feature's own cost (hazards.ts)
  if (fee && "error" in fee) return fee;
  // (C20) a level with dice or an amount is a healing spell the table doesn't know, cast: the Magic action and the slot. ponytail: a Bonus
  // Action one (none in the SRD beyond the table's) is cast with the Magic action too
  if (!h && input.level !== undefined) {
    if (!by) return { error: "level is a spell slot's: give by, the caster who spends it." };
    if (feature && (usesOf(by, feature) || ["lay on hands", "second wind", "divine spark", "channel divinity"].includes(feature))) return { error: `level is a spell slot's: ${input.source!.trim()} is a feature, which spends its own uses. Leave level out.` };
    const stuck = cantAct(by);
    if (stuck) return { error: `${by.name} is ${title(stuck)}: it can't act.` };
    const cast = castAs(s, by, input.source?.trim() || "a healing spell", input.level, "action", rng, { extra: input.extraAction, free: input.free, pass: input.legendaryAction });
    if ("error" in cast) return cast;
    used = cast.text;
  }
  const spent = !h && input.level !== undefined; // paid as a spell: not as a feature too
  // a listed feature's healing names who uses it, or its pool and uses would go uncounted
  const named = input.source?.trim().toLowerCase();
  if (!by && (named === "lay on hands" || named === "second wind") && s.combatants.some((x) => usesOf(x, named))) return { error: `${input.source!.trim()} spends its user's uses: give by.` };
  // (C25) the features with no table row: their creature has them (owns.ts)
  const stranger = feature === "lay on hands" ? lacks(by!, "Lay on Hands") : feature === "channel divinity" ? lacks(by!, "Channel Divinity") : undefined;
  if (stranger) return stranger;
  // (C30) "As a Bonus Action": Second Wind, Wholeness of Body. "As a Magic action": Tireless. All three are their user's own
  const quick = hands || feature === "second wind" || feature === "wholeness of body", self = feature === "second wind" || feature === "wholeness of body" || feature === "tireless";
  if (quick || self || feature === "divine spark") {
    const stuck = cantAct(by!);
    if (stuck) return { error: `${by!.name} is ${title(stuck)}: it can't act.` };
    if (ons.length !== 1) return { error: `${input.source!.trim()} heals one creature at a time.` };
    if (feature === "divine spark" && ons[0] === by) return { error: "Divine Spark is pointed at another creature, never its user." };
    if (self && ons[0] !== by) return { error: `${input.source!.trim()} heals only ${by!.name}, who uses it.` };
  }
  const cures = [...new Set(([] as string[]).concat(input.cure ?? []))];
  if (input.cure) {
    if (!hands) return { error: 'cure is Lay on Hands\' (source "Lay on Hands", by the Paladin).' };
    if (ons.length !== 1) return { error: "Lay on Hands cures one creature at a time." };
    const lacks = cures.find((k) => !has(ons[0]!.conditions, k.toLowerCase()));
    if (lacks) return { error: `${ons[0]!.name} isn't ${lacks}.` };
    if (cures.some((k) => k !== "Poisoned") && !has(by!.traits, "restoring touch")) return { error: `Only Poisoned, without Restoring Touch (the trait).` };
  }
  // (C25) Lay on Hands spends what it restores ("restore a number of Hit Points ... up to the maximum amount remaining in the pool"): never
  // points for a creature at full Hit Points
  const room = hands && ons[0] ? Math.max(0, ons[0].maxHp - ons[0].hp) : 0, amount = hands && input.amount !== undefined ? Math.min(input.amount, room) : input.amount;
  if (feature && !spent) {
    if (hands && input.temp) return { error: "Lay on Hands restores Hit Points: it gives no temporary HP." };
    if (hands && input.amount === undefined) return { error: "Lay on Hands restores a number of points from its pool: give amount." };
    const turn = quick ? takeBonus(s, by!, input.source!.trim(), input.free) : feature === "tireless" || feature === "divine spark" || feature === "channel divinity" ? takeMagic(s, by!, input.source!.trim(), input.extraAction, input.free) : undefined;
    if (turn) return turn;
    // (what was asked must be in the pool, as before; then nothing is spent on a creature that lacks nothing)
    const asked = hands && !input.free ? spendUse(structuredClone(by!), feature, input.amount! + 5 * cures.length) : undefined;
    if (asked && "error" in asked) return asked;
    if (hands && input.amount! > 0 && !amount && !cures.length) return { error: `${ons[0]!.name} is at full Hit Points: Lay on Hands would restore nothing (nothing spent).` };
    const paid = input.free ? { text: "" } : hands || feature === "second wind" ? spendUse(by!, feature, hands ? amount! + 5 * cures.length : 1)
      : feature === "divine spark" || feature === "channel divinity" ? spendUse(by!, "Channel Divinity") : spendAbility(by!, feature);
    if ("error" in paid) return paid;
    used = paid.text + (hands && amount! < input.amount! ? ` (${amount} of the ${input.amount} asked: ${ons[0]!.name} lacks no more.)` : "");
  }
  const cured = cures.length ? cureConditions(s, ons[0]!, cures) : "";
  const own = h?.mod ? sheetMod(by, input.mod, input.notSheet) : { mod: 0, note: "" }, mod = own.mod ?? 0; // (C22) the caster's sheet's modifier wins
  const expr = h ? `${scale(h.dice, h.per, level - h.level)}${mod ? (mod < 0 ? mod : `+${mod}`) : ""}` : dice ?? `${amount}`;
  // Supreme Healing: a spell's or Channel Divinity's healing dice at their maximum
  const spelled = !!h && h.level > 0 && !h.temp, divine = feature === "divine spark" || feature === "channel divinity";
  // (C23a) Beacon of Hope: its bearers regain the dice's maximum. (C28) per target: one roll for the rest, the maximum of the same expression for them
  const bears = ons.map((o) => bearing(s, o).some((l) => l.mods?.maxHeal)), hoped = bears.length > 0 && bears.every(Boolean), maxed = expr.replace(/(\d*)d(\d+)/gi, "$1d$2min$2");
  const best = hoped || (by && has(by.traits, "supreme healing") && (spelled || divine)) ? maxed : expr;
  let top: number | undefined;
  try { top = !hoped && bears.some(Boolean) ? Math.max(0, rollPart(maxed, () => 0).total) : undefined; } catch { top = undefined; } // (the roll below reports a bad expression)
  const paid = !!by && !input.free && (/slot spent/.test(slot.text) || (!by.slots && !usesOf(by, h?.name ?? ""))); // not paid by the spell's own uses
  const life = by && paid && spelled && has(by.traits, "disciple of life") ? 2 + level : 0; // Disciple of Life: a spell cast with a slot
  let r: { total: number; text: string };
  try { r = rollPart(best, rng); }
  catch (e) { return { error: `${(e as Error).message}: give dice as "1d10+5".` }; }
  const rolled = Math.max(0, r.total), temp = !!(h?.temp || input.temp), source = input.source ?? h?.name ?? (temp ? "Temporary HP" : "Healing");
  const healed: HealResult["healed"] = [], lines: string[] = [];
  for (const [i, on] of ons.entries()) {
    const mine = bears[i] && top !== undefined ? top : rolled, amount = h?.pool ? input.split![i]! : h?.full ? on.maxHp : fx?.min1 ? Math.max(1, mine) : mine;
    const beacon = mine !== rolled && !h?.pool && !h?.full ? " (Beacon of Hope: the dice's maximum)" : "";
    const swarm = has(on.traits, "swarm");
    if (temp && swarm) { healed.push({ target: on.name, amount: 0, hp: on.hp }); lines.push(`${on.name} is a swarm: it can't gain temporary HP.`); continue; }
    if (temp) {
      const keep = !input.replaceTemp && (on.tempHp ?? 0) >= amount; // they don't stack: the creature picks (by default, the more)
      if (!keep) on.tempHp = amount;
      healed.push({ target: on.name, amount: keep ? 0 : amount, hp: on.hp, tempHp: on.tempHp ?? 0 });
      lines.push((keep ? `${on.name} keeps its ${on.tempHp ?? 0} temporary HP (more than ${amount}).` : `${on.name} has ${amount} temporary HP.`) + afterHurt(s, on));
      continue;
    }
    const ended = cureConditions(s, on, h?.ends ?? []); // Heal's: they end whether or not it regains HP
    const block = swarm ? { name: "a swarm" } : bearing(s, on).find((l) => l.noHeal);
    if (block) {
      healed.push({ target: on.name, amount: 0, hp: on.hp });
      lines.push(`${on.name} can't regain HP (${block.name}).${ended}`);
      continue;
    }
    const was = on.hp, up = was <= 0 && amount > 0;
    on.hp = Math.min(on.maxHp, was + amount + life);
    if (up) revive(on);
    const woke = on.hp > was ? endLasting(s, (l) => l.on === on.id && l.name === "Knocked Out") : ""; // any healing ends a knock-out
    healed.push({ target: on.name, amount: on.hp - was, hp: on.hp, ...(up ? { up: true as const } : {}) });
    lines.push(`${on.name} regains ${on.hp - was} HP${beacon}${life ? ` (Disciple of Life +${life})` : ""}: ${on.hp}/${on.maxHp}${up ? ", and wakes" : ""}.${ended}${woke}`);
    if (h?.mend) { // Regenerate: 1 HP at the start of each of its turns for 1 hour (turns.ts)
      s.lasting = [...(s.lasting ?? []).filter((l) => !(l.name === h.name && l.on === on.id)), { name: h.name, by: by?.id ?? on.id, on: on.id, left: 599, mend: h.mend }];
      lines.push(`For 1 hour ${on.name} regains ${h.mend} HP at the start of each of its turns (the turn tool does it).`);
    }
    if (h?.full && has(on.conditions, "prone")) lines.push(`${on.name} can use its Reaction to stand up (end its Prone).`);
  }
  // (C23b) Blessed Healer: "Immediately after you cast a spell with a spell slot that restores Hit Points to one or more creatures other than
  // yourself, you regain Hit Points equal to 2 plus the spell slot's level"
  if (by && paid && spelled && has(by.traits, "blessed healer") && healed.some((x) => x.target !== by.name && x.amount > 0) && by.hp > 0 && !bearing(s, by).some((l) => l.noHeal)) {
    const was = by.hp;
    by.hp = Math.min(by.maxHp, by.hp + 2 + level);
    lines.push(`Blessed Healer: ${by.name} regains ${by.hp - was} HP: ${by.hp}/${by.maxHp}.`);
  }
  const shown = h && h.mod && own.mod === undefined ? " (no mod given: +0)" : own.note ? ` (${own.note.replace(/\.$/, "")})` : "";
  const head = h?.pool ? `up to ${h.pool} HP, shared` : h?.full ? "all its Hit Points" : r.text;
  return { scene: s, result: { source, rolled: h?.pool ? input.split!.reduce((n, x) => n + x, 0) : rolled, dice: r.text, healed, text: `${source}: ${head}${shown}. ${lines.join(" ")}${cured}${slot.text}${used}${fee?.text ?? ""}${hidden}${h?.minute ? " It takes 1 minute to cast (not in a fight)." : ""}${h?.slow ? " It takes 10 minutes to cast (not in a fight). Each also gains a Short Rest's benefits: call rest (short) for them." : ""}` } };
}
