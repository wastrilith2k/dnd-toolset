// A spell cast with the Ready action: held with Concentration, released by the spell's own tool with the Reaction
// (docs/plans/2026-12-03-c18-wards.md), through dndTools with the schema parsed first. Rules paraphrased from the System Reference Document 5.2.1
// by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
import { test } from "node:test";
import assert from "node:assert/strict";
import { faces } from "./helpers.ts";
import { seeded } from "../src/dice.ts";
import { c, fight, mine, play, set } from "./features-helpers.ts";
import type { Lasting, Scene } from "../src/types.ts";

const slots = () => [{ level: 1, left: 2, max: 2 }, { level: 2, left: 2, max: 2 }, { level: 3, left: 2, max: 2 }, { level: 4, left: 1, max: 1 }];
const caster = (more: Partial<Scene["combatants"][number]> = {}) => set(fight(), "pc", { attacksPerAction: 1, slots: slots(), ...more });
const held = (s: Scene) => (s.lasting ?? []).filter((l) => l.held);
const left = (s: Scene, level: number) => c(s, "pc").slots!.find((x) => x.level === level)!.left;
const ready = (spell: string, level?: number) => ({ who: "Tomas", action: "Ready", spell, ...(level ? { level } : {}) });
const d6 = (n: number) => Array.from({ length: n }, (): [number, number] => [3, 6]);
const ball = { targets: ["Orc", "Goblin"], dc: 13, source: "Fireball", by: "Tomas" };
const ok = (out: Record<string, unknown>) => { assert.equal(out.error, undefined, String(out.error)); return out; };

test("Ready with a spell: the action, the slot now, and the spell held with Concentration until the caster's next turn", async () => {
  const p = play(mine(caster()), faces());
  const out = ok(await p.call("act", ready("fireball", 3))), s = p.m.scene, l = held(s)[0]!;
  assert.deepEqual([left(s, 3), s.turn?.acted, c(s, "pc").concentrating, l.name, l.held, l.conc, l.left, l.on], [1, "Ready", "Fireball", "Fireball", { level: 3 }, true, 0, "pc"]);
  assert.match(String(out.text), /holds Fireball/);
});

test("Readying a spell ends the caster's earlier concentration, its Invisibility and a Sanctuary on it", async () => {
  const fx: Lasting[] = [{ name: "Bless", by: "pc", on: "goblin", conc: true, mods: { attack: "+1d4" } }, { name: "Hidden", by: "pc", on: "pc", conditions: ["Invisible"], attackEnds: true },
    { name: "Sanctuary", by: "goblin", on: "pc", left: 9, attackEnds: true, sanctuary: 13 }];
  const p = play(mine({ ...caster({ concentrating: "Bless", conditions: ["Invisible"] }), lasting: fx }), faces());
  ok(await p.call("act", ready("Fireball")));
  assert.deepEqual([(p.m.scene.lasting ?? []).map((l) => l.name), c(p.m.scene, "pc").conditions], [["Fireball"], undefined]);
});

