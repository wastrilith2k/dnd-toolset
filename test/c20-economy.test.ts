// C20 (docs/plans/2026-12-04-c20-economy-and-nonsense.md), the evaluation's findings 1, 5 and 6: nothing is cast or done off its creature's own
// tracked turn but a reaction, a readied release, a legendary action or a free effect; a monster at 0 HP doesn't act; a tracked turn counts one
// attack and one action for a creature with no attacksPerAction. Through dndTools with the schema parsed. Rules paraphrased from the System
// Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0
// (https://creativecommons.org/licenses/by/4.0/legalcode).
import { test } from "node:test";
import assert from "node:assert/strict";
import { seeded } from "../src/dice.ts";
import { c, fight, mine, play, set, uses } from "./features-helpers.ts";
import type { Combatant, Scene } from "../src/types.ts";

const slots = () => [{ level: 1, left: 4, max: 4 }, { level: 2, left: 3, max: 3 }, { level: 3, left: 2, max: 2 }];
const total = (s: Scene, id = "pc") => c(s, id).slots!.reduce((n, x) => n + x.left, 0);
/** Tomas with slots and every resource the off-turn routes would spend */
const caster = (more: Partial<Combatant> = {}) => set(fight(), "pc", { slots: slots(), sorcery: { left: 5, max: 5 }, wild: { level: 4, left: 2 },
  traits: ["Martial Arts"], uses: [uses("Second Wind", 2, 2), uses("Rage", 2, 2), uses("Bardic Inspiration", 3, 3), uses("Lay on Hands", 20, 20)], ...more });
const ok = (out: Record<string, unknown>) => { assert.equal(out.error, undefined, String(out.error)); return out; };
const no = (out: Record<string, unknown>, re: RegExp) => assert.match(String(out.error), re);
const NOT_YOURS = /not Tomas's turn/;

// finding 1: "On your turn, you can move ... and take one action"; "You can take only one Bonus Action on your turn"
const OFF_TURN: [string, string, Record<string, unknown>][] = [
  ["a save spell (Fireball)", "save", { targets: ["Orc"], dc: 13, source: "Fireball", by: "Tomas" }],
  ["a save cantrip (Sacred Flame)", "save", { targets: ["Orc"], dc: 13, source: "Sacred Flame", by: "Tomas" }],
  ["a save spell the table doesn't know", "save", { targets: ["Orc"], dc: 13, ability: "dex", source: "Wall of Embers", by: "Tomas", spell: true, level: 4, damage: [{ dice: "5d8", type: "fire" }] }],
  ["Cure Wounds", "heal", { targets: ["Tomas"], spell: "Cure Wounds", by: "Tomas" }],
  ["Healing Word", "heal", { targets: ["Tomas"], spell: "Healing Word", by: "Tomas" }],
  ["Second Wind", "heal", { targets: ["Tomas"], dice: "1d10+5", source: "Second Wind", by: "Tomas" }],
  ["Lay on Hands", "heal", { targets: ["Goblin"], amount: 5, source: "Lay on Hands", by: "Tomas" }],
  ["Magic Missile", "damage", { targets: ["Orc", "Orc", "Orc"], source: "Magic Missile", by: "Tomas" }],
  ["Bless", "effect", { caster: "Tomas", name: "Bless", targets: ["Tomas"] }],
  ["Shield of Faith", "effect", { caster: "Tomas", name: "Shield of Faith" }],
  ["Dodge", "effect", { caster: "Tomas", name: "Dodge" }],
  ["Rage", "effect", { caster: "Tomas", name: "Rage" }],
  ["a custom spell", "effect", { caster: "Tomas", name: "Ironhide", custom: { spellLevel: 4, concentration: true, resist: ["slashing"] } }],
  ["Hex", "mark", { caster: "Tomas", spell: "Hex", target: "Orc" }],
  ["Bardic Inspiration", "inspire", { bard: "Tomas", target: "Goblin", level: 5 }],
  ["Wild Shape", "wild_shape", { who: "Tomas", beast: "Wolf" }],
  ["Font of Magic's slot", "font_of_magic", { who: "Tomas", to: "slot", level: 1 }],
  ["Lesser Restoration", "restore", { caster: "Tomas", target: "Goblin", spell: "Lesser Restoration", remove: "Poisoned" }],
];
for (const [what, tool, input] of OFF_TURN) test(`Off its own tracked turn, ${what} is refused and nothing is spent`, async () => {
  const s = mine(caster(), "orc");
  if (tool === "restore") set(s, "goblin", { conditions: ["Poisoned"] });
  const p = play(s, seeded(3)), before = JSON.stringify(p.m.scene);
  no(await p.call(tool, input), NOT_YOURS);
  assert.equal(JSON.stringify(p.m.scene), before);
});

