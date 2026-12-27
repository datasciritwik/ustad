// Is all of you in the picture, and if not, which way to move? And once a set is going and nothing has counted
// for a while though you are moving, why not. Guidance only: what counts as a rep is decided in reps.js.
import { NEEDS, VIEW } from "./reps.js";

/** @typedef {import("./reps.js").Point} Point */
/** @typedef {"ok" | "nobody" | "back" | "tilt" | "up" | "middle" | "feet" | "far" | "body"} Framing */

export const LIMITS = {
  feet: 0.95, // standing: feet lower than this in the picture leave it, or hide, on the way down
  edge: 0.02, // a joint this close to a side edge is as good as gone
  side: 0.06, // hips this close to an edge: move to the middle
  close: 0.27, // shoulder to hip, of the picture's height. Longer, and you are too close to fit
  room: 0.2, // shoulders higher than this leave no room to tilt
  quiet: 6000, // ms with no rep before he says why
  chance: 2500, // ms a movement is given to become a rep, so a slow first one isn't told off halfway
  moved: 0.35, // of a torso: the shoulders or hips travelled this far, so you are trying
  arms: 0.9, // of a torso, for hands
};

/** Exercises done on your feet, where stepping back and tilting the screen make sense. */
const ON_FEET = ["squat", "barbell-squat", "lunge", "weighted-lunge", "jumping-jack", "curl", "lateral-raise", "deadlift", "row"];
const JOINTS = /** @type {Record<string, [number, number]>} */ ({ s: [11, 12], e: [13, 14], w: [15, 16], h: [23, 24], k: [25, 26], a: [27, 28] });

/** @param {Point[] | undefined} body @param {string} key @returns {Framing} */
export function framing(body, key) {
  if (!body?.[11] || !body[23]) return "nobody";
  const { need, faint } = NEEDS[key], standing = ON_FEET.includes(key);
  const has = (/** @type {string} */ n, /** @type {number} */ side) => {
    const p = body[JOINTS[n][side]];
    return !!p && (p.visibility ?? 1) >= ("ewa".includes(n) ? faint : 0.5) && p.x >= LIMITS.edge && p.x <= 1 - LIMITS.edge && p.y >= 0 && p.y <= (n === "a" && standing ? LIMITS.feet : 1);
  };
  // One whole side of you is enough: the far one is often hidden.
  const gaps = [0, 1].map((side) => [...need].filter((n) => !has(n, side)));
  const missing = gaps[0].length <= gaps[1].length ? gaps[0] : gaps[1];
  if (!missing.length) return "ok";
  const s = body[11], h = body[23];
  if (h.x < LIMITS.side || h.x > 1 - LIMITS.side) return "middle";
  if (!standing) return "far";
  const big = h.y - s.y > LIMITS.close, head = missing.includes("s"), legs = missing.includes("k") || missing.includes("a");
  if (head) return legs || big ? "back" : "up";
  if (!legs) return "body";
  if (big || s.y < LIMITS.room) return "back";
  return Math.max(body[27]?.y ?? 0, body[28]?.y ?? 0) > LIMITS.feet ? "tilt" : "feet";
}

/** @typedef {Framing | "lower" | "higher" | "angle" | ""} Why */

/** Watches a set for movement that isn't turning into reps. `rep()` on every rep, counted or not. @param {string} key @param {"down" | "up" | "knees"} go */
export function stall(key, go) {
  let since = -1, last = -1;
  /** @type {{ t: number, len: number, sy: number, hy: number, wy: number | null, lost: boolean, p: number }[]} */ let seen = [];
  const span = (/** @type {number[]} */ v) => (v.length ? Math.max(...v) - Math.min(...v) : 0);
  const rep = () => { since = -1; seen = []; };
  /** @param {Point[] | undefined} body @param {number} now @param {{ lost: boolean, progress: number }} counter @returns {Why} */
  const see = (body, now, { lost, progress }) => {
    if (since < 0 || (last >= 0 && now - last > 1000)) { since = now; seen = []; } // away, paused or resting: start again
    last = now;
    if (body?.[11] && body[23]) {
      const s = body[11], h = body[23], w = body[15];
      seen.push({ t: now, len: Math.abs(h.y - s.y), sy: s.y, hy: h.y, wy: w && (w.visibility ?? 1) >= 0.5 ? w.y : null, lost, p: progress });
    }
    while (seen.length && now - seen[0].t > LIMITS.quiet) seen.shift();
    if (now - since < LIMITS.quiet || seen.length < 10) return "";
    // The middle torso length: one odd picture mustn't set the scale.
    const len = seen.map((f) => f.len).sort((a, b) => a - b)[seen.length >> 1];
    const old = seen.filter((f) => now - f.t >= LIMITS.chance);
    const moved = span(old.map((f) => f.sy)) > LIMITS.moved * len || span(old.map((f) => f.hy)) > LIMITS.moved * len
      || span(old.flatMap((f) => (f.wy === null ? [] : [f.wy]))) > LIMITS.arms * len;
    if (!moved) return "";
    const framed = framing(body, key);
    // Feet that hide only on the way down aren't a matter of where you stand, so "show your feet" would not help.
    if (framed !== "ok" && framed !== "feet") return framed;
    if (seen.filter((f) => f.lost).length > seen.length / 10) return VIEW[key] === "any" ? "angle" : "body";
    if (framed !== "ok") return framed;
    if (seen.some((f) => f.p >= 0.25)) return go === "up" ? "higher" : "lower";
    return "angle";
  };
  return { see, rep };
}
