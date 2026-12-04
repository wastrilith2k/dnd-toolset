// C23b (docs/plans/2026-12-04-c23b-generic-features.md): the checks whose ability, skill and DC the rules fix (binding gear, the Influence
// action), and the actions that roll one (Search, Study, Fast Hands). Through dndTools with the schema parsed. Rules paraphrased from the
// System Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0
// (https://creativecommons.org/licenses/by/4.0/legalcode).
import { test } from "node:test";
import assert from "node:assert/strict";
import { seeded } from "../src/dice.ts";
import { c, fight, mine, play, set } from "./features-helpers.ts";

const ok = (out: Record<string, unknown>) => { assert.equal(out.error, undefined, String(out.error)); return out; };
const no = (out: Record<string, unknown>, re: RegExp) => assert.match(String(out.error), re);

// "use Manacles to bind an unwilling Small or Medium creature within 5 feet of yourself that has the Grappled, Incapacitated, or Restrained
// condition if you succeed on a DC 13 Dexterity (Sleight of Hand) check. While bound, a creature has Disadvantage on attack rolls ...
// Escaping the Manacles requires a successful DC 20 Dexterity (Sleight of Hand) check as an action."
test("Manacles: the bind's precondition, check and DC are the tool's; bound, attack rolls have Disadvantage until it gets out", async () => {
  const p = play(set(fight(), "pc", { skills: { "Sleight of Hand": 30 } }), seeded(3));
  no(await p.call("check", { who: "Tomas", gear: "Manacles: bind", bound: "Goblin" }), /Grappled, Incapacitated or Restrained/);
  ok(await p.call("condition", { who: "Goblin", add: ["Grappled"], by: "Tomas", escape: 15 }));
  no(await p.call("check", { who: "Tomas", gear: "Manacles: bind", bound: "Goblin", dc: 5 }), /DC 13/);
  no(await p.call("check", { who: "Tomas", gear: "Manacles: bind", bound: "Goblin", ability: "str" }), /Dexterity \(Sleight of Hand\)/);
  const bind = ok(await p.call("check", { who: "Tomas", gear: "Manacles: bind", bound: "Goblin" }));
  assert.deepEqual([bind.ability, bind.skill, bind.dc, bind.success], ["dex", "Sleight of Hand", 13, true]);
  assert.equal(p.m.scene.lasting!.find((l) => l.name === "Manacles")!.mods!.own, "disadvantage");
  assert.match(String(ok(await p.call("attack", { attacker: "Goblin", attack: "Scimitar", target: "Tomas" })).text), /Manacles: Disadvantage/);
  const out = ok(await p.call("check", { who: "Goblin", gear: "Manacles: escape" }));
  assert.deepEqual([out.ability, out.skill, out.dc], ["dex", "Sleight of Hand", 20]);
  set(p.m.scene, "goblin", { skills: { Athletics: 40 } });
  const burst = ok(await p.call("check", { who: "Goblin", gear: "Manacles: burst" }));
  assert.deepEqual([burst.ability, burst.skill, burst.dc, burst.success], ["str", "Athletics", 25, true]);
  assert.equal(p.m.scene.lasting?.some((l) => l.name === "Manacles") ?? false, false);
  no(await play(set(fight(), "goblin", { size: "Large", conditions: ["Restrained"] }), seeded(3)).call("check", { who: "Tomas", gear: "Manacles: bind", bound: "Goblin" }), /Small or Medium/);
});

// Chain: "DC 13 Strength (Athletics) check ... Escaping the Chain requires ... DC 18 Dexterity (Acrobatics)"; Rope: "DC 15 Dexterity
// (Acrobatics)", "burst with a successful DC 20 Strength (Athletics) check"; Lock: "DC 15 Dexterity (Sleight of Hand)"; Hunting Trap: "DC 13
// Strength (Athletics) check, freeing itself"
test("Chain, Rope, Lock and Hunting Trap checks carry their own ability, skill and DC", async () => {
  const p = play(fight(), seeded(3));
  const dcs = async (gear: string) => { const o = ok(await p.call("check", { who: "Tomas", gear })); return [o.ability, o.skill, o.dc]; };
  assert.deepEqual(await dcs("Chain: escape"), ["dex", "Acrobatics", 18]);
  assert.deepEqual(await dcs("Chain: burst"), ["str", "Athletics", 20]);
  assert.deepEqual(await dcs("Rope: escape"), ["dex", "Acrobatics", 15]);
  assert.deepEqual(await dcs("Rope: burst"), ["str", "Athletics", 20]);
  assert.deepEqual(await dcs("Lock: pick"), ["dex", "Sleight of Hand", 15]);
  assert.deepEqual(await dcs("Hunting Trap: free"), ["str", "Athletics", 13]);
  no(await p.call("check", { who: "Tomas", gear: "Chain: bind" }), /bound/);
  no(await p.call("check", { who: "Tomas" }), /ability/);
});

