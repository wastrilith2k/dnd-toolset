// C21's review: Graze when a reaction turns a held hit into a miss, a held hit when the app starts the next turn itself, oil on a creature
// Fire can't hurt, and a hazard named like thrown gear. Through dndTools, the input schema parsed. Rules paraphrased from the System Reference
// Document 5.2.1 by Wizards of the Coast LLC (https://www.dndbeyond.com/srd), licensed under CC-BY-4.0
// (https://creativecommons.org/licenses/by/4.0/legalcode).
import { test } from "node:test";
import assert from "node:assert/strict";
import { seeded } from "../src/dice.ts";
import { startTurn } from "../src/scene.ts";
import { c, fight, mine, play, set } from "./features-helpers.ts";
import { faces } from "./helpers.ts";

const ok = (out: Record<string, unknown>) => { assert.equal(out.error, undefined, String(out.error)); return out; };

test("Graze: a held hit that Shield turns into a miss still deals the ability modifier", async () => {
  const s = set(fight(), "orc", { traits: ["Shield"], ac: 15, hp: 50 });
  c(s, "pc").attacks![0]!.mastery = "Graze";
  const mod = c(s, "pc").attacks![0]!.mod!;
  const p = play(mine(s, "pc"), faces([11, 20], [3, 6], [3, 6]));
  assert.equal(ok(await p.call("attack", { attacker: "Tomas", attack: "Greatsword", target: "Orc" })).pending, true);
  const out = ok(await p.call("react", { reaction: "Shield" }));
  assert.equal(out.hit, false);
  assert.match(String(out.text), /a miss\..* Graze: \d+ /);
  assert.equal(c(p.m.scene, "orc").hp, 50 - mod);
});

test("startTurn lands a hit still held (its target took no reaction): an app that drives turns itself loses none", async () => {
  const p = play(mine(set(fight(), "pc", { traits: ["Uncanny Dodge"] }), "orc"), seeded(2));
  assert.equal(ok(await p.call("attack", { attacker: "Orc", attack: "Greataxe", target: "Tomas" })).pending, true);
  const next = startTurn(p.m.scene, "pc", seeded(1));
  assert.equal(next.pending, undefined);
  assert.ok(c(next, "pc").hp < 30, "the hit landed");
  assert.equal(c(next, "pc").reacted, undefined, "no reaction spent");
});

test("oil stays on a creature immune to Fire; Acid with no thrower is a hazard's save with the call's DC", async () => {
  const s = set(fight(), "orc", { immune: ["fire"] });
  s.lasting = [{ name: "Oil", by: "pc", on: "orc", oil: true, left: 10 }];
  const p = play(s, seeded(3));
  ok(await p.call("damage", { targets: ["Orc"], damage: [{ dice: "1d6", type: "fire" }] }));
  assert.ok(p.m.scene.lasting?.some((l) => l.oil), "not burnt away for nothing");
  const out = ok(await p.call("save", { targets: ["Orc"], dc: 12, source: "Acid" }));
  assert.match(String(out.text), /DC 12/);
});
