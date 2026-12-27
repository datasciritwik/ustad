// What you can do here: the ten most common exercises for each kind of workout.
// `sees` means the camera counts it. For the rest he sets the pace, one rep every `beat` seconds, and takes your word for it.
// `kilos` is the starting weight, `holds` is timed in seconds, `figure` is the drawing in figure.js.
/** @typedef {{ mode: "gym" | "cali", figure: string, sees?: boolean, beat?: number, kilos?: number, holds?: boolean }} Exercise */
/** @type {Record<string, Exercise>} */
export const EXERCISES = {
  squat: { mode: "cali", figure: "air", sees: true },
  "push-up": { mode: "cali", figure: "push", beat: 3 },
  "pull-up": { mode: "cali", figure: "pullup", beat: 4 },
  dip: { mode: "cali", figure: "dip", beat: 3.5 },
  lunge: { mode: "cali", figure: "lunge", beat: 3.5 },
  plank: { mode: "cali", figure: "plank", holds: true },
  crunch: { mode: "cali", figure: "crunch", beat: 3 },
  "leg-raise": { mode: "cali", figure: "legraise", beat: 4 },
  climber: { mode: "cali", figure: "climb", beat: 1.5 },
  burpee: { mode: "cali", figure: "burpee", beat: 5 },
  "barbell-squat": { mode: "gym", figure: "squat", sees: true, kilos: 20 },
  deadlift: { mode: "gym", figure: "hinge", beat: 4.5, kilos: 20 },
  "bench-press": { mode: "gym", figure: "bench", beat: 4, kilos: 20 },
  "shoulder-press": { mode: "gym", figure: "press", beat: 4, kilos: 10 },
  row: { mode: "gym", figure: "row", beat: 4, kilos: 20 },
  pulldown: { mode: "gym", figure: "pulldown", beat: 4, kilos: 20 },
  "leg-press": { mode: "gym", figure: "legpress", beat: 4, kilos: 40 },
  curl: { mode: "gym", figure: "curl", beat: 3.5, kilos: 5 },
  pushdown: { mode: "gym", figure: "pushdown", beat: 3.5, kilos: 10 },
  "weighted-lunge": { mode: "gym", figure: "lunge", beat: 4, kilos: 5 },
};
/** @typedef {{ sets: number, reps: number, kilos: number }} Plan  `reps` is seconds for an exercise you hold. */
export const STEP = { sets: 1, reps: 1, seconds: 5, kilos: 2.5 };
export const RANGE = { sets: [1, 6], reps: [3, 30], seconds: [10, 180], kilos: [0, 300] };
/** @param {string} key @returns {Plan} */
export const firstPlan = (key) => ({ sets: 3, reps: EXERCISES[key].holds ? 20 : 8, kilos: EXERCISES[key].kilos ?? 0 });
