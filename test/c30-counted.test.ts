// C30 review (docs/plans/2026-12-14-c30-open-items.md): the features that took nothing of a turn, or the wrong part of it. SRD 5.2.1: Wholeness
// of Body "As a Bonus Action"; Tireless "As a Magic action"; Intimidating Presence "As a Bonus Action"; Hurl Through Hell "when you hit a
// creature with an attack roll" (no action of its own); the Influence action. Rules paraphrased from the System Reference Document 5.2.1 by
// Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
import { test } from "node:test";
import assert from "node:assert/strict";
import { seeded } from "../src/dice.ts";
import { c, fight, mine, play, set, uses } from "./features-helpers.ts";
import type { Scene } from "../src/types.ts";

const ok = (out: Record<string, unknown>) => { assert.equal(out.error, undefined, String(out.error)); return out; };
const no = (out: Record<string, unknown>, why: RegExp) => assert.match(String(out.error), why, String(out.text));

/** Tomas on his own tracked turn with every feature here */
const table = (more: Record<string, unknown> = {}) => {
  const s: Scene = mine(fight());
  set(s, "pc", { traits: ["Wholeness of Body", "Tireless", "Intimidating Presence", "Hurl Through Hell"], levels: { monk: 6, fighter: 2 }, prof: 4,
    checks: { str: 3, wis: 1, cha: 3 }, spellDc: 15, uses: [uses("Action Surge", 1, 1)], hp: 10, ...more });
  return play(s, seeded(5));
};
const wholeness = { source: "Wholeness of Body", by: "Tomas", targets: ["Tomas"] };
const tireless = { source: "Tireless", by: "Tomas", targets: ["Tomas"] };
const fear = { source: "Intimidating Presence", by: "Tomas", targets: ["Orc"] };
const dash = { who: "Tomas", action: "Dash" };
const urge = { who: "Tomas", skill: "Persuasion", influence: "Orc", attitude: "indifferent" };

test("Wholeness of Body takes the Bonus Action, on the Monk's own turn, for the Monk only", async () => {
  const p = table();
  ok(await p.call("act", dash));
  ok(await p.call("heal", wholeness));
  assert.equal(p.m.scene.turn!.bonus, "Wholeness of Body");
  no(await p.call("heal", wholeness), /has used its Bonus Action/);
  no(await table().call("heal", { ...wholeness, targets: ["Orc"] }), /heals only Tomas/);
  no(await table({ conditions: ["Stunned"] }).call("heal", wholeness), /Stunned: it can't act/);
  const q = table();
  q.m.scene.turn = { actor: "orc", tracked: true };
  no(await q.call("heal", wholeness), /not Tomas's turn/);
});

test("Tireless takes the Magic action", async () => {
  const p = table();
  ok(await p.call("heal", tireless));
  assert.equal(p.m.scene.turn!.magic, "Tireless");
  no(await p.call("act", dash), /has taken/);
  const q = table();
  ok(await q.call("act", dash));
  no(await q.call("heal", tireless), /has taken its action/);
  no(await table().call("heal", { ...tireless, targets: ["Orc"] }), /heals only Tomas/);
});

test("Intimidating Presence takes the Bonus Action, not the action, listed in uses or not", async () => {
  for (const listed of [[], [uses("Intimidating Presence", 1, 1)]]) {
    const p = table({ uses: listed });
    ok(await p.call("act", dash));
    ok(await p.call("save", fear));
    assert.equal(p.m.scene.turn!.bonus, "Intimidating Presence");
    assert.equal(p.m.scene.turn!.acted, "Dash");
    const q = table({ uses: listed });
    ok(await q.call("heal", wholeness));
    no(await q.call("save", fear), /has used its Bonus Action/);
  }
});

test("Hurl Through Hell follows an attack's hit: it takes no action, listed in uses or not", async () => {
  const p = table({ uses: [uses("Hurl Through Hell", 1, 1)] });
  ok(await p.call("act", dash));
  ok(await p.call("save", { source: "Hurl Through Hell", by: "Tomas", targets: ["Goblin"] }));
  assert.equal(c(p.m.scene, "pc").uses![0]!.left, 0);
  assert.equal(p.m.scene.turn!.bonus, undefined);
});

test("an Influence check takes the action", async () => {
  const p = table();
  ok(await p.call("check", urge));
  assert.equal(p.m.scene.turn!.acted, "Influence");
  no(await p.call("act", dash), /has taken its action/);
  no(await p.call("check", urge), /has taken its action/);
  ok(await p.call("check", { ...urge, extraAction: true }));
  const q = table();
  ok(await q.call("act", dash));
  no(await q.call("check", urge), /has taken its action/);
  no(await table({ conditions: ["Stunned"] }).call("check", urge), /Stunned: it can't act/);
  const off = table();
  off.m.scene.turn = { actor: "orc", tracked: true };
  no(await off.call("check", urge), /not Tomas's turn/);
});

test("act Influence, then its check, is one action; each act Influence pays for one check", async () => {
  const p = table();
  ok(await p.call("act", { who: "Tomas", action: "Influence" }));
  ok(await p.call("check", urge));
  no(await p.call("check", urge), /has taken its action/);
  ok(await p.call("act", { who: "Tomas", action: "Influence", extraAction: true }));
  ok(await p.call("check", urge));
});

test("a Confused turn bars all of them", async () => {
  const confusion = (bars: string[]) => {
    const p = table();
    p.m.scene.lasting = [{ name: "Confusion", by: "orc", on: "pc", each: "confusion", bars: bars as ["action"] }];
    return p;
  };
  no(await confusion(["bonus"]).call("heal", wholeness), /can't take a Bonus Action \(Confusion\)/);
  no(await confusion(["bonus"]).call("save", fear), /can't take a Bonus Action \(Confusion\)/);
  no(await confusion(["action"]).call("heal", tireless), /can't take an action \(Confusion\)/);
  no(await confusion(["action"]).call("check", urge), /can't take an action \(Confusion\)/);
});
