// Saves each workout, and says how today went against last time. Your browser makes up a random number for you; there's no account.
/** @typedef {{ counted: number, refused: number }} Result */

/** @param {Result} today @param {Result | null} last */
export function compare(today, last) {
  const now = `Today: ${today.counted} good squat${today.counted === 1 ? "" : "s"}${today.refused ? `, ${today.refused} refused` : ""}.`;
  if (!last) return `${now} That's your first one saved.`;
  const more = today.counted - last.counted;
  return `${now} Last time: ${last.counted}. ${more > 0 ? `That's ${more} more.` : more ? "You showed up again." : "Same again."}`;
}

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
/** Returns last time's result, or null if this is the first. Fails if it couldn't be saved. @param {Result & { workout: string, seconds: number }} result @returns {Promise<Result | null>} */
export async function save(result) {
  const user = me();
  if (!user) throw new Error("nowhere to keep it");
  const res = await send("POST", { user, exercise: "squat", ...result });
  if (!res.ok) throw new Error(`${res.status}`);
  return (await res.json()).last;
}
/** Deletes everything we saved about you. */
export async function forget() {
  const user = me(false);
  if (!user) return;
  if (!(await send("DELETE", { user })).ok) throw new Error("not deleted");
  localStorage.removeItem("ustad");
}
