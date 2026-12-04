// C26, items 2 to 7: Stunning Strike once per turn on any turn, one casing rule for levels, regain's features by class level, act and
// Enlarge/Reduce, Grovel on a Prone-immune creature, and what a named free can pay for. Rules paraphrased from the System Reference
// Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0
// (https://creativecommons.org/licenses/by/4.0/legalcode).
import { test } from "node:test";
import assert from "node:assert/strict";
import { auditScene, startTurn } from "../src/index.ts";
import type { Combatant, Scene } from "../src/index.ts";
import { seeded } from "../src/dice.ts";
import { SLOTS, WEAK, aria, no, ok, play, text, who, wolf } from "./c26-helpers.ts";

const duo = (pc: Partial<Combatant> = {}, foe: Partial<Combatant> = {}): Scene => ({ combatants: [aria(pc), wolf(foe)], order: ["aria", "wolf"] });

// "Once per turn when you hit a creature with a Monk weapon or an Unarmed Strike, you can expend 1 Focus Point to attempt a stunning strike"
test("Stunning Strike is once per turn off the Monk's turn too (an Opportunity Attack's hit)", async () => {
  const s = startTurn(duo({ levels: { monk: 5 }, focus: { left: 5, max: 5 } }), "wolf", seeded(1));
  s.turn!.hitters = ["aria:wolf"]; // its Opportunity Attack hit the Wolf on the Wolf's turn
  const p = play(s), strike = { source: "Stunning Strike", by: "Aria", targets: ["Dire Wolf"] };
  assert.match(text(await p.call("save", strike)), /1 Focus Point spent, 4 left/);
  no(await p.call("save", strike), /once (a|per) turn/i);
  assert.equal(who(p.m.scene, "aria").focus!.left, 4);
  // the next turn is another turn
  ok(await p.call("turn", {}));
  p.m.scene.turn!.hitters = ["aria:wolf"];
  assert.match(text(await p.call("save", strike)), /3 left/);
  no(await p.call("save", strike), /once (a|per) turn/i);
});

test("levels is read in any case: { Fighter: 5 } owns what { fighter: 5 } owns, for the tools and the scene check alike", async () => {
  const sheet = { levels: { Fighter: 5 }, slots: [], uses: [{ name: "Second Wind", left: 3, max: 3 }, { name: "Action Surge", left: 1, max: 1 }] };
  assert.deepEqual(auditScene({ combatants: [aria(sheet)] }), []);
  const p = play(startTurn(duo({ ...sheet, hp: 10 }), "aria", seeded(1)));
  assert.match(text(await p.call("heal", { source: "Second Wind", by: "Aria", targets: ["Aria"] })), /1d10\+5/); // its Fighter level, not asked of the model
  // and the class level it reads is that one, where the character level differs
  const multi = play(startTurn(duo({ ...sheet, level: 8, levels: { FIGHTER: 3, Wizard: 5 }, hp: 10, arcane: { level: 5 }, slots: SLOTS }), "aria", seeded(1)));
  assert.match(text(await multi.call("heal", { source: "Second Wind", by: "Aria", targets: ["Aria"] })), /1d10\+3/);
  // the scene check knows the class in any case too
  assert.ok(auditScene({ combatants: [aria({ levels: { Barbarian: 3 }, slots: [], uses: [] })] }).some((n) => /"Rage" entry/.test(n.note)));
});

// "Level 2: Magical Cunning ... Once you use this feature, you can't do so again until you finish a Long Rest."
test("regain's features come with the class level, as the other class features do, and stay once a Long Rest", async () => {
  const lock = () => play(duo({ levels: { warlock: 5 }, uses: [], slots: [{ level: 3, left: 0, max: 2, pact: true }] }));
  const p = lock(), cunning = { who: "Aria", feature: "Magical Cunning" };
  assert.match(text(await p.call("regain", cunning)), /1 Pact slot back/);
  who(p.m.scene, "aria").slots![0]!.left = 0;
  no(await p.call("regain", cunning), /has used Magical Cunning/);
  // below the level, and for another class, it is still refused, naming the three ways to map it
  no(await play(duo({ levels: { warlock: 1 }, uses: [], slots: [{ level: 1, left: 0, max: 1, pact: true }] })).call("regain", cunning), /has no Magical Cunning.*Warlock level 2/);
  no(await play(duo()).call("regain", cunning), /has no Magical Cunning/);
  // the others
  const monk = play(duo({ levels: { monk: 2 }, level: 2, hp: 10, uses: [], slots: [], focus: { left: 0, max: 2 } }));
  assert.match(text(await monk.call("regain", { who: "Aria", feature: "Uncanny Metabolism" })), /Focus Points 2\/2/);
  no(await monk.call("regain", { who: "Aria", feature: "Uncanny Metabolism" }), /has used Uncanny Metabolism/);
  const bard = play(duo({ levels: { bard: 5 }, slots: SLOTS, uses: [{ name: "Bardic Inspiration", left: 0, max: 3 }] }));
  assert.match(text(await bard.call("regain", { who: "Aria", feature: "Font of Inspiration", level: 1 })), /Bardic Inspiration 1\/3/);
  no(await play(duo({ levels: { bard: 4 }, slots: SLOTS, uses: [{ name: "Bardic Inspiration", left: 0, max: 3 }] })).call("regain", { who: "Aria", feature: "Font of Inspiration", level: 1 }), /Bard level 5/);
  const rage = play(duo({ levels: { barbarian: 15 }, slots: [], uses: [{ name: "Rage", left: 0, max: 5 }] }));
  assert.match(text(await rage.call("regain", { who: "Aria", feature: "Persistent Rage" })), /Rage 5\/5/);
  const druid = play(startTurn(duo({ levels: { druid: 5 }, slots: SLOTS, uses: [], wild: { level: 5, left: 0 } }), "aria", seeded(1)));
  assert.match(text(await druid.call("regain", { who: "Aria", feature: "Wild Resurgence", level: 1 })), /1 Wild Shape use/);
});

