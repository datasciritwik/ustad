import assert from "node:assert/strict";
import { test } from "node:test";
import { EXERCISES } from "./exercises.js";
import { GO, VIEW, repCounter } from "./reps.js";

// Stick figures, in torso lengths, filmed by a pretend phone. No video, no real people.
// Angles for limbs: 0 is straight down, 90 is to the right, 180 straight up.

/** @typedef {[number, number]} XY */
/** @typedef {{ s: XY, e: XY, w: XY, h: XY, k: XY, a: XY, ear?: XY, e2?: XY, w2?: XY, s2?: XY, h2?: XY, k2?: XY, a2?: XY }} Figure */

const to = (/** @type {XY} */ [x, y], /** @type {number} */ deg, /** @type {number} */ len) =>
  /** @type {XY} */ ([x + len * Math.sin((deg * Math.PI) / 180), y + len * Math.cos((deg * Math.PI) / 180)]);
/** Where the elbow goes, with the shoulder and the hand given. @returns {XY} */
const elbow = (/** @type {XY} */ s, /** @type {XY} */ w, bend = 1) => {
  const dx = w[0] - s[0], dy = w[1] - s[1], d = Math.min(1.149, Math.max(0.06, Math.hypot(dx, dy)));
  const a = Math.acos(Math.max(-1, Math.min(1, (0.36 + d * d - 0.3025) / (1.2 * d)))) * bend, t = Math.atan2(dy, dx) + a;
  return [s[0] + 0.6 * Math.cos(t), s[1] + 0.6 * Math.sin(t)];
};
const reach = (/** @type {Figure} */ f, /** @type {XY} */ w, bend = 1) => ({ ...f, w, e: elbow(f.s, w, bend) });
const arm = (/** @type {Figure} */ f, /** @type {number} */ upper, /** @type {number} */ fore) => {
  const e = to(f.s, upper, 0.6);
  return { ...f, e, w: to(e, fore, 0.55) };
};

const stand = arm({ s: [0, -1], e: [0, 0], w: [0, 0], h: [0, 0], k: [0, 0.8], a: [0, 1.6] }, 0, 0);
const seated = { ...stand, k: /** @type {XY} */ ([0.8, 0.05]), a: /** @type {XY} */ ([0.8, 0.85]) };
/** Face down with the hands on the floor, shoulders `d` lower than at the top. */
const prone = (/** @type {number} */ d) => reach({ ...stand, s: [-0.5, d], h: [0.5, 0.05 + d * 0.6], k: [1.3, 0.12 + d * 0.3], a: [2.1, 0.2], ear: [-0.85, d - 0.05] }, [-0.5, 1.14]);
const back = { ...stand, s: /** @type {XY} */ ([-0.5, 0]), h: /** @type {XY} */ ([0.5, 0]), k: /** @type {XY} */ ([0.95, -0.65]), a: /** @type {XY} */ ([1.5, 0]), ear: /** @type {XY} */ ([-0.85, -0.02]) };
const rowing = { ...stand, s: /** @type {XY} */ ([-0.87, -0.5]) };
const hinged = { ...stand, s: /** @type {XY} */ ([0.74, 0.0]), h: /** @type {XY} */ ([-0.2, 0.34]), k: /** @type {XY} */ ([0.2, 0.8]) };
const lyingFlat = { ...back, k: /** @type {XY} */ ([1.3, 0]), a: /** @type {XY} */ ([2.1, 0]) };
const sled = { ...stand, s: /** @type {XY} */ ([-0.87, -0.5]), k: /** @type {XY} */ ([0.57, -0.57]), a: /** @type {XY} */ ([1.14, -1.14]) };
const split = { ...stand, k2: /** @type {XY} */ ([0, 0.8]), a2: /** @type {XY} */ ([0, 1.6]) };
const lunged = arm({ ...stand, s: [0, -0.3], h: [0, 0.7], k: [0.75, 0.8], a: [0.75, 1.6], k2: [-0.15, 1.35], a2: [-0.9, 1.5] }, 0, 0);
const plankPose = { ...prone(0), e: /** @type {XY} */ ([-0.5, 0.6]), w: /** @type {XY} */ ([-1.05, 0.6]) };

/** Leaning on a table: feet far back, hands at hip height, shoulders `d` nearer to them. */
const inclined = (/** @type {number} */ d) => {
  const foot = /** @type {XY} */ ([-1.75, 1.6]), slope = 128 - d * 18, up = (/** @type {number} */ n) => to(foot, slope, n); // 180 is standing straight
  return reach({ ...stand, a: foot, k: up(0.8), h: up(1.6), s: up(2.6), ear: up(2.95) }, [to(foot, 128, 2.6)[0] + 0.45, to(foot, 128, 2.6)[1] + 1.03]);
};
/** Seen from the front, both arms lifted `deg` from hanging, feet `wide` further apart. */
const facing = (/** @type {number} */ deg, wide = 0, other = deg) => {
  const s = /** @type {XY} */ ([0.25, -1]), s2 = /** @type {XY} */ ([-0.25, -1]), e = to(s, deg, 0.6), e2 = to(s2, -other, 0.6), x = 0.12 + wide / 2;
  return /** @type {Figure} */ ({ s, s2, e, e2, w: to(e, deg, 0.55), w2: to(e2, -other, 0.55), h: [0.15, 0], h2: [-0.15, 0], k: [x * 0.6 + 0.06, 0.8], k2: [-x * 0.6 - 0.06, 0.8], a: [x, 1.6], a2: [-x, 1.6], ear: [0, -1.4] });
};

