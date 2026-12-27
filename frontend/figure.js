// The person doing each exercise, side on, or from the front where the phone stands in front. d: 0 = start of the rep, 1 = the far end.
// One colour (currentColor); the near arm is --arm, so you can see what it does.
/** @typedef {number[]} Point */
/** @typedef {{ sh: Point, hip: Point, foot: Point, hand: Point, knee?: Point, el?: Point | null, foot2?: Point, bar?: Point | null, prop?: string, small?: boolean, ek?: number, front?: boolean, hand2?: Point, el2?: Point }} Pose */
const G = 368;
/** @param {Point} a @param {Point} b @param {number} d */
const mix = (a, b, d) => [a[0] + (b[0] - a[0]) * d, a[1] + (b[1] - a[1]) * d];
/** Where the middle joint goes, between a and b. `s` picks which way it bends.
 * @param {Point} a @param {Point} b @param {number} l1 @param {number} l2 @param {number} s */
function ik(a, b, l1, l2, s) {
  const x = b[0] - a[0], y = b[1] - a[1], d = Math.max(1, Math.min(Math.hypot(x, y), l1 + l2 - 0.1)), q = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - q * q));
  return [a[0] + (q * x) / d - (s * h * y) / d, a[1] + (q * y) / d + (s * h * x) / d];
}
/** @param {Point} hip @param {Point} foot */
const leg = (hip, foot) => ik(hip, foot, 82, 84, -1);
const stand = { hip: [180, 200], foot: [182, G - 8], sh: [186, 96] };
/** @param {Point} hip @param {number} lean */
const up = (hip, lean) => [hip[0] + Math.sin(lean) * 104, hip[1] - Math.cos(lean) * 104];

