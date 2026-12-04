// Counted actions, more reactions and concentration with nothing to hold (docs/plans/2026-12-03-c14-actions.md). All through dndTools with the schema
// parsed first. Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed
// under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
import { test } from "node:test";
import assert from "node:assert/strict";
import { seeded } from "../src/dice.ts";
import type { Rng } from "../src/dice.ts";
import { startTurn } from "../src/scene.ts";
import { dndTools } from "../src/tools.ts";
import type { Combatant, Scene } from "../src/types.ts";
import { faces, memory, scene } from "./helpers.ts";

const c = (s: Scene, id: string) => s.combatants.find((x) => x.id === id)!;
const set = (s: Scene, id: string, more: Partial<Combatant>) => { Object.assign(c(s, id), more); return s; };
const SAVES = { str: 0, dex: 0, con: 0, int: 0, wis: 0, cha: 0 };
const fight = (): Scene => {
  const s = scene();
  set(s, "pc", { level: 9, prof: 4, checks: { con: 3, str: 3, wis: 1 }, saves: SAVES, attacksPerAction: 1, slots: [{ level: 3, left: 2, max: 2 }, { level: 4, left: 2, max: 2 }],
    attacks: [{ name: "Rapier", toHit: 40, damage: [{ dice: "1d8", type: "piercing" }] }] });
  set(s, "orc", { hp: 100, maxHp: 100, saves: SAVES, attacks: [{ name: "Greataxe", toHit: 40, damage: [{ dice: "1d12", type: "slashing" }] }] });
  set(s, "goblin", { hp: 100, maxHp: 100, saves: SAVES, attacks: [{ name: "Scimitar", toHit: 5, damage: [{ dice: "1d6", type: "slashing" }] }] });
  return s;
};
const mine = (s = fight(), who = "pc") => startTurn(s, who, seeded(1));
const play = (s: Scene, rng: Rng = seeded(5)) => {
  const m = memory(s, rng);
  const tools = dndTools(() => m.session) as unknown as Record<string, { inputSchema: { parse(x: unknown): unknown }; execute(i: unknown, c: unknown): Promise<Record<string, unknown>> }>;
  return { m, call: (tool: string, input: unknown) => tools[tool]!.execute(tools[tool]!.inputSchema.parse(input), undefined) };
};
const stab = { attacker: "Tomas", attack: "Rapier", target: "Orc" };

test("Dash, Search, Utilize and the rest take the turn's action, so an Attack action doesn't follow without Action Surge", async () => {
  for (const action of ["Dash", "Disengage", "Search", "Study", "Utilize", "Influence", "Ready", "Magic"]) {
    const { call } = play(mine());
    assert.equal((await call("act", { who: "Tomas", action })).error, undefined, action);
    assert.match(String((await call("attack", stab)).error), /action/i, `${action} then an attack`);
  }
  const after = play(mine());
  await after.call("attack", stab);
  assert.match(String((await after.call("act", { who: "Tomas", action: "Dash" })).error), /action/i);
  assert.match(String((await play(mine()).call("act", { who: "Orc", action: "Dash" })).error), /turn/);
});

test("a Bonus Action version takes the Bonus Action, and needs the feature that grants it", async () => {
  const rogue = () => mine(set(fight(), "pc", { traits: ["Cunning Action"] }));
  const { m, call } = play(rogue());
  assert.equal((await call("act", { who: "Tomas", action: "Dash", bonus: true })).error, undefined);
  assert.equal(m.scene.turn!.bonus !== undefined, true);
  assert.equal((await call("attack", stab)).error, undefined, "the action is still there");
  assert.match(String((await play(mine()).call("act", { who: "Tomas", action: "Dash", bonus: true })).error), /Cunning Action|feature/);
  const nimble = play(mine(set(fight(), "goblin", { traits: ["Nimble Escape"] }), "goblin"));
  assert.equal((await nimble.call("act", { who: "Goblin", action: "Disengage", bonus: true, feature: "Nimble Escape" })).error, undefined);
  assert.match(String((await nimble.call("act", { who: "Goblin", action: "Bonus Action", feature: "Nimble Escape" })).error), /Bonus Action/);
  assert.match(String((await play(mine()).call("act", { who: "Tomas", action: "Bonus Action", feature: "Made Up" })).error), /Made Up/);
});

test("Disengage: no Opportunity Attack for the rest of the turn", async () => {
  const { call } = play(mine());
  await call("act", { who: "Tomas", action: "Disengage" });
  assert.match(String((await call("attack", { attacker: "Orc", attack: "Greataxe", target: "Tomas", reaction: true })).error), /Disengage/);
  const stayed = play(mine());
  assert.equal((await stayed.call("attack", { attacker: "Orc", attack: "Greataxe", target: "Tomas", reaction: true })).error, undefined);
});