/** Each exercise: where it starts, how it ends, and how far a half rep goes. @type {Record<string, { from: Figure, to: Figure, half: number }>} */
const MOVES = {
  "push-up": { from: prone(0), to: prone(0.75), half: 0.5 },
  "incline-push-up": { from: inclined(0), to: inclined(0.75), half: 0.5 },
  "pull-up": { from: reach(stand, [0, -2.14]), to: reach({ ...stand, s: [0, -1.85], h: [0, -0.85], k: [0, -0.05], a: [0, 0.75] }, [0, -2.14]), half: 0.55 },
  pulldown: { from: arm(seated, 170, 180), to: arm(seated, 40, 170), half: 0.55 },
  "shoulder-press": { from: arm(stand, 30, 180), to: arm(stand, 175, 180), half: 0.55 }, // elbows square is still the bottom, for many people
  curl: { from: arm(stand, 0, 0), to: arm(stand, 0, 150), half: 0.55 },
  "lateral-raise": { from: facing(8), to: facing(95), half: 0.58 },
  row: { from: reach(rowing, [-0.87, 0.64]), to: reach(rowing, [-0.7, -0.05]), half: 0.5 },
  "bench-press": { from: reach(back, [-0.5, -1.14]), to: reach(back, [-0.5, -0.3]), half: 0.4 },
  deadlift: { from: reach(hinged, [0.74, 1.14]), to: arm(stand, 0, 0), half: 0.6 },
  "leg-press": { from: sled, to: { ...sled, k: [-0.1, -0.8], a: [0.45, -0.62] }, half: 0.7 },
  lunge: { from: split, to: lunged, half: 0.72 },
  crunch: { from: back, to: { ...back, s: to([0.5, 0], -90 - 18, 1), ear: to([0.5, 0], -90 - 19, 1.35) }, half: 0.42 },
  "leg-raise": { from: { ...lyingFlat, e: [0.05, 0], w: [0.5, 0] }, to: { ...lyingFlat, e: [0.05, 0], w: [0.5, 0], k: to([0.5, 0], 180, 0.8), a: to([0.5, 0], 180, 1.6) }, half: 0.6 },
  "jumping-jack": { from: facing(8), to: facing(150, 0.6), half: 0.5 },
  burpee: { from: stand, to: prone(0), half: 0 },
};

const lerp = (/** @type {Figure} */ a, /** @type {Figure} */ b, /** @type {number} */ t) => /** @type {Figure} */ (Object.fromEntries(
  Object.keys({ ...a, ...b }).map((k) => {
    const p = /** @type {Record<string, XY>} */ (a)[k], q = /** @type {Record<string, XY>} */ (b)[k] ?? p;
    return [k, [(p ?? q)[0] + (q[0] - (p ?? q)[0]) * t, (p ?? q)[1] + (q[1] - (p ?? q)[1]) * t]];
  })));

const noise = (/** @type {number} */ seed) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647 + (seed = (seed * 16807) % 2147483647) / 2147483647 - 1);

/** Where the 33 points land in a picture 4:3 wide. */
function points(/** @type {Figure} */ f, { flip = false, shake = 0, rnd = noise(3), hide = /** @type {number[]} */ ([]), move = 0, clearer = 0 } = {}) {
  const body = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, visibility: 0.1 }));
  const put = (/** @type {number} */ i, /** @type {XY} */ [x, y], side = 0) => {
    const X = 0.5 + ((x + move + side * 0.04) * 0.16) / (4 / 3), Y = 0.5 + y * 0.16;
    body[i] = { x: (flip ? 1 - X : X) + rnd() * shake, y: Y + rnd() * shake, visibility: hide.includes(i) ? 0.1 : side === clearer ? 0.99 : side ? 0.9 : 0.95 };
  };
  const ear = f.ear ?? [f.s[0], f.s[1] - 0.35];
  put(7, ear); put(8, ear, 1);
  put(11, f.s); put(13, f.e); put(15, f.w); put(23, f.h); put(25, f.k); put(27, f.a);
  put(12, f.s2 ?? f.s, 1); put(14, f.e2 ?? f.e, 1); put(16, f.w2 ?? f.w, 1); put(24, f.h2 ?? f.h, 1); put(26, f.k2 ?? f.k, 1); put(28, f.a2 ?? f.a, 1);
  return body;
}

function camera(/** @type {string} */ key, { fps = 30, flip = false, shake = 0.002 } = {}) {
  const c = repCounter(key), out = /** @type {string[]} */ ([]), rnd = noise(42);
  let now = 0;
  const show = (/** @type {Figure | null} */ f, extra = {}) => {
    const r = c.see(f ? points(f, { flip, shake, rnd, ...extra }) : undefined, now, 4 / 3);
    if (r) out.push(r.kind);
    now += 1000 / fps;
  };
  const stay = (/** @type {Figure | null} */ f, /** @type {number} */ ms, extra = {}) => { for (const end = now + ms; now < end;) show(f, extra); };
  const move = (/** @type {Figure} */ a, /** @type {Figure} */ b, /** @type {number} */ ms, extra = {}) => { for (const from = now; now < from + ms;) show(lerp(a, b, (now - from) / ms), extra); };
  /** There and back, `top` of the way. */
  const rep = (/** @type {Figure} */ a, /** @type {Figure} */ b, ms = 2000, top = 1, extra = {}) => {
    for (const from = now; now < from + ms;) show(lerp(a, b, (top * (1 - Math.cos((2 * Math.PI * (now - from)) / ms))) / 2), extra);
  };
  return { c, out, show, stay, move, rep, skip: (/** @type {number} */ ms) => { now += ms; } };
}
/** Stand in the start position, then do `n` reps. */
function set(/** @type {string} */ key, n = 3, { top = 1, ms = 2000, view = {} } = {}) {
  const { from, to: end } = MOVES[key], cam = camera(key, view);
  cam.stay(from, 1200);
  for (let i = 0; i < n; i++) { cam.rep(from, end, ms, top); cam.stay(from, 500); }
  cam.stay(from, 500);
  return cam;
}
const views = [{}, { flip: true }, { fps: 12 }, { fps: 12, flip: true }];
const three = (/** @type {string} */ kind) => [kind, kind, kind];

for (const key of Object.keys(MOVES)) {
  test(`${key}: full reps count, facing either way, on slow and fast phones`, () => {
    for (const view of views) for (const ms of [1200, 2000, 4000]) assert.deepEqual(set(key, 3, { view, ms }).out, three("counted"), `${JSON.stringify(view)} ${ms} ms`);
  });
  if (key !== "burpee") test(`${key}: half reps are refused, never counted`, () => {
    for (const view of views) assert.deepEqual(set(key, 3, { view, top: MOVES[key].half }).out, three("refused"), JSON.stringify(view));
  });
  test(`${key}: holding still counts nothing, at either end`, () => {
    for (const f of [MOVES[key].from, MOVES[key].to, stand, seated]) {
      const cam = camera(key, { shake: 0.004 }); cam.stay(f, 60_000);
      assert.deepEqual(cam.out, []);
    }
  });
}

