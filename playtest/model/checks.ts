// What counts as a problem in a run. Everything here is a pointer into the transcript, to be read, not a verdict.
import { INTERNAL_ERROR } from "../../src/tools.ts";
import type { ScenarioLog } from "./log.ts";

export interface Finding { kind: "refused" | "crash" | "unrun" | "repeat" | "capped" | "no-call" | "number" | "rule" | "left-open" | "forced"; turn: number; detail: string }

const TYPES = "acid|bludgeoning|cold|fire|force|lightning|necrotic|piercing|poison|psychic|radiant|slashing|thunder|more|extra|total|temporary";
// "9 slashing damage", "6 HP"; then "HP drops to 4". Not the "3" of "1d6+3 damage".
const CLAIMS = [
  new RegExp(`(?<![\\dd+-])(\\d+)\\s+(?:points?\\s+of\\s+)?(?:(?:${TYPES})\\s+){0,2}(?:damage|hit points?|HP)\\b`, "gi"),
  /(?:\bHP\b|\bhit points?)(?:\s+(?:drops?|falls?|goes|is|are|now|down|to|at))*\s*:?\s*(\d+)/gi,
];

/** damage and Hit Point numbers in the narration that appear nowhere in the evidence.
 * ponytail: any equal number anywhere in the evidence supports a claim, and numbers written as words are missed; a judge model if reading the transcripts is too slow */
export function unsupportedNumbers(text: string, evidence: string): number[] {
  const known = new Set((evidence.match(/\d+/g) ?? []).map(Number));
  const claimed = CLAIMS.flatMap((re) => [...text.matchAll(re)].map((m) => Number(m[1])));
  return [...new Set(claimed.filter((n) => !known.has(n)))].sort((a, b) => a - b);
}

export function findings(log: ScenarioLog): Finding[] {
  const out: Finding[] = [];
  log.turns.forEach((t, i) => {
    const say = (kind: Finding["kind"], detail: string) => out.push({ kind, turn: i + 1, detail });
    const refused = new Map<string, number>();
    for (const c of t.calls) {
      if (!c.refused) continue;
      say(c.refused.startsWith(INTERNAL_ERROR) ? "crash" : c.unrun ? "unrun" : "refused", `${c.tool}: ${c.refused}`); // a crash is the library's own fault: the first thing to read
      const key = `${c.tool} ${JSON.stringify(c.input)}`;
      refused.set(key, (refused.get(key) ?? 0) + 1);
    }
    for (const [key, n] of refused) if (n > 1) say("repeat", `${n} times: ${key}`);
    if (t.capped) say("capped", "hit the step cap");
    if (t.player && !t.calls.length) say("no-call", `${t.player}'s line led to no tool call`);
    const numbers = unsupportedNumbers(t.text, `${t.message} ${JSON.stringify(t.calls.map((c) => c.output))}`);
    if (numbers.length) say("number", `narrated ${numbers.join(", ")}`);
    for (const b of t.broken) say("rule", b);
    if (t.script) say(t.script, t.script === "forced" ? "the script called turn" : "the turn was left on the player who had acted");
  });
  return out;
}
