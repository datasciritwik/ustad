// Counts every exercise from body points. Plain rules, no AI, no timer: nothing counts unless the camera
// saw you start in the right position and then do the movement. A missed rep is better than a false one.
//
// One small engine does the work. Each exercise is a short entry: which joints it needs, what position
// must hold, and how far along the movement is (0 is the start, 1 is far enough).
// All angles are measured flat on the picture, after stretching x to the video's shape. Depth guesses from
// the model (z) were tried and left out: they changed too much from one picture to the next.
import { squatCounter, trouble as squatTrouble } from "./squat.js";

export const LIMITS = {
  begin: 0.25, // past this a rep has begun; back under it, the rep is over
  half: 0.5, // got this far but not all the way: refused. Less is just fidgeting
  again: 0.4, // came back this far and set off again: judge the last one, for people who never quite finish
  hold: 700, // ms still in the start position before anything can count
  planted: 300, // ms, instead, where hands on the floor and straight arms already say it. Nobody rests longer between push-ups
  still: 0.15, // of a torso: moving more than this while settling starts the wait again
  away: 500, // ms out of position before the rep is thrown away
  blind: 180, // ms without a picture, because the device froze
  fastest: 350, // ms, quicker than this is a camera glitch
  slowest: 10_000, // longer, and you have sat down
};

/** @typedef {{ x: number, y: number, z?: number, visibility?: number }} Point */
/** @typedef {{ kind: "counted" | "refused", depth: number, ms: number }} Rep  `depth` is how much was missing: 0 is full range. */
/** @typedef {"nobody" | "body" | "side" | "pose" | "still"} Trouble */
/** @typedef {"side" | "front" | "any"} View */
/** @typedef {"down" | "up" | "knees"} Way */
/** @typedef {[number, number]} XY */
/** @typedef {{ sy: number, wx: number, wy: number, hy: number, wr: number, high: number, elev: number, apartX: number, reach: number }} Base  how you stood at the start */
/**
 * One side of the body, measured. Angles in degrees, lengths in torsos. Joints that can't be seen give null.
 * @typedef {Base & { len: number, at: XY, hips: XY, tilt: number, elb: number | null, hip: number | null, kne: number | null,
 *   off: number | null, hipUp: number | null, ankUp: number | null, wrKnee: number | null, apartY: number, kneeGap: number, pair: boolean,
 *   torso: number | null, fore: number | null, wide: number, floor: number | null, grip: number | null, off2: number | null, elb2: number | null }} Body
 */
/**
 * @typedef {object} Move
 * @property {View} view
 * @property {Way} go
 * @property {string} need  joints that must be seen: s shoulder, e elbow, w wrist, h hip, k knee, a ankle
 * @property {(m: Body, b: Base | null) => boolean} pose  the position that must hold all the way through. `b` is how you started, once you have
 * @property {(m: Body) => boolean} [start]  anything more the start position needs
 * @property {(m: Body, b: Base) => number} [at]  how far along: 0 at the start, 1 far enough
 * @property {boolean} [both]  each side counts on its own (alternate curls)
 * @property {boolean} [atTop]  counts on arriving, not on coming back (deadlift)
 * @property {(m: Body, b: Base) => boolean} [proof]  must be seen at least once in a rep, or it was some other movement
 * @property {(m: Body, b: Base) => boolean} [hidden]  you are moving, but it can't be judged from here: turn sideways
 * @property {number} [across]  shoulders seen wider than this, in torsos: say "turn sideways", not "get into position"
 * @property {boolean} [planted]  only the hands must be still at the start, and not for long: people shuffle their feet, then go
 * @property {"elev" | "wr" | "reach"} [rests]  nobody lies back down, or lets the weights hang, in quite the same place: each rep is measured from where the last one ended
 * @property {boolean} [loose]  you may be moving at the start
 * @property {number} [away]  ms out of sight before a rep is thrown away, when the usual half second is too short
 * @property {number} [hold]  ms still at the start, when the usual wait is too long
 * @property {number} [fastest]
 * @property {number} [most]  ms at the far end before it can't be a rep any more
 * @property {number} [faint]  how sure the model must be about an elbow, wrist or ankle, when the usual half is too much
 */

const clamp = (/** @type {number} */ v) => Math.max(0, Math.min(1.2, v));
/** From `a` (none of it) to `b` (all of it), either direction. */
const part = (/** @type {number | null} */ v, /** @type {number} */ a, /** @type {number} */ b) => (v === null ? 0 : clamp((v - a) / (b - a)));
const least = Math.min;
/** True when the joint can't be seen, so it can't argue. */
const ifSeen = (/** @type {number | null} */ v, /** @type {(v: number) => boolean} */ ok) => v === null || ok(v);
const has = (/** @type {number | null} */ v, /** @type {(v: number) => boolean} */ ok) => v !== null && ok(v);

const upright = (/** @type {Body} */ m, max = 35) => m.tilt <= max;
const flat = (/** @type {Body} */ m) => m.tilt >= 55 && m.tilt <= 125;
const standing = (/** @type {Body} */ m) => ifSeen(m.hipUp, (v) => v > 0.5);
/** Stretched out near the floor, on the hands: the feet have gone back. Folded up or squatting, the hips are bent, and
 * pointing at the phone the back looks far shorter than `tall`, how long it was standing. */
