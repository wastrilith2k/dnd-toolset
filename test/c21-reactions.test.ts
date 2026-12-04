// C21, finding 7: a hit on a creature with a usable reaction is held by itself, a held hit carries what an unheld one does, and the Focus
// Point costs that had no route (Deflect Attacks' redirect, Quivering Palm). Through dndTools, the input schema parsed. Rules paraphrased from
// the System Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0
// (https://creativecommons.org/licenses/by/4.0/legalcode).
import { test } from "node:test";
import assert from "node:assert/strict";
import { seeded } from "../src/dice.ts";
import { c, fight, mine, play, set } from "./features-helpers.ts";
import { faces } from "./helpers.ts";

const ok = (out: Record<string, unknown>) => { assert.equal(out.error, undefined, String(out.error)); return out; };
const no = (out: Record<string, unknown>, re: RegExp) => assert.match(String(out.error), re);
const axe = { attacker: "Orc", attack: "Greataxe", target: "Tomas" }; // +32: a hit on anything but a natural 1
const dodger = (more: Record<string, unknown> = {}) => mine(set(fight(), "pc", { traits: ["Uncanny Dodge"], ...more }), "orc");

test("a hit on a creature with Uncanny Dodge waits by itself, and react halves it", async () => {
  const p = play(dodger(), seeded(2)), out = ok(await p.call("attack", axe));
  assert.equal(out.hit, true);
  assert.equal(out.pending, true, "held with no hold input");
  assert.match(String(out.text), /Uncanny Dodge/);
  assert.match(String(out.text), /react/);
  assert.equal(c(p.m.scene, "pc").hp, 30, "nothing landed yet");
  assert.match(String(ok(await p.call("react", { reaction: "Uncanny Dodge" })).text), /Halved/);
  assert.equal(p.m.scene.pending, undefined);
});

test("hold: false lands it at once; a spent Reaction, a creature that can't act or one with no reaction holds nothing", async () => {
  const declined = play(dodger(), seeded(2)), out = ok(await declined.call("attack", { ...axe, hold: false }));
  assert.equal(out.pending, undefined);
  assert.ok(c(declined.m.scene, "pc").hp < 30);
  for (const more of [{ reacted: true as const }, { conditions: ["Stunned"] }, { traits: [] }]) {
    const p = play(dodger(more), seeded(2));
    assert.equal(ok(await p.call("attack", axe)).pending, undefined, JSON.stringify(more));
  }
});

test("each reaction is held on its own terms: Parry a melee attack, Deflect Attacks its damage types, Shield a slot", async () => {
  const bow = { name: "Longbow", toHit: 32, ranged: true, damage: [{ dice: "1d8", type: "piercing" }] }, bolt = { name: "Fire Bolt", toHit: 32, spell: true, ranged: true, damage: [{ dice: "1d10", type: "fire" }] };
  const armed = (traits: string[], more: Record<string, unknown> = {}) => { const s = set(fight(), "pc", { traits, ...more }); c(s, "orc").attacks!.push(bow, bolt); return mine(s, "orc"); };
  const held = async (s: ReturnType<typeof mine>, attack: string) => ok(await play(s, seeded(2)).call("attack", { ...axe, attack })).pending === true;
  assert.equal(await held(armed(["Parry"]), "Greataxe"), true);
  assert.equal(await held(armed(["Parry"]), "Longbow"), false, "Parry answers a melee attack");
  assert.equal(await held(armed(["Deflect Attacks"]), "Longbow"), true);
  assert.equal(await held(armed(["Deflect Attacks"]), "Fire Bolt"), false, "level 9: Bludgeoning, Piercing or Slashing only");
  assert.equal(await held(armed(["Deflect Attacks"], { level: 13 }), "Fire Bolt"), true, "Deflect Energy");
  assert.equal(await held(armed(["Shield"], { slots: [{ level: 1, left: 1, max: 2 }] }), "Greataxe"), true);
  assert.equal(await held(armed(["Shield"], { slots: [{ level: 1, left: 0, max: 2 }] }), "Greataxe"), false, "no slot for Shield");
  assert.equal(await held(armed(["Stone's Endurance"], { uses: [{ name: "Stone's Endurance", left: 0, max: 2 }] }), "Greataxe"), false, "no use left");
  assert.equal(await held(armed(["Stone's Endurance"]), "Greataxe"), true);
});

test("a held hit carries its weapon mastery and its Cunning Strike: they land with it", async () => {
  const s = fight();
  c(s, "pc").attacks![0]!.mastery = "Topple";
  set(s, "orc", { traits: ["Parry"], ac: 5 });
  const p = play(mine(s), seeded(4)), out = ok(await p.call("attack", { attacker: "Tomas", attack: "Greatsword", target: "Orc" }));
  assert.equal(out.pending, true);
  assert.doesNotMatch(String(out.text), /Topple/);
  assert.match(String(ok(await p.call("react", { reaction: "none" })).text), /Topple: Orc CON save/);

  const r = fight();
  set(r, "pc", { sneak: "3d6", level: 9 });
  set(r, "orc", { traits: ["Uncanny Dodge"], ac: 5 });
  const q = play(mine(r), seeded(4));
  assert.equal(ok(await q.call("attack", { attacker: "Tomas", attack: "Dagger", target: "Orc", mode: "advantage", cunning: "trip" })).pending, true);
  assert.match(String(ok(await q.call("react", { reaction: "Uncanny Dodge" })).text), /Cunning Strike \(Trip\)/);
});

