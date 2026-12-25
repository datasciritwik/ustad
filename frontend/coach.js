// Rep feedback, with no AI and no network: a coach who shouts while you're still coming up, or not at all.

export const LATE = 400; // ms. A shout older than this would land on your next squat, so it's dropped.

/** Calls `lower` once per squat, the moment you turn around too early. @param {() => void} lower */
export function coach(lower) {
  let called = false;
  /** Give it every frame, after the counter. @param {{ short: boolean, progress: number }} counter @param {unknown} rep @param {number} age ms since the camera saw it */
  return (counter, rep, age) => {
    if (rep || (!counter.short && counter.progress < 0.1)) called = false;
    if (rep || !counter.short || called) return;
    called = true;
    if (age <= LATE) lower();
  };
}