test("The same calls on the caster's own tracked turn still work, and untracked play is as it was", async () => {
  const p = play(mine(caster()), seeded(3));
  ok(await p.call("save", { targets: ["Orc"], dc: 13, source: "Fireball", by: "Tomas" }));
  assert.equal(total(p.m.scene), 8);
  // untracked: the Orc attacks (its turn starts, by the fallback), then Tomas casts off it, uncounted as before
  const q = play(caster(), seeded(3));
  ok(await q.call("attack", { attacker: "Orc", attack: "Greataxe", target: "Tomas" }));
  ok(await q.call("save", { targets: ["Orc"], dc: 13, source: "Fireball", by: "Tomas" }));
  ok(await q.call("heal", { targets: ["Tomas"], spell: "Healing Word", by: "Tomas" }));
  assert.equal(total(q.m.scene), 7);
});

test("Off its turn a reaction spell is cast with the Reaction, spent and checked: Counterspell once, then no more", async () => {
  const p = play(mine(caster(), "orc"), seeded(3));
  ok(await p.call("save", { targets: ["Orc"], dc: 13, source: "Counterspell", by: "Tomas" }));
  assert.deepEqual([c(p.m.scene, "pc").reacted, total(p.m.scene)], [true, 8]);
  no(await p.call("save", { targets: ["Orc"], dc: 13, source: "Hellish Rebuke", by: "Tomas" }), /reaction/);
  assert.equal(total(p.m.scene), 8);
});

