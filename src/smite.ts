// The smite spells (2024): a Bonus Action spell cast right after a melee weapon hit (an Unarmed Strike's too), its dice added to that hit, so
// doubled when it was a critical hit. Divine Smite deals 1d8 more to a Fiend or an Undead. Shining Smite's lasting effect is the tools' (lasting.ts:
// attack rolls against the target have Advantage, with the caster's concentration); so is Searing Smite's burn when the caster's spell save DC is
// given (its damage, then a CON save, at the start of each of the target's turns: turns.ts), else it's told. The app checks the caster has the spell and spends the slot. Ported from obvious_mimic_runner
// src/play/smite.ts. Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd),
// licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
import { cantAct, has, title } from "./conditions.ts";
import { takeBonus } from "./economy.ts";
import { castSlot } from "./slots.ts";
import { roll } from "./dice.ts";
import type { Rng } from "./dice.ts";
import { checkActs, endConcentration, entry, reveal } from "./lasting.ts";
import { find, land, names } from "./scene.ts";
import type { Outcome, Scene } from "./types.ts";
import { eldritchSmite } from "./eldritch.ts";
import { sheetDc } from "./sheet.ts";
import type { NotSheet } from "./sheet.ts";
import { usesOf } from "./uses.ts";

/** each smite: its dice at its own level (n of die), its type and slot level, and what lasts (on: the target, dice: the burn's) */
export const SMITES: Record<string, { name: string; n: number; die: number; type: string; level: number; after?: (on: string, dice: string) => string }> = {
  "divine smite": { name: "Divine Smite", n: 2, die: 8, type: "radiant", level: 1 },
  "searing smite": { name: "Searing Smite", n: 1, die: 6, type: "fire", level: 1,
    after: (on, d) => ` Until the spell ends, at the start of each of its turns ${on} takes ${d} Fire damage, then makes a Constitution saving throw; a success ends the spell.` },
  "shining smite": { name: "Shining Smite", n: 2, die: 6, type: "radiant", level: 2,
    after: (on) => ` Until the spell ends (Concentration, up to 1 minute), ${on} sheds Bright Light in a 5-foot radius, attack rolls against it have Advantage, and it can't benefit from the Invisible condition.` },
};

/** caster's smite at a slot level; target: the creature just hit (it defaults to it); dc: the caster's spell save DC (Searing Smite's burn) */
export interface SmiteInput { /** (C23b) the typed dc is an item's own or a second spellcasting ability's (sheet.ts) */ notSheet?: NotSheet; caster: string; spell: string; /** (C25) left out: its own uses' level, else its lowest */ level?: number; target?: string; dc?: number; free?: boolean }
export interface SmiteResult { caster: string; spell: string; level: number; target: string; dice: string; damage: { amount: number; dealt: number }; hp: number; dropped: boolean; text: string }

/** caster's smite on the creature their last attack this turn hit with a melee weapon: one a turn (a Bonus Action). Paladin's Smite's free
 * casting is a "Divine Smite" entry in uses (uses.ts) */
