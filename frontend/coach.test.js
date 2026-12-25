import assert from "node:assert/strict";
import { test } from "node:test";
import { LATE, coach } from "./coach.js";

const run = (frames) => { let shouts = 0; const see = coach(() => shouts++); for (const [short, progress, rep = null, age = 30] of frames) see({ short, progress }, rep, age); return shouts; };
const half = [[false, 0.5], [true, 0.4], [true, 0.2], [false, 0, { kind: "refused" }]];

test("shouts once per half squat, while you're coming up", () => {
  assert.equal(run(half), 1);
  assert.equal(run([...half, ...half, ...half]), 3);
  assert.equal(run([[true, 0.4], [false, 0.7], [true, 0.6]]), 1); // went lower after the shout: once is enough
});
test("says nothing for a good squat", () => assert.equal(run([[false, 0.5], [false, 1], [false, 0.3], [false, 0, { kind: "counted" }]]), 0));
test("a late shout is dropped, not saved for the next squat", () => {
  assert.equal(run([[true, 0.4, null, LATE + 1], [true, 0.3, null, 30], [false, 0, { kind: "refused" }]]), 0);
  assert.equal(run([[true, 0.4, null, LATE]]), 1);
});
