// What you can do here: the ten most common exercises for each kind of workout.
// The camera counts every one of them: the rules are in reps.js.
// `kilos` is the starting weight, `holds` is timed in seconds, `figure` is the drawing in figure.js.
/** @typedef {{ mode: "gym" | "cali", figure: string, kilos?: number, holds?: boolean }} Exercise */
/** @type {Record<string, Exercise>} */
export const EXERCISES = {
  squat: { mode: "cali", figure: "air" },
  "push-up": { mode: "cali", figure: "push" },
  "pull-up": { mode: "cali", figure: "pullup" },
  "incline-push-up": { mode: "cali", figure: "incline" },
  lunge: { mode: "cali", figure: "lunge" },
  plank: { mode: "cali", figure: "plank", holds: true },
  crunch: { mode: "cali", figure: "crunch" },
  "leg-raise": { mode: "cali", figure: "legraise" },
  "jumping-jack": { mode: "cali", figure: "jack" },
  burpee: { mode: "cali", figure: "burpee" },
  "barbell-squat": { mode: "gym", figure: "squat", kilos: 20 },
  deadlift: { mode: "gym", figure: "hinge", kilos: 20 },
  "bench-press": { mode: "gym", figure: "bench", kilos: 20 },
  "shoulder-press": { mode: "gym", figure: "press", kilos: 10 },
  row: { mode: "gym", figure: "row", kilos: 20 },
  pulldown: { mode: "gym", figure: "pulldown", kilos: 20 },
  "leg-press": { mode: "gym", figure: "legpress", kilos: 40 },
  curl: { mode: "gym", figure: "curl", kilos: 5 },
  "lateral-raise": { mode: "gym", figure: "raise", kilos: 2.5 },
  "weighted-lunge": { mode: "gym", figure: "lunge", kilos: 5 },
};
/** No longer offered: the camera could not be proven on them. A phone may still have them in its plan or its log.
 * Each points at what its plan opens as now. @type {Record<string, string>} */
export const RETIRED = { dip: "incline-push-up", climber: "jumping-jack", pushdown: "lateral-raise" };
/** @typedef {{ sets: number, reps: number, kilos: number }} Plan  `reps` is seconds for an exercise you hold. */
export const STEP = { sets: 1, reps: 1, seconds: 5, kilos: 2.5 };
export const RANGE = { sets: [1, 6], reps: [3, 30], seconds: [10, 180], kilos: [0, 300] };
/** @param {string} key @returns {Plan} */
export const firstPlan = (key) => ({ sets: 3, reps: EXERCISES[key].holds ? 20 : 8, kilos: EXERCISES[key].kilos ?? 0 });
