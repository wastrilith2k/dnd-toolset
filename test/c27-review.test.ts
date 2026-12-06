// C27's review (docs/plans/2026-12-06-c27-third-evaluation.md, "Review"): a new fight without a rest, Prestidigitation's level, a Bardic
// Inspiration die at a rest, act casting a leveled SRD spell with no level, and the Vampire's Charm's 24 hours.
import { test } from "node:test";
import assert from "node:assert/strict";
import { dndTools } from "../src/tools.ts";
import { seeded } from "../src/dice.ts";
import { SRD_LEVELS, srdLevel } from "../src/srd-levels.ts";
import { SRD_SPELLS } from "../src/srd-spells.ts";
import { saveSpell } from "../src/spells.ts";
import type { Combatant, Scene } from "../src/types.ts";
import { memory } from "./helpers.ts";

type Out = { text?: string; error?: string };
const play = (s: Scene, seed = 9) => {
  const m = memory(s, seeded(seed)), tools = dndTools(() => m.session) as unknown as Record<string, { execute(i: unknown, c: unknown): Promise<Out> }>;
  return { m, call: (tool: string, input: unknown) => tools[tool]!.execute(input, undefined) };
};
const all = { str: 0, dex: 0, con: 0, int: 0, wis: 0, cha: 0 };
const pc = (name: string, more: Partial<Combatant> = {}): Combatant => ({ id: name, name, player: true, ac: 16, hp: 40, maxHp: 50, level: 5, levels: { fighter: 5 }, prof: 3, saves: all, checks: all, slots: [],
  deathSaves: { success: 0, fail: 0 }, hitDice: [{ die: 10, left: 5, max: 5 }], uses: [{ name: "Second Wind", left: 0, max: 3 }, { name: "Action Surge", left: 0, max: 1 }],
  attacks: [{ name: "Longsword", toHit: 30, damage: [{ dice: "1d8+40", type: "slashing" }] }], ...more });
const mon = (name: string, more: Partial<Combatant> = {}): Combatant => ({ id: name, name, cr: 1, ac: 5, hp: 10, maxHp: 10, prof: 2, saves: all, checks: all, slots: [], attacks: [{ name: "Club", toHit: 3, damage: [{ dice: "1d4", type: "bludgeoning" }] }], ...more });
/** Bryn, Ada and a Goblin: Initiative, then turns until Bryn's, who strikes the Goblin */
const fought = async (kill: boolean) => {
  const p = play({ combatants: [pc("Bryn"), pc("Ada"), mon("Goblin")] });
  await p.call("initiative", {});
  for (let i = 0; i < 4 && p.m.scene.turn?.actor !== "Bryn"; i++) await p.call("turn", {});
  if (kill) { const hit = await p.call("attack", { attacker: "Bryn", attack: "Longsword", target: "Goblin" }); assert.match(hit.text ?? hit.error!, /Goblin .*0\/10 HP/); }
  return p;
};

test("the last enemy down, the next room's fight starts fresh with no rest: everyone rolls, round 1, no turn in progress, nothing rested", async () => {
  const { m, call } = await fought(true);
  m.scene.combatants.push(mon("Orc 1"), mon("Orc 2"));
  const r = await call("initiative", {});
  assert.match(r.text ?? r.error!, /last fight is over/);
  assert.doesNotMatch(r.text!, /joins? the fight/);
  assert.deepEqual([m.scene.round, m.scene.turn, m.scene.order!.length], [1, undefined, 4]);
  assert.ok(!m.scene.order!.includes("Goblin"));
  assert.deepEqual(m.scene.combatants[0]!.uses!.map((u) => u.left), [0, 0]); // no Short Rest was taken to get here
  assert.equal(m.scene.combatants[0]!.hp, 40);
  // and with no newcomer: the fight is over, so rolling again is a new fight too
  const again = await fought(true);
  assert.match((await again.call("initiative", {})).text!, /last fight is over/);
});

test("enemies still up: no fresh turn by rolling again; newFight: true is the model's word that the fight ended, and the refusal names it", async () => {
  const { m, call } = await fought(false);
  await call("attack", { attacker: "Bryn", attack: "Club", target: "Goblin" }).catch(() => undefined);
  const refused = await call("initiative", {});
  assert.match(refused.error!, /newFight: true/);
  assert.doesNotMatch(refused.error!, /rest with fightOver/);
  assert.equal(m.scene.turn!.actor, "Bryn");
  // reinforcements with enemies up still join, the turn kept
  m.scene.combatants.push(mon("Orc 1"));
  assert.match((await call("initiative", { who: ["Orc 1"] })).text!, /joins the fight/);
  assert.equal(m.scene.turn!.actor, "Bryn");
  // the truce broke, or the Goblin fled and came back: a new fight on the model's word
  const fresh = await call("initiative", { newFight: true });
  assert.match(fresh.text ?? fresh.error!, /new fight/i);
  assert.deepEqual([m.scene.round, m.scene.turn, m.scene.order!.length], [1, undefined, 4]);
  assert.deepEqual(m.scene.combatants[0]!.uses!.map((u) => u.left), [0, 0]);
  // with no fight going it is refused as meaningless? No: it is simply a fight's start
  assert.ok((await call("initiative", { newFight: true })).text);
});

