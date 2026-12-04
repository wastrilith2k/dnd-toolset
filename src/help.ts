// On-demand help (C24): the reference text a model is not sent on every request. A tool's name gives its full description and every input's
// full line; "names" lists what each tool knows by name, from the tables; the rest are the topics tools.ts passes in. Also the near-miss check
// that keeps a misspelled name from passing as free text now that the lists are here and not in what is sent.
// ponytail: a tool's help is its reference text as written, not a manual; write one if models read it badly.
// Names from the System Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0
// (https://creativecommons.org/licenses/by/4.0/legalcode).
import { ACTS } from "./act.ts";
import { ownRow } from "./conditions.ts";
import { BEASTS } from "./beasts.ts";
import { CASTS } from "./cast.ts";
import { MORE_EFFECTS } from "./effects-more.ts";
import { FEATURE_EFFECTS } from "./feature-effects.ts";
import { FEATURE_HEALS, FEATURE_SAVES } from "./fixed.ts";
import { SHAPES } from "./forms.ts";
import { GEAR_CHECKS } from "./gearcheck.ts";
import { MORE_HEALS, MORE_SAVES as MORE_FEATURE_SAVES } from "./hazards.ts";
import { HEALS } from "./heal.ts";
import { EFFECTS } from "./lasting.ts";
import { MARK_SPELLS } from "./marks.ts";
import { distance } from "./names.ts";
import { REGAINS } from "./regain.ts";
import { RESTORE_SPELLS } from "./restore.ts";
import { SMITES } from "./smite.ts";
import { ATTACK_SPELLS, SAVE_SPELLS } from "./spells.ts";
import { SRD_SPELLS } from "./srd-spells.ts";
import { STAT_BLOCK_NAMES } from "./srd-stat-names.ts";
import { MORE_SAVES, RUNS } from "./spells-more.ts";
import type { Combatant } from "./types.ts";

const of = (...tables: Record<string, unknown>[]) => tables.flatMap((t) => Object.values(t).map((x) => (x as { name: string }).name)).sort();

/** the names each tool knows, from the tables its handler reads: a name here brings its own numbers */
export const KNOWN: Record<string, string[]> = {
  save: [...new Set(of(SAVE_SPELLS, MORE_SAVES, FEATURE_SAVES, MORE_FEATURE_SAVES))],
  attack: of(ATTACK_SPELLS),
  effect: [...new Set([...of(EFFECTS, MORE_EFFECTS, FEATURE_EFFECTS), ...Object.keys(SHAPES)])],
  heal: [...new Set(of(HEALS, FEATURE_HEALS, MORE_HEALS)), "Lay on Hands", "Preserve Life"],
  damage: [...of(RUNS), "Magic Missile", "Power Word Kill", "Fire's Burn", "Frost's Chill", "Storm's Thunder", "Superior Hunter's Prey", "Holy Nimbus"],
  act: [...ACTS, ...of(CASTS)],
  restore: [...RESTORE_SPELLS],
  smite: [...of(SMITES), "Eldritch Smite"],
  mark: of(MARK_SPELLS),
  check: [...GEAR_CHECKS],
  regain: [...REGAINS],
  wild_shape: Object.keys(BEASTS),
};
/** every spell name any table knows (act refuses one another tool casts; a typo of one must not be cast as a cantrip) */
const SPELLS = [...new Set([...KNOWN.save!, ...KNOWN.attack!, ...KNOWN.effect!, ...KNOWN.heal!, ...KNOWN.damage!, ...of(CASTS), ...KNOWN.restore!, ...KNOWN.smite!, ...KNOWN.mark!, "Shield"])];

const key = (x: string) => x.trim().toLowerCase().replace(/’/g, "'");
/** the real names a near-miss is never read into: every SRD spell, and every trait and action name of an SRD stat block */
const REAL = new Set([...SPELLS, ...SRD_SPELLS, ...STAT_BLOCK_NAMES].map(key));
/** the words those names are made of: a name made only of them is another name ("Poison Ray", "Fire Form"), not a misspelling */
const WORDS = new Set([...REAL].flatMap((n) => n.split(/[ /-]/)));

/** why given can't be taken as free text by tool: it is one or two letters from a longer name the tools know (one letter, for a name of 6 or 7),
 * so it reads as that name misspelled. Never for a known name of 5 letters or fewer (Harm, Rage, Heal: too many real names sit one letter
 * away, a Vampire's Charm, a Rake), a known name itself, another SRD spell's or stat block trait's or action's name, a name two letters away
 * whose every word is a word of those names, or anything named on by's own sheet (a trait, an action, an
 * attack, a use, a Recharge ability, an at-will spell). The message names the tool that knows the near name, which may not be the one called.
 * ponytail: edit distance, as traits.ts checkScene; a homebrew name that close to a long SRD one must be told apart ("the Firebale trap");
 * test/c24-near.test.ts holds every SRD stat block name clear of it */
