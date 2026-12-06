// One seeded fight through the tools, as a model and its app would play it: schema-checked inputs, the scene kept as JSON between calls (as an
// app's storage would), the invariants after every call. The same seed replays the same fight.
import { resolveInitiative } from "../src/checks.ts";
import { inPlay } from "../src/conditions.ts";
import { seeded } from "../src/dice.ts";
import { INTERNAL_ERROR, dndTools } from "../src/tools.ts";
import { nextTurn } from "../src/turns.ts";
import type { Outcome, Scene } from "../src/types.ts";
import { broken, slotsLeft } from "./invariants.ts";
import { mover, reader } from "./moves.ts";
import type { Move } from "./moves.ts";
import { pathsOf } from "./paths.ts";
import { table } from "./party.ts";

export interface Failure { seed: number; step: number; move: Move; problems: string[] }
/** succeeded: each tool's successes; paths: each rule path's (paths.ts); log: every call's answer and then the last scene, what a replay repeats */
export interface Fight { failure?: Failure; succeeded: Record<string, number>; paths: Record<string, number>; refused: number; log: string[] }

/** (C27) an {error} that is a handler's exception, caught by the tools: a bug, never a refusal to count */
export const crashed = (error?: string) => !!error?.startsWith(INTERNAL_ERROR);
const must = <R>(o: Outcome<R>) => { if ("error" in o) throw new Error(o.error); return o; };

export async function fight(seed: number, steps: number): Promise<Fight> {
  // every die must come from the fight's seeded Rng: one rolled by Math.random would make a seed unrepeatable
  const real = Math.random;
  Math.random = () => { throw new Error("a die was rolled with Math.random, not the fight's Rng"); };
  try { return await play(seed, steps); }
  finally { Math.random = real; }
}

