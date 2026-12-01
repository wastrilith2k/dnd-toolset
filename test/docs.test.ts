// The docs and the tool descriptions against the code, so they can't quietly fall behind. Rules paraphrased from the System Reference Document 5.2.1
// by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { HEALS } from "../src/heal.ts";
import { EFFECTS } from "../src/lasting.ts";
import { SMITES } from "../src/smite.ts";
import { SAVE_SPELLS } from "../src/spells.ts";
import { dndTools } from "../src/tools.ts";
import { memory, scene } from "./helpers.ts";

const readme = readFileSync(new URL("../README.md", import.meta.url), "utf8");
const tools = dndTools(() => memory(scene()).session);
/** all a model reads about a tool: its description and its inputs' */
const told = (name: keyof typeof tools) => `${tools[name].description} ${JSON.stringify(tools[name].inputSchema.toJSONSchema())}`;

test("README's index names every tool", () => {
  const index = readme.split("In detail:")[0]!;
  assert.deepEqual(Object.keys(tools).filter((k) => !index.includes(`\`${k}\``)), []);
});

test("every spell and effect a tool knows by name is told to the model", () => {
  const missing = (tool: keyof typeof tools, names: string[]) => names.filter((n) => !told(tool).includes(n));
  assert.deepEqual(missing("effect", Object.values(EFFECTS).map((x) => x.name)), []);
  assert.deepEqual(missing("save", Object.values(SAVE_SPELLS).map((x) => x.name)), []);
  assert.deepEqual(missing("smite", Object.values(SMITES).map((x) => x.name)), []);
  // the four healing potions are told as "Potion of Healing" (Greater, Superior, Supreme)
  assert.deepEqual(missing("heal", Object.values(HEALS).map((x) => x.name).filter((n) => !/(Greater|Superior|Supreme) Healing$/.test(n))), []);
  for (const word of ["Greater", "Superior", "Supreme"]) assert.match(told("heal"), new RegExp(word));
});

test("every tool says an error changed nothing, and those that spend part of a turn say a refusal is final", () => {
  assert.deepEqual(Object.entries(tools).filter(([, t]) => !/\{error\} changed nothing/.test(t.description)).map(([k]) => k), []);
  for (const k of ["attack", "save", "effect", "heal"] as const) assert.match(tools[k].description, /don't work around it/, k);
});

test("README lists every opt-in field the tools track", () => {
  const optins = readme.split("What an app switches on.")[1]!.split("Things the app does itself:")[0]!;
  for (const f of ["attacksPerAction", "slots", "uses", "arcane", "sorcery", "metamagic", "focus", "wild", "deathSaves", "legendaryActions", "recharge", "regenerate", "light", "armor", "shield"]) assert.match(optins, new RegExp(`\`${f}\``), f);
});
