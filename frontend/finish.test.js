import { test } from "node:test";
import assert from "node:assert/strict";
import { finishLine, headlineOf, proudLine, showedUp } from "./finish.js";

const cases = [
  ["more than last time", { counted: 8, refused: 0, last: { counted: 5 } }, "more"],
  ["the same", { counted: 5, refused: 1, last: { counted: 5 } }, "same"],
  ["fewer", { counted: 4, refused: 0, last: { counted: 9 } }, "fewer"],
  ["very short", { counted: 2, refused: 0, last: { counted: 1 } }, "short"],
  ["nothing at all", { counted: 0, refused: 0 }, "short"],
  ["all refused", { counted: 0, refused: 4, last: null }, "refused"],
  ["first ever", { counted: 5, refused: 0, last: null }, "first"],
  ["stopped after pain, even with a record", { counted: 20, refused: 0, hurt: true, last: { counted: 1 } }, "hurt"],
  ["stopped after pain and not saved", { counted: 0, refused: 3, hurt: true, unsaved: true }, "hurt"],
  ["couldn't be saved", { counted: 6, refused: 0, unsaved: true }, "unsaved"],
  ["still asking", { counted: 6, refused: 0 }, "wait"],
  ["stopped before the plan was done", { counted: 9, refused: 0, early: true, last: { counted: 5 }, best: 5 }, "early"],
  ["stopped very early", { counted: 2, refused: 0, early: true, last: null }, "short"],
  ["back after three days", { counted: 6, refused: 0, gap: 3, last: { counted: 1 }, best: 1 }, "comeback"],
  ["two days is not a comeback", { counted: 6, refused: 0, gap: 2, last: { counted: 6 }, best: 6 }, "same"],
  ["a record", { counted: 9, refused: 0, last: { counted: 5 }, best: 8, kilos: 20, lastKilos: 20 }, "record"],
  ["more reps with less weight is no record", { counted: 9, refused: 0, last: { counted: 5 }, best: 8, kilos: 10, lastKilos: 20 }, "more"],
  ["no record without an earlier best", { counted: 9, refused: 0, last: null, best: null }, "first"],
];
for (const [name, workout, line] of cases) test(name, () => assert.equal(finishLine(workout), line));

test("the headline is the first true one: record, comeback, streak, first ever, else counted by Ustad", () => {
  const all = { counted: 10, best: 9, gap: 5, streak: 4, first: true };
  assert.equal(headlineOf(all), "record");
  assert.equal(headlineOf({ ...all, best: 10 }), "back");
  assert.equal(headlineOf({ ...all, best: 10, gap: 2 }), "streak");
  assert.equal(headlineOf({ ...all, best: 10, gap: 2, streak: 2 }), "first");
  assert.equal(headlineOf({ ...all, best: 10, gap: 2, streak: 2, first: false }), "every");
});
test("no record without a number to beat, or by lifting less", () => {
  assert.equal(headlineOf({ counted: 10, best: null }), "every");
  assert.equal(headlineOf({ counted: 10 }), "every");
  assert.equal(headlineOf({ counted: 10, best: 9, kilos: 15, lastKilos: 20 }), "every");
});
test("stopping early or barely starting is 'showed up', not 'passed'", () => {
  assert.equal(showedUp({ counted: 2 }), true);
  assert.equal(showedUp({ counted: 20, early: true }), true);
  assert.equal(showedUp({ counted: 3 }), false);
});
test("his first proud line is once, then the others take turns", () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5].map((n) => proudLine(n)), [0, 1, 2, 1, 2, 1]);
});
