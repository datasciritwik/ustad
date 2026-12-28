// The log on the phone, the streak, today's list and the board screen.
import { test } from "node:test";
import assert from "node:assert/strict";
import { bestOf, countedDays, streakOf } from "./greet.js";
import { prefs, record, restore, sumsOf, wipe } from "./prefs.js";
import { boardList, join, leave } from "./results.js";
import { SCREENS } from "./screens.js";

const kept = new Map();
Object.defineProperty(globalThis, "localStorage", { configurable: true, value: { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v), removeItem: (k) => kept.delete(k) } });
const today = new Date(2027, 0, 20, 9);
const did = (day, counted = 8, key = "squat", more = {}) => ({ day, key, sets: 1, counted, kilos: 0, ...more });
const streak = (days, log, when = today) => streakOf(countedDays(days, log), when);
const draw = (name, view) => SCREENS[name]({ lang: "en", today, ...view }).html;
const ada = { name: "Sleepy Samosa 42", streak: 5, days: 9 };
const ready = (more = {}) => draw("board", { state: "ready", rows: [{ ...ada, you: false }], ...more });

test("a finished workout is kept on the phone", () => {
  record({ key: "squat", sets: 2, counted: 16, kilos: 0 }, today);
  const saved = restore(JSON.parse(kept.get("ustad.phone")));
  assert.deepEqual(saved.log, [{ day: "2027-01-20", key: "squat", sets: 2, counted: 16, kilos: 0 }]);
});
test("the log keeps the newest 400", () => {
  prefs.log = Array.from({ length: 400 }, (_, i) => did("2026-01-01", i));
  record({ key: "curl", sets: 1, counted: 3, kilos: 0 }, today);
  assert.deepEqual([prefs.log.length, prefs.log[0].counted, prefs.log.at(-1)?.key], [400, 1, "curl"]);
});
test("deleting everything empties the log and forgets the board", () => {
  record({ key: "squat", sets: 1, counted: 3, kilos: 0 }, today);
  prefs.board = true;
  wipe();
  assert.deepEqual([prefs.log, prefs.board, kept.size], [[], undefined, 0]);
});
test("a broken log in storage is cleaned up", () => {
  assert.deepEqual(restore({ log: "lots" }).log, []);
  assert.deepEqual(restore({ log: [null, { day: "2027-01-01", key: "flying" }, did("2027-01-01")] }).log, [did("2027-01-01")]);
});

test("a streak runs over a month end and a year end", () => {
  assert.equal(streak(["2027-01-30", "2027-01-31", "2027-02-01"], [], new Date(2027, 1, 1)), 3);
  assert.equal(streak(["2026-12-31", "2027-01-01"], [], new Date(2027, 0, 1)), 2);
});
test("a streak lives until the end of the next day, no longer", () => {
  const days = ["2027-01-18", "2027-01-19"];
  assert.equal(streak(days, [], new Date(2027, 0, 20, 23, 59)), 2);
  assert.equal(streak(days, [], new Date(2027, 0, 21, 0, 1)), 0);
});
test("a day with nothing counted breaks the streak; days from before the log still count", () => {
  const days = ["2027-01-18", "2027-01-19", "2027-01-20"];
  assert.equal(streak(days, []), 3);
  assert.equal(streak(days, [did("2027-01-19", 0)]), 1);
  assert.equal(streak(days, [did("2027-01-19", 0), did("2027-01-19", 4)]), 3);
});
test("a workout saved after midnight counts for its day", () => assert.equal(streak(["2027-01-19"], [did("2027-01-20")]), 2));
test("best streak is the longest run, across gaps and month ends", () => {
  assert.equal(bestOf([]), 0);
  assert.equal(bestOf(["2026-11-29", "2026-11-30", "2026-12-01", "2026-12-02", "2026-12-05", "2026-12-06"]), 4);
  assert.equal(bestOf(["2027-01-01", "2027-01-03", "2027-01-04"]), 2);
});

