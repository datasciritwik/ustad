// The rules for a name. The page and the server both use this, and the server never trusts the page.
const MOST = 20; // characters, as people see them
/** How many characters a person would count: "क्षि" is one. @param {string} text */
export function lengthOf(text) {
  if (typeof Intl.Segmenter === "function") return [...new Intl.Segmenter("en", { granularity: "grapheme" }).segment(text)].length;
  return [...text].filter((c) => !/[\p{M}\u200c\u200d]/u.test(c)).length; // older browsers: marks don't count by themselves
}

const LETTERS = /^[\p{L}\p{M}\p{Nd} '.\u200c\u200d-]+$/u;
/** Letters nobody can see, like the blank Hangul one. The two joiners are checked by themselves. */
const UNSEEN = /(?![\u200c\u200d])\p{Default_Ignorable_Code_Point}/u;
/** A joiner only shapes the letter before it in these scripts. Anywhere else it's just invisible. */
const INDIC = "[\\p{Script=Devanagari}\\p{Script=Bengali}\\p{Script=Gurmukhi}\\p{Script=Gujarati}\\p{Script=Oriya}\\p{Script=Tamil}\\p{Script=Telugu}\\p{Script=Kannada}\\p{Script=Malayalam}\\p{Script=Sinhala}]";
const STRAY = new RegExp(`(?<!${INDIC})[\\u200c\\u200d]`, "u");
/** A mark with no letter under it, or a tower of them. */
const LOOSE = /(?:^|[ '.-])\p{M}|\p{M}{5}/u;
/** The dot in "A.P.J. Kalam" is fine, the one in "ustad.com" isn't. */
const LINK = /(?:^|[ .])www\.|[\p{L}\p{Nd}]\.(?:com|in|net|org|io|co|app|dev|me|ai|xyz|info|biz|link|site|shop|online|store|live|club|top|vip|pro|page|tech|tv|ly|gg|to|cc|us|uk|ru|cn|भारत)(?![\p{L}\p{M}\p{Nd}])/iu;

/** The name as we keep it, or null if it can't be one. @param {unknown} text @returns {string | null} */
export function cleanName(text) {
  if (typeof text !== "string" || text.length > 300) return null;
  // Phones type curly apostrophes and long dashes by themselves.
  const name = text.normalize("NFKC").replace(/[\u2018\u2019]/g, "'").replace(/[\u2010-\u2015]/g, "-").replace(/[^\S\ufeff]+/g, " ").trim();
  if (name.length > 100 || !LETTERS.test(name) || !/\p{L}/u.test(name)) return null; // 100: one "character" can hide many letters
  if (UNSEEN.test(name) || STRAY.test(name) || LOOSE.test(name) || LINK.test(name)) return null;
  return lengthOf(name) <= MOST ? name : null;
}
