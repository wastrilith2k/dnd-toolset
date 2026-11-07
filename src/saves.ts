// Saving throws (2024): one creature's (saveThrow: its conditions, traits, cover, Exhaustion and Legendary Resistance) and a whole effect's
// (resolveSave: one creature or many, the damage rolled once for all of them, half or none on a success, conditions on a failure). Ported from
// obvious_mimic_runner src/play/conditions.ts' saveRule and rollmods.ts' checkMods. Rules paraphrased from the System Reference Document 5.2.1 by
// Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
import { d20Expr, playerFaces, roll, rollPart } from "./dice.ts";
import type { Rng } from "./dice.ts";
import { COVER, cantAct, exhaustion, fold, has, title } from "./conditions.ts";
import { find, land, names } from "./scene.ts";
import type { Ability, Asked, Combatant, Cover, Damage, Outcome, Scene } from "./types.ts";

const AUTO_FAIL = ["paralyzed", "petrified", "stunned", "unconscious"];

/** one creature's save: saved; the d20s rolled (none on an automatic failure); legendary: Legendary Resistance turned a failure into it */
export interface Thrown { saved: boolean; d20: number[]; total?: number; legendary?: true; text: string }
/** spell: a spell's save (Magic Resistance); mode: from circumstances only; cover: its (DEX saves); d20: the player's own faces */
export interface ThrowOpts { spell?: boolean; mode?: Asked; cover?: Cover; d20?: number[] }

/** on's save against dc (mutates on: a Legendary Resistance use). Paralyzed, Petrified, Stunned and Unconscious fail STR and DEX saves unrolled;
 * Restrained: Disadvantage on DEX saves; Magic Resistance: Advantage on a spell's; Danger Sense: Advantage on DEX saves unless it can't act;
 * cover on DEX saves; Exhaustion -2 per level. No save bonus in the scene rolls +0, and the text says so. Legendary Resistance, while it has a
 * use, turns any failure into a success. ponytail: Legendary Resistance is always spent (a DM may keep it for a bigger save); add a choice when
 * an app asks */
export function saveThrow(on: Combatant, ability: Ability, dc: number, rng: Rng, o: ThrowOpts = {}): Thrown | { error: string } {
  const a = ability.toUpperCase(), auto = ability === "str" || ability === "dex" ? AUTO_FAIL.find((k) => has(on.conditions, k)) : undefined;
  let r: Thrown;
  if (auto) r = { saved: false, d20: [], text: `${on.name} ${a} save vs DC ${dc}: fails automatically (${title(auto)})` };
  else {
    const adv: string[] = [], dis: string[] = [];
    if (ability === "dex" && has(on.conditions, "restrained")) dis.push("Restrained: Disadvantage");
    if (o.spell && has(on.traits, "magic resistance")) adv.push("Magic Resistance: Advantage");
    if (ability === "dex" && !cantAct(on) && has(on.traits, "danger sense")) adv.push("Danger Sense: Advantage");
    const m = fold(adv, dis, o.mode), exh = exhaustion(on), cov = ability === "dex" && o.cover ? COVER[o.cover] : 0, bonus = on.saves?.[ability];
    const why = [m.note, exh && `Exhaustion ${exh}: -${2 * exh}`, cov && `${o.cover} cover: +${cov}`, bonus === undefined && `no ${a} save in the scene: +0`].filter(Boolean).join("; ");
    const own = o.d20 && playerFaces(o.d20, m.mode, `${on.name}'s ${a} save`, m.note);
    if (own && "error" in own) return own;
    const d = roll(d20Expr((bonus ?? 0) - 2 * exh + cov, m.mode), own || rng), saved = d.total >= dc;
    r = { saved, d20: d.dice, total: d.total, text: `${on.name} ${a} save ${d.text} vs DC ${dc}${why && ` (${why})`}: ${saved ? "success" : "fail"}` };
  }
  if (!r.saved && (on.legendary ?? 0) > 0) {
    on.legendary! -= 1;
    r = { ...r, saved: true, legendary: true, text: `${r.text}; Legendary Resistance: success instead (${on.legendary} left)` };
  }
  return r;
}

/** targets save against dc. damage: rolled once for all of them, each target's share through its own defenses; half (the default with damage):
 * a success takes half, else none; conditions: what a failure gives each target still standing. source names it ("Fireball"). cover: each
 * target's own. d20: the player's own faces, for one target */
