// What this phone remembers: language, your trainer, the three answers, the last count, the plan, the days you came, what you did on each, the days you showed someone, and your name if you typed one.
// The exercise, the counts and who came in go to the server; your trainer and answers go along while you talk. Your name goes only to the board, and only if you join it. Storage can be blocked (private browsing); then it lasts as long as the page does.
import { cleanName } from "./name.js";
import { trainerOf } from "./trainers.js";
import { EXERCISES, RANGE, RETIRED, STEP, firstPlan } from "./exercises.js";
const KEY = "ustad.phone", MOST = 400; // days kept, and workouts in the log
/** @typedef {import("./exercises.js").Plan} Plan */
/** @typedef {{ counted: number, key?: string, hurt?: boolean }} Last */
/** One finished workout. `counted` is reps, or seconds held. */
/** @typedef {{ day: string, key: string, sets: number, counted: number, kilos: number }} Entry */
/** @typedef {{ lang?: string, met?: boolean, answers: Record<string, number>, last?: Last, plan: { key: string }, plans: Record<string, Plan>, days: string[], lifted: Record<string, number>, stars: string[], shared?: number, log: Entry[], board?: boolean, trainer?: string, name?: string }} Prefs */

const empty = () => ({ answers: {}, plan: { key: "squat" }, plans: {}, days: [], lifted: {}, stars: [], log: [] });
/** Whatever was saved, even by an older version, in the shape we use now. @param {any} saved @returns {Prefs} */
export function restore(saved) {
  const p = { ...empty(), ...(saved && typeof saved === "object" ? saved : {}) };
  for (const [k, v] of Object.entries(empty())) if (typeof p[k] !== "object" || !p[k] || Array.isArray(p[k]) !== Array.isArray(v)) p[k] = v;
  p.log = p.log.filter((/** @type {any} */ e) => e && typeof e.day === "string" && (Object.hasOwn(EXERCISES, e.key) || Object.hasOwn(RETIRED, e.key))); // what you did stays done
  if (Object.hasOwn(RETIRED, p.plan.key)) p.plan = { key: RETIRED[p.plan.key] };
  if (!Object.hasOwn(EXERCISES, p.plan.key)) p.plan = { key: "squat" };
  if (p.trainer !== undefined) p.trainer = trainerOf(p.trainer);
  const name = cleanName(p.name);
  if (name) p.name = name; else delete p.name;
  return p;
}

const read = () => {
  try { return JSON.parse(localStorage.getItem(KEY) ?? "{}"); } catch { return {}; }
};
export const prefs = restore(read());
export const keep = () => {
  try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch {}
};
export function wipe() {
  try { localStorage.removeItem(KEY); } catch {}
  for (const k of Object.keys(prefs)) delete prefs[/** @type {keyof Prefs} */ (k)];
  Object.assign(prefs, empty());
}

/** @param {keyof Plan} field @param {string} key @returns {number[]} */
const range = (field, key) => RANGE[field === "reps" && EXERCISES[key].holds ? "seconds" : field];
/** @param {number} n @param {number[]} range */
const within = (n, [low, high]) => Math.min(high, Math.max(low, n));
/** The plan for one exercise: what you chose, or where everyone starts. @param {string} key @param {Record<string, Partial<Plan>>} [plans] @returns {Plan} */
export function planOf(key, plans = prefs.plans) {
  const plan = firstPlan(key);
  for (const field of /** @type {(keyof Plan)[]} */ (["sets", "reps", "kilos"])) {
    const n = plans[key]?.[field];
    if (typeof n === "number" && Number.isFinite(n)) plan[field] = within(n, range(field, key));
  }
  return plan;
}
/** One tap on less or more. @param {string} key @param {Plan} plan @param {keyof Plan} field @param {number} by -1 or 1 @returns {Plan} */
export function stepPlan(key, plan, field, by) {
  const size = STEP[field === "reps" && EXERCISES[key].holds ? "seconds" : field];
  return { ...plan, [field]: within(plan[field] + by * size, range(field, key)) };
}

/** The day on this phone's own calendar, "YYYY-MM-DD". @param {Date} date */
export const dayOf = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
/** Days since you last came: 0 if you already came today, or never. @param {string[]} days @param {Date} today */
export function daysAway(days, today) {
  const latest = days.at(-1), now = dayOf(today);
  return latest && latest < now ? Math.round((Date.parse(now) - Date.parse(latest)) / 864e5) : 0;
}
/** Today counts, once. Newest last. @param {string[]} days @param {Date} today */
export const attend = (days, today) => [...days.filter((d) => d !== dayOf(today)), dayOf(today)].sort().slice(-MOST);
/** They shared: a star for today, only on this phone. Returns how many times they had shared before. @param {Date} today */
export function star(today) {
  const before = Number(prefs.shared) || 0;
  prefs.stars = attend(prefs.stars, today); prefs.shared = before + 1; keep();
  return before;
}
/** A finished workout goes in the log, only on this phone. Newest last. @param {Omit<Entry, "day">} done @param {Date} today */
export function record(done, today) {
  prefs.log = [...prefs.log, { day: dayOf(today), ...done }].slice(-MOST);
  keep();
}
/** One day added up. Reps and seconds are kept apart. @param {Entry[]} log @param {string} day */
export function sumsOf(log, day) {
  const mine = log.filter((e) => e.day === day), sum = (/** @type {boolean} */ holds) => mine.filter((e) => !!EXERCISES[e.key]?.holds === holds).reduce((n, e) => n + e.counted, 0);
  return { workouts: mine.length, reps: sum(false), seconds: sum(true) };
}
