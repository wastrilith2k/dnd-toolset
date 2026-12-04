// C20 (docs/plans/2026-12-04-c20-economy-and-nonsense.md), the evaluation's findings 2 and 3: a spell with no save, attack, modifier or
// concentration is cast through act (its slot, its casting time, the turn's one slot), Dispel Magic ends spells through it, and a level given
// always means a casting. Through dndTools with the schema parsed. Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the
// Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
import { test } from "node:test";
import assert from "node:assert/strict";
import { faces } from "./helpers.ts";
import { seeded } from "../src/dice.ts";
import { c, fight, mine, play, set, uses } from "./features-helpers.ts";
import type { Combatant, Lasting, Scene } from "../src/types.ts";

const slots = () => [{ level: 1, left: 2, max: 2 }, { level: 2, left: 2, max: 2 }, { level: 3, left: 2, max: 2 }, { level: 4, left: 1, max: 1 }, { level: 7, left: 1, max: 1 }];
const caster = (more: Partial<Combatant> = {}) => set(fight(), "pc", { slots: slots(), checks: { str: 3, dex: 3, int: 4, con: 2 }, ...more });
const left = (s: Scene, level: number) => c(s, "pc").slots!.find((x) => x.level === level)!.left;
const ok = (out: Record<string, unknown>) => { assert.equal(out.error, undefined, String(out.error)); return out; };
const no = (out: Record<string, unknown>, re: RegExp) => assert.match(String(out.error), re);
const ball = { targets: ["Orc"], dc: 13, source: "Fireball", by: "Tomas" };

// finding 2: "Most spells require the Magic action to cast, but some spells require a Bonus Action, a Reaction"
test("Misty Step through act: its Bonus Action and a level 2 slot, whatever the call says of its casting time; then no second slot that turn", async () => {
  const p = play(mine(caster()), seeded(3));
  const out = ok(await p.call("act", { who: "Tomas", action: "Magic", spell: "misty step" }));
  assert.deepEqual([left(p.m.scene, 2), p.m.scene.turn?.bonus, p.m.scene.turn?.slot, p.m.scene.turn?.magic], [1, "Misty Step", "Misty Step", undefined]);
  assert.match(String(out.text), /Bonus Action.*Misty Step.*Level 2 slot spent/);
  no(await p.call("save", ball), /only one spell slot/);
  ok(await p.call("attack", { attacker: "Tomas", attack: "Fire Bolt", target: "Orc" })); // a cantrip, with the action still free
});

test("Dimension Door through act: the Magic action and a level 4 slot; upcast with level; below its level refused", async () => {
  const p = play(mine(caster()), seeded(3));
  no(await p.call("act", { who: "Tomas", action: "Magic", spell: "Dimension Door", level: 3 }), /level 4/);
  ok(await p.call("act", { who: "Tomas", action: "Magic", spell: "Dimension Door" }));
  assert.deepEqual([left(p.m.scene, 4), p.m.scene.turn?.magic, p.m.scene.turn?.slot], [0, "Dimension Door", "Dimension Door"]);
  no(await p.call("attack", { attacker: "Tomas", attack: "Greatsword", target: "Orc" }), /Magic action/);
  const q = play(mine(caster()), seeded(3));
  ok(await q.call("act", { who: "Tomas", action: "Magic", spell: "Dimension Door", level: 7 }));
  assert.deepEqual([left(q.m.scene, 4), left(q.m.scene, 7)], [1, 0]);
});

test("Feather Fall through act: the Reaction and a level 1 slot, off the caster's turn; once a round", async () => {
  const p = play(mine(caster(), "orc"), seeded(3));
  ok(await p.call("act", { who: "Tomas", action: "Reaction", spell: "Feather Fall" }));
  assert.deepEqual([left(p.m.scene, 1), c(p.m.scene, "pc").reacted], [1, true]);
  no(await p.call("act", { who: "Tomas", action: "Reaction", spell: "Feather Fall" }), /reaction/);
  assert.equal(left(p.m.scene, 1), 1);
});

