// Class features that change a roll or an attack (docs/plans/2026-12-03-c16-features.md), through dndTools with the schema parsed first. Rules paraphrased
// from the System Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0
// (https://creativecommons.org/licenses/by/4.0/legalcode).
import { test } from "node:test";
import assert from "node:assert/strict";
import { faces } from "./helpers.ts";
import { c, fight, mine, play, set, uses } from "./features-helpers.ts";

const swing = { attacker: "Tomas", attack: "Greatsword", target: "Orc" };
const dice = (out: Record<string, unknown>) => (out.d20 as number[]).length;

test("Brutal Strike gives up Reckless Attack's Advantage for 1d10 and an effect; two at 17; Sundering and Staggering follow", async () => {
  const brute = (level = 13) => mine(set(fight(), "pc", { level, traits: ["Brutal Strike", "Improved Brutal Strike", "Reckless Attack"], attacksPerAction: 2 }));
  assert.match(String((await play(brute()).call("attack", { ...swing, brutal: ["hamstring"] })).error), /Reckless/);
  const p = play(brute(), faces([15, 20], [4, 6], [4, 6], [7, 10], [10, 20], [4, 12]));
  await p.call("effect", { caster: "Tomas", name: "Reckless Attack" });
  const out = await p.call("attack", { ...swing, brutal: ["sundering"] });
  assert.equal(out.error, undefined);
  assert.equal(dice(out), 1, "no Advantage");
  assert.equal(c(p.m.scene, "orc").hp, 200 - (4 + 4 + 3 + 7));
  assert.match(String((await p.call("attack", { ...swing, brutal: ["forceful"] })).error), /once/i);
  const other = await p.call("attack", { attacker: "Goblin", attack: "Scimitar", target: "Orc", reaction: true });
  assert.equal(other.total, 10 + 4 + 5, "Sundering Blow's +5");
  const two = play(brute());
  await two.call("effect", { caster: "Tomas", name: "Reckless Attack" });
  assert.ok((await two.call("attack", { ...swing, brutal: ["forceful", "staggering"] })).error, "two need level 17");
  const stagger = play(brute(17));
  await stagger.call("effect", { caster: "Tomas", name: "Reckless Attack" });
  assert.equal((await stagger.call("attack", { ...swing, brutal: ["staggering", "forceful"] })).error, undefined);
  const first = await stagger.call("save", { targets: ["Orc"], ability: "wis", dc: 10 });
  assert.equal((first.saves as { d20: number[] }[])[0]!.d20.length, 2);
  const next = await stagger.call("save", { targets: ["Orc"], ability: "wis", dc: 10 });
  assert.equal((next.saves as { d20: number[] }[])[0]!.d20.length, 1, "only the next one");
});

test("Persistent Rage needs no extending and ends only when Unconscious", async () => {
  const p = play(mine(set(fight(), "pc", { level: 15, traits: ["Persistent Rage"], uses: [uses("Rage", 3, 5)] })));
  assert.equal((await p.call("effect", { caster: "Tomas", name: "Rage", level: 15 })).error, undefined);
  for (let i = 0; i < 2; i++) { await p.call("turn", { actor: "orc" }); await p.call("turn", { actor: "pc" }); }
  assert.ok(p.m.scene.lasting?.some((l) => l.name === "Rage"));
  await p.call("condition", { who: "Tomas", add: ["Stunned"] });
  assert.ok(p.m.scene.lasting?.some((l) => l.name === "Rage"), "Incapacitated alone doesn't end it");
  await p.call("condition", { who: "Tomas", add: ["Unconscious"] });
  assert.ok(!p.m.scene.lasting?.some((l) => l.name === "Rage"));
});

