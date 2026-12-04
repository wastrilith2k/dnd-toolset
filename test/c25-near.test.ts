// C25, item 8 (from the C24 review): a name one letter from a spell the tools know is a misspelling even when its words are real SRD words
// ("Spirit Guardian", "Fire Ball", "Cloud Kill"); the real-words pass is for names two letters away. test/c24-near.test.ts holds the rest.
import assert from "node:assert/strict";
import { test } from "node:test";
import { nearName } from "../src/help.ts";

const TOOLS = ["save", "damage", "act"] as const;

test("one letter from a known name is refused though every word is a real one", () => {
  for (const n of ["Spirit Guardian", "Fire Ball", "Cloud Kill", "Guiding Bolts", "Wall of Fires"]) for (const t of TOOLS) assert.match(String(nearName(t, n)?.error), /one or two letters from/, `${t} ${n}`);
  assert.match(String(nearName("save", "Fire Ball")?.error), /"Fireball"/);
});

test("two letters away and made of real words is still another name; the name on the sheet is always itself", () => {
  for (const n of ["Poison Ray", "Fire Form", "Flame Storm", "Fiery Bolt"]) for (const t of TOOLS) assert.equal(nearName(t, n), undefined, `${t} ${n}`);
  assert.equal(nearName("save", "Fire Ball", { id: "x", name: "X", ac: 10, hp: 1, maxHp: 1, traits: ["Fire Ball"] }), undefined);
});
