// A foe's hit that waits for the target's reaction, through the tools (docs/plans/2026-12-02-c10-reactions.md). Rules paraphrased from the System
// Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0
// (https://creativecommons.org/licenses/by/4.0/legalcode).
import { test } from "node:test";
import assert from "node:assert/strict";
import { dndTools } from "../src/tools.ts";
import type { Combatant, Scene } from "../src/types.ts";
import { faces, memory, scene } from "./helpers.ts";

const c = (s: Scene, id: string) => s.combatants.find((x) => x.id === id)!;
const set = (s: Scene, id: string, more: Partial<Combatant>) => { Object.assign(c(s, id), more); return s; };
/** Tomas, with Shield's slot, Uncanny Dodge and Deflect Attacks; the Orc with a Greataxe (+5) */
const fight = (): Scene => set(set(scene(), "pc", { level: 13, ac: 10, checks: { dex: 3 }, traits: ["Uncanny Dodge", "Deflect Attacks"], slots: [{ level: 1, left: 2, max: 2 }] }), "orc",
  { attacks: [{ name: "Greataxe", toHit: 5, damage: [{ dice: "1d12+3", type: "slashing" }] }] });
const axe = { attacker: "orc", attack: "Greataxe", target: "pc", hold: true };
/** the tools over a scene, a hold made (d20 15, damage 8), and the pending scene */
const held = async (s = fight()) => {
  const m = memory(s, faces([15, 20], [5, 12]));
  const tools = dndTools(() => m.session);
  const out = await tools.attack.execute(axe, undefined);
  assert.equal((out as { pending?: boolean }).pending, true);
  return { m, tools };
};

test("hold and react are tools: a held hit lands as it is on none", async () => {
  const { m, tools } = await held();
  assert.equal(c(m.scene, "pc").hp, 30, "nothing applied yet");
  const out = await tools.react.execute({ reaction: "none" }, undefined) as { text: string };
  assert.equal(c(m.scene, "pc").hp, 22);
  assert.equal(m.scene.pending, undefined);
  assert.match(out.text, /lands/);
});

test("Shield: +5 AC turns a hit below the new AC into a miss, spends the reaction and a slot", async () => {
  const { m, tools } = await held(); // 15 + 5 = 20 vs AC 10: with +5 AC 15: still a hit? 20 >= 15
  const out = await tools.react.execute({ reaction: "Shield" }, undefined) as { hit: boolean };
  assert.equal(out.hit, true);
  const low = await held(set(fight(), "pc", { ac: 17 })); // 20 vs 17 hits; with +5, 22: a miss
  const miss = await low.tools.react.execute({ reaction: "Shield" }, undefined) as { hit: boolean };
  assert.equal(miss.hit, false);
  assert.equal(c(low.m.scene, "pc").hp, 30);
  assert.equal(c(low.m.scene, "pc").slots![0]!.left, 1);
  assert.equal(c(low.m.scene, "pc").reacted, true);
  assert.equal(m.scene.pending, undefined);
});

test("Uncanny Dodge halves the damage, and needs the trait", async () => {
  const { m, tools } = await held();
  await tools.react.execute({ reaction: "Uncanny Dodge" }, undefined);
  assert.equal(c(m.scene, "pc").hp, 26, "8 halved to 4");
  const bare = await held(set(fight(), "pc", { traits: [] }));
  const out = await bare.tools.react.execute({ reaction: "Uncanny Dodge" }, undefined) as { error: string };
  assert.match(out.error, /Uncanny Dodge/);
  assert.ok(bare.m.scene.pending, "an error leaves the hit waiting");
});

test("Deflect Attacks takes the Monk's roll off the damage", async () => {
  const m = memory(fight(), faces([15, 20], [5, 12], [4, 10]));
  const tools = dndTools(() => m.session);
  await tools.attack.execute(axe, undefined);
  const out = await tools.react.execute({ reaction: "Deflect Attacks" }, undefined) as { text: string };
  assert.match(out.text, /Deflect Attacks/);
  assert.ok(c(m.scene, "pc").hp > 22);
});