export interface SaveInput {
  targets: string[]; ability: Ability; dc: number; source?: string; spell?: boolean; damage?: Damage[]; half?: boolean; conditions?: string[];
  mode?: Asked; cover?: { target: string; cover: Cover }[]; d20?: number[];
}
/** one target's save: damage: its share before and after its defenses; conditions: the ones a failure gave it (none when immune or already in them) */
export interface TargetSave { target: string; saved: boolean; d20: number[]; total?: number; legendary?: true; damage?: { amount: number; dealt: number }; conditions?: string[]; hp: number; dropped: boolean; text: string }
export interface SaveResult { source?: string; ability: Ability; dc: number; damage?: { amount: number; dice: string }; saves: TargetSave[]; text: string }

/** a saving throw effect on its targets. A target at 0 HP that isn't dying is skipped. Evasion (not while it can't act): on a DEX save for half,
 * none on a success and half on a failure */
export function resolveSave(scene: Scene, input: SaveInput, rng: Rng = Math.random): Outcome<SaveResult> {
  const s = structuredClone(scene), ons: Combatant[] = [], covers = new Map<string, Cover>();
  if (!input.targets.length) return { error: "Name at least one creature that saves." };
  for (const t of input.targets) {
    const on = find(s, t);
    if (!on) return { error: `No combatant "${t}". In the scene: ${names(s)}.` };
    if (ons.includes(on)) return { error: `${on.name} is named twice.` };
    ons.push(on);
  }
  if (input.d20 && ons.length > 1) return { error: "d20 is the player's own roll for one creature's save: name one target." };
  for (const x of input.cover ?? []) {
    const on = find(s, x.target);
    if (!on) return { error: `No combatant "${x.target}". In the scene: ${names(s)}.` };
    covers.set(on.id, x.cover);
  }
  let rolled: { type: string; r: { total: number; text: string } }[];
  try { rolled = (input.damage ?? []).map((p) => ({ type: p.type.trim().toLowerCase(), r: rollPart(p.dice, rng) })); }
  catch (e) { return { error: `${(e as Error).message}: give dice as "8d6" or "2d10+4".` }; }
  const half = input.half ?? true, parts = rolled.map((p) => ({ type: p.type, amount: p.r.total })), dice = rolled.map((p) => `${p.r.text} ${p.type}`).join("; ");
  const wants = (input.conditions ?? []).map((k) => title(k.trim().toLowerCase())).filter(Boolean);
  const saves: TargetSave[] = [], lines: string[] = [];
  for (const on of ons) {
    if (on.hp <= 0 && !on.dying) { lines.push(`${on.name} is at 0 HP: skipped.`); continue; }
    const t = saveThrow(on, input.ability, input.dc, rng, { spell: input.spell, mode: input.mode, cover: covers.get(on.id), d20: input.d20 });
    if ("error" in t) return t;
    const out: TargetSave = { target: on.name, saved: t.saved, d20: t.d20, ...(t.total !== undefined ? { total: t.total } : {}), ...(t.legendary ? { legendary: t.legendary } : {}), hp: on.hp, dropped: false, text: "" };
    let line = `${t.text}.`;
    if (parts.length) {
      const evasion = input.ability === "dex" && half && has(on.traits, "evasion") && !cantAct(on);
      const share = t.saved ? (half && !evasion ? "half" : "none") : evasion ? "half" : "all";
      if (share === "none") line += evasion ? " Evasion: no damage." : "";
      else {
        const l = land(s, on, parts, share === "half");
        Object.assign(out, { damage: { amount: l.amount, dealt: l.dealt }, dropped: l.dropped });
        line += ` ${evasion ? "Evasion: half. " : share === "half" ? "Half: " : ""}${l.text}`;
      }
    }
    if (!t.saved && wants.length && on.hp > 0) {
      const given = wants.filter((k) => !has(on.immune, k.toLowerCase()) && !has(on.conditions, k.toLowerCase()));
      if (given.length) { on.conditions = [...(on.conditions ?? []), ...given]; line += ` ${on.name} is ${given.join(" and ")}.`; }
      for (const k of wants.filter((k) => !given.includes(k))) line += has(on.immune, k.toLowerCase()) ? ` ${on.name} can't be ${k} (immune).` : ` ${on.name} is already ${k}.`;
      out.conditions = given;
    }
    Object.assign(out, { hp: on.hp, text: line });
    saves.push(out);
    lines.push(line);
  }
  const head = input.source || parts.length ? `${input.source ?? "Damage"}:${parts.length ? ` ${dice}.` : ""} ` : "";
  return { scene: s, result: {
    ...(input.source ? { source: input.source } : {}), ability: input.ability, dc: input.dc,
    ...(parts.length ? { damage: { amount: parts.reduce((n, p) => n + p.amount, 0), dice } } : {}), saves, text: head + lines.join(" "),
  } };
}
