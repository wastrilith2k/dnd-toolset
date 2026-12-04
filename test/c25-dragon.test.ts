// C25, finding 2: a stat block's spell inside its Multiattack ("It can replace one attack with a use of Spellcasting to cast Scorching Ray")
// and as a legendary action ("Fiery Rays. The dragon uses Spellcasting to cast Scorching Ray"), by the data on its sheet. The Adult Red Dragon
// below is the stat block of the System Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under
// CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode), mapped whole.
import { test } from "node:test";
import assert from "node:assert/strict";
import { auditScene, dndTools, examplePc, startTurn } from "../src/index.ts";
import type { Combatant, Scene } from "../src/index.ts";
import { seeded } from "../src/dice.ts";
import { memory } from "./helpers.ts";

type Out = Record<string, unknown>;
const play = (s: Scene) => {
  const m = memory(s, seeded(4)), t = dndTools(() => m.session) as unknown as Record<string, { execute(i: unknown, c: unknown): Promise<Out> }>;
  return { m, call: (tool: string, input: unknown) => t[tool]!.execute(input, undefined) };
};
const ok = (out: Out) => { assert.equal(out.error, undefined, String(out.error)); return out; };
const no = (out: Out, re: RegExp) => assert.match(String(out.error), re);

export const adultRedDragon = (): Combatant => ({
  id: "dragon", name: "Dragon", cr: 17, size: "Huge", type: "dragon", ac: 19, hp: 256, maxHp: 256, prof: 6,
  saves: { str: 8, dex: 6, con: 7, int: 3, wis: 7, cha: 6 }, checks: { str: 8, dex: 0, con: 7, int: 3, wis: 1, cha: 6 },
  skills: { Perception: 13, Stealth: 6 }, immune: ["fire"],
  legendary: 3, legendaryMax: 3, legendaryActions: 3, // "Legendary Resistance (3/Day, or 4/Day in Lair)"
  attacksPerAction: 3, // "The dragon makes three Rend attacks."
  swaps: ["Scorching Ray"], // "It can replace one attack with a use of Spellcasting to cast Scorching Ray."
  spellDc: 20, spellMod: 6, spellAbility: "cha", // +12 to hit with spell attacks: prof 6 + CHA 6
  slots: [], // (C26) every sheet says its slots: a stat block has none
  atWill: ["Command", "Detect Magic", "Scorching Ray"], versions: { command: 2 }, // "At Will: Command (level 2 version), Detect Magic, Scorching Ray"
  uses: [{ name: "Fireball", left: 1, max: 1, back: "long" }, { name: "Scrying", left: 1, max: 1, back: "long" }],
  recharge: [{ name: "Fire Breath", min: 5 }],
  actions: [{ name: "Fire Breath", ability: "dex", dc: 21, damage: [{ dice: "17d6", type: "fire" }] }],
  attacks: [
    { name: "Rend", toHit: 14, damage: [{ dice: "1d10+8", type: "slashing" }, { dice: "2d4", type: "fire" }], mod: 8 },
    { name: "Scorching Ray", toHit: 12, spell: true, ranged: true, damage: [{ dice: "2d6", type: "fire" }] },
  ],
});
const lair = (more: Partial<Combatant> = {}): Scene => ({ combatants: [{ ...adultRedDragon(), ...more }, { ...examplePc(), hp: 500, maxHp: 500 }] });
const rend = { attacker: "Dragon", attack: "Rend", target: "Aria" }, ray = { attacker: "Dragon", attack: "Scorching Ray", target: "Aria" };

test("the Adult Red Dragon's sheet passes the scene check with nothing listed", () => {
  assert.deepEqual(auditScene(lair()).filter((n) => n.who === "Dragon"), []);
});

test("Multiattack: a Rend, Scorching Ray's three rays in place of one attack, a Rend; then nothing more", async () => {
  const p = play(startTurn(lair(), "dragon", seeded(1)));
  assert.match(String(ok(await p.call("attack", rend)).text), /Attack 1 of 3/);
  const first = ok(await p.call("attack", ray));
  assert.deepEqual(first.beam, { n: 1, of: 3 });
  assert.match(String(first.text), /in place of one attack \(attack 2 of 3\)/i);
  assert.match(String(first.text), /at will: no slot/);
  assert.deepEqual(ok(await p.call("attack", ray)).beam, { n: 2, of: 3 });
  assert.deepEqual(ok(await p.call("attack", ray)).beam, { n: 3, of: 3 });
  no(await p.call("attack", ray), /No beams left/);
  assert.match(String(ok(await p.call("attack", rend)).text), /Attack 3 of 3/);
  no(await p.call("attack", rend), /has made its 3 attacks/);
  no(await p.call("save", { source: "Fireball", by: "Dragon", targets: ["Aria"] }), /has attacked/); // not a swap: the Magic action
});

