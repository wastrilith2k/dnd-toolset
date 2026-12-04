// The docs and the tool descriptions against the code, so they can't quietly fall behind. Rules paraphrased from the System Reference Document 5.2.1
// by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { HEALS } from "../src/heal.ts";
import { EFFECTS } from "../src/lasting.ts";
import { SMITES } from "../src/smite.ts";
import { SAVE_SPELLS } from "../src/spells.ts";
import { TOOL_REFERENCE, dndTools } from "../src/tools.ts";
import { helpText } from "../src/help.ts";
import { memory, scene } from "./helpers.ts";

const readme = readFileSync(new URL("../README.md", import.meta.url), "utf8");
const tools = dndTools(() => memory(scene()).session);
/** what a model is sent about a tool on every request: its description and its inputs' */
const sent = (name: keyof typeof tools) => `${tools[name].description} ${JSON.stringify(tools[name].inputSchema.toJSONSchema())}`;
/** (C24) all a model can read about a tool: what it is sent, and the tool's help (the names a tool knows moved there; test/c24-help.test.ts) */
const told = (name: keyof typeof tools) => { const h = helpText(TOOL_REFERENCE, {}, name); return `${sent(name)} ${"text" in h ? h.text : ""}`; };

test("README's index names every tool", () => {
  const index = readme.split("In detail:")[0]!;
  assert.deepEqual(Object.keys(tools).filter((k) => !index.includes(`\`${k}\``)), []);
});

test("every spell and effect a tool knows by name is told to the model", () => {
  // whole words: "Healing" doesn't tell the model about the spell "Heal"
  const missing = (tool: keyof typeof tools, names: string[]) => names.filter((n) => !new RegExp(`\\b${n.replace(/'/g, "'")}\\b`).test(told(tool)));
  assert.deepEqual(missing("effect", Object.values(EFFECTS).map((x) => x.name)), []);
  assert.deepEqual(missing("save", Object.values(SAVE_SPELLS).map((x) => x.name)), []);
  assert.deepEqual(missing("smite", Object.values(SMITES).map((x) => x.name)), []);
  // the four healing potions are told as "Potion of Healing" (Greater, Superior, Supreme)
  assert.deepEqual(missing("heal", Object.values(HEALS).map((x) => x.name).filter((n) => !/(Greater|Superior|Supreme) Healing$/.test(n))), []);
  for (const word of ["Greater", "Superior", "Supreme"]) assert.match(told("heal"), new RegExp(word));
});

/** the tools that can spend part of a turn: a Bonus Action, the action, the Magic action or the turn's slot */
const SPENDS = ["attack", "save", "effect", "heal", "smite", "mark", "damage", "grapple", "shove", "hide", "check", "act", "focus", "wild_shape", "font_of_magic", "inspire"];

test("every tool says an error changed nothing, and exactly those that spend part of a turn say a refusal for it is final", () => {
  assert.deepEqual(Object.entries(tools).filter(([, t]) => !/\{error\} changed nothing/.test(t.description)).map(([k]) => k), []);
  assert.deepEqual(Object.entries(tools).filter(([, t]) => /don't work around it/.test(t.description)).map(([k]) => k).sort(), [...SPENDS].sort());
});

test("the model is told to give a level for a leveled spell the tools don't know", () => {
  for (const k of ["attack", "save"] as const) assert.match(sent(k), /no slot is spent/, k); // (C24) in what is always sent, not only in help
});

test("README holds none of the claims that stopped being true", () => {
  for (const stale of [/app spends the slot/i, /features' uses stay the app's/i, /isn't counted yet/i, /nothing is counted\./i, /spell Bonus Actions or second targets/i, /runs 40 fights/i, /Stunning Strike's Stunned\),/, /Twinned the spell's level/, /elsewhere the second target is another call/])
    assert.doesNotMatch(readme, stale);
});

test("README lists every opt-in field the tools track", () => {
  const optins = readme.split("What an app switches on.")[1]!.split("Things the app does itself:")[0]!;
  for (const f of ["attacksPerAction", "slots", "uses", "arcane", "sorcery", "metamagic", "focus", "wild", "deathSaves", "legendaryActions", "recharge", "regenerate", "light", "armor", "shield", "cr", "forms"]) assert.match(optins, new RegExp(`\`${f}\``), f);
});