/** @type {Record<string, (d: number, gym?: boolean) => Pose>} */
const POSES = {
  squat(d, bar = true) {
    const hip = [180 - 56 * d, 200 + 92 * d], sh = up(hip, 0.06 + 0.66 * d);
    return { hip, foot: [182, G - 8], sh, hand: bar ? [sh[0] + 10, sh[1] + 4] : [sh[0] + 78, sh[1] + 30], el: bar ? [sh[0] - 12, sh[1] + 44] : null, bar: bar ? [sh[0] - 8, sh[1] - 6] : null };
  },
  air: (d) => POSES.squat(d, false),
  burpee(d) {
    const p = POSES.squat(d, false);
    p.hand = mix([p.sh[0] + 14, p.sh[1] - 118], [p.sh[0] + 70, p.sh[1] + 80], d);
    return p;
  },
  hinge(d) {
    const hip = [180 - 52 * d, 200 + 34 * d], sh = up(hip, 0.02 + 1.12 * d), hand = [sh[0] + 4, sh[1] + 118];
    return { hip, foot: [182, G - 8], sh, hand, el: [sh[0] + 2, sh[1] + 60], bar: hand };
  },
  row(d) {
    const hand = mix([236, 302], [206, 232], d);
    return { hip: [136, 226], foot: [182, G - 8], sh: [232, 186], hand, bar: hand, ek: 1 };
  },
  lunge(d, weights) {
    const hip = [172, 205 + 68 * d], hand = [182, hip[1] + 12];
    return { hip, foot: [232, G - 8], foot2: [112, G - 8], sh: [176, hip[1] - 104], hand, bar: weights ? hand : null, small: true };
  },
  press(d) {
    const hand = mix([206, 88], [196, -22], d);
    return { ...stand, hand, bar: hand };
  },
  curl(d) {
    const hand = [190 + Math.sin(d * 2.3) * 60, 157 + Math.cos(d * 2.3) * 60];
    return { ...stand, hand, el: [190, 157], bar: hand, small: true };
  },
  // These two are drawn from the front, because that's where the phone goes.
  raise(d) {
    const a = 0.12 + d * 1.5, arm = (/** @type {number} */ to) => /** @type {Point} */ ([Math.sin(a) * to, Math.cos(a) * to]), [x, y] = arm(112), [ex, ey] = arm(58);
    return { front: true, sh: [180, 104], hip: [180, 206], foot: [204, G - 8], foot2: [156, G - 8], hand: [212 + x, 104 + y], el: [212 + ex, 104 + ey], hand2: [148 - x, 104 + y], el2: [148 - ex, 104 + ey], small: true };
  },
  jack(d) {
    const a = 0.12 + d * 2.45, w = 14 + 58 * d, arm = (/** @type {number} */ to) => /** @type {Point} */ ([Math.sin(a) * to, Math.cos(a) * to]), [x, y] = arm(112), [ex, ey] = arm(58);
    return { front: true, sh: [180, 104], hip: [180, 206], foot: [180 + w, G - 8], foot2: [180 - w, G - 8], hand: [212 + x, 104 + y], el: [212 + ex, 104 + ey], hand2: [148 - x, 104 + y], el2: [148 - ex, 104 + ey] };
  },
  pulldown(d) {
    const hand = mix([200, 62], [206, 176], d);
    return { hip: [160, 292], knee: [240, 286], foot: [240, G - 8], sh: [168, 188], hand, prop: `M200 -20L${hand}M${hand[0] - 46} ${hand[1]}h92M110 312h100M160 312v50` };
  },
  legpress(d) {
    const foot = mix([262, 196], [214, 232], d);
    return { hip: [130, 306], sh: [62, 226], foot, hand: [126, 290], prop: `M${foot[0] - 16} ${foot[1] - 50}l44 86M40 262l84 70h40` };
  },
  bench(d) {
    const hand = mix([270, 180], [270, 276], d);
    return { hip: [166, 300], sh: [270, 300], knee: [104, 290], foot: [100, G - 8], hand, bar: hand, prop: "M130 330h190M160 330v34M296 330v34" };
  },
  push(d) {
    const y = 246 + 68 * d, foot = [50, G - 12];
    return { foot, sh: [252, y], hip: [155, foot[1] + (y - foot[1]) * 0.52 - 4], knee: [102, foot[1] + (y - foot[1]) * 0.26], hand: [260, G] };
  },
  plank: () => ({ foot: [50, G - 12], sh: [252, 294], hip: [155, 316], knee: [102, 338], el: [250, G - 10], hand: [302, G - 10] }),
  incline(d) {
    const sh = mix([222, 148], [246, 208], d), foot = [58, G - 12], at = (/** @type {number} */ t) => mix(foot, sh, t);
    return { foot, knee: at(0.3), hip: at(0.6), sh, hand: [284, 250], prop: "M262 262H350M334 262V368" };
  },
  pullup(d) {
    const sh = [188, 122 - 78 * d];
    return { sh, hip: [184, sh[1] + 104], knee: [204, sh[1] + 184], foot: [142, sh[1] + 232], hand: [202, 4], prop: "M80 4h240M80 4V-24" };
  },
  crunch(d) {
    const sh = mix([284, 346], [258, 280], d);
    return { hip: [180, 350], knee: [122, 284], foot: [88, G - 8], sh, hand: [sh[0] + 34, sh[1] - 22], el: [sh[0] - 10, sh[1] - 50] };
  },
  legraise(d) {
    const c = Math.cos(d * 1.45), s = Math.sin(d * 1.45);
    return { sh: [290, 350], hip: [186, 350], knee: [186 - 82 * c, 350 - 82 * s], foot: [186 - 166 * c, 350 - 166 * s], hand: [196, G - 6], el: [244, G - 6] };
  },
};
/** The part of the drawing each one needs, so it fills its box. */
const BOXES = /** @type {Record<string, string>} */ ({
  squat: "40 20 240 360", air: "40 20 280 360", burpee: "45 -55 270 435", hinge: "55 20 290 360", row: "80 125 250 255", lunge: "70 20 210 360",
  press: "95 -75 200 455", curl: "100 20 190 360", raise: "5 20 350 360", jack: "15 -30 330 410", pulldown: "95 -30 190 410", legpress: "15 130 325 250",
  bench: "45 130 310 250", push: "20 185 320 195", plank: "20 235 330 145", incline: "20 80 340 300", pullup: "70 -34 260 414",
  crunch: "45 195 320 185", legraise: "0 155 375 225",
});
/** The `d` that shows the exercise best as a still picture. */
export const STILL = /** @type {Record<string, number>} */ ({ squat: 0.7, air: 0.75, burpee: 0, hinge: 0.75, row: 0.8, lunge: 0.8, press: 0.55, curl: 0.55, raise: 0.85, jack: 0.8, pulldown: 0.4, legpress: 0.5, bench: 0.3, push: 0.25, plank: 0, incline: 0.45, pullup: 0.55, crunch: 0.8, legraise: 0.65 });
/** Exercises where the feet aren't the far end of the leg on the floor. */
const HANGING = ["pullup", "legraise"];

