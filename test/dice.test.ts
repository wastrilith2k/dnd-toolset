import { test } from "node:test";
import assert from "node:assert/strict";
import { doubled, roll, seeded } from "../src/dice.ts";

test("seeded rng repeats", () => {
  const a = seeded(1), b = seeded(1);
  const xs = Array.from({ length: 5 }, a), ys = Array.from({ length: 5 }, b);
  assert.deepEqual(xs, ys);
  assert.ok(xs.every((x) => x >= 0 && x < 1));
});

test("roll is deterministic under a seed", () => {
  const r1 = roll("1d20+5", seeded(7)), r2 = roll("1d20+5", seeded(7));
  assert.equal(r1.total, r2.total);
  assert.ok(r1.dice[0]! >= 1 && r1.dice[0]! <= 20);
  assert.equal(r1.total, r1.dice[0]! + 5);
});

test("advantage keeps the higher d20", () => {
  const r = roll("1d20+2 adv", seeded(3));
  assert.equal(r.dice.length, 2);
  assert.equal(r.kept[0], Math.max(...r.dice));
});

test("doubled doubles dice counts, not numbers", () => {
  assert.equal(doubled("1d10+3"), "2d10+3");
  assert.equal(doubled("2d6+1d4-1"), "4d6+2d4-1");
  assert.equal(doubled("d8"), "2d8");
});

test("bad expression throws", () => {
  assert.throws(() => roll("bad"), /Bad dice expression/);
});
