// Which line he says when a workout ends, and how it compares with last time.

export const SHORT = 3; // fewer reps than this, good or half, is hardly a workout
export const AWAY = 3; // days without coming that make this a comeback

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
  if (typeof best === "number" && counted > best && kilos >= lastKilos) return "record";
  if (last === null) return "first";
  if (!last) return "done";
  return counted > last.counted ? "more" : counted < last.counted ? "fewer" : "same";
}