const stretched = (/** @type {Body} */ m, /** @type {number} */ tall) => m.tilt >= 40 && m.tilt <= 140 && has(m.hip, (v) => v > 135)
  && ifSeen(m.kne, (v) => v > 105) && m.wr < 0.3 && m.len > 0.5 * tall
  && ifSeen(m.ankUp, (v) => v * m.len < 1.3 * tall); // the hips have come down, not just leaning over
/** The body points at the phone: the torso looks short beside the arms, and its angle on the picture means nothing. */
const endOn = (/** @type {Body} */ m) => m.wr < -1.3;
/**
 * Hands on the floor with the body stretched out behind them, seen from any side. On the knees is fine, on all fours isn't.
 * The back looks level from the side only. From elsewhere, the hands are as low as the feet, which nobody standing straight can do.
 * Once you have started, hands that stay where they were are enough: from the front, your head hides your hips at the bottom.
 * @returns {boolean} */
const handsDown = (/** @type {Body} */ m, /** @type {Base | null} */ b) =>
  !!(b && m.wr < 0.3 && Math.hypot(m.wx - b.wx, m.wy - b.wy) < 0.35 * Math.abs(b.wy - b.sy))
  || (m.wr < -0.1 && (flat(m) || (m.floor === null ? endOn(m) : m.floor < 0.6)) && (endOn(m) || ifSeen(m.hip, (v) => v > 120)));
/** How far the shoulders have travelled toward or away from the hands: 0 none, 1 all the way there. */
const travel = (/** @type {Body} */ m, /** @type {Base} */ b) => {
  const reach = Math.abs(b.wy - b.sy);
  return reach < 0.3 * m.len ? 0 : (reach - Math.abs(m.wy - m.sy)) / reach;
};
/** Returned by `at` when this can't be the movement at all: the rep is thrown away. */
const NOT_IT = -1;
/** Push-ups and pull-ups: the body travels and the hands stay. If the hands travel more, it's something else. */
const hands = (/** @type {Body} */ m, /** @type {Base} */ b, /** @type {number} */ value) => {
  const moved = Math.abs(m.wy - b.wy);
  return moved > 0.25 * m.len && moved > 1.2 * Math.abs(m.sy - b.sy) ? NOT_IT : value;
};
/** Curls, presses, rows: the arms work and the shoulders stay put. */
const quiet = (/** @type {Body} */ m, /** @type {Base} */ b, /** @type {number} */ value, most = 0.4) =>
  Math.abs(m.sy - b.sy) < most * m.len ? value : NOT_IT;

/** Both hands up and together, or arms crossed: your watch, your phone, a clap. Only a view from the front can tell. */
const fiddling = (/** @type {Body} */ m) => m.wide > 0.4 && has(m.grip, (v) => v < 0.68);

/** Both arms at once: the lazier one decides, and one arm alone is never more than half. @param {Body} m @param {(off: number | null, elb: number | null) => number} how */
const together = (m, how) => {
  const one = how(m.off, m.elb), two = how(m.off2, m.elb2);
  return Math.max(least(one, two), 0.6 * least(1, Math.max(one, two)));
};
/** An arm lifted out to the side, not bent up like a curl. Tired people let it down only half way, to about 55 degrees, before the next one. */
const raised = (/** @type {number | null} */ off, /** @type {number | null} */ elb) => (has(elb, (v) => v > 90) ? part(off, 45, 74) : least(0.4, part(off, 45, 74)));
/** The hands are out on their own sides. Close together, they reach forward, or the model has put both arms on the one that is up. */
const spread = (/** @type {Body} */ m) => ifSeen(m.grip, (v) => v > 1.2);
/** Seen from the front or the feet, both shoulders show. Side on and up to about 45 degrees round, they don't. */
const facing = (/** @type {Body} */ m) => m.wide > 0.55;
/** Shoulder to where the hands were put down. Low over the table your body hides them, and the model guesses; the shoulder it sees well. */
const toHands = (/** @type {Body} */ m, /** @type {Base} */ b) => Math.hypot(m.at[0] - b.wx, m.at[1] - b.wy);
/** Hands on a table, bench or chair in front of you, the body in one line behind them. Once you have started, it's enough
 * that the shoulders stay within reach of the hands. Standing with the arms hanging, or bent at the hips, is not it. */
const leaning = (/** @type {Body} */ m, /** @type {Base | null} */ b) =>
  b ? toHands(m, b) < 1.3 * b.reach && m.tilt > 12
    : (m.wr < -0.3 && m.tilt > 12 && m.tilt < 80 && has(m.off, (v) => v > 38 && v < 130) && ifSeen(m.hip, (v) => v > 118));

