// C30 (docs/plans/2026-12-14-c30-open-items.md), item 5: what Command's Halt and Confusion only said is enforced (Q180, Q129). SRD 5.2.1: Halt
// "On its turn, the target doesn't move and takes no action or Bonus Action"; Confusion "that target can't take Bonus Actions or Reactions", and
// on a d10 of 1 to 6 it takes no action that turn. Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC
// (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
import { test } from "node:test";
import assert from "node:assert/strict";
import { startTurn } from "../src/scene.ts";
import { fight, play, set, uses } from "./features-helpers.ts";
import type { Scene } from "../src/types.ts";

const ok = (out: Record<string, unknown>) => { assert.equal(out.error, undefined, String(out.error)); return out; };

/** the fight, the Orc with something of every kind to spend, and a die the test sets (d10 face; on a d20 it is 2n - 1) */
const table = (orc: Record<string, unknown> = {}) => {
  const s: Scene = { ...fight(), order: ["pc", "orc", "goblin"], round: 1 };
  set(s, "pc", { spellDc: 30, level: 11 });
  set(s, "orc", { level: 9, prof: 4, spellDc: 13, checks: { str: 3, dex: 3, con: 2 }, levels: { fighter: 9, bard: 3, monk: 4 }, traits: ["Cunning Action", "Uncanny Dodge", "Countercharm", "Cutting Words", "Shield", "Slow Fall"],
    uses: [uses("Second Wind", 3, 3), uses("Action Surge", 1, 1), uses("Bardic Inspiration", 3, 3), uses("Breath Weapon", 4, 4)], breath: "fire",
    attacks: [{ name: "Greataxe", toHit: 32, damage: [{ dice: "1d12", type: "slashing" }] }, { name: "Fire Bolt", toHit: 5, spell: true, ranged: true, damage: [{ dice: "1d10", type: "fire" }] }], ...orc });
  const die = { d10: 9 };
  const p = play(s, () => (die.d10 - 1) / 10 + 1e-9);
  return { ...p, die };
};

/** every way the Orc takes an action or a Bonus Action on its turn */
const ACTIONS: [string, unknown][] = [
  ["attack", { attacker: "Orc", attack: "Greataxe", target: "Tomas" }],
  ["attack", { attacker: "Orc", attack: "Fire Bolt", target: "Tomas" }],
  ["grapple", { attacker: "Orc", target: "Tomas" }],
  ["shove", { attacker: "Orc", target: "Tomas", prone: true }],
  ["save", { source: "Breath Weapon", by: "Orc", targets: ["Tomas"] }],
  ["act", { who: "Orc", action: "Dash" }],
  ["act", { who: "Orc", action: "Magic" }],
  ["act", { who: "Orc", action: "Ready" }],
  ["hide", { who: "Orc" }],
  ["effect", { caster: "Orc", name: "Dodge" }],
  ["effect", { caster: "Orc", name: "Bless", targets: ["Orc"] }],
  ["heal", { by: "Orc", targets: ["Orc"], spell: "Cure Wounds", mod: 3 }],
  ["damage", { source: "Magic Missile", by: "Orc", targets: ["Tomas", "Tomas", "Tomas"] }],
  ["check", { who: "Orc", ability: "str", dc: 12, ends: "Grappled" }],
];
const BONUS: [string, unknown][] = [
  ["hide", { who: "Orc", cunning: true }],
  ["act", { who: "Orc", action: "Dash", bonus: true }],
  ["heal", { by: "Orc", targets: ["Orc"], source: "Second Wind" }],
  ["heal", { by: "Orc", targets: ["Orc"], spell: "Healing Word", mod: 3 }],
  ["inspire", { bard: "Orc", target: "Goblin" }],
  ["attack", { attacker: "Orc", attack: "Greataxe", target: "Tomas", offhand: true }],
  ["effect", { caster: "Orc", name: "Shield of Faith", targets: ["Orc"] }],
];

/** each call refused by the effect, saving nothing */
const refused = async (p: ReturnType<typeof table>, calls: [string, unknown][], by: RegExp) => {
  for (const [tool, input] of calls) {
    const before = JSON.stringify(p.m.scene), out = await p.call(tool, input);
    assert.match(String(out.error), by, `${tool} ${JSON.stringify(input)}: ${out.error ?? out.text}`);
    assert.equal(JSON.stringify(p.m.scene), before, tool);
  }
};
/** each call allowed on a fresh copy of the scene */
const allowed = async (p: ReturnType<typeof table>, calls: [string, unknown][]) => {
  const keep = structuredClone(p.m.scene);
  for (const [tool, input] of calls) {
    p.m.scene = structuredClone(keep);
    const out = await p.call(tool, input);
    assert.equal(out.error, undefined, `${tool} ${JSON.stringify(input)}: ${out.error}`);
  }
  p.m.scene = keep;
};
const grappled = (p: ReturnType<typeof table>) => set(p.m.scene, "orc", { conditions: ["Grappled"] });