test("Parry adds the stat block's number to AC against a melee hit, and needs the trait and a melee attack", async () => {
  const s = () => set(fight(), "pc", { ac: 19, traits: ["Parry"] }); // 20 vs 19 hits; Parry +2 makes 21: a miss
  const { m, tools } = await held(s());
  const out = await tools.react.execute({ reaction: "Parry", ac: 2 }, undefined) as { hit: boolean };
  assert.equal(out.hit, false);
  assert.equal(c(m.scene, "pc").hp, 30);
  const noAc = await held(s());
  assert.match(((await noAc.tools.react.execute({ reaction: "Parry" }, undefined)) as { error: string }).error, /ac/);
  const bare = await held(set(s(), "pc", { traits: [] }));
  assert.match(((await bare.tools.react.execute({ reaction: "Parry", ac: 2 }, undefined)) as { error: string }).error, /Parry/);
  const bow = set(s(), "orc", { attacks: [{ name: "Bow", toHit: 5, ranged: true, damage: [{ dice: "1d6", type: "piercing" }] }] });
  const m2 = memory(bow, faces([15, 20], [3, 6]));
  await dndTools(() => m2.session).attack.execute({ ...axe, attack: "Bow" }, undefined);
  assert.match(((await dndTools(() => m2.session).react.execute({ reaction: "Parry", ac: 2 }, undefined)) as { error: string }).error, /melee/);
});

test("a held hit can't be forgotten: another attack and the next turn are refused while it waits", async () => {
  const { m, tools } = await held();
  const again = await tools.attack.execute({ ...axe, hold: false }, undefined) as { error: string };
  assert.match(again.error, /waiting/);
  const next = await tools.turn.execute({ actor: "goblin" }, undefined) as { error: string };
  assert.match(next.error, /waiting/);
  assert.ok(m.scene.pending);
});

test("react with no hit waiting is an error that changes nothing", async () => {
  const m = memory(fight());
  const out = await dndTools(() => m.session).react.execute({ reaction: "none" }, undefined) as { error: string };
  assert.match(out.error, /No hit is waiting/);
  assert.equal(m.saves, 0);
});

test("the model is told how to hold a hit and what react does", () => {
  const tools = dndTools(() => memory(fight()).session);
  assert.match(tools.attack.description, /hold/);
  assert.match(JSON.stringify(tools.attack.inputSchema.toJSONSchema()), /"hold"/);
  assert.match(tools.react.description, /Shield/);
  assert.match(tools.react.description, /\{error\} changed nothing/);
});

// from the review
test("a waiting hit survives every tool that can start a turn behind the scenes", async () => {
  for (const [tool, input] of [["effect", { caster: "Tomas", name: "Bless" }], ["effect", { caster: "Goblin", name: "Bless" }], ["save", { targets: ["Orc"], ability: "dex", dc: 12, by: "Goblin", source: "Fireball", level: 3 }]] as const) {
    const { m, tools } = await held();
    await (tools as unknown as Record<string, { execute(i: unknown, c: unknown): Promise<unknown> }>)[tool]!.execute(input, undefined);
    assert.ok(m.scene.pending, `${tool} kept the hit waiting`);
  }
});

test("Parry's bonus is for the hit it answers, not for the next one", async () => {
  const { m, tools } = await held(set(fight(), "pc", { ac: 19, traits: ["Parry"] }));
  await tools.react.execute({ reaction: "Parry", ac: 2 }, undefined);
  assert.equal(m.scene.lasting, undefined);
});

test("Shield already up is refused: its AC is in the hit; and a melee spell attack can be Parried", async () => {
  const up = fight();
  up.lasting = [{ name: "Shield", by: "pc", on: "pc", mods: { ac: 5 }, left: 0 }];
  const { m, tools } = await held(up);
  const out = await tools.react.execute({ reaction: "Shield" }, undefined) as { error: string };
  assert.match(out.error, /already/);
  assert.ok(m.scene.pending);
  const touch = set(set(fight(), "pc", { traits: ["Parry"] }), "orc", { attacks: [{ name: "Shocking Grasp", toHit: 5, spell: true, damage: [{ dice: "1d8", type: "lightning" }] }] });
  const m2 = memory(touch, faces([15, 20], [3, 8]));
  await dndTools(() => m2.session).attack.execute({ ...axe, attack: "Shocking Grasp" }, undefined);
  assert.equal(m2.scene.pending!.melee, true);
});

test("a hit whose attacker has left the scene doesn't block the fight for good", async () => {
  const { m, tools } = await held();
  m.scene.combatants = m.scene.combatants.filter((x) => x.id !== "orc");
  const out = await tools.turn.execute({ actor: "goblin" }, undefined) as { error?: string };
  assert.equal(out.error, undefined);
});

test("the model is told what a held hit doesn't carry", () => {
  assert.match(dndTools(() => memory(fight()).session).attack.description, /Cunning Strike|mastery|smite/i);
});