test("lateral raise: arms that come only half way down between reps still count, each one", () => {
  const cam = camera("lateral-raise");
  cam.stay(facing(8), 1200); cam.move(facing(8), facing(50), 500);
  for (let i = 0; i < 4; i++) cam.rep(facing(50), facing(115), 1800);
  cam.move(facing(50), facing(8), 500); cam.stay(facing(8), 500);
  assert.equal(cam.c.counted, 4);
});

test("lateral raise: one arm up is not a rep, even when the model draws both arms on it", () => {
  const up = facing(100), both = { ...up, e2: up.e, w2: up.w }, one = facing(100, 0, 8), rest = facing(8), cam = camera("lateral-raise");
  cam.stay(rest, 1200);
  for (let i = 0; i < 3; i++) { cam.move(rest, one, 700); cam.stay(both, 400); cam.move(one, rest, 700); cam.stay(rest, 500); }
  assert.equal(cam.c.counted, 0);
});

test("incline push-up: at the bottom the body hides the hands, and a wrong guess about them loses no rep", () => {
  const cam = camera("incline-push-up"), up = inclined(0), low = inclined(0.75), guess = { ...low, w: /** @type {XY} */ ([low.s[0], low.s[1] - 0.1]) };
  cam.stay(up, 1200);
  for (let i = 0; i < 3; i++) { cam.move(up, low, 800); cam.stay(guess, 3400); cam.move(low, up, 800); cam.stay(up, 600); }
  assert.equal(cam.c.counted, 3);
});

test("incline push-up: seen from the front it asks you to turn sideways", () => {
  const front = (/** @type {number} */ d) => { const f = inclined(d); return /** @type {Figure} */ ({ ...f, s2: [f.s[0] - 0.75, f.s[1]], h2: [f.h[0] - 0.35, f.h[1]] }); }, cam = camera("incline-push-up");
  cam.stay(front(0), 1500);
  assert.equal(cam.c.trouble, "side");
  for (let i = 0; i < 3; i++) cam.rep(front(0), front(0.75), 2000);
  assert.deepEqual([cam.c.trouble, cam.out.length], ["side", 0]);
});

test("incline push-up: shifting your weight on straight arms is not a rep", () => {
  const up = inclined(0), cam = camera("incline-push-up"), off = up.w[1] - up.s[1];
  const lean = reach({ ...up, s: [up.s[0] + 0.1, up.s[1] + 0.32 * off] }, up.w), straight = { ...lean, e: /** @type {XY} */ ([(lean.s[0] + lean.w[0]) / 2, (lean.s[1] + lean.w[1]) / 2]) };
  const start = { ...up, e: /** @type {XY} */ ([(up.s[0] + up.w[0]) / 2, (up.s[1] + up.w[1]) / 2]) };
  cam.stay(start, 1200);
  for (let i = 0; i < 3; i++) { cam.rep(start, straight, 1800); cam.stay(start, 500); }
  assert.deepEqual(cam.out, []);
});

