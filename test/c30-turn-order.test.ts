// C30 (docs/plans/2026-12-14-c30-open-items.md), item 1: an untracked action (an attack or act before any `turn` call) holds a place in the
// initiative order only when its creature is first in it. Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC
// (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
import { test } from "node:test";
import assert from "node:assert/strict";
import { seeded } from "../src/dice.ts";
import { c, fight, play } from "./features-helpers.ts";

const ok = (out: Record<string, unknown>) => { assert.equal(out.error, undefined, String(out.error)); return out; };
const no = (out: Record<string, unknown>, re: RegExp) => assert.match(String(out.error), re);
const three = () => ({ ...fight(), order: ["pc", "goblin", "orc"], round: 1 }); // no turn taken yet

/** the fight with one untracked attack made by who (on another creature) */
const acted = async (who: "Tomas" | "Goblin" | "Orc") => {
  const p = play(three(), seeded(2));
  const [attack, target] = who === "Tomas" ? ["Greatsword", "Orc"] : who === "Orc" ? ["Greataxe", "Goblin"] : ["Scimitar", "Orc"];
  ok(await p.call("attack", { attacker: who, attack, target }));
  assert.equal(p.m.scene.turn!.tracked, undefined);
  return p;
};
const turns = async (p: Awaited<ReturnType<typeof acted>>, n: number) => {
  const got: [string, number][] = [];
  for (let i = 0; i < n; i++) { const out = ok(await p.call("turn", {})); got.push([String(out.actor), Number(out.round)]); }
  return got;
};

test("a later creature's untracked attack holds no place: turn {} starts from the top, in round 1, and no one loses a turn", async () => {
  for (const who of ["Goblin", "Orc"] as const)
    assert.deepEqual(await turns(await acted(who), 4), [["Tomas", 1], ["Goblin", 1], ["Orc", 1], ["Tomas", 2]], who);
});

test("the first creature's untracked attack was its turn: turn {} goes to the second, in round 1", async () => {
  assert.deepEqual(await turns(await acted("Tomas"), 3), [["Goblin", 1], ["Orc", 1], ["Tomas", 2]]);
});

test("after a later creature's untracked attack, naming one is no new round, and those before it are refused, the attacker excepted", async () => {
  const p = await acted("Orc");
  const before = JSON.stringify(p.m.scene);
  no(await p.call("turn", { actor: "Goblin" }), /would skip Tomas\b/);
  assert.equal(JSON.stringify(p.m.scene), before);
  const out = ok(await p.call("turn", { actor: "Goblin", skip: true }));
  assert.deepEqual([out.skipped, out.round], [["Tomas"], 1]);
  const first = ok(await (await acted("Orc")).call("turn", { actor: "Tomas" }));
  assert.deepEqual([first.skipped, first.round], [undefined, 1], "the top of the order: nothing skipped, no new round");
  const own = await acted("Orc");
  no(await own.call("turn", { actor: "Orc" }), /would skip Tomas, Goblin\b/);
  const goblin = await acted("Goblin");
  const third = ok(await goblin.call("turn", { actor: "Orc", skip: true }));
  assert.deepEqual([third.skipped, third.round], [["Tomas"], 1], "the attacker (Goblin) has acted: not listed");
});

test("after the first creature's untracked attack, naming it again is the next round, and passes the others over: refused", async () => {
  const p = await acted("Tomas");
  no(await p.call("turn", { actor: "Tomas" }), /would skip Goblin, Orc\b/);
  const out = ok(await p.call("turn", { actor: "Tomas", skip: true }));
  assert.deepEqual([out.round, out.skipped], [2, ["Goblin", "Orc"]]);
});

test("the first creature in play holds the top place: with Tomas dead, Goblin's untracked attack was its turn", async () => {
  const p = await acted("Goblin");
  Object.assign(c(p.m.scene, "pc"), { hp: 0, dead: true });
  assert.deepEqual(await turns(p, 2), [["Orc", 1], ["Goblin", 2]]);
});

test("an untracked actor whose turn is still to come doesn't end a turn: its end-of-turn save is made once, at its own turn's end", async () => {
  const p = play(three(), seeded(2));
  p.m.scene.lasting = [{ name: "Hideous Laughter", by: "pc", on: "orc", repeat: { ability: "wis", dc: 40, magic: true } }];
  ok(await p.call("attack", { attacker: "Orc", attack: "Greataxe", target: "Goblin" }));
  assert.doesNotMatch(String(ok(await p.call("turn", {})).text), /Hideous Laughter/);
});

test("initiative over a left-over untracked turn: it is dropped, and turn {} starts the new order from the top", async () => {
  for (const who of ["Tomas", "Orc"] as const) {
    const p = await acted(who);
    delete p.m.scene.order; delete p.m.scene.round;
    ok(await p.call("initiative", {}));
    assert.equal(p.m.scene.turn, undefined, who);
    const out = ok(await p.call("turn", {}));
    assert.deepEqual([out.actor, out.round], [c(p.m.scene, p.m.scene.order![0]!).name, 1], who);
  }
});
