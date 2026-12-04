// C26, item 8: what the C23a and C23b reviews left. Each rule is quoted from the System Reference Document 5.2.1 by Wizards of the Coast LLC
// (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
import { test } from "node:test";
import assert from "node:assert/strict";
import { startTurn } from "../src/index.ts";
import type { Combatant, Scene } from "../src/index.ts";
import { seeded } from "../src/dice.ts";
import { SLOTS, WEAK, aria, no, ok, play, text, who, wolf } from "./c26-helpers.ts";

const caster = (more: Partial<Combatant> = {}) => aria({ slots: SLOTS.map((x) => ({ ...x })), ...more });
const duo = (foe: Partial<Combatant> = {}, pc: Partial<Combatant> = {}): Scene => ({ combatants: [caster(pc), wolf({ saves: WEAK, ...foe })], order: ["aria", "wolf"] });
const pack = (): Scene => ({ combatants: [caster(), ...["wolf", "w2", "w3", "w4"].map((id, i) => wolf({ id, name: i ? `Wolf ${i + 1}` : "Dire Wolf", saves: WEAK }))], order: ["aria", "wolf", "w2", "w3", "w4"] });

// "Each creature that starts its turn in the Sphere must succeed on a Constitution saving throw" (Stinking Cloud); "When a creature enters
// the Cylinder for the first time on a turn or starts its turn there, it must succeed on a Dexterity saving throw" (Sleet Storm)
test("Stinking Cloud and Sleet Storm have no save as they appear: save doesn't cast them, act does", async () => {
  for (const spell of ["Stinking Cloud", "Sleet Storm"]) {
    const p = play(startTurn(duo(), "aria", seeded(1)));
    no(await p.call("save", { source: spell, by: "Aria", targets: ["Dire Wolf"] }), /no save as it appears.*act/);
    assert.equal(who(p.m.scene, "aria").slots![2]!.left, 4);
    assert.match(text(await p.call("act", { who: "Aria", action: "Magic", spell })), /is in place/);
    ok(await p.call("turn", {}));
    assert.match(text(await p.call("save", { source: spell, by: "Aria", targets: ["Dire Wolf"] })), /fail/); // at the start of its turn there
  }
});