test("no player marker in the scene: the tool knows no sides, so a fight is over only on newFight", async () => {
  const p = play({ combatants: [mon("A", { hp: 10 }), mon("B")] });
  await p.call("initiative", {}); await p.call("turn", {});
  p.m.scene.combatants[1]!.hp = 0; p.m.scene.combatants[1]!.dead = true;
  assert.match((await p.call("initiative", {})).error!, /newFight: true/);
});

test("SRD_LEVELS: Prestidigitation is a cantrip, the cantrips are the SRD's 27, and every spell the save table knows has the SRD's level", () => {
  assert.equal(srdLevel("Prestidigitation"), 0);
  assert.equal(srdLevel("Power Word Heal"), 9);
  assert.deepEqual(Object.keys(SRD_LEVELS).filter((k) => SRD_LEVELS[k] === 0), ["acid splash", "chill touch", "dancing lights", "druidcraft", "eldritch blast", "elementalism", "fire bolt", "guidance", "light",
    "mage hand", "mending", "message", "minor illusion", "poison spray", "prestidigitation", "produce flame", "ray of frost", "resistance", "sacred flame", "shillelagh", "shocking grasp", "sorcerous burst",
    "spare the dying", "starry wisp", "thaumaturgy", "true strike", "vicious mockery"]);
  // an independent source: the levels the save tables were built with, spell by spell, in earlier batches
  const off = SRD_SPELLS.filter((n) => { const d = saveSpell(n); return d && !d.feature && d.level !== srdLevel(n); });
  assert.deepEqual(off, []);
});