/** @type {Record<string, Move>} */
const MOVES = {
  "push-up": {
    view: "side", go: "down", need: "sewh", planted: true,
    pose: handsDown,
    start: (m) => m.wr < -0.6,
    // The shoulders' travel says how deep: 0.35 is elbows at about 100 degrees, after smoothing. The elbow only has to bend,
    // because the model reads it 20 or 30 degrees too straight on ordinary people filmed from the side.
    at: (m, b) => hands(m, b, least(part(m.elb, 150, 130), part(travel(m, b), 0, 0.35))),
  },
  // Hands on a table, bench or chair: the same movement, standing more upright.
  "incline-push-up": {
    view: "side", go: "down", need: "sewh", planted: true, rests: "reach", away: 3000, // low over the table your body hides your hands
    pose: leaning,
    start: (m) => m.wr < -0.45 && has(m.elb, (v) => v > 115) && !facing(m),
    // 0.28 closer to the hands is a bend of about 90 degrees. Beginners at a table seldom go lower.
    at: (m, b) => {
      const p = part(1 - toHands(m, b) / b.reach, 0, 0.28);
      return p < 0.3 && Math.hypot(m.wx - b.wx, m.wy - b.wy) > 0.5 * b.reach ? NOT_IT : p; // up again, and the hands have left
    },
    // Arms that stay quite straight are shuffling feet, or getting up. Low over the table the body hides the elbow, so seen once is enough.
    proof: (m) => has(m.elb, (v) => v < 155),
    // Facing the phone, or the feet toward it, the chest hardly seems to go down.
    hidden: facing, across: 0.55,
  },
  "pull-up": {
    view: "any", go: "up", need: "sewh", planted: true, faint: 0.2, // from behind, the bar and your head hide your arms at the top
    pose: (m) => upright(m, 40) && m.wr > -0.45,
    start: (m) => m.wr > 0.55,
    at: (m, b) => hands(m, b, least(part(m.elb, 145, 85), part(travel(m, b), 0, 0.55))),
  },
  pulldown: {
    view: "any", go: "down", need: "sewh",
    pose: (m) => upright(m, 40) && m.wr > -0.65 && ifSeen(m.hipUp, (v) => v < 0.62),
    start: (m) => m.wr > 0.5,
    // Arms straight with the hands down isn't the top of a rep: you have let go and are getting up.
    at: (m, b) => (m.wr < 0.2 && has(m.elb, (v) => v > 125) ? NOT_IT : quiet(m, b, least(part(m.elb, 150, 100), part((b.wr - m.wr) / Math.max(b.wr, 0.4), 0, 0.68)))),
  },
  "shoulder-press": {
    view: "front", go: "up", need: "sewh", hold: 250, // nobody rests with the weights at the shoulders: they touch down and go
    pose: (m) => upright(m) && m.wr > -0.35,
    // Hands at the shoulders, or elbows bent square: people stop anywhere between the two.
    at: (m, b) => quiet(m, b, least(part(m.wr, 0.4, 0.72), part(m.elb, 85, 125))),
  },
  curl: {
    view: "any", go: "up", need: "sewh", both: true, hold: 520, fastest: 450, most: 2000, // arms flicked up are quicker, a hand kept at your face is slower
    pose: (m) => upright(m, 30) && standing(m) && ifSeen(m.off, (v) => v < 60) && m.wr < 0.45,
    start: (m) => m.wr < -0.6 && has(m.elb, (v) => v > 110),
    at: (m, b) => (m.wr > 0.35 || fiddling(m) ? NOT_IT : quiet(m, b, least(part(m.elb, 150, 65), part(m.wr - b.wr, 0, 0.55)), 0.25)),
  },
  "lateral-raise": {
    view: "front", go: "up", need: "sewh", hold: 250, // the weights hang for a moment only
    pose: (m) => upright(m, 30),
    start: (m) => m.wr < -0.5 && has(m.off, (v) => v < 45),
    // Both arms out to about shoulder height. One arm alone is half.
    // Hands over your head are a press, and feet jumping apart are a jumping jack.
    at: (m, b) => (m.wr > 0.85 || (b.apartX > 0.02 && m.apartX - b.apartX > 0.2) ? NOT_IT : quiet(m, b, least(together(m, raised), spread(m) ? 9 : 0.6), 0.3)),
    hidden: (m) => m.off2 === null || (m.wide < 0.25 && raised(m.off, m.elb) >= 1),
  },
  row: {
    view: "side", go: "up", need: "sewhka", hold: 200, rests: "wr", // the weights hang for a moment only
    // Bent over: the torso leans, or looks short beside the shin because it points at the phone. People straighten a little as they pull.
    pose: (m, b) => m.tilt < 80 && (m.tilt > (b ? 18 : 28) || has(m.torso, (v) => v < 1.32)) && ifSeen(m.hipUp, (v) => v > 0.4) && m.wr < -0.2,
    start: (m) => m.wr < -0.6 && ifSeen(m.wrKnee, (v) => v > -0.1), // lower is still picking the weights up
    // Nobody hangs with quite straight arms between two rows. From the front the elbow points at the phone and its angle means nothing.
    at: (m, b) => quiet(m, b, Math.max(0, least(m.wide > 0.5 ? 9 : (142 - (m.elb ?? 142)) / 30, (m.wr - b.wr) / Math.max(-b.wr, 0.6) / (m.wide > 0.5 ? 0.45 : 0.37))), 0.5),
  },
  "bench-press": {
    view: "side", go: "down", need: "sewh", hold: 250, // people touch the top and go down again
    // From the foot of the bench the back looks steeper than it is.
    pose: (m) => m.tilt >= 40 && m.tilt <= 140 && m.wr > -0.3 && ifSeen(m.kne, (v) => v < 178),
    start: (m) => m.wr > 0.6,
    // The weight goes straight down. Hands that travel further sideways are swinging over your head, to sit up.
    at: (m, b) => (Math.abs(m.wx - b.wx) > Math.max(0.6 * m.len, Math.abs(m.wy - b.wy)) ? NOT_IT
      : quiet(m, b, least(part(m.elb, 155, 100), part((b.wr - m.wr) / Math.max(b.wr, 0.6), 0, 0.4)))),
  },
  deadlift: {
    view: "any", go: "up", need: "sewhka", atTop: true, fastest: 130, // timed from the last moment at the floor to standing
    // Long arms, feet under you. The hands go from below the knees to the thighs, and you stand up.
    pose: (m) => has(m.elb, (v) => v > 135) && m.wr < -0.45 && m.tilt < 100,
    // Stretched out face down is a push-up, and one leg lower than the other is a lunge.
    start: (m) => has(m.wrKnee, (v) => v < 0.15) && has(m.torso, (v) => v < 1.25) && !(m.tilt > 35 && has(m.hip, (v) => v > 150)) && m.kneeGap + m.apartY < 0.4,
    at: (m) => least(part(m.wrKnee, -0.05, 0.55), part(m.torso, 0.5, 1.2), part(m.kne, 60, 145)),
  },
  "leg-press": {
    view: "side", go: "knees", need: "shka",
    // Sitting back, knees and feet up, the body still.
    pose: (m) => m.tilt > 35 && m.tilt < 82 && has(m.hipUp, (v) => v < -0.35) && has(m.ankUp, (v) => v < 0),
    start: (m) => has(m.kne, (v) => v > 125),
    at: (m, b) => quiet(m, b, part(m.kne, 140, 82)),
  },
  lunge: {
    view: "side", go: "down", need: "shka", hold: 300, faint: 0.3, // people hardly stop between lunges, and step to the edge of the picture
    pose: (m) => upright(m, 40) && ifSeen(m.ankUp, (v) => v > 0.2),
    start: (m) => has(m.kne, (v) => v > 138) && m.apartY < 0.5, // feet together, or already split and staying there
    // The hips come down and a knee bends.
    at: (m, b) => least(part(m.kne, 150, 112), part(1 - m.high / b.high, 0.02, 0.17)),
    // One knee goes far lower than the other, or, seen from nearer the front, one foot is. In a squat both stay nearly level,
    // though a deep one looks more uneven than a shallow one.
    // Seen once is enough: at the very bottom the model often mixes up the two legs for a moment.
    proof: (m, b) => (m.kneeGap + m.apartY) * m.len > Math.max(0.2 * b.high, 0.5 * (b.high - m.high)),
    // Head on, the hips sink but no bend shows.
    hidden: (m, b) => m.wide > 0.5 && m.high < 0.9 * b.high && has(m.kne, (v) => v > 145),
  },
  crunch: {
    view: "side", go: "up", need: "shk", hold: 250, rests: "elev", // people come down and go straight up again
    // On your back with the knees up. Once you have started, sitting all the way up is fine, as long as the hips stay on the floor.
    // Folded up like that the model loses the knees for a moment, so they are only judged at the start.
    pose: (m, b) => (b ? has(m.hipUp, (v) => v < 0) && Math.abs(m.hy - b.hy) < 0.6 * m.len
      : has(m.hipUp, (v) => v < -0.2) && ifSeen(m.kne, (v) => v < 150) && m.tilt > 55),
    start: (m) => m.elev < 30,
    // How far the shoulders have lifted from how you lay: a real crunch is about 11 degrees, lifting only the head up to 7.
    // A sit-up goes far past 1.
    at: (m, b) => Math.max(0, (m.elev - b.elev) / 9),
  },
  "leg-raise": {
    view: "side", go: "up", need: "shka", hold: 250, // the heels touch down, or nearly, and go again
    pose: (m) => m.tilt > 65 && m.tilt < 115 && has(m.kne, (v) => v > 135) && m.wr < 0.5 && m.wr > -0.6, // lower hands mean face down
    at: (m) => part(m.hip, 158, 112),
  },
  "jumping-jack": {
    view: "front", go: "up", need: "seh", hold: 300, faint: 0.3, fastest: 300, // hands may leave the top of the picture
    pose: (m) => upright(m, 30) && standing(m),
    start: (m) => m.wr < -0.5 && m.apartX < 0.6,
    // Arms over your shoulders and feet apart, at the same moment.
    at: (m, b) => least(together(m, (v) => part(v, 40, 95)), part(m.apartX - b.apartX, 0, 0.35)),
    // From the side the feet never look apart.
    hidden: (m) => m.wide < 0.25 && together(m, (v) => part(v, 40, 95)) >= 1,
  },
  // These two have their own logic below; the entry says what must be seen and what a proper position is.
  plank: {
    view: "side", go: "down", need: "sehka",
    pose: (m) => flat(m) && m.wr < -0.15 && has(m.fore, (v) => v > 0.25) && has(m.hip, (v) => v > 150) && has(m.kne, (v) => v > 145),
  },
  burpee: {
    view: "side", go: "down", need: "shk", hold: 150, loose: true, away: 3000, // jumping and landing is standing too, and nobody waits between two
    pose: (m) => upright(m, 30) && ifSeen(m.kne, (v) => v > 145) && standing(m),
  },
};