test("plank: time runs only while the position is good", () => {
  const cam = camera("plank");
  cam.stay(plankPose, 5700);
  assert.ok(cam.c.ready && cam.c.held > 4700 && cam.c.held <= 5100, `${cam.c.held}`);
  const sag = { ...plankPose, h: /** @type {XY} */ ([0.4, 0.55]) }, knees = { ...plankPose, k: /** @type {XY} */ ([1.2, 0.6]), a: /** @type {XY} */ ([1.9, 0.2]) };
  for (const bad of [sag, knees, stand, lyingFlat]) {
    const before = cam.c.held; cam.stay(bad, 5000);
    assert.equal(cam.c.held, before);
    assert.equal(cam.c.ready, false);
    cam.stay(plankPose, 2000);
  }
  assert.deepEqual(cam.out, []);
});
test("nothing counts until the start position has been held still", () => {
  const { from, to: end } = MOVES["push-up"];
  for (const [key, early, late] of /** @type {[string, number, number][]} */ ([["curl", 400, 300], ["push-up", 200, 200]])) {
    const cam = camera(key);
    cam.stay(MOVES[key].from, early);
    assert.equal(cam.c.ready, false);
    assert.equal(cam.c.trouble, "still");
    cam.stay(MOVES[key].from, late);
    assert.equal(cam.c.ready, true);
    assert.equal(cam.c.trouble, null);
  }
  // Starting at the bottom, or never stopping: no start, so no rep.
  const low = camera("push-up"); low.stay(end, 2000); low.move(end, from, 1000);
  assert.deepEqual(low.out, []);
  const sliding = camera("curl");
  for (let i = 0; i < 4; i++) sliding.rep(lerp(MOVES.curl.from, MOVES.curl.to, 0.5), MOVES.curl.to, 1500);
  assert.equal(sliding.c.ready, false);
  const walking = camera("curl");
  for (let i = 0; i < 300; i++) walking.show(MOVES.curl.from, { move: i / 100 - 1.5 });
  assert.equal(walking.c.ready, false);
});
test("walking in, sitting down and bending to the phone count nothing", () => {
  const bend = reach(hinged, [0.74, 1.14]), squat = { ...stand, s: /** @type {XY} */ ([0.3, -0.3]), h: /** @type {XY} */ ([-0.3, 0.6]), k: /** @type {XY} */ ([0.4, 0.9]), e: /** @type {XY} */ ([0.3, 0.3]), w: /** @type {XY} */ ([0.3, 0.85]) };
  for (const key of Object.keys(MOVES)) {
    const cam = camera(key);
    for (let i = 0; i < 90; i++) cam.show({ ...stand, k: [Math.sin(i / 5) * 0.4, 0.75] }, { move: i / 30 - 3 });
    cam.stay(stand, 2000); cam.move(stand, seated, 1000); cam.stay(seated, 3000); cam.move(seated, stand, 1000); cam.stay(stand, 1000);
    cam.move(stand, squat, 700); cam.stay(squat, 500); cam.move(squat, stand, 700); cam.stay(stand, 1000);
    if (key !== "deadlift") { cam.move(stand, bend, 800); cam.stay(bend, 1500); cam.move(bend, stand, 800); cam.stay(stand, 1500); }
    assert.equal(cam.c.counted, 0, `${key} ${cam.c.legs}`);
  }
});
test("leaving the position throws the rep away, and you are no longer ready", () => {
  const { from, to: end } = MOVES["push-up"], cam = camera("push-up");
  cam.stay(from, 1200); cam.move(from, end, 1000); cam.stay(stand, 1500);
  assert.equal(cam.c.ready, false);
  assert.equal(cam.c.trouble, "pose");
  cam.stay(end, 300); cam.move(end, from, 800); cam.stay(from, 1500);
  assert.deepEqual(cam.out, []);
  assert.equal(cam.c.ready, true);
});
test("losing sight mid-rep adds nothing", () => {
  const { from, to: end } = MOVES.curl, cam = camera("curl");
  cam.stay(from, 1200); cam.move(from, end, 800); cam.stay(null, 1500);
  assert.equal(cam.c.trouble, "nobody");
  assert.equal(cam.c.ready, false);
  cam.move(end, from, 800); cam.stay(from, 1500);
  assert.deepEqual(cam.out, []);
});
test("says which part of the trouble it is", () => {
  const cam = camera("push-up");
  cam.stay(prone(0), 200, { hide: [15, 16] });
  assert.equal(cam.c.trouble, "body");
  const facing = points(stand); facing[12] = { ...facing[11], x: facing[11].x + 0.15 };
  cam.c.see(facing, 10_000, 4 / 3);
  assert.equal(cam.c.trouble, "side");
});
test("a frozen camera never gets a good rep refused", () => {
  const { from, to: end } = MOVES.curl;
  // The far end of the movement happens while the camera is stuck.
  for (const [seen, back] of [[0.5, 0.5], [0.55, 0.4], [0.45, 0.45]]) {
    const cam = camera("curl"); cam.stay(from, 1200);
    cam.move(from, lerp(from, end, seen), 500);
    cam.skip(400);
    cam.move(lerp(from, end, back), from, 500); cam.stay(from, 500);
    assert.deepEqual(cam.out, [], `${seen}`);
    assert.equal(cam.c.ready, true);
  }
});
test("a flicker is too quick to be a rep, and a long rest is too slow", () => {
  const { from, to: end } = MOVES.curl, quick = camera("curl", { fps: 60 });
  quick.stay(from, 1200);
  for (let i = 0; i < 5; i++) { quick.rep(from, end, 250); quick.stay(from, 300); }
  assert.deepEqual(quick.out, []);
  const slow = camera("curl"); slow.stay(from, 1200); slow.move(from, end, 1000); slow.stay(end, 17_000); slow.move(end, from, 1000); slow.stay(from, 1000);
  assert.deepEqual(slow.out, []);
});
test("one arm or leg hidden, or swapping which looks clearer, changes nothing", () => {
  const { from, to: end } = MOVES["push-up"], cam = camera("push-up");
  cam.stay(from, 1200);
  for (let i = 0; i < 3; i++) { cam.rep(from, end, 1000, 1, { hide: [12, 14, 16] }); cam.rep(from, end, 1000); cam.stay(from, 300); }
  assert.equal(cam.c.counted, 6);
});
test("the side you started on is kept through the rep, even if the other starts to look clearer", () => {
  const { from, to: end } = MOVES["push-up"], cam = camera("push-up");
  cam.stay(from, 1200);
  // The far arm is only a guess, and never seems to bend.
  const wrong = { ...end, e2: [from.e[0], from.e[1] + 0.75], w2: [from.w[0], from.w[1] + 0.75] };
  let n = 0;
  for (let i = 0; i < 3; i++) {
    for (let t = 0; t < 1500; t += 33) cam.show(lerp({ ...from, e2: from.e, w2: from.w }, /** @type {Figure} */ (wrong), (1 - Math.cos((2 * Math.PI * t) / 1500)) / 2), { clearer: t < 200 ? 0 : Math.floor(n++ / 7) % 2 });
    cam.stay(from, 400);
  }
  assert.deepEqual(cam.out, three("counted"));
});
// Where the model put a real person's shoulders, elbows, hands, hips, knees and feet (left, right) with the phone on the
// floor in front of him: arms straight, then right down. Rounded; the last number is how sure it was.
const FRONT = [
  [[0.57, 0.28, 1], [0.39, 0.27, 1], [0.59, 0.53, 1], [0.36, 0.54, 1], [0.6, 0.81, 1], [0.35, 0.8, 1], [0.52, 0.51, 1], [0.44, 0.5, 1], [0.52, 0.64, 0.3], [0.44, 0.6, 0.2], [0.52, 0.65, 0.1], [0.45, 0.62, 0.1]],
  [[0.56, 0.68, 1], [0.4, 0.66, 1], [0.63, 0.66, 1], [0.33, 0.61, 1], [0.6, 0.82, 1], [0.35, 0.81, 1], [0.52, 0.74, 1], [0.43, 0.71, 1], [0.51, 0.72, 0.1], [0.43, 0.7, 0.1], [0.5, 0.7, 0.1], [0.43, 0.68, 0]],
];
test("push-ups count with the phone in front of you, where the body looks upright", () => {
  for (const [top, n] of [[1, 5], [0.45, 0]]) for (const fps of [30, 12]) {
    const c = repCounter("push-up");
    for (let t = 0; t < 9000; t += 1000 / fps) {
      const p = t < 1000 || t > 8500 ? 0 : (top * (1 - Math.cos((2 * Math.PI * (t - 1000)) / 1500))) / 2;
      const body = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, visibility: 0 }));
      [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28].forEach((id, i) => {
        const [a, b] = [FRONT[0][i], FRONT[1][i]];
        body[id] = { x: a[0] + (b[0] - a[0]) * p, y: a[1] + (b[1] - a[1]) * p, visibility: a[2] };
      });
      c.see(body, t, 16 / 9);
    }
    assert.equal(c.counted, n, `${top} at ${fps}: ${c.legs}`);
  }
});
test("push-ups on the knees count, being on all fours isn't the start of one", () => {
  const kneel = (/** @type {Figure} */ f) => ({ ...f, a: /** @type {XY} */ ([1.2, -0.6]) });
  const cam = camera("push-up"), { from, to: end } = MOVES["push-up"];
  cam.stay(kneel(from), 1000);
  for (let i = 0; i < 3; i++) cam.rep(kneel(from), kneel(end), 1500);
  assert.equal(cam.c.counted, 3);
  const fours = camera("push-up"); fours.stay({ ...prone(0), k: [0.5, 1.1], a: [1.3, 1.14] }, 3000);
  assert.equal(fours.c.ready, false);
});
test("push-ups start while the feet are still shuffling, and need no rest in between", () => {
  const { from, to: end } = MOVES["push-up"], cam = camera("push-up");
  for (let i = 0; i < 45; i++) cam.show({ ...from, h: [0.5 + 0.25 * Math.sin(i / 3), 0.05] });
  for (let i = 0; i < 4; i++) cam.rep(from, end, 1300);
  cam.stay(from, 300);
  assert.equal(cam.c.counted, 4);
});
test("an ordinary push-up, elbows to about 90 degrees, counts", () => {
  const { from } = MOVES["push-up"], cam = camera("push-up"), low = prone(0.45); // shoulders 4/10 of the way down, elbows about 95
  cam.stay(from, 1000);
  for (let i = 0; i < 3; i++) { cam.rep(from, low, 1600); cam.stay(from, 300); }
  assert.deepEqual(cam.out, three("counted"));
});
for (const key of Object.keys(EXERCISES)) test(`${key}: the app can start counting it`, () => {
  const c = repCounter(key);
  assert.ok(VIEW[key] && GO[key]);
  for (const f of [undefined, points(stand), points(seated), points(prone(0))]) for (let t = 0; t < 1000; t += 33) c.see(f, t, 4 / 3);
  assert.equal(c.counted, 0);
});
test("bending the elbows without the body coming down is not a push-up", () => {
  const { from } = MOVES["push-up"], cam = camera("push-up");
  cam.stay(from, 1200);
  for (let i = 0; i < 4; i++) { cam.rep(from, { ...from, e: [-0.02, 0.55] }, 1500); cam.stay(from, 500); }
  assert.deepEqual(cam.out, []);
});
test("curls: both arms together are one rep, one arm after the other are two", () => {
  const { from, to: end } = MOVES.curl, left = { ...from, e: end.e, w: end.w, e2: from.e, w2: from.w }, right = { ...from, e2: end.e, w2: end.w };
  assert.equal(set("curl", 1).c.counted, 1);
  const cam = camera("curl"); cam.stay(from, 1200);
  for (let i = 0; i < 2; i++) { cam.rep(from, left); cam.stay(from, 300); cam.rep(from, right); cam.stay(from, 300); }
  assert.equal(cam.c.counted, 4);
});
/** Three of one movement with another exercise chosen. */
const trick = (/** @type {string} */ key, /** @type {Figure} */ from, /** @type {Figure} */ end) => {
  const cam = camera(key); cam.stay(from, 1200);
  for (let i = 0; i < 3; i++) { cam.rep(from, end, 1500); cam.stay(from, 400); }
  return cam.c;
};
test("jumping jacks: arms and feet together, or it isn't one", () => {
  assert.equal(trick("jumping-jack", facing(8), facing(150)).counted, 0, "arms only");
  assert.equal(trick("jumping-jack", facing(8), facing(8, 0.6)).counted, 0, "feet only");
  assert.equal(trick("jumping-jack", facing(8), facing(150, 0.6, 8)).counted, 0, "one arm");
});
test("jumping jacks: quick ones without a rest count, also when the hands leave the picture", () => {
  const from = facing(8), end = facing(165, 0.6), cam = camera("jumping-jack"); cam.stay(from, 800);
  for (let i = 0; i < 5; i++) { cam.move(from, end, 350); cam.stay(end, 60, { hide: [15, 16] }); cam.move(end, from, 350); }
  cam.stay(from, 300);
  assert.equal(cam.c.counted, 5);
});
test("lateral raises: one arm is half, and a jumping jack, a press or a curl is not one", () => {
  const one = trick("lateral-raise", facing(8), facing(85, 0, 8));
  assert.deepEqual([one.counted, one.refused], [0, 3]);
  assert.equal(trick("lateral-raise", facing(8), facing(150, 0.6)).counted, 0, "jumping jack");
  assert.equal(trick("lateral-raise", facing(8), facing(178)).counted, 0, "hands over the head");
  const up = facing(12), fold = { ...up, w: to(up.e, 160, 0.55), w2: to(/** @type {XY} */ (up.e2), -160, 0.55) };
  assert.equal(trick("lateral-raise", up, fold).counted, 0, "curl");
});
test("seen from the side, the ones filmed from the front ask you to turn", () => {
  const side = { ...facing(8), s: /** @type {XY} */ ([0.05, -1]), s2: /** @type {XY} */ ([-0.05, -1]) }, cam = camera("lateral-raise");
  cam.stay(side, 800); cam.move(side, { ...side, ...arm(side, 90, 90), e2: to([-0.05, -1], 90, 0.6), w2: to([-0.05, -1], 90, 1.15) }, 700);
  assert.deepEqual([cam.c.trouble, cam.c.counted], ["side", 0]);
});
test("waving an arm is not a push-up or a pull-up: the body has to travel", () => {
  for (const [key, hand] of /** @type {[string, XY][]} */ ([["push-up", [0.0, 0.05]], ["pull-up", [0.1, -1.1]]])) {
    const { from } = MOVES[key], cam = camera(key);
    cam.stay(from, 1200);
    for (let i = 0; i < 4; i++) { cam.rep(from, reach(from, hand), 1500); cam.stay(from, 500); }
    assert.equal(cam.c.counted, 0, key);
  }
});
test("curls and presses with the whole body moving are not reps", () => {
  for (const key of ["curl", "shoulder-press"]) {
    const { from, to: end } = MOVES[key];
    const dropped = { ...end, s: /** @type {XY} */ ([end.s[0], end.s[1] + 0.6]), e: /** @type {XY} */ ([end.e[0], end.e[1] + 0.6]), w: /** @type {XY} */ ([end.w[0], end.w[1] + 0.6]) };
    const cam = camera(key); cam.stay(from, 1200);
    for (let i = 0; i < 4; i++) { cam.rep(from, dropped, 1500); cam.stay(from, 500); }
    assert.equal(cam.c.counted, 0, key);
  }
});
test("shoulder press: straight off the floor and never pausing at the shoulders", () => {
  for (const fps of [30, 12]) {
    const cam = camera("shoulder-press", { fps }), { from, to: end } = MOVES["shoulder-press"];
    cam.move(stand, from, 600);
    for (let i = 0; i < 5; i++) cam.rep(from, end, 1900);
    cam.stay(from, 300);
    assert.deepEqual(cam.out, Array(5).fill("counted"), `${fps} fps`);
  }
});
test("shoulder press: coming down only until the elbows are square", () => {
  const cam = camera("shoulder-press"), from = arm(stand, 88, 180), end = MOVES["shoulder-press"].to;
  cam.stay(from, 400);
  for (let i = 0; i < 4; i++) cam.rep(from, end, 2000);
  cam.stay(from, 300);
  assert.deepEqual(cam.out, Array(4).fill("counted"));
});
test("bench press, leg raise, crunch: straight into it, never pausing between reps", () => {
  for (const key of ["bench-press", "leg-raise", "crunch"]) for (const fps of [30, 12]) {
    const cam = camera(key, { fps }), { from, to: end } = MOVES[key];
    cam.move(lerp(from, end, 0.6), from, 300);
    for (let i = 0; i < 5; i++) cam.rep(from, end, 1300);
    cam.stay(from, 300);
    assert.deepEqual(cam.out, Array(5).fill("counted"), `${key} ${fps} fps`);
  }
});
test("bench press: seen from the foot of the bench, the back looks steeper", () => {
  const steep = (/** @type {Figure} */ f) => ({ ...f, h: /** @type {XY} */ ([0.2, 0.72]), k: /** @type {XY} */ ([0.6, 0.3]), a: /** @type {XY} */ ([0.9, 1.1]) });
  const cam = camera("bench-press"), from = steep(MOVES["bench-press"].from), end = steep(MOVES["bench-press"].to);
  cam.stay(from, 1000);
  for (let i = 0; i < 3; i++) cam.rep(from, end);
  cam.stay(from, 300);
  assert.deepEqual(cam.out, three("counted"));
});
test("bench press: swinging your arms over your head to sit up is not a rep", () => {
  const cam = camera("bench-press"), from = reach(back, [-0.1, -1.03]), over = reach(back, [-1.25, -0.25]);
  cam.stay(from, 1000);
  for (let i = 0; i < 3; i++) { cam.rep(from, over, 1200); cam.stay(from, 400); }
  assert.equal(cam.c.counted, 0);
});
/** On your back, the torso and head lifted this many degrees. */
const lifted = (/** @type {number} */ deg, head = deg) => ({ ...back, s: to([0.5, 0], -90 - deg, 1), ear: to([0.5, 0], -90 - head, 1.35) });
test("crunch: sitting all the way up counts, and so does lying back not quite as far", () => {
  for (const fps of [30, 12]) {
    const cam = camera("crunch", { fps }), arc = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ ms) => { for (let i = 0; i < 10; i++) cam.move(lifted(a + (b - a) * i / 10), lifted(a + (b - a) * (i + 1) / 10), ms / 10); };
    cam.stay(lifted(0), 400);
    let low = 0;
    for (const next of [14, 18, 15, 17, 14]) { arc(low, 85, 1000); arc(85, next, 1000); low = next; }
    arc(low, 0, 400); cam.stay(lifted(0), 1000);
    assert.deepEqual(cam.out, Array(5).fill("counted"), `${fps} fps`);
  }
});
test("crunch: lifting only the head is not a crunch", () => {
  const cam = camera("crunch"); cam.stay(lifted(0), 1000);
  for (let i = 0; i < 4; i++) { cam.rep(lifted(0), lifted(6, 25), 1200); cam.stay(lifted(0), 400); }
  assert.equal(cam.c.counted, 0);
});
test("burpees one after another, jumping, never standing still", () => {
  for (const fps of [30, 12]) {
    const cam = camera("burpee", { fps }), { from, to: end } = MOVES.burpee;
    const up = /** @type {Figure} */ (Object.fromEntries(Object.entries(from).map(([k, [x, y]]) => [k, [x, y - 0.4]])));
    cam.rep(from, up, 500);
    for (let i = 0; i < 4; i++) { cam.rep(from, end, 1600); cam.rep(from, up, 450); }
    cam.stay(from, 200);
    assert.deepEqual(cam.out, Array(4).fill("counted"), `${fps} fps`);
  }
});
test("burpee: leaning over with straight legs is never getting down", () => {
  const cam = camera("burpee"), lean = { ...stand, s: /** @type {XY} */ ([0.68, -0.73]), e: /** @type {XY} */ ([0.7, -0.2]), w: /** @type {XY} */ ([0.7, 0.3]), k: /** @type {XY} */ ([-0.05, 0.8]) };
  cam.stay(stand, 500);
  for (let i = 0; i < 3; i++) { cam.move(stand, lean, 500); cam.stay(lean, 1000); cam.move(lean, stand, 500); cam.stay(stand, 500); }
  assert.equal(cam.c.counted, 0);
});
test("letting go of the pulldown bar and getting up is not a rep", () => {
  const cam = camera("pulldown"), { from } = MOVES.pulldown;
  cam.stay(from, 1200);
  const bent = arm(seated, 40, 170), down = arm(seated, 0, 0);
  for (let i = 0; i < 3; i++) { cam.move(from, bent, 800); cam.move(bent, down, 600); cam.stay(down, 600); cam.move(down, from, 800); cam.stay(from, 800); }
  assert.equal(cam.c.counted, 0);
});
test("a wide squat is not a lunge", () => {
  const wide = { ...split, a: /** @type {XY} */ ([0.6, 1.6]), a2: /** @type {XY} */ ([-0.6, 1.6]), k: /** @type {XY} */ ([0.3, 0.8]), k2: /** @type {XY} */ ([-0.3, 0.8]) };
  const low = { ...wide, s: /** @type {XY} */ ([0, -0.5]), h: /** @type {XY} */ ([0, 0.5]), k: /** @type {XY} */ ([0.9, 0.8]), k2: /** @type {XY} */ ([-0.9, 0.8]) };
  const cam = camera("lunge"); cam.stay(wide, 1200);
  for (let i = 0; i < 3; i++) { cam.rep(wide, low); cam.stay(wide, 500); }
  assert.deepEqual(cam.out, []);
});
/** A lunge seen from nearer the front: the feet stay close together on the picture, but one is nearer the phone, so lower. */
const cornered = { ...lunged, k: /** @type {XY} */ ([0.5, 1.05]), a: /** @type {XY} */ ([0.15, 1.6]), k2: /** @type {XY} */ ([-0.05, 1.05]), a2: /** @type {XY} */ ([-0.1, 1.15]) };
const lunges = (/** @type {Figure} */ from, /** @type {Figure} */ end, { settle = 1200, rest = 500, ms = 2000, view = {}, extra = {} } = {}) => {
  const cam = camera("lunge", view); cam.stay(from, settle, extra);
  for (let i = 0; i < 3; i++) { cam.rep(from, end, ms, 1, extra); cam.stay(from, rest, extra); }
  return cam;
};
test("a lunge is one rep even when the model mixes up the legs at the bottom", () => {
  const { from, to: end } = MOVES.lunge, cam = camera("lunge"); cam.stay(from, 1200);
  for (let i = 0; i < 3; i++) {
    cam.move(from, end, 800); cam.stay({ ...end, k2: end.k, a2: end.a }, 250); cam.stay(end, 100); cam.move(end, from, 800); cam.stay(from, 500);
  }
  assert.deepEqual(cam.out, three("counted"));
});
test("a short hang before the first pull-up is enough", () => {
  const { from, to: end } = MOVES["pull-up"], cam = camera("pull-up");
  // Legs still swinging from the jump, hands on the bar, half a second, then up.
  for (let i = 0; i < 14; i++) cam.show({ ...from, h: [0.2 * Math.sin(i / 2), 0] });
  for (let i = 0; i < 3; i++) { cam.rep(from, end, 2000); cam.stay(from, 200); }
  assert.deepEqual(cam.out, three("counted"));
});
test("lunges filmed from the corner count", () => {
  for (const view of views) assert.deepEqual(lunges(split, cornered, { view }).out, three("counted"));
});
test("lunges with the feet already split, and hardly a pause before starting, count", () => {
  const apart = { ...stand, k: /** @type {XY} */ ([0.35, 0.72]), a: /** @type {XY} */ ([0.45, 1.5]), k2: /** @type {XY} */ ([-0.35, 0.72]), a2: /** @type {XY} */ ([-0.85, 1.1]), h: /** @type {XY} */ ([0, 0.05]) };
  const low = { ...lunged, h: /** @type {XY} */ ([0, 0.5]), s: /** @type {XY} */ ([0, -0.5]), k: /** @type {XY} */ ([0.6, 0.75]), a: /** @type {XY} */ ([0.45, 1.5]), k2: /** @type {XY} */ ([-0.2, 1.2]), a2: /** @type {XY} */ ([-0.85, 1.1]) };
  assert.deepEqual(lunges(apart, low, { settle: 350, rest: 100, ms: 1300 }).out, three("counted"));
});
test("a deep, slightly uneven squat is not a lunge", () => {
  const low = { ...split, s: /** @type {XY} */ ([0.2, -0.1]), h: /** @type {XY} */ ([-0.2, 0.9]), k: /** @type {XY} */ ([0.5, 0.8]), k2: /** @type {XY} */ ([0.35, 1.0]), a2: /** @type {XY} */ ([0.1, 1.45]) };
  assert.deepEqual(lunges(split, low).out, []);
});
test("a lunge that can't be judged says why: head on, or with a leg out of sight", () => {
  const from = { ...split }, sunk = { ...split, s: /** @type {XY} */ ([0, -0.72]), h: /** @type {XY} */ ([0, 0.28]), k: /** @type {XY} */ ([0.05, 0.94]) };
  const facing = (/** @type {Figure} */ f) => { const p = points(f); p[12] = { ...p[11], x: p[11].x + 0.08 }; p[24] = { ...p[23], x: p[23].x + 0.04 }; return p; };
  const c = repCounter("lunge"); let t = 0;
  for (; t < 1000; t += 33) c.see(facing(from), t, 4 / 3);
  assert.equal(c.trouble, null);
  for (; t < 1500; t += 33) c.see(facing(sunk), t, 4 / 3);
  assert.equal(c.trouble, "side");
  const cam = camera("lunge"), hide = { hide: [26, 28] }; // the far leg
  cam.stay(split, 1200, hide); cam.rep(split, lunged, 2000, 1, hide); cam.stay(split, 300, hide);
  assert.equal(cam.c.counted, 0);
  assert.equal(cam.c.trouble, "body");
});
test("says too short at once, and which way to go", () => {
  const { from, to: end } = MOVES.curl, cam = camera("curl");
  cam.stay(from, 1200);
  assert.equal(cam.c.cue, "go");
  cam.move(from, lerp(from, end, 0.55), 800);
  assert.equal(cam.c.short, false);
  assert.ok(cam.c.progress > 0.4 && cam.c.progress < 1);
  cam.move(lerp(from, end, 0.55), lerp(from, end, 0.47), 300);
  assert.equal(cam.c.short, true);
  assert.equal(cam.out.length, 0);
  cam.move(lerp(from, end, 0.47), end, 800);
  assert.equal(cam.c.short, false);
  assert.equal(cam.c.cue, "back");
});
test("reps without quite coming back are still each judged", () => {
  const { from, to: end } = MOVES.curl, cam = camera("curl"), low = lerp(from, end, 0.43);
  cam.stay(from, 1200);
  cam.move(from, end, 800);
  for (let i = 0; i < 3; i++) { cam.move(end, low, 700); cam.move(low, end, 700); }
  assert.equal(cam.c.counted, 3);
});
test("a shaky arrival isn't a second deadlift", () => {
  const { from, to: end } = MOVES.deadlift, cam = camera("deadlift");
  cam.stay(from, 1200); cam.move(from, end, 900);
  cam.move(end, from, 200); cam.move(from, end, 250); cam.stay(end, 800);
  assert.equal(cam.c.counted, 1);
});
test("deadlift counts on standing up, not on going back down", () => {
  const { from, to: end } = MOVES.deadlift, cam = camera("deadlift");
  cam.stay(from, 1200); cam.move(from, end, 1000); cam.stay(end, 500);
  assert.deepEqual(cam.out, ["counted"]);
  cam.move(end, from, 1000); cam.stay(from, 500);
  assert.deepEqual(cam.out, ["counted"]);
});
test("burpee: never getting flat is a half one", () => {
  const down = { ...reach(hinged, [0.74, 1.6]), h: /** @type {XY} */ ([-0.3, 0.8]), s: /** @type {XY} */ ([0.5, 0.45]), k: /** @type {XY} */ ([0.45, 0.9]) };
  const crouch = reach(down, [0.6, 1.55]);
  const cam = camera("burpee"); cam.stay(stand, 1200);
  for (let i = 0; i < 3; i++) { cam.move(stand, crouch, 700); cam.stay(crouch, 400); cam.move(crouch, stand, 700); cam.stay(stand, 500); }
  assert.deepEqual(cam.out, three("refused"));
});

