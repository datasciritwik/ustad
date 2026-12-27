import { test } from "node:test";
import assert from "node:assert/strict";
import { LANGUAGES } from "./lines.js";
import { LANGS, WORDS, fill, pickLang, voiceOf, words } from "./words.js";

/** Every place a line can be, like "finish/more" or "replies/2". @returns {string[]} */
const places = (value, at = "") => (typeof value === "object" ? Object.entries(value).flatMap(([k, v]) => places(v, at ? `${at}/${k}` : k)) : [at]);

for (const lang of LANGS) test(`${lang} has exactly the lines English has`, () => assert.deepEqual(places(WORDS[lang]).sort(), places(WORDS.en).sort()));

for (const lang of LANGS) test(`${lang} has its own title and button`, () => {
  assert.ok(WORDS[lang]?.name, "name");
  assert.ok(WORDS[lang]?.title, "title");
  assert.ok(WORDS[lang]?.go, "button");
});

test("no line is empty, and places for numbers match", () => {
  for (const lang of LANGS) for (const place of places(WORDS[lang])) {
    const at = (tree) => place.split("/").reduce((o, k) => o[k], tree);
    const mine = at(WORDS[lang]);
    assert.ok(mine.trim(), `${lang} ${place}`);
    assert.deepEqual(mine.match(/\{\w+\}/g)?.sort(), at(WORDS.en).match(/\{\w+\}/g)?.sort(), `${lang} ${place}`);
  }
});

test("there is a voice for every language on screen", () => {
  for (const lang of LANGS) assert.ok(LANGUAGES[voiceOf(lang)], lang);
});

test("each language keeps the cues he speaks", () => {
  assert.equal(words("ta").up, LANGUAGES.ta.up);
  assert.equal(words("en").up, "Up!");
});

test("picks a language from the browser, or Hindi", () => {
  assert.equal(pickLang(["ta-IN", "en"]), "ta");
  assert.equal(pickLang([null, "en-GB"]), "en");
  assert.equal(pickLang(["or"]), "od");
  assert.equal(pickLang(["fr"]), "hi");
  assert.equal(fill("{n} of {m}", { n: 1, m: 3 }), "1 of 3");
});
