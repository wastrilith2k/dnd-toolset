// C23b (docs/plans/2026-12-04-c23b-generic-features.md): the features a trait switches on with nothing typed: a hit's extra dice (Frenzy, Divine
// Strike, Primal Strike, Radiant Strikes, Lifedrinker), and the traits read where their rule applies. Through dndTools with the schema parsed.
// Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under
// CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
import { test } from "node:test";
import assert from "node:assert/strict";
import { seeded } from "../src/dice.ts";
import { c, fight, mine, play, set, uses } from "./features-helpers.ts";
import type { Combatant, Scene } from "../src/types.ts";

const ok = (out: Record<string, unknown>) => { assert.equal(out.error, undefined, String(out.error)); return out; };
const no = (out: Record<string, unknown>, re: RegExp) => assert.match(String(out.error), re);
const LOW = { str: -30, dex: -30, con: -30, int: -30, wis: -30, cha: -30 };
const pc = (more: Partial<Combatant>, s: Scene = fight()) => set(s, "pc", more);
const swing = (attack = "Greatsword", target = "Orc", more = {}) => ({ attacker: "Tomas", attack, target, d20: [15], ...more });

// "When you hit a target with an attack roll using a Melee weapon or an Unarmed Strike, the target takes an extra 1d8 Radiant damage."
// "Once on each of your turns when you hit a creature with an attack roll using a weapon ... an extra 1d8 Necrotic or Radiant damage (your choice)."
test("Radiant Strikes on every melee hit; Divine Strike once on each of its turns, 2d8 at Cleric level 14, the type chosen", async () => {
  const p = play(mine(pc({ traits: ["Radiant Strikes"], attacksPerAction: 2 })), seeded(3));
  assert.match(String(ok(await p.call("attack", swing())).text), /Radiant Strikes 1d8 = .+? radiant/);
  assert.match(String(ok(await p.call("attack", swing())).text), /Radiant Strikes 1d8/);
  assert.doesNotMatch(String(ok(await play(pc({ traits: ["Radiant Strikes"] }), seeded(3)).call("attack", swing("Fire Bolt"))).text), /Radiant Strikes/);
  const q = play(mine(pc({ traits: ["Divine Strike"], attacksPerAction: 2, levels: { cleric: 14 } })), seeded(3));
  no(await q.call("attack", swing("Greatsword", "Orc", { strikeType: "fire" })), /necrotic or radiant/);
  assert.match(String(ok(await q.call("attack", swing("Greatsword", "Orc", { strikeType: "necrotic" }))).text), /Divine Strike 2d8 = .+? necrotic/);
  assert.doesNotMatch(String(ok(await q.call("attack", swing())).text), /Divine Strike/);
  assert.match(String(ok(await play(mine(pc({ traits: ["Divine Strike"] })), seeded(3)).call("attack", swing())).text), /Divine Strike 1d8 = .+? radiant/);
});

// "an extra 1d8 Cold, Fire, Lightning, or Thunder damage (choose when you hit)"; "roll a number of d6s equal to your Rage Damage bonus"
test("Primal Strike by the trait; Frenzy needs Rage and Reckless Attack, and rolls the Rage Damage bonus in d6s", async () => {
  const p = play(mine(pc({ traits: ["Primal Strike"], levels: { druid: 15 } })), seeded(3));
  assert.match(String(ok(await p.call("attack", swing("Greatsword", "Orc", { strikeType: "thunder" }))).text), /Primal Strike 2d8 = .+? thunder/);
  const q = play(mine(pc({ traits: ["Frenzy", "Rage", "Reckless Attack"], attacksPerAction: 2 })), seeded(3));
  ok(await q.call("effect", { caster: "Tomas", name: "Rage" }));
  assert.doesNotMatch(String(ok(await q.call("attack", swing())).text), /Frenzy/);
  const r = play(mine(pc({ traits: ["Frenzy", "Rage", "Reckless Attack"], attacksPerAction: 2 })), seeded(3));
  ok(await r.call("effect", { caster: "Tomas", name: "Rage" }));
  ok(await r.call("effect", { caster: "Tomas", name: "Reckless Attack" }));
  assert.match(String(ok(await r.call("attack", swing("Greatsword", "Orc", { d20: [15, 15] }))).text), /Frenzy 3d6 = .+? slashing/);
  assert.doesNotMatch(String(ok(await r.call("attack", swing("Greatsword", "Orc", { d20: [15, 15] }))).text), /Frenzy/);
});

