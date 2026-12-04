// The epic boons that change a roll, damage or a slot (docs/plans/2026-12-03-c17-high-level.md), through dndTools with the schema parsed first.
// Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0
// (https://creativecommons.org/licenses/by/4.0/legalcode).
import { test } from "node:test";
import assert from "node:assert/strict";
import { faces } from "./helpers.ts";
import { c, fight, mine, play, set, uses } from "./features-helpers.ts";
import type { Scene } from "../src/types.ts";

const swing = { attacker: "Tomas", attack: "Greatsword", target: "Orc" };
const none = faces();
const left = (s: Scene, id: string, name: string) => c(s, id).uses!.find((u) => u.name === name)!.left;

test("Boon of Combat Prowess, Peerless Aim: a miss is a hit, once until the start of its next turn", async () => {
  const s = mine(set(set(fight(), "pc", { traits: ["Boon of Combat Prowess"], attacksPerAction: 2 }), "orc", { ac: 48 }));
  const p = play(s, faces([5, 20], [3, 6], [4, 6], [5, 20], [5, 20], [3, 6], [4, 6])), out = await p.call("attack", { ...swing, prowess: true });
  assert.deepEqual([out.hit, out.crit, c(p.m.scene, "orc").hp, c(p.m.scene, "pc").prowess], [true, false, 190, true]);
  assert.match(String(out.text), /Peerless Aim: a hit instead/);
  const again = await p.call("attack", { ...swing, prowess: true });
  assert.equal(again.hit, false);
  assert.match(String(again.text), /Peerless Aim is used until/);
  await p.call("turn", { actor: "Orc" });
  assert.equal(c(p.m.scene, "pc").prowess, true, "it lasts through other creatures' turns");
  await p.call("turn", { actor: "Tomas" });
  assert.equal((await p.call("attack", { ...swing, prowess: true })).hit, true);
});

test("Peerless Aim answers a natural 1, isn't spent on a hit, and needs the boon", async () => {
  const s = () => set(fight(), "pc", { traits: ["Boon of Combat Prowess"] });
  const one = await play(s(), faces([1, 20], [3, 6], [4, 6])).call("attack", { ...swing, prowess: true });
  assert.deepEqual([one.hit, one.crit], [true, false]);
  const p = play(s(), faces([10, 20], [3, 6], [4, 6]));
  await p.call("attack", { ...swing, prowess: true });
  assert.equal(c(p.m.scene, "pc").prowess, undefined);
  assert.match(String((await play(fight(), none).call("attack", { ...swing, prowess: true })).error), /Boon of Combat Prowess/);
});

const seer = (id: string, s: Scene = fight()) => set(s, id, { traits: ["Boon of Fate"], uses: [{ ...uses("Boon of Fate", 1, 1), back: "short" as const }] });