test("Help: the next attack roll on the target by another creature has Advantage; an ally's next check does too", async () => {
  const { m, call } = play(mine());
  await call("act", { who: "Tomas", action: "Help", target: "Orc" });
  const first = await call("attack", { attacker: "Goblin", attack: "Scimitar", target: "Orc", reaction: true });
  assert.equal((first.d20 as number[]).length, 2);
  assert.equal(m.scene.lasting, undefined, "used by that attack");
  const own = play(mine());
  await own.call("act", { who: "Tomas", action: "Help", target: "Orc" });
  own.m.scene.turn!.acted = undefined;
  assert.equal(((await own.call("attack", stab)).d20 as number[]).length, 1, "the helper's own attack gets nothing from it");
  assert.equal(own.m.scene.lasting!.length, 1);
  const check = play(mine());
  await check.call("act", { who: "Tomas", action: "Help", ally: "Goblin", skill: "Stealth" });
  assert.equal(((await check.call("check", { who: "Goblin", ability: "dex", skill: "Stealth" })).d20 as number[]).length, 2);
  assert.equal(((await check.call("check", { who: "Goblin", ability: "dex", skill: "Stealth" })).d20 as number[]).length, 1);
  assert.match(String((await play(mine()).call("act", { who: "Tomas", action: "Help" })).error), /target|ally/);
});

test("a reaction with no tool of its own is spent once a round", async () => {
  const s = () => mine(set(fight(), "goblin", { traits: ["Protective Magic"] }), "pc");
  const { m, call } = play(s());
  assert.equal((await call("act", { who: "Goblin", action: "Reaction", feature: "Protective Magic" })).error, undefined);
  assert.equal(c(m.scene, "goblin").reacted, true);
  assert.match(String((await call("act", { who: "Goblin", action: "Reaction", feature: "Protective Magic" })).error), /reaction/);
});

test("react: Stone's Endurance takes 1d12 + CON off the damage, Superior Hunter's Defense halves it, a trait's own reaction does what it says", async () => {
  const held = async (traits: string[]) => {
    const p = play(mine(set(fight(), "pc", { traits, ac: 10 }), "orc"), faces([15, 20], [10, 12], [4, 12]));
    await p.call("attack", { attacker: "Orc", attack: "Greataxe", target: "Tomas", hold: true });
    return p;
  };
  const stone = await held(["Stone's Endurance"]);
  await stone.call("react", { reaction: "Stone's Endurance" });
  assert.equal(c(stone.m.scene, "pc").hp, 30 - (10 - 4 - 3));
  const hunter = await held(["Superior Hunter's Defense"]);
  await hunter.call("react", { reaction: "Superior Hunter's Defense" });
  assert.equal(c(hunter.m.scene, "pc").hp, 25);
  const own = await held(["Shield Wall"]);
  await own.call("react", { reaction: "Shield Wall", reduce: "6" });
  assert.equal(c(own.m.scene, "pc").hp, 26);
  assert.match(String((await (await held([])).call("react", { reaction: "Shield Wall", reduce: "6" })).error), /Shield Wall/);
  assert.match(String((await (await held(["Shield Wall"])).call("react", { reaction: "Shield Wall" })).error), /ac|reduce|resist/);
});

