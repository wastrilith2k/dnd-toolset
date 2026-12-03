// C19: the shape-changing spells (Polymorph, Animal Shapes, Shapechange, True Polymorph) through dndTools with the schema parsed, each from its
// SRD sentence. Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed
// under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
import { test } from "node:test";
import assert from "node:assert/strict";
import { BEASTS } from "../src/beasts.ts";
import { HIGH_BEASTS } from "../src/beasts-high.ts";
import { seeded } from "../src/dice.ts";
import type { Rng } from "../src/dice.ts";
import { startTurn } from "../src/scene.ts";
import type { Form, Scene } from "../src/types.ts";
import { c, play, set, uses } from "./features-helpers.ts";
import { faces, scene } from "./helpers.ts";

const BAT = BEASTS["Giant Bat"]!, WOLF = BEASTS["Wolf"]!, BEAR = BEASTS["Brown Bear"]!;
const DRAGON: Form = { name: "Young Red Dragon", type: "dragon", cr: 10, hp: 178, ac: 18, size: "Large", attacks: [{ name: "Rend", toHit: 10, damage: [{ dice: "2d6+6", type: "slashing" }] }] };
const FROG_KING: Form = { name: "Frog King", type: "fey", cr: 0.5, hp: 20, ac: 12 };

/** Tomas (level 17, one slot each of levels 4, 8 and 9), a Goblin ally (level 5) and an Orc (CR 1/2) */
const table = (): Scene => {
  const s = scene();
  set(s, "pc", { level: 17, type: "humanoid", slots: [4, 8, 9].map((level) => ({ level, left: 1, max: 1 })), saves: { wis: 5 }, checks: { int: 4 }, traits: ["Evasion"] });
  set(s, "goblin", { level: 5, type: "humanoid", traits: ["Nimble Escape"], saves: { wis: 3 }, checks: { int: 2 } });
  set(s, "orc", { cr: 0.5, type: "humanoid", traits: ["Aggressive"] });
  return s;
};
const slot = (s: Scene, level: number) => c(s, "pc").slots!.find((x) => x.level === level)!.left;
const forms = (s: Scene) => (s.lasting ?? []).filter((l) => l.was);
/** the calls in order through the tools; out: each one's answer */
const run = async (s: Scene, calls: [string, object][], rng: Rng = faces()) => {
  const p = play(s, rng), out: Record<string, unknown>[] = [];
  for (const [tool, input] of calls) out.push(await p.call(tool, input));
  return { s: p.m.scene, out, m: p.m, p };
};
const poly = (target: string, form = "Giant Bat", more: object = {}): [string, object] => ["effect", { caster: "Tomas", name: "Polymorph", targets: [target], form, ...more }];
const fine = (out: Record<string, unknown>[]) => { for (const o of out) assert.equal(o.error, undefined); };

test("the Beast tables: Hit Points and all six modifiers on every Beast, the Beasts above CR 1 in HIGH_BEASTS", () => {
  for (const [name, b] of [...Object.entries(BEASTS), ...Object.entries(HIGH_BEASTS)]) {
    assert.ok(Number.isInteger(b.hp) && b.hp >= 1, name);
    for (const k of ["str", "dex", "con", "int", "wis", "cha"] as const) assert.equal(typeof b[k], "number", `${name} ${k}`);
  }
  assert.deepEqual([BAT.hp, BAT.int, BAT.wis, BAT.cha], [22, -4, 1, -2]);
  const ape = HIGH_BEASTS["Giant Ape"]!;
  assert.deepEqual([ape.size, ape.ac, ape.hp, ape.cr, ape.skills?.Athletics], ["Huge", 12, 168, 7, 9]);
  assert.deepEqual(HIGH_BEASTS["Polar Bear"]!.resist, ["cold"]);
  assert.ok(Object.values(HIGH_BEASTS).every((b) => b.cr > 1));
  assert.equal(Object.keys(HIGH_BEASTS).length, 20);
  assert.equal(Object.keys(BEASTS).length, 64);
  assert.ok(Object.values(BEASTS).every((b) => b.cr <= 1));
});

test("Polymorph on a willing creature: the Beast's statistics, its Hit Points as temporary HP, its own HP and creature type kept", async () => {
  const { s, out } = await run(table(), [poly("Goblin", "giant bat")]);
  fine(out);
  const g = c(s, "goblin");
  assert.equal(g.ac, BAT.ac);
  assert.deepEqual(g.attacks, BAT.attacks);
  assert.deepEqual([g.tempHp, g.hp, g.type, g.traits, g.size], [BAT.hp, 7, "humanoid", undefined, "Large"]);
  assert.equal(g.saves!.wis, BAT.wis);
  const l = forms(s)[0]!;
  assert.deepEqual([l.name, l.form, l.noSpells, l.tempEnds, l.conc], ["Polymorph", "Giant Bat", true, true, true]);
  assert.equal(c(s, "pc").concentrating, "Polymorph");
  assert.equal(slot(s, 4), 0);
  assert.match(String(out[0]!.text), /Giant Bat/);
});

