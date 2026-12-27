// Which line he says when a workout ends, and how it compares with last time.

export const SHORT = 3; // fewer reps than this, good or half, is hardly a workout
export const AWAY = 3; // days without coming that make this a comeback

/** More than ever before, and not by lifting less. */
const beat = (/** @type {number} */ counted, /** @type {number | null | undefined} */ best, kilos = 0, lastKilos = 0) => typeof best === "number" && counted > best && kilos >= lastKilos;

/**
 * What the card says about you, in your own voice: the first of these that's true.
 * `gap` is days since you last came, `streak` days in a row, `first` your first workout ever.
 * @param {{ counted: number, best?: number | null, kilos?: number, lastKilos?: number, gap?: number, streak?: number, first?: boolean }} known
 * @returns {"record" | "back" | "streak" | "first" | "every"}
 */
export function headlineOf({ counted, best, kilos, lastKilos, gap = 0, streak = 0, first }) {
  if (beat(counted, best, kilos, lastKilos)) return "record";
  if (gap >= AWAY) return "back";
  if (streak >= AWAY) return "streak";
  return first ? "first" : "every";
}
/** Stopped early or hardly any: the stamp says you showed up, not that you passed. @param {{ counted: number, early?: boolean }} workout */
export const showedUp = ({ counted, early }) => !!early || counted < SHORT;

/** Which of his proud lines, from how many times you've shared before. The first is only for the first time. */
export const proudLine = (/** @type {number} */ before, lines = 3) => (before > 0 ? 1 + ((before - 1) % (lines - 1)) : 0);

/**
 * `last` is what was saved before this: null if this is the first, undefined while we're still asking.
 * `best` is the most counted before this, `gap` the days since you last came.
 * After pain there is one answer, whatever else happened.
 * @param {{ counted: number, refused: number, hurt?: boolean, unsaved?: boolean, last?: { counted: number } | null, early?: boolean, gap?: number, best?: number | null, kilos?: number, lastKilos?: number }} workout
 * @returns {"hurt" | "refused" | "short" | "unsaved" | "wait" | "early" | "comeback" | "record" | "first" | "more" | "same" | "fewer" | "done"}
 */
export function finishLine({ counted, refused, hurt, unsaved, last, early, gap = 0, best, kilos = 0, lastKilos = 0 }) {
  if (hurt) return "hurt";
  if (!(counted + refused)) return "short";
  if (!counted) return "refused";
  if (unsaved) return "unsaved";
  if (last === undefined) return "wait";
  if (counted + refused < SHORT) return "short";
  if (early) return "early";
  if (gap >= AWAY) return "comeback";
  if (beat(counted, best, kilos, lastKilos)) return "record";
  if (last === null) return "first";
  if (!last) return "done";
  return counted > last.counted ? "more" : counted < last.counted ? "fewer" : "same";
}
