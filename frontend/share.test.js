import test from "node:test";
import { LANGS } from "./words.js";
import assert from "node:assert/strict";
import { canSend, cardText, send, SITE } from "./share.js";

const today = new Date(2027, 0, 20);
const all = { number: "24", unit: "reps", exercise: "Bodyweight squat · 3 sets", refused: "3 not counted. He’s strict.", headline: "Every rep counted by Ustad.", stamp: "Passed by Ustad", date: "20 January", try: "Try him", app: "Ustad", site: SITE, record: false };
test("the card has numbers, the exercise, the sets and the day", () => {
  assert.deepEqual(cardText({ lang: "en", key: "squat", counted: 24, refused: 3, sets: 3, today }), all);
});
test("nothing about you goes on the card: no name, song, camera picture or kilos you didn't lift", () => {
  const extra = { name: "Asha", song: "Kesariya", video: "blob:camera", frame: "data:image/png;base64,AAAA", log: ["heard: hello"], kilos: 20 };
  const text = cardText({ lang: "en", key: "squat", counted: 24, refused: 3, sets: 3, today, ...extra });
  assert.deepEqual(text, all);
  assert.doesNotMatch(JSON.stringify(text), /Asha|Kesariya|blob:|data:|hello|20 kg/);
});
test("a held exercise is in seconds, gym kilos are shown, and no refusals are not mentioned", () => {
  assert.equal(cardText({ lang: "en", key: "plank", counted: 60, today }).unit, "seconds");
  assert.equal(cardText({ lang: "en", key: "plank", counted: 60, today }).refused, "");
  assert.equal(cardText({ lang: "en", key: "deadlift", counted: 8, kilos: 40, sets: 1, today }).exercise, "Deadlift · 40 kg · 1 set");
});
test("each headline has its words, and only a record makes the card rare", () => {
  const head = (h) => cardText({ lang: "en", key: "squat", counted: 9, head: h, days: 4, today });
  assert.deepEqual(["record", "back", "streak", "first", "every"].map((h) => head(h).headline), ["My best so far.", "I came back.", "4 days in a row.", "Day one. Done.", "Every rep counted by Ustad."]);
  assert.deepEqual(["record", "back", "streak", "first", "every"].map((h) => head(h).record), [true, false, false, false, false]);
});
test("the stamp passes you, or says you showed up", () => {
  assert.equal(cardText({ lang: "en", key: "squat", counted: 24, today }).stamp, "Passed by Ustad");
  assert.equal(cardText({ lang: "en", key: "squat", counted: 2, showed: true, today }).stamp, "Showed up");
});
test("a video is offered to other apps as a video file of its own type", async () => {
  let got;
  Object.defineProperty(globalThis.navigator, "canShare", { configurable: true, value: ({ files }) => (got = files[0]).type.startsWith("video/") });
  assert.equal(canSend("video/mp4"), true);
  assert.deepEqual([got.name, got.type], ["ustad.mp4", "video/mp4"]);
  assert.equal(canSend("video/webm"), true);
  assert.equal(got.name, "ustad.webm");
  assert.equal(canSend(), false);
  Object.defineProperty(globalThis.navigator, "share", { configurable: true, value: async ({ files }) => (got = files[0]) });
  await send(new Blob(["x"], { type: "video/mp4" }), "t");
  assert.deepEqual([got.name, got.type], ["ustad.mp4", "video/mp4"]);
});
test("closing the share menu is not an error, anything else is", async () => {
  const share = (error) => Object.defineProperty(globalThis.navigator, "share", { configurable: true, value: () => (error ? Promise.reject(error) : Promise.resolve()) });
  share();
  assert.equal(await send(new Blob(), "x"), true);
  share(Object.assign(new Error(), { name: "AbortError" }));
  assert.equal(await send(new Blob(), "x"), false);
  share(new Error("no"));
  await assert.rejects(send(new Blob(), "x"));
});
test("the date is in ordinary digits in every language", () => {
  for (const lang of LANGS) assert.match(cardText({ lang, key: "squat", counted: 9, today }).date, /(^|\D)20(\D|$)/, lang);
});
