import test from "node:test";
import assert from "node:assert/strict";
import { SCREENS } from "./screens.js";
import { firstPlan } from "./exercises.js";

const view = (more = {}) => ({ lang: "en", step: 0, answers: {}, days: [], today: new Date(2027, 0, 20, 12), key: "squat", plan: firstPlan(more.key ?? "squat"), ...more });
const draw = (name, more) => SCREENS[name](view(more)).html;
const acts = (html) => [...new Set([...html.matchAll(/data-act="([^"]+)"/g)].map((m) => m[1]))].sort();
const finish = { line: "more", counted: 24, refused: 0, sets: 3, note: "" };

const cases = [
  ["mode offers both kinds", () => assert.deepEqual([...draw("mode").matchAll(/data-mode="(\w+)"/g)].map((m) => m[1]), ["gym", "cali"])],
  ["pick shows the ten of one kind, the chosen one pressed", () => {
    const html = draw("pick", { mode: "gym", key: "curl" });
    assert.equal([...html.matchAll(/data-act="exercise"/g)].length, 10);
    assert.match(html, /data-key="curl" aria-pressed="true"/);
    assert.deepEqual(acts(html), ["back", "exercise", "mode-tab"]);
  }],
  ["kilos only in the gym", () => {
    assert.match(draw("plan", { key: "deadlift" }), /data-field="kilos"/);
    assert.doesNotMatch(draw("plan", { key: "dip" }), /data-field="kilos"/);
  }],
  ["a stepper stops at its end", () => {
    const html = draw("plan", { plan: { sets: 6, reps: 3, kilos: 0 } });
    assert.match(html, /data-field="sets" data-by="1"[^>]*disabled/);
    assert.match(html, /data-field="reps" data-by="-1"[^>]*disabled/);
    assert.doesNotMatch(html, /data-field="sets" data-by="-1"[^>]*disabled/);
  }],
  ["home has its acts and no delete", () => assert.deepEqual(acts(draw("home")), ["attendance", "change", "plan", "ready", "settings"])],
  ["home doesn't say a paced exercise was counted", () => {
    assert.match(draw("home", { last: { counted: 9, key: "squat" } }), /9 counted/);
    assert.doesNotMatch(draw("home", { last: { counted: 9, key: "push-up" } }), /9 counted/);
  }],
  ["no camera rows for a paced exercise", () => {
    assert.match(draw("ready"), /Your video/);
    assert.doesNotMatch(draw("ready", { key: "push-up" }), /Your video|sees your feet/);
  }],
  ["settings can delete", () => assert.deepEqual(acts(draw("settings")), ["answers", "back", "forget", "home", "language", "privacy"])],
  ["the month starts on Monday and counts its days", () => {
    const html = draw("attendance", { days: ["2026-12-31", "2027-01-04", "2027-01-20"] });
    assert.match(html, /2 days this month/);
    assert.equal(html.split('class="wd"')[7].match(/<span><\/span>/g).length, 4); // 1 January 2027 is a Friday
    assert.match(html, /class="day came now" role="img" aria-label="20, Today, You came"/);
  }],
  ["share is offered, but never after pain or with nothing done", () => {
    assert.ok(acts(draw("finish", finish)).includes("share"));
    assert.ok(!acts(draw("finish", { ...finish, line: "hurt" })).includes("share"));
    assert.ok(!acts(draw("finish", { ...finish, line: "short", counted: 0 })).includes("share"));
  }],
  ["a paced finish says he didn't see it", () => {
    assert.match(draw("finish", { ...finish, key: "push-up" }), /couldn’t see these/);
    assert.doesNotMatch(draw("finish", finish), /couldn’t see these/);
  }],
  ["no send button where files can't be shared", () => {
    assert.ok(acts(draw("share", { canShare: true })).includes("share-send"));
    assert.ok(!acts(draw("share", { canShare: false })).includes("share-send"));
  }],
];
for (const [name, run] of cases) test(name, run);