test("the spell first, then two Rends; one swap a turn; a creature whose sheet names no swap is refused as before", async () => {
  const p = play(startTurn(lair({ swaps: ["Scorching Ray", "Command"] }), "dragon", seeded(1)));
  for (let i = 0; i < 3; i++) ok(await p.call("attack", ray));
  no(await p.call("save", { source: "Command", by: "Dragon", targets: ["Aria"], choice: "Halt" }), /one attack.*Scorching Ray/); // "replace one attack"
  ok(await p.call("attack", rend));
  ok(await p.call("attack", rend));
  no(await p.call("attack", rend), /has made its 3 attacks/);
  const q = play(startTurn(lair({ swaps: undefined }), "dragon", seeded(1)));
  ok(await q.call("attack", rend));
  no(await q.call("attack", ray), /takes the Magic action too/);
});

test("a save spell in place of one attack (a Bronze Dragon's Shatter), and a version's level (an Ancient Red Dragon's level 3 Scorching Ray)", async () => {
  const p = play(startTurn(lair({ swaps: ["Shatter"], atWill: ["Shatter"] }), "dragon", seeded(1)));
  ok(await p.call("attack", rend));
  const boom = ok(await p.call("save", { source: "Shatter", by: "Dragon", targets: ["Aria"] }));
  assert.match(String(boom.text), /in place of one attack \(attack 2 of 3\)/i);
  ok(await p.call("attack", rend));
  no(await p.call("attack", rend), /has made its 3 attacks/);
  const q = play(startTurn(lair({ versions: { command: 2, "scorching ray": 3 } }), "dragon", seeded(1)));
  const first = ok(await q.call("attack", ray));
  assert.deepEqual(first.beam, { n: 1, of: 4 }); // one more ray a slot level above 2
  assert.match(String(first.text), /no slot/);
});

// "Multiattack. The elemental makes two Slam attacks. It can replace one attack with a use of Vortex" (a Water Elemental's shape)
test("a stat action in place of one attack: named in swaps, it counts as one of the Multiattack's", async () => {
  const p = play(startTurn(lair({ swaps: ["Tail Sweep"], actions: [{ name: "Tail Sweep", ability: "dex", dc: 21, damage: [{ dice: "2d6", type: "bludgeoning" }] }] }), "dragon", seeded(1)));
  ok(await p.call("attack", rend));
  assert.match(String(ok(await p.call("save", { source: "Tail Sweep", by: "Dragon", targets: ["Aria"] })).text), /in place of one attack \(attack 2 of 3\)/);
  ok(await p.call("attack", rend));
  no(await p.call("save", { source: "Tail Sweep", by: "Dragon", targets: ["Aria"] }), /replaces one attack a turn/); // (review: one swap a turn, c25-review.test.ts)
});

test("Fiery Rays: one legendary action casts Scorching Ray, and its three rays are that one action's", async () => {
  const p = play(startTurn(lair(), "aria", seeded(1)));
  const fiery = { ...ray, legendaryAction: true };
  const first = ok(await p.call("attack", fiery));
  assert.deepEqual(first.beam, { n: 1, of: 3 });
  assert.match(String(first.text), /Legendary action: 1 of 3 spent/);
  assert.deepEqual(ok(await p.call("attack", fiery)).beam, { n: 2, of: 3 });
  const third = ok(await p.call("attack", fiery));
  assert.deepEqual(third.beam, { n: 3, of: 3 });
  assert.equal(p.m.scene.combatants[0]!.legendarySpent, 1);
  no(await p.call("attack", fiery), /legendary action after this turn already/);
  no(await p.call("attack", { ...rend, legendaryAction: true }), /legendary action after this turn already/);
});

test("Commanding Presence: Command at the stat block's level 2 version takes two creatures with no level given", async () => {
  const s = lair();
  s.combatants.push({ ...examplePc(), id: "bo", name: "Bo" });
  const p = play(startTurn(s, "aria", seeded(1)));
  const out = ok(await p.call("save", { source: "Command", by: "Dragon", targets: ["Aria", "Bo"], choice: "Halt", legendaryAction: true }));
  assert.match(String(out.text), /no slot/);
  assert.equal(p.m.scene.combatants[0]!.legendarySpent, 1);
});
