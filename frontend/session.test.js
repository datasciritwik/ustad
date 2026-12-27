import { test } from "node:test";
import assert from "node:assert/strict";
import { session } from "./session.js";

const reps = (s, n, kind) => { let end = ""; for (let i = 0; i < n; i++) end = s.rep(kind) || end; return end; };

test("reaching the target rests, and the last set ends the workout", () => {
  const s = session({ sets: 3, reps: 2 });
  assert.equal(reps(s, 1), "");
  assert.equal(s.rep(), "rest");
  assert.equal(s.next(), true);
  assert.deepEqual([s.set, s.done], [2, 0]);
  assert.equal(reps(s, 2), "rest");
  s.next();
  assert.equal(reps(s, 2), "done");
  assert.deepEqual(s.totals, { counted: 6, refused: 0, sets: 3, early: false });
});
test("half reps are counted apart and don't reach the target", () => {
  const s = session({ sets: 1, reps: 2 });
  reps(s, 5, "refused"); s.rep();
  assert.deepEqual([s.phase, s.done, s.totals.refused], ["set", 1, 5]);
});
test("nothing counts in rest or after the end, and next only works from rest", () => {
  const s = session({ sets: 2, reps: 1 });
  assert.equal(s.next(), false);
  s.rep(); reps(s, 3); reps(s, 2, "refused");
  assert.deepEqual([s.totals.counted, s.totals.refused], [1, 0]);
  s.next(); s.rep(); s.rep();
  assert.equal(s.next(), false);
  assert.equal(s.totals.counted, 2);
});
test("stopping before the end is early", () => {
  const s = session({ sets: 2, reps: 3 });
  reps(s, 3);
  assert.deepEqual(s.totals, { counted: 3, refused: 0, sets: 1, early: true });
});
