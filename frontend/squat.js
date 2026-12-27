// Counts squats from body points. Plain rules, no AI: the same movement always gets the same answer.
//
// Depth is how high the hips sit above the knees, compared with standing: 1 is standing, 0 is thighs level.
// Measuring it against the shin makes it work near or far, and from the front or the side.
// The phone must be at knee height or lower. From higher up, facing the phone, a deep squat looks shallow.

export const LIMITS = {
  deep: 0.4, // must get at least this low to count: a hand's width above thighs level. Ordinary people stop at 0.35 to 0.38
  half: 0.8, // got at least this low, but not deep: refused. Higher than this is just fidgeting
  down: 0.85, // a squat has begun
  up: 0.9, // standing again
  again: 0.65, // risen this far, going back down starts the next squat, for people who never quite straighten up
  turned: 0.08, // risen this much from the lowest point: on the way up
  fastest: 200, // ms, quicker than this is a camera glitch, not a squat
  uneven: 0.1, // legs may differ this much. Beyond it, the straighter leg decides: a lifted knee isn't a squat
  foot: 0.3, // of a shin. A foot this far off the floor isn't squatting
  shake: 230, // ms into a squat before it can be called short
  blind: 180, // ms without a picture, because the device froze. We may have missed your lowest point
  halfFastest: 350, // ms, a half squat needs longer: shaky points look just like a quick one
  slowest: 8000, // longer, and you have sat down on a chair
  lost: 500, // ms out of view before the current squat is thrown away
  forget: 15_000, // ms out of view before we learn how you stand all over again
};

/** @typedef {{ x: number, y: number, visibility?: number }} Point */
/** @typedef {{ kind: "counted" | "refused", depth: number, ms: number }} Rep */

const SIDES = [[23, 25, 27], [24, 26, 28]]; // hip, knee, ankle: left, then right

/** Hip height over shin height, from the legs we can actually see. @param {Point[] | undefined} body */
export function measure(body) {
  if (!body) return null;
  let sum = 0, weight = 0, x = 0, straightest = -Infinity;
  /** @type {({ rise: number, foot: number, shin: number } | null)[]} */ const legs = [null, null];
  const why = ["missing", "missing"]; // for tuning
  for (const [i, [h, k, a]] of SIDES.entries()) {
    const [hip, knee, ankle] = [body[h], body[k], body[a]];
    if (!hip || !knee || !ankle) continue;
    const seen = Math.min(...[hip, knee, ankle].map((p) => p.visibility ?? 1)), shin = ankle.y - knee.y;
    if (seen < 0.5 || shin < 0.04) { why[i] = seen < 0.5 ? `hidden ${seen.toFixed(2)}` : "folded"; continue; }
    if (Math.max(hip.y, knee.y, ankle.y) > 1.02 || Math.min(hip.y, knee.y, ankle.y) < -0.02) { why[i] = "off the edge"; continue; } // a guess, outside the picture
    const rise = (knee.y - hip.y) / shin;
    straightest = Math.max(straightest, rise); legs[i] = { rise, foot: ankle.y, shin };
    sum += seen * rise; x += seen * hip.x; weight += seen;
  }
  return weight ? { rise: Math.max(sum / weight, straightest - LIMITS.uneven), x: x / weight, legs, why } : null;
}

/** Why measure() got nothing, so you know what to fix. @param {Point[] | undefined} body @returns {"nobody" | "feet" | null} */
export const trouble = (body) => (!body ? "nobody" : measure(body) ? null : "feet");

