// A spell cast with the Ready action (2024): cast now (its slot spent), held with Concentration until the start of the caster's next turn, and
// released with its Reaction. The hold is a Lasting on the caster (held); the spell's own tool releases it, because every casting passes takeMagic
// (economy.ts) and castSlot (slots.ts), which find it held. Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC
// (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
import type { Rng } from "./dice.ts";
import { HEALS } from "./heal.ts";
import { EFFECTS, bearing, checkActs, effectDef, endConcentration, entry, reveal } from "./lasting.ts";
import { MARK_SPELLS } from "./marks.ts";
import { RESTORES } from "./restore.ts";
import { beginTurn, find } from "./scene.ts";
import { castSlot } from "./slots.ts";
import { srdLevel } from "./srd-levels.ts";
import { SMITES } from "./smite.ts";
import { ATTACK_SPELLS, SAVE_SPELLS, castAttack, saveSpell } from "./spells.ts";
import { RUNS } from "./spells-more.ts";
import type { Combatant, Lasting, Scene } from "./types.ts";
import { barredBy } from "./economy.ts";

const norm = (n: string) => n.trim().toLowerCase().replace(/’/g, "'");
const BONUS = "is cast as a Bonus Action", REACTION = "is cast as a Reaction", NOT = "isn't a spell";

/** a spell as the tables know it: its own name, its lowest slot (0: a cantrip; unset: unknown), why it can't be readied, and keep: a concentration
 * spell of the save or attack tables. ponytail: the casting time is checked only for the spells the tables know (a casting-time column would do
 * the rest); one they don't know is readied as named, at the level given */
function known(c: Combatant, spell: string): { name: string; level?: number; why?: string; keep?: boolean; burst?: boolean } {
  const save = saveSpell(spell), attack = entry(ATTACK_SPELLS, spell), effect = effectDef(spell), heal = entry(HEALS, spell), restore = entry(RESTORES, spell);
  if (save) return { name: save.name, level: save.level, why: save.feature ? NOT : save.reaction ? REACTION : save.bonus ? BONUS : undefined, keep: !!save.conc, burst: !!save.burst };
  if (attack) return { name: attack.name, level: attack.level, why: attack.name === "Spiritual Weapon" ? BONUS : undefined, keep: !!attack.conc };
  if (effect) return { name: effect.name, level: effect.level, why: !effect.level && !effect.cantrip ? NOT : effect.bonus ? BONUS : effect.slow ? `takes ${effect.slow} to cast` : undefined };
  const run = entry(RUNS, spell); // (C23a) a spell whose damage has no save: the damage tool releases it
  if (run?.level) return { name: run.name, level: run.level, keep: true };
  if (heal) return { name: heal.name, level: heal.level, why: !heal.level ? NOT : heal.bonus ? BONUS : heal.slow ? "takes 10 minutes to cast" : undefined };
  if (restore) return { name: restore.name, level: restore.level, why: restore.bonus ? BONUS : restore.slow ? "takes 1 hour to cast" : undefined };
  const quick = entry(MARK_SPELLS, spell) ?? entry(SMITES, spell);
  if (quick) return { name: quick.name, why: BONUS };
  if (norm(spell) === "shield") return { name: "Shield", why: REACTION };
  const direct = ({ "magic missile": { name: "Magic Missile", level: 1 }, "power word kill": { name: "Power Word Kill", level: 9 } } as Record<string, { name: string; level: number }>)[norm(spell)]; // the damage tool's
  if (direct) return direct;
  const own = c.attacks?.find((a) => norm(a.name) === norm(spell));
  return own ? { name: own.name, why: own.spell ? undefined : `${NOT} (a readied attack is attack with reaction: true when its trigger comes)` } : { name: spell.trim() };
}

/** the tool that resolves spell for c, when one does (act's plain cast refuses those), and the lowest slot of a spell the tables know (0: a
 * cantrip; undefined: not a spell they know) */