test("squats use the squat counter, in the same shape", () => {
  for (const key of ["squat", "barbell-squat"]) {
    const down = { ...stand, s: /** @type {XY} */ ([0, -0.25]), h: /** @type {XY} */ ([-0.3, 0.75]), k: /** @type {XY} */ ([0.4, 0.85]) };
    const cam = camera(key); cam.stay(stand, 1000);
    assert.equal(cam.c.ready, true);
    assert.equal(cam.c.cue, "go");
    cam.move(stand, down, 800);
    assert.equal(cam.c.cue, "back");
    cam.move(down, stand, 800); cam.stay(stand, 500);
    cam.rep(stand, down); cam.stay(stand, 500);
    assert.deepEqual(cam.out, ["counted", "counted"]);
    assert.equal(cam.c.held, 0);
    cam.show(null);
    assert.equal(cam.c.trouble, "nobody");
    assert.equal(VIEW[key], "any"); assert.equal(GO[key], "down");
  }
});
test("every exercise says how to film it and which way it goes", () => {
  for (const key of [...Object.keys(MOVES), "plank"]) {
    assert.ok(["side", "front", "any"].includes(VIEW[key]), key);
    assert.ok(["down", "up", "knees"].includes(GO[key]), key);
    assert.equal(repCounter(key).ready, false);
  }
});

