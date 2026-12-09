// npm run playtest:model -- [fight...] [--model id] [--cap dollars] [--seed n]: a real model runs the fights through the tools. It costs money
// (OpenRouter), so it is never part of npm test. OPENROUTER_API_KEY comes from the environment or .env.
import { mkdirSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { createOpenRouter } from "@openrouter/ai-sdk-provider";
import { Budget } from "./budget.ts";
import { findings } from "./checks.ts";
import type { ScenarioLog } from "./log.ts";
import { playScenario } from "./play.ts";
import { redact, summary, transcript } from "./report.ts";
import { SCENARIOS } from "./scenarios.ts";

const stop = (why: string): never => { console.error(why); process.exit(1); };

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { model: { type: "string", default: "openai/gpt-5-mini" }, cap: { type: "string", default: "2" }, seed: { type: "string", default: "1" } },
});
const cap = Number(values.cap), seed = Number(values.seed);
if (!Number.isFinite(cap) || cap <= 0) stop(`--cap is dollars, more than 0: "${values.cap}" is not.`);
if (!Number.isInteger(seed)) stop(`--seed is a whole number: "${values.seed}" is not.`);
const names = SCENARIOS.map((s) => s.name);
const unknown = positionals.filter((p) => !names.includes(p));
if (unknown.length) stop(`No fight "${unknown.join(", ")}". There are: ${names.join(", ")}.`);
const key = process.env.OPENROUTER_API_KEY;
if (!key) stop("OPENROUTER_API_KEY is not set: put it in .env (git ignores it) or the environment.");

const model = createOpenRouter({ apiKey: key! }).chat(values.model, { usage: { include: true } });
const budget = new Budget(cap);
const dir = new URL(`./runs/${new Date().toISOString().replace(/[:.]/g, "-")}/`, import.meta.url);
mkdirSync(dir, { recursive: true });
const write = (file: string, text: string) => writeFileSync(new URL(file, dir), redact(text, key));

const logs: ScenarioLog[] = [];
for (const s of SCENARIOS.filter((x) => !positionals.length || positionals.includes(x.name))) {
  if (budget.stop) break;
  const before = budget.spent;
  // after every message: an interrupted or hung run keeps what it paid for
  const save = (log: ScenarioLog, done = false) => { write(`${s.name}.md`, transcript(log)); write("summary.md", summary(done ? logs : [...logs, log], budget, values.model)); };
  const log = await playScenario(s, { model, seed, budget, onTurn: save });
  logs.push(log);
  save(log, true); // (the finished fight is in logs now: not listed twice)
  console.log(redact(`${s.name}: ${log.ended}${log.error ? ` (${log.error})` : ""}, ${log.turns.length} messages, ${findings(log).length} findings, $${(budget.spent - before).toFixed(4)}`, key));
  // a failed request may have been charged without a cost to read: go no further than the one fight
  if (log.ended === "error") break;
}
console.log(`Spent $${budget.spent.toFixed(4)} of $${cap}${budget.blind ? " (stopped: a step reported no cost)" : ""}. Written to ${dir.pathname}`);
if (logs.some((l) => l.ended === "error") || budget.blind) process.exitCode = 1;
