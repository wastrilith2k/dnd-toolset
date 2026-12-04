// C23a: the SRD's other save spells by name (spells-more.ts), through dndTools with the input schema parsed. A caster with spellDc 30 makes
// every save fail; with spellDc 1, succeed. Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC
// (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
import { test } from "node:test";
import assert from "node:assert/strict";
import { seeded } from "../src/dice.ts";
import { SAVE_SPELLS } from "../src/spells.ts";
import { MORE_SAVES } from "../src/spells-more.ts";
import { dndTools } from "../src/tools.ts";
import { c, fight, mine, play, set } from "./features-helpers.ts";
import { memory, scene } from "./helpers.ts";

const ok = (out: Record<string, unknown>) => { assert.equal(out.error, undefined, String(out.error)); return String(out.text); };
const no = (out: Record<string, unknown>, re: RegExp) => assert.match(String(out.error), re);
const SLOTS = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((level) => ({ level, left: 2, max: 2 }));
const caster = (spellDc = 30) => set(fight(), "pc", { slots: structuredClone(SLOTS), spellDc, spellMod: 4 });
const left = (p: ReturnType<typeof play>, level: number) => c(p.m.scene, "pc").slots!.find((x) => x.level === level)!.left;
const has = (p: ReturnType<typeof play>, id: string, k: string) => !!c(p.m.scene, id).conditions?.includes(k);

