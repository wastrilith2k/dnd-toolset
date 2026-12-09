// Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0
// (https://creativecommons.org/licenses/by/4.0/legalcode).
import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveAttack } from "../src/attack.ts";
import { resolveDamage } from "../src/direct.ts";
import { resolveHeal } from "../src/heal.ts";
import { resolveEffect } from "../src/lasting.ts";
import { resolveSave } from "../src/saves.ts";
import { startTurn } from "../src/scene.ts";
import { dndTools } from "../src/tools.ts";
import { nextTurn } from "../src/turns.ts";
import type { Outcome, Scene } from "../src/types.ts";
import { faces, memory, scene } from "./helpers.ts";

const ok = <R>(o: Outcome<R>) => { if ("error" in o) throw new Error(o.error); return o; };
const err = <R>(o: Outcome<R>) => { if (!("error" in o)) throw new Error("expected an error"); return o.error; };
const c = (s: Scene, id: string) => s.combatants.find((x) => x.id === id)!;
const n = (k: number, f: number, sides: number) => Array.from({ length: k }, () => [f, sides] as [number, number]);
/** Tomas a level 5 caster with spell attacks, saves mapped; the Goblin and the Orc with a Scimitar each */
const casting = (): Scene => {
  const s = scene(), pc = c(s, "pc");
  pc.level = 5;
  pc.saves = { str: 0, dex: 3, con: 1, int: 2, wis: 1, cha: 5 };
  pc.attacks!.push(
    { name: "Guiding Bolt", toHit: 5, damage: [{ dice: "4d6", type: "radiant" }], spell: true, ranged: true },
    { name: "Chill Touch", toHit: 5, damage: [{ dice: "2d10", type: "necrotic" }], spell: true },
    { name: "Shocking Grasp", toHit: 5, damage: [{ dice: "2d8", type: "lightning" }], spell: true },
    { name: "Ray of Sickness", toHit: 5, damage: [{ dice: "2d8", type: "poison" }], spell: true, ranged: true },
    { name: "Scorching Ray", toHit: 5, damage: [{ dice: "2d6", type: "fire" }], spell: true, ranged: true },
    { name: "Vampiric Touch", toHit: 5, damage: [{ dice: "3d6", type: "necrotic" }], spell: true },
  );
  c(s, "goblin").saves = { str: -1, dex: 2, con: 0, int: 0, wis: -1, cha: -1 };
  c(s, "orc").saves = { str: 3, dex: 1, con: 3, int: -2, wis: 0, cha: 0 };
  for (const id of ["goblin", "orc"]) c(s, id).attacks = [{ name: "Scimitar", toHit: 4, damage: [{ dice: "1d6+2", type: "slashing" }] }];
  return s;
};

test("Fireball by name: its DEX save and 8d6 at level 3, 10d6 at level 5, half on a success; a lower slot is refused", () => {
  const r = ok(resolveSave(casting(), { targets: ["Goblin", "Orc"], dc: 15, source: "fireball", level: 5 }, faces(...n(10, 2, 6), [5, 20], [15, 20])));
  assert.equal(r.result.ability, "dex");
  assert.equal(r.result.source, "Fireball");
  assert.match(r.result.damage!.dice, /^10d6 = /);
  assert.deepEqual(r.result.saves.map((x) => [x.target, x.saved, x.damage?.dealt]), [["Goblin", false, 20], ["Orc", true, 10]]);
  assert.match(ok(resolveSave(casting(), { targets: ["Goblin"], dc: 15, source: "Fireball" }, faces(...n(8, 1, 6), [5, 20]))).result.damage!.dice, /^8d6 = /);
  assert.equal(err(resolveSave(casting(), { targets: ["Goblin"], dc: 15, source: "Fireball", level: 2 })), "Fireball takes a level 3 to 9 slot.");
});