test("Polymorph on an unwilling creature: a successful Wisdom save changes nothing on it, and the slot is spent", async () => {
  const { s, out } = await run(table(), [poly("Orc", "Frog", { dc: 15 })], faces([15, 20]));
  fine(out);
  assert.deepEqual(c(s, "orc"), c(table(), "orc"));
  assert.equal(slot(s, 4), 0);
  assert.equal(c(s, "pc").concentrating, undefined);
});

test("Polymorph on an unwilling creature: a failed save and it is the Beast", async () => {
  const { s } = await run(table(), [poly("Orc", "Frog", { dc: 15 })], faces([14, 20]));
  assert.equal(c(s, "orc").ac, BEASTS["Frog"]!.ac);
  assert.equal(c(s, "orc").tempHp, BEASTS["Frog"]!.hp);
  assert.equal(forms(s)[0]!.form, "Frog");
});

test("Polymorph's form is at most the target's Challenge Rating, or its level when it has none", async () => {
  const none = set(table(), "goblin", { level: undefined });
  for (const [s, call, why] of [[table(), poly("Orc", "Brown Bear"), /CR 1, above Orc's CR 1\/2/], [table(), poly("Goblin", "Giant Ape"), /CR 7, above Goblin's level 5/], [none, poly("Goblin"), /Challenge Rating or level/]] as const) {
    const r = await run(s, [call]);
    assert.match(String(r.out[0]!.error), why);
    assert.deepEqual(r.s, s);
    assert.equal(r.m.saves, 0);
  }
  fine((await run(table(), [poly("Goblin", "Giant Boar")])).out); // CR 2 for a level 5 creature
});