// "Once per turn when you hit a creature with your pact weapon, you can deal an extra 1d6 Necrotic, Psychic, or Radiant damage ... and you
// can expend one of your Hit Point Dice to roll it and regain a number of Hit Points equal to the roll plus your Constitution modifier"
test("Lifedrinker: 1d6 on a pact weapon's hit, then a Hit Point Die's healing through heal", async () => {
  const s = pc({ traits: ["Lifedrinker"], hp: 5, hitDice: [{ die: 10, left: 2, max: 9 }] });
  c(s, "pc").attacks![0]!.pact = true;
  const p = play(mine(s), seeded(3));
  no(await p.call("heal", { targets: ["Tomas"], source: "Lifedrinker", by: "Tomas" }), /hit/);
  assert.doesNotMatch(String(ok(await play(mine(s), seeded(3)).call("attack", swing("Dagger"))).text), /Lifedrinker/);
  assert.match(String(ok(await p.call("attack", swing("Greatsword", "Orc", { strikeType: "psychic" }))).text), /Lifedrinker 1d6 = .+? psychic/);
  no(await p.call("heal", { targets: ["Tomas"], source: "Lifedrinker", by: "Tomas", dice: "9d10" }), /dice/);
  assert.match(String(ok(await p.call("heal", { targets: ["Tomas"], source: "Lifedrinker", by: "Tomas" })).text), /1d10\+2/);
  assert.equal(c(p.m.scene, "pc").hitDice![0]!.left, 1);
  no(await p.call("heal", { targets: ["Tomas"], source: "Lifedrinker", by: "Tomas" }), /once/);
});

// "Multiattack Defense. When a creature hits you with an attack roll, that creature has Disadvantage on all other attack rolls against you this turn."
// "Escape the Horde. Opportunity Attacks have Disadvantage against you."
test("Multiattack Defense after a hit; Escape the Horde on an Opportunity Attack, not on a readied attack", async () => {
  const s = set(pc({ attacksPerAction: 2 }), "goblin", { traits: ["Multiattack Defense", "Escape the Horde"] });
  const p = play(mine(s), seeded(3));
  assert.doesNotMatch(String(ok(await p.call("attack", swing("Greatsword", "Goblin"))).text), /Multiattack Defense/);
  assert.match(String(ok(await p.call("attack", { attacker: "Tomas", attack: "Greatsword", target: "Goblin" })).text), /Multiattack Defense: Disadvantage/);
  assert.match(String(ok(await p.call("attack", { attacker: "Orc", attack: "Greataxe", target: "Goblin", reaction: true })).text), /Escape the Horde: Disadvantage/);
  const q = play(mine(s, "orc"), seeded(3));
  assert.match(String(ok(await q.call("act", { who: "Orc", action: "Ready" })).text), /readied/);
  ok(await q.call("turn", { actor: "Tomas" }));
  assert.doesNotMatch(String(ok(await q.call("attack", { attacker: "Orc", attack: "Greataxe", target: "Goblin", reaction: true })).text), /Escape the Horde/);
});

// "A creature that takes Piercing or Slashing damage from the poisoned weapon or ammunition takes an extra 1d4 Poison damage. Once applied,
// the poison retains potency for 1 minute or until its damage is dealt"
test("Basic Poison: a Bonus Action, then 1d4 Poison on the next piercing or slashing hit, once", async () => {
  const p = play(mine(pc({ attacksPerAction: 2 })), seeded(3));
  ok(await p.call("effect", { caster: "Tomas", name: "Basic Poison" }));
  assert.equal(p.m.scene.turn!.bonus, "Basic Poison");
  assert.match(String(ok(await p.call("attack", swing("Dagger"))).text), /Basic Poison 1d4 = .+? poison/);
  assert.doesNotMatch(String(ok(await p.call("attack", swing("Dagger"))).text), /Basic Poison/);
});

// "Gnomish Cunning. You have Advantage on Intelligence, Wisdom, and Charisma saving throws."; Antitoxin: "Advantage on saving throws to
// avoid or end the Poisoned condition for 1 hour"
test("Gnomish Cunning and Antitoxin give their Advantage by themselves", async () => {
  const p = play(set(fight(), "goblin", { traits: ["Gnomish Cunning"] }), seeded(3));
  assert.match(String(ok(await p.call("save", { targets: ["Goblin"], ability: "wis", dc: 12 })).text), /Gnomish Cunning: Advantage/);
  assert.doesNotMatch(String(ok(await p.call("save", { targets: ["Goblin"], ability: "dex", dc: 12 })).text), /Gnomish Cunning/);
  ok(await p.call("effect", { caster: "Orc", name: "Antitoxin" }));
  assert.match(String(ok(await p.call("save", { targets: ["Orc"], ability: "con", dc: 12, conditions: ["Poisoned"] })).text), /Antitoxin: Advantage/);
  assert.doesNotMatch(String(ok(await p.call("save", { targets: ["Orc"], ability: "con", dc: 12, conditions: ["Stunned"] })).text), /Antitoxin/);
});

