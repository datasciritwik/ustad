import { test } from "node:test";
import assert from "node:assert/strict";
import { finishLine } from "./finish.js";

const cases = [
  ["more than last time", { counted: 8, refused: 0, last: { counted: 5 } }, "more"],
  ["the same", { counted: 5, refused: 1, last: { counted: 5 } }, "same"],
  ["fewer", { counted: 4, refused: 0, last: { counted: 9 } }, "fewer"],
  ["very short", { counted: 2, refused: 0, last: { counted: 1 } }, "short"],
  ["nothing at all", { counted: 0, refused: 0 }, "short"],
  ["all refused", { counted: 0, refused: 4, last: null }, "refused"],
  ["first ever", { counted: 5, refused: 0, last: null }, "first"],
  ["stopped after pain, even with a record", { counted: 20, refused: 0, hurt: true, last: { counted: 1 } }, "hurt"],
  ["stopped after pain and not saved", { counted: 0, refused: 3, hurt: true, unsaved: true }, "hurt"],
  ["couldn't be saved", { counted: 6, refused: 0, unsaved: true }, "unsaved"],
  ["still asking", { counted: 6, refused: 0 }, "wait"],
];
for (const [name, workout, line] of cases) test(name, () => assert.equal(finishLine(workout), line));
