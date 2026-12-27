// Which line he greets you with at home.

/** A local day as a number, so two days can be subtracted. @param {number} y @param {number} m @param {number} d */
const number = (y, m, d) => Date.UTC(y, m - 1, d) / 864e5;

/** "YYYY-MM-DD" as that number. @param {string} day */
const numberOf = (day) => number(...(/** @type {[number, number, number]} */ (day.split("-").map(Number))));

/** Days in a row, still alive if the latest is today or yesterday. @param {string[]} days @param {Date} today */
export function streakOf(days, today) {
  const came = days.map(numberOf), latest = came.at(-1);
  let streak = 0;
  if (latest !== undefined && number(today.getFullYear(), today.getMonth() + 1, today.getDate()) - latest <= 1) while (came.includes(latest - streak)) streak++;
  return streak;
}

/**
 * The days that keep a streak: you came, and at least one rep counted. Days from before the log still count.
 * @param {string[]} days @param {{ day: string, counted: number }[]} [log]
 */
export function countedDays(days, log = []) {
  const good = new Set(log.filter((e) => e.counted > 0).map((e) => e.day)), known = new Set(log.map((e) => e.day));
  return [...new Set([...days.filter((d) => !known.has(d) || good.has(d)), ...good])].sort();
}
/** The longest run of days there has been. @param {string[]} days Oldest first. */
export function bestOf(days) {
  let best = 0, run = 0, before = NaN;
  for (const day of days.map(numberOf)) {
    run = day - before === 1 ? run + 1 : 1;
    before = day; best = Math.max(best, run);
  }
  return best;
}

/**
 * `days` are the days you came ("YYYY-MM-DD", newest last), `today` is now.
 * Pain comes before everything. `n` goes into the line, where it has a number.
 * @param {{ last?: { hurt?: boolean } | null, days?: string[], today: Date }} known
 * @returns {{ line: "homePain" | "homeGap" | "homeLate" | "homeAgain" | "homeLine", n?: number }}
 */
export function homeLine({ last, days = [], today }) {
  if (last?.hurt) return { line: "homePain" };
  const came = days.map(numberOf);
  const now = number(today.getFullYear(), today.getMonth() + 1, today.getDate());
  const latest = came.at(-1), gap = latest === undefined ? 0 : now - latest;
  if (gap >= 3) return { line: "homeGap", n: gap };
  const hour = today.getHours();
  if (hour >= 22 || hour < 4) return { line: "homeLate" };
  return { line: last || came.length ? "homeAgain" : "homeLine" };
}