test("a Bardic Inspiration die is gone after a Short Rest (\"within the next hour\"), and after a Long Rest", async () => {
  for (const kind of ["short", "long"]) {
    const { m, call } = play({ combatants: [pc("Bryn", { inspiration: "1d8", heroic: true, tempHp: 5 }), pc("Ada")] });
    const r = await call("rest", { kind, who: ["Bryn"] });
    assert.match(r.text ?? r.error!, /Bryn's Bardic Inspiration die is gone/);
    const b = m.scene.combatants[0]!;
    assert.deepEqual([b.inspiration, b.heroic, b.tempHp], [undefined, true, kind === "short" ? 5 : undefined]); // Heroic Inspiration has no clock; temporary HP last to a Long Rest
  }
});

const slots = () => [4, 3, 3, 3, 3, 2, 2, 1, 1].map((max, i) => ({ level: i + 1, left: max, max }));
const wiz = (more: Partial<Combatant> = {}): Combatant => ({ id: "wiz", name: "Wiz", player: true, ac: 13, hp: 100, maxHp: 100, level: 20, levels: { wizard: 20 }, prof: 6, spellDc: 18, spellMod: 5, spellAbility: "int", slots: slots(), saves: all, checks: all, ...more });
const left = (s: Scene, level: number) => s.combatants[0]!.slots!.find((x) => x.level === level)!.left;

test("act casts a leveled SRD spell at its own level, slot spent, when no level is given: Wish, Time Stop, Animate Dead, Plane Shift", async () => {
  for (const [spell, level] of [["Wish", 9], ["Time Stop", 9], ["Animate Dead", 3], ["Plane Shift", 7], ["Tsunami", 8]] as const) {
    const { m, call } = play({ combatants: [wiz(), mon("Gob")], turn: { actor: "wiz", tracked: true } });
    const before = left(m.scene, level);
    const r = await call("act", { who: "Wiz", action: "Magic", spell });
    assert.match(r.text ?? r.error!, new RegExp(`[Ll]evel ${level} slot`), spell);
    assert.doesNotMatch(r.text!, /cast as a cantrip/);
    assert.equal(left(m.scene, level), before - 1, spell);
    // below its level: refused
    const low = play({ combatants: [wiz(), mon("Gob")], turn: { actor: "wiz", tracked: true } });
    assert.match((await low.call("act", { who: "Wiz", action: "Magic", spell, level: level - 1 })).error!, new RegExp(`takes a level ${level}`), spell);
  }
  // none left: refused, not cast free
  const dry = play({ combatants: [wiz({ slots: slots().map((x) => (x.level === 9 ? { ...x, left: 0 } : x)) }), mon("Gob")], turn: { actor: "wiz", tracked: true } });
  assert.ok((await dry.call("act", { who: "Wiz", action: "Magic", spell: "Wish" })).error);
  // free: true, a real cantrip and a homebrew name go on as before
  const p = play({ combatants: [wiz(), mon("Gob")], turn: { actor: "wiz", tracked: true } });
  assert.ok((await p.call("act", { who: "Wiz", action: "Magic", spell: "Wish", free: true })).text);
  assert.equal(left(p.m.scene, 9), 1);
  for (const spell of ["Prestidigitation", "Mage Hand", "Zorn's Whistle"]) {
    const c = play({ combatants: [wiz(), mon("Gob")], turn: { actor: "wiz", tracked: true } });
    assert.ok((await c.call("act", { who: "Wiz", action: "Magic", spell })).text, spell);
    assert.deepEqual(c.m.scene.combatants[0]!.slots, slots(), spell);
  }
});

test("Ready holds a leveled SRD spell at its own level, slot spent", async () => {
  const { m, call } = play({ combatants: [wiz(), mon("Gob")], turn: { actor: "wiz", tracked: true } });
  const r = await call("act", { who: "Wiz", action: "Ready", spell: "Plane Shift" });
  assert.ok(r.text, r.error);
  assert.equal(left(m.scene, 7), 1);
  const low = play({ combatants: [wiz(), mon("Gob")], turn: { actor: "wiz", tracked: true } });
  assert.match((await low.call("act", { who: "Wiz", action: "Ready", spell: "Plane Shift", level: 2 })).error!, /takes a level 7/);
});

test("the Vampire's Charm: \"the duration is 24 hours\" (the entry's rounds), so a Short Rest doesn't end it and a Long Rest leaves 16 hours", async () => {
  const vampire = mon("Vampire", { cr: 13, spellDc: 30, spellMod: 4, spellAbility: "cha", recharge: [{ name: "Charm", min: 5, casts: ["Charm Person"], bonus: true, rounds: 14400 }] });
  const { m, call } = play({ combatants: [pc("Bryn", { type: "humanoid" }), vampire] });
  const charm = await call("save", { source: "Charm Person", by: "Vampire", targets: ["Bryn"] });
  assert.match(charm.text ?? charm.error!, /for 14400 rounds/);
  await call("rest", { kind: "short", who: ["Bryn"], fightOver: true });
  assert.ok(m.scene.combatants[0]!.conditions?.includes("Charmed"));
  assert.equal(m.scene.lasting!.find((l) => l.name === "Charm Person")!.left, 14399 - 600);
});

test("a hit redirected back at its attacker that drops it: the attacker's own rider can't leave it grappling at 0 HP (playtest seed 532287)", async () => {
  const monk = pc("Ito", { level: 13, levels: { monk: 13 }, checks: { ...all, dex: 5 }, focus: { left: 5, max: 5 }, traits: ["Deflect Attacks"] });
  const gob = mon("Goblin", { hp: 1, maxHp: 10, saves: { ...all, dex: -20 }, attacks: [{ name: "Bite", toHit: 30, damage: [{ dice: "1d4", type: "piercing" }], riders: [{ conditions: ["Grappled"], escape: 12 }] }] });
  const { m, call } = play({ combatants: [monk, gob] });
  await call("turn", { actor: "Goblin" });
  const held = await call("attack", { attacker: "Goblin", attack: "Bite", target: "Ito" });
  assert.ok(m.scene.pending, held.text ?? held.error);
  const r = await call("react", { reaction: "Deflect Attacks", redirect: "Goblin" });
  assert.ok(r.text, r.error);
  assert.equal(m.scene.combatants[1]!.hp, 0);
  assert.ok(!m.scene.combatants[0]!.conditions?.includes("Grappled"), r.text);
  assert.ok(!(m.scene.lasting ?? []).some((l) => l.by === "Goblin"));
});

test("a new fight rolls everyone still up, whatever who names: an arrival, a veteran, a dead creature, a scene with no kept totals", async () => {
  for (const [who, newFight, noRolled] of [[undefined, false, false], [["Orc 1"], false, false], [["Bryn"], false, false], [["Orc 1", "Goblin"], false, false], [["Orc 1"], false, true], [["Orc 1"], true, false]] as const) {
    const { m, call } = await fought(true);
    m.scene.combatants.push(mon("Orc 1"));
    if (noRolled) delete m.scene.rolled;
    const r = await call("initiative", { ...(who ? { who } : {}), ...(newFight ? { newFight } : {}) });
    const why = JSON.stringify([who, newFight, noRolled]);
    assert.match(r.text ?? r.error!, /last fight is over/, why);
    assert.deepEqual([...m.scene.order!].sort(), ["Ada", "Bryn", "Orc 1"], why);
    assert.deepEqual(Object.keys(m.scene.rolled!).sort(), ["Ada", "Bryn", "Orc 1"], why);
    assert.deepEqual([m.scene.round, m.scene.turn], [1, undefined], why);
    for (const n of ["Bryn", "Ada", "Orc 1"]) assert.match(r.text!, new RegExp(`${n} 1d20`), why);
    if (who) assert.match(r.text!, /Everyone still up rolls/, why);
    if (who?.includes("Goblin" as never)) assert.match(r.text!, /Goblin: down, not rolled/, why);
    assert.ok((await call("turn", {})).text, why); // the order can be played
  }
  // newFight with enemies up and who naming one creature: still everyone
  const p = await fought(false);
  await p.call("initiative", { newFight: true, who: ["Bryn"] });
  assert.deepEqual([...p.m.scene.order!].sort(), ["Ada", "Bryn", "Goblin"]);
});
