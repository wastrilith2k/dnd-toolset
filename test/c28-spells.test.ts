// C28 (docs/plans/2026-12-09-c28-srd-wrong.md): spells and features whose numbers the SRD fixes otherwise. Rules paraphrased from the System
// Reference Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/legalcode).
import { test } from "node:test";
import assert from "node:assert/strict";
import { c, fight, mine, play, set } from "./features-helpers.ts";
import type { Scene } from "../src/types.ts";

const ok = (out: Record<string, unknown>) => { assert.equal(out.error, undefined, String(out.error)); return out; };
const aura = (s: Scene, on: string) => (s.lasting ?? []).find((l) => l.name === "Aura of Protection" && l.on === on)?.mods?.saveAll;

// Q114: "a bonus to saving throws equal to your Charisma modifier (minimum bonus of +1)"
test("Aura of Protection is the Paladin's CHA modifier, not its spellcasting modifier (a Paladin who casts with INT)", async () => {
  const p = play(mine(set(fight(), "pc", { traits: ["Aura of Protection"], spellAbility: "int", spellMod: 4, checks: { str: 3, dex: 3, cha: 2 } })));
  ok(await p.call("effect", { caster: "Tomas", name: "Aura of Protection", targets: ["Tomas", "Goblin"] }));
  assert.equal(aura(p.m.scene, "goblin"), 2);
  const low = play(mine(set(fight(), "pc", { traits: ["Aura of Protection"], spellMod: 4, checks: { cha: -1 } })));
  ok(await low.call("effect", { caster: "Tomas", name: "Aura of Protection", targets: ["Goblin"] }));
  assert.equal(aura(low.m.scene, "goblin"), 1, "at least +1");
  assert.equal(c(low.m.scene, "pc").spellMod, 4);
});