test("Sacred Flame: 2d8 at caster level 5, cover doesn't help; no level, no caster or a slot is refused", () => {
  const flame = { targets: ["Goblin"], dc: 13, source: "Sacred Flame", by: "Tomas", cover: [{ target: "Goblin", cover: "half" as const }] };
  const r = ok(resolveSave(casting(), flame, faces([3, 8], [4, 8], [9, 20]))); // 9 + 2 = 11: half cover's +2 would have saved it
  assert.equal(r.result.saves[0]!.saved, false);
  assert.match(r.result.text, /^Sacred Flame: 2d8 = \[3, 4\] = 7 radiant\. Goblin DEX save 1d20\+2 = \[9\] \+ 2 = 11 vs DC 13: fail\. 7 dealt\./);
  const low = casting();
  delete c(low, "pc").level;
  assert.match(err(resolveSave(low, flame)), /^Sacred Flame's dice grow with its caster's level, and Tomas has no level in the scene/);
  assert.equal(err(resolveSave(casting(), { ...flame, by: undefined })), "Sacred Flame needs by: who casts it (its level, which sets its dice).");
  assert.match(err(resolveSave(casting(), { ...flame, level: 1 })), /is a cantrip: it takes no slot/);
  assert.equal(c(ok(resolveSave(low, { ...flame, damage: [{ dice: "1d8", type: "radiant" }] }, faces([5, 8], [2, 20]))).scene, "goblin").hp, 2); // given damage
});

