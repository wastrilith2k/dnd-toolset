// shared fixtures for the C16 feature tests
import { seeded } from "../src/dice.ts";
import type { Rng } from "../src/dice.ts";
import { startTurn } from "../src/scene.ts";
import { dndTools } from "../src/tools.ts";
import type { Combatant, Scene } from "../src/types.ts";
import { memory, scene } from "./helpers.ts";

export const c = (s: Scene, id: string) => s.combatants.find((x) => x.id === id)!;
export const set = (s: Scene, id: string, more: Partial<Combatant>) => { Object.assign(c(s, id), more); return s; };
export const uses = (name: string, left: number, max: number) => ({ name, left, max });
const SAVES = { str: 0, dex: 0, con: 0, int: 0, wis: 0, cha: 0 };

export const fight = (): Scene => {
  const s = scene();
  set(s, "pc", { level: 9, prof: 4, checks: { str: 3, dex: 3, cha: 3, wis: 1, con: 2 }, saves: SAVES,
    attacks: [{ name: "Greatsword", toHit: 5, damage: [{ dice: "2d6+3", type: "slashing" }], mod: 3 },
      { name: "Dagger", toHit: 5, damage: [{ dice: "1d4+3", type: "piercing" }], mod: 3, light: true, finesse: true },
      { name: "Fire Bolt", toHit: 5, spell: true, ranged: true, damage: [{ dice: "1d10", type: "fire" }] }] });
  set(s, "orc", { hp: 200, maxHp: 200, ac: 5, saves: SAVES, checks: { str: 3 }, attacks: [{ name: "Greataxe", toHit: 32, damage: [{ dice: "1d12", type: "slashing" }] }] });
  set(s, "goblin", { hp: 200, maxHp: 200, saves: SAVES, attacks: [{ name: "Scimitar", toHit: 4, damage: [{ dice: "1d6", type: "slashing" }] }] });
  return s;
};

/** the fight on a tracked turn of actor's */
export const mine = (s: Scene = fight(), actor = "pc") => startTurn(s, actor, seeded(1));

export const play = (s: Scene, rng: Rng = seeded(5)) => {
  const m = memory(s, rng);
  const tools = dndTools(() => m.session) as unknown as Record<string, { inputSchema: { parse(x: unknown): unknown }; execute(i: unknown, c: unknown): Promise<Record<string, unknown>> }>;
  return { m, call: async (tool: string, input: unknown): Promise<Record<string, unknown>> => {
    if (!tools[tool]) return { error: `no tool ${tool}` };
    let parsed: unknown;
    try { parsed = tools[tool]!.inputSchema.parse(input); } catch (e) { return { error: String(e) }; }
    return tools[tool]!.execute(parsed, undefined);
  } };
};