async function play(seed: number, steps: number): Promise<Fight> {
  const dice = seeded(seed * 7919 + 1), next = mover(seeded(seed));
  let kept = JSON.stringify(must(nextTurn(must(resolveInitiative(table(), {}, dice)).scene, undefined, dice)).scene), saves = 0;
  const read = (): Scene => JSON.parse(kept) as Scene;
  // every scene handed to a tool is held on to, to see that its handler changed none of them
  let handed: Scene[] = [];
  const tools = dndTools(() => ({ load: () => { const s = read(); handed.push(s); return s; }, save: (s: Scene) => { kept = JSON.stringify(s); saves++; }, rng: dice }));
  const succeeded: Record<string, number> = {}, paths: Record<string, number> = {}, log: string[] = [];
  let refused = 0;
  // one slot a turn: what each counted creature has spent in the turn being played
  let turnOf = "", spent = new Map<string, number>();
  for (let step = 0; step < steps; step++) {
    handed = [];
    const scene = read(), move = reader(step, scene) ?? next(scene), before = kept, was = saves, name = move.tool;
    const fail = (...problems: string[]): Fight => ({ failure: { seed, step, move, problems }, succeeded, paths, refused, log });
    const key = `${scene.round}:${scene.turn?.actor}`;
    if (key !== turnOf) { turnOf = key; spent = new Map(); }
    // (a creature's slots under a spell's form are in the form's saved stat block: counted with its own, so the swap itself spends none)
    const slotsOf = (x: Scene, c: { id: string; slots?: Scene["combatants"][number]["slots"] }) => slotsLeft(c as Scene["combatants"][number]) + (x.lasting ?? []).filter((l) => l.on === c.id && !!l.form).reduce((n, l) => n + (l.was?.slots ?? []).reduce((m, y) => m + y.left, 0), 0);
    const had = new Map(scene.combatants.map((c) => [c.id, slotsOf(scene, c)]));
    let error: string | undefined, text: unknown;
    try {
      const tool = tools[move.tool as keyof typeof tools] as { inputSchema: { safeParse(x: unknown): { success: boolean; data?: unknown; error?: unknown } }; execute(i: unknown, c: unknown): Promise<{ error?: string; text?: unknown }> };
      const parsed = tool.inputSchema.safeParse(move.input);
      if (!parsed.success) return fail(`the player's input doesn't fit the schema: ${String(parsed.error)}`);
      const dropped = Object.keys(move.input).filter((k) => !(k in (parsed.data as object)));
      if (dropped.length) return fail(`the schema silently dropped ${dropped.join(", ")}: that input was never played`);
      const out = await tool.execute(parsed.data, {});
      error = out.error;
      text = out.text;
      if (handed.some((s) => JSON.stringify(s) !== before)) return fail("the handler changed the scene it was given");
    } catch (e) {
      return fail(`threw: ${(e as Error).stack}`);
    }
    log.push(`${step} ${name} ${error ?? String(text)}`);
    if (crashed(error)) return fail(`a handler threw: ${error}`);
    if (error !== undefined) {
      refused++;
      if (saves !== was || kept !== before) return fail(`refused ("${error}") but the scene changed`);
      continue;
    }
    succeeded[name] = (succeeded[name] ?? 0) + 1;
    // C24: status and help only read: nothing is saved, and the scene is as it was
    if ((name === "status" || name === "help") && (saves !== was || kept !== before)) return fail(`${name} saved or changed the scene: it only reads`);
    if (typeof text !== "string" || !text.trim() || /undefined|NaN|\[object/.test(text)) return fail(`bad text: ${String(text)}`);
    const after = read(), problems = broken(after);
    if (scene.pending && !after.pending && name !== "react") problems.push(`a held hit vanished in a ${name} call: only react lands one`);
    // C18: a Warding Bond ends when its caster drops to 0 HP; releasing a readied spell spends no slot of its caster's (Ready spent it)
    const hpOf = (x: Scene, id: string) => x.combatants.find((c) => c.id === id)?.hp ?? 0;
    for (const l of after.lasting ?? []) if (l.name === "Warding Bond" && l.mods?.resist?.includes("all") && hpOf(scene, l.by) > 0 && hpOf(after, l.by) <= 0) problems.push(`Warding Bond on ${l.on} outlived its caster ${l.by}'s drop to 0 HP`);
    for (const l of scene.lasting ?? []) if (l.held && /readied, is released/.test(text) && !(after.lasting ?? []).some((x) => x.held && x.by === l.by) && slotsOf(after, after.combatants.find((c) => c.id === l.by)!) < (had.get(l.by) ?? 0)) problems.push(`${l.by} released ${l.name}, readied, and spent a slot`);
    // C27: Initiative rolled while a turn is tracked never touches that turn or the round
    if (name === "initiative" && scene.turn?.tracked && !/^The last fight is over/.test(text) && (JSON.stringify(after.turn) !== JSON.stringify(scene.turn) || (scene.round !== undefined && after.round !== scene.round))) problems.push("initiative changed the tracked turn or the round of a fight going on");
    // C27 review: a fight restarts by itself only when one side of its order (player or not) has no one standing
    if (name === "initiative" && scene.turn?.tracked && !move.input.newFight && !after.turn) { const up = (scene.order ?? []).map((id) => scene.combatants.find((c) => c.id === id)).filter((c) => c && c.hp > 0 && !c.dead);
      if (new Set(up.map((c) => !!c!.player)).size > 1) problems.push("initiative restarted a fight with both sides still standing"); }
    // C27: after a rest no effect is left with less than the rest's length on its clock
    if (name === "rest") for (const l of after.lasting ?? []) if (l.left !== undefined && scene.lasting?.some((x) => x.name === l.name && x.on === l.on && x.left !== undefined && x.left < (move.input.kind === "long" ? 4800 : 600))) problems.push(`${l.name} on ${l.on} outlasted a rest longer than it`);
    for (const k of pathsOf(move, text, JSON.parse(before) as Scene, after)) paths[k] = (paths[k] ?? 0) + 1;
    // C20: off its own tracked turn a creature spends none of the turn's economy (a legendary action, a Reaction and free change no count)
    const doer = [move.input.attacker, move.input.caster, move.input.by, move.input.who, move.input.bard].find((x) => typeof x === "string"), eco = (x: Scene) => JSON.stringify([x.turn?.bonus, x.turn?.magic, x.turn?.acted, x.turn?.attacks, x.turn?.slot]);
    const doing = scene.combatants.find((c) => c.name === doer);
    if (scene.turn?.tracked && doing && doing.id !== scene.turn.actor && after.turn?.actor === scene.turn.actor && !["turn", "initiative", "rest", "react"].includes(name) && move.input.source !== "Counterspell" && eco(scene) !== eco(after)) problems.push(`${doing.name} isn't the turn's actor, and the turn's economy changed: ${eco(scene)} to ${eco(after)}`);
    // (Counterspell takes the countered caster.s action: the actor.s, by another.s Reaction)
    // C20: a creature at 0 HP that makes no death saves does nothing
    if (doing && !inPlay(doing) && !["turn", "initiative", "rest", "react", "end", "condition", "damage", "heal", "restore", "death_save", "inspire", "save"].includes(name)) problems.push(`${doing.name} is at 0 HP with no death saves, and its ${name} went through`);
    // one slot a turn for the actor of a tracked turn (C20: every one is counted; Font of Magic and rests move slots without casting)
    const actor = scene.turn?.tracked ? after.combatants.find((c) => c.id === scene.turn!.actor) : undefined;
    if (actor && !["font_of_magic", "regain", "rest", "turn", "initiative"].includes(name) && move.input.spell !== "Eldritch Smite") { // Eldritch Smite's Pact slot is no spell
      const down = (had.get(actor.id) ?? 0) - slotsOf(after, actor);
      if (down > 0) spent.set(actor.id, (spent.get(actor.id) ?? 0) + down);
      if ((spent.get(actor.id) ?? 0) > 1) problems.push(`${actor.name} spent ${spent.get(actor.id)} slots in one turn`);
    }
    if (problems.length) return fail(...problems);
  }
  log.push(kept);
  return { succeeded, paths, refused, log };
}
