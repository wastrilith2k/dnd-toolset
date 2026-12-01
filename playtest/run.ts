// npm run playtest [-- fights [steps [firstSeed]]]: many seeded fights, then what each tool managed. Exits 1 on the first broken rule, printing the
// seed and step that replay it.
import { fight } from "./fight.ts";

const [fights = 300, steps = 300, first = 1] = process.argv.slice(2).map(Number);
const total: Record<string, number> = {};
let refused = 0;
for (let seed = first; seed < first + fights; seed++) {
  const f = await fight(seed, steps);
  for (const [k, v] of Object.entries(f.succeeded)) total[k] = (total[k] ?? 0) + v;
  refused += f.refused;
  if (f.failure) {
    console.error(`BROKEN: seed ${f.failure.seed}, step ${f.failure.step}\n  ${JSON.stringify(f.failure.move)}\n  ${f.failure.problems.join("\n  ")}`);
    process.exit(1);
  }
}
console.log(`${fights} fights of ${steps} calls: no broken rule. ${refused} refused.`);
console.log(Object.entries(total).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(", "));
