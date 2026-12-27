// The rules of one workout: sets, the target in each, and rest between. No clock and no screen, only events.
// A rep is a second for an exercise you hold.

/** @param {{ sets: number, reps: number }} plan */
export function session({ sets, reps }) {
  let set = 1, done = 0, counted = 0, refused = 0, full = 0;
  /** @type {"set" | "rest" | "done"} */ let phase = "set";
  return {
    get set() { return set; },
    get sets() { return sets; },
    get target() { return reps; },
    get done() { return done; },
    get phase() { return phase; },
    /**
     * One rep. Outside a set nothing counts.
     * @param {string} [kind] "counted" or "refused" @returns {"" | "rest" | "done"} what it ended
     */
    rep(kind = "counted") {
      if (phase !== "set") return "";
      if (kind !== "counted") { refused++; return ""; }
      done++; counted++;
      if (done < reps) return "";
      full++;
      return (phase = set === sets ? "done" : "rest");
    },
    /** On to the next set, from rest. */
    next() {
      if (phase !== "rest") return false;
      set++; done = 0; phase = "set";
      return true;
    },
    /** `sets` here is how many were finished. */
    get totals() { return { counted, refused, sets: full, early: phase !== "done" }; },
  };
}
