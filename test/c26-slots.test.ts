// C26, item 1: a sheet with no `slots` casts any spell at any level for nothing, and the scene check said nothing when the sheet had an At
// Will list or X/Day uses. Every sheet now says its slots ([] for none: "At Will: ... 1/Day Each: ..." is how an SRD 5.2.1 stat block
// casts), and an At Will spell isn't cast above its stat block's level. The same shape swept: a feature the tools run that is spent only
// "when its entry is listed". Stat block and features from the System Reference Document 5.2.1 by Wizards of the Coast LLC
// (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
import { test } from "node:test";
import assert from "node:assert/strict";
import { auditScene, exampleMonster, examplePc, exampleScene, startTurn } from "../src/index.ts";
import type { Combatant, Scene } from "../src/index.ts";
import { seeded } from "../src/dice.ts";
import { adultRedDragon, aria, no, ok, play } from "./c26-helpers.ts";

const lair = (more: Partial<Combatant> = {}): Scene => ({ combatants: [{ ...adultRedDragon(), ...more }, aria()] });
const fields = (s: Scene, who: string) => auditScene(s).filter((n) => n.who === who).map((n) => n.field);

test("the scene check asks every sheet for slots: a stat block with At Will and X/Day spells, a beast, a Fighter", () => {
  const { slots: _d, ...dragon } = adultRedDragon(), { slots: _w, ...wolf } = exampleMonster(), { slots: _a, ...pc } = examplePc();
  assert.deepEqual(fields({ combatants: [dragon as Combatant, aria()] }, "Dragon"), ["slots"]);
  assert.deepEqual(fields({ combatants: [wolf as Combatant, aria()] }, "Dire Wolf"), ["slots"]);
  assert.ok(fields({ combatants: [{ ...pc, levels: { fighter: 5 }, uses: [{ name: "Second Wind", left: 3, max: 3 }, { name: "Action Surge", left: 1, max: 1 }] } as Combatant] }, "Aria").includes("slots"));
  assert.match(auditScene({ combatants: [wolf as Combatant, aria()] })[0]!.note, /slots: \[\]/);
});

test("slots: [] is a complete answer: nothing is asked of a creature with no spells, and the examples say it", () => {
  assert.deepEqual(exampleMonster().slots, []);
  assert.deepEqual(adultRedDragon().slots, []);
  assert.deepEqual(auditScene(exampleScene()), []);
  assert.deepEqual(auditScene(lair()), []);
  // a stat block that casts still owes its spell numbers
  assert.deepEqual(fields(lair({ spellDc: undefined }), "Dragon"), ["spellDc"]);
});

test("with slots: [] the stat block casts what it lists and nothing else", async () => {
  const dragon = () => play(startTurn(lair(), "dragon", seeded(1)));
  no(await dragon().call("save", { source: "Meteor Swarm", by: "Dragon", targets: ["Aria"] }), /no level 9 slot/);
  no(await dragon().call("attack", { attacker: "Dragon", attack: "Guiding Bolt", target: "Aria", level: 9 }), /no level 9 slot/);
  no(await dragon().call("attack", { attacker: "Dragon", attack: "Scorching Ray", target: "Aria", level: 9 }), /no level 9 slot/);
  no(await dragon().call("save", { source: "Command", by: "Dragon", targets: ["Aria"], choice: "Halt", level: 5 }), /no level 5 slot/);
  no(await dragon().call("save", { source: "Fireball", by: "Dragon", targets: ["Aria"], level: 9 }), /no level 9 slot/);
  const after = play(startTurn(lair(), "aria", seeded(1)));
  no(await after.call("save", { source: "Meteor Swarm", by: "Dragon", targets: ["Aria"], legendaryAction: true }), /no level 9 slot/);
  // what its stat block gives still works
  const p = dragon();
  assert.match(String(ok(await p.call("save", { source: "Command", by: "Dragon", targets: ["Aria"], choice: "Halt" })).text), /at will/);
  const q = dragon();
  assert.match(String(ok(await q.call("save", { source: "Fireball", by: "Dragon", targets: ["Aria"] })).text), /Fireball: 0 of 1 left/);
  const wolf = play(startTurn(exampleScene(), "wolf", seeded(1)));
  no(await wolf.call("save", { source: "Fireball", by: "Dire Wolf", targets: ["Aria"], dc: 15 }), /no level 3 slot/);
  no(await wolf.call("mark", { caster: "Dire Wolf", target: "Aria", spell: "Hex" }), /slot/);
});

test("an At Will spell isn't cast above its stat block's level, with or without slots on the sheet", async () => {
  const bare = () => { const { slots: _s, ...d } = adultRedDragon(); return play(startTurn({ combatants: [d as Combatant, aria()] }, "dragon", seeded(1))); };
  no(await bare().call("save", { source: "Command", by: "Dragon", targets: ["Aria"], choice: "Halt", level: 5 }), /at will.*level 2/i);
  no(await bare().call("attack", { attacker: "Dragon", attack: "Scorching Ray", target: "Aria", level: 9 }), /at will.*level 2/i);
  ok(await bare().call("attack", { attacker: "Dragon", attack: "Scorching Ray", target: "Aria" }));
  ok(await bare().call("save", { source: "Command", by: "Dragon", targets: ["Aria"], choice: "Halt", level: 2 }));
});

test("the same shape: a feature spent only when its entry is listed gets its audit line", () => {
  const pc = (more: Partial<Combatant>) => ({ combatants: [{ ...examplePc(), ...more }] });
  const asks = (more: Partial<Combatant>, re: RegExp) => assert.ok(auditScene(pc(more)).some((n) => n.field === "uses" && re.test(n.note)), `${JSON.stringify(more)}: ${JSON.stringify(auditScene(pc(more)))}`);
  asks({ breath: "fire" }, /Breath Weapon/);
  for (const t of ["Fire's Burn", "Frost's Chill", "Hill's Tumble", "Storm's Thunder"]) asks({ traits: [t] }, /Giant Ancestry/);
  asks({ traits: ["Stone's Endurance"] }, /Stone's Endurance/);
  asks({ traits: ["Dark One's Own Luck"] }, /Dark One's Own Luck/);
  asks({ traits: ["Nature's Veil"] }, /Nature's Veil/);
  for (const t of ["Sacred Weapon", "Abjure Foes", "Preserve Life"]) asks({ traits: [t], uses: [] }, /Channel Divinity/);
  // listed: nothing
  assert.deepEqual(auditScene(pc({ breath: "fire", traits: ["Fire's Burn", "Sacred Weapon"], uses: [...examplePc().uses!, { name: "Breath Weapon", left: 3, max: 3, back: "long" }, { name: "Giant Ancestry", left: 3, max: 3, back: "long" }] })), []);
});