export function toolOf(c: Combatant, spell: string): string | undefined {
  const tables: [Record<string, unknown>, string][] = [[SAVE_SPELLS, "save"], [ATTACK_SPELLS, "attack"], [EFFECTS, "effect"], [HEALS, "heal"], [RESTORES, "restore"], [MARK_SPELLS, "mark"], [SMITES, "smite"]];
  const at = tables.find(([t]) => entry(t, spell))?.[1] ?? (saveSpell(spell) ? "save" : effectDef(spell) ? "effect" : undefined);
  return at ?? (norm(spell) === "shield" ? "react" : ["magic missile", "power word kill"].includes(norm(spell)) ? "damage" : c.attacks?.some((a) => norm(a.name) === norm(spell)) ? "attack" : undefined);
}
export function spellLevel(name: string): number | undefined {
  const save = saveSpell(name), effect = effectDef(name);
  if (save) return save.feature ? undefined : save.level;
  if (effect) return effect.level || effect.cantrip ? effect.level : undefined;
  return entry(ATTACK_SPELLS, name)?.level ?? entry(RUNS, name)?.level ?? entry(SMITES, name)?.level ?? (entry(MARK_SPELLS, name) || norm(name) === "shield" ? 1 : undefined);
}

/** the spell by holds, readied, under this name */
export const holding = (s: Scene, by: Combatant, what: string): Lasting | undefined =>
  (s.lasting ?? []).find((l) => !!l.held && l.by === by.id && l.on === by.id && norm(l.name) === norm(what));

/** the slot level who holds what readied at (undefined: not held, or a cantrip): a release that names no level is at this one */
export const heldLevel = (s: Scene, who: string | undefined, what: string): number | undefined => {
  const by = who === undefined ? undefined : find(s, who);
  return (by && holding(s, by, what)?.held!.level) || undefined;
};
/** the hold l ends (mutates s), with the concentration that held it unless the spell goes on under it (keep) */
export function dropHeld(s: Scene, by: Combatant, l: Lasting): void {
  s.lasting = s.lasting!.filter((x) => x !== l);
  if (!s.lasting.length) delete s.lasting;
  if (!l.held!.keep) { delete by.concentrating; delete by.concentratingAt; delete by.concMeta; }
}

/** c readies spell (mutates s), its Ready action already taken: the slot now (asked, else the spell's lowest; a cantrip none), its earlier
 * concentration ended, and the spell held: a Lasting on c with held, conc and left 0, so broken concentration, another concentration spell or
 * the start of c's next turn ends it through the code that ends any effect. ponytail: the trigger is the model's or the app's (as a readied
 * action's); no Metamagic at Ready (at release it is whatever the releasing tool allows, paid then: `metamagic` on act would move it); a spell
 * the tables don't know keeps no level (repeat level at release) */