test("Vicious Mockery: a failure gives the target's next attack roll Disadvantage, spent by that roll; unspent, it ends at the end of its next turn", () => {
  const m = ok(resolveSave(casting(), { targets: ["Goblin"], dc: 13, source: "Vicious Mockery", by: "Tomas" }, faces([1, 6], [1, 6], [3, 20])));
  assert.match(m.result.text, /2d6 = \[1, 1\] = 2 psychic\..*Goblin's next attack roll before the end of its next turn has Disadvantage\.$/);
  const a = ok(resolveAttack(m.scene, { attacker: "Goblin", attack: "Scimitar", target: "Tomas" }, faces([18, 20], [4, 20])));
  assert.deepEqual([a.result.d20, a.result.hit], [[18, 4], false]);
  assert.match(a.result.text, /Vicious Mockery: Disadvantage/);
  assert.equal(ok(resolveAttack(a.scene, { attacker: "Goblin", attack: "Scimitar", target: "Tomas" }, faces([18, 20], [1, 6]))).result.d20.length, 1);
  const t1 = ok(nextTurn(m.scene, "goblin", faces()));
  assert.equal(t1.scene.lasting?.length, 1);
  assert.equal(ok(nextTurn(t1.scene, "orc", faces())).scene.lasting, undefined);
});

test("Spirit Guardians: the caster concentrates from the first call, a later call continues it, a new concentration spell ends it", () => {
  const s = casting();
  c(s, "pc").concentrating = "Bless";
  const one = ok(resolveSave(s, { targets: ["Goblin"], dc: 13, source: "Spirit Guardians", by: "Tomas" }, faces(...n(3, 2, 8), [15, 20])));
  assert.match(one.result.text, /^Spirit Guardians: 3d8 = \[2, 2, 2\] = 6 radiant\. Tomas's concentration on Bless ends \(Spirit Guardians replaces it\)\./);
  assert.equal(c(one.scene, "pc").concentrating, "Spirit Guardians");
  // a later call is at the level it was cast with: a higher one would be an upcast nothing paid for (a new casting says cast: true)
  assert.match(err(resolveSave(one.scene, { targets: ["Orc"], dc: 13, source: "Spirit Guardians", by: "Tomas", level: 4 }, faces())), /cast at level 3/);
  const two = ok(resolveSave(one.scene, { targets: ["Orc"], dc: 13, source: "Spirit Guardians", by: "Tomas" }, faces(...n(3, 2, 8), [2, 20])));
  assert.doesNotMatch(two.result.text, /concentration/);
  assert.equal(c(two.scene, "orc").hp, 9);
  assert.equal(c(two.scene, "pc").concentrating, "Spirit Guardians");
  const bless = ok(resolveEffect(two.scene, { caster: "Tomas", name: "Bless" }));
  assert.match(bless.result.text, /concentration on Spirit Guardians ends \(Bless replaces it\)/);
});

test("Guiding Bolt at level 2: 5d6, then the next attack roll against the target has Advantage, and that roll spends it", () => {
  const g = ok(resolveAttack(casting(), { attacker: "Tomas", attack: "Guiding Bolt", target: "Orc", level: 2 }, faces([15, 20], ...n(5, 1, 6))));
  assert.match(g.result.text, /Guiding Bolt 5d6 = \[1, 1, 1, 1, 1\] = 5 radiant\..*The next attack roll against Orc before the end of Tomas's next turn has Advantage\.$/);
  const r = ok(resolveAttack(g.scene, { attacker: "Tomas", attack: "Rapier", target: "Orc" }, faces([2, 20], [15, 20], [1, 8])));
  assert.deepEqual(r.result.d20, [2, 15]);
  assert.match(r.result.text, /Guiding Bolt target: Advantage/);
  assert.equal(ok(resolveAttack(r.scene, { attacker: "Tomas", attack: "Rapier", target: "Orc" }, faces([2, 20]))).result.d20.length, 1);
  assert.match(err(resolveAttack(casting(), { attacker: "Tomas", attack: "Rapier", target: "Orc", level: 2 })), /^level is a slot for a spell this tool knows/);
});

test("Chill Touch: no healing until the end of the caster's next turn; temporary HP still come", () => {
  const hit = ok(resolveAttack(casting(), { attacker: "Tomas", attack: "Chill Touch", target: "Orc" }, faces([15, 20], [1, 10], [1, 10])));
  assert.match(hit.result.text, /Orc can't regain HP until the end of Tomas's next turn\.$/);
  const no = ok(resolveHeal(hit.scene, { targets: ["Orc"], amount: 5 }));
  assert.equal(c(no.scene, "orc").hp, 13);
  assert.match(no.result.text, /Orc can't regain HP \(Chill Touch\)\./);
  assert.equal(c(ok(resolveHeal(hit.scene, { targets: ["Orc"], amount: 5, temp: true })).scene, "orc").tempHp, 5);
  let s = ok(nextTurn(hit.scene, "goblin", faces())).scene;
  s = ok(nextTurn(s, "pc", faces())).scene;
  assert.equal(c(ok(resolveHeal(s, { targets: ["Orc"], amount: 5 })).scene, "orc").hp, 13); // Tomas's next turn: still on
  s = ok(nextTurn(s, "orc", faces())).scene;
  assert.equal(c(ok(resolveHeal(s, { targets: ["Orc"], amount: 5 })).scene, "orc").hp, 15);
});

test("Shocking Grasp: no opportunity attack until the start of the target's next turn", () => {
  const s = startTurn(casting(), "pc");
  const hit = ok(resolveAttack(s, { attacker: "Tomas", attack: "Shocking Grasp", target: "Orc" }, faces([15, 20], [1, 8], [1, 8])));
  assert.match(hit.result.text, /Orc can't make Opportunity Attacks until the start of its next turn\.$/);
  assert.equal(err(resolveAttack(hit.scene, { attacker: "Orc", attack: "Scimitar", target: "Tomas", reaction: true })), "Orc can't make Opportunity Attacks until the start of its next turn (Shocking Grasp).");
  const its = ok(nextTurn(hit.scene, "orc", faces()));
  assert.equal(ok(resolveAttack(its.scene, { attacker: "Orc", attack: "Scimitar", target: "Tomas" }, faces([1, 20]))).result.hit, false);
});

test("Ray of Sickness: Poisoned until the end of the caster's next turn", () => {
  const hit = ok(resolveAttack(casting(), { attacker: "Tomas", attack: "Ray of Sickness", target: "Orc" }, faces([15, 20], [1, 8], [1, 8])));
  assert.deepEqual(c(hit.scene, "orc").conditions, ["Poisoned"]);
  let s = ok(nextTurn(hit.scene, "pc", faces())).scene;
  assert.deepEqual(c(s, "orc").conditions, ["Poisoned"]);
  const end = ok(nextTurn(s, "orc", faces()));
  assert.equal(c(end.scene, "orc").conditions, undefined);
  assert.match(end.result.text, /Ray of Sickness ends on Orc\. Orc is no longer Poisoned\./);
});

test("Scorching Ray: 3 rays at level 2, 4 at level 3; Eldritch Blast's beams from the caster's level when the attack leaves them out; Vampiric Touch heals", () => {
  assert.deepEqual(ok(resolveAttack(casting(), { attacker: "Tomas", attack: "Scorching Ray", target: "Orc" }, faces([1, 20]))).result.beam, { n: 1, of: 3 });
  assert.deepEqual(ok(resolveAttack(casting(), { attacker: "Tomas", attack: "Scorching Ray", target: "Orc", level: 3 }, faces([1, 20]))).result.beam, { n: 1, of: 4 });
  const s = casting();
  delete c(s, "pc").attacks![0]!.beams;
  c(s, "pc").level = 11;
  assert.deepEqual(ok(resolveAttack(s, { attacker: "Tomas", attack: "Eldritch Blast", target: "Orc" }, faces([1, 20]))).result.beam, { n: 1, of: 3 });
  const v = casting();
  c(v, "pc").hp = 20;
  const vt = ok(resolveAttack(v, { attacker: "Tomas", attack: "Vampiric Touch", target: "Orc" }, faces([15, 20], [3, 6], [3, 6], [3, 6])));
  assert.equal(c(vt.scene, "pc").hp, 24);
  assert.match(vt.result.text, /Tomas regains 4 HP: 24\/30\. Tomas concentrates on Vampiric Touch\.$/);
});

test("Magic Missile: 1d4+1 force a dart, 3 darts and one more a level; a target for each dart", () => {
  const r = ok(resolveDamage(casting(), { targets: ["Goblin", "Goblin", "Orc"], source: "magic missile" }, faces([2, 4])));
  assert.deepEqual(r.result.hits.map((h) => [h.target, h.dealt]), [["Goblin", 3], ["Goblin", 3], ["Orc", 3]]);
  assert.match(r.result.text, /^Magic Missile: 1d4\+1 = /);
  assert.equal(err(resolveDamage(casting(), { targets: ["Goblin", "Goblin", "Orc"], source: "Magic Missile", level: 2 })),
    "Magic Missile at level 2 makes 4 darts: name a target for each (a creature twice for two darts), 3 named.");
  assert.equal(err(resolveDamage(casting(), { targets: ["Goblin"], source: "a trap" })), "Give the damage: its dice and type.");
});

test("Hellish Rebuke spends the caster's reaction on a tracked turn; Dissonant Whispers spends the target's", () => {
  const s = startTurn(casting(), "goblin");
  const hr = ok(resolveSave(s, { targets: ["Goblin"], dc: 13, source: "Hellish Rebuke", by: "Tomas" }, faces([5, 10], [5, 10], [15, 20])));
  assert.equal(c(hr.scene, "pc").reacted, true);
  assert.match(err(resolveSave(hr.scene, { targets: ["Goblin"], dc: 13, source: "Hellish Rebuke", by: "Tomas" })), /has used its reaction this round/);
  const dw = ok(resolveSave(casting(), { targets: ["Orc"], dc: 13, source: "Dissonant Whispers", by: "Tomas" }, faces(...n(3, 1, 6), [2, 20])));
  assert.equal(c(dw.scene, "orc").reacted, true);
  assert.match(dw.result.text, /Orc uses its reaction to move as far from Tomas as it can\.$/);
});

test("Shatter: a Construct saves with Disadvantage; Blight: a Plant fails; Disintegrate's 0 HP is dust; Chain Lightning's targets are counted", () => {
  const s = casting();
  c(s, "orc").type = "construct";
  c(s, "goblin").type = "plant";
  const sh = ok(resolveSave(s, { targets: ["Orc"], dc: 13, source: "Shatter" }, faces(...n(3, 1, 8), [18, 20], [2, 20])));
  assert.deepEqual([sh.result.saves[0]!.d20, sh.result.saves[0]!.saved], [[18, 2], false]);
  assert.match(sh.result.text, /Shatter: a construct has Disadvantage/);
  const bl = ok(resolveSave(s, { targets: ["Goblin"], dc: 13, source: "Blight" }, faces(...n(8, 1, 8))));
  assert.match(bl.result.text, /Goblin CON save vs DC 13: fails automatically \(Blight: a plant fails\)/);
  const dust = ok(resolveSave(casting(), { targets: ["Goblin"], dc: 13, source: "Disintegrate" }, faces(...n(10, 1, 6), [2, 20])));
  assert.equal(c(dust.scene, "goblin").dead, true);
  assert.match(dust.result.text, /Goblin is disintegrated into dust\./);
  assert.equal(err(resolveSave(casting(), { targets: ["Tomas", "Goblin", "Orc", "x", "y"], dc: 13, source: "Chain Lightning" })), "Chain Lightning at level 6 takes up to 4 creatures.");
});

test("Hypnotic Pattern: Charmed and Incapacitated on the caster's concentration, and damage ends it; Sunburst: Blinded with a CON save each turn", () => {
  const hp = ok(resolveSave(casting(), { targets: ["Goblin", "Orc"], dc: 13, source: "Hypnotic Pattern", by: "Tomas" }, faces([2, 20], [18, 20])));
  assert.deepEqual(c(hp.scene, "goblin").conditions, ["Charmed", "Incapacitated"]);
  assert.equal(c(hp.scene, "pc").concentrating, "Hypnotic Pattern");
  const hurt = ok(resolveDamage(hp.scene, { targets: ["Goblin"], damage: [{ dice: "1", type: "fire" }] }));
  assert.equal(c(hurt.scene, "goblin").conditions, undefined);
  assert.equal(c(hurt.scene, "pc").concentrating, undefined); // gone from its last creature
  const sb = ok(resolveSave(casting(), { targets: ["Orc"], dc: 13, source: "Sunburst", by: "Tomas" }, faces(...n(12, 1, 6), [2, 20])));
  assert.deepEqual(c(sb.scene, "orc").conditions, ["Blinded"]);
  assert.deepEqual(sb.scene.lasting![0]!.repeat, { ability: "con", dc: 13, magic: true });
  assert.equal(sb.scene.lasting![0]!.left, 9);
});

test("a source the table doesn't know needs its ability; the save tool takes a spell by name without one", async () => {
  assert.match(err(resolveSave(casting(), { targets: ["Goblin"], dc: 13, source: "a pit trap" })), /^Give the save's ability \(ability\), or a spell this tool knows/);
  const m = memory(casting(), faces(...n(8, 1, 6), [2, 20]));
  const out = await dndTools(() => m.session).save.execute({ targets: ["Goblin"], dc: 13, source: "Fireball" }, undefined);
  assert.ok(!("error" in out));
  assert.equal(c(m.scene, "goblin").hp, 0);
});

test("review: a rider on a downed target; a held hit's rider when it lands; Chill Touch stops Vampiric Touch and a natural 20; Heal's conditions end anyway", async () => {
  const { resolvePending } = await import("../src/pending.ts");
  const { resolveDeathSave } = await import("../src/death.ts");
  const s = casting();
  Object.assign(c(s, "goblin"), { deathSaves: { success: 0, fail: 0 }, hp: 3 });
  const down = ok(resolveAttack(s, { attacker: "Tomas", attack: "Chill Touch", target: "Goblin" }, faces([15, 20], [1, 10], [2, 10])));
  assert.equal(c(down.scene, "goblin").dying, true);
  assert.match(down.result.text, /Goblin can't regain HP until the end of Tomas's next turn\./);
  assert.equal(c(ok(resolveHeal(down.scene, { targets: ["Goblin"], amount: 5 })).scene, "goblin").hp, 0);
  const twenty = ok(resolveDeathSave(down.scene, { who: "Goblin" }, faces([20, 20])));
  assert.deepEqual([c(twenty.scene, "goblin").hp, twenty.result.deathSaves.success], [0, 1]);
  assert.match(twenty.result.text, /a natural 20 \(Chill Touch: no HP regained\)/);
  const held = ok(resolveAttack(casting(), { attacker: "Tomas", attack: "Chill Touch", target: "Orc", hold: true }, faces([15, 20], [1, 10], [1, 10])));
  const landed = ok(resolvePending(held.scene, { kind: "none" }));
  assert.match(landed.result.text, /Orc can't regain HP until the end of Tomas's next turn\./);
  const v = casting();
  c(v, "pc").hp = 20;
  v.lasting = [{ name: "Chill Touch", by: "orc", on: "pc", left: 0, endOf: true, noHeal: true }];
  const vt = ok(resolveAttack(v, { attacker: "Tomas", attack: "Vampiric Touch", target: "Orc" }, faces([15, 20], [3, 6], [3, 6], [3, 6])));
  assert.equal(c(vt.scene, "pc").hp, 20);
  assert.match(vt.result.text, /Tomas can't regain HP \(Chill Touch\)\./);
  const blind = ok(resolveAttack(casting(), { attacker: "Tomas", attack: "Chill Touch", target: "Orc" }, faces([15, 20], [1, 10], [1, 10]))).scene;
  c(blind, "orc").conditions = ["Blinded"];
  const healed = ok(resolveHeal(blind, { targets: ["Orc"], spell: "Heal" }));
  assert.equal(c(healed.scene, "orc").conditions, undefined);
});

test("review: a held concentration spell concentrates when all save; the table's flags win; a new cast ends the first; Legendary Resistance against a rider", () => {
  const s = casting();
  c(s, "pc").concentrating = "Bless";
  const web = ok(resolveSave(s, { targets: ["Orc"], dc: 13, source: "Web", by: "Tomas" }, faces([18, 20])));
  assert.equal(c(web.scene, "pc").concentrating, "Web");
  const sun = ok(resolveSave(casting(), { targets: ["Orc"], dc: 13, source: "Sunbeam", by: "Tomas", concentration: true, level: 6 }, faces(...n(6, 1, 8), [2, 20])));
  assert.equal(sun.scene.lasting![0]!.conc, undefined); // Blinded to the start of Tomas's turn, not held by concentration
  assert.equal(c(ok(nextTurn(sun.scene, "pc", faces())).scene, "pc").concentrating, "Sunbeam");
  const one = ok(resolveSave(casting(), { targets: ["Goblin"], dc: 13, source: "Web", by: "Tomas" }, faces([2, 20])));
  const again = ok(resolveSave(one.scene, { targets: ["Orc"], dc: 13, source: "Web", by: "Tomas", cast: true }, faces([18, 20])));
  assert.equal(c(again.scene, "goblin").conditions, undefined);
  assert.match(again.result.text, /Tomas's concentration on Web ends \(cast again\)\..*Tomas concentrates on Web\./);
  const enter = ok(resolveSave(one.scene, { targets: ["Orc"], dc: 13, source: "Web", by: "Tomas" }, faces([18, 20])));
  assert.deepEqual(c(enter.scene, "goblin").conditions, ["Restrained"]);
  const lr = casting();
  Object.assign(c(lr, "orc"), { immune: ["psychic"], legendary: 3 });
  const dw = ok(resolveSave(lr, { targets: ["Orc"], dc: 13, source: "Dissonant Whispers", by: "Tomas" }, faces(...n(3, 1, 6), [2, 20])));
  assert.equal(c(dw.scene, "orc").legendary, 2);
  assert.equal(c(dw.scene, "orc").reacted, undefined);
});

test("review: a later Web trigger leaves Invisibility; Scorching Ray keeps its rays; Vampiric Touch concentrates and Rage refuses a spell attack", () => {
  const s = casting();
  const one = ok(resolveSave(s, { targets: ["Goblin"], dc: 13, source: "Web", by: "Tomas" }, faces([18, 20])));
  one.scene.lasting = [...(one.scene.lasting ?? []), { name: "Invisibility", by: "pc", on: "pc", conc: true, attackEnds: true }];
  assert.doesNotMatch(ok(resolveSave(one.scene, { targets: ["Orc"], dc: 13, source: "Web", by: "Tomas" }, faces([18, 20]))).result.text, /Invisibility ends/);
  let r = ok(resolveAttack(casting(), { attacker: "Tomas", attack: "Scorching Ray", target: "Orc", level: 3 }, faces([1, 20]))).scene;
  for (const k of [2, 3, 4]) {
    const x = ok(resolveAttack(r, { attacker: "Tomas", attack: "Scorching Ray", target: "Orc" }, faces([1, 20])));
    assert.deepEqual(x.result.beam, { n: k, of: 4 });
    r = x.scene;
  }
  const b = casting();
  c(b, "pc").concentrating = "Bless";
  const vt = ok(resolveAttack(b, { attacker: "Tomas", attack: "Vampiric Touch", target: "Orc" }, faces([1, 20])));
  assert.equal(c(vt.scene, "pc").concentrating, "Vampiric Touch");
  assert.match(vt.result.text, /Tomas's concentration on Bless ends \(Vampiric Touch replaces it\)\. Tomas concentrates on Vampiric Touch\./);
  const rage = casting();
  rage.lasting = [{ name: "Rage", by: "pc", on: "pc", noSpells: true }];
  assert.equal(err(resolveAttack(rage, { attacker: "Tomas", attack: "Guiding Bolt", target: "Orc" })), "Tomas is in a Rage: it can't cast spells.");
});

test("no caster: a table spell still brings its dice and failure, and says what it can't track (an app keeping concentration itself)", () => {
  const sg = ok(resolveSave(casting(), { targets: ["Goblin"], dc: 13, source: "Spirit Guardians", level: 4 }, faces(...n(4, 1, 8), [2, 20])));
  assert.match(sg.result.text, /^Spirit Guardians: 4d8 = \[1, 1, 1, 1\] = 4 radiant\. No caster given \(by\): its concentration isn't tracked\./);
  assert.equal(c(sg.scene, "goblin").hp, 3);
  const hp = ok(resolveSave(casting(), { targets: ["Goblin"], dc: 13, source: "Hypnotic Pattern" }, faces([2, 20])));
  assert.deepEqual([c(hp.scene, "goblin").conditions, hp.scene.lasting], [["Charmed", "Incapacitated"], undefined]);
  assert.match(hp.result.text, /its concentration, how long its failure lasts isn't tracked/);
  assert.match(ok(resolveSave(casting(), { targets: ["Goblin"], dc: 13, source: "Hellish Rebuke" }, faces([1, 10], [1, 10], [15, 20]))).result.text, /the caster's reaction isn't tracked/);
});
