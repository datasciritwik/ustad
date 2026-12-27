// Time: how long you've worked out, and rests between sets. Pure: the caller says what time it is.

export const REST = 45_000; // ms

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

/** Seconds of rest left. @param {number} ms */
export const restLeft = (ms) => Math.max(0, Math.ceil((REST - ms) / 1000));