test("Off its turn a legendary action casts, and spends one legendary action", async () => {
  const s = set(mine(caster(), "pc"), "orc", { legendaryActions: 2 });
  const p = play(s, seeded(3));
  ok(await p.call("save", { targets: ["Tomas"], dc: 13, source: "Fireball", by: "Orc", legendaryAction: true }));
  assert.equal(c(p.m.scene, "orc").legendarySpent, 1);
  no(await p.call("save", { targets: ["Tomas"], dc: 13, source: "Fireball", by: "Orc" }), /not Orc's turn/);
});

test("Off its turn free: true lets an effect nothing pays for through, and spends nothing", async () => {
  const p = play(mine(caster(), "orc"), seeded(3));
  ok(await p.call("save", { targets: ["Orc"], dc: 13, ability: "dex", source: "Watchful Spirit", by: "Tomas", spell: true, free: true, damage: [{ dice: "20", type: "radiant" }] }));
  assert.deepEqual([total(p.m.scene), c(p.m.scene, "pc").reacted, p.m.scene.turn?.magic], [9, undefined, undefined]);
});

// (C28) Q67: an Opportunity Attack is a melee weapon attack or an Unarmed Strike; off its turn a spell attack is a readied one
test("Off its turn a spell attack is refused unless readied; a Reaction attack is spent and checked", async () => {
  const p = play(mine(caster(), "orc"), seeded(3));
  no(await p.call("attack", { attacker: "Tomas", attack: "Fire Bolt", target: "Orc", reaction: true }), /melee attack with a weapon or an Unarmed Strike/);
  assert.equal(c(p.m.scene, "pc").reacted, undefined);
  ok(await p.call("attack", { attacker: "Tomas", attack: "Greatsword", target: "Orc", reaction: true }));
  assert.equal(c(p.m.scene, "pc").reacted, true);
  no(await p.call("attack", { attacker: "Tomas", attack: "Greatsword", target: "Orc", reaction: true }), /reaction/);
});

test("Font of Magic's slot into points takes no action: off the Sorcerer's turn too", async () => {
  const p = play(mine(caster({ sorcery: { left: 1, max: 5 } }), "orc"), seeded(3));
  ok(await p.call("font_of_magic", { who: "Tomas", to: "points", level: 1 }));
  assert.equal(c(p.m.scene, "pc").sorcery!.left, 2);
});

// finding 6: the owner's default (2026-12-04)
test("On a tracked turn a creature with no attacksPerAction gets one attack for its Attack action", async () => {
  const p = play(mine(), seeded(3));
  assert.equal(c(p.m.scene, "pc").attacksPerAction, undefined);
  ok(await p.call("attack", { attacker: "Tomas", attack: "Greatsword", target: "Orc" }));
  no(await p.call("attack", { attacker: "Tomas", attack: "Greatsword", target: "Orc" }), /made its 1 attack/);
  no(await p.call("attack", { attacker: "Tomas", attack: "Fire Bolt", target: "Orc" }), /Magic action/);
  no(await p.call("act", { who: "Tomas", action: "Dash" }), /taken its action/);
});

test("On a tracked turn a creature with no attacksPerAction casts one spell with its action, and one slot", async () => {
  const p = play(mine(caster()), seeded(3));
  ok(await p.call("save", { targets: ["Orc"], dc: 13, source: "Fireball", by: "Tomas" }));
  no(await p.call("save", { targets: ["Orc"], dc: 13, source: "Fireball", by: "Tomas" }), /Magic action/);
  no(await p.call("attack", { attacker: "Tomas", attack: "Greatsword", target: "Orc" }), /Magic action/);
  no(await p.call("heal", { targets: ["Tomas"], spell: "Healing Word", by: "Tomas" }), /one spell slot/);
  assert.equal(total(p.m.scene), 8);
});

test("attacksPerAction still sets the count, and untracked play counts nothing", async () => {
  const p = play(mine(set(fight(), "pc", { attacksPerAction: 2 })), seeded(3));
  ok(await p.call("attack", { attacker: "Tomas", attack: "Greatsword", target: "Orc" }));
  ok(await p.call("attack", { attacker: "Tomas", attack: "Greatsword", target: "Orc" }));
  no(await p.call("attack", { attacker: "Tomas", attack: "Greatsword", target: "Orc" }), /made its 2 attacks/);
  const q = play(fight(), seeded(3));
  for (let i = 0; i < 3; i++) ok(await q.call("attack", { attacker: "Tomas", attack: "Greatsword", target: "Orc" }));
});

// finding 5: "A monster dies the instant it drops to 0 Hit Points"
const DOWN: [string, Record<string, unknown>][] = [
  ["turn", { actor: "Goblin" }],
  ["attack", { attacker: "Goblin", attack: "Scimitar", target: "Tomas" }],
  ["act", { who: "Goblin", action: "Dash" }],
  ["hide", { who: "Goblin" }],
  ["check", { who: "Goblin", ability: "dex" }],
  ["save", { targets: ["Tomas"], dc: 13, ability: "dex", source: "Nasty Spit", by: "Goblin", level: 1 }],
  ["damage", { targets: ["Tomas"], damage: [{ dice: "1d6", type: "fire" }], by: "Goblin", source: "Odd Flame", level: 1 }],
  ["save", { targets: ["Tomas"], dc: 13, source: "Fireball", by: "Goblin" }],
  ["effect", { caster: "Goblin", name: "Dodge" }],
  ["grapple", { attacker: "Goblin", target: "Tomas" }],
];
for (const [tool, input] of DOWN) test(`A monster at 0 HP that makes no death saves can't ${tool}`, async () => {
  const p = play(mine(fight(), "orc"), seeded(3));
  ok(await p.call("damage", { targets: ["Goblin"], damage: [{ dice: "300", type: "fire" }] }));
  assert.equal(c(p.m.scene, "goblin").hp, 0);
  const before = JSON.stringify(p.m.scene);
  no(await p.call(tool, input), /0 HP/);
  assert.equal(JSON.stringify(p.m.scene), before);
});

test("A creature at 0 HP that makes death saves still takes its turn", async () => {
  const p = play(mine(set(fight(), "pc", { hp: 0, deathSaves: { success: 0, fail: 0 }, conditions: ["Unconscious"] }), "orc"), seeded(3));
  const out = ok(await p.call("turn", { actor: "Tomas" }));
  assert.match(String(out.text), /death save is due/);
});
