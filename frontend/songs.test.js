import assert from "node:assert/strict";
import test from "node:test";
import { SONGS, jukebox, shuffled } from "./songs.js";

const box = () => {
  /** @type {string[]} */ const did = [];
  /** @type {{ f: () => void, at: number }[]} */ let timers = [];
  let now = 0, stuck = false, gone = 0;
  const j = jukebox({ play: () => did.push("play"), pause: () => did.push("pause"), load: (s) => did.push(`load ${s.id}`), cue: (s) => did.push(`cue ${s.id}`) }, {
    songs: shuffled(SONGS, () => 0), stuck: (yes) => (stuck = yes), gone: () => gone++,
    later: (f, ms) => { const t = { f, at: now + ms }; timers.push(t); return t; }, cancel: (t) => { timers = timers.filter((x) => x !== t); },
  });
  const wait = (/** @type {number} */ ms) => { now += ms; for (const t of timers.filter((x) => x.at <= now)) { timers = timers.filter((x) => x !== t); t.f(); } };
  return { j, wait, last: () => did.at(-1), did, get stuck() { return stuck; }, get gone() { return gone; } };
};

test("every song once before any repeats", () => {
  const s = shuffled(), seen = new Set(SONGS.map(() => s.next().value.id));
  assert.equal(seen.size, SONGS.length);
  assert.ok(SONGS.every((x) => /^[\w-]{11}$/.test(x.id)));
});
test("nothing plays before a workout or after it", () => {
  const b = box();
  b.j.hold("him"); b.j.release("him"); b.wait(5000);
  assert.deepEqual(b.did, []);
  b.j.start(); b.j.state(1); b.j.stop(); b.j.state(0); b.wait(5000);
  assert.equal(b.did.filter((d) => d === "play").length, 1);
  assert.deepEqual(b.did.slice(-2), ["pause", `cue ${b.j.song.id}`], "the player and the title move on together");
});
test("quiet until everyone has finished talking, then it carries on", () => {
  const b = box(); b.j.start(); b.j.state(1);
  b.j.hold("you"); assert.equal(b.last(), "pause"); b.j.state(2);
  b.j.hold("him"); b.j.release("you"); b.wait(2000);
  assert.equal(b.last(), "pause", "he's still talking");
  b.j.release("him"); b.wait(100); assert.equal(b.last(), "pause");
  b.wait(500); assert.equal(b.last(), "play");
});
test("a shout holds it for as long as the shout lasts", () => {
  const b = box(); b.j.start(); b.j.state(1); b.j.hold("shout", 1500); b.j.state(2);
  b.wait(1400); assert.equal(b.last(), "pause"); b.wait(100); b.wait(500); assert.equal(b.last(), "play");
});
test("a song that starts late can't play over him", () => {
  const b = box(); b.j.start(); b.j.hold("him"); b.did.length = 0; b.j.state(1);
  assert.deepEqual(b.did, ["pause"]);
});
test("the next one starts by itself, but waits if he's talking", () => {
  const b = box(); b.j.start(); b.j.state(1); const first = b.j.song; b.j.state(0);
  assert.notEqual(b.j.song, first); assert.deepEqual(b.did.slice(-2), [`load ${b.j.song.id}`, "play"]);
  b.j.hold("him"); b.j.next(); assert.equal(b.last(), "pause");
});
test("if you pause it yourself, it waits for you", () => {
  const b = box(); b.j.start(); b.j.state(1); b.j.state(2);
  b.j.hold("him"); b.j.release("him"); b.wait(5000); assert.equal(b.did.filter((d) => d === "play").length, 1);
  b.j.state(1); b.j.hold("him"); b.j.state(2); b.j.release("him"); b.wait(500); assert.equal(b.last(), "play");
});
test("broken songs are skipped, but not for ever", () => {
  const b = box(); b.j.start(); for (let i = 0; i < 20; i++) b.j.broken();
  assert.equal(b.did.filter((d) => d.startsWith("load")).length, 4);
});
test("a player that loads after Start still plays", () => {
  const b = box(); b.j.ready(); assert.deepEqual(b.did, []); b.j.start(); b.did.length = 0; b.j.ready(); assert.deepEqual(b.did, ["play"]);
});
test("says so when the phone won't start it", () => {
  const b = box(); b.j.ready(); b.j.start(); b.wait(4000); assert.equal(b.stuck, true); assert.equal(b.gone, 0); b.j.state(1); assert.equal(b.stuck, false);
});
test("a browser YouTube refuses isn't offered song after song", () => {
  const b = box(); b.j.ready(); b.j.start(); b.j.broken(153); assert.equal(b.gone, 1); assert.ok(!b.did.some((d) => d.startsWith("load")));
  b.did.length = 0; b.wait(9000); b.j.stop(); b.j.start(); assert.equal(b.gone, 2); assert.ok(!b.did.includes("play"));
});
test("a blocked player says so, and a slow one still plays", () => {
  const b = box(); b.j.start(); b.wait(4000); assert.equal(b.gone, 1); assert.equal(b.stuck, false);
  b.did.length = 0; b.j.ready(); assert.deepEqual(b.did, ["play"]);
});
