// C25, finding 7: a name that is a key of Object.prototype ("constructor", "__proto__", "toString") is a name like any other: no tool
// throws on it and none reads a function off a table as if it were a row. The evaluation's crash was help { topic: "constructor" }.
import { test } from "node:test";
import assert from "node:assert/strict";
import { auditScene, checkScene, dndTools, startTurn } from "../src/index.ts";
import type { Scene } from "../src/index.ts";
import { seeded } from "../src/dice.ts";
import { memory, scene } from "./helpers.ts";

type Js = { type?: string; enum?: unknown[]; properties?: Record<string, Js>; items?: Js; anyOf?: Js[] };
type Tool = { inputSchema: { toJSONSchema(): Js; safeParse(x: unknown): { success: boolean; data?: unknown } }; execute(i: unknown, c: unknown): Promise<Record<string, unknown>> };
const EVIL = ["constructor", "__proto__", "toString", "hasOwnProperty", "valueOf"];
const fight = (): Scene => {
  const s = scene();
  Object.assign(s.combatants[0]!, { level: 9, prof: 4, spellDc: 15, spellMod: 3, checks: { str: 1, dex: 1, con: 1, int: 1, wis: 1, cha: 1 }, saves: { str: 1, dex: 1, con: 1, int: 1, wis: 1, cha: 1 } });
  return startTurn(s, "pc", seeded(1));
};
/** a plain value for a schema: a creature's name for a string, so a call gets past "No combatant" to the lookups behind it */
const plain = (j: Js, name: string): unknown =>
  j.enum ? j.enum[0] : j.anyOf ? plain(j.anyOf[0]!, name) : j.type === "string" ? name : j.type === "array" ? [plain(j.items ?? {}, name)] : j.type === "boolean" ? true
    : j.type === "integer" || j.type === "number" ? 1 : j.type === "object" ? Object.fromEntries(Object.entries(j.properties ?? {}).map(([k, p]) => [k, plain(p, name)])) : undefined;
const stringy = (j: Js): boolean => j.type === "string" && !j.enum || !!j.anyOf?.some(stringy) || (j.type === "array" && stringy(j.items ?? {}));

test("no tool throws on a prototype key in any of its text inputs, and help answers it like any unknown topic", async () => {
  const m = memory(fight(), seeded(4)), tools = dndTools(() => m.session) as unknown as Record<string, Tool>;
  assert.match(String((await tools.help!.execute({ topic: "constructor" }, undefined)).text ?? (await tools.help!.execute({ topic: "constructor" }, undefined)).error), /constructor/);
  let calls = 0;
  for (const [name, tool] of Object.entries(tools)) {
    const props = tool.inputSchema.toJSONSchema().properties ?? {};
    for (const [field, j] of Object.entries(props)) {
      if (!stringy(j)) continue;
      for (const evil of EVIL) for (const others of [["Tomas", "Orc"], ["Orc", "Tomas"]]) {
        // the field under test alone, then with every other input filled in
        for (const full of [false, true]) {
          const input: Record<string, unknown> = full ? Object.fromEntries(Object.entries(props).map(([k, p], i) => [k, plain(p, others[i % 2]!)])) : { attacker: "Tomas", who: "Tomas", by: "Tomas", caster: "Tomas", target: "Orc", targets: ["Orc"] };
          for (const k of Object.keys(input)) if (!Object.hasOwn(props, k)) delete input[k];
          input[field] = j.type === "array" ? [evil] : evil;
          m.scene = fight();
          const parsed = tool.inputSchema.safeParse(input);
          if (!parsed.success) continue;
          calls++;
          await assert.doesNotReject(async () => { const out = await tool.execute(parsed.data, undefined); JSON.stringify(out); }, `${name} { ${field}: "${evil}" }${full ? " (full)" : ""}`);
        }
      }
    }
  }
  assert.ok(calls > 500, `${calls} calls`);
});

test("a sheet whose names are prototype keys (a trait, a uses entry, a class, an attack, a skill) is checked, rested and played without a throw", async () => {
  for (const evil of EVIL) {
    const s = fight();
    Object.assign(s.combatants[0]!, { traits: [evil], uses: [{ name: evil, left: 1, max: 1 }], levels: { [evil]: 3 }, skills: { [evil]: 2 }, atWill: [evil], recharge: [{ name: evil, min: 5 }],
      attacks: [{ name: evil, toHit: 5, damage: [{ dice: "1d6", type: "fire" }] }], concentrating: evil });
    assert.doesNotThrow(() => { auditScene(s); checkScene(s); }, evil);
    const m = memory(s, seeded(4)), tools = dndTools(() => m.session) as unknown as Record<string, Tool>;
    for (const [tool, input] of [["attack", { attacker: "Tomas", attack: evil, target: "Orc" }], ["save", { source: evil, by: "Tomas", targets: ["Orc"] }], ["check", { who: "Tomas", ability: "str", skill: evil }],
      ["status", {}], ["turn", { actor: "Orc" }], ["turn", { actor: "Tomas" }], ["rest", { kind: "long", who: ["Tomas"], fightOver: true }], ["help", { topic: evil }]] as const)
      await assert.doesNotReject(async () => { JSON.stringify(await tools[tool]!.execute(input, undefined)); }, `${tool} with ${evil}`);
  }
});