const path = (/** @type {Point[]} */ ...points) => "M" + points.map((p) => p.map((n) => n.toFixed(1)).join(" ")).join("L");
const stroke = (/** @type {string} */ d, /** @type {number} */ width, colour = "currentColor", more = "") => `<path d="${d}" stroke="${colour}" stroke-width="${width}"${more}/>`;

/** Seen from the front: two legs, two arms. @param {Pose} p */
function facing({ sh, hip, foot, foot2 = foot, hand, el, hand2 = hand, el2, small }) {
  const side = (/** @type {number} */ s) => [sh[0] + s * 32, sh[1] + 2], bell = ([x, y]) => (small ? `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="22" fill="currentColor" opacity=".6"/>` : "");
  return `<path d="M-200 ${G + 14}H600" stroke="currentColor" stroke-width="5" opacity=".25"/>` +
    stroke(path([hip[0] + 13, hip[1]], foot, [foot[0] + 12, foot[1] + 6]), 32) + stroke(path([hip[0] - 13, hip[1]], foot2, [foot2[0] - 12, foot2[1] + 6]), 32) +
    stroke(path(side(-0.75), side(0.75), [hip[0] + 13, hip[1]], [hip[0] - 13, hip[1]], side(-0.75)), 28, "currentColor", ' fill="currentColor"') +
    `<circle cx="${sh[0]}" cy="${sh[1] - 48}" r="25" fill="currentColor"/>` + bell(hand) + bell(hand2) +
    stroke(path(side(1), /** @type {Point} */ (el), hand), 22, "var(--arm, var(--i))") + stroke(path(side(-1), /** @type {Point} */ (el2), hand2), 22, "var(--arm, var(--i))");
}

/** @param {string} name @param {number} d @param {{ gym?: boolean }} opts */
function inside(name, d, { gym } = {}) {
  const p = POSES[name](d, name === "lunge" ? gym : undefined), { sh, hip, foot, hand } = p;
  if (p.front) return facing(p);
  const knee = p.knee ?? leg(hip, foot), el = p.el ?? ik(sh, hand, 60, 62, p.ek ?? 1);
  const angle = Math.atan2(sh[1] - hip[1], sh[0] - hip[0]);
  const head = [sh[0] + Math.cos(angle) * 44 + (angle < -1.1 ? 6 : 0), sh[1] + Math.sin(angle) * 44];
  const toe = HANGING.includes(name) ? foot : name === "legpress" ? [foot[0] - 14, foot[1] - 26] : [foot[0] + (name === "bench" || name === "crunch" ? -24 : ["push", "plank", "incline"].includes(name) ? 4 : 36), foot[1] + 6];
  return `<path d="M-200 ${G + 14}H600" stroke="currentColor" stroke-width="5" opacity=".25"/>` +
    (p.prop ? stroke(p.prop, 11, "currentColor", ' opacity=".55"') : "") +
    (p.foot2 ? stroke(path(hip, leg(hip, p.foot2), p.foot2), 28, "currentColor", ' opacity=".5"') : "") +
    stroke(path(hip, knee, foot, toe), 32) + stroke(path(sh, hip), 46) +
    `<circle cx="${head[0].toFixed(1)}" cy="${head[1].toFixed(1)}" r="25" fill="currentColor"/>` +
    (p.bar ? `<circle cx="${p.bar[0]}" cy="${p.bar[1]}" r="${p.small ? 25 : 40}" fill="currentColor" opacity=".6"/><circle cx="${p.bar[0]}" cy="${p.bar[1]}" r="${p.small ? 8 : 13}" fill="var(--arm, var(--i))"/>` : "") +
    stroke(path(sh, el, hand), 22, "var(--arm, var(--i))");
}

/** @param {string} name one of the `figure` names in exercises.js @param {number} d 0 to 1 @param {{ gym?: boolean }} [opts] */
export const figure = (name, d, opts) => `<svg class="fig" data-figure="${name}" viewBox="${BOXES[name]}" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inside(name, d, opts)}</svg>`;

/** Redraws the figure in `el` (the svg, or what holds it). Cheap enough for every frame.
 * @param {Element} el @param {string} name @param {number} d @param {{ gym?: boolean }} [opts] */
export function move(el, name, d, opts) {
  const svg = el.matches("svg.fig") ? el : el.querySelector("svg.fig");
  if (svg?.getAttribute("data-figure") === name) svg.innerHTML = inside(name, d, opts);
  else el.innerHTML = figure(name, d, opts);
}
