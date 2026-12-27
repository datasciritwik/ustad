import { test } from "node:test";
import assert from "node:assert/strict";
import { pace, restLeft, stopwatch } from "./pace.js";

test("five seconds to get ready, then one rep every beat", () => {
  assert.deepEqual(pace(0, { beat: 3 }), { wait: 5, done: 0, d: 0 });
  assert.equal(pace(4001, { beat: 3 }).wait, 1);
  assert.equal(pace(5000 + 2999, { beat: 3 }).done, 0);
  assert.equal(pace(5000 + 6000, { beat: 3 }).done, 2);
  assert.equal(pace(5000 + 1500, { beat: 3 }).d, 1);
});
test("a hold counts seconds and stays still", () => {
  assert.deepEqual(pace(5000 + 12_400, { holds: true }), { wait: 0, done: 12, d: 0 });
});
test("rest is 45 seconds", () => {
  assert.deepEqual([restLeft(0), restLeft(44_100), restLeft(45_000), restLeft(99_000)], [45, 1, 0, 0]);
});
test("paused, hidden or stuck time doesn't count", () => {
  const w = stopwatch();
  w.tick(0, true); w.tick(500, true);
  w.tick(900, false); w.tick(60_000, false);
  w.tick(60_100, true); w.tick(60_600, true); // the first tick back only starts it again
  assert.equal(w.ms, 1000);
  w.tick(90_000, true);
  assert.equal(w.ms, 2000);
});
