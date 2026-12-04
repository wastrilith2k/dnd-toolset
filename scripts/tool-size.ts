import { z } from "zod";

const { dndTools } = await import("../src/tools.ts");
const tools = dndTools(() => ({ load: () => ({ combatants: [] }), save() {} }) as never) as Record<string, { description: string; inputSchema: z.ZodType }>;
let total = 0; const rows: [string, number, number, number, number][] = [];
for (const [n, t] of Object.entries(tools)) {
  const js = z.toJSONSchema(t.inputSchema) as { properties: Record<string, unknown> };
  const j = JSON.stringify(js);
  let pd = 0; JSON.stringify(js, (k, v) => { if (k === "description" && typeof v === "string") pd += v.length; return v; });
  rows.push([n, t.description.length, j.length, pd, Object.keys(js.properties).length]); total += t.description.length + j.length;
}
rows.sort((a, b) => b[1] + b[2] - a[1] - a[2]);
for (const r of rows) console.log(r[0].padEnd(14), "desc", String(r[1]).padStart(5), "schema", String(r[2]).padStart(6), "of which field text", String(r[3]).padStart(6), "inputs", r[4]);
console.log("TOTAL", total, "tools", rows.length, "desc", rows.reduce((a, r) => a + r[1], 0), "fieldtext", rows.reduce((a, r) => a + r[3], 0), "structure", rows.reduce((a, r) => a + r[2] - r[3], 0), "inputs", rows.reduce((a, r) => a + r[4], 0));
