// C28 (docs/plans/2026-12-09-c28-srd-wrong.md), step 2: an attack off its creature's turn. SRD 5.2.1: "take a Reaction to make one melee attack
// with a weapon or an Unarmed Strike against that creature" (Opportunity Attacks); "When you Ready a spell, you cast it as normal ... but hold
// its energy, which you release with your Reaction". And (the model playtest, 2026-12-09) an attack on another creature's tracked turn that
// says neither reaction nor legendaryAction was taken as that creature's Reaction: refused now. Rules paraphrased from the System Reference
// Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
import { test } from "node:test";
import assert from "node:assert/strict";
import { faces } from "./helpers.ts";
import { c, fight, mine, play, set } from "./features-helpers.ts";
import type { Scene } from "../src/types.ts";

const LONGBOW = { name: "Longbow", toHit: 5, ranged: true, damage: [{ dice: "1d8+3", type: "piercing" }] };
/** the Orc's tracked turn; Tomas has a Longbow too and a level 1 slot */
const orcs = (s: Scene = fight()) => mine(set(s, "pc", { attacks: [...c(s, "pc").attacks!, LONGBOW], slots: [{ level: 1, left: 1, max: 1 }] }), "orc");
const at = (attack: string, more: object = {}) => ({ attacker: "Tomas", attack, target: "Orc", ...more });
const ok = (out: Record<string, unknown>) => { assert.equal(out.error, undefined, String(out.error)); return out; };

test("an attack on another creature's tracked turn with neither reaction nor legendaryAction is refused: whose turn it is, and to call turn", async () => {
  const p = play(orcs(), faces());
  const out = await p.call("attack", at("Greatsword"));
  assert.match(String(out.error), /It's not Tomas's turn \(it is Orc's\)/);
  assert.match(String(out.error), /reaction: true/);
  assert.match(String(out.error), /call turn/);
  assert.equal(c(p.m.scene, "pc").reacted, undefined, "nothing spent");
  assert.equal(c(p.m.scene, "orc").hp, 200);
});

test("an Opportunity Attack is one melee attack with a weapon or an Unarmed Strike: a spell attack or a ranged attack off-turn is refused", async () => {
  const p = play(orcs(), faces([15, 20], [3, 6], [3, 6]));
  assert.match(String((await p.call("attack", at("Fire Bolt", { reaction: true }))).error), /melee attack with a weapon or an Unarmed Strike/);
  assert.match(String((await p.call("attack", at("Longbow", { reaction: true }))).error), /melee attack with a weapon or an Unarmed Strike/);
  assert.equal(c(p.m.scene, "pc").reacted, undefined);
  ok(await p.call("attack", at("Greatsword", { reaction: true })));
  assert.equal(c(p.m.scene, "pc").reacted, true);
});

test("off-turn: the attack readied (Ready) may be ranged; a spell attack readied with its spell is released; a bare Ready marker doesn't cast a spell", async () => {
  const bow = play(mine(orcs(fight()), "pc"), faces([15, 20], [3, 8]));
  ok(await bow.call("act", { who: "Tomas", action: "Ready" }));
  ok(await bow.call("turn", { actor: "Orc" }));
  ok(await bow.call("attack", at("Longbow", { reaction: true })));
  const bolt = play(mine(orcs(fight()), "pc"), faces([15, 20], [3, 10], [3, 10])); // level 9: two d10s
  ok(await bolt.call("act", { who: "Tomas", action: "Ready", spell: "Fire Bolt" }));
  ok(await bolt.call("turn", { actor: "Orc" }));
  ok(await bolt.call("attack", at("Fire Bolt", { reaction: true })));
  const marker = play(mine(orcs(fight()), "pc"), faces());
  ok(await marker.call("act", { who: "Tomas", action: "Ready" }));
  ok(await marker.call("turn", { actor: "Orc" }));
  assert.match(String((await marker.call("attack", at("Fire Bolt", { reaction: true }))).error), /act.*Ready.*spell/);
});

// (C28 review) free is a spell cast earlier that acts again (a Glyph, Symbol): it never let a weapon attack past the refusals, and its later
// spell attack isn't the caster's Reaction
test("off-turn with free: a Greatsword or a Longbow is still refused; a free spell attack passes and spends no Reaction", async () => {
  const p = play(orcs(), faces([15, 20], [3, 10], [3, 10]));
  assert.match(String((await p.call("attack", at("Greatsword", { free: true }))).error), /It's not Tomas's turn/);
  assert.match(String((await p.call("attack", at("Longbow", { free: true }))).error), /It's not Tomas's turn/);
  assert.match(String((await p.call("attack", at("Longbow", { free: true, reaction: true }))).error), /melee attack with a weapon or an Unarmed Strike/);
  assert.equal(c(p.m.scene, "pc").reacted, undefined);
  ok(await p.call("attack", at("Fire Bolt", { free: true })));
  assert.equal(c(p.m.scene, "pc").reacted, undefined, "a later spell isn't the caster's Reaction");
});

// (C28 review) a held beam spell's release was refused off its turn, so its slot was lost: a beam spell isn't readied, and the error says so
test("a beam spell (Scorching Ray, Eldritch Blast of two beams) can't be readied, and the off-turn refusal doesn't point at Ready for it", async () => {
  const p = play(mine(set(fight(), "pc", { spellMod: 3, slots: [{ level: 2, left: 1, max: 1 }] }), "pc"), faces());
  assert.match(String((await p.call("act", { who: "Tomas", action: "Ready", spell: "Scorching Ray", level: 2 })).error), /beam|ray/i);
  assert.match(String((await p.call("act", { who: "Tomas", action: "Ready", spell: "Eldritch Blast" })).error), /beam|ray/i);
  assert.deepEqual([c(p.m.scene, "pc").slots![0]!.left, c(p.m.scene, "pc").concentrating], [1, undefined]);
  ok(await p.call("turn", { actor: "Orc" }));
  const out = String((await p.call("attack", at("Eldritch Blast", { reaction: true }))).error);
  assert.match(out, /melee attack with a weapon/);
  assert.doesNotMatch(out, /Ready/);
});

test("off-turn: a legendary action may be a spell or ranged attack", async () => {
  const s = orcs();
  set(s, "goblin", { legendaryActions: 3, attacks: [LONGBOW, { name: "Fire Bolt", toHit: 5, spell: true, ranged: true, damage: [{ dice: "1d10", type: "fire" }] }] });
  const p = play(s, faces([15, 20], [3, 8], [15, 20], [3, 10]));
  ok(await p.call("attack", { attacker: "Goblin", attack: "Longbow", target: "Tomas", legendaryAction: true }));
  ok(await p.call("turn", { actor: "Tomas" }));
  ok(await p.call("attack", { attacker: "Goblin", attack: "Fire Bolt", target: "Tomas", legendaryAction: true }));
});
