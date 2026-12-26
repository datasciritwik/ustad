// What this phone remembers: language, the three answers and the last count. None of it goes to the server.
// Storage can be blocked (private browsing). Then it lasts as long as the page does.
const KEY = "ustad.phone";
/** @typedef {{ lang?: string, met?: boolean, answers: Record<string, number>, last?: { counted: number, hurt?: boolean } }} Prefs */

const read = () => {
  try { return JSON.parse(localStorage.getItem(KEY) ?? "{}"); } catch { return {}; }
};
export const prefs = /** @type {Prefs} */ ({ answers: {}, ...read() });
export const keep = () => {
  try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch {}
};
export function wipe() {
  try { localStorage.removeItem(KEY); } catch {}
  for (const k of Object.keys(prefs)) delete prefs[/** @type {keyof Prefs} */ (k)];
  prefs.answers = {};
}
