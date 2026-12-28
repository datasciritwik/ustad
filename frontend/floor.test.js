import { test } from "node:test";
import assert from "node:assert/strict";
import { face } from "./face.js";
import { DROPPED, comeBack, floor, inTurn, nameOf, shoutFile } from "./floor.js";
import { TRAINER_IDS } from "./trainers.js";
import { SONGS, jukebox, shuffled, songsOf } from "./songs.js";
import { restore } from "./prefs.js";

test("Ustad alone needs no name on screen; anyone else does, and Ustad after them", () => {
  const f = floor("ustad");
  assert.equal(f.named, false);
  assert.ok(f.take({ who: "fauji", why: "half" }));
  assert.deepEqual([f.who, f.main, f.named, f.others], ["fauji", "ustad", true, ["ustad", "mummy", "yaar"]]);
  f.take({ who: "ustad", why: "asked" });
  assert.equal(f.named, true);
  const twice = floor("ustad"); twice.take({ who: "yaar" }); twice.take({ who: "ustad" }); twice.take({ who: "ustad" });
  assert.equal(twice.named, true, "hearing it twice forgets nothing");
  assert.deepEqual(f.switches, [{ trainer: "fauji", reason: "half" }, { trainer: "ustad", reason: "asked" }]);
  assert.equal(floor("mummy").named, true);
});
test("nobody we don't know takes the floor", () => {
  const f = floor("yaar");
  assert.equal(f.take({ who: "toString" }), false);
  f.is("nobody");
  assert.deepEqual([f.who, f.switches.length, floor("??").who], ["yaar", 0, "ustad"]);
});
test("the server's memory of the floor wins, and isn't a new switch", () => {
  const f = floor("ustad");
  f.is("mummy");
  assert.deepEqual([f.who, f.switches.length, f.named], ["mummy", 0, true]);
});
test("at most twelve switches are kept to save", () => {
  const f = floor("ustad");
  for (let i = 0; i < 20; i++) f.take({ who: i % 2 ? "ustad" : "yaar", why: "asked" });
  assert.equal(f.switches.length, 12);
});
test("another trainer's shout never points at Ustad's file", () => {
  assert.equal(shoutFile("hi", "ustad", "short"), "/voice/hi/short.mp3");
  for (const who of TRAINER_IDS.slice(1)) assert.equal(shoutFile("ta", who, "short"), `/voice/ta/${who}/short.mp3`);
});
test("names: English letters for Hindi, their own script elsewhere", () => {
  assert.deepEqual([nameOf("yaar", "hi"), nameOf("yaar", "en"), nameOf("yaar", "ta"), nameOf("hasOwnProperty", "en")], ["Yaar", "Yaar", "மச்சி", "Ustad"]);
});

const call = (more) => comeBack({ reason: DROPPED, again: true, lasted: 60_000, tries: 0, ...more });
test("a dropped line is tried once by itself", () => {
  assert.equal(call({}), "now");
  assert.equal(call({ lasted: 3000 }), "now");
  assert.equal(call({ lasted: 3000, tries: 1 }), "", "not in a loop");
  assert.equal(call({ tries: 1 }), "now", "that one lasted, so this is a new drop");
});
test("hung up because you went quiet: he waits for a rep. Out of time: for good", () => {
  assert.equal(call({ reason: "You went quiet, so he hung up." }), "rep");
  assert.equal(call({ reason: "You went quiet, so he hung up.", lasted: 5000 }), "");
  assert.equal(call({ reason: "That's all the talking for now.", again: false }), "");
});

