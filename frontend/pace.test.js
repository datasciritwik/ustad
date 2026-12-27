import { test } from "node:test";
import assert from "node:assert/strict";
import { restLeft, stopwatch } from "./pace.js";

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
