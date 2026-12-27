import assert from "node:assert/strict";
import { test } from "node:test";
import { squatCounter, trouble } from "./squat.js";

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
test("an ordinary squat, a hand's width above thighs level, counts; clearly higher is refused", () => {
  const cam = film([69, 69, 64], { turn: 45 });
  assert.deepEqual(cam.reps, ["counted", "counted", "refused"]);
});
// Stands on one leg and pulls the other knee up to `deg` (90 is thigh level), foot hanging below it.
const lifted = (deg, view) => {
  const body = person(4, view), up = person(deg, view), hip = body[23], drop = hip.y - up[23].y, over = hip.x - up[23].x;
  for (const i of [25, 27]) body[i] = { ...up[i], x: up[i].x + over, y: up[i].y + drop };
  return body;
};
const marching = (view, hidden = false) => {
  const c = squatCounter(), rnd = noise(9); let now = 0, short = 0; const reps = [];
  const show = (body) => { if (hidden) for (const i of [24, 26, 28]) body[i].visibility = 0.1; const r = c.see(body, now); if (r) reps.push(r.kind); if (c.short) short++; now += 1000 / 30; };
  for (let i = 0; i < 40; i++) show(person(4, { ...view, rnd }));
  for (const deg of [60, 90, 120]) for (const ms of [500, 700, 1500]) {
    for (const from = now; now < from + ms;) show(lifted(4 + (deg - 4) * Math.sin((Math.PI * (now - from)) / ms) ** 2, { ...view, rnd }));
    for (let i = 0; i < 15; i++) show(person(4, { ...view, rnd }));
  }
  for (let i = 0; i < 30; i++) show(person(4, { ...view, rnd }));
  for (const from = now; now < from + 1500;) show(person(4 + 91 * Math.sin((Math.PI * (now - from)) / 1500) ** 2, { ...view, rnd }));
  for (let i = 0; i < 20; i++) show(person(4, { ...view, rnd }));
  return { reps, short };
};
test("lifting one knee isn't a squat, and a real squat after it still counts", () => {
  for (const v of views) for (const shake of [0, 0.003]) for (const hidden of v.turn === 90 ? [false, true] : [false])
    assert.deepEqual(marching({ ...v, shake }, hidden), { reps: ["counted"], short: 0 }, JSON.stringify({ ...v, shake, hidden }));
});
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

// Films one squat and notes when he could first speak, and when the squat was finally judged.
function timing(deg, { ms = 1500, fps = 30, shake = 0.003 } = {}) {
  const c = squatCounter(), rnd = noise(11); let now = 0, early = 0, judged = 0;
  const show = (d) => { const rep = c.see(person(d, { shake, rnd }), now); if (c.short) early ||= now; if (rep) judged ||= now; now += 1000 / fps; };
  while (now < 1500) show(4);
  const from = now;
  while (now < from + ms) show(4 + (deg - 4) * Math.sin((Math.PI * (now - from)) / ms) ** 2);
  for (const end = now + 800; now < end;) show(4);
  const turn = from + ms / 2;
  return { early: early && early - turn, judged: judged - turn };
}
test("knows a half squat as you turn around, before you've stood up", () => {
  for (const fps of [15, 30]) for (const ms of [1000, 1500, 2500]) for (const deg of [45, 50, 55]) {
    const { early, judged } = timing(deg, { ms, fps }), name = `${deg}°, ${ms} ms, ${fps} fps: ${Math.round(early)} against ${Math.round(judged)} ms`;
    assert.ok(early > 0 && early < ms * 0.3 && early < judged, name);
  }
});
test("never calls a deep squat short", () => {
  for (const fps of [15, 30, 60]) for (const ms of [900, 1500, 4000]) assert.equal(timing(95, { ms, fps, shake: 0.004 }).early, 0, `${ms} ms, ${fps} fps`);
});