test("Tactical Mind, Peerless Skill and Dark One's Own Luck add a die to a failed roll", async () => {
  const tm = (die: number) => play(set(fight(), "pc", { traits: ["Tactical Mind"], uses: [uses("Second Wind", 2, 2)] }), faces([5, 20], [die, 10]));
  const won = tm(8), out = await won.call("check", { who: "Tomas", ability: "str", dc: 12, tacticalMind: true });
  assert.deepEqual([out.success, out.total, c(won.m.scene, "pc").uses![0]!.left], [true, 16, 1]);
  const lost = tm(1);
  assert.equal((await lost.call("check", { who: "Tomas", ability: "str", dc: 12, tacticalMind: true })).success, false);
  assert.equal(c(lost.m.scene, "pc").uses![0]!.left, 2, "kept");
  const skill = () => set(fight(), "pc", { level: 14, traits: ["Peerless Skill"], uses: [uses("Bardic Inspiration", 3, 3)] });
  const pc = play(skill(), faces([5, 20], [6, 10]));
  assert.equal((await pc.call("check", { who: "Tomas", ability: "str", dc: 12, peerless: true })).success, true);
  assert.equal(c(pc.m.scene, "pc").uses![0]!.left, 2);
  const hit = play(set(skill(), "orc", { ac: 48 }), faces([5, 20], [3, 10]));
  assert.equal((await hit.call("attack", { ...swing, peerless: true })).hit, false);
  assert.equal(c(hit.m.scene, "pc").uses![0]!.left, 3, "not expended on a failure");
  const fiend = play(set(fight(), "pc", { traits: ["Dark One's Own Luck"], uses: [uses("Dark One's Own Luck", 3, 3)] }), faces([5, 20], [9, 10]));
  const saved = await fiend.call("save", { targets: ["Tomas"], ability: "wis", dc: 14, darkLuck: ["Tomas"] });
  assert.equal((saved.saves as { saved: boolean }[])[0]!.saved, true);
  assert.equal(c(fiend.m.scene, "pc").uses![0]!.left, 2);
  assert.ok((await play(fight()).call("check", { who: "Tomas", ability: "str", dc: 12, darkLuck: true })).error, "no trait");
});

test("Cutting Words takes the Bard's die off an attack roll, its damage or a check, as its Reaction", async () => {
  const bard = () => mine(set(fight(), "goblin", { level: 5, traits: ["Cutting Words"], uses: [uses("Bardic Inspiration", 3, 3)] }), "orc");
  const blow = { attacker: "Orc", attack: "Greataxe", target: "Tomas", cuttingWords: "Goblin" };
  const p = play(set(bard(), "pc", { ac: 35 }), faces([5, 20], [8, 8]));
  const out = await p.call("attack", blow);
  assert.deepEqual([out.hit, out.total], [false, 29]);
  assert.deepEqual([c(p.m.scene, "goblin").reacted, c(p.m.scene, "goblin").uses![0]!.left], [true, 2]);
  const cut = play(set(bard(), "pc", { ac: 10 }), faces([5, 20], [9, 12], [4, 8]));
  await cut.call("attack", { ...blow, cutDamage: true });
  assert.equal(c(cut.m.scene, "pc").hp, 30 - 5);
  const miss = play(set(bard(), "pc", { ac: 48 }), faces([5, 20]));
  await miss.call("attack", blow);
  assert.equal(c(miss.m.scene, "goblin").uses![0]!.left, 3, "nothing to cut");
  const check = play(bard(), faces([15, 20], [7, 8]));
  assert.equal((await check.call("check", { who: "Orc", ability: "str", dc: 12, cuttingWords: "Goblin" })).success, false);
});

test("Countercharm and Disciplined Survivor reroll a failed save", async () => {
  const p = play(mine(set(fight(), "goblin", { traits: ["Countercharm"] })), faces([2, 20], [3, 20], [19, 20]));
  const out = await p.call("save", { targets: ["Orc"], ability: "wis", dc: 15, conditions: ["Charmed"], countercharm: "Goblin" });
  assert.equal((out.saves as { saved: boolean }[])[0]!.saved, true);
  assert.equal(c(p.m.scene, "goblin").reacted, true);
  assert.ok((await play(fight()).call("save", { targets: ["Orc"], ability: "wis", dc: 15, conditions: ["Charmed"], countercharm: "Goblin" })).error);
  const monk = play(set(fight(), "pc", { traits: ["Disciplined Survivor"], focus: { left: 3, max: 14 } }), faces([2, 20], [19, 20]));
  const again = await monk.call("save", { targets: ["Tomas"], ability: "wis", dc: 15, survivor: ["Tomas"] });
  assert.equal((again.saves as { saved: boolean }[])[0]!.saved, true);
  assert.equal(c(monk.m.scene, "pc").focus!.left, 2);
});

test("Studied Attacks, Precise Hunter and Steady Aim give Advantage; Remarkable Athlete on Initiative and Athletics", async () => {
  const study = play(mine(set(fight(), "pc", { traits: ["Studied Attacks"], attacksPerAction: 2 })), faces([1, 20], [5, 20], [6, 20], [4, 6], [4, 6]));
  await study.call("attack", swing);
  assert.equal(dice(await study.call("attack", swing)), 2);
  const hunt = mine(set(fight(), "pc", { traits: ["Precise Hunter"] }));
  hunt.marks = [{ spell: "Hunter's Mark", by: "pc", on: "orc", die: "1d6", type: "force" }];
  assert.equal(dice(await play(hunt).call("attack", swing)), 2);
  const aim = play(mine(set(fight(), "pc", { traits: ["Steady Aim"], attacksPerAction: 2 })));
  assert.equal((await aim.call("effect", { caster: "Tomas", name: "Steady Aim" })).error, undefined);
  assert.ok(aim.m.scene.turn!.bonus);
  assert.equal(dice(await aim.call("attack", swing)), 2);
  assert.equal(dice(await aim.call("attack", swing)), 1);
  assert.ok((await play(mine()).call("effect", { caster: "Tomas", name: "Steady Aim" })).error, "no trait");
  const athlete = () => set(fight(), "pc", { traits: ["Remarkable Athlete"] });
  assert.match(String((await play(athlete()).call("initiative", { who: ["Tomas"] })).text), /Remarkable Athlete/);
  assert.equal(dice(await play(athlete()).call("check", { who: "Tomas", ability: "str", skill: "Athletics" })), 2);
  assert.equal(dice(await play(athlete()).call("check", { who: "Tomas", ability: "str" })), 1);
});