// "When you are reduced to 0 Hit Points but not killed outright, you can drop to 1 Hit Point instead. Once you use this trait, you can't do
// so again until you finish a Long Rest."
test("Relentless Endurance: 1 HP instead of 0, once until a Long Rest", async () => {
  const p = play(pc({ traits: ["Relentless Endurance"], hp: 5, deathSaves: { success: 0, fail: 0 } }), seeded(3));
  assert.match(String(ok(await p.call("damage", { targets: ["Tomas"], damage: [{ dice: "8", type: "fire" }] })).text), /Relentless Endurance/);
  assert.equal(c(p.m.scene, "pc").hp, 1);
  ok(await p.call("damage", { targets: ["Tomas"], damage: [{ dice: "8", type: "fire" }] }));
  assert.equal(c(p.m.scene, "pc").hp, 0);
  ok(await p.call("heal", { targets: ["Tomas"], dice: "5" }));
  ok(await p.call("rest", { kind: "long", who: ["Tomas"] }));
  ok(await p.call("damage", { targets: ["Tomas"], damage: [{ dice: "29", type: "fire" }] }));
  ok(await p.call("damage", { targets: ["Tomas"], damage: [{ dice: "8", type: "fire" }] }));
  assert.equal(c(p.m.scene, "pc").hp, 1);
});

// "you can give yourself Heroic Inspiration whenever you start your turn without it"; "You gain Heroic Inspiration whenever you finish a Long Rest"
test("Heroic Warrior at a turn's start and Resourceful after a Long Rest give Heroic Inspiration", async () => {
  const p = play(pc({ traits: ["Heroic Warrior"] }), seeded(3));
  assert.match(String(ok(await p.call("turn", { actor: "Tomas" })).text), /Heroic Warrior/);
  assert.equal(c(p.m.scene, "pc").heroic, true);
  const q = play(pc({ traits: ["Resourceful"] }), seeded(3));
  assert.match(String(ok(await q.call("rest", { kind: "long", who: ["Tomas"] })).text), /Resourceful/);
  assert.equal(c(q.m.scene, "pc").heroic, true);
});

// "you can remove one of the following conditions from yourself at the end of each of your turns: Charmed, Frightened, or Poisoned"
test("Self-Restoration ends one of its three conditions a turn, even one a spell holds", async () => {
  const s = pc({ traits: ["Self-Restoration"], saves: LOW });
  const p = play(s, seeded(3));
  ok(await p.call("save", { targets: ["Tomas"], ability: "wis", dc: 15, conditions: ["Frightened", "Poisoned"], by: "Orc", source: "Dread", rounds: 10 }));
  ok(await p.call("turn", { actor: "Tomas" }));
  assert.match(String(ok(await p.call("end", { who: "Tomas", what: "Frightened" })).text), /Self-Restoration/);
  assert.deepEqual(c(p.m.scene, "pc").conditions, ["Poisoned"]);
  no(await p.call("end", { who: "Tomas", what: "Poisoned" }), /one .*turn|Dread/);
  const q = play(pc({ saves: LOW }), seeded(3));
  ok(await q.call("save", { targets: ["Tomas"], ability: "wis", dc: 15, conditions: ["Frightened"], by: "Orc", source: "Dread", rounds: 10 }));
  no(await q.call("end", { who: "Tomas", what: "Frightened" }), /Dread/);
});

// "Immediately after you cast a spell with a spell slot that restores Hit Points to one or more creatures other than yourself, you regain
// Hit Points equal to 2 plus the spell slot's level."
test("Blessed Healer heals the Cleric 2 + the slot's level; Smite of Protection gives Half Cover in the aura", async () => {
  const p = play(set(pc({ traits: ["Blessed Healer"], hp: 10, spellMod: 3, slots: [{ level: 2, left: 1, max: 1 }] }), "goblin", { hp: 1 }), seeded(3));
  assert.match(String(ok(await p.call("heal", { targets: ["Goblin"], spell: "Cure Wounds", by: "Tomas", level: 2 })).text), /Blessed Healer: Tomas regains 4 HP/);
  assert.equal(c(p.m.scene, "pc").hp, 14);
  const q = play(mine(pc({ traits: ["Smite of Protection", "Aura of Protection"], slots: [{ level: 1, left: 1, max: 1 }] })), seeded(3));
  ok(await q.call("effect", { caster: "Tomas", name: "Aura of Protection", targets: ["Tomas", "Goblin"] }));
  ok(await q.call("attack", swing()));
  assert.match(String(ok(await q.call("smite", { caster: "Tomas", spell: "Divine Smite", level: 1 })).text), /Smite of Protection/);
  assert.deepEqual(q.m.scene.lasting!.filter((l) => l.name === "Smite of Protection").map((l) => [l.on, l.mods?.ac]), [["pc", 2], ["goblin", 2]]);
});

