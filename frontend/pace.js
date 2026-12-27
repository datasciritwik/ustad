// Time, for sets paced by him and for rests. Pure: the caller says what time it is.

export const GET_READY = 5000, REST = 45_000; // ms

/** Counts only the time it's told is running. A pause, a hidden page or a stuck phone doesn't count. */
export function stopwatch() {
  let ms = 0;
  /** @type {number | null} */ let last = null;
  return {
    get ms() { return ms; },
    reset() { ms = 0; last = null; },
    /** @param {number} now @param {boolean} running */
    tick(now, running) {
      if (last !== null && running) ms += Math.min(1000, Math.max(0, now - last));
      last = running ? now : null;
      return ms;
    },
  };
}

/**
 * Where a paced set stands `ms` after it began, get-ready included. `wait` is seconds before it starts,
 * `done` the reps (or seconds held) so far, `d` where the figure is: 0 at the start of a rep, 1 at the far end.
 * @param {number} ms @param {{ beat?: number, holds?: boolean }} exercise
 */
export function pace(ms, { beat = 3, holds = false }) {
  const t = ms - GET_READY;
  if (t < 0) return { wait: Math.ceil(-t / 1000), done: 0, d: 0 };
  if (holds) return { wait: 0, done: Math.floor(t / 1000), d: 0 };
  const reps = t / (beat * 1000);
  return { wait: 0, done: Math.floor(reps), d: (1 - Math.cos(2 * Math.PI * reps)) / 2 };
}

/** Seconds of rest left. @param {number} ms */
export const restLeft = (ms) => Math.max(0, Math.ceil((REST - ms) / 1000));
