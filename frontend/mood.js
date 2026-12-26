// When a workout gives Ustad something to react to, besides silence. He decides what to do about it, if anything.
const APART = 25_000; // ms between two such moments, so he never nags

export function moods() {
  let good = 0, half = 0, last = 0, told = -Infinity;
  /** @type {number[]} */ const gaps = [];
  /** @param {string} kind "counted" or "refused" @param {number} now @returns {"" | "streak" | "halves" | "slowing"} */
  return (kind, now) => {
    const gap = last ? now - last : 0, usual = gaps.length >= 3 ? gaps.slice(0, 3).reduce((a, b) => a + b) / 3 : 0;
    last = now;
    if (kind === "counted") { good++; half = 0; } else { half++; good = 0; }
    if (gap && gap < 12_000) gaps.push(gap); // longer than that is a rest, not a slow squat
    /** @type {"" | "streak" | "halves" | "slowing"} */
    const mood = half >= 2 ? "halves" : usual && gap > 4000 && gap < 12_000 && gap > 1.7 * usual ? "slowing" : good >= 8 ? "streak" : "";
    if (!mood || now - told < APART) return "";
    told = now; good = half = 0;
    return mood;
  };
}