MOVES["weighted-lunge"] = MOVES.lunge;

/** Which joints each exercise must see, and how sure the model must be about elbows, wrists and ankles. @type {Record<string, { need: string, faint: number }>} */
export const NEEDS = {
  squat: { need: "shka", faint: 0.5 }, "barbell-squat": { need: "shka", faint: 0.5 },
  ...Object.fromEntries(Object.entries(MOVES).map(([k, m]) => [k, { need: m.need, faint: m.faint ?? 0.5 }])),
};

/** @type {Record<string, View>} */
export const VIEW = { squat: "any", "barbell-squat": "any", ...Object.fromEntries(Object.entries(MOVES).map(([k, m]) => [k, m.view])) };
/** @type {Record<string, Way>} */
export const GO = { squat: "down", "barbell-squat": "down", ...Object.fromEntries(Object.entries(MOVES).map(([k, m]) => [k, m.go])) };

const SIDES = [
  { s: 11, e: 13, w: 15, h: 23, k: 25, a: 27 },
  { s: 12, e: 14, w: 16, h: 24, k: 26, a: 28 },
];
const angle = (/** @type {XY} */ a, /** @type {XY} */ b, /** @type {XY} */ c) => {
  const ux = a[0] - b[0], uy = a[1] - b[1], vx = c[0] - b[0], vy = c[1] - b[1];
  return (Math.acos(Math.max(-1, Math.min(1, (ux * vx + uy * vy) / (Math.hypot(ux, uy) * Math.hypot(vx, vy) || 1)))) * 180) / Math.PI;
};
const gap = (/** @type {XY} */ a, /** @type {XY} */ b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** One side of the body, or null when a needed joint can't be seen. @param {Point[]} points @param {number} side @param {string} need @param {number} aspect @returns {(Body & { seen: number }) | null} */
function measure(points, side, need, aspect, faint = 0.5) {
  const ids = SIDES[side];
  const look = (/** @type {number} */ i) => {
    const p = points[i];
    return p && (p.visibility ?? 1) >= (i === ids.e || i === ids.w || i === ids.a ? faint : 0.5) && p.x > -0.02 && p.x < 1.02 && p.y > -0.02 && p.y < 1.02 ? /** @type {XY} */ ([p.x * aspect, p.y]) : null;
  };
  const s = look(ids.s), e = look(ids.e), w = look(ids.w), h = look(ids.h), k = look(ids.k), a = look(ids.a);
  const at = { s, e, w, h, k, a };
  if (!s || !h || [...need].some((n) => !at[/** @type {keyof typeof at} */ (n)])) return null;
  const len = gap(s, h);
  if (len < 0.03) return null;
  const other = SIDES[1 - side], s2 = points[other.s], a2 = look(other.a), k2 = look(other.k), h2 = look(other.h), w2 = look(other.w), e2 = look(other.e);
  const knee = (/** @type {XY | null} */ h, /** @type {XY | null} */ k, /** @type {XY | null} */ a) => (h && k && a ? angle(h, k, a) : null);
  const knees = [knee(h, k, a), knee(h2, k2, a2)].filter((v) => v !== null);
  const lift = (/** @type {XY} */ p) => (Math.atan2(h[1] - p[1], Math.abs(p[0] - h[0])) * 180) / Math.PI;
  const shin = k && a ? gap(k, a) : 0;
  const low = Math.max(a?.[1] ?? -1, a2?.[1] ?? -1); // the lower foot, the one on the floor
  return {
    seen: [...need].reduce((n, c) => n + (points[ids[/** @type {keyof typeof ids} */ (c)]]?.visibility ?? 1), 0) / need.length,
    len, at: s, hips: h,
    sy: s[1], hy: h[1], wx: w?.[0] ?? s[0], wy: w?.[1] ?? s[1],
    wr: w ? (s[1] - w[1]) / len : 0,
    high: low > 0 ? low - h[1] : len,
    elev: lift(s),
    reach: w ? gap(s, w) : 0, // shoulder to hand, on the picture
    tilt: (Math.atan2(Math.abs(s[0] - h[0]), h[1] - s[1]) * 180) / Math.PI,
    elb: e && w ? angle(s, e, w) : null,
    hip: k ? angle(s, h, k) : null,
    // A lunge bends either knee: take the most bent of the two.
    kne: need === "shka" && knees.length ? Math.min(...knees) : knee(h, k, a),
    off: e ? angle(e, s, h) : null,
    off2: e2 && s2 && h2 ? angle(e2, [s2.x * aspect, s2.y], h2) : null, // the other arm
    elb2: e2 && w2 && s2 ? angle([s2.x * aspect, s2.y], e2, w2) : null,
    hipUp: k ? (k[1] - h[1]) / len : null,
    ankUp: a ? (a[1] - h[1]) / len : null,
    wrKnee: w && k && shin > 0.03 ? (k[1] - w[1]) / shin : null,
    torso: shin > 0.03 ? (h[1] - s[1]) / shin : null,
    fore: e ? (e[1] - s[1]) / len : null,
    apartX: a && a2 ? Math.abs(a[0] - a2[0]) / len : 0,
    apartY: a && a2 ? Math.abs(a[1] - a2[1]) / len : 0,
    wide: s2 ? Math.abs(s2.x * aspect - s[0]) / len : 0,
    pair: !!(k && k2 && a && a2), // both legs seen
    kneeGap: k && k2 ? Math.abs(k[1] - k2[1]) / len : 0,
    // How far apart the hands are when both are up, in shoulder widths: under 0 the arms have crossed.
    grip: w && w2 && s2 && (h[1] - w2[1]) / len > 0.35 && (h[1] - w[1]) / len > 0.35 ? (w2[0] - w[0]) / (s2.x * aspect - s[0] || 1) : null,
    floor: w && a ? (a[1] - w[1]) / len : null, // how far the hands are above the feet
  };
}

/** @typedef {ReturnType<typeof squatCounter>["skipped"]} Skipped */

/** The squat counter from squat.js, behind the same shape as the others. */
function squats() {
  const c = squatCounter();
  /** @type {Trouble | null} */ let wrong = "nobody";
  return {
    /** @param {Point[] | undefined} points @param {number} now @param {number} [_aspect] @returns {Rep | null} */
    see(points, now, _aspect) {
      const rep = c.see(points, now), t = squatTrouble(points);
      wrong = t === "nobody" ? "nobody" : t ? "body" : c.ready ? null : "still";
      return rep;
    },
    get ready() { return c.ready && wrong === null; },
    get trouble() { return wrong; },
    get progress() { return c.progress; },
    get short() { return c.short; },
    get cue() { return /** @type {"go" | "back"} */ (c.cue === "up" ? "back" : "go"); },
    get held() { return 0; },
    get counted() { return c.counted; },
    get refused() { return c.refused; },
    get skipped() { return c.skipped; },
    get legs() { return c.legs; },
  };
}

/** @param {string} key */
export function repCounter(key) {
  if (key === "squat" || key === "barbell-squat") return squats();
  const move = MOVES[key];
  if (!move) throw new Error(`no counter for ${key}`);

  let counted = 0, refused = 0, held = 0, legs = "";
  /** @type {Skipped} */ const skipped = [];
  let ready = false, side = 0, tall = 0;
  /** @type {Trouble | null} */ let trouble = "nobody";
  let last = -1, good = -1, began = -Infinity, ended = -Infinity, lost = -Infinity, dark = -Infinity; // the last frame, the last one in position, the last rep's start and end, and the last moments it couldn't be judged: from this side, or with a leg out of sight

  /** A channel follows one movement. There are two when each side counts on its own.
   * @typedef {{ p: number, low: number, rep: { from: number, peak: number, trough: number, blind: boolean, top?: number, proof?: boolean, pair?: boolean } | null, spent: boolean, flat: number, base: Base | null }} Channel */
  const channel = () => /** @type {Channel} */ ({ p: 0, low: -1, rep: null, spent: false, flat: 0, base: null });
  let channels = move.both ? [channel(), channel()] : [channel()];
  /** @type {{ from: number, at: XY, hips: XY, sum: Base, n: number }[]} */ let settling = [];

  const lose = () => { ready = false; settling = []; channels = channels.map(channel); };

  /** @param {{ from: number, peak: number, blind: boolean, proof?: boolean, pair?: boolean }} done @param {number} now @returns {Rep | null} */
  const judge = (done, now) => {
    const ms = now - done.from, depth = Math.max(0, 1 - done.peak), full = done.peak >= 1;
    if (done.peak < LIMITS.half) return null;
    if (move.proof && !done.proof) { if (!done.pair && move.need.includes("a")) dark = now; return null; }
    // Too quick to be real, or we were frozen and may have missed the far end: we can't refuse what we didn't see.
    if (ms < (move.fastest ?? LIMITS.fastest) || (!full && done.blind)) { skipped.push({ depth, ms, blind: done.blind }); return null; }
    // Judged on arriving, a shaky picture can arrive twice. Nobody lifts a bar twice this fast.
    if (move.atTop && now - ended < 700) { skipped.push({ depth, ms }); return null; }
    // Both arms curling together is one rep, not two.
    if (move.both && Math.abs(done.from - began) < 400) return null;
    began = done.from; ended = now;
    full ? counted++ : refused++;
    return { kind: full ? "counted" : "refused", depth, ms };
  };

  /** @param {Channel} c @param {number} p @param {number} now @param {boolean} froze @returns {Rep | null} */
  const follow = (c, p, now, froze) => {
    if (p === NOT_IT && move.rests) { lose(); return null; } // you have moved, so where you began says nothing any more
    if (p === NOT_IT) { c.rep = null; c.p = 0; c.spent = true; return null; }
    c.p = p;
    if (p <= 0.05) c.low = now;
    if (c.spent) { if (p <= 0.3) c.spent = false; return null; } // counted at the top: go back down first
    const r = c.rep;
    if (!r) { if (p > LIMITS.begin) c.rep = { from: move.atTop && c.low >= 0 ? c.low : now, peak: p, trough: p, blind: froze }; return null; }
    if (froze) r.blind = true;
    if (now - r.from > LIMITS.slowest) { lose(); return null; }
    if (move.most && p >= 1 && now - (r.top ??= now) > move.most) { c.rep = null; c.spent = true; return null; }
    if (p > r.peak) r.peak = r.trough = p;
    r.trough = Math.min(r.trough, p);
    if (move.atTop && r.peak >= 1) { c.rep = null; c.spent = true; return judge(r, now); }
    if (p <= (move.rests ? Math.max(LIMITS.begin, (move.rests === "reach" ? 0.5 : 0.35) * r.peak) : LIMITS.begin)) { c.rep = null; return judge(r, now); }
    if (r.peak >= LIMITS.half && r.trough <= LIMITS.again && p - r.trough > 0.25) {
      c.rep = { from: now, peak: p, trough: p, blind: false };
      return judge(r, now);
    }
    return null;
  };

  /** Burpee: stand, get flat with the hands down, stand up again. @param {Body} m @param {(Body | null)[]} either  both sides: one often hides the other @param {number} now @param {number} since @param {boolean} froze @returns {Rep | null} */
  const burpee = (m, either, now, since, froze) => {
    const c = channels[0], stood = move.pose(m, null) && m.len > 0.5 * tall, down = !stood && either.some((one) => one && stretched(one, tall));
    if (stood) tall += (m.len - tall) * 0.1;
    // Hands near the feet's height, or flat: you have started going down.
    const low = down || has(m.floor, (v) => v < 0.35 && m.wr < -0.3);
    if (c.rep && froze) c.rep.blind = true;
    if (!c.rep) {
      c.flat = 0;
      if (low && !stood) c.rep = { from: now, peak: 0.6, trough: 0, blind: froze };
      c.p = c.rep ? 0.6 : 0;
      return null;
    }
    if (now - c.rep.from > LIMITS.slowest) { lose(); return null; }
    if (down && (c.flat += since) >= 80) c.rep.peak = 1; // all together: the model loses a folded body for a moment
    c.p = stood ? 0 : c.rep.peak;
    if (!stood) return null;
    const done = c.rep;
    c.rep = null;
    if (done.peak < 1 && m.wide > 0.6) { lost = now; return null; } // facing the phone, your own body hides whether the feet went back
    return now - done.from < 500 ? null : judge(done, now);
  };

  /** Waits for the start position to be held still. @param {Body[]} seen @param {number[]} who  the side each is @param {number} now */
  const settle = (seen, who, now) => {
    const moved = (/** @type {XY} */ a, /** @type {XY} */ b) => gap(a, b) > LIMITS.still * seen[0].len;
    const spots = (/** @type {Body} */ m) => /** @type {{ at: XY, hips: XY }} */ (move.planted ? { at: [m.wx, m.wy], hips: [m.wx, m.wy] } : m);
    const ok = seen.every((m) => move.pose(m, null) && (move.start?.(m) ?? true))
      && seen.every((m) => !move.at || move.at(m, m) <= LIMITS.begin);
    if (!ok) { settling = []; return false; }
    if (settling.length !== seen.length || !move.loose && seen.some((m, i) => moved(spots(m).at, settling[i].at) || moved(spots(m).hips, settling[i].hips)))
      settling = seen.map((m) => ({ from: now, at: spots(m).at, hips: spots(m).hips, sum: { sy: 0, wx: 0, wy: 0, hy: 0, wr: 0, high: 0, elev: 0, apartX: 0, reach: 0 }, n: 0 }));
    for (const [i, m] of seen.entries()) {
      const s = settling[i];
      for (const k of /** @type {(keyof Base)[]} */ (Object.keys(s.sum))) s.sum[k] += m[k];
      s.n++;
    }
    if (now - settling[0].from < (move.hold ?? (move.planted ? LIMITS.planted : LIMITS.hold))) return true;
    tall = seen[0].len;
    channels = channels.map(channel);
    for (const [i, { sum, n }] of settling.entries()) channels[move.both ? who[i] : 0].base = /** @type {Base} */ (Object.fromEntries(Object.entries(sum).map(([k, v]) => [k, v / n])));
    ready = true;
    settling = [];
    return true;
  };

  /** Give it every camera frame. Returns a rep when one finishes.
   * @param {Point[] | undefined} points @param {number} now @param {number} [aspect] video width over height @returns {Rep | null} */
  const see = (points, now, aspect = 1) => {
    const since = last < 0 ? 0 : now - last, froze = since > LIMITS.blind;
    last = now;
    const away = (channels[0].rep && move.away) || LIMITS.away;
    if (since > LIMITS.away && now - good > away) lose();
    const both = points ? [0, 1].map((i) => measure(points, i, move.need, aspect, move.faint)) : [null, null];
    // Stay on one side of the body through a rep, so left and right can't swap halfway.
    if (!ready && !settling.length) side = (both[1]?.seen ?? 0) > (both[0]?.seen ?? 0) + 0.02 ? 1 : (both[0]?.seen ?? 0) > (both[1]?.seen ?? 0) + 0.02 ? 0 : side;
    if ((!ready || move.loose) && !both[side]) side = both[0] ? 0 : 1;
    const who = (move.both ? [0, 1] : [side]).filter((i) => both[i]), seen = /** @type {Body[]} */ (who.map((i) => both[i]));
    /** Each arm keeps its own channel, also while the other one is out of sight. */
    const of = (/** @type {number} */ i) => channels[move.both ? who[i] : 0];
    if (!seen.length) {
      trouble = points ? "body" : "nobody";
      if (now - good > away) lose();
      return null;
    }
    const m = seen[0];
    legs = `${key} elbow ${m.elb?.toFixed(0) ?? "-"} hip ${m.hip?.toFixed(0) ?? "-"} knee ${m.kne?.toFixed(0) ?? "-"} tilt ${m.tilt.toFixed(0)} wrist ${m.wr.toFixed(2)}`;
    const wrongPose = () => (move.view === "side" && m.wide > (move.across ?? 0.8) ? "side" : "pose");

    // Burpees leave the standing position on purpose, so only the start is checked against it.
    const inPlace = key === "burpee" ? true : seen.some((s, i) => move.pose(s, ready ? of(i).base : null));
    if (!inPlace) {
      trouble = wrongPose();
      settling = [];
      if (now - good > away) lose();
      return null;
    }
    if (ready && now - good > away) lose();

    if (!ready) {
      good = now;
      trouble = settle(seen, who, now) ? (ready ? null : "still") : wrongPose();
      return null;
    }
    // Someone else, or a jump of the camera: start over.
    const base = of(0).base;
    if (base && since > LIMITS.blind && Math.abs(m.sy - base.sy) > 2.5 * m.len) { lose(); return null; }
    good = now;
    if (base && move.hidden?.(m, base)) lost = now;
    trouble = now - dark < 2000 ? "body" : now - lost < 2000 ? "side" : null;

    if (key === "plank") { held += since <= LIMITS.away ? since : 0; return null; }
    if (key === "burpee") return burpee(m, both, now, since, froze);

    let rep = null;
    const smooth = 1 - Math.exp(-since / 35);
    for (const [i, s] of seen.entries()) {
      const c = of(i);
      // This arm was out of sight when you started: it joins once it's in the start position too.
      if (!c.base && move.both && move.pose(s, null) && (move.start?.(s) ?? true) && (move.at?.(s, s) ?? 1) <= LIMITS.begin)
        c.base = { sy: s.sy, wx: s.wx, wy: s.wy, hy: s.hy, wr: s.wr, high: s.high, elev: s.elev, apartX: s.apartX, reach: s.reach };
      if (!c.base || !move.at || !move.pose(s, c.base)) continue;
      const to = move.at(s, c.base), p = to === NOT_IT || froze || !since ? to : c.p + (to - c.p) * smooth;
      if (c.rep && s.pair) c.rep.pair = true;
      if (c.rep && move.proof?.(s, c.base)) c.rep.proof = true;
      const had = c.rep;
      rep = follow(c, p, now, froze) ?? rep;
      if (!ready) break;
      if (c.base && !c.rep && move.rests) {
        const far = move.rests === "reach", now = far ? toHands(s, c.base) : s[move.rests], was = c.base[move.rests];
        if (had || (far ? now > was : now < was)) { c.base[move.rests] = now; c.p = 0; }
      }
      // Follow slow drifts while resting, like shuffling closer.
      if (c.base && !c.rep && c.p < 0.15) for (const k of /** @type {(keyof Base)[]} */ (Object.keys(c.base))) c.base[k] += (s[k] - c.base[k]) * 0.02;
    }
    return rep;
  };

  const top = () => channels.reduce((a, c) => (c.p > a.p ? c : a), channels[0]);
  return {
    see,
    skipped,
    get counted() { return counted; },
    get refused() { return refused; },
    get legs() { return legs; },
    get held() { return held; },
    get ready() { return ready; },
    get trouble() { return trouble; },
    get progress() { return ready ? Math.min(1, Math.max(0, top().p)) : 0; },
    /** Turned back too early, seen at once, while there's still time to say so. */
    get short() {
      return key !== "burpee" && channels.some((c) => !!c.rep && !c.rep.blind && c.rep.peak >= LIMITS.half && c.rep.peak < 1
        && c.rep.peak - c.p > 0.15 && last - c.rep.from >= 230);
    },
    /** "go" for the first half of a rep, "back" once it is far enough. */
    get cue() { return /** @type {"go" | "back"} */ (channels.some((c) => c.spent || (!!c.rep && c.rep.peak >= 1)) ? "back" : "go"); },
  };
}
