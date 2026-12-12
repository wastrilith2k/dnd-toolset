// C29 (docs/plans/2026-12-10-c29-turn-skip.md): a named `turn` that would pass over a creature still in play is refused unless it says skip: true
// (finding 1 of docs/playtest-2026-12-09-seeds-2-3.md: the real model did it 8 times in 10 fights and never read the notice). Through dndTools, the
// schema parsed. Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed
// under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
import { test } from "node:test";
import assert from "node:assert/strict";
import { seeded } from "../src/dice.ts";
import { c, fight, play, set } from "./features-helpers.ts";

const ok = (out: Record<string, unknown>) => { assert.equal(out.error, undefined, String(out.error)); return out; };
const no = (out: Record<string, unknown>, re: RegExp) => assert.match(String(out.error), re);
const three = (s = fight()) => ({ ...s, order: ["pc", "goblin", "orc"], round: 1 }); // no turn taken yet

test("a named turn that skips a creature in play is refused, says who, and changes nothing", async () => {
  const p = play(three(), seeded(3));
  const before = JSON.stringify(p.m.scene);
  no(await p.call("turn", { actor: "Orc" }), /Goblin/);
  no(await p.call("turn", { actor: "Orc" }), /skip: true/);
  assert.equal(JSON.stringify(p.m.scene), before, "an error saves nothing");
  assert.equal(p.m.scene.turn, undefined);
});

test("the refused turn rolls nothing: Hold Person's repeat save at the end of Goblin's turn is not made for a turn that did not happen", async () => {
  const s = three();
  s.lasting = [{ name: "Hold Person", by: "pc", on: "goblin", conditions: ["Paralyzed"], repeat: { ability: "wis", dc: 13, magic: true } }] as never;
  const base = seeded(3);
  let rolled = 0;
  const p = play(s, () => { rolled++; return base(); });
  ok(await p.call("turn", { actor: "Tomas" }));
  ok(await p.call("turn", { actor: "Goblin" }));
  const before = JSON.stringify(p.m.scene), dice = rolled;
  no(await p.call("turn", { actor: "Tomas" }), /Orc/); // Goblin's turn: naming Tomas passes Orc over
  assert.equal(JSON.stringify(p.m.scene), before);
  assert.equal(rolled, dice, "no die was rolled for a turn that did not happen");
});

test("skip: true allows it, and the result still names who was skipped", async () => {
  const p = play(three(), seeded(3));
  no(await p.call("turn", { actor: "Orc" }), /Tomas, Goblin/);
  const out = ok(await p.call("turn", { actor: "Orc", skip: true }));
  assert.deepEqual(out.skipped, ["Tomas", "Goblin"]);
  assert.equal(p.m.scene.turn!.actor, "orc");
});

test("in order (named or not), nothing is refused and nothing is skipped", async () => {
  const p = play(three(), seeded(3));
  ok(await p.call("turn", { actor: "Tomas" }));
  assert.equal(ok(await p.call("turn", { actor: "Goblin" })).skipped, undefined);
  assert.equal(ok(await p.call("turn", {})).skipped, undefined);
  assert.equal(ok(await p.call("turn", { actor: "Tomas" })).round, 2, "naming the first after the last is a new round, skipping no one");
});

test("a creature out of play is passed over without a refusal", async () => {
  const p = play(three(set(fight(), "goblin", { hp: 0 })), seeded(3));
  ok(await p.call("turn", { actor: "Tomas" }));
  assert.equal(ok(await p.call("turn", { actor: "Orc" })).skipped, undefined);
});

test("the fight's first turn, named out of order: refused for the creatures before it, allowed with skip: true", async () => {
  const p = play(fight());
  ok(await p.call("initiative", {}));
  const order = p.m.scene.order!.map((id) => c(p.m.scene, id).name), last = order[order.length - 1]!;
  const before = JSON.stringify(p.m.scene);
  no(await p.call("turn", { actor: last }), new RegExp(order[0]!));
  assert.equal(JSON.stringify(p.m.scene), before);
  assert.deepEqual(ok(await p.call("turn", { actor: last, skip: true })).skipped, order.slice(0, -1));
  const first = play(fight());
  ok(await first.call("initiative", {}));
  assert.equal(ok(await first.call("turn", { actor: order[0]! })).skipped, undefined);
});

test("after an untracked attack, naming a later creature is refused for the ones between, not for the attacker, who has acted", async () => {
  const s = fight();
  s.order = ["pc", "goblin", "orc"];
  const p = play(s, seeded(2));
  ok(await p.call("attack", { attacker: "Tomas", attack: "Greatsword", target: "Orc" }));
  const out = await p.call("turn", { actor: "Orc" });
  no(out, /would skip Goblin\b/);
  assert.doesNotMatch(String(out.error), /Tomas/);
  assert.deepEqual(ok(await p.call("turn", { actor: "Orc", skip: true })).skipped, ["Goblin"]);
});

test("after an untracked attack, turn with no actor goes on to the next creature, and so does naming it: nothing is refused", async () => {
  const s = fight();
  s.order = ["pc", "goblin", "orc"];
  const one = play(s, seeded(2));
  ok(await one.call("attack", { attacker: "Tomas", attack: "Greatsword", target: "Orc" }));
  const out = ok(await one.call("turn", {}));
  assert.deepEqual([out.actor, out.skipped], ["Goblin", undefined]);
  const two = play(s, seeded(2));
  ok(await two.call("attack", { attacker: "Tomas", attack: "Greatsword", target: "Orc" }));
  const named = ok(await two.call("turn", { actor: "Goblin" }));
  assert.deepEqual([named.actor, named.skipped], ["Goblin", undefined]);
});

test("turn with no actor is never refused, whatever the scene's turn was before", async () => {
  for (const act of [{ tool: "attack", input: { attacker: "Goblin", attack: "Scimitar", target: "Tomas" } }, { tool: "act", input: { who: "Orc", action: "Dash" } }]) {
    const p = play(three(), seeded(4));
    await p.call(act.tool, act.input); // an untracked turn (a refusal here leaves none: the next turn is the first)
    assert.equal((await p.call("turn", {})).error, undefined);
  }
});

test("skip: true with no actor, or on a turn that skips no one, is harmless", async () => {
  const p = play(three(), seeded(3));
  assert.equal(ok(await p.call("turn", { skip: true })).actor, "Tomas");
  assert.equal(ok(await p.call("turn", { actor: "Goblin", skip: true })).skipped, undefined);
});

test("a refusal leaves the turn where it was", async () => {
  const p = play(three(), seeded(3));
  ok(await p.call("turn", { actor: "Tomas" }));
  const out = await p.call("turn", { actor: "Orc" });
  assert.match(String(out.error), /Goblin/);
  assert.equal(p.m.scene.turn!.actor, "pc", "still Tomas's turn");
});
