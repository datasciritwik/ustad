// Picks the words for a language. Each language has its own file in words/. A missing line falls back to English.
import { LANGUAGES } from "./lines.js";
import { en } from "./words/en.js";
import { hi } from "./words/hi.js";
import { bn } from "./words/bn.js";
import { ta } from "./words/ta.js";
import { te } from "./words/te.js";
import { mr } from "./words/mr.js";
import { gu } from "./words/gu.js";
import { kn } from "./words/kn.js";
import { ml } from "./words/ml.js";
import { pa } from "./words/pa.js";
import { od } from "./words/od.js";

export const LANGS = ["hi", "en", "bn", "ta", "te", "mr", "gu", "kn", "ml", "pa", "od"];

/** What's written for each language. */
export const WORDS = /** @type {Record<string, Partial<typeof en>>} */ ({
  en, hi, bn, ta, te, mr, gu, kn, ml, pa, od,
});

/** The voice he shouts and talks in. English on screen uses the Hindi one. @param {string} lang */
export const voiceOf = (lang) => (lang === "en" ? "hi" : lang);

/** All the words for one language. @param {string} lang @returns {typeof en} */
export function words(lang) {
  const spoken = lang !== "en" && lang !== "hi" && Object.hasOwn(LANGUAGES, lang) ? LANGUAGES[lang] : null;
  const cues = spoken && { down: spoken.down, more: spoken.more, up: spoken.up, short: spoken.short, halfLine: spoken.half, idleLine: spoken.idle };
  return { ...en, ...cues, ...WORDS[lang] };
}

/** The first language we offer from a list like ["ta-IN", "en"], or Hindi. @param {readonly (string | null | undefined)[]} wanted */
export const pickLang = (wanted) => wanted.map((w) => (w ?? "").toLowerCase().split("-")[0].replace(/^or$/, "od")).find((c) => LANGS.includes(c)) ?? "hi";

/** Puts values into "{name}" places. @param {string} text @param {Record<string, string | number>} values */
export const fill = (text, values) => text.replace(/\{(\w+)\}/g, (_, k) => String(values[k]));