test("A plain cast is refused off the caster's turn, with no slot left, in a Rage, and for a spell another tool resolves", async () => {
  const off = play(mine(caster(), "orc"), seeded(3));
  no(await off.call("act", { who: "Tomas", action: "Magic", spell: "Misty Step" }), /not Tomas's turn/);
  no(await off.call("act", { who: "Tomas", action: "Magic", spell: "Dimension Door" }), /not Tomas's turn/);
  const dry = play(mine(caster({ slots: [{ level: 2, left: 0, max: 2 }] })), seeded(3)), before = JSON.stringify(dry.m.scene);
  no(await dry.call("act", { who: "Tomas", action: "Magic", spell: "Misty Step" }), /no level 2 slot/);
  assert.equal(JSON.stringify(dry.m.scene), before);
  const rage: Lasting = { name: "Rage", by: "pc", on: "pc", noSpells: true };
  no(await play(mine({ ...caster(), lasting: [rage] }), seeded(3)).call("act", { who: "Tomas", action: "Magic", spell: "Misty Step" }), /Rage.*can't cast/);
  const p = play(mine(caster()), seeded(3));
  no(await p.call("act", { who: "Tomas", action: "Magic", spell: "Fireball", level: 3 }), /save/);
  no(await p.call("act", { who: "Tomas", action: "Magic", spell: "Bless" }), /effect/);
  no(await p.call("act", { who: "Tomas", action: "Magic", spell: "Cure Wounds" }), /heal/);
  no(await p.call("act", { who: "Tomas", action: "Magic", spell: "Fire Bolt" }), /attack/);
  no(await p.call("act", { who: "Tomas", action: "Dash", spell: "Misty Step" }), /spell/);
  assert.equal(p.m.scene.turn?.magic, undefined);
});

test("A spell the tables don't know is cast as the call says: its level's slot and the Magic action, a Bonus Action with bonus, none for a cantrip", async () => {
  const p = play(mine(caster()), seeded(3));
  const out = ok(await p.call("act", { who: "Tomas", action: "Magic", spell: "Arcane Lock", level: 2 }));
  assert.deepEqual([left(p.m.scene, 2), p.m.scene.turn?.magic], [1, "Arcane Lock"]);
  assert.match(String(out.text), /Level 2 slot spent/);
  const q = play(mine(caster()), seeded(3));
  ok(await q.call("act", { who: "Tomas", action: "Magic", spell: "Shillelagh", bonus: true }));
  assert.deepEqual([q.m.scene.turn?.bonus, q.m.scene.turn?.magic, q.m.scene.turn?.slot], ["Shillelagh", undefined, undefined]);
  const r = play(mine(caster()), seeded(3)), light = ok(await r.call("act", { who: "Tomas", action: "Magic", spell: "Light" }));
  assert.match(String(light.text), /cantrip/);
  assert.equal(r.m.scene.turn?.magic, "Light");
});

test("A plain cast listed in uses spends the use, and free: true spends nothing but the action", async () => {
  const p = play(mine(caster({ slots: undefined, uses: [{ ...uses("Misty Step", 1, 1) }] })), seeded(3));
  ok(await p.call("act", { who: "Tomas", action: "Magic", spell: "Misty Step" }));
  assert.equal(c(p.m.scene, "pc").uses![0]!.left, 0);
  const q = play(mine(caster()), seeded(3));
  ok(await q.call("act", { who: "Tomas", action: "Magic", spell: "Dimension Door", free: true }));
  assert.deepEqual([left(q.m.scene, 4), q.m.scene.turn?.magic], [1, "Dimension Door"]);
});

// "Any ongoing spell of level 3 or lower on the target ends. For each ongoing spell of level 4 or higher on the target, make an ability check
// using your spellcasting ability (DC 10 plus that spell's level)."
const spelled = (): Scene => ({ ...set(caster(), "goblin", { concentrating: "Ironhide" }), marks: [{ spell: "Hex", by: "goblin", on: "orc", die: "1d6", type: "necrotic" }],
  lasting: [{ name: "Bless", by: "goblin", on: "orc", mods: { attack: "+1d4" }, level: 1 }, { name: "Ironhide", by: "goblin", on: "orc", conc: true, mods: { resist: ["slashing"] }, level: 4 },
    { name: "Hold Person", by: "goblin", on: "orc", conditions: ["Paralyzed"] }, { name: "Rage", by: "orc", on: "orc", noSpells: true }, { name: "Bless", by: "goblin", on: "pc", mods: { attack: "+1d4" }, level: 1 }] });
const names = (s: Scene, on = "orc") => (s.lasting ?? []).filter((l) => l.on === on).map((l) => l.name);

test("Dispel Magic ends every spell of its slot's level or lower on the target, and rolls the caster's check for a higher one", async () => {
  const p = play(mine(set(spelled(), "orc", { conditions: ["Paralyzed"] })), faces([10, 20])); // 10 + 4 = 14 against DC 10 + 4
  const out = ok(await p.call("act", { who: "Tomas", action: "Magic", spell: "Dispel Magic", target: "Orc", ability: "int" }));
  assert.deepEqual([names(p.m.scene), p.m.scene.marks, left(p.m.scene, 3), p.m.scene.turn?.magic, c(p.m.scene, "goblin").concentrating], [["Rage"], undefined, 1, "Dispel Magic", undefined]);
  assert.deepEqual([names(p.m.scene, "pc"), c(p.m.scene, "orc").conditions], [["Bless"], undefined]); // another creature's Bless stays; Hold Person's Paralyzed goes
  assert.match(String(out.text), /Ironhide.*DC 14.*success/);
});

test("Dispel Magic's failed check leaves the higher spell; a slot of its level ends it with no roll; ability is asked only when a check is due", async () => {
  const p = play(mine(spelled()), faces([9, 20])); // 13 against DC 14
  no(await p.call("act", { who: "Tomas", action: "Magic", spell: "Dispel Magic", target: "Orc" }), /ability/);
  assert.equal(left(p.m.scene, 3), 2);
  ok(await p.call("act", { who: "Tomas", action: "Magic", spell: "Dispel Magic", target: "Orc", ability: "int" }));
  assert.deepEqual([names(p.m.scene), c(p.m.scene, "goblin").concentrating], [["Ironhide", "Rage"], "Ironhide"]);
  const q = play(mine(spelled()), faces());
  ok(await q.call("act", { who: "Tomas", action: "Magic", spell: "Dispel Magic", target: "Orc", level: 4 }));
  assert.deepEqual([names(q.m.scene), left(q.m.scene, 4)], [["Rage"], 0]);
  no(await play(mine(spelled()), faces()).call("act", { who: "Tomas", action: "Magic", spell: "Dispel Magic" }), /target/);
});

test("effect, save and mark record the slot a spell was cast with, for Dispel Magic", async () => {
  const p = play(mine(caster()), seeded(3));
  ok(await p.call("effect", { caster: "Tomas", name: "Bless", targets: ["Goblin"], level: 2 }));
  assert.equal(p.m.scene.lasting!.find((l) => l.name === "Bless")!.level, 2);
  const q = play(mine(caster()), seeded(3));
  ok(await q.call("mark", { caster: "Tomas", spell: "Hex", target: "Orc", level: 3 }));
  assert.equal(q.m.scene.marks![0]!.level, 3);
});

// finding 3: a level always means a casting
const wall = { targets: ["Orc"], dc: 13, ability: "dex", source: "Wall of Embers", by: "Tomas", damage: [{ dice: "5d8", type: "fire" }], concentration: true };

test("save: a concentration spell the table doesn't know needs its level; with it, the Magic action and the slot, once", async () => {
  const p = play(mine(caster()), seeded(3));
  no(await p.call("save", wall), /level/);
  ok(await p.call("save", { ...wall, level: 4 })); // no spell: true: the level says it is one
  assert.deepEqual([left(p.m.scene, 4), p.m.scene.turn?.magic, p.m.scene.turn?.slot, c(p.m.scene, "pc").concentrating], [0, "Wall of Embers", "Wall of Embers", "Wall of Embers"]);
  ok(await p.call("save", { ...wall, targets: ["Goblin"] })); // the running spell again: nothing more to pay
  assert.equal(left(p.m.scene, 4), 0);
});

test("save: a spell the table doesn't know is refused once the Magic action is taken; a listed use or free pays without a level", async () => {
  const p = play(mine(caster()), seeded(3));
  ok(await p.call("save", ball));
  no(await p.call("save", { ...wall, level: 4 }), /Magic action/);
  const q = play(mine(caster({ uses: [uses("Web of Fire", 1, 1)] })), seeded(3));
  ok(await q.call("save", { ...wall, source: "Web of Fire" }));
  assert.equal(c(q.m.scene, "pc").uses![0]!.left, 0);
  ok(await play(mine(caster()), seeded(3)).call("save", { ...wall, free: true }));
});

test("heal honours level: dice with a level are a spell's, its slot and the Magic action; refused with no caster or on a feature", async () => {
  const regen = { targets: ["Tomas"], dice: "4d8+15", level: 7, source: "Healing Spirit" }; // C22: Regenerate is now the tool's own; a spell it doesn't know
  const p = play(mine(caster()), seeded(3));
  no(await p.call("heal", regen), /by/);
  ok(await p.call("heal", { ...regen, by: "Tomas" }));
  assert.deepEqual([left(p.m.scene, 7), p.m.scene.turn?.magic], [0, "Healing Spirit"]);
  no(await p.call("heal", { ...regen, by: "Tomas" }), /Magic action/);
  const q = play(mine(caster({ uses: [uses("Second Wind", 1, 1)] })), seeded(3));
  no(await q.call("heal", { targets: ["Tomas"], dice: "1d10+5", source: "Second Wind", by: "Tomas", level: 1 }), /level/);
});

test("damage honours level: a source with by and level is a spell cast, its slot and the Magic action", async () => {
  const p = play(mine(caster()), seeded(3));
  no(await p.call("damage", { targets: ["Orc"], damage: [{ dice: "4d4", type: "slashing" }], source: "Cloud of Daggers", level: 2 }), /by/);
  ok(await p.call("damage", { targets: ["Orc"], damage: [{ dice: "4d4", type: "slashing" }], source: "Cloud of Daggers", level: 2, by: "Tomas" }));
  assert.deepEqual([left(p.m.scene, 2), p.m.scene.turn?.magic], [1, "Cloud of Daggers"]);
});

test("effect: level on a custom effect with no spellLevel is refused", async () => {
  const p = play(mine(caster()), seeded(3));
  no(await p.call("effect", { caster: "Tomas", name: "Ironhide", level: 4, custom: { resist: ["slashing"] } }), /spellLevel/);
});

test("Searing Smite needs the caster's spell save DC: the burn it promises always runs", async () => {
  const s = mine(set(caster(), "pc", { attacks: [{ name: "Greatsword", toHit: 30, damage: [{ dice: "2d6+3", type: "slashing" }] }] }));
  const p = play(s, seeded(3));
  ok(await p.call("attack", { attacker: "Tomas", attack: "Greatsword", target: "Orc" }));
  no(await p.call("smite", { caster: "Tomas", spell: "Searing Smite", level: 1 }), /dc/);
  assert.equal(left(p.m.scene, 1), 2);
  ok(await p.call("smite", { caster: "Tomas", spell: "Searing Smite", level: 1, dc: 13 }));
  assert.ok(p.m.scene.lasting!.find((l) => l.name === "Searing Smite")!.tick);
});
