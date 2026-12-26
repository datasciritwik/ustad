import assert from "node:assert/strict";
import test from "node:test";
import { moods } from "./mood.js";

/** @param {[string, number][]} reps kind, and ms since the one before */
const run = (reps) => { const see = moods(); let now = 1000; return reps.map(([kind, ms]) => see(kind, (now += ms))); };

test("eight good ones in a row are a streak, a half one starts it over", () => {
  assert.deepEqual(run(Array(8).fill(["counted", 2000])), ["", "", "", "", "", "", "", "streak"]);
  assert.ok(run([...Array(7).fill(["counted", 2000]), ["refused", 2000], ["counted", 2000]]).every((m) => !m));
});
test("two half squats in a row", () => assert.deepEqual(run([["refused", 2000], ["counted", 2000], ["refused", 2000], ["refused", 2000]]), ["", "", "", "halves"]));
test("much slower than you began, but a rest isn't slow", () => {
  const usual = Array(4).fill(["counted", 2500]);
  assert.equal(run([...usual, ["counted", 6000]]).at(-1), "slowing");
  assert.equal(run([...usual, ["counted", 20_000]]).at(-1), "");
});
test("he isn't nudged again for a while", () => {
  assert.equal(run([["refused", 2000], ["refused", 2000], ["refused", 2000], ["refused", 2000]]).filter(Boolean).length, 1);
  assert.equal(run([["refused", 2000], ["refused", 2000], ["refused", 26_000], ["refused", 2000]]).filter(Boolean).length, 2);
});
