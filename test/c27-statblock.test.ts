// C27 (docs/plans/2026-12-06-c27-third-evaluation.md), step 4: the stat block shapes the mapping could not play, by data on the sheet.
// SRD 5.2.1: "Multiattack. The mummy makes two Rotting Fist attacks and uses Dreadful Glare."; "The kraken makes two Tentacle attacks and uses
// Fling, Lightning Strike, or Swallow."; "The rust monster makes one Bite attack and uses Antennae twice."; the Mage's "2/Day Each: Fireball
// (level 4 version)"; the Vampire's Bonus Action "Charm (Recharge 5-6). The vampire casts Charm Person".
import { test } from "node:test";
import assert from "node:assert/strict";
import { dndTools } from "../src/tools.ts";
import { auditScene } from "../src/audit.ts";
import { seeded } from "../src/dice.ts";
import type { Combatant, Scene } from "../src/types.ts";
import { memory } from "./helpers.ts";

type Out = { text?: string; error?: string };
const play = (s: Scene, seed = 3) => {
  const m = memory(s, seeded(seed)), tools = dndTools(() => m.session) as unknown as Record<string, { execute(i: unknown, c: unknown): Promise<Out> }>;
  return { m, call: (tool: string, input: unknown) => tools[tool]!.execute(input, undefined) };
};
const all = { str: 0, dex: 0, con: 0, int: 0, wis: 0, cha: 0 };
const bryn = (): Combatant => ({ id: "bryn", name: "Bryn", player: true, ac: 18, hp: 90, maxHp: 90, level: 9, levels: { fighter: 9 }, prof: 4, size: "Medium", type: "humanoid", saves: all, checks: all, slots: [],
  deathSaves: { success: 0, fail: 0 }, hitDice: [{ die: 10, left: 9, max: 9 }], indomitable: 1, uses: [{ name: "Second Wind", left: 3, max: 3 }, { name: "Action Surge", left: 1, max: 1 }],
  attacks: [{ name: "Longsword", toHit: 8, damage: [{ dice: "1d8+4", type: "slashing" }] }] });
const monster = (id: string, more: Partial<Combatant>): Combatant => ({ id, name: id, cr: 3, ac: 11, hp: 58, maxHp: 58, prof: 2, size: "Medium", type: "undead", saves: all, checks: all, slots: [], ...more });
const mummy = (more: Partial<Combatant> = {}) => monster("Mummy", { attacksPerAction: 2, also: ["Dreadful Glare"],
  attacks: [{ name: "Rotting Fist", toHit: 5, damage: [{ dice: "1d10+3", type: "bludgeoning" }, { dice: "3d6", type: "necrotic" }] }],
  actions: [{ name: "Dreadful Glare", ability: "wis", dc: 11, conditions: ["Frightened"], until: "end" }], ...more });
const fist = { attacker: "Mummy", attack: "Rotting Fist", target: "Bryn" }, glare = { source: "Dreadful Glare", by: "Mummy", targets: ["Bryn"] };