test("Boon of Fate, a bonus: 2d4 on another creature's failed roll, only when it could turn it", async () => {
  const p = play(set(seer("goblin"), "orc", { ac: 13 }), faces([5, 20], [2, 4], [3, 4], [3, 6], [4, 6])), out = await p.call("attack", { ...swing, fate: "Goblin" });
  assert.deepEqual([out.total, out.hit, left(p.m.scene, "goblin", "Boon of Fate")], [15, true, 0]);
  assert.match(String(out.text), /Goblin's Boon of Fate \+2d4/);
  const q = play(set(seer("goblin"), "orc", { ac: 30 }), faces([5, 20])), far = await q.call("attack", { ...swing, fate: "Goblin" });
  assert.deepEqual([far.hit, left(q.m.scene, "goblin", "Boon of Fate")], [false, 1]);
  assert.match(String(far.text), /can't turn it/);
  assert.match(String((await play(fight(), none).call("attack", { ...swing, fate: "Goblin" })).error), /Boon of Fate/);
});

test("Boon of Fate, a penalty: 2d4 off a success, never off a Critical Hit's die", async () => {
  const cut = { attacker: "Goblin", attack: "Scimitar", target: "Tomas", fate: "Tomas", fatePenalty: true };
  const p = play(seer("pc"), faces([12, 20], [1, 4], [1, 4])), out = await p.call("attack", cut);
  assert.deepEqual([out.total, out.hit, left(p.m.scene, "pc", "Boon of Fate")], [14, false, 0]);
  const q = play(seer("pc"), faces([20, 20], [3, 6], [4, 6])), crit = await q.call("attack", cut);
  assert.deepEqual([crit.crit, left(q.m.scene, "pc", "Boon of Fate")], [true, 1]);
  const r = play(seer("pc"), faces([2, 20])), miss = await r.call("attack", cut);
  assert.deepEqual([miss.hit, left(r.m.scene, "pc", "Boon of Fate")], [false, 1]);
  assert.doesNotMatch(String(miss.text), /Boon of Fate/, "a penalty is for a success");
});

test("Boon of Fate on a check, a save and a death save; Initiative brings it back", async () => {
  const p = play(seer("pc"), faces([5, 20], [2, 4], [2, 4], [10, 20], [10, 20], [10, 20])), out = await p.call("check", { who: "Tomas", ability: "str", dc: 12, fate: "Tomas" });
  assert.deepEqual([out.total, out.success, left(p.m.scene, "pc", "Boon of Fate")], [12, true, 0]);
  assert.match(String((await p.call("check", { who: "Tomas", ability: "str", dc: 12, fate: "Tomas" })).error), /Boon of Fate/);
  await p.call("initiative", {});
  assert.equal(left(p.m.scene, "pc", "Boon of Fate"), 1);
  assert.match(String((await play(seer("pc"), none).call("check", { who: "Tomas", ability: "str", fate: "Tomas" })).error), /dc/);
  const both = { targets: ["Tomas", "Orc"], ability: "wis", dc: 12, fate: "Tomas" };
  assert.match(String((await play(seer("pc"), none).call("save", both)).error), /fateOn/);
  assert.match(String((await play(seer("pc"), none).call("save", { ...both, fateOn: "Goblin" })).error), /isn't among the targets/);
  // the Orc's save succeeds (13), then fails by the penalty (13 - 3); Tomas's own save is left alone
  const s = play(seer("pc"), faces([5, 20], [13, 20], [1, 4], [2, 4])), saves = (await s.call("save", { ...both, fateOn: "Orc", fatePenalty: true })).saves as { saved: boolean; total: number }[];
  assert.deepEqual(saves.map((x) => [x.saved, x.total]), [[false, 5], [false, 10]]);
  const d = set(seer("pc"), "pc", { hp: 0, dying: true, deathSaves: { success: 0, fail: 0 }, conditions: ["Unconscious"] });
  const dead = play(d, faces([6, 20], [2, 4], [2, 4])), ds = await dead.call("death_save", { who: "Tomas", fate: "Tomas" });
  assert.deepEqual([ds.total, c(dead.m.scene, "pc").deathSaves!.success], [10, 1]);
});

const piercer = (more = {}) => set(fight(), "pc", { traits: ["Boon of Irresistible Offense"], ...more });

test("Boon of Irresistible Offense, Overcome Defenses: its Bludgeoning, Piercing and Slashing damage ignores Resistance", async () => {
  const tough = (more: Record<string, unknown>) => set(piercer(), "orc", more);
  const p = play(tough({ resist: ["slashing", "fire"] }), faces([15, 20], [3, 6], [4, 6], [15, 20], [3, 10], [3, 10])), out = await p.call("attack", swing);
  assert.equal(c(p.m.scene, "orc").hp, 190);
  assert.match(String(out.text), /Resistance ignored: slashing/);
  await p.call("attack", { attacker: "Tomas", attack: "Fire Bolt", target: "Orc" });
  assert.equal(c(p.m.scene, "orc").hp, 190 - 3, "fire is still resisted"); // Fire Bolt's 2d10 here (C21: a level 9 caster's): 6, halved
  const stone = play(tough({ conditions: ["Petrified"] }), faces([15, 20], [15, 20], [3, 6], [4, 6]));
  await stone.call("attack", swing);
  assert.equal(c(stone.m.scene, "orc").hp, 190, "Petrified's Resistance too");
  const immune = play(tough({ immune: ["slashing"] }), faces([15, 20], [3, 6], [4, 6]));
  await immune.call("attack", swing);
  assert.equal(c(immune.m.scene, "orc").hp, 200, "Immunity stays");
  const plain = play(set(fight(), "orc", { resist: ["slashing"] }), faces([15, 20], [3, 6], [4, 6]));
  await plain.call("attack", swing);
  assert.equal(c(plain.m.scene, "orc").hp, 195, "without the boon it is halved");
});

test("Overcome Defenses on a held hit, a save with by, and a ward that resists all damage", async () => {
  const p = play(set(piercer(), "orc", { resist: ["slashing"] }), faces([15, 20], [3, 6], [4, 6]));
  await p.call("attack", { ...swing, hold: true });
  await p.call("react", { reaction: "none" });
  assert.equal(c(p.m.scene, "orc").hp, 190);
  const q = play(set(piercer(), "orc", { resist: ["piercing"] }), faces([4, 6], [4, 6], [1, 20]));
  await q.call("save", { targets: ["Orc"], ability: "dex", dc: 15, by: "Tomas", source: "Spike Trap", damage: [{ dice: "2d6", type: "piercing" }] });
  assert.equal(c(q.m.scene, "orc").hp, 192);
  // board.md D10: C18's Warding Bond gives `resist: ["all"]`; Overcome Defenses skips it for the three types
  const w = play(piercer(), faces([15, 20], [3, 6], [4, 6]));
  await w.call("effect", { caster: "Goblin", name: "Warding Bond", targets: ["Orc"], custom: { resist: ["all"] } });
  await w.call("attack", swing);
  assert.equal(c(w.m.scene, "orc").hp, 190);
});

test("Overwhelming Strike: a 20 on the d20 adds the ability score, undoubled", async () => {
  const crit = faces([20, 20], [1, 6], [2, 6], [3, 6], [4, 6]);
  const p = play(piercer({ scores: { str: 21 } }), crit), out = await p.call("attack", swing);
  assert.equal(c(p.m.scene, "orc").hp, 200 - 34);
  assert.match(String(out.text), /Overwhelming Strike 21 slashing/);
  const nineteen = play(piercer({ scores: { str: 21 }, traits: ["Boon of Irresistible Offense", "Improved Critical"] }), faces([19, 20], [1, 6], [2, 6], [3, 6], [4, 6]));
  assert.equal((await nineteen.call("attack", swing)).crit, true);
  assert.equal(c(nineteen.m.scene, "orc").hp, 200 - 13, "Improved Critical's 19 is no 20");
  const two = play(piercer({ scores: { str: 21, dex: 14 } }), faces([20, 20], [1, 6], [2, 6], [3, 6], [4, 6]));
  await two.call("attack", swing);
  assert.equal(c(two.m.scene, "orc").hp, 200 - 34);
  const bare = play(piercer(), faces([20, 20], [1, 6], [2, 6], [3, 6], [4, 6])), none = await bare.call("attack", swing);
  assert.equal(c(bare.m.scene, "orc").hp, 200 - 13);
  assert.match(String(none.text), /Overwhelming Strike not applied/);
});

test("Stroke of Luck's 20 feeds Overwhelming Strike", async () => {
  const s = set(piercer({ scores: { str: 21 }, traits: ["Boon of Irresistible Offense", "Stroke of Luck"] }), "orc", { ac: 48 });
  const p = play(s, faces([5, 20], [1, 6], [2, 6], [3, 6], [4, 6])), out = await p.call("attack", { ...swing, strokeOfLuck: true });
  assert.equal(out.crit, true);
  assert.equal(c(p.m.scene, "orc").hp, 200 - 34);
});

const bolt = { name: "Guiding Bolt", toHit: 5, spell: true, ranged: true, damage: [{ dice: "4d6", type: "radiant" }] };
const caster = (slots: { level: number; left: number; max: number }[], more = {}) => {
  const s = set(fight(), "pc", { traits: ["Boon of Spell Recall"], slots, ...more });
  c(s, "pc").attacks!.push(bolt);
  return s;
};

test("Boon of Spell Recall: a 1d4 that matches the slot's level keeps the slot", async () => {
  const p = play(caster([{ level: 1, left: 2, max: 2 }]), faces([1, 4])), out = await p.call("mark", { caster: "Tomas", spell: "Hunter's Mark", target: "Orc" });
  assert.equal(c(p.m.scene, "pc").slots![0]!.left, 2);
  assert.match(String(out.text), /isn't expended/);
  const q = play(caster([{ level: 1, left: 2, max: 2 }]), faces([3, 4]));
  await q.call("mark", { caster: "Tomas", spell: "Hunter's Mark", target: "Orc" });
  assert.equal(c(q.m.scene, "pc").slots![0]!.left, 1);
  assert.match(String((await play(caster([{ level: 1, left: 0, max: 2 }]), none).call("mark", { caster: "Tomas", spell: "Hunter's Mark", target: "Orc" })).error), /no level 1 slot/);
});

test("Spell Recall rolls nothing for a level 5 slot, a free casting, a cantrip or a spell paid by its own uses", async () => {
  const shoot = { attacker: "Tomas", attack: "Guiding Bolt", target: "Orc" }, quiet = (out: Record<string, unknown>) => { assert.equal(out.error, undefined); assert.doesNotMatch(String(out.text), /Spell Recall/); };
  const five = play(caster([{ level: 5, left: 1, max: 1 }]));
  quiet(await five.call("attack", { ...shoot, level: 5 }));
  assert.equal(c(five.m.scene, "pc").slots![0]!.left, 0);
  quiet(await play(caster([{ level: 1, left: 1, max: 1 }])).call("attack", { ...shoot, free: true }));
  quiet(await play(caster([{ level: 1, left: 1, max: 1 }])).call("attack", { attacker: "Tomas", attack: "Fire Bolt", target: "Orc" }));
  const own = play(caster([{ level: 1, left: 1, max: 1 }], { uses: [uses("Guiding Bolt", 1, 1)] }));
  quiet(await own.call("attack", shoot));
  assert.deepEqual([c(own.m.scene, "pc").slots![0]!.left, left(own.m.scene, "pc", "Guiding Bolt")], [1, 0]);
});

test("Spell Recall's d4 comes when the slot is spent, before the attack roll", async () => {
  const p = play(caster([{ level: 2, left: 1, max: 1 }]), faces([2, 4], [15, 20], [1, 6], [1, 6], [1, 6], [1, 6], [1, 6]));
  const out = await p.call("attack", { attacker: "Tomas", attack: "Guiding Bolt", target: "Orc", level: 2 });
  assert.equal(out.hit, true);
  assert.equal(c(p.m.scene, "pc").slots![0]!.left, 1);
  assert.equal(c(p.m.scene, "orc").hp, 195);
});
