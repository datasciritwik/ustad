import assert from "node:assert/strict";
import { test } from "node:test";
import { squatCounter } from "./squat.js";

// A stick person with real leg lengths, filmed by a pretend phone. No video, no real people.
const rad = (d) => (d * Math.PI) / 180;
const noise = (seed) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647 + (seed = (seed * 16807) % 2147483647) / 2147483647 - 1);
function person(thigh, { turn = 0, phone = 0.5, away = 2.8, shake = 0, side = 0, rnd = noise(7) } = {}) {
  const body = [], lean = rad((30 * thigh) / 100), t = rad(thigh);
  const ankle = [0, 0.08], knee = [0.43 * Math.sin(lean), 0.08 + 0.43 * Math.cos(lean)];
  const hip = [knee[0] - 0.43 * Math.sin(t), knee[1] + 0.43 * Math.cos(t)];
  [[-0.12, 23], [0.12, 24]].forEach(([w, i]) => [hip, knee, ankle].forEach(([fwd, up], j) => {
    const right = w * Math.cos(rad(turn)) + fwd * Math.sin(rad(turn)) + side, near = fwd * Math.cos(rad(turn)) - w * Math.sin(rad(turn));
    const f = 1 / (away - near) / 1.1;
    body[i + j * 2] = { x: 0.5 + right * f + rnd() * shake, y: 0.55 - (up - phone) * f + rnd() * shake, visibility: 0.95 };
  }));
  return body;
}
// Bends to `deg` (90 is thighs level) and back, once per item.
function film(squats, view = {}, { fps = 30, ms = 2200, before = 1200, rest = 500, top = 4 } = {}) {
  const c = squatCounter(), reps = [], rnd = noise(42); let now = 0;
  const show = (deg) => { const r = c.see(person(deg, { ...view, rnd }), now); if (r) reps.push(r.kind); now += 1000 / fps; };
  const stand = (t) => { for (const end = now + t; now < end;) show(4); };
  stand(before);
  for (const deg of squats) { for (const from = now; now < from + ms;) show(top + (deg - top) * Math.sin((Math.PI * (now - from)) / ms) ** 2); stand(rest); }
  stand(500);
  const gone = (t) => { for (const end = now + t; now < end; now += 1000 / fps) c.see(undefined, now); };
  return { reps, c, show, stand, gone };
}
const views = [];
for (const turn of [0, 45, 90]) for (const phone of [0.2, 0.5, 0.7]) views.push({ turn, phone });

for (const v of views) {
  const name = `turned ${v.turn}°, phone ${v.phone} m up`;
  test(`counts deep squats: ${name}`, () => assert.deepEqual(film([95, 90, 100], v).reps, ["counted", "counted", "counted"]));
  test(`refuses half squats: ${name}`, () => assert.deepEqual(film([50, 55, 45], v).reps, ["refused", "refused", "refused"]));
}
test("same answers near and far, on slow and fast phones, with shaky points", () => {
  for (const away of [2, 4]) for (const fps of [12, 60]) assert.deepEqual(film([95, 50], { away, shake: 0.004 }, { fps }).reps, ["counted", "refused"], `${away} m, ${fps} fps`);
});
test("counts quick and slow squats", () => {
  for (const ms of [1100, 6000]) assert.deepEqual(film([95], {}, { ms }).reps, ["counted"], `${ms} ms`);
});
test("counts very quick squats, even back to back and without standing up straight", () => {
  for (const fps of [15, 30, 60]) for (const turn of [0, 90]) {
    assert.deepEqual(film([95, 95, 95], { turn }, { ms: 500, fps }).reps, Array(3).fill("counted"), `with rests, ${turn}°, ${fps} fps`);
    assert.deepEqual(film([95, 95, 95, 95], { turn }, { ms: 600, rest: 0, fps }).reps, Array(4).fill("counted"), `no rests, ${turn}°, ${fps} fps`);
    assert.deepEqual(film([95, 95, 95], { turn }, { ms: 700, rest: 0, top: 32, fps }).reps, Array(3).fill("counted"), `knees never straight, ${turn}°, ${fps} fps`);
  }
});
test("shaky points don't split one squat into two", () => {
  for (const ms of [700, 2200, 6000]) assert.deepEqual(film([95, 95], { shake: 0.006 }, { ms }).reps, ["counted", "counted"], `${ms} ms`);
});
test("says when to go lower and when to come up", () => {
  const f = film([]); f.stand(300);
  assert.equal(f.c.cue, "down");
  for (let d = 4; d < 60; d += 4) f.show(d);
  assert.equal(f.c.cue, "down"); assert.ok(f.c.progress > 0.3 && f.c.progress < 1);
  for (let d = 60; d < 96; d += 4) f.show(d);
  assert.equal(f.c.cue, "up"); assert.equal(f.c.progress, 1);
  f.stand(500);
  assert.equal(f.c.cue, "down"); assert.ok(f.c.progress < 0.1);
});
test("ignores standing still, small dips and glitches", () => {
  assert.deepEqual(film([], { shake: 0.006 }, { before: 20_000 }).reps, []);
  assert.deepEqual(film([20, 25, 30]).reps, []);
  const f = film([]); f.show(100); f.stand(1000);
  assert.deepEqual(f.reps, []);
});
test("leaving halfway through adds nothing", () => {
  const f = film([]);
  for (let d = 4; d < 95; d += 4) f.show(d);
  f.gone(1000);
  assert.equal(f.c.ready, false);
  f.stand(2000);
  assert.equal(f.c.counted + f.c.refused, 0);
  assert.equal(f.c.ready, true);
});
test("another person walking in mid-squat adds nothing", () => {
  const c = squatCounter(); let now = 0;
  const go = (deg, side, n) => { for (let i = 0; i < n; i++) c.see(person(deg, { side }), (now += 33)); };
  go(4, -0.6, 40); for (let d = 4; d < 95; d += 5) go(d, -0.6, 1);
  go(4, 0.6, 60);
  assert.equal(c.counted + c.refused, 0);
});
test("sitting down for long isn't a squat", () => assert.deepEqual(film([95], {}, { ms: 40_000 }).reps, []));