// "choose a number of them equal to 1 plus the spell's level. The chosen creatures automatically succeed on their saving throws against
// the spell, and they take no damage if they would normally take half damage on a successful save."
test("Sculpt Spells: 1 + the spell's level creatures succeed and take nothing, for an Evocation spell", async () => {
  const s = pc({ traits: ["Sculpt Spells"], spellDc: 15 });
  const p = play(s, seeded(3));
  const out = ok(await p.call("save", { source: "Fireball", by: "Tomas", targets: ["Goblin", "Orc"], sculpt: ["Goblin"] }));
  assert.match(String(out.text), /Sculpt Spells/);
  assert.equal(c(p.m.scene, "goblin").hp, 200);
  assert.ok(c(p.m.scene, "orc").hp < 200);
  no(await p.call("save", { source: "Burning Hands", by: "Tomas", targets: ["Goblin", "Orc", "Tomas"], sculpt: ["Goblin", "Orc", "Tomas"] }), /up to 2/);
  no(await p.call("save", { source: "Inflict Wounds", by: "Tomas", targets: ["Goblin"], sculpt: ["Goblin"] }), /Evocation/);
  no(await play(pc({ spellDc: 15 }), seeded(3)).call("save", { source: "Fireball", by: "Tomas", targets: ["Goblin"], sculpt: ["Goblin"] }), /Sculpt Spells/);
});

// "You have Advantage on any ability check you make to end the Grappled condition."; "You have Immunity to the Charmed and Frightened
// conditions while your Rage is active. If you're Charmed or Frightened when you enter your Rage, the condition ends on you."
test("Powerful Build on the escape check; Mindless Rage with Rage; Aura of Courage and Devotion with the aura", async () => {
  const p = play(pc({ traits: ["Powerful Build"] }), seeded(3));
  ok(await p.call("condition", { who: "Tomas", add: ["Grappled"], by: "Orc", escape: 10 }));
  assert.match(String(ok(await p.call("check", { who: "Tomas", ability: "str", skill: "Athletics", ends: "Grappled" })).text), /Powerful Build: Advantage/);
  const q = play(pc({ traits: ["Mindless Rage", "Rage"], conditions: ["Frightened"] }), seeded(3));
  assert.match(String(ok(await q.call("effect", { caster: "Tomas", name: "Rage" })).text), /no longer Frightened/);
  assert.match(String(ok(await q.call("condition", { who: "Tomas", add: ["Charmed"] })).text), /immune/);
  const r = play(pc({ traits: ["Aura of Courage", "Aura of Devotion", "Aura of Protection"] }), seeded(3));
  ok(await r.call("effect", { caster: "Tomas", name: "Aura of Protection", targets: ["Tomas", "Goblin"] }));
  assert.match(String(ok(await r.call("condition", { who: "Goblin", add: ["Frightened", "Charmed"] })).text), /can't be Frightened \(immune\).*can't be Charmed \(immune\)/);
  const plain = play(pc({ traits: ["Aura of Protection"] }), seeded(3));
  ok(await plain.call("effect", { caster: "Tomas", name: "Aura of Protection", targets: ["Goblin"] }));
  assert.deepEqual(ok(await plain.call("condition", { who: "Goblin", add: ["Frightened"] })).added, ["Frightened"]);
});

test("a trait the new rules read is in TRAITS", async () => {
  const { TRAITS } = await import("../src/traits.ts");
  for (const t of ["Radiant Strikes", "Divine Strike", "Primal Strike", "Frenzy", "Lifedrinker", "Multiattack Defense", "Escape the Horde", "Gnomish Cunning", "Relentless Endurance", "Heroic Warrior",
    "Resourceful", "Self-Restoration", "Blessed Healer", "Smite of Protection", "Sculpt Spells", "Powerful Build", "Mindless Rage", "Aura of Courage", "Aura of Devotion", "Sunlight Sensitivity", "Fast Hands"])
    assert.ok((TRAITS as readonly string[]).includes(t), t);
});