test("A readied spell is released by its own tool: the Reaction, no slot, at the level it was readied with", async () => {
  for (const [level, dice] of [[3, 8], [4, 9]] as const) {
    const p = play(mine(caster()), faces(...d6(dice), [10, 20], [10, 20]));
    ok(await p.call("act", ready("Fireball", level)));
    ok(await p.call("turn", { actor: "Orc" }));
    const before = left(p.m.scene, level), out = ok(await p.call("save", ball)), s = p.m.scene;
    assert.deepEqual([left(s, level), c(s, "pc").reacted, held(s).length, c(s, "pc").concentrating, c(s, "orc").hp], [before, true, 0, undefined, 200 - 3 * dice]);
    assert.match(String(out.text), /Fireball, readied, is released: Tomas's Reaction/);
  }
});

test("A readied spell isn't released at another level, or with the Reaction already used", async () => {
  const p = play(mine(caster()), faces([10, 20], [3, 6], [4, 6]));
  ok(await p.call("act", ready("Fireball", 3)));
  ok(await p.call("turn", { actor: "Orc" }));
  assert.match(String((await p.call("save", { ...ball, level: 5 })).error), /level 3/);
  ok(await p.call("attack", { attacker: "Tomas", attack: "Greatsword", target: "Orc", reaction: true }));
  assert.match(String((await p.call("save", ball)).error), /has used its reaction/);
  assert.deepEqual([held(p.m.scene).length, left(p.m.scene, 3)], [1, 1]);
});

test("A readied spell is lost when its Concentration breaks, and when the caster's next turn starts", async () => {
  const p = play(mine(caster()), faces([10, 20], [7, 12], [2, 20], ...d6(8), [10, 20], [10, 20]));
  ok(await p.call("act", ready("Fireball", 3)));
  ok(await p.call("turn", { actor: "Orc" }));
  ok(await p.call("attack", { attacker: "Orc", attack: "Greataxe", target: "Tomas" }));
  assert.deepEqual([held(p.m.scene).length, c(p.m.scene, "pc").concentrating], [0, undefined]);
  assert.match(String((await p.call("save", ball)).error), /not Tomas's turn/, "(C20) a new casting is its own turn's");
  ok(await p.call("turn", { actor: "Tomas" }));
  const out = ok(await p.call("save", ball));
  assert.equal(left(p.m.scene, 3), 0, "a new casting: another slot");
  assert.doesNotMatch(String(out.text), /released/);
  const q = play(mine(caster()), faces());
  ok(await q.call("act", ready("Fireball", 3)));
  ok(await q.call("turn", { actor: "Orc" }));
  assert.equal(held(q.m.scene).length, 1);
  ok(await q.call("turn", { actor: "Tomas" }));
  assert.deepEqual([held(q.m.scene).length, c(q.m.scene, "pc").concentrating, left(q.m.scene, 3)], [0, undefined, 1]);
  const r = play(mine(caster()), faces());
  ok(await r.call("act", ready("Fireball", 3)));
  ok(await r.call("end", { who: "Tomas" }));
  assert.equal(held(r.m.scene).length, 0);
});

test("A readied cantrip: no slot; its attack off the caster's turn is no Opportunity Attack", async () => {
  const p = play(mine(caster()), faces([10, 20], [3, 10], [3, 10])); // (C21) a level 9 caster's Fire Bolt is 2d10
  ok(await p.call("act", ready("Fire Bolt")));
  assert.deepEqual([held(p.m.scene)[0]!.held, slots().map((x) => left(p.m.scene, x.level))], [{ level: 0 }, [2, 2, 2, 1]]);
  ok(await p.call("turn", { actor: "Orc" }));
  ok(await p.call("act", { who: "Orc", action: "Disengage" }));
  assert.match(String((await p.call("attack", { attacker: "Tomas", attack: "Greatsword", target: "Orc", reaction: true })).error), /Disengage/);
  const out = ok(await p.call("attack", { attacker: "Tomas", attack: "Fire Bolt", target: "Orc" }));
  assert.deepEqual([out.hit, c(p.m.scene, "orc").hp, c(p.m.scene, "pc").reacted, held(p.m.scene).length], [true, 194, true, 0]);
  assert.match(String(out.text), /readied, is released/);
});

test("A readied concentration spell goes on under its own concentration once released (effect, save)", async () => {
  const p = play(mine(caster()), faces([2, 20], [2, 20]));
  ok(await p.call("act", ready("Hold Person", 3)));
  ok(await p.call("turn", { actor: "Orc" }));
  ok(await p.call("effect", { caster: "Tomas", name: "Hold Person", targets: ["Orc"], dc: 13 }));
  assert.deepEqual([c(p.m.scene, "orc").conditions, c(p.m.scene, "pc").concentrating, left(p.m.scene, 3), left(p.m.scene, 2), c(p.m.scene, "pc").reacted], [["Paralyzed"], "Hold Person", 1, 2, true]);
  ok(await p.call("turn", { actor: "Tomas" }));
  assert.deepEqual([c(p.m.scene, "orc").conditions, c(p.m.scene, "pc").concentrating, held(p.m.scene).length], [["Paralyzed"], "Hold Person", 0]);
  const q = play(mine(caster()), faces([2, 20]));
  ok(await q.call("act", ready("Web")));
  ok(await q.call("turn", { actor: "Orc" }));
  ok(await q.call("save", { targets: ["Orc"], dc: 13, source: "Web", by: "Tomas" }));
  const me = c(q.m.scene, "pc");
  assert.deepEqual([me.concentrating, me.concentratingAt?.level, left(q.m.scene, 2), me.reacted, held(q.m.scene).length, c(q.m.scene, "orc").conditions], ["Web", 2, 1, true, 0, ["Restrained"]]);
  ok(await q.call("turn", { actor: "Tomas" }));
  assert.equal(c(q.m.scene, "pc").concentrating, "Web");
});

test("A readied concentration spell attack keeps the concentration that held it (attack)", async () => {
  const touch = { name: "Vampiric Touch", toHit: 5, spell: true, damage: [{ dice: "3d6", type: "necrotic" }] };
  const p = play(mine(caster({ hp: 20, attacks: [touch] })), faces([10, 20], ...d6(3)));
  ok(await p.call("act", ready("Vampiric Touch")));
  ok(await p.call("turn", { actor: "Orc" }));
  const out = ok(await p.call("attack", { attacker: "Tomas", attack: "Vampiric Touch", target: "Orc" })), me = c(p.m.scene, "pc");
  assert.deepEqual([out.hit, me.concentrating, me.concentratingAt?.level, left(p.m.scene, 3), me.reacted, held(p.m.scene).length, me.hp], [true, "Vampiric Touch", 3, 1, true, 0, 24]);
  ok(await p.call("turn", { actor: "Tomas" }));
  assert.equal(c(p.m.scene, "pc").concentrating, "Vampiric Touch");
  assert.match(String((await p.call("effect", { caster: "Tomas", name: "Hold Person", targets: ["Orc"], dc: 13, level: 9 })).error), /level/);
});

test("A readied spell through effect is released at its own level only", async () => {
  const p = play(mine(caster()), faces());
  ok(await p.call("act", ready("Hold Person", 3)));
  assert.match(String((await p.call("effect", { caster: "Tomas", name: "Hold Person", targets: ["Orc"], dc: 13, level: 2 })).error), /readied at level 3/);
  assert.equal(held(p.m.scene).length, 1);
});

test("Ready refuses a spell whose casting time isn't an action, a caster who can't cast, and a missing slot: nothing changed", async () => {
  const s = mine(caster()), p = play(s, faces());
  for (const spell of ["Shield of Faith", "Sanctuary", "Shield", "Counterspell", "Hellish Rebuke", "Healing Word", "Hex", "Rage"]) assert.ok((await p.call("act", ready(spell))).error, spell);
  assert.match(String((await p.call("act", { who: "Tomas", action: "Dash", spell: "Fireball" })).error), /Ready action/);
  assert.match(String((await p.call("act", { ...ready("Fireball"), bonus: true })).error), /Ready action/);
  assert.match(String((await p.call("act", ready("Fireball", 2))).error), /level 3/);
  assert.deepEqual(p.m.scene, s);
  const raging = mine({ ...caster(), lasting: [{ name: "Rage", by: "pc", on: "pc", noSpells: true }] });
  assert.match(String((await play(raging, faces()).call("act", ready("Fireball"))).error), /Rage/);
  const dry = mine(caster({ slots: [{ level: 3, left: 0, max: 2 }] })), q = play(dry, faces());
  assert.match(String((await q.call("act", ready("Fireball"))).error), /no level 3 slot/);
  assert.equal(q.m.scene.turn?.acted, undefined);
});

test("A readied spell can be released on the caster's own turn: no second action, the Reaction", async () => {
  const p = play(mine(caster()), faces(...d6(8), [10, 20], [10, 20]));
  ok(await p.call("act", ready("Fireball")));
  ok(await p.call("save", ball));
  assert.deepEqual([left(p.m.scene, 3), c(p.m.scene, "pc").reacted, held(p.m.scene).length, p.m.scene.turn?.magic], [1, true, 0, undefined]);
});

test("A readied healing spell is released by heal", async () => {
  const p = play(mine(set(caster(), "goblin", { hp: 150 })), faces([4, 8], [4, 8]));
  ok(await p.call("act", ready("Cure Wounds")));
  ok(await p.call("turn", { actor: "Orc" }));
  ok(await p.call("heal", { spell: "Cure Wounds", by: "Tomas", targets: ["Goblin"], mod: 3 }));
  assert.deepEqual([left(p.m.scene, 1), c(p.m.scene, "pc").reacted, held(p.m.scene).length, c(p.m.scene, "goblin").hp], [1, true, 0, 161]);
});

test("Untracked: a readied spell attack is released with reaction: true; without it the caster's new turn has ended the hold", async () => {
  const swing = { attacker: "Orc", attack: "Greataxe", target: "Goblin" }, bolt = { attacker: "Tomas", attack: "Fire Bolt", target: "Orc" };
  const p = play(caster(), faces([10, 20], [7, 12], [10, 20], [6, 10], [6, 10])); // (C21) 2d10 at level 9
  ok(await p.call("act", ready("Fire Bolt")));
  ok(await p.call("attack", swing));
  assert.match(String(ok(await p.call("attack", { ...bolt, reaction: true })).text), /readied, is released/);
  assert.equal(held(p.m.scene).length, 0);
  const q = play(caster(), faces([10, 20], [7, 12], [10, 20], [6, 10], [6, 10]));
  ok(await q.call("act", ready("Fire Bolt")));
  ok(await q.call("attack", swing));
  const out = ok(await q.call("attack", bolt));
  assert.doesNotMatch(String(out.text), /released/);
  assert.deepEqual([out.hit, held(q.m.scene).length], [true, 0]);
});

// review of 81da229
const knife = { name: "Ice Knife", toHit: 5, spell: true, ranged: true, damage: [{ dice: "1d10", type: "piercing" }] };
const stab = { attacker: "Tomas", attack: "Ice Knife", target: "Orc" }, burst = { targets: ["Orc", "Goblin"], dc: 13, source: "Ice Knife", by: "Tomas" };

test("A readied Ice Knife is one casting released with one Reaction: its attack and its burst, in either order, on any turn", async () => {
  for (const off of [true, false]) for (const order of [[["attack", stab], ["save", burst]], [["save", burst], ["attack", stab]]] as const) {
    const p = play(mine(caster({ attacks: [knife] })), seeded(2));
    ok(await p.call("act", ready("Ice Knife")));
    if (off) ok(await p.call("turn", { actor: "Orc" }));
    const first = ok(await p.call(order[0][0], order[0][1]));
    assert.match(String(first.text), /readied, is released/);
    assert.deepEqual([left(p.m.scene, 1), held(p.m.scene).length, c(p.m.scene, "pc").reacted], [1, 1, true], `${off} ${order[0][0]} first`);
    assert.match(String((await p.call(order[0][0], order[0][1])).error), /already/); // the same half twice
    const second = ok(await p.call(order[1][0], order[1][1]));
    assert.doesNotMatch(String(second.text), /slot spent/);
    assert.deepEqual([left(p.m.scene, 1), held(p.m.scene).length, c(p.m.scene, "pc").concentrating], [1, 0, undefined], `${off} ${order[1][0]} second`);
  }
});

test("A readied spell is released at its own level when the call gives none (heal, damage)", async () => {
  const p = play(mine(caster({ hp: 5 })), seeded(3));
  ok(await p.call("act", ready("Cure Wounds", 3)));
  ok(await p.call("turn", { actor: "Orc" }));
  const out = ok(await p.call("heal", { spell: "Cure Wounds", by: "Tomas", targets: ["Tomas"], mod: 3 }));
  assert.match(String(out.dice), /6d8/);
  assert.deepEqual([left(p.m.scene, 3), left(p.m.scene, 1), held(p.m.scene).length], [1, 2, 0]);
  const q = play(mine(caster()), seeded(3));
  ok(await q.call("act", ready("Magic Missile", 2)));
  ok(await q.call("turn", { actor: "Orc" }));
  ok(await q.call("damage", { targets: ["Orc", "Orc", "Orc", "Orc"], source: "Magic Missile", by: "Tomas" }));
  assert.deepEqual([left(q.m.scene, 2), left(q.m.scene, 1), held(q.m.scene).length], [1, 2, 0]);
});

test("Counterspell on a readied spell's release: the hold is lost, and its slot went at Ready", async () => {
  const p = play(mine(caster()), faces([1, 20]));
  ok(await p.call("act", ready("Fireball")));
  ok(await p.call("turn", { actor: "Orc" }));
  const out = ok(await p.call("save", { targets: ["Tomas"], dc: 15, source: "Counterspell", by: "Orc", countered: "reaction", free: true }));
  assert.match(String(out.text), /Fireball, readied, dissipates/);
  assert.doesNotMatch(String(out.text), /isn't expended/);
  assert.deepEqual([held(p.m.scene).length, c(p.m.scene, "pc").concentrating, c(p.m.scene, "pc").reacted, left(p.m.scene, 3)], [0, undefined, true, 1]);
});
