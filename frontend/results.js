// Saves each workout, and brings back the one before it. Your browser makes up a random number for you; there's no account.
/** @typedef {{ counted: number, refused: number }} Result  `counted` is reps, or seconds held */

const me = (make = true) => {
  try {
    const kept = localStorage.getItem("ustad");
    if (kept || !make) return kept;
    const id = crypto.randomUUID();
    localStorage.setItem("ustad", id);
    return id;
  } catch { return null; } // private browsing: he just won't remember
};
const send = (/** @type {string} */ method, /** @type {object} */ body) => fetch("/api/workouts", { method, body: JSON.stringify(body), keepalive: true, signal: AbortSignal.timeout(8000) });

export const remembered = () => !!me(false);
/**
 * Returns last time's result for this exercise (null if this is the first) and the most counted before this one. Fails if it couldn't be saved.
 * @param {Result & { workout: string, exercise: string, seconds: number }} result @returns {Promise<{ last: Result | null, best: number | null }>}
 */
export async function save(result) {
  const user = me();
  if (!user) throw new Error("nowhere to keep it");
  const res = await send("POST", { user, ...result });
  if (!res.ok) throw new Error(`${res.status}`);
  const { last = null, best = null } = await res.json();
  return { last, best };
}
/** Deletes everything we saved about you. */
export async function forget() {
  const user = me(false);
  if (!user) return;
  if (!(await send("DELETE", { user })).ok) throw new Error("not deleted");
  localStorage.removeItem("ustad");
}