test("\"makes two Rotting Fist attacks and uses Dreadful Glare\": the Glare comes with the Multiattack, once a turn, before or after the fists", async () => {
  const scene = { combatants: [bryn(), mummy()] };
  assert.deepEqual(auditScene(scene), []);
  const { call, m } = play(scene);
  await call("turn", { actor: "Mummy" });
  assert.ok((await call("attack", fist)).text);
  assert.ok((await call("attack", fist)).text);
  const g = await call("save", glare);
  assert.match(g.text ?? g.error!, /Bryn WIS save/);
  assert.equal(m.scene.turn!.also, 1);
  assert.match((await call("save", glare)).error!, /Multiattack uses Dreadful Glare once/);
  assert.match((await call("attack", fist)).error!, /made its 2 attacks/);
  assert.match((await call("status", {})).text!, /Multiattack's Dreadful Glare/);
  // the next turn: the Glare first, then both fists; no other action with it
  await call("turn", { actor: "Bryn" });
  await call("turn", { actor: "Mummy" });
  assert.ok((await call("save", glare)).text);
  assert.match((await call("act", { who: "Mummy", action: "Dash" })).error!, /has taken its action this turn \(its Multiattack's Dreadful Glare\)/);
  assert.ok((await call("attack", fist)).text);
  assert.match((await call("attack", fist)).text!, /Attack 2 of 2/);
});

test("without also on the sheet the Glare is still the turn's action, and it is one when the turn's action was something else", async () => {
  const plain = play({ combatants: [bryn(), mummy({ also: undefined })] });
  await plain.call("turn", { actor: "Mummy" });
  await plain.call("attack", fist);
  assert.match((await plain.call("save", glare)).error!, /has taken its action this turn/);
  const { call } = play({ combatants: [bryn(), mummy()] });
  await call("turn", { actor: "Mummy" });
  assert.ok((await call("act", { who: "Mummy", action: "Dash" })).text);
  assert.match((await call("save", glare)).error!, /has taken its action this turn \(Dash\)/);
});

test("\"uses Fling, Lightning Strike, or Swallow\" is one of them a turn; \"uses Antennae twice\" is two", async () => {
  const act = (name: string) => ({ name, ability: "dex" as const, dc: 15, damage: [{ dice: "2d6", type: "lightning" }] });
  const kraken = monster("Kraken", { attacksPerAction: 2, also: ["Fling", "Lightning Strike", "Swallow"], actions: [act("Fling"), act("Lightning Strike"), act("Swallow")], attacks: [{ name: "Tentacle", toHit: 9, damage: [{ dice: "4d6", type: "bludgeoning" }] }] });
  const k = play({ combatants: [bryn(), kraken] });
  await k.call("turn", { actor: "Kraken" });
  assert.ok((await k.call("save", { source: "Lightning Strike", by: "Kraken", targets: ["Bryn"] })).text);
  assert.match((await k.call("save", { source: "Fling", by: "Kraken", targets: ["Bryn"] })).error!, /Fling or Lightning Strike or Swallow once/);
  assert.ok((await k.call("attack", { attacker: "Kraken", attack: "Tentacle", target: "Bryn" })).text);
  const rust = monster("Rust Monster", { also: ["Antennae"], alsoTimes: 2, actions: [act("Antennae")], attacks: [{ name: "Bite", toHit: 3, damage: [{ dice: "1d8+1", type: "piercing" }] }] });
  const r = play({ combatants: [bryn(), rust] });
  await r.call("turn", { actor: "Rust Monster" });
  const ant = { source: "Antennae", by: "Rust Monster", targets: ["Bryn"] };
  assert.ok((await r.call("attack", { attacker: "Rust Monster", attack: "Bite", target: "Bryn" })).text);
  assert.ok((await r.call("save", ant)).text);
  assert.ok((await r.call("save", ant)).text);
  assert.match((await r.call("save", ant)).error!, /2 times/);
});

test("\"uses Pummel or Spellcasting\": a spell cast with the Multiattack takes no Magic action, and its X/Day use is spent", async () => {
  const glabrezu = monster("Glabrezu", { attacksPerAction: 2, also: ["Pummel", "Spellcasting"], spellDc: 16, spellMod: 3, uses: [{ name: "Power Word Stun", left: 1, max: 1 }],
    attacks: [{ name: "Pincer", toHit: 9, damage: [{ dice: "2d10+5", type: "slashing" }] }] });
  const { call, m } = play({ combatants: [bryn(), glabrezu] });
  await call("turn", { actor: "Glabrezu" });
  await call("attack", { attacker: "Glabrezu", attack: "Pincer", target: "Bryn" });
  const stun = await call("effect", { caster: "Glabrezu", name: "Power Word Stun", targets: ["Bryn"] });
  assert.match(stun.text ?? stun.error!, /Power Word Stun: 0 of 1 left/);
  assert.deepEqual([m.scene.turn!.magic, m.scene.turn!.also], [undefined, 1]);
  assert.match((await call("attack", { attacker: "Glabrezu", attack: "Pincer", target: "Bryn" })).text!, /Attack 2 of 2/);
});

test("\"2/Day Each: Fireball (level 4 version)\": uses and versions together cast it at level 4 from its uses", async () => {
  const mage = monster("Mage", { type: "humanoid", spellDc: 14, spellMod: 3, spellAbility: "int", versions: { fireball: 4 }, uses: [{ name: "Fireball", left: 2, max: 2 }] });
  const scene = { combatants: [bryn(), mage] };
  assert.deepEqual(auditScene(scene), []);
  const { call, m } = play(scene);
  await call("turn", { actor: "Mage" });
  const out = await call("save", { source: "Fireball", by: "Mage", targets: ["Bryn"] });
  assert.match(out.text ?? out.error!, /Fireball: 9d6/);
  assert.match(out.text!, /Fireball: 1 of 2 left/);
  assert.equal(m.scene.combatants[1]!.uses![0]!.left, 1);
  // above its version there is no slot to pay with
  await call("turn", { actor: "Bryn" });
  await call("turn", { actor: "Mage" });
  assert.match((await call("save", { source: "Fireball", by: "Mage", targets: ["Bryn"], level: 5 })).error!, /no level 5 slot left for Fireball/);
});

test("the Vampire's Charm: a Recharge part that casts Charm Person as a Bonus Action, after its attacks", async () => {
  const vampire = monster("Vampire", { cr: 13, attacksPerAction: 2, spellDc: 17, spellMod: 4, spellAbility: "cha", recharge: [{ name: "Charm", min: 5, casts: ["Charm Person"], bonus: true }],
    attacks: [{ name: "Claw", toHit: 9, damage: [{ dice: "1d8+4", type: "slashing" }] }] });
  const scene = { combatants: [bryn(), vampire] };
  assert.deepEqual(auditScene(scene), []);
  const { call, m } = play(scene);
  await call("turn", { actor: "Vampire" });
  await call("attack", { attacker: "Vampire", attack: "Claw", target: "Bryn" });
  await call("attack", { attacker: "Vampire", attack: "Claw", target: "Bryn" });
  const charm = await call("save", { source: "Charm Person", by: "Vampire", targets: ["Bryn"] });
  assert.match(charm.text ?? charm.error!, /Bryn WIS save .* vs DC 17/);
  assert.match(charm.text!, /Charm \(Recharge 5-6\)/);
  assert.deepEqual([m.scene.turn!.bonus, m.scene.combatants[1]!.recharge![0]!.spent], ["Charm Person", true]);
  await call("turn", { actor: "Bryn" });
  m.scene.combatants[1]!.recharge![0]!.spent = true; // not recharged, whatever the d6 said
  m.scene.turn = { actor: "Vampire", tracked: true };
  assert.match((await call("save", { source: "Charm Person", by: "Vampire", targets: ["Bryn"] })).error!, /Charm hasn't recharged/);
  // a creature with no such entry casts it with the Magic action and a slot, as ever
  const plain = play({ combatants: [bryn(), monster("Vampire", { spellDc: 17, slots: [{ level: 1, left: 1, max: 1 }], attacks: vampire.attacks })] });
  await plain.call("turn", { actor: "Vampire" });
  await plain.call("attack", { attacker: "Vampire", attack: "Claw", target: "Bryn" });
  assert.match((await plain.call("save", { source: "Charm Person", by: "Vampire", targets: ["Bryn"] })).error!, /takes the Magic action too/);
});

test("auditScene names a mapping the tools would refuse or never reach", () => {
  const notes = (more: Partial<Combatant>) => auditScene({ combatants: [bryn(), mummy(more)] }).map((n) => `${n.field}: ${n.note}`).join(" | ");
  assert.match(notes({ also: ["Dreadful Glance"] }), /also: "Dreadful Glance" is nothing on its sheet/);
  assert.match(notes({ also: ["Rotting Fist"] }), /also: "Rotting Fist" is an attack/);
  assert.match(notes({ swaps: ["Vortex"] }), /swaps: "Vortex" is nothing on its sheet/);
  assert.match(notes({ versions: { fireball: 2 } }), /versions: Fireball is a level 3 spell/);
  assert.match(notes({ uses: [{ name: "Fireball", left: 1, max: 1, level: 2 }] }), /uses: Fireball is a level 3 spell/);
  assert.match(notes({ alsoTimes: 2, also: undefined }), /alsoTimes/);
  assert.match(notes({ recharge: [{ name: "Charm", min: 5, casts: ["Charm Persona"] }] }), /recharge: "Charm Persona" .* no SRD spell/);
  assert.equal(notes({ also: ["Dreadful Glare", "Spellcasting"], swaps: ["Fireball", "Rotting Fist"] }), "");
});