test("Polymorph takes a Beast, by a name the scene's forms or the Beast tables know", async () => {
  const s: Scene = { ...table(), forms: [{ name: "Ogre", type: "giant", cr: 2, hp: 68, ac: 11 }] };
  assert.match(String((await run(s, [poly("Goblin", "Ogre")])).out[0]!.error), /Beast/);
  const unknown = String((await run(s, [poly("Goblin", "Unicorn")])).out[0]!.error);
  assert.match(unknown, /isn't a form/);
  assert.match(unknown, /Giant Bat/);
  assert.doesNotMatch(unknown, /Giant Ape/); // only the Beasts that fit a level 5 creature
  assert.match(String((await run(table(), [["effect", { caster: "Tomas", name: "Polymorph", targets: ["Goblin"] }]])).out[0]!.error), /form/);
  const broken: Scene = { ...table(), forms: [{ name: "Blob", type: "beast", cr: 0, hp: 0, ac: 8 }] };
  assert.match(String((await run(broken, [poly("Goblin", "Blob")])).out[0]!.error), /Hit Points/);
});

test("damage past the form's temporary HP carries over to the creature and ends Polymorph", async () => {
  const { s, out } = await run(table(), [poly("Orc"), ["damage", { targets: ["Orc"], damage: [{ dice: "26", type: "slashing" }] }]]);
  fine(out);
  const o = c(s, "orc");
  assert.deepEqual([o.tempHp ?? 0, o.hp, o.ac, o.traits], [0, 11, 13, ["Aggressive"]]);
  assert.equal(s.lasting, undefined);
  assert.equal(c(s, "pc").concentrating, undefined);
  assert.match(String(out[1]!.text), /leaves its Giant Bat form/);
});

test("damage short of the temporary HP leaves the form", async () => {
  const { s } = await run(table(), [poly("Orc"), ["damage", { targets: ["Orc"], damage: [{ dice: "10", type: "slashing" }] }]]);
  assert.deepEqual([c(s, "orc").tempHp, c(s, "orc").hp, c(s, "orc").ac], [BAT.hp - 10, 15, BAT.ac]);
});

test("the caster's concentration ending ends the form, and what is left of its temporary HP vanishes", async () => {
  const { s, out } = await run(table(), [poly("Goblin"), ["end", { who: "Tomas" }]]);
  fine(out);
  assert.deepEqual(c(s, "goblin"), c(table(), "goblin"));
  assert.equal(c(s, "goblin").tempHp, undefined);
});

test("a polymorphed creature can't cast spells; its conditions, concentration and slots carry over and come back", async () => {
  const start = set(table(), "goblin", { concentrating: "Bless", conditions: ["Poisoned"], slots: [{ level: 1, left: 2, max: 2 }] });
  const { s, out } = await run(start, [poly("Goblin"), ["effect", { caster: "Goblin", name: "Bless", targets: ["Orc"] }]]);
  assert.match(String(out[1]!.error), /can't cast spells/);
  assert.deepEqual([c(s, "goblin").concentrating, c(s, "goblin").conditions, c(s, "goblin").slots], ["Bless", ["Poisoned"], undefined]);
  const back = (await run(s, [["end", { who: "Tomas" }]])).s;
  assert.deepEqual(c(back, "goblin"), c(start, "goblin"));
});

test("a spell's form doesn't end when its bearer is Incapacitated (Wild Shape's does)", async () => {
  const { s, out } = await run(table(), [poly("Orc"), ["condition", { who: "Orc", add: ["Stunned"] }]]);
  fine(out);
  assert.equal(c(s, "orc").ac, BAT.ac);
  assert.equal(forms(s).length, 1);
});

test("a creature reverts when it dies: one with no death saves at 0 HP, one with them only once it is dead", async () => {
  const shapes: [string, object] = ["effect", { caster: "Tomas", name: "Animal Shapes", targets: ["Goblin", "Orc"], form: "Wolf" }];
  const orc = await run(table(), [shapes, ["damage", { targets: ["Orc"], damage: [{ dice: `${WOLF.hp + 15}`, type: "slashing" }] }]]);
  fine(orc.out);
  assert.deepEqual([c(orc.s, "orc").hp, c(orc.s, "orc").ac, c(orc.s, "orc").traits], [0, 13, ["Aggressive"]]);
  assert.equal(forms(orc.s).length, 1); // the Goblin's
  const dying = await run(set(table(), "goblin", { deathSaves: { success: 0, fail: 0 } }), [shapes, ["damage", { targets: ["Goblin"], damage: [{ dice: `${WOLF.hp + 7}`, type: "slashing" }] }]]);
  assert.deepEqual([c(dying.s, "goblin").hp, c(dying.s, "goblin").dying, c(dying.s, "goblin").ac], [0, true, WOLF.ac]);
  const dead = await run(dying.s, [["damage", { targets: ["Goblin"], damage: [{ dice: "7", type: "slashing" }] }]]);
  assert.deepEqual([c(dead.s, "goblin").dead, c(dead.s, "goblin").ac, c(dead.s, "goblin").traits], [true, 13, ["Nimble Escape"]]);
  assert.equal(forms(dead.s).filter((l) => l.on === "goblin").length, 0);
});

test("a failed save against Moonbeam reverts a polymorphed creature, ending the spell", async () => {
  const { s, out } = await run(table(), [poly("Orc"), ["save", { targets: ["Orc"], dc: 40, source: "Moonbeam", by: "Goblin", free: true }]], seeded(1));
  fine(out);
  assert.deepEqual([c(s, "orc").ac, c(s, "orc").traits], [13, ["Aggressive"]]);
  assert.equal(c(s, "pc").concentrating, undefined);
});

test("Immutable Form: the creature can't shape-shift", async () => {
  const s = set(table(), "orc", { traits: ["Immutable Form"] });
  const r = await run(s, [poly("Orc")]);
  assert.match(String(r.out[0]!.error), /can't shape-shift/);
  assert.deepEqual(r.s, s);
});

test("a regenerating creature at 0 HP isn't transformed (the form would take its Regeneration), and one in a form that drops reverts with it", async () => {
  const troll = set(table(), "orc", { cr: 5, regenerate: { hp: 10, zero: true } });
  const down = set(structuredClone(troll), "orc", { hp: 0, conditions: ["Unconscious"] });
  assert.match(String((await run(down, [poly("Orc")])).out[0]!.error), /Regeneration/);
  const { s } = await run(troll, [poly("Orc"), ["damage", { targets: ["Orc"], damage: [{ dice: "40", type: "slashing" }] }]]);
  assert.deepEqual([c(s, "orc").hp, c(s, "orc").ac, c(s, "orc").regenerate, c(s, "orc").conditions, s.lasting], [0, 13, { hp: 10, zero: true }, ["Unconscious"], undefined]);
});

test("Animal Shapes: any number of willing creatures, a Large or smaller Beast of CR 4 or lower each, no concentration, their minds kept", async () => {
  const cast = (form: unknown): [string, object] => ["effect", { caster: "Tomas", name: "Animal Shapes", targets: ["Goblin", "Orc"], form }];
  const { s, out } = await run(table(), [cast("Wolf")]);
  fine(out);
  for (const id of ["goblin", "orc"]) assert.deepEqual([c(s, id).ac, c(s, id).tempHp, c(s, id).type], [WOLF.ac, WOLF.hp, "humanoid"]);
  assert.deepEqual([c(s, "pc").concentrating, slot(s, 8)], [undefined, 0]);
  assert.deepEqual(forms(s).map((l) => [l.left, l.noSpells, l.tempEnds, l.conc]), [[14399, true, undefined, undefined], [14399, true, undefined, undefined]]);
  const g = c(s, "goblin");
  assert.deepEqual([g.saves!.wis, g.checks!.int, g.saves!.dex, g.checks!.str], [3, 2, WOLF.dex, WOLF.str]);
  const two = (await run(table(), [cast(["Wolf", "Brown Bear"])])).s;
  assert.deepEqual([c(two, "goblin").ac, c(two, "orc").ac, c(two, "orc").tempHp], [WOLF.ac, BEAR.ac, BEAR.hp]);
  assert.match(String((await run(table(), [cast("Giant Ape")])).out[0]!.error), /CR 7, above 4/);
  assert.match(String((await run(table(), [cast("Elephant")])).out[0]!.error), /Large or smaller/);
  assert.match(String((await run(table(), [cast(["Wolf", "Wolf", "Wolf"])])).out[0]!.error), /one form|a form for each/);
});

test("Animal Shapes again: a Magic action, no slot, the first form's temporary HP as they are, and the original comes back at the end", async () => {
  const start = set(table(), "pc", { attacksPerAction: 1 });
  const first = await run(start, [["effect", { caster: "Tomas", name: "Animal Shapes", targets: ["Goblin", "Orc"], form: "Wolf" }], ["damage", { targets: ["Goblin"], damage: [{ dice: "3", type: "slashing" }] }]]);
  fine(first.out);
  const again = await run(startTurn(first.s, "pc", seeded(1)), [["effect", { caster: "Tomas", name: "Animal Shapes", targets: ["Goblin"], form: "Brown Bear" }]]);
  fine(again.out);
  assert.deepEqual([slot(again.s, 8), slot(again.s, 9), again.s.turn!.magic], [0, 1, "Animal Shapes"]);
  assert.deepEqual([c(again.s, "goblin").ac, c(again.s, "goblin").tempHp, forms(again.s).find((l) => l.on === "goblin")!.form], [BEAR.ac, WOLF.hp - 3, "Brown Bear"]);
  assert.equal(forms(again.s).length, 2);
  const twice = await run(again.s, [["effect", { caster: "Tomas", name: "Animal Shapes", targets: ["Goblin"], form: "Wolf" }]]);
  assert.match(String(twice.out[0]!.error), /Magic action/); // one a turn
  const left = await run(again.s, [["end", { who: "Goblin", what: "Animal Shapes" }]]);
  fine(left.out);
  assert.deepEqual([c(left.s, "goblin").ac, c(left.s, "goblin").traits, c(left.s, "goblin").tempHp], [13, ["Nimble Escape"], undefined]);
  assert.equal(c(left.s, "orc").ac, WOLF.ac);
});

test("Animal Shapes on its caster: it can still transform the targets again (no spell is cast)", async () => {
  const first = await run(table(), [["effect", { caster: "Tomas", name: "Animal Shapes", targets: ["Tomas", "Goblin"], form: "Wolf" }]]);
  fine(first.out);
  assert.equal(c(first.s, "pc").slots, undefined);
  const again = await run(first.s, [["effect", { caster: "Tomas", name: "Animal Shapes", targets: ["Tomas", "Goblin"], form: "Brown Bear" }]]);
  fine(again.out);
  assert.equal(c(again.s, "pc").ac, BEAR.ac);
  assert.match(String((await run(first.s, [poly("Orc")])).out[0]!.error), /can't cast spells/);
});

test("Animal Shapes doesn't end at 0 temporary HP", async () => {
  const { s } = await run(table(), [["effect", { caster: "Tomas", name: "Animal Shapes", targets: ["Orc"], form: "Wolf" }], ["damage", { targets: ["Orc"], damage: [{ dice: `${WOLF.hp + 5}`, type: "slashing" }] }]]);
  assert.deepEqual([c(s, "orc").ac, c(s, "orc").hp, c(s, "orc").tempHp], [WOLF.ac, 10, 0]);
});

test("Shapechange: a form from the scene, the caster's type, mind and spellcasting kept", async () => {
  const start: Scene = { ...table(), forms: [DRAGON, { ...DRAGON, name: "Lich", type: "undead" }, { ...DRAGON, name: "Ancient Red Dragon", cr: 18 }, { ...DRAGON, name: "Thing", type: undefined }] };
  const change = (form: string, more: object = {}): [string, object] => ["effect", { caster: "Tomas", name: "Shapechange", form, ...more }];
  const { s, out } = await run(start, [change("young red dragon"), ["heal", { targets: ["Tomas"], spell: "Cure Wounds", by: "Tomas", level: 4, mod: 3 }]], faces([1, 8], [1, 8], [1, 8], [1, 8], [1, 8], [1, 8], [1, 8], [1, 8]));
  fine(out);
  const t = c(s, "pc");
  assert.deepEqual([t.ac, t.tempHp, t.type, t.saves!.wis, t.checks!.int, t.traits], [18, 178, "humanoid", 5, 4, undefined]);
  assert.deepEqual(t.attacks!.map((a) => a.name), ["Rend", "Eldritch Blast"]);
  assert.deepEqual([slot(s, 9), slot(s, 4), slot(s, 8)], [0, 0, 1]); // its own slots, spent in the form
  assert.deepEqual([forms(s)[0]!.noSpells, forms(s)[0]!.conc, t.concentrating], [undefined, true, "Shapechange"]);
  const back = (await run(s, [["end", { who: "Tomas" }]])).s;
  assert.deepEqual([c(back, "pc").ac, slot(back, 4), slot(back, 9), c(back, "pc").traits], [15, 0, 0, ["Evasion"]]); // a slot spent in the form stays spent
  assert.match(String((await run(start, [change("Lich")])).out[0]!.error), /Construct or an Undead/);
  assert.match(String((await run(start, [change("Thing")])).out[0]!.error), /creature type/);
  assert.match(String((await run(start, [change("Ancient Red Dragon")])).out[0]!.error), /CR 18, above Tomas's level 17/);
  assert.match(String((await run(start, [change("Young Red Dragon", { targets: ["Goblin"] })])).out[0]!.error), /on Tomas only/);
});

test("Shapechange again: a Magic action into another form, no slot, the first form's temporary HP", async () => {
  const start: Scene = { ...set(table(), "pc", { attacksPerAction: 1 }), forms: [DRAGON] };
  const first = await run(start, [["effect", { caster: "Tomas", name: "Shapechange", form: "Young Red Dragon" }]]);
  const again = await run(startTurn(first.s, "pc", seeded(1)), [["effect", { caster: "Tomas", name: "Shapechange", form: "Giant Ape" }]]);
  fine(again.out);
  const t = c(again.s, "pc");
  assert.deepEqual([t.ac, t.tempHp, t.concentrating, again.s.turn!.magic, forms(again.s).length, forms(again.s)[0]!.form], [12, 178, "Shapechange", "Shapechange", 1, "Giant Ape"]);
  assert.deepEqual(t.attacks!.map((a) => a.name), ["Fist", "Eldritch Blast"]);
  assert.equal(c((await run(again.s, [["end", { who: "Tomas" }]])).s, "pc").ac, 15);
});

test("True Polymorph: any creature of the target's CR or lower, its creature type the form's, and it lasts at 0 temporary HP", async () => {
  const start: Scene = { ...table(), forms: [FROG_KING, { ...DRAGON }] };
  const cast = (form: string, more: object = {}): [string, object] => ["effect", { caster: "Tomas", name: "True Polymorph", targets: ["Orc"], form, ...more }];
  const { s, out } = await run(start, [cast("Frog King", { dc: 15 }), ["damage", { targets: ["Orc"], damage: [{ dice: "25", type: "slashing" }] }]], faces([3, 20]));
  fine(out);
  assert.deepEqual([c(s, "orc").type, c(s, "orc").tempHp, c(s, "orc").hp, c(s, "orc").ac], ["fey", 0, 10, 12]);
  assert.equal(forms(s)[0]!.noSpells, true);
  assert.match(String((await run(start, [cast("Young Red Dragon")])).out[0]!.error), /CR 10, above Orc's CR 1\/2/);
});

test("True Polymorph kept for its full duration lasts until dispelled: permanent", async () => {
  const start: Scene = { ...table(), forms: [FROG_KING] };
  const made = await run(start, [["effect", { caster: "Tomas", name: "True Polymorph", targets: ["Orc"], form: "Frog King" }]]);
  assert.match(String((await run(start, [["effect", { caster: "Tomas", name: "True Polymorph", permanent: true }]])).out[0]!.error), /concentrat/);
  const { s, out } = await run(made.s, [["effect", { caster: "Tomas", name: "True Polymorph", permanent: true }], ["condition", { who: "Tomas", add: ["Stunned"] }]]);
  fine(out);
  assert.deepEqual([c(s, "pc").concentrating, forms(s)[0]!.conc, c(s, "orc").ac, slot(s, 9)], [undefined, undefined, 12, 0]);
  const rested = (await run(set(s, "pc", { conditions: undefined }), [["rest", { kind: "long", who: ["Orc"] }]])).s;
  assert.equal(c(rested, "orc").ac, 12); // until dispelled: a rest doesn't end it
  const ended = await run(s, [["end", { who: "Orc", what: "True Polymorph" }]]);
  fine(ended.out);
  assert.deepEqual([c(ended.s, "orc").ac, c(ended.s, "orc").type, ended.s.lasting], [13, "humanoid", undefined]);
  assert.match(String((await run(table(), [poly("Orc", "Frog", { permanent: true })])).out[0]!.error), /permanent/);
});

test("one form at a time: Polymorph over a Wild Shape ends the Wild Shape, and the creature's own statistics come back", async () => {
  const druid = set(table(), "pc", { wild: { level: 8, left: 2 }, attacks: [{ name: "Quarterstaff", toHit: 5, damage: [{ dice: "1d6+3", type: "bludgeoning" }] }] });
  const { s, out } = await run(druid, [["wild_shape", { who: "Tomas", beast: "Wolf" }], ["effect", { caster: "Goblin", name: "Polymorph", targets: ["Tomas"], form: "Giant Bat", free: true }]]);
  fine(out);
  assert.deepEqual(forms(s).map((l) => l.name), ["Polymorph"]);
  assert.equal(c(s, "pc").tempHp, BAT.hp);
  const back = (await run(s, [["end", { who: "Goblin" }]])).s;
  assert.deepEqual([c(back, "pc").ac, c(back, "pc").attacks![0]!.name, c(back, "pc").wild], [15, "Quarterstaff", { level: 8, left: 1 }]);
});

test("Legendary Resistance and limited uses go with the stat block and come back as they were", async () => {
  const start = set(table(), "orc", { legendary: 3, uses: [{ name: "Fire Breath", left: 1, max: 2 }] });
  const { s, out } = await run(start, [poly("Orc"), ["save", { targets: ["Orc"], ability: "dex", dc: 30, conditions: ["Prone"] }]], seeded(3));
  fine(out);
  assert.deepEqual([c(s, "orc").legendary, c(s, "orc").uses, c(s, "orc").conditions], [undefined, [{ name: "Fire Breath", left: 0, max: 0, away: true }], ["Prone"]]);
  const back = c((await run(s, [["end", { who: "Tomas" }]])).s, "orc");
  assert.deepEqual([back.legendary, back.uses, back.conditions], [3, [{ name: "Fire Breath", left: 1, max: 2 }], ["Prone"]]);
});

test("a rest ends a timed form first: the creature's own Constitution pays for its Hit Point Dice", async () => {
  const start = set(table(), "goblin", { hp: 1, hitDice: [{ die: 8, left: 1, max: 1 }], checks: { con: 2 } });
  const { s, out } = await run(start, [poly("Goblin"), ["rest", { kind: "short", who: ["Goblin"], spend: [{ who: "Goblin", count: 1 }] }]], faces([4, 8]));
  fine(out);
  assert.deepEqual([c(s, "goblin").hp, c(s, "goblin").ac, s.lasting], [7, 13, undefined]);
});

test("Heightened Spell on Polymorph's save rides the existing path", async () => {
  const start = set(table(), "pc", { sorcery: { left: 5, max: 5 }, metamagic: ["Heightened"] });
  const { s, out } = await run(start, [poly("Orc", "Frog", { dc: 15, metamagic: ["Heightened"] })], faces([15, 20], [3, 20]));
  fine(out);
  assert.equal(c(s, "orc").ac, BEASTS["Frog"]!.ac);
  assert.ok(c(s, "pc").sorcery!.left < 5);
});

test("the tool: an {error} saves nothing, and form is only for the four spells", async () => {
  const bad = await run(table(), [["effect", { caster: "Tomas", name: "Bless", targets: ["Goblin"], form: "Wolf" }]]);
  assert.match(String(bad.out[0]!.error), /form is for/);
  assert.equal(bad.m.saves, 0);
  const ok = await run(table(), [poly("Goblin")]);
  assert.equal(ok.m.saves, 1);
  assert.match(String((await run(table(), [["effect", { caster: "Tomas", name: "Polymorph", targets: ["Goblin"], form: { name: "Wolf", ac: 30 } }]])).out[0]!.error), /form/); // names only: the model types no stat block
});

test("the saved original survives a JSON round trip", async () => {
  const cast = await run(set(table(), "goblin", { resist: ["cold"] }), [poly("Goblin")]);
  const stored = JSON.parse(JSON.stringify(cast.s)) as Scene;
  assert.deepEqual(stored, cast.s);
  const a = (await run(stored, [["end", { who: "Tomas" }]])).s, b = (await run(cast.s, [["end", { who: "Tomas" }]])).s;
  assert.deepEqual(a, b);
  assert.deepEqual(c(a, "goblin"), JSON.parse(JSON.stringify(c(set(table(), "goblin", { resist: ["cold"] }), "goblin"))));
});

test("an effect's Resistance survives the swap; the creature's own goes with its stat block", async () => {
  // (an effect custom Lasting stands in for Warding Bond's resist: ["all"], which C18 builds: both reach damage through armored, not the Combatant)
  const start = set(table(), "goblin", { resist: ["cold"], hp: 30, maxHp: 30 });
  const hit = (type: string): [string, object] => ["damage", { targets: ["Goblin"], damage: [{ dice: "10", type }] }];
  const { s, out } = await run(start, [["effect", { caster: "Orc", name: "Ward of Flame", targets: ["Goblin"], custom: { resist: ["fire"] } }], poly("Goblin"), hit("fire"), hit("cold")]);
  fine(out);
  assert.deepEqual([c(s, "goblin").tempHp, c(s, "goblin").resist], [BAT.hp - 5 - 10, undefined]);
  const back = await run(s, [["end", { who: "Tomas" }], hit("cold")]);
  assert.deepEqual([c(back.s, "goblin").hp, c(back.s, "goblin").resist], [25, ["cold"]]);
});

// the review of 394232d, and what C18 brought (Warding Bond, a readied spell, Sanctuary, Mirror Image)

test("in a form a creature's own limited uses aren't the form's: Action Surge, Rage, Second Wind, Lay on Hands and its own action are refused, and come back unspent", async () => {
  const own = [uses("Rage", 1, 2), uses("Action Surge", 1, 1), uses("Second Wind", 1, 1), uses("Lay on Hands", 10, 10), uses("Fire Breath", 1, 1)];
  const start = set(table(), "goblin", { uses: structuredClone(own), attacksPerAction: 2 });
  // (the Goblin's own tracked turn: its one attack is counted, so a second needs Action Surge)
  const { s, out } = await run(startTurn((await run(start, [poly("Goblin")])).s, "goblin", seeded(1)), [["roll", { dice: "1d4" }],
    ["attack", { attacker: "Goblin", attack: "Bite", target: "Orc" }],
    ["attack", { attacker: "Goblin", attack: "Bite", target: "Orc", extraAction: true }],
    ["effect", { caster: "Goblin", name: "Rage" }],
    ["heal", { by: "Goblin", targets: ["Goblin"], source: "Second Wind", dice: "1d10+5" }],
    ["heal", { by: "Goblin", targets: ["Goblin"], source: "Lay on Hands", amount: 5 }],
    ["save", { by: "Goblin", source: "Fire Breath", ability: "dex", dc: 13, targets: ["Orc"], damage: [{ dice: "2d6", type: "fire" }] }]], seeded(7));
  fine(out.slice(0, 2));
  for (const o of out.slice(2)) assert.match(String(o.error), /is in another form: .* is its true form's/);
  assert.deepEqual(forms(s).length, 1);
  assert.equal((s.lasting ?? []).some((l) => l.name === "Rage"), false);
  assert.deepEqual(c((await run(s, [["end", { who: "Tomas" }]])).s, "goblin").uses, own);
});

test("Animal Shapes and Shapechange take no dc: willing creatures only", async () => {
  const { s, out } = await run(set(table(), "pc", { cr: 10 }), [["effect", { caster: "Tomas", name: "Animal Shapes", targets: ["Orc"], form: "Wolf", dc: 15 }], ["effect", { caster: "Tomas", name: "Shapechange", form: "Wolf", dc: 15 }]]);
  assert.match(String(out[0]!.error), /willing creatures only/);
  assert.match(String(out[1]!.error), /its caster only/);
  assert.deepEqual([forms(s).length, slot(s, 8), slot(s, 9)], [0, 1, 1]);
});

test("transforming again takes a different form", async () => {
  const shapes = (form: string): [string, object] => ["effect", { caster: "Tomas", name: "Animal Shapes", targets: ["Goblin"], form }];
  const { s, out } = await run(table(), [shapes("Wolf"), shapes("wolf"), shapes("Giant Bat")]);
  assert.match(String(out[1]!.error), /already a Wolf/);
  assert.deepEqual([out[2]!.error, forms(s)[0]!.form], [undefined, "Giant Bat"]);
});

test("temporary HP replaced by none end Polymorph, as damage does", async () => {
  const { s, out } = await run(table(), [poly("Goblin"), ["heal", { targets: ["Goblin"], temp: true, amount: 0, replaceTemp: true }]]);
  fine(out);
  assert.match(String(out[1]!.text), /Polymorph ends on Goblin \(no temporary HP left\)/);
  assert.deepEqual([forms(s).length, c(s, "goblin").ac, c(s, "goblin").tempHp], [0, 13, undefined]);
});

test("Warding Bond on a polymorphed creature: its Resistance stays, and the form ends before the caster takes its share", async () => {
  const start = set(table(), "goblin", { hp: 30, maxHp: 30 });
  const hit = (n: number): [string, object] => ["damage", { targets: ["Goblin"], damage: [{ dice: String(n), type: "fire" }] }];
  const { s, out } = await run(start, [["effect", { caster: "Orc", name: "Warding Bond", targets: ["Goblin"], free: true }], poly("Goblin"), hit(10), hit(40)]);
  fine(out);
  assert.deepEqual([c(s, "goblin").hp, c(s, "goblin").tempHp, c(s, "orc").hp, forms(s).length], [30 - (20 - (BAT.hp - 5)), undefined, 15 - 5 - 20 < 0 ? 0 : 15 - 5 - 20, 0]);
  assert.match(String(out[3]!.text), /Polymorph ends on Goblin \(no temporary HP left\)\..*Warding Bond: Orc takes the same 20/);
});

test("a spell held readied when its caster is polymorphed: the hold and its concentration stay, the release is refused, and a Beast readies no spell", async () => {
  const start = set(table(), "pc", { slots: [{ level: 3, left: 1, max: 1 }] });
  const { s, out } = await run(start, [["act", { who: "Tomas", action: "Ready", spell: "Fireball", level: 3 }], ["effect", { caster: "Orc", name: "Polymorph", targets: ["Tomas"], form: "Giant Bat", free: true }],
    ["save", { by: "Tomas", source: "Fireball", dc: 15, targets: ["Orc"] }], ["act", { who: "Tomas", action: "Ready", spell: "Fire Bolt", extraAction: true }]]);
  fine(out.slice(0, 2));
  assert.match(String(out[2]!.error), /is in a Polymorph: it can't cast spells/);
  assert.match(String(out[3]!.error), /can't cast spells/);
  assert.deepEqual([c(s, "pc").concentrating, (s.lasting ?? []).filter((l) => l.held).length, forms(s).length], ["Fireball", 1, 1]);
});

test("Sanctuary and Mirror Image stay on a creature that takes a form, and its Bite ends its Sanctuary", async () => {
  const start = set(set(table(), "pc", { slots: [{ level: 2, left: 1, max: 1 }] }), "orc", { attacks: [{ name: "Greataxe", toHit: 5, damage: [{ dice: "1d12+3", type: "slashing" }] }] });
  const cast: [string, object][] = [["effect", { caster: "Tomas", name: "Mirror Image" }], ["effect", { caster: "Goblin", name: "Sanctuary", targets: ["Tomas"], dc: 30, free: true }],
    ["effect", { caster: "Goblin", name: "Polymorph", targets: ["Tomas"], form: "Giant Bat", free: true }]];
  // Sanctuary: the Orc's WIS save (a 2) fails against DC 30, and its attack is lost
  const lost = await run(start, [...cast, ["attack", { attacker: "Orc", attack: "Greataxe", target: "Tomas" }]], faces([2, 20]));
  fine(lost.out);
  assert.deepEqual([lost.out[3]!.hit, c(lost.s, "pc").tempHp], [false, BAT.hp]);
  assert.match(String(lost.out[3]!.text), /Sanctuary: .*is lost/);
  // the Beast's own attack ends its Sanctuary; then a hit on it rolls Mirror Image's d6s, and a duplicate takes it
  const bit = await run(start, [...cast, ["attack", { attacker: "Tomas", attack: "Bite", target: "Orc" }], ["attack", { attacker: "Orc", attack: "Greataxe", target: "Tomas" }]], faces([15, 20], [3, 6], [19, 20], [5, 6], [1, 6], [1, 6]));
  fine(bit.out);
  assert.match(String(bit.out[3]!.text), /Sanctuary ends on Tomas/);
  assert.deepEqual([bit.out[4]!.hit, c(bit.s, "pc").tempHp, (bit.s.lasting ?? []).find((l) => l.images)?.images, forms(bit.s).length], [false, BAT.hp, 2, 1]);
});
