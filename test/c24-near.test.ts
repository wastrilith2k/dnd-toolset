// C24 review: the near-miss name check must not refuse a real stat block name, claim a tool knows a name it doesn't, or steer to the spell.
import assert from "node:assert/strict";
import { test } from "node:test";
import { KNOWN, nearName } from "../src/help.ts";
import type { Combatant } from "../src/types.ts";
import { STAT_BLOCK_NAMES } from "../src/srd-stat-names.ts";

const TOOLS = ["save", "damage", "act"] as const;

test("no trait or action name of an SRD stat block is refused as a misspelled name, on any tool, with nothing on the sheet", () => {
  assert.ok(STAT_BLOCK_NAMES.length > 400);
  const refused = STAT_BLOCK_NAMES.flatMap((n) => TOOLS.filter((t) => nearName(t, n)).map((t) => `${t}: ${n}`));
  assert.deepEqual(refused, []);
});

test("a name of five letters or fewer is never matched by a near name: heat, Rake, Charm, Hexx, Aide, Maze", () => {
  for (const n of ["heat", "Rake", "Charm", "Hexx", "Aide", "Mazes", "Fears", "Slows", "Harn"]) for (const t of TOOLS) assert.equal(nearName(t, n), undefined, `${t} ${n}`);
});

test("anything named on by's sheet is itself: a trait, an action, an attack, a use, a Recharge ability, an at-will spell", () => {
  const by = { id: "x", name: "X", ac: 10, hp: 1, maxHp: 1, traits: ["Hold Persons"], atWill: ["Firebal"] } as Combatant;
  assert.equal(nearName("save", "Hold Persons", by), undefined);
  assert.equal(nearName("save", "Firebal", by), undefined);
  assert.ok(nearName("save", "Hold Persons"));
});

test("the refusal names the tool that really knows the name, and offers both ways out without steering", () => {
  const mine = nearName("damage", "Magic Misile")!.error, other = nearName("save", "hold persn")!.error;
  assert.match(mine, /"Magic Missile", which the damage tool knows/);
  assert.match(other, /"Hold Person", which the effect tool knows/);
  assert.doesNotMatch(other, /save tool knows/);
  for (const e of [mine, other]) { assert.doesNotMatch(e, /own numbers/); assert.match(e, /nothing was done/); assert.match(e, /If it is something else/); }
  assert.ok(KNOWN.effect!.includes("Hold Person") && !KNOWN.save!.includes("Hold Person"));
});

test("a name made of real words is another name, not a typo: Poison Ray, Fire Form, Flame Storm", () => {
  for (const n of ["Poison Ray", "Fire Form", "Flame Storm", "Fiery Bolt"]) for (const t of TOOLS) assert.equal(nearName(t, n), undefined, `${t} ${n}`);
});

test("a real typo of a long spell name is still refused", () => {
  for (const [t, n] of [["save", "Firebal"], ["save", "Turn Undaed"], ["act", "Misty Stp"], ["act", "Dimension Dor"], ["damage", "Cloudkil"], ["save", "Cone of Cld"]] as const) assert.ok(nearName(t, n), `${t} ${n}`);
});
