// Hex and Hunter's Mark: a concentration spell on one creature, whose die each of the caster's hits on it adds (attack.ts). Once that creature
// drops to 0 HP, a Bonus Action moves it (Hex: on a later turn); cast again while it is up, it's a new casting. Ported from obvious_mimic_runner src/play/marks.ts. Rules paraphrased from the System Reference
// Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0
// (https://creativecommons.org/licenses/by/4.0/legalcode).
import { cantAct, has, title } from "./conditions.ts";
import type { Rng } from "./dice.ts";
import { takeBonus } from "./economy.ts";
import { castSlot, pactLevel } from "./slots.ts";
import { checkActs, endConcentration, entry, reveal } from "./lasting.ts";
import { find, names } from "./scene.ts";
import type { Ability, Outcome, Scene } from "./types.ts";

export const MARK_SPELLS: Record<string, { name: string; die: string; type: string }> = {
  "hex": { name: "Hex", die: "1d6", type: "necrotic" },
  "hunter's mark": { name: "Hunter's Mark", die: "1d6", type: "force" },
};

// ponytail: the app ends marks with endMarks or endConcentration
/** by's mark spell on target, replacing by's earlier one of that spell. With that one's creature at 0 HP it moves (keeping the concentration and
 * the slot; Hex only on a turn after the drop); else it's a new casting, ending by's earlier concentration (lasting.ts). ability: Hex's, whose
 * checks its creature makes with Disadvantage (a move keeps it) */
export function placeMark(scene: Scene, { by, spell, target, level: asked, free, ability }: { by: string; spell: string; target: string; level?: number; free?: boolean; ability?: Ability }, rng: Rng = Math.random): Outcome<{ text: string; moved: boolean }> {
  const s = structuredClone(scene), sp = entry(MARK_SPELLS, spell), caster = find(s, by), on = find(s, target);
  if (!sp) return { error: `${spell} is not a mark spell. Mark spells: ${Object.values(MARK_SPELLS).map((m) => m.name).join(", ")}.` };
  if (!caster) return { error: `No combatant "${by}". In the scene: ${names(s)}.` };
  const level = asked ?? pactLevel(caster, 1) ?? 1; // (C25) a Warlock's one slot level
  if (!on) return { error: `No combatant "${target}". In the scene: ${names(s)}.` };
  if (on.hp <= 0) return { error: `${on.name} is at 0 HP: choose another target.` };
  const stuck = cantAct(caster);
  if (stuck) return { error: `${caster.name} is ${title(stuck)}: it can't act.` };
  const old = s.marks?.find((m) => m.by === caster.id && m.spell === sp.name), still = old && find(s, old.on);
  const rage = (s.lasting ?? []).find((l) => l.on === caster.id && l.noSpells);
  if (rage) return { error: `${caster.name} is in a ${rage.name}: it can't cast spells.` };
  const taken = takeBonus(s, caster, sp.name, free); // casting it, or moving it
  if (taken) return taken;
  const moving = !!old && caster.concentrating === sp.name && !(still && still.hp > 0);
  if (moving && sp.name === "Hex" && s.turn?.tracked && s.turn.felled?.includes(old.on)) return { error: "Hex moves to a new creature on a later turn than the one its creature dropped." };
  if (ability && sp.name !== "Hex") return { error: "ability is Hex's: the checks its creature makes with Disadvantage." };
  if (!Number.isInteger(level) || level < 1 || level > 9) return { error: `${sp.name} takes a level 1 or higher slot.` };
  const slot = moving ? { text: "" } : castSlot(s, caster, sp.name, level, rng, free, 1); // casting it spends a slot (a move doesn't)
  if ("error" in slot) return slot;
  const ended = moving ? "" : endConcentration(s, caster, ` (${sp.name} replaces it)`);
  const die = sp.name === "Hunter's Mark" && has(caster.traits, "foe slayer") ? "1d10" : sp.die; // Foe Slayer (Ranger 20); a move re-creates the mark here, so it keeps the d10
  s.marks = [...(s.marks ?? []).filter((m) => m !== old), { spell: sp.name, by: caster.id, on: on.id, die, type: sp.type, ...((moving ? old.level ?? 1 : level) > 1 ? { level: moving ? old.level! : level } : {}), ...(ability ?? (moving ? old.ability : undefined) ? { ability: ability ?? old!.ability! } : {}) }];
  caster.concentrating = sp.name;
  const shown = reveal(s, caster) + checkActs(s, caster); // (its Haste ended as it cast: Incapacitated)
  return { scene: s, result: { moved: moving, text: `${sp.name} on ${on.name}: each of ${caster.name}'s hits on it adds ${die} ${sp.type}.${slot.text}${ended}${shown}` } };
}

/** the caster's marks ended (their concentration ended), or only spell's */
export const endMarks = (scene: Scene, by: string, spell?: string): Scene =>
  ({ ...structuredClone(scene), marks: (scene.marks ?? []).filter((m) => m.by !== by || (spell !== undefined && m.spell.toLowerCase() !== spell.toLowerCase())) });