export function squatCounter(limits = LIMITS) {
  let counted = 0, refused = 0, depth = 1;
  let standing = 0, smooth = 0, x = 0, last = -1, seenAt = -1;
  /** @type {number[]} */ let settling = [];
  let settleFrom = 0;
  /** Where each foot stands. @type {(number | null)[]} */ let floor = [null, null];
  /** The two legs at the lowest point, and how far each foot rose, in shins. For tuning. */ let legs = "";
  /** Movements too quick to judge, kept for tuning. @type {{ depth: number, ms: number, blind?: boolean }[]} */ const skipped = [];
  /** @type {{ from: number, lowest: number, highest: number, blind?: boolean } | null} */ let squat = null;

  // After a gap we still know how you stand. We only wait to see you up once, and check it again when you're still.
  let waiting = false, unsure = false;
  const pause = () => { squat = null; settling = []; waiting = unsure = standing > 0; };
  const forget = () => { waiting = unsure = false; squat = null; standing = 0; settling = []; };

  /** Give it every camera frame. Returns a rep when one finishes. @param {Point[] | undefined} body @param {number} now @returns {Rep | null} */
  const see = (body, now) => {
    const m = measure(body);
    if (!m) {
      if (seenAt >= 0 && now - seenAt > limits.forget) { forget(); seenAt = -1; }
      else if (seenAt >= 0 && now - seenAt > limits.lost) pause();
      return null;
    }
    // Back after a gap, or a jump to one side: that may be someone else, or only a glitch.
    if (seenAt < 0 || now - seenAt > limits.lost || Math.abs(m.x - x) > 0.25) { pause(); smooth = m.rise; }
    else smooth += (m.rise - smooth) * (1 - Math.exp(-(now - last) / 35));
    if (squat && now - last > limits.blind) squat.blind = true;
    const froze = last >= 0 && now - last > limits.blind;
    x = m.x; last = seenAt = now;

    if (!standing || unsure) {
      if (!settling.length) settleFrom = now;
      settling.push(smooth);
      if (Math.max(...settling) - Math.min(...settling) > 0.12 || smooth < 0.6 || (standing && !waiting && smooth < standing * limits.up)) settling = [];
      else if (now - settleFrom >= 600) { standing = settling.reduce((a, b) => a + b) / settling.length; waiting = unsure = false; settling = []; }
      if (!standing) return null;
    }

    // A squat keeps both feet down.
    const raised = m.legs.map((leg, i) => (leg && floor[i] !== null ? (/** @type {number} */ (floor[i]) - leg.foot) / leg.shin : 0));
    if (squat && Math.max(...raised) > limits.foot) { pause(); return null; }

    depth = smooth / standing;
    if (waiting) { // no judging a squat we only saw half of
      if (depth < limits.up) return null;
      waiting = false;
    }
    if (!squat && depth >= limits.up) floor = m.legs.map((leg, i) => leg?.foot ?? floor[i]);
    if (!squat) {
      if (depth < limits.down) squat = { from: now, lowest: depth, highest: depth, blind: froze };
      else standing += (smooth - standing) * 0.01; // follow slow drifts, like stepping closer
      return null;
    }
    if (depth < squat.lowest) {
      squat.lowest = squat.highest = depth;
      legs = m.legs.map((leg, i) => (leg ? `${(leg.rise / standing).toFixed(2)} foot ${raised[i].toFixed(2)}` : m.why[i])).join(", ");
    }
    squat.highest = Math.max(squat.highest, depth);
    if (now - squat.from > limits.slowest) { pause(); return null; } // sat down, probably
    if (depth >= limits.up) { const done = squat; squat = null; return judge(done, now); }
    if (squat.highest > limits.again && squat.highest - squat.lowest > 0.3 && squat.highest - depth > 0.12) {
      const done = squat;
      squat = { from: now, lowest: depth, highest: depth };
      return judge(done, now);
    }
    return null;
  };

  /** @param {{ from: number, lowest: number, blind?: boolean }} done @param {number} now @returns {Rep | null} */
  const judge = ({ from, lowest, blind }, now) => {
    const ms = now - from;
    if (lowest > limits.half) return null;
    if (blind && lowest > limits.deep) { skipped.push({ depth: lowest, ms, blind }); return null; } // we can't refuse what we didn't see
    if (ms < (lowest <= limits.deep ? limits.fastest : limits.halfFastest)) { skipped.push({ depth: lowest, ms }); return null; }
    const kind = lowest <= limits.deep ? "counted" : "refused";
    kind === "counted" ? counted++ : refused++;
    return { kind, depth: lowest, ms };
  };

  return {
    see,
    skipped,
    get counted() { return counted; },
    get refused() { return refused; },
    get legs() { return legs; },
    get ready() { return standing > 0; },
    /** How far down, from 0 standing to 1 low enough. */
    get progress() { return standing ? Math.min(1, Math.max(0, (1 - depth) / (1 - limits.deep))) : 0; },
    /** Coming up too early, seen at once, while there's still time to say so. Going lower clears it. */
    get short() { return !!squat && !squat.blind && squat.lowest <= limits.half && squat.lowest > limits.deep && depth - squat.lowest > limits.turned && last - squat.from >= limits.shake; },
    /** What to do now. "up" only once this squat is low enough to count. */
    get cue() { return squat && squat.lowest <= limits.deep ? "up" : "down"; },
  };
}