// Seen on film: people between sets, and people who row the way people do.
test("curls: arms flicked up, or a hand kept at your face, are not curls", () => {
  const { from, to: end } = MOVES.curl;
  const flick = camera("curl"); flick.stay(from, 1200); flick.rep(from, end, 640); flick.stay(from, 1000);
  assert.equal(flick.c.counted, 0);
  const phone = camera("curl"); phone.stay(from, 1200); phone.move(from, end, 500); phone.stay(end, 4000); phone.move(end, from, 500); phone.stay(from, 1000);
  assert.equal(phone.c.counted, 0);
});
test("curls: hands together in front of you, at your watch, are not a curl", () => {
  const front = (/** @type {number} */ apart, /** @type {number} */ y, /** @type {number} */ out) => { // from the front, shoulders 0.6 wide
    const body = points(stand);
    for (const [i, x, v] of /** @type {[number, number, number][]} */ ([[11, 0.3, -1], [12, -0.3, -1], [13, 0.3 + out, -0.5], [14, -0.3 - out, -0.5], [15, apart / 2, y], [16, -apart / 2, y], [23, 0.2, 0], [24, -0.2, 0], [25, 0.2, 0.8], [26, -0.2, 0.8], [27, 0.2, 1.6], [28, -0.2, 1.6]]))
      body[i] = { x: 0.5 + (x * 0.16) / (4 / 3), y: 0.5 + v * 0.16, visibility: 0.99 };
    return body;
  };
  const go = (/** @type {number} */ apart) => {
    const c = repCounter("curl"); let now = 0;
    const show = (/** @type {number} */ t) => { c.see(front(0.66 + (apart - 0.66) * t, -0.05 - 0.72 * t, 0.05 + 0.1 * t), now, 4 / 3); now += 33; };
    for (let i = 0; i < 40; i++) show(0);
    for (let i = 0; i <= 40; i++) show((1 - Math.cos((i / 40) * 2 * Math.PI)) / 2);
    for (let i = 0; i < 20; i++) show(0);
    return c.counted;
  };
  assert.equal(go(0.6), 1); // the same thing with the hands at the shoulders is one
  assert.equal(go(0.15), 0);
});
test("curls: an arm that was hidden when you started still counts", () => {
  const { from, to: end } = MOVES.curl, right = { ...from, e2: end.e, w2: end.w }, cam = camera("curl");
  cam.stay(from, 1200, { hide: [14, 16] }); cam.stay(from, 300);
  for (let i = 0; i < 3; i++) { cam.rep(from, right, 1500); cam.stay(from, 300); }
  assert.equal(cam.c.counted, 3);
});
test("rows: the weights hang for a moment only, with the arms not quite straight, and never in quite the same place", () => {
  const { from, to: end } = MOVES.row, loose = lerp(from, end, 0.3), cam = camera("row");
  cam.stay(from, 300);
  cam.move(from, end, 500);
  for (let i = 0; i < 4; i++) { cam.move(end, loose, 500); cam.move(loose, end, 500); }
  cam.move(end, from, 700); cam.stay(from, 300);
  assert.equal(cam.c.counted, 5);
});
test("deadlift: getting up from the floor or out of a lunge is not one", () => {
  const cam = camera("deadlift"), low = { ...prone(0.2), s: /** @type {XY} */ ([-0.4, -0.35]), k: /** @type {XY} */ ([1.1, 0.5]), a: /** @type {XY} */ ([1.7, 0.9]) }, down = reach(low, [-0.4, 0.75]);
  cam.stay(down, 1500);
  assert.equal(cam.c.ready, false);
  const lunge = camera("deadlift"), bent = { ...reach(hinged, [0.74, 1.14]), k2: /** @type {XY} */ ([0.2, 1.25]) };
  lunge.stay(bent, 1500);
  assert.equal(lunge.c.ready, false);
});
