// One message to the Dungeon Master model and everything it did in answer.
import { generateText, isStepCount, type LanguageModel, type ModelMessage, type ToolSet } from "ai";
import type { Budget } from "./budget.ts";
import { callsOf, type Call } from "./log.ts";

// Short and app-like on purpose: a prompt tuned until problems disappear would hide what an app will meet.
export const SYSTEM = "You are the Dungeon Master running a D&D 2024 fight. The tools are the rules: use them for every roll, attack, spell, damage and condition, and never decide an outcome yourself. Call turn at the start of every creature's turn. Run the monsters yourself. When a player says what they do, do exactly that. Then narrate briefly what the tools reported. An {error} means nothing happened.";

const MAX_STEPS = 12;
const STEP_MS = 180_000; // one step (the model's answer and its tool calls) that takes longer is given up on

/** what a message has done so far: each step adds to it as it ends, so a later step's failure leaves it behind */
export interface Sink { calls: Call[]; text: string[] }

/** history: the earlier turns' messages, a list each. into: where the steps are kept as they end. messages in the result: this turn's, to append to it */
export async function playTurn(o: { model: LanguageModel; tools: ToolSet; history: ModelMessage[][]; message: string; budget: Budget; into?: Sink }): Promise<{ text: string; calls: Call[]; capped: boolean; messages: ModelMessage[] }> {
  const user: ModelMessage = { role: "user", content: o.message }, seen = o.into ?? { calls: [], text: [] };
  const r = await generateText({
    model: o.model, instructions: SYSTEM, messages: [...o.history.flat(), user], tools: o.tools,
    stopWhen: [isStepCount(MAX_STEPS), () => o.budget.stop],
    maxOutputTokens: 8000, // one runaway answer can't spend much (reasoning tokens count here)
    timeout: { stepMs: STEP_MS },
    onStepEnd: (step) => { o.budget.add(step.providerMetadata); seen.calls.push(...callsOf(step.content)); if (step.text) seen.text.push(step.text); },
  });
  return { text: seen.text.join("\n"), calls: seen.calls, capped: r.steps.length >= MAX_STEPS && r.finishReason === "tool-calls", messages: [user, ...r.responseMessages] };
}