test("a short gap mid-set loses nothing: no standing still again, no missing squats", () => {
  const f = film([95, 95], {}, { rest: 200, ms: 1300 });
  for (const gap of [600, 3000]) {
    f.gone(gap);
    for (let k = 0; k < 6; k++) {
      for (let t = 0; t < 1300; t += 33) { f.show(4 + 91 * Math.sin((Math.PI * t) / 1300) ** 2); assert.ok(f.c.ready); }
      for (let t = 0; t < 200; t += 33) f.show(4);
    }
  }
  assert.deepEqual([f.c.counted, f.c.refused], [14, 0]);
  f.gone(16_000);
  assert.equal(f.c.ready, false); // long enough to be someone else
});
test("coming back halfway up isn't a squat, and one wild frame changes nothing", () => {
  const f = film([]);
  f.gone(700); for (let d = 90; d > 4; d -= 4) f.show(d); f.stand(600);
  assert.equal(f.c.counted + f.c.refused, 0);
  f.c.see(person(4, { side: 1.2 }), 1e6); // far to one side, and long after
  assert.equal(f.c.counted + f.c.refused, 0);
});
test("says whether it can't see you, or just your feet", () => {
  assert.equal(trouble(undefined), "nobody");
  assert.equal(trouble(person(4, { phone: 1.6 })), "feet");
  assert.equal(trouble(person(4)), null);
});
test("camera shake too quick to be a squat gets no shout and no refusal", () => {
  for (const fps of [15, 30, 60]) for (const ms of [100, 150, 200]) for (const deg of [60, 75]) {
    const f = film([]); let shouts = 0;
    for (let k = 0; k < 5; k++) {
      for (let t = 0; t < ms; t += 1000 / fps) { f.show(4 + (deg - 4) * Math.sin((Math.PI * t) / ms) ** 2); if (f.c.short) shouts++; }
      for (let t = 0; t < 600; t += 1000 / fps) { f.show(4); if (f.c.short) shouts++; }
    }
    assert.deepEqual([shouts, f.c.refused], [0, 0], `${ms} ms, ${deg}°, ${fps} fps`);
  }
});
test("a quick but real half squat is still called in time", () => {
  for (const fps of [15, 30, 60]) for (const ms of [800, 1000]) {
    const { early, judged } = timing(55, { ms, fps });
    assert.ok(early > 0 && early < judged, `${ms} ms, ${fps} fps: ${early} against ${judged}`);
  }
});
// Good squats on a device that freezes for `hang` ms, starting at each point of the squat in turn.
function frozen(hang, deg = 95, ms = 1300) {
  const out = { counted: 0, refused: 0, shouts: 0, squats: 0 };
  for (let at = 0; at < ms; at += 50) {
    const c = squatCounter(), rnd = noise(5); let called = false;
    for (let t = -1500; t < ms + 1200; t += 33) {
      if (t > at && t < at + hang) continue; // these frames never arrive
      c.see(person(t < 0 || t > ms ? 4 : 4 + (deg - 4) * Math.sin((Math.PI * t) / ms) ** 2, { rnd, shake: 0.003 }), t + 1500);
      if (c.short) called = true;
    }
    out.counted += c.counted; out.refused += c.refused; out.shouts += +called; out.squats++;
  }
  return out;
}
test("when the device freezes, a good squat is never refused or shouted at", () => {
  for (const hang of [250, 400, 700, 1200]) for (const deg of [80, 95]) {
    const r = frozen(hang, deg, 900);
    assert.deepEqual([r.refused, r.shouts], [0, 0], `${hang} ms freeze: ${JSON.stringify(r)}`);
  }
});
test("sitting down on a chair for ten seconds is not a slow squat", () => {
  const f = film([]);
  for (let d = 4; d < 90; d += 3) f.show(d);
  for (let i = 0; i < 300; i++) f.show(90);
  for (let d = 90; d > 4; d -= 3) f.show(d);
  f.stand(1000);
  assert.equal(f.c.counted, 0);
});
