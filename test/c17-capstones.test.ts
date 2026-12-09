// Class features of level 17 and higher, and Supreme Sneak (docs/plans/2026-12-03-c17-high-level.md), through dndTools with the schema parsed first.
// Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0
// (https://creativecommons.org/licenses/by/4.0/legalcode).
import { test } from "node:test";
import assert from "node:assert/strict";
import { faces } from "./helpers.ts";
import { c, fight, mine, play, set, uses } from "./features-helpers.ts";
import type { Scene } from "../src/types.ts";

const swing = { attacker: "Tomas", attack: "Greatsword", target: "Orc" };
const none = faces(); // any die rolled throws: how "not rolled" is shown
const saved = (out: Record<string, unknown>) => (out.saves as { saved: boolean; total?: number; d20: number[]; auto?: string }[])[0]!;

test("Beast Spells: a Druid of level 18 casts in its Wild Shape; below 18 it can't", async () => {
  const druid = (level: number) => play(set(fight(), "pc", { wild: { level, left: 4 }, slots: [{ level: 1, left: 1, max: 1 }] }));
  const p = druid(18), shaped = await p.call("wild_shape", { who: "Tomas", beast: "Wolf" });
  assert.match(String(shaped.text), /Beast Spells/);
  const form = p.m.scene.lasting!.find((l) => l.name === "Wild Shape")!;
  assert.ok(form.was && !form.noSpells);
  assert.equal((await p.call("effect", { caster: "Tomas", name: "Bless" })).error, undefined);
  assert.equal(c(p.m.scene, "pc").slots![0]!.left, 0);
  const young = druid(17);
  await young.call("wild_shape", { who: "Tomas", beast: "Wolf" });
  assert.match(String((await young.call("effect", { caster: "Tomas", name: "Bless" })).error), /Wild Shape.*can't cast/);
});

test("Indomitable Might: a STR check's total is at least the STR score", async () => {
  const mighty = (more = {}) => set(fight(), "pc", { traits: ["Indomitable Might"], scores: { str: 20 }, ...more });
  const out = await play(mighty(), faces([2, 20])).call("check", { who: "Tomas", ability: "str", dc: 18 });
  assert.deepEqual([out.total, out.success], [20, true]);
  assert.match(String(out.text), /Indomitable Might: 20 in place of 5/);
  assert.equal((await play(mighty(), faces([2, 20])).call("check", { who: "Tomas", ability: "dex", dc: 18 })).total, 5);
  const bare = await play(mighty({ scores: undefined }), faces([2, 20])).call("check", { who: "Tomas", ability: "str", dc: 18 });
  assert.equal(bare.total, 5);
  assert.match(String(bare.text), /not applied/);
  assert.equal((await play(mighty(), faces([2, 20])).call("check", { who: "Tomas", ability: "str" })).total, 20, "with no dc it is the total reported");
});

test("Indomitable Might spends no die on a check the score already passes", async () => {
  const p = play(set(fight(), "pc", { traits: ["Indomitable Might", "Tactical Mind"], scores: { str: 20 }, uses: [uses("Second Wind", 2, 2)] }), faces([2, 20]));
  const out = await p.call("check", { who: "Tomas", ability: "str", dc: 18, tacticalMind: true });
  assert.equal(out.success, true);
  assert.equal(c(p.m.scene, "pc").uses![0]!.left, 2);
});

test("Indomitable Might: a STR save too, but never an automatic failure", async () => {
  const mighty = (more = {}) => set(fight(), "pc", { traits: ["Indomitable Might"], scores: { str: 20 }, ...more });
  const out = saved(await play(mighty(), faces([2, 20])).call("save", { targets: ["Tomas"], ability: "str", dc: 18 }));
  assert.deepEqual([out.saved, out.total], [true, 20]);
  const stuck = saved(await play(mighty({ conditions: ["Paralyzed"] }), none).call("save", { targets: ["Tomas"], ability: "str", dc: 18 }));
  assert.deepEqual([stuck.saved, stuck.auto], [false, "Paralyzed"]);
  assert.equal(saved(await play(mighty(), faces([2, 20])).call("save", { targets: ["Tomas"], ability: "dex", dc: 18 })).saved, false);
});

const dying = (more = {}): Scene => set(fight(), "pc", { hp: 0, dying: true, deathSaves: { success: 0, fail: 0 }, conditions: ["Unconscious"], ...more });

test("Survivor, Defy Death: Advantage on death saves, and an 18 or 19 on the d20 is a 20", async () => {
  const p = play(dying({ traits: ["Survivor"] }), faces([18, 20], [3, 20])), out = await p.call("death_save", { who: "Tomas" });
  assert.equal((out.d20 as number[]).length, 2);
  assert.equal(out.up, true);
  assert.equal(c(p.m.scene, "pc").hp, 1);
  assert.match(String(out.text), /Defy Death: Advantage/);
  const q = play(dying({ traits: ["Survivor"] }), faces([10, 20], [17, 20])), kept = await q.call("death_save", { who: "Tomas" });
  assert.deepEqual([kept.up, c(q.m.scene, "pc").hp, c(q.m.scene, "pc").deathSaves!.success], [undefined, 0, 1]);
  const plain = play(dying(), faces([18, 20])), one = await plain.call("death_save", { who: "Tomas" });
  assert.deepEqual([(one.d20 as number[]).length, one.up, c(plain.m.scene, "pc").deathSaves!.success], [1, undefined, 1]);
});

test("Survivor, Heroic Rally: 5 + CON at the start of a Bloodied turn with at least 1 HP", async () => {
  const rally = async (more: Record<string, unknown>, s: Scene = fight()) => {
    const p = play(set(s, "pc", { traits: ["Survivor"], ...more }));
    const out = await p.call("turn", { actor: "Tomas" });
    return { hp: c(p.m.scene, "pc").hp, text: String(out.text) };
  };
  const up = await rally({ hp: 15 });
  assert.equal(up.hp, 22);
  assert.match(up.text, /Heroic Rally/);
  assert.equal((await rally({ hp: 16 })).hp, 16, "not Bloodied");
  assert.equal((await rally({ hp: 0, dying: true, deathSaves: { success: 0, fail: 0 }, conditions: ["Unconscious"] })).hp, 0);
  const chilled = fight();
  chilled.lasting = [{ name: "Chill Touch", by: "orc", on: "pc", noHeal: true }];
  assert.equal((await rally({ hp: 15 }, chilled)).hp, 15);
  const blank = await rally({ hp: 15, checks: { str: 3 } });
  assert.equal(blank.hp, 15);
  assert.match(blank.text, /Heroic Rally not applied/);
  assert.equal((await rally({ hp: 28, maxHp: 60 })).hp, 35, "capped by nothing here");
  assert.equal((await rally({ hp: 3, maxHp: 6 })).hp, 6, "never past the maximum");
});

test("Elusive: no attack roll has Advantage against it unless it is Incapacitated; Disadvantage stands", async () => {
  const axe = { attacker: "Orc", attack: "Greataxe", target: "Tomas", mode: "advantage" };
  const prone = play(set(fight(), "pc", { traits: ["Elusive"], conditions: ["Prone"] }), faces([10, 20], [5, 12])), one = await prone.call("attack", axe);
  assert.equal((one.d20 as number[]).length, 1);
  assert.match(String(one.text), /Elusive: no Advantage/);
  const s = set(set(fight(), "pc", { traits: ["Elusive"], conditions: ["Prone", "Restrained"] }), "orc", { conditions: ["Poisoned"] });
  const low = await play(s, faces([10, 20], [4, 20], [5, 12])).call("attack", axe);
  assert.deepEqual([(low.d20 as number[]).length, low.total], [2, 4 + 32]);
  const stunned = await play(set(fight(), "pc", { traits: ["Elusive"], conditions: ["Stunned"] }), faces([10, 20], [4, 20], [5, 12])).call("attack", axe);
  assert.deepEqual([(stunned.d20 as number[]).length, stunned.total], [2, 10 + 32]);
  const plain = await play(set(fight(), "pc", { traits: ["Elusive"] }), faces([10, 20], [5, 12])).call("attack", { ...axe, mode: undefined });
  assert.doesNotMatch(String(plain.text), /Elusive/, "nothing dropped, nothing said");
});

test("Elusive still spends the attacker's Vex", async () => {
  const s = set(fight(), "pc", { traits: ["Elusive"] });
  s.effects = [{ mastery: "Vex", by: "goblin", on: "pc", left: 1 }];
  const p = play(s, faces([15, 20], [3, 6])), out = await p.call("attack", { attacker: "Goblin", attack: "Scimitar", target: "Tomas" });
  assert.equal((out.d20 as number[]).length, 1);
  assert.ok(!p.m.scene.effects?.length);
});

const hidden = (more = {}): Scene => {
  const s = set(fight(), "pc", { sneak: "3d6", traits: ["Supreme Sneak"], conditions: ["Invisible"], ...more });
  s.lasting = [{ name: "Hidden", by: "pc", on: "pc", conditions: ["Invisible"], attackEnds: true }];
  return s;
};
const stab = { attacker: "Tomas", attack: "Dagger", target: "Orc" };
const isHidden = (s: Scene) => !!s.lasting?.some((l) => l.name === "Hidden") && !!c(s, "pc").conditions?.includes("Invisible");

test("Supreme Sneak's Stealth Attack: 1d6 of the Sneak Attack, and the attack leaves the Rogue hidden", async () => {
  const p = play(hidden(), faces([10, 20], [12, 20], [2, 4], [3, 6], [3, 6])), out = await p.call("attack", { ...stab, cunning: "stealth" });
  assert.equal(out.hit, true);
  assert.equal(c(p.m.scene, "orc").hp, 200 - (2 + 3 + 6));
  assert.ok(isHidden(p.m.scene));
  assert.match(String(out.text), /Cunning Strike \(Stealth Attack\): Tomas stays hidden/);
  const q = play(hidden(), faces([10, 20], [12, 20], [2, 4], [3, 6], [3, 6], [3, 6]));
  await q.call("attack", stab);
  assert.ok(!isHidden(q.m.scene), "an ordinary attack ends it");
});

test("Stealth Attack keeps Hidden only when its Sneak Attack paid the die", async () => {
  const miss = play(set(hidden(), "orc", { ac: 48 }), faces([10, 20], [12, 20]));
  assert.equal((await miss.call("attack", { ...stab, cunning: "stealth" })).hit, false);
  assert.ok(!isHidden(miss.m.scene), "a miss");
  const held = play(hidden(), faces([10, 20], [12, 20], [2, 4], [3, 6], [3, 6], [3, 6]));
  assert.equal((await held.call("attack", { ...stab, cunning: "stealth", hold: true })).pending, true);
  assert.ok(isHidden(held.m.scene), "(C21) a held hit carries its Cunning Strike: the Stealth Attack is paid, and Hidden stays");
  assert.match(String((await play(hidden({ traits: [] }), none).call("attack", { ...stab, cunning: "stealth" })).error), /Supreme Sneak/);
  const open = hidden();
  delete open.lasting;
  assert.match(String((await play(open, none).call("attack", { ...stab, cunning: "stealth" })).error), /isn't hidden/);
  // a blow that would drop the target by itself still spends the Sneak Attack, or the hiding place is lost for nothing
  const frail = play(set(hidden(), "orc", { hp: 1 }), faces([10, 20], [12, 20], [2, 4], [3, 6], [3, 6]));
  await frail.call("attack", { ...stab, cunning: "stealth" });
  assert.ok(isHidden(frail.m.scene));
});

const lucky = (more = {}) => set(fight(), "pc", { traits: ["Stroke of Luck"], uses: [{ ...uses("Stroke of Luck", 1, 1), back: "short" as const }], ...more });
const luck = (s: Scene) => c(s, "pc").uses!.find((u) => u.name === "Stroke of Luck")!.left;

test("Stroke of Luck on an attack: a miss becomes a 20, a Critical Hit, once a rest", async () => {
  const p = play(set(lucky(), "orc", { ac: 48 }), faces([5, 20], [1, 6], [2, 6], [3, 6], [4, 6])), out = await p.call("attack", { ...swing, strokeOfLuck: true });
  assert.deepEqual([out.hit, out.crit, c(p.m.scene, "orc").hp, luck(p.m.scene)], [true, true, 200 - 13, 0]);
  assert.match(String(out.text), /Stroke of Luck: the d20 becomes 20/);
  assert.match(String((await p.call("attack", { ...swing, strokeOfLuck: true })).error), /Stroke of Luck/);
  await p.call("rest", { kind: "short", who: ["Tomas"] });
  assert.equal(luck(p.m.scene), 1, "a Short Rest brings it back");
  const q = play(lucky(), faces([5, 20], [1, 6], [2, 6])), plain = await q.call("attack", { ...swing, strokeOfLuck: true });
  assert.deepEqual([plain.hit, plain.crit, luck(q.m.scene)], [true, false, 1]);
  assert.match(String((await play(fight(), none).call("attack", { ...swing, strokeOfLuck: true })).error), /no Stroke of Luck/);
});

test("Stroke of Luck on a check and a save: the d20 becomes 20, only when that wins", async () => {
  const p = play(lucky(), faces([5, 20])), out = await p.call("check", { who: "Tomas", ability: "str", dc: 20, strokeOfLuck: true });
  assert.deepEqual([out.total, out.success, luck(p.m.scene)], [23, true, 0]);
  const q = play(lucky(), faces([5, 20])), far = await q.call("check", { who: "Tomas", ability: "str", dc: 30, strokeOfLuck: true });
  assert.deepEqual([far.success, luck(q.m.scene)], [false, 1]);
  assert.match(String(far.text), /can't turn it/);
  assert.match(String((await play(lucky(), none).call("check", { who: "Tomas", ability: "str", strokeOfLuck: true })).error), /dc/);
  const r = play(lucky(), faces([3, 20])), save = saved(await r.call("save", { targets: ["Tomas"], ability: "wis", dc: 15, strokeOfLuck: ["Tomas"] }));
  assert.deepEqual([save.saved, save.total, luck(r.m.scene)], [true, 20, 0]);
  assert.match(String((await play(lucky(), none).call("save", { targets: ["Orc"], ability: "wis", dc: 15, strokeOfLuck: ["Tomas"] })).error), /isn't among the targets/);
});

test("Stroke of Luck on a death save: a 20, 1 HP and awake", async () => {
  const p = play(dying({ traits: ["Stroke of Luck"], uses: [uses("Stroke of Luck", 1, 1)] }), faces([4, 20])), out = await p.call("death_save", { who: "Tomas", strokeOfLuck: true });
  assert.deepEqual([out.up, c(p.m.scene, "pc").hp, luck(p.m.scene)], [true, 1, 0]);
});

const sorcerer = (innate = true): Scene => {
  const s = set(fight(), "pc", { traits: ["Arcane Apotheosis", "Innate Sorcery"], sorcery: { left: 5, max: 5 }, metamagic: ["Quickened", "Empowered"] });
  if (innate) s.lasting = [{ name: "Innate Sorcery", by: "pc", on: "pc", mods: { advSpell: true }, left: 9 }];
  return s;
};
const bolt = { attacker: "Tomas", attack: "Fire Bolt", target: "Orc" };
const points = (s: Scene) => c(s, "pc").sorcery!.left;

test("Arcane Apotheosis: one Metamagic option a turn costs nothing while Innate Sorcery runs", async () => {
  const p = play(mine(sorcerer())), out = await p.call("attack", { ...bolt, metamagic: ["quickened"] });
  assert.equal(out.error, undefined);
  assert.equal(points(p.m.scene), 5);
  assert.match(String(out.text), /Quickened Spell: free \(Arcane Apotheosis\)/);
  assert.equal(p.m.scene.turn!.apotheosis, true);
  await p.call("turn", { actor: "Orc" });
  await p.call("turn", { actor: "Tomas" });
  assert.equal((await p.call("attack", { ...bolt, metamagic: ["quickened"] })).error, undefined);
  assert.equal(points(p.m.scene), 5, "free again on its next turn");
});

test("Arcane Apotheosis is one option a turn, on its own turn, and only with Innate Sorcery", async () => {
  // two d20s each (Innate Sorcery's Advantage), Fire Bolt's 2d10 at level 9
  const p = play(mine(sorcerer()), faces([15, 20], [15, 20], [9, 10], [9, 10], [15, 20], [15, 20], [9, 10], [9, 10]));
  await p.call("attack", { ...bolt, metamagic: ["quickened"] });
  const second = await p.call("attack", { ...bolt, metamagic: ["empowered"] });
  assert.equal(second.error, undefined);
  assert.equal(points(p.m.scene), 4, "the second option pays");
  const cold = play(mine(sorcerer(false)));
  await cold.call("attack", { ...bolt, metamagic: ["quickened"] });
  assert.equal(points(cold.m.scene), 3);
  // (C28) off its turn a spell attack is a readied one: Empowered on its release pays
  const off = play(mine(sorcerer()));
  await off.call("act", { who: "Tomas", action: "Ready", spell: "Fire Bolt" });
  await off.call("turn", { actor: "Orc" });
  assert.equal((await off.call("attack", { ...bolt, metamagic: ["empowered"] })).error, undefined);
  assert.equal(points(off.m.scene), 4, "off its turn it pays");
  // the costliest of two is the free one
  const both = play(mine(set(sorcerer(), "pc", { traits: ["Arcane Apotheosis", "Innate Sorcery", "Sorcery Incarnate"] })), faces([15, 20], [15, 20], [9, 10], [9, 10]));
  await both.call("attack", { ...bolt, metamagic: ["quickened", "empowered"] });
  assert.equal(points(both.m.scene), 4, "Quickened (2) free, Empowered (1) paid on the hit");
});

test("Eldritch Master: Magical Cunning brings back every Pact slot", async () => {
  const lock = (traits: string[]) => play(set(fight(), "pc", { traits, slots: [{ level: 5, left: 0, max: 4, pact: true }] }));
  const p = lock(["Magical Cunning", "Eldritch Master"]);
  assert.equal((await p.call("regain", { who: "Tomas", feature: "Magical Cunning" })).error, undefined);
  assert.equal(c(p.m.scene, "pc").slots![0]!.left, 4);
  const q = lock(["Magical Cunning"]);
  await q.call("regain", { who: "Tomas", feature: "Magical Cunning" });
  assert.equal(c(q.m.scene, "pc").slots![0]!.left, 2);
});

test("Foe Slayer: Hunter's Mark's die is a d10", async () => {
  const p = play(set(fight(), "pc", { traits: ["Foe Slayer"] }), faces([15, 20], [3, 6], [4, 6], [9, 10]));
  await p.call("mark", { caster: "Tomas", spell: "Hunter's Mark", target: "Orc" });
  assert.equal(p.m.scene.marks![0]!.die, "1d10");
  await p.call("attack", swing);
  assert.equal(c(p.m.scene, "orc").hp, 200 - 19);
  const hex = play(set(fight(), "pc", { traits: ["Foe Slayer"] }));
  await hex.call("mark", { caster: "Tomas", spell: "Hex", target: "Orc" });
  assert.equal(hex.m.scene.marks![0]!.die, "1d6");
  const plain = play(fight());
  await plain.call("mark", { caster: "Tomas", spell: "Hunter's Mark", target: "Orc" });
  assert.equal(plain.m.scene.marks![0]!.die, "1d6");
});
