// Counts squats from body points. Plain rules, no AI: the same movement always gets the same answer.
//
// Depth is how high the hips sit above the knees, compared with standing: 1 is standing, 0 is thighs level.
// Measuring it against the shin makes it work near or far, and from the front or the side.
// The phone must be at knee height or lower. From higher up, facing the phone, a deep squat looks shallow.

export const LIMITS = {
  deep: 0.35, // must get at least this low to count
  half: 0.8, // got at least this low, but not deep: refused. Higher than this is just fidgeting
  down: 0.85, // a squat has begun
  up: 0.9, // standing again
  again: 0.65, // risen this far, going back down starts the next squat, for people who never quite straighten up
  fastest: 200, // ms, quicker than this is a camera glitch, not a squat
  slowest: 15_000,
  lost: 500, // ms out of view before the current squat is thrown away
};

/** @typedef {{ x: number, y: number, visibility?: number }} Point */
/** @typedef {{ kind: "counted" | "refused", depth: number, ms: number }} Rep */

const SIDES = [[23, 25, 27], [24, 26, 28]]; // hip, knee, ankle: left, then right

/** Hip height over shin height, from the legs we can actually see. @param {Point[] | undefined} body */
export function measure(body) {
  if (!body) return null;
  let sum = 0, weight = 0, x = 0;
  for (const [h, k, a] of SIDES) {
    const [hip, knee, ankle] = [body[h], body[k], body[a]];
    if (!hip || !knee || !ankle) continue;
    const seen = Math.min(...[hip, knee, ankle].map((p) => p.visibility ?? 1)), shin = ankle.y - knee.y;
    if (seen < 0.5 || shin < 0.04) continue;
    if (Math.max(hip.y, knee.y, ankle.y) > 1.02 || Math.min(hip.y, knee.y, ankle.y) < -0.02) continue; // a guess, outside the picture
    sum += seen * ((knee.y - hip.y) / shin); x += seen * hip.x; weight += seen;
  }
  return weight ? { rise: sum / weight, x: x / weight } : null;
}

export function squatCounter(limits = LIMITS) {
  let counted = 0, refused = 0, depth = 1;
  let standing = 0, smooth = 0, x = 0, last = -1, seenAt = -1;
  /** @type {number[]} */ let settling = [];
  let settleFrom = 0;
  /** Movements too quick to judge, kept for tuning. @type {{ depth: number, ms: number }[]} */ const skipped = [];
  /** @type {{ from: number, lowest: number, highest: number } | null} */ let squat = null;

  const forget = () => { squat = null; standing = 0; settling = []; };

  /** Give it every camera frame. Returns a rep when one finishes. @param {Point[] | undefined} body @param {number} now @returns {Rep | null} */
  const see = (body, now) => {
    const m = measure(body);
    if (!m) { if (seenAt >= 0 && now - seenAt > limits.lost) { forget(); seenAt = -1; } return null; }
    // Someone else, or back after a gap: learn how they stand before judging them.
    if (seenAt < 0 || now - seenAt > limits.lost || Math.abs(m.x - x) > 0.25) { forget(); smooth = m.rise; }
    else smooth += (m.rise - smooth) * (1 - Math.exp(-(now - last) / 35));
    x = m.x; last = seenAt = now;

    if (!standing) {
      if (!settling.length) settleFrom = now;
      settling.push(smooth);
      if (Math.max(...settling) - Math.min(...settling) > 0.12 || smooth < 0.6) { settling = []; return null; }
      if (now - settleFrom >= 600) standing = settling.reduce((a, b) => a + b) / settling.length;
      return null;
    }

    depth = smooth / standing;
    if (!squat) {
      if (depth < limits.down) squat = { from: now, lowest: depth, highest: depth };
      else standing += (smooth - standing) * 0.01; // follow slow drifts, like stepping closer
      return null;
    }
    if (depth < squat.lowest) squat.lowest = squat.highest = depth;
    squat.highest = Math.max(squat.highest, depth);
    if (now - squat.from > limits.slowest) { forget(); return null; } // sat down, probably
    if (depth >= limits.up) { const done = squat; squat = null; return judge(done, now); }
    if (squat.highest > limits.again && squat.highest - squat.lowest > 0.3 && squat.highest - depth > 0.12) {
      const done = squat;
      squat = { from: now, lowest: depth, highest: depth };
      return judge(done, now);
    }
    return null;
  };

  /** @param {{ from: number, lowest: number }} done @param {number} now @returns {Rep | null} */
  const judge = ({ from, lowest }, now) => {
    const ms = now - from;
    if (lowest > limits.half) return null;
    if (ms < limits.fastest) { skipped.push({ depth: lowest, ms }); return null; }
    const kind = lowest <= limits.deep ? "counted" : "refused";
    kind === "counted" ? counted++ : refused++;
    return { kind, depth: lowest, ms };
  };

  return {
    see,
    skipped,
    get counted() { return counted; },
    get refused() { return refused; },
    get ready() { return standing > 0; },
    /** How far down, from 0 standing to 1 low enough. */
    get progress() { return standing ? Math.min(1, Math.max(0, (1 - depth) / (1 - limits.deep))) : 0; },
    /** What to do now. "up" only once this squat is low enough to count. */
    get cue() { return squat && squat.lowest <= limits.deep ? "up" : "down"; },
  };
}
