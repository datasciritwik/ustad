import assert from "node:assert/strict";
import { test } from "node:test";
import { framing, stall } from "./frame.js";
import { NEEDS, VIEW } from "./reps.js";
import { LANGS, WORDS } from "./words.js";

// A stick person drawn by hand: heights in the picture, top is 0. No video, no real people.
function person({ x = 0.5, sh = 0.3, hip = 0.5, knee = 0.68, ankle = 0.86, hidden = [] } = {}) {
  const at = { 11: sh, 13: sh + 0.1, 15: sh + 0.2, 23: hip, 25: knee, 27: ankle };
  const body = Array.from({ length: 33 }, () => ({ x, y: sh, visibility: 0.95 }));
  for (const [i, y] of Object.entries(at)) for (const side of [0, 1]) body[+i + side] = { x: x + (side ? 0.05 : -0.05), y, visibility: 0.95 };
  for (const i of hidden) for (const side of [0, 1]) body[i + side].visibility = 0.2;
  return body;
}

test("all of you in the picture is ready", () => assert.equal(framing(person(), "squat"), "ok"));
test("nobody there", () => assert.equal(framing(undefined, "squat"), "nobody"));
test("too close, feet off the bottom: step back", () => assert.equal(framing(person({ sh: 0.34, hip: 0.66, knee: 0.9, ankle: 1.08, hidden: [27] }), "squat"), "back"));
test("far enough, camera aimed too high: tilt the screen down", () => assert.equal(framing(person({ sh: 0.45, hip: 0.66, knee: 0.86, ankle: 1.05 }), "squat"), "tilt"));
test("feet right at the bottom edge are not enough: they vanish on the way down", () => assert.notEqual(framing(person({ ankle: 0.97 }), "squat"), "ok"));
test("feet in the picture but not seen: show your feet", () => assert.equal(framing(person({ hidden: [27] }), "squat"), "feet"));
test("head out of the top, feet fine: tilt up", () => assert.equal(framing(person({ sh: -0.05, hip: 0.2, knee: 0.4, ankle: 0.6 }), "squat"), "up"));
test("off to one side: move to the middle", () => assert.equal(framing(person({ x: 1.05 }), "squat"), "middle"));
test("on the floor there's no stepping back or tilting, only moving the phone away", () => {
  for (const key of ["push-up", "plank", "crunch", "leg-raise"]) {
    assert.equal(framing(person(), key), "ok", key);
    assert.equal(framing(person({ sh: 0.6, hip: 0.62, knee: 1.1, ankle: 1.2, hidden: [13, 15, 25, 27] }), key), "far", key);
  }
});
test("every exercise can be framed", () => { for (const key of Object.keys(VIEW)) assert.ok(NEEDS[key] && framing(person(), key) === "ok", key); });

/** Runs a set for `ms` with no rep counted. */
function run(key, ms, at, { lost = false, progress = 0, go = "down" } = {}) {
  const s = stall(key, go), said = [];
  for (let t = 0; t <= ms; t += 100) said.push(s.see(at(t), t, { lost, progress }));
  return { s, said, last: said.at(-1) };
}
const bobbing = (/** @type {number} */ drop, more = {}) => (/** @type {number} */ t) => person({ ...more, sh: 0.3 + (drop * (t % 3000 < 1500 ? t % 3000 : 3000 - (t % 3000))) / 1500, hip: 0.5 + (drop * (t % 3000 < 1500 ? t % 3000 : 3000 - (t % 3000))) / 1500 });

test("standing about is left alone", () => assert.ok(run("squat", 15000, () => person()).said.every((w) => w === "")));
test("moving for a few seconds with nothing counted says why, not before", () => {
  const { said } = run("squat", 12000, bobbing(0.12), { progress: 0.5 });
  assert.ok(said.slice(0, 60).every((w) => w === ""), "too soon");
  assert.equal(said.at(-1), "lower");
});
test("feet lost on the way down, facing: turn a little sideways", () => assert.equal(run("squat", 9000, bobbing(0.12), { lost: true }).last, "angle"));
test("moving while the feet are off the bottom says which way to move", () => assert.equal(run("squat", 9000, bobbing(0.1, { knee: 0.9, ankle: 1.08 }), { lost: true }).last, "tilt"));
test("moving while too close says step back", () => assert.equal(run("squat", 9000, (t) => person({ sh: 0.15 + (t % 3000) / 20000, hip: 0.55 + (t % 3000) / 20000, knee: 0.9, ankle: 1.1 }), { lost: true }).last, "back"));
test("a raise that stops short is told to go higher", () => assert.equal(run("lateral-raise", 9000, bobbing(0.12), { progress: 0.5, go: "up" }).last, "higher"));
test("a rep starts the wait again", () => {
  const { s } = run("squat", 9000, bobbing(0.12), { progress: 0.5 });
  s.rep();
  assert.equal(s.see(person(), 9100, { lost: false, progress: 0 }), "");
});
test("one slow first squat after a long rest isn't told off halfway", () => {
  const at = (/** @type {number} */ t) => (t < 8000 ? person() : person({ sh: 0.3 + (t - 8000) / 10000, hip: 0.5 + (t - 8000) / 10000 }));
  assert.ok(run("squat", 9800, at, { progress: 0.6 }).said.every((w) => w === ""));
});
test("every language has the new words", () => {
  for (const lang of LANGS) for (const k of ["frameBack", "frameTilt", "frameUp", "frameMiddle", "frameFar", "frameReady", "whyAngle", "whyLower", "whyHigher"])
    assert.ok(WORDS[lang][k] && (lang === "en" || WORDS[lang][k] !== WORDS.en[k]), `${lang} ${k}`);
});
