// Saves each workout, brings back the one before it, and talks to the board. Your browser makes up a random number for you; there's no account.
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
/** This phone's random number, if it already has one. */
export const myNumber = () => me(false) ?? undefined;
/**
 * Returns last time's result for this exercise (null if this is the first) and the most counted before this one. Fails if it couldn't be saved.
 * @param {Result & { workout: string, exercise: string, seconds: number, switches?: { trainer: string, reason: string }[] }} result @returns {Promise<{ last: Result | null, best: number | null }>}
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

const boardAsk = async (/** @type {string} */ method, /** @type {string} */ path, /** @type {object} */ body) => {
  const res = await fetch(path, { method, body: JSON.stringify(body), signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(`${res.status}`);
  return res.json();
};
/** @typedef {{ name: string, streak: number, days: number }} Ranked */
/** The board. Your number goes along only if you've joined. @param {boolean} [joined] @returns {Promise<{ rows: (Ranked & { you: boolean })[], you: (Ranked & { rank: number }) | null }>} */
export function boardList(joined) {
  const user = joined ? me(false) : null;
  return boardAsk("POST", "/api/board/list", user ? { user } : {});
}
/**
 * Puts you on the board, or with `rename` changes your name there. Without a `name` you get a made-up one. Fails with "422" if the board won't show that name.
 * @param {{ name?: string, rename?: boolean }} [how] @returns {Promise<string | null>} the name everyone sees, or null if you aren't on the board
 */
export async function join({ name, rename } = {}) {
  const user = me();
  if (!user) throw new Error("nowhere to keep it");
  const got = await boardAsk("POST", "/api/board", { user, ...(rename && { rename }), ...(name && { name }) });
  return got.name ?? null;
}
export async function leave() {
  const user = me(false);
  if (user) await boardAsk("DELETE", "/api/board", { user });
}
