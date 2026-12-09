// One fight: the script says whose turn it is and what the player does; the model does the rest through dndTools.
import type { LanguageModel, ModelMessage, ToolSet } from "ai";
import { seeded } from "../../src/dice.ts";
import { statusText, summarize } from "../../src/status.ts";
import { dndTools } from "../../src/tools.ts";
import type { Combatant, Scene } from "../../src/types.ts";
import { broken } from "../invariants.ts";
import type { Budget } from "./budget.ts";
import type { Call, ScenarioLog, TurnLog } from "./log.ts";
import type { Scenario } from "./scenarios.ts";
import { playTurn, type Sink } from "./turn.ts";

const HISTORY = 4; // earlier turns sent with each message
const MONSTERS = "Run the monsters' turns until a player character is up.";
const NUDGE = "Run the next turns until another player character is up.";
const down = (c: Combatant) => c.hp <= 0 || !!c.dead;

/** onTurn: told after every message with the log so far (ended "running"), so a run that is interrupted has written what it paid for */
export async function playScenario(s: Scenario, o: { model: LanguageModel; seed: number; budget: Budget; onTurn?: (log: ScenarioLog) => void }): Promise<ScenarioLog> {
  // the scene is kept as JSON between calls, as an app's store would
  let stored = JSON.stringify(s.scene());
  const load = (): Scene => JSON.parse(stored);
  const add = (who: Combatant[]) => { const x = load(); x.combatants.push(...who); stored = JSON.stringify(x); };
  const everyone: Scene = { ...s.scene(), combatants: [...s.scene().combatants, ...(s.arrive?.who() ?? []), ...(s.second?.who() ?? [])] };
  let breaks = new Set<string>();
  const rng = seeded(o.seed);
  const tools = dndTools(() => ({ load, save: (x: Scene) => { stored = JSON.stringify(x); for (const b of broken(x, everyone)) breaks.add(b); }, rng }));

  const turns: TurnLog[] = [], history: ModelMessage[][] = [], said: Record<string, number> = {};
  const end = (ended: ScenarioLog["ended"], error?: string): ScenarioLog => ({ name: s.name, turns, ended, ...(error ? { error } : {}) });
  const whose = (x: Scene) => (x.turn ? `${x.turn.actor} ${x.round ?? 0}` : "");
  let stage: "first" | "rest" | "open" | "second" = "first", arrived = false, stuck = false;

  while (turns.length < s.maxMessages) {
    if (o.budget.stop) return end("budget");
    let line: string, player: string | undefined, script: TurnLog["script"], before = "";
    if (stage === "rest") { line = s.second!.rest; stage = "open"; }
    else if (stage === "open") { add(s.second!.who()); for (const k of Object.keys(said)) delete said[k]; line = s.second!.open; stage = "second"; }
    else if (!turns.length) line = s.open;
    else {
      let news = "";
      const monstersDown = () => load().combatants.every((c) => c.player || down(c));
      if (s.arrive && !arrived && ((load().round ?? 0) >= s.arrive.round || monstersDown())) { add(s.arrive.who()); arrived = true; news = `${s.arrive.say} `; }
      const scene = load();
      if (scene.combatants.every((c) => !c.player || down(c))) return end("lost");
      if (monstersDown()) {
        if (s.second && stage === "first") { stage = "rest"; continue; }
        return end("won");
      }
      const actor = scene.combatants.find((c) => c.id === scene.turn?.actor);
      const held = scene.pending && scene.combatants.find((c) => c.id === scene.pending!.on);
      before = whose(scene);
      if (held?.player && !down(held)) { player = held.id; line = s.reactions?.[held.id] ?? "No reaction."; } // a hit held for a player's reaction: the player answers
      else if (!actor) line = "Start the first turn.";
      else if (stuck) { line = NUDGE; script = "left-open"; }
      else if (!actor.player || actor.dead) line = actor.player ? NUDGE : MONSTERS;
      else {
        player = actor.id;
        const lines = s.lines[actor.id]!, n = said[actor.id] ?? 0;
        if (down(actor)) line = `${actor.name} is down. Handle their turn.`;
        else { line = `${lines[n % lines.length]} That's my turn.`; said[actor.id] = n + 1; }
      }
      line = news + line;
    }

    const state = summarize(load());
    const message = `${"error" in state ? state.error : statusText(state)}\n\n${line}`;
    breaks = new Set();
    const sink: Sink = { calls: [], text: [] };
    let r: Awaited<ReturnType<typeof playTurn>>;
    try { r = await playTurn({ model: o.model, tools: tools as ToolSet, history: history.slice(-HISTORY), message, budget: o.budget, into: sink }); }
    catch (e) {
      // what the failed message had already done (and been charged for) stays in the transcript
      turns.push({ message, text: sink.text.join("\n"), calls: sink.calls, capped: false, ...(player ? { player } : {}), ...(script ? { script } : {}), broken: [...breaks] });
      const log = end("error", e instanceof Error ? e.message : String(e));
      o.onTurn?.(log);
      return log;
    }
    history.push(r.messages);

    // the same creature still up in the same round: nudge once, then move the turn on ourselves. (Not while a hit is held: that waits for a reaction)
    const after = load();
    const same = !!before && whose(after) === before && !after.pending && !after.combatants.every((c) => c.player || down(c));
    if (same && stuck) {
      const out = await tools.turn.execute({}, {}) as { error?: string };
      const call: Call = { tool: "turn", input: {}, output: out, ...(out.error ? { refused: out.error } : {}) };
      r.calls.push(call);
      if (whose(load()) !== before) script = "forced"; // only a turn that moved is a forced one
      stuck = false;
    } else stuck = same;
    turns.push({ message, text: r.text, calls: r.calls, capped: r.capped, ...(player ? { player } : {}), ...(script ? { script } : {}), broken: [...breaks] });
    o.onTurn?.(end("running"));
  }
  return end(o.budget.stop ? "budget" : "message-cap");
}
