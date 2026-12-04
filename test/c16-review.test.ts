// What C16's review found, each from its SRD 5.2.1 sentence, through dndTools with the schema parsed first. Rules paraphrased from the System Reference
// Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0
// (https://creativecommons.org/licenses/by/4.0/legalcode).
import { test } from "node:test";
import assert from "node:assert/strict";
import { faces } from "./helpers.ts";
import { c, fight, mine, play, set, uses } from "./features-helpers.ts";

const dice = (out: Record<string, unknown>) => (out.d20 as number[]).length;
const turns = async (p: ReturnType<typeof play>, ...actors: string[]) => { for (const actor of actors) await p.call("turn", { actor }); };
const bolt = { attacker: "Tomas", attack: "Fire Bolt", target: "Orc" };

test("Persistent Rage keeps Relentless Rage", async () => {
  const p = play(mine(set(fight(), "pc", { level: 15, hp: 5, traits: ["Persistent Rage", "Relentless Rage"], uses: [uses("Rage", 3, 5)] })), faces([19, 20]));
  await p.call("effect", { caster: "Tomas", name: "Rage", level: 15 });
  await p.call("damage", { targets: ["Tomas"], damage: [{ dice: "20", type: "psychic" }] });
  assert.equal(c(p.m.scene, "pc").hp, 30);
});

test("Innate Sorcery needs the feature, and activating it again spends again", async () => {
  const innate = { caster: "Tomas", name: "Innate Sorcery" };
  assert.ok((await play(mine()).call("effect", innate)).error, "no feature");
  const spent = play(mine(set(fight(), "pc", { uses: [uses("Innate Sorcery", 1, 2)] })));
  assert.equal((await spent.call("effect", innate)).error, undefined);
  await turns(spent, "orc", "pc");
  assert.ok((await spent.call("effect", innate)).error, "no use left");
  const more = play(mine(set(fight(), "pc", { traits: ["Innate Sorcery", "Sorcery Incarnate"], sorcery: { left: 7, max: 7 }, uses: [uses("Innate Sorcery", 1, 2)] })));
  await more.call("effect", innate);
  assert.equal(c(more.m.scene, "pc").sorcery!.left, 7);
  await turns(more, "orc", "pc");
  const again = await more.call("effect", innate);
  assert.equal(c(more.m.scene, "pc").sorcery!.left, 5);
  assert.match(String(again.text), /Sorcery Incarnate.*Advantage/s);
});

test("Steady Aim is the current turn's only", async () => {
  const rogue = () => set(fight(), "pc", { traits: ["Steady Aim"] });
  const p = play(mine(rogue()));
  assert.match(String((await p.call("effect", { caster: "Tomas", name: "Steady Aim" })).text), /Advantage/);
  await turns(p, "orc");
  assert.equal(dice(await p.call("attack", { attacker: "Tomas", attack: "Dagger", target: "Orc", reaction: true })), 1);
  assert.ok((await play(mine(rogue(), "orc")).call("effect", { caster: "Tomas", name: "Steady Aim" })).error, "not its turn");
});

test("Staggering Blow's Disadvantage waits for the next save; no Opportunity Attacks until the Barbarian's next turn", async () => {
  const barbarian = mine(set(fight(), "pc", { level: 13, traits: ["Brutal Strike", "Improved Brutal Strike", "Reckless Attack"] }));
  const p = play(barbarian);
  await p.call("effect", { caster: "Tomas", name: "Reckless Attack" });
  assert.equal((await p.call("attack", { attacker: "Tomas", attack: "Greatsword", target: "Orc", brutal: ["staggering"] })).error, undefined);
  await turns(p, "goblin");
  assert.ok((await p.call("attack", { attacker: "Orc", attack: "Greataxe", target: "Goblin", reaction: true })).error, "no Opportunity Attacks");
  await turns(p, "pc", "orc");
  const save = await p.call("save", { targets: ["Orc"], ability: "wis", dc: 10 });
  assert.equal((save.saves as { d20: number[] }[])[0]!.d20.length, 2);
});

