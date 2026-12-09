// What a model playtest run records: one entry a message the script sends.

/** a tool call the model made; refused: the {error} it got back; unrun: the AI SDK rejected it before the tool ran (bad input, no such tool) */
export interface Call { tool: string; input: unknown; output: unknown; refused?: string; unrun?: true }
/** one message to the model and what came of it; player: whose scripted line it carried; script: the script had to move the turn on */
export interface TurnLog { message: string; text: string; calls: Call[]; capped: boolean; player?: string; script?: "left-open" | "forced"; broken: string[] }
export interface ScenarioLog { name: string; turns: TurnLog[]; ended: "won" | "lost" | "message-cap" | "budget" | "error" | "running"; error?: string }

/** the calls in a step's content parts */
export function callsOf(content: readonly unknown[]): Call[] {
  const calls: Call[] = [];
  for (const p of content as { type: string; toolName: string; input: unknown; output?: unknown; error?: unknown }[]) {
    if (p.type === "tool-result") {
      const error = (p.output as { error?: unknown } | undefined)?.error;
      calls.push({ tool: p.toolName, input: p.input, output: p.output, ...(typeof error === "string" ? { refused: error } : {}) });
    } else if (p.type === "tool-error") {
      const error = p.error instanceof Error ? p.error.message : String(p.error);
      calls.push({ tool: p.toolName, input: p.input, output: error, refused: error, unrun: true });
    }
  }
  return calls;
}