test("a spell the tool now knows refuses typed dice, ability, conditions and duration, and brings its own", async () => {
  const p = play(mine(caster()), seeded(3));
  no(await p.call("save", { source: "Cloudkill", by: "Tomas", targets: ["Orc"], damage: [{ dice: "20d8", type: "poison" }] }), /dice are the tool's \(5d8 poison/);
  no(await p.call("save", { source: "Banishment", by: "Tomas", targets: ["Orc"], ability: "wis" }), /save is CHA/);
  no(await p.call("save", { source: "Charm Person", by: "Tomas", targets: ["Orc"], conditions: ["Stunned"] }), /conditions are Charmed/);
  no(await p.call("save", { source: "Color Spray", by: "Tomas", targets: ["Orc"], rounds: 10 }), /rounds/);
  assert.equal(left(p, 5), 2);
  const text = ok(await p.call("save", { source: "Cloudkill", by: "Tomas", targets: ["Orc"], level: 6 }));
  assert.match(text, /6d8/);
  assert.equal(left(p, 6), 1);
  assert.equal(c(p.m.scene, "pc").concentrating, "Cloudkill");
  no(await p.call("save", { source: "Cloudkill", by: "Tomas", targets: ["Orc"] }), /once (per|a) turn/i);
  no(await p.call("save", { source: "Insect Plague", by: "Tomas", targets: ["Goblin"] }), /Magic action/); // a second casting on the turn
});

test("Charm Person: Humanoids only, Charmed for an hour, ended by damage; one more creature a slot level", async () => {
  const s = caster();
  set(s, "orc", { type: "humanoid" }); set(s, "goblin", { type: "beast" });
  const p = play(mine(s), seeded(3));
  no(await p.call("save", { source: "Charm Person", by: "Tomas", targets: ["Orc", "Goblin"] }), /up to 1 creature/);
  const text = ok(await p.call("save", { source: "Charm Person", by: "Tomas", targets: ["Orc", "Goblin"], level: 2 }));
  assert.match(text, /Goblin .*succeeds automatically \(Charm Person works only on a humanoid\)/);
  assert.ok(has(p, "orc", "Charmed") && !has(p, "goblin", "Charmed"));
  assert.equal(p.m.scene.lasting!.find((l) => l.name === "Charm Person")!.left, 599);
  assert.equal(c(p.m.scene, "pc").concentrating, undefined);
  no(await p.call("attack", { attacker: "Orc", target: "Tomas", attack: "Greataxe" }), /Charmed/);
  ok(await p.call("damage", { targets: ["Orc"], damage: [{ dice: "1", type: "fire" }] }));
  assert.ok(!has(p, "orc", "Charmed"));
});

test("Command and Blindness/Deafness take the caster's choice; without one the tool lists them", async () => {
  const p = play(mine(caster()), seeded(3));
  no(await p.call("save", { source: "Command", by: "Tomas", targets: ["Orc"] }), /needs choice: approach, drop, flee, grovel, halt/);
  no(await p.call("save", { source: "Fireball", by: "Tomas", targets: ["Orc"], choice: "big" }), /choice is for a spell/);
  assert.match(ok(await p.call("save", { source: "Command", by: "Tomas", targets: ["Orc"], choice: "Grovel" })), /Grovel: on its next turn .* Prone/);
  assert.equal(left(p, 1), 1);
  const q = play(mine(caster()), seeded(3));
  ok(await q.call("save", { source: "Blindness/Deafness", by: "Tomas", targets: ["Orc"], choice: "deafened" }));
  assert.ok(has(q, "orc", "Deafened"));
  const l = q.m.scene.lasting!.find((x) => x.name === "Blindness/Deafness")!;
  assert.deepEqual([l.left, l.repeat?.ability], [9, "con"]);
});

test("Ensnaring Strike: a Bonus Action, Restrained by concentration, 1d6 a slot level at the start of its turns; a success ends the spell", async () => {
  const p = play(mine(caster()), seeded(3));
  ok(await p.call("save", { source: "Ensnaring Strike", by: "Tomas", targets: ["Orc"], level: 2 }));
  assert.equal(p.m.scene.turn!.bonus, "Ensnaring Strike");
  assert.equal(p.m.scene.turn!.magic, undefined);
  assert.deepEqual(p.m.scene.lasting!.find((x) => x.name === "Ensnaring Strike")!.tick, { dice: "2d6", type: "piercing" });
  const was = c(p.m.scene, "orc").hp;
  assert.match(ok(await p.call("turn", { actor: "Orc" })), /Ensnaring Strike: .*piercing/);
  assert.ok(c(p.m.scene, "orc").hp < was);
  const q = play(mine(caster(1)), seeded(3));
  assert.match(ok(await q.call("save", { source: "Ensnaring Strike", by: "Tomas", targets: ["Orc"] })), /concentration on Ensnaring Strike ends \(it holds no one\)/);
  assert.equal(c(q.m.scene, "pc").concentrating, undefined);
});

test("Grease stays a minute without concentration: its later saves cost nothing, on any turn", async () => {
  const p = play(mine(caster()), seeded(3));
  ok(await p.call("save", { source: "Grease", by: "Tomas", targets: ["Orc"] }));
  assert.ok(has(p, "orc", "Prone"));
  assert.equal(c(p.m.scene, "pc").concentrating, undefined);
  ok(await p.call("turn", { actor: "Goblin" }));
  ok(await p.call("save", { source: "Grease", by: "Tomas", targets: ["Goblin"] }));
  assert.equal(left(p, 1), 1);
});

test("a spell with no save as it appears is cast with act; Stinking Cloud poisons to the end of the creature's own turn", async () => {
  const p = play(mine(caster()), seeded(3));
  assert.match(ok(await p.call("act", { who: "Tomas", action: "Magic", spell: "Stinking Cloud" })), /is in place/);
  assert.deepEqual([left(p, 3), c(p.m.scene, "pc").concentrating, p.m.scene.turn!.magic], [1, "Stinking Cloud", "Stinking Cloud"]);
  ok(await p.call("turn", { actor: "Goblin" }));
  assert.match(ok(await p.call("save", { source: "Stinking Cloud", by: "Tomas", targets: ["Goblin"] })), /Poisoned until the end of its turn/);
  assert.equal(left(p, 3), 1);
  ok(await p.call("turn", { actor: "Orc" }));
  assert.ok(!has(p, "goblin", "Poisoned"));
});

test("Guardian of Faith: 20 Radiant, half on a success, and it vanishes at 60", async () => {
  const p = play(mine(caster()), seeded(3));
  ok(await p.call("act", { who: "Tomas", action: "Magic", spell: "Guardian of Faith" }));
  assert.match(ok(await p.call("save", { source: "Guardian of Faith", by: "Tomas", targets: ["Orc", "Goblin"] })), /can deal 20 more damage/);
  assert.equal(c(p.m.scene, "orc").hp, 180);
  ok(await p.call("turn", { actor: "Orc" }));
  assert.match(ok(await p.call("save", { source: "Guardian of Faith", by: "Tomas", targets: ["Orc"] })), /it vanishes/);
  assert.equal(left(p, 4), 1);
  assert.ok(!p.m.scene.lasting?.some((l) => l.name === "Guardian of Faith"));
});

test("Phantasmal Killer: Disadvantage while it lasts, the damage again on each failed save at the turn's end, over on a success", async () => {
  const p = play(mine(caster()), seeded(3));
  assert.match(ok(await p.call("save", { source: "Phantasmal Killer", by: "Tomas", targets: ["Orc"] })), /4d10/);
  const l = p.m.scene.lasting!.find((x) => x.name === "Phantasmal Killer")!;
  assert.deepEqual([l.repeat?.hurt, l.mods?.own], [{ dice: "4d10", type: "psychic" }, "disadvantage"]);
  ok(await p.call("turn", { actor: "Orc" }));
  const was = c(p.m.scene, "orc").hp;
  assert.match(ok(await p.call("turn", { actor: "Tomas" })), /Phantasmal Killer: .*fail.*psychic/);
  assert.ok(c(p.m.scene, "orc").hp < was);
  l.repeat!.dc = 1; // (the fixture's scene: the next save succeeds)
  p.m.scene.lasting!.find((x) => x.name === "Phantasmal Killer")!.repeat!.dc = 1;
  ok(await p.call("turn", { actor: "Orc" }));
  assert.match(ok(await p.call("turn", { actor: "Tomas" })), /Phantasmal Killer ends on Orc.*concentration on Phantasmal Killer ends/);
});

test("Flesh to Stone: three failures petrify, counted by the turn tool; a Construct succeeds", async () => {
  const p = play(mine(caster()), seeded(3));
  ok(await p.call("save", { source: "Flesh to Stone", by: "Tomas", targets: ["Orc"] }));
  assert.ok(has(p, "orc", "Restrained"));
  let text = "";
  for (let i = 0; i < 3; i++) { ok(await p.call("turn", { actor: "Orc" })); text = ok(await p.call("turn", { actor: "Tomas" })); }
  assert.match(text, /3 of 3 failures\) Orc is Petrified/);
  assert.ok(has(p, "orc", "Petrified") && !has(p, "orc", "Restrained"));
  const q = play(mine(set(caster(), "orc", { type: "construct" })), seeded(3));
  assert.match(ok(await q.call("save", { source: "Flesh to Stone", by: "Tomas", targets: ["Orc"] })), /succeeds automatically/);
});

