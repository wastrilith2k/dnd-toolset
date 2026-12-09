// What a run writes: a transcript a fight, and one summary.
import type { Budget } from "./budget.ts";
import { findings } from "./checks.ts";
import type { ScenarioLog } from "./log.ts";

/** text with the API key taken out: an error from a provider may quote what it was sent */
export const redact = (text: string, key: string | undefined): string => (key ? text.replaceAll(key, "[key]") : text);

const cut = (x: unknown) => JSON.stringify(x) ?? ""; // whole: what the tools reported is what the narration is read against
const ending = (log: ScenarioLog) => `Ended: ${log.ended}${log.error ? ` (${log.error})` : ""} after ${log.turns.length} messages.`;

export function transcript(log: ScenarioLog): string {
  const turns = log.turns.map((t, i) => [
    `## Message ${i + 1}${t.player ? ` (${t.player})` : ""}${t.script ? ` [${t.script}]` : ""}${t.capped ? " [step cap]" : ""}`,
    "```", t.message, "```",
    ...t.calls.map((c) => `- ${c.tool} ${JSON.stringify(c.input)}\n  ${c.refused ? `${c.unrun ? "NOT RUN" : "REFUSED"}: ${c.refused}` : cut(c.output)}`),
    ...t.broken.map((b) => `- BROKEN RULE: ${b}`),
    "", t.text,
  ].join("\n"));
  return [`# ${log.name}`, ending(log), ...turns].join("\n\n") + "\n";
}

export function summary(logs: ScenarioLog[], budget: Budget, model: string): string {
  const fights = logs.map((log) => {
    const found = findings(log), count: Record<string, number> = {}, tools: Record<string, number> = {};
    for (const f of found) count[f.kind] = (count[f.kind] ?? 0) + 1;
    for (const t of log.turns) for (const c of t.calls) tools[c.tool] = (tools[c.tool] ?? 0) + 1;
    return [
      `## ${log.name}`, ending(log),
      `Calls: ${Object.entries(tools).map(([k, n]) => `${k} ${n}`).join(", ") || "none"}.`,
      `Findings: ${Object.entries(count).map(([k, n]) => `${k} ${n}`).join(", ") || "none"}.`,
      ...found.map((f) => `- message ${f.turn}, ${f.kind}: ${f.detail}`),
    ].join("\n");
  });
  const head = `# Model playtest: ${model}\n\nSpent $${budget.spent.toFixed(4)} of $${budget.cap}.${budget.blind ? " STOPPED: a step came back with no cost, so spending could not be counted." : ""}`;
  return [head, ...fights].join("\n\n") + "\n";
}
