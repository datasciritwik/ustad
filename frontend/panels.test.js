import { test } from "node:test";
import assert from "node:assert/strict";
import { panel } from "./panels.js";
import { words } from "./words.js";

const w = words("en"), view = { w, set: 2, sets: 3, left: 4 };
const has = (kind, calm) => panel(kind, { ...view, calm }).html;

test("each panel offers its own ways out", () => {
  for (const [kind, acts] of [["pause", ["resume", "hurts", "stop"]], ["quit", ["resume", "hurts", "end"]], ["hurt", ["end", "fine"]]])
    assert.deepEqual([...has(kind).matchAll(/data-act="(\w+)"/g)].map((m) => m[1]), acts);
});
test("after pain there are no jokes", () => {
  assert.ok(has("pause").includes(w.pauseTitle) && has("quit").includes(w.quitTitle));
  for (const kind of /** @type {const} */ (["pause", "quit", "hurt"])) for (const joke of [w.pauseTitle, w.quitTitle]) assert.ok(!has(kind, true).includes(joke), `${kind}: ${joke}`);
});