test("Dominate Person: the save again only when it takes damage, with no Advantage", async () => {
  const p = play(mine(caster()), seeded(3));
  ok(await p.call("save", { source: "Dominate Person", by: "Tomas", targets: ["Orc"] }));
  ok(await p.call("turn", { actor: "Orc" }));
  assert.doesNotMatch(ok(await p.call("turn", { actor: "Goblin" })), /Dominate Person/); // no save at its turn's end
  const text = ok(await p.call("damage", { targets: ["Orc"], damage: [{ dice: "1", type: "fire" }] }));
  assert.match(text, /Dominate Person: Orc WIS save/);
  assert.doesNotMatch(text, /Advantage/);
});

test("Confusion: the turn tool rolls the d10 at the start of each of its turns", async () => {
  const p = play(mine(caster()), seeded(3));
  ok(await p.call("save", { source: "Confusion", by: "Tomas", targets: ["Orc"] }));
  assert.match(ok(await p.call("turn", { actor: "Orc" })), /Confusion: Orc rolls \d+ on the d10: it /);
});

test("Fear: a later save asked with choice repeat ends it on a success, at no cost", async () => {
  const p = play(mine(caster()), seeded(3));
  ok(await p.call("save", { source: "Fear", by: "Tomas", targets: ["Orc"] }));
  assert.ok(has(p, "orc", "Frightened"));
  no(await p.call("save", { source: "Fear", by: "Goblin", targets: ["Orc"], choice: "repeat", dc: 1 }), /isn't concentrating/);
  set(p.m.scene, "pc", { spellDc: 1 });
  ok(await p.call("turn", { actor: "Orc" }));
  assert.match(ok(await p.call("save", { source: "Fear", by: "Tomas", targets: ["Orc"], choice: "repeat" })), /Fear ends on Orc/);
  assert.ok(!has(p, "orc", "Frightened"));
  assert.equal(left(p, 3), 1);
});

test("Divine Word: a Bonus Action, and a failure goes by the creature's Hit Points", async () => {
  const s = caster();
  set(s, "orc", { hp: 35 }); set(s, "goblin", { hp: 18 });
  const p = play(mine(s), seeded(3));
  const text = ok(await p.call("save", { source: "Divine Word", by: "Tomas", targets: ["Orc", "Goblin"] }));
  assert.match(text, /Orc \(35 HP\) is Blinded, Deafened for 10 minutes/);
  assert.match(text, /Goblin dies/);
  assert.equal(p.m.scene.turn!.bonus, "Divine Word");
});

test("Delayed Blast Fireball: the bead gains 1d6 each of its caster's turns, and the blast ends the spell", async () => {
  const p = play(mine(caster()), seeded(3));
  ok(await p.call("act", { who: "Tomas", action: "Magic", spell: "Delayed Blast Fireball" }));
  ok(await p.call("turn", { actor: "Orc" }));
  ok(await p.call("turn", { actor: "Tomas" }));
  const text = ok(await p.call("save", { source: "Delayed Blast Fireball", by: "Tomas", targets: ["Orc"] }));
  assert.match(text, /13d6/);
  assert.equal(c(p.m.scene, "pc").concentrating, undefined);
  assert.equal(left(p, 7), 1);
});

test("Wall of Fire, Heat Metal and Spike Growth: the damage with no save is the damage tool's, by name, at the slot's dice", async () => {
  const p = play(mine(caster()), seeded(3));
  ok(await p.call("save", { source: "Wall of Fire", by: "Tomas", targets: ["Orc"], level: 5 }));
  ok(await p.call("turn", { actor: "Orc" }));
  no(await p.call("damage", { source: "Wall of Fire", by: "Tomas", targets: ["Orc"], damage: [{ dice: "9d8", type: "fire" }] }), /dice are the tool's/);
  assert.match(ok(await p.call("damage", { source: "Wall of Fire", by: "Tomas", targets: ["Orc"] })), /6d8/);
  assert.equal(left(p, 5), 1);
  const q = play(mine(caster()), seeded(3));
  assert.match(ok(await q.call("damage", { source: "Heat Metal", by: "Tomas", targets: ["Orc"], level: 3 })), /3d8/);
  assert.deepEqual([left(q, 3), c(q.m.scene, "pc").concentrating], [1, "Heat Metal"]);
  ok(await q.call("turn", { actor: "Orc" })); ok(await q.call("turn", { actor: "Tomas" }));
  assert.match(ok(await q.call("damage", { source: "Heat Metal", by: "Tomas", targets: ["Orc"] })), /3d8/);
  assert.equal(q.m.scene.turn!.bonus, "Heat Metal");
  no(await q.call("damage", { source: "Spike Growth", by: "Goblin", targets: ["Orc"], damage: [{ dice: "2d4", type: "piercing" }] }), /not Goblin's turn/);
  const r = play(mine(caster()), seeded(3));
  ok(await r.call("act", { who: "Tomas", action: "Magic", spell: "Spike Growth" }));
  assert.match(ok(await r.call("damage", { source: "Spike Growth", by: "Tomas", targets: ["Orc"] })), /2d4/);
  assert.equal(left(r, 2), 1);
});

test("Sleet Storm breaks concentration; Contagion counts to three; Weird hurts again; Eyebite picks its effect", async () => {
  const s = caster();
  set(s, "orc", { concentrating: "Bless" });
  const p = play(mine(s), seeded(3));
  // (C26) Sleet Storm has no save as it appears: act casts it, then a creature that enters it or starts its turn there saves
  no(await p.call("save", { source: "Sleet Storm", by: "Tomas", targets: ["Orc"] }), /no save as it appears/);
  ok(await p.call("act", { who: "Tomas", action: "Magic", spell: "Sleet Storm" }));
  assert.match(ok(await p.call("save", { source: "Sleet Storm", by: "Tomas", targets: ["Orc"] })), /Orc's concentration on Bless ends \(Sleet Storm\)/);
  const q = play(mine(caster()), seeded(3));
  no(await q.call("save", { source: "Contagion", by: "Tomas", targets: ["Orc"] }), /needs choice: str, dex/);
  assert.match(ok(await q.call("save", { source: "Contagion", by: "Tomas", targets: ["Orc"], choice: "con" })), /11d8/);
  assert.deepEqual(q.m.scene.lasting!.find((x) => x.name === "Contagion")!.mods, { disSaves: ["con"] });
  let text = "";
  for (let i = 0; i < 3; i++) { ok(await q.call("turn", { actor: "Orc" })); text = ok(await q.call("turn", { actor: "Tomas" })); }
  assert.match(text, /3 of 3 failures\) Contagion stays on Orc: no more saves/);
  assert.ok(has(q, "orc", "Poisoned"));
  const w = play(mine(caster()), seeded(3));
  ok(await w.call("save", { source: "Weird", by: "Tomas", targets: ["Orc", "Goblin"] }));
  assert.deepEqual(w.m.scene.lasting!.find((x) => x.name === "Weird")!.repeat!.hurt, { dice: "5d10", type: "psychic" });
  const e = play(mine(caster()), seeded(3));
  ok(await e.call("save", { source: "Eyebite", by: "Tomas", targets: ["Orc"], choice: "asleep" }));
  assert.ok(has(e, "orc", "Unconscious"));
  ok(await e.call("turn", { actor: "Orc" })); ok(await e.call("turn", { actor: "Tomas" }));
  ok(await e.call("save", { source: "Eyebite", by: "Tomas", targets: ["Goblin"], choice: "sickened" }));
  assert.deepEqual([has(e, "goblin", "Poisoned"), left(e, 6), e.m.scene.turn!.magic], [true, 1, "Eyebite"]);
});

test("the new rows aren't listed in the save description, and none shadows a core row", () => {
  const tools = dndTools(() => memory(scene()).session);
  for (const k of Object.keys(MORE_SAVES)) assert.equal(Object.hasOwn(SAVE_SPELLS, k), false, k);
  const told = `${tools.save.description} ${JSON.stringify(tools.save.inputSchema.toJSONSchema())}`;
  assert.ok(Object.values(MORE_SAVES).filter((d) => told.includes(d.name)).length <= 5, "save names a handful of the new rows as examples, not the list");
  assert.doesNotMatch(told, /Irresistible Dance|Insect Plague|Blade Barrier/);
});