/** A clock we turn by hand. */
const clocked = (playing) => {
  let at = 0, id = 0; const jobs = new Map(), got = [];
  const clock = { now: () => at, later: (f, ms) => (jobs.set(++id, { f, due: at + ms }), id), cancel: (n) => jobs.delete(n) };
  const to = (ms) => { at = ms; for (const [n, j] of [...jobs].sort((a, b) => a[1].due - b[1].due || a[0] - b[0])) if (j.due <= at) { jobs.delete(n); j.f(); } };
  const sound = { until: playing };
  return { ...inTurn((m) => got.push(`${m.type}:${m.who ?? m.state ?? ""}`), () => Math.max(0, sound.until - at), clock), got, to, sound };
};
test("the new face waits until the voice before has finished", () => {
  const t = clocked(0);
  t.see({ type: "say", who: "ustad", text: "Fauji!" });
  t.sound.until = 1500;
  t.see({ type: "floor", who: "fauji" }); t.see({ type: "say", who: "fauji", text: "Down!" });
  t.see({ type: "state", state: "speaking" });
  assert.deepEqual(t.got, ["say:ustad", "state:speaking"]);
  t.to(1400); assert.equal(t.got.length, 2);
  t.to(1500); assert.deepEqual(t.got.slice(2), ["floor:fauji", "say:fauji"]);
});
test("four voices in a row each wait for their own turn", () => {
  const t = clocked(0);
  t.see({ type: "say", who: "ustad" }); t.sound.until = 1000;
  t.see({ type: "say", who: "fauji" }); t.sound.until = 2000;
  t.see({ type: "say", who: "mummy" });
  t.to(1000); assert.deepEqual(t.got, ["say:ustad", "say:fauji"]);
  t.to(2000); assert.deepEqual(t.got, ["say:ustad", "say:fauji", "say:mummy"]);
});
test("the server's memory doesn't give the next one away early", () => {
  const t = clocked(0);
  t.see({ type: "say", who: "ustad" }); t.sound.until = 1000;
  t.see({ type: "floor", who: "fauji" }); t.see({ type: "memory" });
  assert.deepEqual(t.got, ["say:ustad"]);
  t.to(1000); assert.deepEqual(t.got, ["say:ustad", "floor:fauji", "memory:"]);
  t.see({ type: "memory" }); assert.equal(t.got.length, 4);
});
test("pain passes at once, and what waited comes first and only once", () => {
  const t = clocked(0);
  t.see({ type: "say", who: "ustad" }); t.sound.until = 5000;
  t.see({ type: "floor", who: "yaar" });
  t.see({ type: "say", who: "yaar", kind: true });
  assert.deepEqual(t.got, ["say:ustad", "floor:yaar", "say:yaar"]);
  t.to(9000); assert.equal(t.got.length, 3);
});
test("cut short, nothing is left waiting", () => {
  const t = clocked(0);
  t.see({ type: "say", who: "ustad" }); t.sound.until = 5000;
  t.see({ type: "floor", who: "yaar" }); t.sound.until = 0; t.flush();
  t.see({ type: "say", who: "yaar" });
  assert.deepEqual(t.got, ["say:ustad", "floor:yaar", "say:yaar"]);
});
test("one speaker never waits", () => {
  const t = clocked(9000);
  t.see({ type: "say", who: "ustad" }); t.see({ type: "say", who: "ustad" }); t.see({ type: "say" });
  assert.equal(t.got.length, 3);
});

for (const who of TRAINER_IDS) test(`${who} has songs, all from our list`, () => {
  const mine = songsOf(who);
  assert.ok(mine.length >= 5 && mine.every((s) => SONGS.includes(s)));
  assert.equal(mine.length === SONGS.length, who === "ustad");
});
test("a new trainer's taste applies from the next workout's first song", () => {
  const cued = [], box = jukebox({ play() {}, pause() {}, load() {}, cue: (s) => cued.push(s) }, { songs: shuffled([SONGS[0]]) });
  box.taste(songsOf("mummy"));
  assert.ok(songsOf("mummy").includes(box.song));
  assert.deepEqual(cued, [box.song]);
  for (let i = 0; i < 10; i++) { box.next(); assert.ok(songsOf("mummy").includes(box.song)); }
});
test("four different faces, in every mood", () => {
  for (const mood of ["beaming", "glare", "shout", "calm", "proud", "doubt", "worry"]) assert.equal(new Set(TRAINER_IDS.map((who) => face(mood, who).replace(/face\d+/g, ""))).size, 4, mood);
  assert.equal(face("calm").replace(/face\d+/g, ""), face("calm", "ustad").replace(/face\d+/g, ""));
});
test("the trainer you chose is kept, and only if we know him", () => {
  assert.equal(restore({ trainer: "yaar" }).trainer, "yaar");
  assert.equal(restore({ trainer: "constructor" }).trainer, "ustad");
  assert.equal(restore({}).trainer, undefined);
});

test("a message that says where its voice starts waits for exactly that, however much sound is queued behind", () => {
  let at = 0; const got = [], jobs = [];
  const t = inTurn((m) => got.push(m.type), (m) => (m.at === undefined ? 9000 : m.at - at), { now: () => at, later: (f, ms) => jobs.push([at + ms, f]), cancel: () => {} });
  t.see({ type: "say", who: "ustad", at: 0 }); at = 1900; t.see({ type: "floor", who: "fauji", at: 2000 });
  assert.deepEqual([got, jobs[0][0]], [["say"], 2000]);
});
