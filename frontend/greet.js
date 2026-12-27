// Which line he greets you with at home.

/** A local day as a number, so two days can be subtracted. @param {number} y @param {number} m @param {number} d */
const number = (y, m, d) => Date.UTC(y, m - 1, d) / 864e5;

/**
 * `days` are the days you came ("YYYY-MM-DD", newest last), `today` is now.
 * Pain comes before everything. `n` goes into the line, where it has a number.
 * @param {{ last?: { hurt?: boolean } | null, days?: string[], today: Date }} known
 * @returns {{ line: "homePain" | "homeGap" | "homeStreak" | "homeLate" | "homeAgain" | "homeLine", n?: number }}
 */
export function homeLine({ last, days = [], today }) {
  if (last?.hurt) return { line: "homePain" };
  const came = days.map((day) => number(...(/** @type {[number, number, number]} */ (day.split("-").map(Number)))));
  const now = number(today.getFullYear(), today.getMonth() + 1, today.getDate());
  const latest = came.at(-1), gap = latest === undefined ? 0 : now - latest;
  if (gap >= 3) return { line: "homeGap", n: gap };
  let streak = 0; // days in a row, still alive if the latest is today or yesterday
  if (latest !== undefined && gap <= 1) while (came.includes(latest - streak)) streak++;
  if (streak >= 3) return { line: "homeStreak", n: streak };
  const hour = today.getHours();
  if (hour >= 22 || hour < 4) return { line: "homeLate" };
  return { line: last || came.length ? "homeAgain" : "homeLine" };
}
