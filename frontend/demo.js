// A drawn person doing one short set, for someone who won't exercise or has no camera. Only the joints are made up here:
// they go through the same counter and the same screen as yours. Nothing was filmed, and nothing is saved.

export const DEMO = { key: "squat", plan: { sets: 1, reps: 5, kilos: 0 } };
export const STEP = 1000 / 30; // ms between pictures, like a camera

const STAND = 4000, BEND = 2500; // ms standing before the first squat, and for one squat
const DEEP = 95, HALF = 50, UP = 4; // how far the thighs bend, in degrees. 90 is level with the floor
/** Each squat, and ms to stand after it. He gets a moment to say why the half one didn't count. */
const SET = [[DEEP, 1200], [DEEP, 1200], [HALF, 2400], [DEEP, 1200], [DEEP, 1200], [DEEP, 1200]];

const rad = (/** @type {number} */ d) => (d * Math.PI) / 180;
const TURN = rad(50), SIZE = 0.44, WIDE = 4 / 3; // turned to one side; a metre is this much of the picture's height

/** How far the thighs are bent at this moment. After the set it goes on with good ones, in case a pause spoiled one. */
function bend(/** @type {number} */ ms) {
  let left = ms - STAND;
  for (let i = 0; left >= 0; i++) {
    const [deg, rest] = SET[i] ?? [DEEP, 1200];
    if (left < BEND) return UP + (deg - UP) * Math.sin((Math.PI * left) / BEND) ** 2;
    left -= BEND + rest;
  }
  return UP;
}

/** The joints `ms` into the demo, numbered and measured the way MediaPipe does. @param {number} ms */
export function demoBody(ms) {
  const deg = bend(ms), shin = rad(0.3 * deg), thigh = rad(deg), back = rad(0.42 * deg), arm = rad(8 + 0.85 * deg);
  /** @type {import("./squat.js").Point[]} */ const body = [];
  /** @typedef {[number, number]} At metres forward and up */
  const go = (/** @type {At} */ [f, u], /** @type {number} */ far, /** @type {number} */ angle) => /** @type {At} */ ([f + far * Math.sin(angle), u + far * Math.cos(angle)]);
  const ankle = /** @type {At} */ ([0, 0.08]), knee = go(ankle, 0.43, shin), hip = go(knee, 0.43, -thigh), neck = go(hip, 0.5, back);
  const elbow = go(neck, 0.28, Math.PI - arm), wrist = go(elbow, 0.25, Math.PI - arm - 0.15), head = go(neck, 0.24, back * 0.6), toe = /** @type {At} */ ([0.2, 0.02]);
  const put = (/** @type {number} */ i, /** @type {At} */ [f, u], /** @type {number} */ side) => {
    body[i] = { x: 0.5 + ((f * Math.sin(TURN) + side * Math.cos(TURN)) * SIZE) / WIDE, y: 0.92 - u * SIZE, visibility: 0.95 };
  };
  put(0, head, 0);
  // Left is nearer to us, and the odd numbers.
  for (const [side, i] of [[-1, 0], [1, 1]]) {
    put(11 + i, neck, side * 0.18); put(13 + i, elbow, side * 0.2); put(15 + i, wrist, side * 0.17);
    put(23 + i, hip, side * 0.11); put(25 + i, knee, side * 0.13); put(27 + i, ankle, side * 0.13); put(31 + i, toe, side * 0.15);
  }
  return body;
}

/** Those joints as a drawing, in the space the camera's picture has. @param {ReturnType<typeof demoBody>} body */
export function drawn(body) {
  const at = (/** @type {number} */ i) => `${(body[i].x * 400).toFixed(1)} ${(body[i].y * 300).toFixed(1)}`;
  const line = (/** @type {number[]} */ joints, /** @type {number} */ width, more = "") => `<path d="M${joints.map(at).join("L")}" stroke-width="${width}"${more}/>`;
  return `<svg viewBox="0 0 400 300" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">` +
    `<path d="M-400 284H800" stroke-width="3" opacity=".3"/>` +
    line([24, 26, 28, 32], 14, ' opacity=".5"') + line([12, 14, 16], 10, ' opacity=".5"') +
    line([11, 12, 24, 23, 11], 14, ' fill="currentColor"') + line([23, 25, 27, 31], 15) +
    `<circle cx="${(body[0].x * 400).toFixed(1)}" cy="${(body[0].y * 300).toFixed(1)}" r="14" fill="currentColor" stroke="none"/>` +
    line([11, 13, 15], 11, ' class="arm"') + "</svg>";
}