// "a default DC equal to 15 or the monster's Intelligence score, whichever is higher"; "You have Advantage on an ability check to influence
// a Friendly creature"; "Disadvantage ... a Hostile creature"; "The charmer has Advantage on any ability check to interact with you socially."
test("Influence: the DC from the creature's Intelligence score, the attitude's Advantage or Disadvantage, the charmer's Advantage", async () => {
  const p = play(set(fight(), "orc", { scores: { int: 7 } }), seeded(3));
  const a = ok(await p.call("check", { who: "Tomas", skill: "Persuasion", influence: "Orc", attitude: "friendly" }));
  assert.deepEqual([a.ability, a.dc], ["cha", 15]);
  assert.match(String(a.text), /Friendly: Advantage/);
  assert.match(String(ok(await p.call("check", { who: "Tomas", skill: "Intimidation", influence: "Orc", attitude: "hostile" })).text), /Hostile: Disadvantage/);
  no(await p.call("check", { who: "Tomas", skill: "Athletics", influence: "Orc", attitude: "indifferent" }), /Deception, Intimidation, Performance, Persuasion/);
  no(await p.call("check", { who: "Tomas", skill: "Persuasion", influence: "Orc", attitude: "indifferent", dc: 5 }), /DC 15/);
  no(await p.call("check", { who: "Tomas", skill: "Persuasion", influence: "Orc" }), /attitude/);
  set(p.m.scene, "orc", { scores: { int: 18 } });
  assert.equal(ok(await p.call("check", { who: "Tomas", skill: "Persuasion", influence: "Orc", attitude: "indifferent" })).dc, 18);
  ok(await p.call("condition", { who: "Orc", add: ["Charmed"], by: "Tomas" }));
  assert.match(String(ok(await p.call("check", { who: "Tomas", skill: "Animal Handling", influence: "Orc", attitude: "indifferent" })).text), /WIS \(Animal Handling\).*Charmed by Tomas: Advantage/);
});

// "Search: Make a Wisdom (Insight, Medicine, Perception, or Survival) check. Study: Make an Intelligence (Arcana, History, Investigation,
// Nature, or Religion) check."; Fast Hands: "As a Bonus Action ... Make a Dexterity (Sleight of Hand) check ... Take the Utilize action"
test("Search and Study roll their check with the action; Fast Hands takes Utilize or its Sleight of Hand check as a Bonus Action", async () => {
  const p = play(mine(set(fight(), "pc", { traits: ["Fast Hands"] })), seeded(3));
  no(await p.call("act", { who: "Tomas", action: "Search", skill: "Arcana" }), /Insight, Medicine, Perception/);
  const fast = ok(await p.call("act", { who: "Tomas", action: "Utilize", bonus: true, feature: "Fast Hands", skill: "Sleight of Hand" }));
  assert.match(String(fast.text), /DEX \(Sleight of Hand\) check/);
  assert.equal(p.m.scene.turn!.bonus, "Fast Hands");
  const look = ok(await p.call("act", { who: "Tomas", action: "Search", skill: "Perception" }));
  assert.match(String(look.text), /WIS \(Perception\) check: /);
  assert.equal(typeof look.total, "number");
  assert.equal(p.m.scene.turn!.acted, "Search");
  no(await p.call("act", { who: "Tomas", action: "Study", skill: "Arcana" }), /action/);
  const q = play(fight(), seeded(3));
  assert.match(String(ok(await q.call("act", { who: "Tomas", action: "Study", skill: "Arcana" })).text), /INT \(Arcana\) check/);
  no(await q.call("act", { who: "Tomas", action: "Dash", bonus: true, feature: "Fast Hands" }), /no "Fast Hands"/);
  no(await p.call("act", { who: "Tomas", action: "Dash", bonus: true, feature: "Fast Hands" }), /Utilize or Magic/);
});

// the rows C14 and C22 built, marked generic until now: run here so the coverage can say [run]
test("Help's Advantage is remembered by the tool; a Beast form's bite knocks Prone by itself", async () => {
  const p = play(mine(fight()), seeded(3));
  ok(await p.call("act", { who: "Tomas", action: "Help", target: "Orc" }));
  assert.match(String(ok(await p.call("attack", { attacker: "Goblin", attack: "Scimitar", target: "Orc", reaction: true })).text), /Help target: Advantage/);
  const q = play(set(fight(), "pc", { wild: { level: 8, left: 2 } }), seeded(3));
  ok(await q.call("wild_shape", { who: "Tomas", beast: "Wolf" }));
  ok(await q.call("attack", { attacker: "Tomas", attack: "Bite", target: "Goblin", d20: [15] }));
  assert.ok(c(q.m.scene, "goblin").conditions?.includes("Prone"));
});