test("today adds reps and seconds apart", () => {
  const log = [did("2027-01-20", 31), did("2027-01-20", 40, "plank"), did("2027-01-19", 99)];
  assert.deepEqual(sumsOf(log, "2027-01-20"), { workouts: 2, reps: 31, seconds: 40 });
});
test("home shows today's line, and the streak only from two days", () => {
  const log = [did("2027-01-20", 31), did("2027-01-20", 40, "plank")];
  const two = draw("home", { days: ["2027-01-19", "2027-01-20"], entries: log });
  assert.match(two, /class="li run" data-act="attendance"><b>2<\/b>[^]*days in a row[^]*Today: 2 workouts, 31 reps, 40 seconds/);
  assert.doesNotMatch(draw("home", { days: ["2027-01-20"], entries: log }), /<b>1<\/b>|days in a row/);
  assert.doesNotMatch(draw("home", { days: ["2027-01-18"] }), / run"|Today:/);
});
test("attendance starts with the streak and today's list; best stays when the streak is broken", () => {
  const log = [did("2027-01-20", 24, "deadlift", { sets: 3, kilos: 40 })];
  const html = draw("attendance", { days: ["2027-01-18", "2027-01-19", "2027-01-20"], entries: log });
  assert.match(html, /<b class="huge">3<\/b> <span>days in a row[^]*Best streak: 3[^]*<h2>Today<\/h2>[^]*Deadlift<\/b><span>3\ssets · 24\sreps · 40\skg/);
  const broken = draw("attendance", { days: ["2027-01-10", "2027-01-11"] });
  assert.match(broken, /<h1[^>]*>Attendance<\/h1><p>Best streak: 2<\/p>[^]*Nothing yet today/);
  assert.doesNotMatch(broken, /class="huge"/);
});
test("a tapped past day shows its list, or only that you came", () => {
  const days = ["2027-01-04", "2027-01-05"], entries = [did("2027-01-05", 12, "dip")];
  assert.match(draw("attendance", { days, entries, day: "2027-01-05" }), /<h2>5 January<\/h2>[^]*Old exercise[^]*1\sset · 12\sreps/);
  assert.match(draw("attendance", { days, entries, day: "2027-01-04" }), /<h2>4 January<\/h2><p class="para">You came/);
  assert.match(draw("attendance", { days, entries, day: "2027-01-05" }), /data-day="2027-01-05"[^>]*aria-pressed="true"/);
});

test("board: loading", () => assert.match(draw("board", {}), /Loading…/));
test("board: failed says so and offers another try", () => assert.match(draw("board", { state: "failed" }), /role="alert">That didn’t work[^]*data-act="board-retry">Try again/));
test("board: empty", () => assert.match(ready({ rows: [] }), /Nobody yet\. Be the first\.[^]*data-act="join"/));
test("board: not joined says what others will see, next to the button", () => {
  const html = ready();
  assert.match(html, /a made-up name, your streak and days trained\. Nothing else\.<\/p><button[^>]*data-act="join">Put me on the board/);
  assert.doesNotMatch(html, /data-act="(rename|leave)"|class="me"/);
});
test("board: joined shows your name, New name and Leave", () => {
  const html = ready({ rows: [{ ...ada, you: true }], you: { rank: 1, ...ada } });
  assert.match(html, /<li class="me">[^]*You’re <b dir="ltr">Sleepy Samosa 42<\/b>[^]*data-act="rename">New name[^]*data-act="leave">Leave the board/);
  assert.doesNotMatch(html, /data-act="join"|class="gap"/);
});
test("board: below the list, your row comes after it with your own rank", () => {
  const html = ready({ you: { rank: 73, name: "Brave Idli 7", streak: 1, days: 2 } });
  assert.match(html, /<\/ol><p class="gap"[^]*<ol class="honour mine"><li class="me"><span>73<\/span><b dir="ltr">Brave Idli 7/);
});
test("board: buttons wait while a tap is on its way, and say when it failed", () => {
  assert.match(ready({ busy: true }), /data-act="join" disabled/);
  assert.match(ready({ failed: true }), /role="alert">That didn’t work[^]*data-act="join">/);
});
test("a name is drawn as text, never as HTML", () => {
  const name = `<img src=x onerror="alert(1)">`, html = ready({ rows: [{ name, streak: 1, days: 1, you: false }], you: { rank: 60, name, streak: 1, days: 1 } });
  assert.doesNotMatch(html, /<img/);
  assert.equal(html.match(/&#60;img src=x/g)?.length, 3);
});

test("reading the board sends no id until you've joined", async () => {
  const sent = [];
  globalThis.fetch = async (path, { method, body }) => { sent.push([method, path, JSON.parse(String(body))]); return new Response("{}"); };
  kept.set("ustad", "11111111-1111-4111-8111-111111111111");
  await boardList(false);
  await boardList(undefined);
  await boardList(true);
  await join();
  await join({ rename: true });
  await join({ name: "Rahul" });
  await join({ name: "Rahul", rename: true });
  await leave();
  const user = kept.get("ustad");
  assert.deepEqual(sent, [["POST", "/api/board/list", {}], ["POST", "/api/board/list", {}], ["POST", "/api/board/list", { user }], ["POST", "/api/board", { user }], ["POST", "/api/board", { user, rename: true }], ["POST", "/api/board", { user, name: "Rahul" }], ["POST", "/api/board", { user, rename: true, name: "Rahul" }], ["DELETE", "/api/board", { user }]]);
});
test("a refused request fails", async () => {
  globalThis.fetch = async () => new Response("no", { status: 429 });
  await assert.rejects(join());
});
test("the privacy screen says what the board shows, in every language", async () => {
  const { LANGS, WORDS } = await import("./words.js");
  for (const lang of LANGS) assert.equal(WORDS[lang].privacyText?.length, 8, lang);
});
