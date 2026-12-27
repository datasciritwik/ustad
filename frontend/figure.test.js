import test from "node:test";
import assert from "node:assert/strict";
import { figure, move, STILL } from "./figure.js";
import { EXERCISES } from "./exercises.js";

/** The body's joints and round bits, which must all be inside the drawing. */
function outside(svg) {
  const [x, y, w, h] = svg.match(/viewBox="([^"]+)"/)[1].split(" ").map(Number), points = [];
  for (const [, d] of svg.matchAll(/<path d="(M[^"]*L[^"]*)" stroke="[^"]*" stroke-width="(?:22|32|46)"/g))
    for (const pair of d.slice(1).split("L")) points.push(pair.split(" ").map(Number));
  for (const [, cx, cy] of svg.matchAll(/<circle cx="([^"]+)" cy="([^"]+)"/g)) points.push([Number(cx), Number(cy)]);
  assert.ok(points.length >= 8, "found the body");
  return points.filter(([px, py]) => !(px >= x && px <= x + w && py >= y && py <= y + h));
}

for (const [key, ex] of Object.entries(EXERCISES))
  test(`${key} is drawn, whole, all the way through the rep`, () => {
    assert.ok(ex.figure in STILL);
    for (const d of [0, 0.25, 0.5, 0.75, 1]) {
      const svg = figure(ex.figure, d, { gym: ex.mode === "gym" });
      assert.doesNotMatch(svg, /NaN|undefined|null/);
      assert.deepEqual(outside(svg), [], `d=${d}`);
    }
  });

test("only weighted lunges carry a weight", () => assert.notEqual(figure("lunge", 0, { gym: true }), figure("lunge", 0)));

test("move redraws inside the same svg", () => {
  const svg = { innerHTML: "", getAttribute: () => "push", matches: () => true };
  move(svg, "push", 1);
  assert.match(svg.innerHTML, /<circle/);
  assert.doesNotMatch(svg.innerHTML, /<svg/);
});
