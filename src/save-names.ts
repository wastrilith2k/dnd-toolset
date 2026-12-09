// (C27) A save called under a spell's name the save tables don't hold. Typed numbers make any name playable (a trap, a homebrew power), so a
// spell another tool resolves, or an SRD spell no table knows, ran here with no slot, action or concentration. This settles those two before
// the save is made: the first is sent to its tool, the second is a casting with its price. Spell levels and Concentration are the System
// Reference Document 5.2.1's, by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0
// (https://creativecommons.org/licenses/by/4.0/legalcode).
import { has } from "./conditions.ts";
import { toolOf } from "./ready.ts";
import { find } from "./scene.ts";
import { versionOf } from "./slots.ts";
import { saveSpell } from "./spells.ts";
import { concentrationOf } from "./srd-conc.ts";
import { srdLevel } from "./srd-levels.ts";
import { usesOf } from "./uses.ts";
import type { Combatant, Scene } from "./types.ts";

type Ask = { source?: string; by?: string; level?: number; spell?: boolean; free?: boolean; concentration?: boolean };

/** what a save under req.source must be, when the name is a spell this tool has no row for: an {error} (another tool resolves it; or it is an
 * SRD spell cast with nothing said to pay for it), or what the casting adds to the request (spell, its level when the sheet pays, its
 * concentration). undefined: nothing to settle (a table spell, a trap, a homebrew name, a later call of a running spell).
 * own: the name is the creature's own action (fixed.ts); again: by already concentrates on it.
 * ponytail: a spell cast earlier that holds no concentration (Symbol, a Glyph) and acts again says free: true, as the reference has it; a
 * marker for every such spell (spells-more.ts stand) would let the tool tell */
export function strayCast(scene: Scene, req: Ask, own: boolean, again: boolean): { error: string } | { spell?: true; level?: number; concentration?: true } | undefined {
  const source = req.source?.trim();
  if (!source || own || saveSpell(source)) return undefined;
  // (C28) True Polymorph is effect's (creature into creature) and save's (creature into object: the effect tool sends it here, Q56)
  const tool = toolOf({} as Combatant, source);
  if (tool && tool !== "save" && source.toLowerCase() !== "true polymorph") return { error: `${source} is resolved by the ${tool} tool, which casts it (its action, its slot, its concentration) and applies what it does: call ${tool}. Nothing was done. A trap or a creature's own action of that name goes on the creature's sheet (actions), or takes a name of its own.` };
  const own_ = srdLevel(source);
  if (own_ === undefined) return undefined;
  if (again) return { spell: true }; // a later save of the running spell: nothing more to pay, and its DC is still the caster's
  const by = req.by ? find(scene, req.by) : undefined;
  if (!by) return req.by ? undefined : { error: `${source} is a spell (level ${own_}): give by, its caster, so its casting is paid for. A trap or hazard takes a name of its own ("the ${source} trap").` };
  if (!own_) return { spell: true }; // a cantrip: the Magic action
  const sheet = !!usesOf(by, source) || has(by.atWill, source.toLowerCase()) || !!by.recharge?.some((r) => r.casts?.some((x) => x.trim().toLowerCase() === source.toLowerCase()));
  if (req.level === undefined && !req.free && !sheet) return { error: `${source} is a level ${own_} spell, and this tool has no numbers for it: the typed ones are used, and its casting has its price. Give level (the slot ${by.name} casts it with, ${own_}${own_ < 9 ? " or higher" : ""}): the tool spends it and the Magic action (bonus: true for a Bonus Action spell). free: true only when nothing of ${by.name}'s pays (an item, or a spell cast earlier that acts again). Nothing was done.` };
  if (req.level !== undefined && req.level < own_) return { error: `${source} takes a level ${own_}${own_ < 9 ? " to 9" : ""} slot.` };
  const level = req.level ?? versionOf(by, source) ?? own_; // (free: the result then says nothing paid)
  return { spell: true, level, ...(req.concentration === undefined && concentrationOf(source, level) !== undefined ? { concentration: true as const } : {}) };
}
