// C26, the review's two fixes. Each rule is quoted from the System Reference Document 5.2.1 by Wizards of the Coast LLC
// (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
import { test } from "node:test";
import assert from "node:assert/strict";
import { startTurn } from "../src/index.ts";
import type { Combatant, Scene } from "../src/index.ts";
import { seeded } from "../src/dice.ts";
import { WEAK, aria, no, ok, play, text, who, wolf } from "./c26-helpers.ts";

const duo = (foe: Partial<Combatant> = {}, pc: Partial<Combatant> = {}): Scene => ({ combatants: [aria(pc), wolf({ saves: WEAK, ...foe })], order: ["aria", "wolf"] });

// "If the creature fails the save by 5 or more, the creature also has the Unconscious condition while Poisoned in this way."
test("Spider's Sting: Unconscious only while Poisoned by it", async () => {
  const immune = play(startTurn(duo({ immune: ["poisoned"] }), "aria", seeded(1)));
  const out = text(await immune.call("save", { source: "Spider's Sting", targets: ["Dire Wolf"] }));
  assert.match(out, /can't be Poisoned \(immune\)/);
  assert.doesNotMatch(out, /Unconscious/);
  assert.deepEqual(who(immune.m.scene, "wolf").conditions ?? [], []);
  assert.equal(immune.m.scene.lasting?.length ?? 0, 0);
  // the poison cured early: the Unconscious goes with it
  const p = play(startTurn(duo(), "aria", seeded(1)));
  ok(await p.call("save", { source: "Spider's Sting", targets: ["Dire Wolf"] }));
  assert.deepEqual(who(p.m.scene, "wolf").conditions, ["Poisoned", "Unconscious"]);
  ok(await p.call("heal", { by: "Aria", targets: ["Dire Wolf"], source: "Lay on Hands", amount: 0, cure: "Poisoned" }));
  assert.ok(!who(p.m.scene, "wolf").conditions?.some((k) => /poisoned|unconscious/i.test(k)));
  assert.ok(!p.m.scene.lasting?.some((l) => l.name === "Spider's Sting"));
});

// Wild Companion: "you can expend a spell slot or a use of Wild Shape to cast the Find Familiar spell without Material components"
test("a use of Wild Shape casts Find Familiar, and nothing else; the refusal names casts", async () => {
  const p = play(startTurn(duo({}, { slots: [], uses: [...aria().uses!, { name: "Wild Shape", left: 2, max: 2, back: "short" }] }), "aria", seeded(1)));
  no(await p.call("save", { source: "Meteor Swarm", by: "Aria", targets: ["Dire Wolf"], free: "Wild Shape" }), /Wild Shape casts Find Familiar/);
  no(await p.call("save", { source: "Meteor Swarm", by: "Aria", targets: ["Dire Wolf"], free: "Lay on Hands" }), /casts no spell the tools know.*casts/);
  assert.match(text(await p.call("act", { who: "Aria", action: "Magic", spell: "Find Familiar", level: 1, free: "Wild Shape" })), /Wild Shape: 1 of 2 left/);
});

// "each participant in a battle takes a turn": a creature's next turn comes after the others'
test("turn naming the creature whose turn it is refreshes nothing while another can take a turn, order or none", async () => {
  const of = (base: Scene, order?: string[]): Scene => { const { order: _o, ...rest } = base; return order ? { ...rest, order } : rest; };
  for (const order of [undefined, ["aria", "wolf"]]) {
    const p = play(startTurn(of(duo(), order), "aria", seeded(1)));
    ok(await p.call("act", { who: "Aria", action: "Dash" }));
    no(await p.call("turn", { actor: "Aria" }), /Aria's turn already.*Dire Wolf/);
    no(await p.call("act", { who: "Aria", action: "Search", skill: "Perception" }), /has taken its action/);
    // A, B, A: the other's turn between them makes it a new turn
    ok(await p.call("turn", { actor: "Dire Wolf" }));
    ok(await p.call("turn", { actor: "Aria" }));
    ok(await p.call("act", { who: "Aria", action: "Search", skill: "Perception" }));
  }
  // the only one able to act goes on to its next turn, named or not
  for (const order of [undefined, ["aria", "wolf"]]) {
    const p = play(startTurn(of(duo({ hp: 0, dead: true }), order), "aria", seeded(1)));
    ok(await p.call("act", { who: "Aria", action: "Dash" }));
    ok(await p.call("turn", { actor: "Aria" }));
    ok(await p.call("act", { who: "Aria", action: "Search", skill: "Perception" }));
  }
});