const monk = (more: Record<string, unknown> = {}) => set(fight(), "pc", { traits: ["Deflect Attacks", "Martial Arts", "Quivering Palm"], focus: { left: 5, max: 5 }, ...more });

test("Deflect Attacks' redirect: a hit reduced to 0 spends 1 Focus Point and rolls the save and the damage", async () => {
  const p = play(mine(monk(), "goblin"), seeded(3)); // Scimitar 1d6 against 1d10 + 3 + 9 off
  assert.equal(ok(await p.call("attack", { attacker: "Goblin", attack: "Scimitar", target: "Tomas", d20: undefined })).pending, true);
  const out = ok(await p.call("react", { reaction: "Deflect Attacks", redirect: "Orc" })), text = String(out.text);
  assert.equal(c(p.m.scene, "pc").focus!.left, 4);
  assert.match(text, /Orc DEX save .* vs DC 13/); // 8 + WIS 1 + Proficiency Bonus 4
  if (/Orc DEX save[^.]*: fail/.test(text)) { assert.match(text, /2d8/); assert.ok(c(p.m.scene, "orc").hp <= 200 - 5); assert.match(text, /slashing/); }
  else assert.equal(c(p.m.scene, "orc").hp, 200);
  assert.equal(c(p.m.scene, "pc").hp, 30);
});

test("the redirect is used only when the damage fell to 0, and is refused without what it needs", async () => {
  const s = monk();
  c(s, "orc").attacks!.push({ name: "Slam", toHit: 32, damage: [{ dice: "60", type: "bludgeoning" }] });
  const p = play(mine(s, "orc"), seeded(3));
  ok(await p.call("attack", { ...axe, attack: "Slam" }));
  const out = ok(await p.call("react", { reaction: "Deflect Attacks", redirect: "Goblin" }));
  assert.match(String(out.text), /no redirect/i);
  assert.equal(c(p.m.scene, "pc").focus!.left, 5, "no Focus Point spent");
  assert.equal(c(p.m.scene, "goblin").hp, 200);

  const dry = play(mine(monk({ focus: { left: 0, max: 5 } }), "goblin"), seeded(3));
  ok(await dry.call("attack", { attacker: "Goblin", attack: "Scimitar", target: "Tomas" }));
  no(await dry.call("react", { reaction: "Deflect Attacks", redirect: "Orc" }), /Focus Point/);
  no(await dry.call("react", { reaction: "Deflect Attacks", redirect: "Tomas" }), /another creature|itself/i);
  no(await dry.call("react", { reaction: "Uncanny Dodge", redirect: "Orc" }), /redirect/);
  assert.ok(dry.m.scene.pending, "a refusal leaves the hit waiting");
});

test("Quivering Palm: 4 Focus Points after an Unarmed Strike hit, then the save that ends the vibrations", async () => {
  const p = play(mine(set(monk({ attacksPerAction: 2 }), "orc", { ac: 5 })), seeded(6));
  no(await p.call("focus", { who: "Tomas", use: "quivering_palm", target: "Orc" }), /Unarmed Strike/);
  assert.equal(ok(await p.call("attack", { attacker: "Tomas", attack: "Unarmed Strike", target: "Orc" })).hit, true);
  no(await p.call("focus", { who: "Tomas", use: "quivering_palm", target: "Goblin" }), /Unarmed Strike/);
  const set_ = ok(await p.call("focus", { who: "Tomas", use: "quivering_palm", target: "Orc" }));
  assert.equal(c(p.m.scene, "pc").focus!.left, 1);
  assert.equal(p.m.scene.turn!.bonus, undefined, "no Bonus Action");
  assert.ok(p.m.scene.lasting!.some((l) => l.name === "Quivering Palm" && l.on === "orc" && l.by === "pc"), String(set_.text));
  const was = c(p.m.scene, "orc").hp, out = ok(await p.call("save", { source: "Quivering Palm", by: "Tomas", targets: ["Orc"], dc: 5 }));
  assert.equal(out.dc, 13, "the Monk's own DC, whatever the call said");
  assert.match(String(out.text), /10d12/);
  assert.ok(c(p.m.scene, "orc").hp < was);
  assert.equal(p.m.scene.turn!.attacks, 2, "ending them is one of the Attack action's attacks");
  assert.ok(!(p.m.scene.lasting ?? []).some((l) => l.name === "Quivering Palm"));
  no(await p.call("save", { source: "Quivering Palm", by: "Tomas", targets: ["Orc"], dc: 13 }), /vibrations/);
});

test("Quivering Palm needs the trait and the points", async () => {
  const bare = play(mine(set(monk({ traits: ["Martial Arts"] }), "orc", { ac: 5 })), seeded(6));
  ok(await bare.call("attack", { attacker: "Tomas", attack: "Unarmed Strike", target: "Orc" }));
  no(await bare.call("focus", { who: "Tomas", use: "quivering_palm", target: "Orc" }), /Quivering Palm \(the trait\)/);
  const poor = play(mine(set(monk({ focus: { left: 3, max: 5 } }), "orc", { ac: 5 })), seeded(6));
  ok(await poor.call("attack", { attacker: "Tomas", attack: "Unarmed Strike", target: "Orc" }));
  no(await poor.call("focus", { who: "Tomas", use: "quivering_palm", target: "Orc" }), /4 Focus Points/);
  assert.equal(c(poor.m.scene, "pc").focus!.left, 3);
  void faces;
});