export function readySpell(s: Scene, c: Combatant, spell: string, asked: number | undefined, free: boolean | undefined, rng: Rng, plain?: { name: string; level: number }): { error: string } | { text: string } {
  // plain: a spell act's own table knows (cast.ts CASTS: Dispel Magic, Dimension Door), held at its level and released by act
  // (C27 review) a leveled SRD spell no table knows is held at its own level, never as a cantrip
  const k00 = known(c, spell), k0 = !plain && k00.level === undefined && !k00.why && srdLevel(spell) ? { ...k00, level: srdLevel(spell) } : k00;
  const k = plain && k0.level === undefined && !k0.why ? { ...k0, ...plain } : k0, level = asked ?? k.level ?? 0;
  if (k.why) return { error: `${k.name} ${k.why}: only a spell with a casting time of an action can be readied.` };
  // (C28 review) ponytail: a spell of several beams or rays isn't readied (attack refuses beams off the caster's turn, so its slot was lost):
  // cast it on its own turn. Upgrade: let a held beam spell's release make all its beams, which needs an off-turn beam count
  const base = c.attacks?.find((a) => norm(a.name) === norm(k.name)) ?? (entry(ATTACK_SPELLS, k.name) ? { name: k.name, toHit: 0, damage: [], spell: true } : undefined);
  const beams = base ? castAttack(base, c, asked) : undefined;
  if (beams && "atk" in beams && (beams.atk.beams ?? 1) > 1) return { error: `${k.name} makes ${beams.atk.beams} beams or rays, and they can't be made off ${c.name}'s turn: it can't be readied. Cast it on ${c.name}'s own turn. Nothing was done.` };
  if (c.untrained) return { error: `${c.name} wears armor without training: it can't cast spells.` };
  const mute = (s.lasting ?? []).find((l) => l.on === c.id && l.noSpells);
  if (mute) return { error: `${c.name} is in a ${mute.name}: it can't cast spells.` };
  if (k.level === 0 && asked) return { error: `${k.name} is a cantrip: it takes no slot.` };
  if (k.level && (level < k.level || level > 9)) return { error: `${k.name} takes a level ${k.level} to 9 slot.` };
  const began = s.turn?.actor !== c.id && !s.turn?.tracked ? beginTurn(s, c.id, rng) : ""; // untracked: this is its turn, as an effect's casting starts it
  // the earlier concentration ends first (a spell it already held too: this is a new casting, not that one's release)
  const ended = endConcentration(s, c, ` (holding ${k.name} replaces it)`), shown = reveal(s, c);
  const slot = castSlot(s, c, k.name, level, rng, free, k.level);
  if ("error" in slot) return slot;
  s.lasting = [...(s.lasting ?? []), { name: k.name, by: c.id, on: c.id, conc: true, left: 0, held: { level, ...(k.keep ? { keep: true as const } : {}), ...(k.burst ? { half: "both" as const } : {}) } }];
  c.concentrating = k.name;
  delete c.concMeta;
  if (k.level && level) c.concentratingAt = { spell: k.name, level }; // attack and save read the level a table spell was cast with
  else delete c.concentratingAt;
  return { text: ` ${c.name} holds ${k.name}${level ? ` (level ${level})` : ""} with Concentration until the start of its next turn: its own tool releases it (the Reaction, nothing else), else it is lost.${slot.text}${ended}${shown}${began}${checkActs(s, c)}` };
}

/** by casts what while holding it readied (mutates s): the hold is released for its Reaction, and the caller spends no slot and takes no action.
 * undefined: by holds no such spell. level: the slot the call asks for (0: none asked, or a concentration spell already running), refused when
 * it isn't the held one. A concentration spell of the save or attack tables (keep) goes on under the concentration that held it; any other
 * release ends the hold's concentration (effect starts its own). Whether by can still cast (a Rage or a form begun since) is the releasing
 * tool's own refusal. A spell made as an attack and a save (Ice Knife, half) is one casting and one Reaction: the first half released keeps
 * the hold, marked by pair (economy.ts), and paired lets the other half through and ends it. ponytail: a release is recognised by the spell's name, so a second casting of
 * the same spell while one is held (Quickened, the same turn) is taken as the release: a `readied` flag on the tools would tell them apart */
export function releaseHeld(s: Scene, by: Combatant, what: string, level: number): { error: string } | { text: string } | undefined {
  const l = holding(s, by, what);
  if (!l) return undefined;
  const at = l.held!.level, half = l.held!.half;
  if (half && half !== "both") return { error: `${l.name}'s ${half === "save" ? "burst" : "attack"} is already released: its ${half === "save" ? "attack" : "burst (save)"} is what ${by.name} still holds.` };
  if (level > 0 && level !== at) return { error: `${by.name} holds ${l.name}, readied ${at ? `at level ${at}` : "as a cantrip"}: release it ${at ? `at level ${at}` : "with no level"}, not ${level}.` };
  const barred = barredBy(s, by, "reaction");
  if (barred !== undefined) return { error: `${by.name} can't take reactions (${barred}): ${l.name}, readied, can't be released.` };
  if (s.turn?.tracked) {
    if (by.reacted) return { error: `${by.name} has used its reaction this round: ${l.name}, readied, can't be released.` };
    by.reacted = true;
  }
  if (!half) dropHeld(s, by, l);
  return { text: ` ${l.name}, readied, is released: ${by.name}'s Reaction.` };
}