export function resolveSmite(scene: Scene, typed: SmiteInput, rng: Rng = Math.random): Outcome<SmiteResult> {
  const s = structuredClone(scene), by = find(s, typed.caster);
  if (!by) return { error: `No combatant "${typed.caster}". In the scene: ${names(s)}.` };
  if (typed.notSheet && typed.dc === undefined) return { error: `notSheet: "${typed.notSheet}" says the DC isn't ${by.name}'s sheet's: give dc.` };
  const dcx = sheetDc(s, by, typed.dc, typed.notSheet); // (C22) the caster's sheet's spell save DC wins
  const k = entry(SMITES, typed.spell);
  // (C25) with no level given: Eldritch Smite's Pact slot, the level its own uses cast it at (Paladin's Smite), else the smite's lowest
  const elds = /^eldritch smite$/i.test(typed.spell.trim());
  const input = { ...typed, dc: dcx.dc, level: typed.level ?? (elds ? by.slots?.find((x) => x.pact && x.left > 0)?.level : usesOf(by, k?.name ?? "")?.level) ?? k?.level ?? 1 };
  if (elds) return eldritchSmite(scene, input, rng); // an invocation, not a spell
  if (!k) return { error: `${input.spell} isn't a smite this tool knows: ${Object.values(SMITES).map((x) => x.name).join(", ")}.` };
  if (!Number.isInteger(input.level) || input.level < k.level || input.level > 9) return { error: `${k.name} takes a level ${k.level} or higher slot.` };
  const stuck = cantAct(by);
  if (stuck) return { error: `${by.name} is ${title(stuck)}: it can't act.` };
  // (C20) its burn is the tools' to run, never the model's: no DC, no cast
  if (k.name === "Searing Smite" && input.dc === undefined) return { error: "Searing Smite needs the caster's spell save DC (dc) when its sheet has no spellDc: its burn and the target's CON save then run by themselves at the start of each of its turns." };
  const t = s.turn?.actor === by.id ? s.turn : undefined;
  if (t?.smite) return { error: "One smite a turn: it is a Bonus Action." };
  const last = t?.lastHit, on = last && find(s, last.on);
  if (!t || !last || !on) return { error: `${k.name} follows a melee weapon hit, right after it: ${by.name}'s last attack this turn wasn't one.` };
  if (input.target && find(s, input.target)?.id !== on.id) return { error: `${k.name} strikes the creature just hit: ${on.name}.` };
  if (on.hp <= 0) return { error: `${on.name} is at 0 HP: no smite needed.` };
  const rage = (s.lasting ?? []).find((l) => l.on === by.id && l.noSpells);
  if (rage) return { error: `${by.name} is in a ${rage.name}: it can't cast spells.` };
  const taken = takeBonus(s, by, k.name);
  if (taken) return taken;
  const slot = castSlot(s, by, k.name, input.level, rng, input.free, k.level);
  if ("error" in slot) return slot;
  const fiend = k.name === "Divine Smite" && /^(?:fiend|undead)$/i.test(on.type ?? ""), n = k.n + input.level - k.level;
  const dice = `${(n + (fiend ? 1 : 0)) * (last.crit ? 2 : 1)}d${k.die}${last.great ? "min3" : ""}`, r = roll(dice, rng), l = land(s, on, [{ amount: r.total, type: k.type }], rng, { prior: last, crit: last.crit, knockOut: last.knockOut }); // one concentration save with the hit
  t.smite = true;
  last.dealt += l.dealt;
  if (l.conc) last.conc = l.conc;
  // Shining Smite: concentration on its glow (a new concentration ends the caster's earlier one)
  const glow = k.name === "Shining Smite" ? `${endConcentration(s, by, " (Shining Smite replaces it)")}` : "";
  const burn = k.name === "Searing Smite" && on.hp > 0 && input.dc !== undefined;
  if (burn) s.lasting = [...(s.lasting ?? []), { name: k.name, by: by.id, on: on.id, tick: { dice: `${n}d${k.die}`, type: k.type }, repeat: { ability: "con", dc: input.dc!, start: true, magic: true }, left: 9 }]; // 1 minute
  if (k.name === "Shining Smite" && on.hp > 0) {
    s.lasting = [...(s.lasting ?? []), { name: k.name, by: by.id, on: on.id, conc: true, mods: { against: "advantage", noInvisible: true } }];
    by.concentrating = k.name;
  }
  // (C23b) Smite of Protection: "Whenever you cast Divine Smite, you and your allies have Half Cover while in the aura. The aura has this
  // benefit until the start of your next turn": on the bearers of its Aura of Protection as the scene has them
  let cover = "";
  if (k.name === "Divine Smite" && has(by.traits, "smite of protection")) {
    const inAura = (s.lasting ?? []).filter((l) => l.name === "Aura of Protection" && l.by === by.id).map((l) => l.on);
    s.lasting = [...(s.lasting ?? []).filter((l) => !(l.name === "Smite of Protection" && l.by === by.id)), ...inAura.map((on_) => ({ name: "Smite of Protection", by: by.id, on: on_, mods: { ac: 2, saves: { dex: 2 } }, left: 0 }))];
    cover = inAura.length ? ` Smite of Protection: Half Cover (+2 AC and DEX saves) for ${inAura.map((id) => find(s, id)?.name ?? id).join(", ")} in the aura until the start of ${by.name}'s next turn.` : ` Smite of Protection: ${by.name}'s Aura of Protection isn't on anyone in the scene (effect: Aura of Protection, with those in it), so no Half Cover was given.`;
  }
  return { scene: s, result: {
    caster: by.name, spell: k.name, level: input.level, target: on.name, dice, damage: { amount: r.total, dealt: l.dealt }, hp: on.hp, dropped: l.dropped,
    text: `${k.name} (level ${input.level}): ${r.text} ${k.type}${fiend ? ` (+1d8: ${on.type})` : ""}. ${l.text}${on.hp > 0 ? k.after?.(on.name, `${n}d${k.die}`) ?? "" : ""}${burn ? ` (The tools run it: DC ${input.dc}.)${dcx.note && ` ${dcx.note}`}` : ""}${glow}${cover}${reveal(s, by)}${slot.text}${checkActs(s, by)}`,
  } };
}
