import { test } from "node:test";
import assert from "node:assert/strict";
import { EXERCISES, RETIRED, firstPlan } from "./exercises.js";
import { attend, dayOf, daysAway, planOf, prefs, restore, star, stepPlan, sumsOf, wipe } from "./prefs.js";

test("old saved data still loads", () => {
  const p = restore({ lang: "ta", met: true, answers: { stops: 2 }, last: { counted: 5 } });
  assert.deepEqual([p.lang, p.last?.counted, p.answers.stops, p.plan.key, p.days, p.plans], ["ta", 5, 2, "squat", [], {}]);
});
test("rubbish in storage is replaced", () => {
  const p = restore({ days: "monday", plan: { key: "flying" }, plans: null });
  assert.deepEqual([p.days, p.plan.key, p.plans], [[], "squat", {}]);
  assert.equal(restore(null).plan.key, "squat");
});
test("a plan starts from the first plan and stays in range", () => {
  assert.deepEqual(planOf("squat", {}), { sets: 3, reps: 8, kilos: 0 });
  assert.deepEqual(planOf("plank", { plank: { sets: 99, reps: 1 } }), { sets: 6, reps: 10, kilos: 0 });
});
test("steps: reps by one, held seconds by five, kilos by 2.5, never outside the range", () => {
  const plan = { sets: 1, reps: 30, kilos: 0 };
  assert.equal(stepPlan("squat", plan, "reps", 1).reps, 30);
  assert.equal(stepPlan("squat", plan, "sets", -1).sets, 1);
  assert.equal(stepPlan("plank", plan, "reps", 1).reps, 35);
  assert.equal(stepPlan("deadlift", plan, "kilos", 1).kilos, 2.5);
});
test("a day counts once, on the local calendar, at most 400", () => {
  const late = new Date(2026, 11, 27, 23, 59);
  assert.equal(dayOf(late), "2026-12-27");
  assert.deepEqual(attend(["2026-12-26", "2026-12-27"], late), ["2026-12-26", "2026-12-27"]);
  const many = Array.from({ length: 400 }, (_, i) => dayOf(new Date(2025, 0, 1 + i)));
  const next = attend(many, late);
  assert.deepEqual([next.length, next.at(-1)], [400, "2026-12-27"]);
});
test("days away", () => {
  const today = new Date(2026, 11, 27, 1);
  assert.equal(daysAway([], today), 0);
  assert.equal(daysAway(["2026-12-27"], today), 0);
  assert.equal(daysAway(["2026-12-20", "2026-12-24"], today), 3);
});
test("a star is kept on the phone, once a day, and goes when everything is deleted", () => {
  const kept = new Map();
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v), removeItem: (k) => kept.delete(k) } });
  const today = new Date(2027, 0, 20, 9);
  assert.equal(star(today), 0);
  assert.equal(star(today), 1);
  const saved = restore(JSON.parse(kept.get("ustad.phone")));
  assert.deepEqual([saved.stars, saved.shared], [["2027-01-20"], 2]);
  wipe();
  assert.deepEqual([prefs.stars, prefs.shared, kept.size], [[], undefined, 0]);
});
test("a phone that still has a retired exercise opens on its replacement and loses nothing", () => {
  for (const [old, now] of Object.entries(RETIRED)) {
    const day = "2027-01-04", saved = { last: { counted: 9, key: old }, plan: { key: old }, plans: { [old]: { sets: 5, reps: 12, kilos: 40 } }, lifted: { [old]: 40 }, days: [day], stars: [day], log: [{ day, key: old, sets: 5, counted: 9, kilos: 40 }] };
    const p = restore(JSON.parse(JSON.stringify(saved)));
    assert.deepEqual([p.plan.key, p.days, p.stars, p.log, p.last], [now, [day], [day], saved.log, saved.last]);
    assert.ok(Object.hasOwn(EXERCISES, now) && !Object.hasOwn(EXERCISES, old));
    assert.deepEqual(planOf(p.plan.key, p.plans), firstPlan(now)); // the old weight was for another movement
    assert.deepEqual(sumsOf(p.log, day), { workouts: 1, reps: 9, seconds: 0 });
  }
});
