// C28 (docs/plans/2026-12-09-c28-srd-wrong.md), step 4 (Q127, Q150): an immunity an effect gives suppresses a condition already there, and the
// condition is back when the immunity ends if its source still holds it. SRD 5.2.1: Calm Emotions "If the creature was already Charmed or
// Frightened, those conditions are suppressed for the duration"; Aura of Courage "If a Frightened ally enters the aura, that condition has no
// effect on that ally while there"; Immunity "it doesn't affect you in any way"; but Mindless Rage "If you're Charmed or Frightened when you
// enter your Rage, the condition ends on you". Rules paraphrased from the System Reference Document 5.2.1 by Wizards of the Coast LLC
// (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
import { test } from "node:test";
import assert from "node:assert/strict";
import { faces } from "./helpers.ts";
import { c, fight, set } from "./features-helpers.ts";
import { resolveEffect, resolveEnd } from "../src/lasting.ts";
import type { Outcome, Scene } from "../src/types.ts";

const ok = <R>(o: Outcome<R>) => { if ("error" in o) assert.fail(o.error); return o; };
/** the Goblin Frightened by the Orc's Fear (a lasting that holds it) and Charmed with no source */
const scared = (): Scene => {
  const s = set(fight(), "goblin", { type: "humanoid", conditions: ["Frightened", "Charmed"] });
  s.lasting = [{ name: "Fear", by: "orc", on: "goblin", conditions: ["Frightened"], left: 9 }];
  return s;
};
const calm = (s: Scene) => ok(resolveEffect(s, { caster: "Tomas", name: "Calm Emotions", targets: ["Goblin"], dc: 15 }, faces([2, 20])));

test("Calm Emotions suppresses Charmed and Frightened for its duration: both are back when it ends, Fear still holding the one", () => {
  const on = calm(scared());
  assert.equal(c(on.scene, "goblin").conditions, undefined);
  assert.deepEqual(on.scene.lasting!.find((l) => l.name === "Fear")!.conditions, ["Frightened"], "Fear still holds it");
  assert.match(on.result.text, /Goblin's Charmed and Frightened are suppressed while Calm Emotions lasts\./);
  const off = ok(resolveEnd(on.scene, { who: "Tomas", what: "Calm Emotions" }));
  assert.deepEqual([...c(off.scene, "goblin").conditions!].sort(), ["Charmed", "Frightened"]);
  assert.match(off.result.text, /Goblin is Frightened and Charmed again|Goblin is Charmed and Frightened again/);
});

test("a suppressed condition whose source ended meanwhile doesn't come back", () => {
  const on = calm(scared());
  const feared = ok(resolveEnd(on.scene, { who: "Orc", what: "Fear" }));
  assert.equal(c(feared.scene, "goblin").conditions, undefined);
  const off = ok(resolveEnd(feared.scene, { who: "Tomas", what: "Calm Emotions" }));
  assert.deepEqual(c(off.scene, "goblin").conditions, ["Charmed"], "the sourceless Charmed is back, Fear's Frightened isn't");
});

test("Aura of Courage: a Frightened ally in the aura isn't affected; out of it (the aura ended on it) it is Frightened again", () => {
  const s = set(scared(), "pc", { level: 10, levels: { paladin: 10 }, traits: ["Aura of Protection", "Aura of Courage"] });
  const on = ok(resolveEffect(s, { caster: "Tomas", name: "Aura of Protection", targets: ["Tomas", "Goblin"] }));
  assert.deepEqual(c(on.scene, "goblin").conditions, ["Charmed"]);
  const out = ok(resolveEnd(on.scene, { who: "Goblin", what: "Aura of Protection" }));
  assert.deepEqual([...c(out.scene, "goblin").conditions!].sort(), ["Charmed", "Frightened"]);
});

test("two immunities: the condition comes back only when the last one ends (Calm Emotions, then Heroism)", () => {
  const s = scared();
  const both = ok(resolveEffect(calm(s).scene, { caster: "Orc", name: "Heroism", targets: ["Goblin"], mod: 2 }));
  const one = ok(resolveEnd(both.scene, { who: "Tomas", what: "Calm Emotions" }));
  assert.deepEqual(c(one.scene, "goblin").conditions, ["Charmed"], "Heroism still keeps Frightened off");
  const none = ok(resolveEnd(one.scene, { who: "Orc", what: "Heroism" }));
  assert.deepEqual([...c(none.scene, "goblin").conditions!].sort(), ["Charmed", "Frightened"]);
});

test("Mindless Rage still ends Charmed and Frightened: they don't come back when the Rage ends", () => {
  const s = set(scared(), "goblin", { level: 6, levels: { barbarian: 6 }, traits: ["Mindless Rage"], uses: [{ name: "Rage", left: 2, max: 2 }] });
  const raged = ok(resolveEffect(s, { caster: "Goblin", name: "Rage", targets: ["Goblin"] }));
  assert.equal(c(raged.scene, "goblin").conditions, undefined);
  const off = ok(resolveEnd(raged.scene, { who: "Goblin", what: "Rage" }));
  assert.equal(c(off.scene, "goblin").conditions, undefined);
});

// (C28 review) the Rage begun while Calm Emotions suppresses the Frightened: "the condition ends on you" ends that one too
test("Mindless Rage ends a condition another effect suppresses: it doesn't come back when the Rage or Calm Emotions ends", () => {
  const s = set(calm(scared()).scene, "goblin", { level: 6, levels: { barbarian: 6 }, traits: ["Mindless Rage"], uses: [{ name: "Rage", left: 2, max: 2 }] });
  const raged = ok(resolveEffect(s, { caster: "Goblin", name: "Rage", targets: ["Goblin"] }));
  assert.match(raged.result.text, /no longer/);
  assert.equal(raged.scene.lasting!.find((l) => l.name === "Calm Emotions")!.suppressed, undefined);
  const off = ok(resolveEnd(ok(resolveEnd(raged.scene, { who: "Goblin", what: "Rage" })).scene, { who: "Tomas", what: "Calm Emotions" }));
  assert.equal(c(off.scene, "goblin").conditions, undefined);
});
