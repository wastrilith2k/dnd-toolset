import { test } from "node:test";
import assert from "node:assert/strict";
import { adjust, hurt } from "../src/defenses.ts";

test("immunity, resistance, vulnerability", () => {
  assert.equal(adjust(7, "fire", { immune: ["fire"] }).amount, 0);
  assert.equal(adjust(7, "fire", { resist: ["fire"] }).amount, 3);
  assert.equal(adjust(7, "Fire", { resist: ["fire"], vuln: ["fire"] }).amount, 6);
  assert.equal(adjust(7, "cold", { resist: ["fire"] }).amount, 7);
});

test("hurt adjusts each part by its own type", () => {
  const r = hurt([{ amount: 7, type: "fire" }, { amount: 3, type: "cold" }], { resist: ["fire"] });
  assert.equal(r.amount, 6);
  assert.equal(r.note, " (resisted: fire)");
});

test("Petrified resists all damage", () => {
  assert.equal(hurt([{ amount: 9, type: "" }], { conditions: ["Petrified"] }).amount, 4);
});

test("halving rounds the whole down, not each part", () => {
  assert.equal(hurt([{ amount: 3, type: "fire" }, { amount: 3, type: "cold" }], {}, true).amount, 3);
});