export function nearName(tool: "save" | "damage" | "act", given: string | undefined, by?: Combatant): { error: string } | undefined {
  if (!given?.trim()) return undefined;
  const g = key(given);
  if (REAL.has(g)) return undefined; // a real name the tables don't resolve is itself
  const sheet = [...(by?.actions ?? []), ...(by?.attacks ?? []), ...(by?.uses ?? []), ...(by?.recharge ?? [])].map((x) => x?.name).concat(by?.traits ?? [], by?.atWill ?? []);
  if (sheet.some((n) => typeof n === "string" && key(n) === g)) return undefined;
  const near = SPELLS.filter((n) => n.length > 5).map((n) => ({ n, d: distance(key(n), g) })).filter((x) => x.d <= (x.n.length >= 8 ? 2 : 1)).sort((a, b) => a.d - b.d)[0];
  // one made only of real words is another name ("Poison Ray"), unless it is a single letter from a known one ((C25) "Fire Ball", "Spirit Guardian")
  if (!near || (near.d > 1 && g.split(/[ /-]/).every((w) => WORDS.has(w)))) return undefined;
  const owner = KNOWN[tool]!.includes(near.n) ? tool : Object.keys(KNOWN).find((k) => KNOWN[k]!.includes(near.n)) ?? "react";
  return { error: `"${given.trim()}" is one or two letters from "${near.n}", which the ${owner} tool knows by name, so it can't be taken as written: nothing was done. If it is ${near.n}, spell it so${owner === tool ? "" : ` and call ${owner}`}. If it is something else, call again with a name that can't be mistaken for it (or put it on the creature's sheet: a name there is always taken).` };
}

/** a tool's reference: its full description and its input schema as JSON Schema, each input with its full line */
export interface ToolDoc { description: string; schema: unknown }

type Js = { type?: string; description?: string; enum?: unknown[]; properties?: Record<string, Js>; required?: string[]; items?: Js; anyOf?: Js[]; minimum?: number; maximum?: number };
const kind = (j: Js): string => (j.enum ? j.enum.map((e) => JSON.stringify(e)).join(" | ") : j.anyOf ? j.anyOf.map(kind).join(" or ") : j.type === "array" ? `list of ${kind(j.items ?? {})}` : j.type === "integer" || j.type === "number" ? `${j.type}${j.minimum !== undefined ? ` ${j.minimum} to ${j.maximum}` : ""}` : j.type ?? "any");
function lines(j: Js, prefix = ""): string[] {
  return Object.entries(j.properties ?? {}).flatMap(([k, p]) => {
    const inner = p.type === "array" ? p.items : p.anyOf?.find((x) => x.properties) ?? p, text = [p.description, p.items?.description].filter(Boolean).join(" Each: ");
    return [`- ${prefix}${k} (${j.required?.includes(k) ? "required" : "optional"}; ${kind(p)})${text ? `: ${text}` : ""}`, ...lines(inner ?? {}, `${prefix}${k}.`)];
  });
}

/** help for topic: a tool's reference (input: only that input's line), or one of topics; "names" is every tool's known names */
export function helpText(docs: Record<string, ToolDoc>, topics: Record<string, string>, topic: string, input?: string): { text: string } | { error: string } {
  const t = key(topic).replace(/ /g, "_"), all = { ...topics, names: `The names each tool knows (a name here brings its own numbers: give nothing the tool fixes).\n${Object.entries(KNOWN).map(([k, v]) => `${k}: ${v.join(", ")}.`).join("\n")}` };
  const doc = ownRow(docs, t), text = ownRow(all as Record<string, string>, t); // (C25) "constructor" is no topic
  if (!doc && text === undefined) return { error: `No help topic "${topic}". Topics: ${Object.keys(docs).join(", ")} (each tool), ${Object.keys(all).join(", ")}.` };
  if (!doc) return input ? { error: `input narrows a tool's help: "${topic}" is a topic, so leave input out.` } : { text: text! };
  const js = doc.schema as Js, every = lines(js);
  if (input === undefined) return { text: `${t}: ${doc.description}\nInputs:\n${every.join("\n")}${KNOWN[t] ? `\nNames it knows: ${KNOWN[t]!.join(", ")}.` : ""}` };
  const mine = every.filter((l) => l.startsWith(`- ${input.trim()} `) || l.startsWith(`- ${input.trim()}.`));
  return mine.length ? { text: `${t}\n${mine.join("\n")}` } : { error: `${t} has no input "${input}". Its inputs: ${Object.keys(js.properties ?? {}).join(", ")}.` };
}