test("act doesn't swallow Enlarge/Reduce: it and effect name the two effects", async () => {
  const p = play(startTurn(duo({ slots: SLOTS }), "aria", seeded(1)));
  no(await p.call("act", { who: "Aria", action: "Magic", spell: "Enlarge/Reduce" }), /effect.*"Enlarge".*"Reduce"/);
  no(await p.call("effect", { caster: "Aria", name: "Enlarge/Reduce", targets: ["Aria"] }), /"Enlarge".*"Reduce"/);
  assert.equal(who(p.m.scene, "aria").slots![1]!.left, 4);
  assert.equal(who(p.m.scene, "aria").concentrating, undefined);
  assert.match(text(await p.call("effect", { caster: "Aria", name: "Enlarge", targets: ["Aria"] })), /Enlarge on Aria/);
  // a spell no tool resolves is still act's
  assert.match(text(await play(startTurn(duo({ slots: SLOTS }), "aria", seeded(1))).call("act", { who: "Aria", action: "Magic", spell: "Antipathy/Sympathy", level: 8 })), /Level 8 slot spent/);
});

test("Command's Grovel on a creature immune to Prone: its turn says it can't be Prone", async () => {
  const p = play(startTurn(duo({ slots: SLOTS }, { immune: ["prone"], saves: WEAK }), "aria", seeded(1)));
  ok(await p.call("save", { source: "Command", by: "Aria", targets: ["Dire Wolf"], choice: "Grovel" }));
  const turn = text(await p.call("turn", {}));
  assert.match(turn, /can't be Prone \(immune\)/);
  assert.doesNotMatch(turn, /has the Prone condition/);
  assert.match(turn, /its turn ends/);
  assert.equal(who(p.m.scene, "wolf").conditions, undefined);
  // one that can be Prone is told as before
  const q = play(startTurn(duo({ slots: SLOTS }, { saves: WEAK }), "aria", seeded(1)));
  ok(await q.call("save", { source: "Command", by: "Aria", targets: ["Dire Wolf"], choice: "Grovel" }));
  assert.match(text(await q.call("turn", {})), /Dire Wolf has the Prone condition and then its turn ends/);
  assert.deepEqual(who(q.m.scene, "wolf").conditions, ["Prone"]);
});

test("a named free pays only for what its entry can cast", async () => {
  const uses = [{ name: "Second Wind", left: 1, max: 1 }, { name: "Misty Step", left: 1, max: 1 }, { name: "Wand of Fireballs", left: 7, max: 7, casts: ["Fireball"] }, { name: "Fey Touched", left: 1, max: 1 }, { name: "Staff of Fire", left: 10, max: 10 }, { name: "Howl", left: 1, max: 1 }];
  const p = play(startTurn(duo({ slots: [], levels: { fighter: 5 }, uses, actions: [{ name: "Howl", ability: "wis", dc: 12 }] }), "aria", seeded(1)));
  const swarm = (free: string) => p.call("save", { source: "Meteor Swarm", by: "Aria", targets: ["Dire Wolf"], free });
  no(await swarm("Second Wind"), /Second Wind is a feature.*not a spell's/); // a class feature the library runs
  no(await swarm("Misty Step"), /Misty Step.*casts Misty Step/); // a spell's own uses
  no(await swarm("Wand of Fireballs"), /Wand of Fireballs casts Fireball/); // its casts
  no(await swarm("Howl"), /Howl is .*own action/); // its stat block's action
  assert.deepEqual(who(p.m.scene, "aria").uses!.map((u) => u.left), [1, 1, 7, 1, 10, 1]);
  // what each can pay for goes through
  assert.match(text(await p.call("save", { source: "Fireball", by: "Aria", targets: ["Dire Wolf"], free: "Wand of Fireballs" })), /Wand of Fireballs: 6 of 7 left\. No slot spent/);
  ok(await p.call("turn", {})); ok(await p.call("turn", {}));
  assert.match(text(await p.call("act", { who: "Aria", action: "Magic", spell: "Misty Step", free: "Fey Touched" })), /Fey Touched: 0 of 1 left/); // a feat's entry, no casts: as before
  ok(await p.call("turn", {})); ok(await p.call("turn", {}));
  assert.match(text(await p.call("save", { source: "Burning Hands", by: "Aria", targets: ["Dire Wolf"], free: "Staff of Fire" })), /Staff of Fire: 9 of 10 left/); // an item's entry, no casts: as before
});
