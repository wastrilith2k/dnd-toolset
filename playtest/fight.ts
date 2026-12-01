// One seeded fight through the tools, as a model and its app would play it: schema-checked inputs, the scene kept as JSON between calls (as an
// app's storage would), the invariants after every call. The same seed replays the same fight.
import { resolveAttack } from "../src/attack.ts";
import type { AttackInput } from "../src/attack.ts";
import { resolveInitiative } from "../src/checks.ts";
import { seeded } from "../src/dice.ts";
import { resolvePending } from "../src/pending.ts";
import type { Reacted } from "../src/pending.ts";
import { dndTools } from "../src/tools.ts";
import { nextTurn } from "../src/turns.ts";
import type { Outcome, Scene } from "../src/types.ts";
import { broken, slotsLeft } from "./invariants.ts";
import { mover } from "./moves.ts";
import type { Move } from "./moves.ts";
import { table } from "./party.ts";

export interface Failure { seed: number; step: number; move: Move; problems: string[] }
export interface Fight { failure?: Failure; succeeded: Record<string, number>; refused: number }

const must = <R>(o: Outcome<R>) => { if ("error" in o) throw new Error(o.error); return o; };

export async function fight(seed: number, steps: number): Promise<Fight> {
  const dice = seeded(seed * 7919 + 1), next = mover(seeded(seed));
  let kept = JSON.stringify(must(nextTurn(must(resolveInitiative(table(), {}, dice)).scene, undefined, dice)).scene), saves = 0;
  const load = (): Scene => JSON.parse(kept) as Scene;
  const tools = dndTools(() => ({ load, save: (s: Scene) => { kept = JSON.stringify(s); saves++; }, rng: dice }));
  const succeeded: Record<string, number> = {};
  let refused = 0;
  // one slot a turn: what each counted creature had when this turn began
  let turnOf = "", had = new Map<string, number>(), spent = new Map<string, number>();
  for (let step = 0; step < steps; step++) {
    const scene = load(), move = next(scene), before = kept, was = saves, name = "tool" in move ? move.tool : `app:${move.app}`;
    const fail = (...problems: string[]): Fight => ({ failure: { seed, step, move, problems }, succeeded, refused });
    const key = `${scene.round}:${scene.turn?.actor}`;
    if (key !== turnOf) { turnOf = key; spent = new Map(); }
    had = new Map(scene.combatants.map((c) => [c.id, slotsLeft(c)]));
    let error: string | undefined, text: unknown;
    try {
      if ("tool" in move) {
        const tool = tools[move.tool as keyof typeof tools] as { inputSchema: { safeParse(x: unknown): { success: boolean; data?: unknown; error?: unknown } }; execute(i: unknown, c: unknown): Promise<{ error?: string; text?: unknown }> };
        const parsed = tool.inputSchema.safeParse(move.input);
        if (!parsed.success) return fail(`the player's input doesn't fit the schema: ${String(parsed.error)}`);
        const out = await tool.execute(parsed.data, {});
        error = out.error;
        text = out.text;
      } else {
        const input = structuredClone(scene);
        const out = move.app === "hold" ? resolveAttack(input, move.input as unknown as AttackInput, dice) : resolvePending(input, move.input as unknown as Reacted, dice);
        if (JSON.stringify(input) !== before) return fail("the handler changed the scene it was given");
        if ("error" in out) error = out.error;
        else { text = out.result.text; kept = JSON.stringify(out.scene); saves++; }
      }
    } catch (e) {
      return fail(`threw: ${(e as Error).stack}`);
    }
    if (error !== undefined) {
      refused++;
      if (saves !== was || kept !== before) return fail(`refused ("${error}") but the scene changed`);
      continue;
    }
    succeeded[name] = (succeeded[name] ?? 0) + 1;
    if (typeof text !== "string" || !text.trim() || /undefined|NaN|\[object/.test(text)) return fail(`bad text: ${String(text)}`);
    const after = load(), problems = broken(after);
    // one slot a turn for the actor of a counted tracked turn (Font of Magic and rests move slots without casting)
    const actor = scene.turn?.tracked ? after.combatants.find((c) => c.id === scene.turn!.actor) : undefined;
    if (actor?.attacksPerAction !== undefined && !["font_of_magic", "rest", "turn", "initiative"].includes(name)) {
      const down = (had.get(actor.id) ?? 0) - slotsLeft(actor);
      if (down > 0) spent.set(actor.id, (spent.get(actor.id) ?? 0) + down);
      if ((spent.get(actor.id) ?? 0) > 1) problems.push(`${actor.name} spent ${spent.get(actor.id)} slots in one turn`);
    }
    if (problems.length) return fail(...problems);
  }
  return { succeeded, refused };
}
