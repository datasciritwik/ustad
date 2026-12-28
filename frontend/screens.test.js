import test from "node:test";
import assert from "node:assert/strict";
import { SCREENS } from "./screens.js";
import { EXERCISES, firstPlan } from "./exercises.js";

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
    assert.doesNotMatch(draw("plan", { key: "jumping-jack" }), /data-field="kilos"/);
  }],
  ["a stepper stops at its end", () => {
    const html = draw("plan", { plan: { sets: 6, reps: 3, kilos: 0 } });
    assert.match(html, /data-field="sets" data-by="1"[^>]*disabled/);
    assert.match(html, /data-field="reps" data-by="-1"[^>]*disabled/);
    assert.doesNotMatch(html, /data-field="sets" data-by="-1"[^>]*disabled/);
  }],
  ["home has its acts and no delete", () => assert.deepEqual(acts(draw("home")), ["attendance", "board", "change", "demo", "plan", "ready", "settings"])],
  ["every exercise asks for the camera, and says where the phone goes", () => {
    for (const key of Object.keys(EXERCISES)) assert.match(draw("ready", { key }), /Your video[^]*Phone<\/b><span>[^<]/, key);
    assert.match(draw("ready"), /sees your feet/);
    assert.match(draw("ready", { key: "push-up" }), /On its side[^]*whole body/);
    assert.match(draw("ready", { key: "shoulder-press" }), /Facing you/);
    assert.match(draw("ready", { key: "incline-push-up" }), /side on to it[^]*table, bench or chair/);
    assert.match(draw("ready", { key: "lateral-raise" }), /Facing you/);
    assert.match(draw("ready", { key: "plank" }), /only while you hold it/);
  }],
  ["four trainers to choose from, a name and a line each, yours pressed", () => {
    const html = draw("trainer", { who: "mummy" });
    assert.deepEqual([...html.matchAll(/data-who="(\w+)"/g)].map((m) => m[1]), ["ustad", "fauji", "mummy", "yaar"]);
    assert.match(html, /data-who="mummy"[^>]*aria-pressed="true"/);
    assert.equal(html.match(/aria-pressed="true"/g).length, 1);
    assert.equal(html.match(/<small>[^<]+<\/small>/g).length, 4);
  }],
  ["his face around the workout is the trainer you chose", () => {
    for (const name of ["home", "ready", "question", "reply"]) assert.notEqual(draw(name, { who: "yaar" }).replace(/face\d+/g, ""), draw(name).replace(/face\d+/g, ""), name);
  }],
  ["settings can delete", () => assert.deepEqual(acts(draw("settings")), ["answers", "back", "forget", "home", "language", "name", "privacy", "trainer"])],
  ["the month starts on Monday and counts its days", () => {
    const html = draw("attendance", { days: ["2026-12-31", "2027-01-04", "2027-01-20"] });
    assert.match(html, /2 days this month/);
    assert.equal(html.split('class="wd"')[7].match(/<span><\/span>/g).length, 4); // 1 January 2027 is a Friday
    assert.match(html, /class="day came now" data-act="day" data-day="2027-01-20" aria-label="20, Today, You came"/);
  }],
  ["share is offered, but never after pain or with nothing done", () => {
    assert.ok(acts(draw("finish", finish)).includes("share"));
    assert.ok(!acts(draw("finish", { ...finish, line: "hurt" })).includes("share"));
    assert.ok(!acts(draw("finish", { ...finish, line: "short", counted: 0 })).includes("share"));
  }],
  ["something to be proud of makes Share the second big button, otherwise a small link", () => {
    for (const head of ["record", "back", "streak", "first"]) assert.match(draw("finish", { ...finish, head }), /data-act="share">Show this off</, head);
    assert.match(draw("finish", { ...finish, head: "first" }), /class="go two" data-act="share"/);
    assert.match(draw("finish", { ...finish, head: "every" }), /class="q" data-act="share">Share</);
    assert.equal(draw("finish", { ...finish, head: "record" }).split('data-act="share"').length, 2);
    assert.ok(!acts(draw("finish", { ...finish, head: "record", line: "hurt" })).includes("share"));
  }],
  ["a red star on the day you shared, and only then a note about it", () => {
    const html = draw("attendance", { days: ["2027-01-04", "2027-01-20"], stars: ["2027-01-20"] });
    assert.match(html, /class="day came now star" data-act="day" data-day="2027-01-20" aria-label="20, Today, You came, You showed someone"/);
    assert.equal(html.match(/ star"/g).length, 1);
    assert.match(html, /A red star/);
    assert.doesNotMatch(draw("attendance", { days: ["2027-01-20"] }), / star"|A red star/);
  }],
  ["he says he's proud, with a different line next time", () => {
    assert.match(draw("proud", { n: 0 }), /Fine\. I’m proud\.[^]*Oh wait/);
    assert.match(draw("proud", { n: 1 }), /Now everyone knows[^]*Same time tomorrow/);
    assert.match(draw("proud", { n: 2 }), /My student![^]*sofa/);
    assert.deepEqual(acts(draw("proud")), ["home", "share-again"]);
  }],
  ["no video button where it can't be recorded", () => {
    assert.ok(acts(draw("share", { canFilm: true })).includes("share-video"));
    assert.ok(!acts(draw("share", { canFilm: false })).includes("share-video"));
  }],
  ["a hold finishes in seconds", () => assert.match(draw("finish", { ...finish, key: "plank" }), /24<\/b>seconds/)],
  ["no send button where files can't be shared", () => {
    assert.ok(acts(draw("share", { canShare: true })).includes("share-send"));
    assert.ok(!acts(draw("share", { canShare: false })).includes("share-send"));
  }],
];
for (const [name, run] of cases) test(name, run);