// "On each of its turns, the target can take an action to collect itself and repeat the save"
test("Irresistible Dance's repeat save is the dancer's action", async () => {
  const cast = async () => { const p = play(startTurn(duo(), "aria", seeded(1))); ok(await p.call("save", { source: "Irresistible Dance", by: "Aria", targets: ["Dire Wolf"] })); ok(await p.call("turn", {})); return p; };
  const again = { source: "Irresistible Dance", by: "Aria", targets: ["Dire Wolf"], choice: "repeat" };
  const p = await cast();
  ok(await p.call("save", again));
  assert.match(String(p.m.scene.turn!.acted), /Irresistible Dance/);
  no(await p.call("act", { who: "Dire Wolf", action: "Dash" }), /has taken its action this turn/);
  no(await p.call("save", again), /has taken its action this turn/);
  // its action already used: no repeat this turn
  const q = await cast();
  ok(await q.call("act", { who: "Dire Wolf", action: "Dash" }));
  no(await q.call("save", again), /has taken its action this turn \(Dash\)/);
  // off its turn it has no action to take
  const r = await cast();
  ok(await r.call("turn", {}));
  no(await r.call("save", again), /not Dire Wolf's turn/);
});

// "During that time, it also subtracts 1d8 from all its damage rolls."
test("Ray of Enfeeblement takes 1d8 off every damage roll, not only a weapon's", async () => {
  const howl = { name: "Howl", ability: "wis" as const, dc: 30, damage: [{ dice: "30", type: "thunder" }], half: false as const };
  const fire = { name: "Flame Tongue", damage: [{ dice: "30", type: "fire" }] };
  const p = play(startTurn(duo({ actions: [howl, fire], attacks: [...wolf().attacks!, { name: "Spit", toHit: 30, spell: true, ranged: true, damage: [{ dice: "30", type: "acid" }] }] }, { saves: { ...aria().saves, con: 30 } }), "aria", seeded(1))); // (she keeps her concentration)
  assert.match(text(await p.call("effect", { caster: "Aria", name: "Ray of Enfeeblement", targets: ["Dire Wolf"] })), /every damage roll of its own falls by 1d8/);
  ok(await p.call("turn", {}));
  const saved = ok(await p.call("save", { source: "Howl", by: "Dire Wolf", targets: ["Aria"] }));
  assert.match(String(saved.text), /Ray of Enfeeblement: -\d/);
  const less = 500 - who(p.m.scene, "aria").hp;
  assert.ok(less >= 22 && less <= 29, `Howl dealt ${less}`);
  ok(await p.call("turn", {})); ok(await p.call("turn", {}));
  const before = who(p.m.scene, "aria").hp;
  assert.match(text(await p.call("damage", { source: "Flame Tongue", by: "Dire Wolf", targets: ["Aria"] })), /Ray of Enfeeblement: -\d/);
  assert.ok(before - who(p.m.scene, "aria").hp <= 29);
  ok(await p.call("turn", {})); ok(await p.call("turn", {}));
  const then = who(p.m.scene, "aria").hp, spit = ok(await p.call("attack", { attacker: "Dire Wolf", attack: "Spit", target: "Aria" }));
  if (spit.hit) assert.ok(then - who(p.m.scene, "aria").hp <= 29, String(spit.text)); // a spell attack's damage roll too
  // Reduce stays on weapons: "its attacks with its reduced weapons"
  const q = play(startTurn(duo({ actions: [howl] }, { saves: { ...aria().saves, con: 30 } }), "aria", seeded(1)));
  ok(await q.call("effect", { caster: "Aria", name: "Reduce", targets: ["Dire Wolf"] }));
  ok(await q.call("turn", {}));
  ok(await q.call("save", { source: "Howl", by: "Dire Wolf", targets: ["Aria"] }));
  assert.equal(who(q.m.scene, "aria").hp, 470);
});

// "The spirit vanishes when it has dealt a total of 60 damage."
test("Guardian of Faith deals its 60 and no more: a creature named after that is skipped", async () => {
  const p = play(startTurn(pack(), "aria", seeded(1)));
  ok(await p.call("act", { who: "Aria", action: "Magic", spell: "Guardian of Faith" }));
  const out = text(await p.call("save", { source: "Guardian of Faith", by: "Aria", targets: ["Dire Wolf", "Wolf 2", "Wolf 3", "Wolf 4"] }));
  assert.deepEqual(["wolf", "w2", "w3", "w4"].map((id) => who(p.m.scene, id).hp), [280, 280, 280, 300]);
  assert.match(out, /Wolf 4.*has dealt its 60|has dealt its 60.*Wolf 4/);
  assert.ok(!p.m.scene.lasting?.some((l) => l.name === "Guardian of Faith"));
});

// "On each of your turns, such a phantasm can deal 2d8 Psychic damage to the target"; "deals 5d8 Fire damage to each creature that ends its
// turn within 10 feet of that side or inside the wall. A creature takes the same damage when it enters the wall for the first time on a turn"
test("a running spell's damage is held to its target and its turn: Phantasmal Force, Wall of Fire", async () => {
  const p = play(startTurn(pack(), "aria", seeded(1)));
  ok(await p.call("save", { source: "Phantasmal Force", by: "Aria", targets: ["Dire Wolf"] }));
  const force = (targets: string[]) => p.call("damage", { source: "Phantasmal Force", by: "Aria", targets });
  no(await force(["Wolf 2"]), /Phantasmal Force.*Dire Wolf/);
  no(await force(["Dire Wolf", "Wolf 2"]), /Phantasmal Force/);
  ok(await force(["Dire Wolf"]));
  no(await force(["Dire Wolf"]), /once on each of Aria's turns/);
  ok(await p.call("turn", {}));
  no(await force(["Dire Wolf"]), /on each of Aria's turns/);
  for (let i = 0; i < 4; i++) ok(await p.call("turn", {}));
  ok(await force(["Dire Wolf"]));
  const q = play(startTurn(pack(), "aria", seeded(1)));
  ok(await q.call("save", { source: "Wall of Fire", by: "Aria", targets: ["Dire Wolf"] }));
  const wall = (targets: string[]) => q.call("damage", { source: "Wall of Fire", by: "Aria", targets });
  ok(await wall(["Dire Wolf", "Wolf 2"]));
  ok(await wall(["Dire Wolf"]));
  no(await wall(["Dire Wolf"]), /Dire Wolf has taken Wall of Fire's damage twice this turn/);
  ok(await wall(["Wolf 2"]));
  ok(await q.call("turn", {}));
  ok(await wall(["Dire Wolf"]));
});

// "Death Burst. The mephit explodes when it dies."
test("a Death Burst waits for its creature's death, and comes once", async () => {
  const mephit = (more: Partial<Combatant> = {}) => wolf({ id: "m", name: "Mephit", actions: [{ name: "Death Burst", ability: "dex", dc: 10, damage: [{ dice: "2d4", type: "fire" }], passive: true }, { name: "Fire Aura", damage: [{ dice: "1d4", type: "fire" }], passive: true }], ...more });
  const burst = { source: "Death Burst", by: "Mephit", targets: ["Aria"] };
  const alive = play(startTurn({ combatants: [aria(), mephit()] }, "m", seeded(1)));
  no(await alive.call("save", burst), /Death Burst.*when Mephit dies.*300 Hit Points/);
  ok(await alive.call("damage", { source: "Fire Aura", by: "Mephit", targets: ["Aria"] })); // an aura is no death's
  ok(await alive.call("damage", { source: "Fire Aura", by: "Mephit", targets: ["Aria"] }));
  const dead = play(startTurn({ combatants: [aria(), mephit({ hp: 0 })] }, "aria", seeded(1)));
  ok(await dead.call("save", burst));
  no(await dead.call("save", burst), /Death Burst.*has (burst|happened)/);
  // a flag says the same of an action under another name
  const other = play(startTurn({ combatants: [aria(), mephit({ actions: [{ name: "Final Spite", ability: "dex", dc: 10, damage: [{ dice: "2d4", type: "fire" }], passive: true, death: true }] })] }, "m", seeded(1)));
  no(await other.call("save", { ...burst, source: "Final Spite" }), /when Mephit dies/);
});

test("the texts: Nature's Veil's end, the Hunting Trap's Speed, Spider's Sting's Unconscious", async () => {
  const p = play(startTurn(duo({}, { traits: ["Nature's Veil"], uses: [...aria().uses!, { name: "Nature's Veil", left: 1, max: 1, back: "long" }] }), "aria", seeded(1)));
  // "you can give yourself the Invisible condition until the end of your next turn"
  assert.match(text(await p.call("effect", { caster: "Aria", name: "Nature's Veil" })), /until the end of Aria's next turn/);
  // "have its Speed reduced to 0 until the start of its next turn. Thereafter, until the creature breaks free of the trap, its movement is
  // limited by the length of the chain (typically 3 feet)"
  const trap = text(await p.call("save", { source: "Hunting Trap", targets: ["Dire Wolf"] }));
  assert.match(trap, /Speed 0 until the start of its next turn/);
  assert.match(trap, /length of (the|its) chain/);
  // "If the creature fails the save by 5 or more, the creature also has the Unconscious condition while Poisoned in this way. The creature
  // wakes up if it takes damage or if another creature takes an action to shake it awake."
  const sting = text(await p.call("save", { source: "Spider's Sting", targets: ["Dire Wolf"] }));
  assert.match(sting, /Dire Wolf is Poisoned/);
  assert.match(sting, /failed by 5 or more: Dire Wolf is also Unconscious/);
  assert.deepEqual(who(p.m.scene, "wolf").conditions, ["Poisoned", "Unconscious"]);
  ok(await p.call("damage", { targets: ["Dire Wolf"], damage: [{ dice: "1", type: "fire" }] }));
  assert.deepEqual(who(p.m.scene, "wolf").conditions, ["Poisoned", "Prone"]); // damage wakes it (on the ground, where it fell); the poison stays
});

test("a stat block's action named like a spell is its own: not held to that spell's one save a turn", async () => {
  const spirit = wolf({ id: "m", name: "Spirit", attacksPerAction: 2, swaps: [{ name: "Spirit Guardians", any: true }], actions: [{ name: "Spirit Guardians", ability: "wis", dc: 12, damage: [{ dice: "2d4", type: "radiant" }] }] });
  const p = play(startTurn({ combatants: [aria(), spirit] }, "m", seeded(1)));
  ok(await p.call("save", { source: "Spirit Guardians", by: "Spirit", targets: ["Aria"] }));
  ok(await p.call("save", { source: "Spirit Guardians", by: "Spirit", targets: ["Aria"] }));
  // the spell itself keeps its rule
  const q = play(startTurn(duo({}, { slots: SLOTS }), "aria", seeded(1)));
  ok(await q.call("save", { source: "Spirit Guardians", by: "Aria", targets: ["Dire Wolf"] }));
  no(await q.call("save", { source: "Spirit Guardians", by: "Aria", targets: ["Dire Wolf"] }), /only once per turn/);
});
