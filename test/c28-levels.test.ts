// C28 (docs/plans/2026-12-09-c28-srd-wrong.md): what the sheet's numbers mean. checks is the plain ability modifier, and Jack of All Trades
// is the check tool's ("You can add half your Proficiency Bonus (round down) to any ability check you make that uses a skill proficiency you
// lack and that doesn't otherwise use your Proficiency Bonus"); and a class feature reads its class's level, not the character's. Rules
// paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0
// (https://creativecommons.org/licenses/by/4.0/legalcode).
import { test } from "node:test";
import assert from "node:assert/strict";
import { faces } from "./helpers.ts";
import { fight, play, set } from "./features-helpers.ts";
import type { Combatant } from "../src/types.ts";

const ok = (out: Record<string, unknown>) => { assert.equal(out.error, undefined, String(out.error)); return out; };
const bard = (more: Partial<Combatant> = {}) => set(fight(), "pc", { level: 9, levels: { bard: 9 }, prof: 4, ...more });

test("Jack of All Trades adds half prof to a skill check without proficiency: not to a proficient one, a plain check or Initiative", async () => {
  const p = play(bard({ skills: { Stealth: 7 } }), faces([10, 20], [10, 20], [10, 20], [10, 20]));
  const jack = ok(await p.call("check", { who: "Tomas", ability: "str", skill: "Athletics" }));
  assert.equal(jack.total, 10 + 3 + 2);
  assert.match(String(jack.text), /Jack of All Trades \+2/);
  assert.equal(ok(await p.call("check", { who: "Tomas", ability: "dex", skill: "Stealth" })).total, 17);
  assert.equal(ok(await p.call("check", { who: "Tomas", ability: "str" })).total, 13);
  const init = ok(await p.call("initiative", { who: ["Tomas"] }));
  assert.match(String(init.text), /Tomas[^.]*13/);
  const not = play(set(fight(), "pc", { level: 9, levels: { fighter: 9 }, prof: 4 }), faces([10, 20]));
  assert.equal(ok(await not.call("check", { who: "Tomas", ability: "str", skill: "Athletics" })).total, 13, "no Bard level, no trait");
  const trait = play(set(fight(), "pc", { traits: ["Jack of All Trades"], prof: 3 }), faces([10, 20]));
  assert.equal(ok(await trait.call("check", { who: "Tomas", ability: "str", skill: "Athletics" })).total, 14, "the trait: half of 3, rounded down");
});