test("Potent Cantrip halves a miss that Shield makes, and a miss that kills says so", async () => {
  const evoker = () => set(fight(), "pc", { traits: ["Potent Cantrip"] });
  const held = play(evoker(), faces([2, 20], [4, 10], [4, 10])); // (C21) a level 9 caster's Fire Bolt is 2d10
  await held.call("attack", { ...bolt, hold: true });
  const out = await held.call("react", { reaction: "Shield", free: true });
  assert.deepEqual([out.error, out.hit, c(held.m.scene, "orc").hp], [undefined, false, 196]);
  const kill = play(set(evoker(), "orc", { ac: 48, hp: 2 }), faces([5, 20], [8, 10], [8, 10]));
  const miss = await kill.call("attack", bolt);
  assert.deepEqual([miss.hit, miss.hp, miss.dropped, (miss.damage as { dealt: number }).dealt > 0], [false, 0, true, true]);
});

test("Disciple of Life needs a spell slot", async () => {
  const p = play(set(set(fight(), "pc", { traits: ["Disciple of Life"] }), "orc", { hp: 1 }), faces([4, 8], [4, 8]));
  await p.call("heal", { targets: ["Orc"], spell: "Cure Wounds", by: "Tomas", level: 1, mod: 3, free: true });
  assert.equal(c(p.m.scene, "orc").hp, 1 + 11);
});

test("one Countercharm rerolls one failure, turns tracked or not", async () => {
  const p = play(set(fight(), "goblin", { traits: ["Countercharm"] }), faces([2, 20], [3, 20], [19, 20], [2, 20]));
  const out = await p.call("save", { targets: ["Orc", "Tomas"], ability: "wis", dc: 15, conditions: ["Charmed"], countercharm: "Goblin" });
  assert.deepEqual((out.saves as { saved: boolean }[]).map((x) => x.saved), [true, false]);
});

test("Horde Breaker: a weapon, on a creature no attack roll has targeted this turn", async () => {
  const s = set(fight(), "pc", { traits: ["Horde Breaker"], attacksPerAction: 3, uses: [uses("Action Surge", 1, 1)] });
  c(s, "pc").attacks!.push({ name: "Unarmed Strike", toHit: 5, damage: [{ dice: "4", type: "bludgeoning" }] });
  const p = play(mine(s));
  await p.call("attack", { attacker: "Tomas", attack: "Dagger", target: "Orc" });
  assert.equal((await p.call("attack", { attacker: "Tomas", attack: "Fire Bolt", target: "Goblin", extraAction: true })).error, undefined);
  assert.ok((await p.call("attack", { attacker: "Tomas", attack: "Dagger", target: "Goblin", horde: true })).error, "the Fire Bolt targeted it");
  const fist = play(mine(structuredClone(s)));
  await fist.call("attack", { attacker: "Tomas", attack: "Unarmed Strike", target: "Orc" });
  assert.ok((await fist.call("attack", { attacker: "Tomas", attack: "Unarmed Strike", target: "Goblin", horde: true })).error, "no weapon");
});

test("Cutting Words on damage takes Sneak Attack's dice too", async () => {
  const s = set(set(fight(), "pc", { sneak: "3d6" }), "goblin", { level: 15, traits: ["Cutting Words"] });
  const p = play(mine(s), faces([10, 20], [11, 20], [4, 4], [12, 12], [6, 6], [6, 6], [6, 6]));
  const out = await p.call("attack", { attacker: "Tomas", attack: "Dagger", target: "Orc", mode: "advantage", cuttingWords: "Goblin", cutDamage: true });
  assert.equal(c(p.m.scene, "orc").hp, 200 - (7 + 18 - 12));
  assert.doesNotMatch(String(out.text), /\(\)/);
});

test("Steady Aim in untracked play starts the Rogue's turn; Disciple of Life needs a slot spent, not the spell's own uses", async () => {
  const p = play(set(fight(), "pc", { traits: ["Steady Aim"] }));
  await p.call("attack", { attacker: "Orc", attack: "Greataxe", target: "Goblin" });
  const aim = await p.call("effect", { caster: "Tomas", name: "Steady Aim" });
  assert.equal(aim.error, undefined);
  assert.match(String(aim.text), /this turn only/);
  assert.equal(dice(await p.call("attack", { attacker: "Tomas", attack: "Dagger", target: "Orc" })), 2);
  const own = play(set(set(fight(), "pc", { traits: ["Disciple of Life"], uses: [uses("Cure Wounds", 1, 1)] }), "orc", { hp: 1 }), faces([4, 8], [4, 8]));
  await own.call("heal", { targets: ["Orc"], spell: "Cure Wounds", by: "Tomas", level: 1, mod: 3 });
  assert.equal(c(own.m.scene, "orc").hp, 1 + 11);
});