/** Command: Halt cast by Tomas on his turn, then the Orc's turn */
const halted = async () => {
  const p = table();
  ok(await p.call("turn", { actor: "Tomas" }));
  p.die.d10 = 1;
  ok(await p.call("save", { source: "Command", by: "Tomas", targets: ["Orc"], choice: "halt" }));
  p.die.d10 = 9;
  return p;
};

test("without an effect, every one of these is taken (so a refusal below is the effect's)", async () => {
  const p = table();
  ok(await p.call("turn", { actor: "Orc", skip: true }));
  grappled(p);
  await allowed(p, [...ACTIONS, ...BONUS.filter(([, i]) => !(i as { offhand?: true }).offhand)]);
});

test("Halt: no action and no Bonus Action on its next turn, and only then", async () => {
  const p = await halted();
  // before its turn: nothing of a turn is barred yet, and Halt takes no Reaction
  ok(await p.call("attack", { attacker: "Orc", attack: "Greataxe", target: "Tomas", reaction: true }));
  ok(await p.call("turn", {}));
  grappled(p);
  await refused(p, ACTIONS, /Orc can't take an action \(Command \(Halt\)\).*Nothing was done\./);
  await refused(p, BONUS.filter(([, i]) => !(i as { offhand?: true }).offhand), /Orc can't take a Bonus Action \(Command \(Halt\)\).*Nothing was done\./);
  await refused(p, [["attack", { attacker: "Orc", attack: "Greataxe", target: "Tomas", extraAction: true }], ["act", { who: "Orc", action: "Dash", extraAction: true }]], /Command \(Halt\)/);
  ok(await p.call("turn", {}));
  ok(await p.call("turn", { actor: "Tomas" }));
  ok(await p.call("turn", {}));
  await allowed(p, [["attack", { attacker: "Orc", attack: "Greataxe", target: "Tomas" }]]);
});

test("Halt is lifted by ending it, and an untracked action is no turn of its", async () => {
  const p = await halted();
  ok(await p.call("turn", {}));
  ok(await p.call("end", { who: "Orc", what: "Command (Halt)" }));
  await allowed(p, [["attack", { attacker: "Orc", attack: "Greataxe", target: "Tomas" }], ["heal", { by: "Orc", targets: ["Orc"], source: "Second Wind" }]]);
  const q = table();
  ok(await q.call("save", { source: "Command", by: "Tomas", targets: ["Orc"], choice: "halt" }));
  delete q.m.scene.turn;
  await allowed(q, [["attack", { attacker: "Orc", attack: "Greataxe", target: "Tomas" }]]);
});

/** Confusion cast by Tomas (concentrating) on the Orc before any turn is tracked */
const confused = async (orc: Record<string, unknown> = {}) => {
  const p = table(orc);
  p.die.d10 = 1;
  ok(await p.call("save", { source: "Confusion", by: "Tomas", targets: ["Orc"] }));
  p.die.d10 = 9;
  delete p.m.scene.turn;
  return p;
};
const REACTION = /Confusion/;

test("Confusion: no Bonus Action for as long as it lasts, tracked or not", async () => {
  const p = await confused();
  await refused(p, BONUS.slice(0, 5), /Orc can't take a Bonus Action \(Confusion\)/);
  ok(await p.call("turn", { actor: "Orc", skip: true }));
  await refused(p, BONUS.slice(0, 5), /Orc can't take a Bonus Action \(Confusion\)/);
});

test("Confusion: no Reaction for as long as it lasts, by any way there is one", async () => {
  const p = await confused();
  ok(await p.call("turn", { actor: "Tomas" }));
  await refused(p, [
    ["attack", { attacker: "Orc", attack: "Greataxe", target: "Tomas", reaction: true }],
    ["act", { who: "Orc", action: "Reaction", feature: "Uncanny Dodge" }],
    ["save", { source: "Hellish Rebuke", by: "Orc", targets: ["Tomas"] }],
    ["save", { targets: ["Goblin"], ability: "wis", dc: 12, conditions: ["Charmed"], countercharm: "Orc" }],
    ["attack", { attacker: "Tomas", attack: "Greatsword", target: "Goblin", cuttingWords: "Orc" }],
    ["damage", { source: "Magic Missile", by: "Tomas", targets: ["Orc", "Orc", "Orc"], shield: ["Orc"] }],
    ["damage", { fall: 30, targets: ["Orc"], slowFall: ["Orc"] }],
  ], REACTION);
  // its hit is not held for a reaction it can't take, and a held one can't be answered
  const hit = ok(await p.call("attack", { attacker: "Tomas", attack: "Greatsword", target: "Orc" }));
  assert.equal(p.m.scene.pending, undefined, String(hit.text));
  const q = await confused();
  ok(await q.call("turn", { actor: "Tomas" }));
  ok(await q.call("attack", { attacker: "Tomas", attack: "Greatsword", target: "Orc", hold: true }));
  await refused(q, [["react", { reaction: "Uncanny Dodge" }]], REACTION);
});

test("Confusion: a spell readied before it can't be released, and Storm's Thunder stays unused", async () => {
  const p = table({ traits: ["Storm's Thunder"], uses: [uses("Giant Ancestry", 2, 2)], level: 9 });
  ok(await p.call("turn", { actor: "Orc", skip: true }));
  ok(await p.call("act", { who: "Orc", action: "Ready", spell: "Fire Bolt" }));
  p.die.d10 = 1;
  ok(await p.call("save", { source: "Confusion", by: "Tomas", targets: ["Orc"], free: true }));
  ok(await p.call("turn", { actor: "Goblin" }));
  await refused(p, [["attack", { attacker: "Orc", attack: "Fire Bolt", target: "Tomas" }], ["damage", { source: "Storm's Thunder", by: "Orc", targets: ["Tomas"] }]], REACTION);
});

test("Confusion: a d10 of 1 to 6 takes the turn's action, 7 to 10 leaves it, and each turn's roll replaces the last", async () => {
  for (const d10 of [1, 6]) {
    const p = await confused();
    p.die.d10 = d10;
    ok(await p.call("turn", { actor: "Orc", skip: true }));
    grappled(p);
    await refused(p, ACTIONS, /Orc can't take an action \(Confusion\)/);
  }
  const p = await confused({ attacksPerAction: 2 });
  p.die.d10 = 3;
  ok(await p.call("turn", { actor: "Orc", skip: true }));
  await refused(p, [ACTIONS[0]!], /Confusion/);
  ok(await p.call("turn", {}));
  ok(await p.call("turn", {}));
  p.die.d10 = 9;
  ok(await p.call("turn", {}));
  // Confusion is not Slow: its Multiattack's two attacks are both there
  ok(await p.call("attack", { attacker: "Orc", attack: "Greataxe", target: "Tomas" }));
  ok(await p.call("attack", { attacker: "Orc", attack: "Greataxe", target: "Tomas" }));
});

test("Confusion: the last turn's d10 is over when the app starts a turn (startTurn), which rolls none", async () => {
  const p = await confused();
  p.die.d10 = 3;
  ok(await p.call("turn", { actor: "Orc", skip: true }));
  p.m.scene = startTurn(p.m.scene, "orc");
  await refused(p, BONUS.slice(0, 5), /Orc can't take a Bonus Action \(Confusion\)/);
  ok(await p.call("act", { who: "Orc", action: "Dash" }));
});

test("Confusion lifts with its save and with the caster's concentration", async () => {
  const p = await confused();
  p.die.d10 = 3;
  ok(await p.call("turn", { actor: "Orc", skip: true }));
  ok(await p.call("end", { who: "Tomas" }));
  await allowed(p, [ACTIONS[0]!, BONUS[2]!]);
  const q = await confused();
  set(q.m.scene, "orc", { saves: { wis: 40 } });
  q.die.d10 = 3;
  ok(await q.call("turn", { actor: "Orc", skip: true }));
  const out = ok(await q.call("turn", {}));
  assert.match(String(out.text), /Confusion ends on Orc/);
  assert.equal(q.m.scene.lasting?.some((l) => l.name === "Confusion") ?? false, false);
  ok(await q.call("attack", { attacker: "Orc", attack: "Greataxe", target: "Tomas", reaction: true }));
});

test("Halt: a Breath Weapon with no uses listed, a stat block's listed damage action and a Multiattack swap are actions too", async () => {
  const p = table({ uses: [], actions: [{ name: "Trample", damage: [{ dice: "2d6", type: "bludgeoning" }] }], recharge: [{ name: "Trample", min: 5 }, { name: "Roar", min: 5, replaces: true }], attacksPerAction: 2 });
  ok(await p.call("turn", { actor: "Tomas" }));
  p.die.d10 = 1;
  ok(await p.call("save", { source: "Command", by: "Tomas", targets: ["Orc"], choice: "halt" }));
  p.die.d10 = 9;
  ok(await p.call("turn", {}));
  await refused(p, [
    ["save", { source: "Breath Weapon", by: "Orc", targets: ["Tomas"] }],
    ["damage", { source: "Trample", by: "Orc", targets: ["Tomas"] }],
    ["save", { source: "Roar", by: "Orc", targets: ["Tomas"], ability: "wis", dc: 12 }],
  ], /Command \(Halt\)/);
});
