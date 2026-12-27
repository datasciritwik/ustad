import test from "node:test";
import assert from "node:assert/strict";
import { cardText, send, SITE } from "./share.js";

const today = new Date(2027, 0, 20);
test("the card has numbers, the exercise and the day, and nothing about you", () => {
  const text = cardText({ lang: "en", key: "squat", counted: 24, refused: 3, today });
  assert.deepEqual(text, { number: "24", line: "reps. No excuses.", exercise: "Bodyweight squat", refused: "3 not counted. He’s strict.", date: "20 January", try: "Try him", app: "Ustad", site: SITE });
});
test("a held exercise is in seconds, and no refusals are not mentioned", () => {
  const text = cardText({ lang: "en", key: "plank", counted: 60, today });
  assert.equal(text.line, "seconds. No excuses.");
  assert.equal(text.refused, "");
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
