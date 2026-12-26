// Which line he says when a workout ends, and how it compares with last time.

export const SHORT = 3; // fewer squats than this, good or half, is hardly a workout

/**
 * `last` is what was saved before this: null if this is the first, undefined while we're still asking.
 * After pain there is one answer, whatever else happened.
 * @param {{ counted: number, refused: number, hurt?: boolean, unsaved?: boolean, last?: { counted: number } | null }} workout
 * @returns {"hurt" | "refused" | "short" | "unsaved" | "wait" | "first" | "more" | "same" | "fewer"}
 */
export function finishLine({ counted, refused, hurt, unsaved, last }) {
  if (hurt) return "hurt";
  if (!counted && refused) return "refused";
  if (counted + refused < SHORT) return "short";
  if (unsaved) return "unsaved";
  if (last === undefined) return "wait";
  if (!last) return "first";
  return counted > last.counted ? "more" : counted < last.counted ? "fewer" : "same";
}