test("Counterspell: the caster makes a CON save; on a failure the spell has no effect and its slot isn't expended", async () => {
  const { m, call } = play(mine(set(fight(), "goblin", { slots: [{ level: 3, left: 1, max: 1 }] }), "pc"), faces([1, 20]));
  const out = await call("save", { targets: ["Tomas"], dc: 40, source: "Counterspell", by: "Goblin" });
  assert.equal(out.error, undefined);
  assert.match(String(out.text), /no effect|isn't expended/);
  assert.equal(c(m.scene, "goblin").slots![0]!.left, 0);
  assert.equal(c(m.scene, "goblin").reacted, true);
});

test("a concentration spell with no condition or modifier is recorded", async () => {
  const wall = play(mine(), seeded(2));
  const out = await wall.call("save", { targets: ["Orc"], ability: "dex", dc: 15, by: "Tomas", source: "Wall of Embers", spell: true, level: 4, concentration: true, damage: [{ dice: "5d8", type: "fire" }] });
  assert.equal(out.error, undefined);
  assert.equal(c(wall.m.scene, "pc").concentrating, "Wall of Embers");
  const won = play(mine(), seeded(2));
  await won.call("save", { targets: ["Orc"], ability: "dex", dc: 1, by: "Tomas", source: "Scald Iron", spell: true, level: 3, concentration: true });
  assert.equal(c(won.m.scene, "pc").concentrating, "Scald Iron", "even when every target saves");
  const fly = play(mine(), seeded(2));
  const flew = await fly.call("effect", { caster: "Tomas", name: "Fly", level: 3, targets: ["Tomas"], custom: { spellLevel: 3, concentration: true, rounds: 100 } });
  assert.equal(flew.error, undefined);
  assert.equal(c(fly.m.scene, "pc").concentrating, "Fly");
  delete fly.m.scene.turn!.magic; delete fly.m.scene.turn!.slot; // a later turn
  const dark = await fly.call("effect", { caster: "Tomas", name: "Darkness", level: 3, free: true, custom: { spellLevel: 3, concentration: true } });
  assert.equal(dark.error, undefined);
  assert.equal(c(fly.m.scene, "pc").concentrating, "Darkness", "a new concentration replaces the old");
  assert.doesNotMatch(String(dark.text), /: \./);
});

// from the review
test("Resistance from a reaction doesn't stack with the target's own", async () => {
  const p = play(mine(set(fight(), "pc", { traits: ["Superior Hunter's Defense"], resist: ["slashing"], ac: 10 }), "orc"), faces([15, 20], [10, 12]));
  await p.call("attack", { attacker: "Orc", attack: "Greataxe", target: "Tomas", hold: true });
  await p.call("react", { reaction: "Superior Hunter's Defense" });
  assert.equal(c(p.m.scene, "pc").hp, 25, "10 halved once");
  assert.equal(p.m.scene.lasting, undefined);
});

test("Cunning Action and Nimble Escape grant only their own actions; Help is one of its two, never for the helper", async () => {
  const rogue = () => mine(set(fight(), "pc", { traits: ["Cunning Action"] }));
  for (const action of ["Magic", "Help", "Ready", "Utilize", "Search"]) {
    assert.match(String((await play(rogue()).call("act", { who: "Tomas", action, bonus: true, feature: "Cunning Action", target: action === "Help" ? "Orc" : undefined })).error), /Cunning Action/, action);
  }
  const goblin = () => mine(set(fight(), "goblin", { traits: ["Nimble Escape"] }), "goblin");
  assert.match(String((await play(goblin()).call("act", { who: "Goblin", action: "Dash", bonus: true, feature: "Nimble Escape" })).error), /Nimble Escape/);
  assert.equal((await play(goblin()).call("hide", { who: "Goblin", cunning: true })).error, undefined, "Nimble Escape hides as a Bonus Action");
  for (const input of [{ target: "Orc", ally: "Goblin" }, { ally: "Tomas", skill: "Stealth" }, { target: "Tomas" }, { ally: "Goblin" }]) {
    assert.ok((await play(mine()).call("act", { who: "Tomas", action: "Help", ...input })).error, JSON.stringify(input));
  }
});

test("a countered caster's action is wasted; a readied reaction can be spent; a feature with its own tool isn't spent by act", async () => {
  const { m, call } = play(mine(set(fight(), "goblin", { slots: [{ level: 3, left: 1, max: 1 }] }), "pc"), faces([1, 20]));
  await call("save", { targets: ["Tomas"], dc: 40, source: "Counterspell", by: "Goblin" });
  assert.match(String((await call("save", { targets: ["Orc"], dc: 15, source: "Fireball", by: "Tomas", level: 3 })).error), /Magic action/);
  assert.equal(c(m.scene, "pc").slots![0]!.left, 2, "its slot isn't expended");
  const bonus = play(mine(set(fight(), "goblin", { slots: [{ level: 3, left: 1, max: 1 }] }), "pc"), faces([1, 20]));
  await bonus.call("save", { targets: ["Tomas"], dc: 40, source: "Counterspell", by: "Goblin", countered: "bonus" });
  assert.ok(bonus.m.scene.turn!.bonus);
  assert.equal(bonus.m.scene.turn!.magic, undefined);
  const readied = play(mine());
  await readied.call("act", { who: "Tomas", action: "Ready" });
  assert.equal((await readied.call("act", { who: "Tomas", action: "Reaction", feature: "Ready" })).error, undefined);
  const own = play(mine(set(fight(), "pc", { uses: [{ name: "Second Wind", left: 2, max: 2 }] })));
  assert.match(String((await own.call("act", { who: "Tomas", action: "Bonus Action", feature: "Second Wind" })).error), /its own tool/);
});

test("a reduce that isn't dice is refused; a trait written with the SRD's apostrophe matches; Disengage with no turn counts; the model is told", async () => {
  const held = async (traits: string[]) => {
    const p = play(mine(set(fight(), "pc", { traits, ac: 10, checks: { con: 3 } }), "orc"), faces([15, 20], [10, 12], [4, 12]));
    await p.call("attack", { attacker: "Orc", attack: "Greataxe", target: "Tomas", hold: true });
    return p;
  };
  for (const reduce of ["-5", "1d20 adv", "1d6+99999999999999999999"]) {
    const p = await held(["Shield Wall"]);
    const out = await p.call("react", { reaction: "Shield Wall", reduce }).catch((e) => ({ error: String(e) }));
    assert.ok(out.error, reduce);
  }
  const curly = await held(["Stone’s Endurance"]);
  assert.equal((await curly.call("react", { reaction: "Stone's Endurance" })).error, undefined);
  const loose = play(fight());
  await loose.call("act", { who: "Tomas", action: "Disengage" });
  assert.match(String((await loose.call("attack", { attacker: "Orc", attack: "Greataxe", target: "Tomas", reaction: true })).error), /Disengage/);
  const tools = dndTools(() => memory(fight()).session);
  const told = (k: "react" | "attack" | "save") => `${tools[k].description} ${JSON.stringify(tools[k].inputSchema.toJSONSchema())}`;
  assert.match(told("react"), /Stone's Endurance/);
  assert.match(told("attack"), /Stone's Endurance|any reaction/);
  assert.match(told("save"), /nothing to hold|Wall of Embers/);
});