test("Horde Breaker: one more attack with the same weapon on another creature, once a turn", async () => {
  const p = play(mine(set(fight(), "pc", { traits: ["Horde Breaker"], attacksPerAction: 1 })));
  await p.call("attack", swing);
  assert.ok((await p.call("attack", { ...swing, horde: true })).error, "the same creature");
  assert.ok((await p.call("attack", { ...swing, attack: "Dagger", target: "Goblin", horde: true })).error, "another weapon");
  assert.equal((await p.call("attack", { ...swing, target: "Goblin", horde: true })).error, undefined);
  assert.ok((await p.call("attack", { ...swing, target: "Goblin", horde: true })).error);
});

test("Innate Sorcery gives spell attacks Advantage; Sorcery Incarnate buys it and allows two Metamagic options", async () => {
  const sorcerer = (traits: string[]) => mine(set(fight(), "pc", { level: 7, traits, metamagic: ["Seeking", "Distant", "Quickened"], sorcery: { left: 7, max: 7 }, uses: [uses("Innate Sorcery", 0, 2)] }));
  const bolt = { attacker: "Tomas", attack: "Fire Bolt", target: "Orc" };
  assert.ok((await play(sorcerer([])).call("effect", { caster: "Tomas", name: "Innate Sorcery" })).error);
  const p = play(sorcerer(["Sorcery Incarnate"]));
  assert.equal((await p.call("effect", { caster: "Tomas", name: "Innate Sorcery" })).error, undefined);
  assert.equal(c(p.m.scene, "pc").sorcery!.left, 5);
  await p.call("turn", { actor: "orc" });
  await p.call("turn", { actor: "pc" }); // Quickened Spell takes the Bonus Action too
  const out = await p.call("attack", { ...bolt, metamagic: ["quickened", "distant"] });
  assert.equal(out.error, undefined);
  assert.equal(dice(out), 2);
  assert.ok((await play(sorcerer(["Sorcery Incarnate"])).call("attack", { ...bolt, metamagic: ["quickened", "distant"] })).error, "only while it runs");
});

test("Eldritch Smite spends a Pact slot: 1d8 + 1d8 a level Force, and Prone", async () => {
  const lock = () => mine(set(fight(), "pc", { traits: ["Eldritch Smite"], attacksPerAction: 2, slots: [{ level: 3, left: 2, max: 2, pact: true }] }));
  const p = play(lock(), faces([15, 20], [4, 6], [4, 6], [5, 8], [5, 8], [5, 8], [5, 8]));
  await p.call("attack", swing);
  const out = await p.call("smite", { caster: "Tomas", spell: "Eldritch Smite", level: 3 });
  assert.equal(out.error, undefined);
  assert.equal(c(p.m.scene, "orc").hp, 200 - 11 - 20);
  assert.ok(c(p.m.scene, "orc").conditions?.includes("Prone"));
  assert.equal(c(p.m.scene, "pc").slots![0]!.left, 1);
  assert.equal(p.m.scene.turn!.bonus, undefined);
  assert.match(String((await p.call("smite", { caster: "Tomas", spell: "Eldritch Smite", level: 3 })).error), /once/i);
});

test("Potent Cantrip: half damage on a missed spell attack and on a successful save", async () => {
  const evoker = () => set(fight(), "pc", { traits: ["Potent Cantrip"], level: 3 });
  const p = play(set(evoker(), "orc", { ac: 48 }), faces([5, 20], [8, 10]));
  await p.call("attack", { attacker: "Tomas", attack: "Fire Bolt", target: "Orc" });
  assert.equal(c(p.m.scene, "orc").hp, 196);
  const s = play(evoker(), faces([6, 6], [19, 20]));
  await s.call("save", { targets: ["Orc"], dc: 10, by: "Tomas", source: "Acid Splash" });
  assert.equal(c(s.m.scene, "orc").hp, 197);
});
