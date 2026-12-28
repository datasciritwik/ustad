import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import { board, FIRST, makeName, SECOND } from "./board.ts";
import { handle } from "./index.ts";
import { workouts } from "./workouts.ts";

// The real SQL and the real tables, on SQLite, which is what D1 is.
const base = () => {
  const db = new DatabaseSync(":memory:");
  db.exec("PRAGMA foreign_keys = ON"); // always on in D1
  for (const f of ["0001_workouts", "0002_board"]) db.exec(readFileSync(new URL(`../migrations/${f}.sql`, import.meta.url), "utf8"));
  const prepare = (sql: string, values: any[] = []): any => ({ bind: (...v: any[]) => prepare(sql, v), first: async () => db.prepare(sql).get(...values) ?? null, all: async () => ({ results: db.prepare(sql).all(...values) }), run: () => db.prepare(sql).run(...values) });
  return { db, DB: { prepare, batch: async (all: any[]) => all.map((s) => s.run()) } };
};
const who = (n: number) => `11111111-1111-4111-8111-${String(n).padStart(12, "0")}`;
const ME = who(1), YOU = who(2);
const hashed = (id: string) => createHash("sha256").update(id).digest("hex");
const at = (day: number, time = "12:00") => Date.parse(`2026-12-${String(day).padStart(2, "0")}T${time}:00+05:30`);
const NOW = at(20);

type Options = { method?: string; origin?: string; now?: number; path?: string; random?: () => number };
const send = (env: any, body: unknown, { method = "POST", origin = "https://u.test", now = NOW, path = "/api/board", random }: Options = {}) =>
  board(new Request(`https://u.test${path}`, { method, headers: { Origin: origin }, body: method === "GET" ? undefined : typeof body === "string" ? body : JSON.stringify(body) }), new URL(`https://u.test${path}`), env, now, random);
const join = async (env: any, user: string, o: Options = {}) => ((await (await send(env, { user }, o)).json()) as any).name as string;
const list = async (env: any, user?: string, now = NOW) => (await (await send(env, { user }, { path: "/api/board/list", now })).json()) as any;
let sets = 0;
const train = (env: any, user: string, when: number, counted = 5) => {
  env.db.prepare("INSERT OR IGNORE INTO users VALUES (?, 0)").run(hashed(user));
  env.db.prepare("INSERT INTO workouts VALUES (?, ?, 'squat', ?, 60, ?, 1)").run(String(++sets), hashed(user), when, counted);
};
const count = (env: any, table: string) => (env.db.prepare(`SELECT count(*) n FROM ${table}`).get() as any).n;
const mine = async (env: any, now = NOW) => { const { streak, days } = (await list(env, ME, now)).you; return [streak, days]; };

test("joining twice keeps the name, and renaming changes it", async () => {
  const env = base(), first = await join(env, ME);
  assert.match(first, /^[A-Za-z]+ [A-Za-z]+ [1-9][0-9]?$/);
  assert.equal(await join(env, ME, { now: NOW + 1000 }), first);
  const next = ((await (await send(env, { user: ME, rename: true }, { now: NOW + 2000 })).json()) as any).name;
  assert.notEqual(next, first);
  assert.equal(await join(env, ME), next);
  assert.equal(count(env, "board"), 1);
  assert.equal((env.db.prepare("SELECT joined_at FROM board").get() as any).joined_at, NOW, "renaming keeps your place");
});
test("a taken name is tried again, and gives up politely", async () => {
  const env = base(), zero = () => 0;
  const taken = await join(env, ME, { random: zero });
  let n = 0;
  const other = await join(env, YOU, { random: () => (n++ < 3 ? 0 : 0.5) });
  assert.ok(other && other !== taken);
  assert.equal((await send(env, { user: who(3) }, { random: zero })).status, 503);
  n = 0;
  const renamed = ((await (await send(env, { user: YOU, rename: true }, { random: () => (n++ < 3 ? 0 : 0.9) })).json()) as any).name;
  assert.ok(renamed !== taken && renamed !== other);
});
test("a new name is never the one you had", async () => {
  const env = base(), first = await join(env, ME, { random: () => 0 });
  let n = 0;
  const next = (await (await send(env, { user: ME, rename: true }, { random: () => (n++ < 3 ? 0 : 0.5) })).json()) as any;
  assert.ok(next.name && next.name !== first);
});
test("names come from forty kind words each, and a number from 1 to 99", () => {
  for (const words of [FIRST, SECOND]) { assert.equal(new Set(words).size, 40); for (const w of words) assert.match(w, /^[A-Za-z]+$/); }
  assert.equal(makeName(() => 0), `${FIRST[0]} ${SECOND[0]} 1`);
  assert.equal(makeName(() => 0.999999), `${FIRST[39]} ${SECOND[39]} 99`);
});

const say = async (env: any, body: object, o: Options = {}) => { const r = await send(env, body, o); return [r.status, ((await r.json()) as any).name]; };
test("you join under the name you typed, tidied by the server too", async () => {
  const env = base();
  assert.deepEqual(await say(env, { user: ME, name: "  Rahul   Ｋumar " }), [200, "Rahul Kumar"]);
  assert.equal((await list(env, YOU)).rows[0].name, "Rahul Kumar");
});
test("a taken name gets the next number, and your own never counts against you", async () => {
  const env = base();
  assert.deepEqual(await say(env, { user: who(1), name: "Rahul" }), [200, "Rahul"]);
  assert.deepEqual(await say(env, { user: who(2), name: "Rahul" }), [200, "Rahul 2"]);
  assert.deepEqual(await say(env, { user: who(3), name: "Rahul" }), [200, "Rahul 3"]);
  assert.deepEqual(await say(env, { user: who(4), name: "Rahul Kumar" }), [200, "Rahul Kumar"], "a longer name isn't the same name");
  assert.deepEqual(await say(env, { user: who(2), name: "Rahul" }), [200, "Rahul 2"], "sent twice, it stays");
  assert.deepEqual(await say(env, { user: who(1), name: "Rahul", rename: true }), [200, "Rahul"]);
  await send(env, { user: who(1) }, { method: "DELETE" });
  assert.deepEqual(await say(env, { user: who(2), name: "Rahul" }), [200, "Rahul 2"], "joining again changes nothing");
  assert.deepEqual(await say(env, { user: who(1), name: "Rahul" }), [200, "Rahul"]);
  await send(env, { user: who(2) }, { method: "DELETE" });
  assert.deepEqual(await say(env, { user: who(5), name: "Rahul" }), [200, "Rahul 2"], "a free number is used again");
  assert.deepEqual(await say(env, { user: who(6), name: "राहुल" }), [200, "राहुल"]);
  assert.deepEqual(await say(env, { user: who(7), name: "राहुल" }), [200, "राहुल 2"]);
});
test("someone takes the name while we look: you get the next one", async () => {
  const env = base(), batch = env.DB.batch;
  await join(env, YOU);
  let raced = false;
  env.DB.batch = async (all: any[]) => { if (!raced) { raced = true; env.db.prepare("UPDATE board SET name = 'Rahul'").run(); } return batch(all); };
  assert.deepEqual(await say(env, { user: ME, name: "Rahul" }), [200, "Rahul 2"]);
});
test("changing the name, and removing it for a made-up one", async () => {
  const env = base(); await join(env, ME);
  assert.deepEqual(await say(env, { user: ME, name: "Asha", rename: true }), [200, "Asha"]);
  const [status, made] = await say(env, { user: ME, rename: true });
  assert.equal(status, 200);
  assert.match(made, /^[A-Z][a-z]+ [A-Z][a-z]+ [1-9][0-9]?$/);
  assert.ok(!JSON.stringify(env.db.prepare("SELECT * FROM board").all()).includes("Asha"), "the typed name is gone");
});
test("a new name never puts you on the board", async () => {
  const env = base();
  for (const body of [{ user: ME, rename: true }, { user: ME, rename: true, name: "Asha" }]) assert.deepEqual(await say(env, body), [200, null]);
  assert.equal(count(env, "board"), 0); assert.equal(count(env, "users"), 0);
});
test("the server checks the name itself, and a refused one changes nothing", async () => {
  const env = base();
  assert.equal((await send(env, { user: ME, name: "gandu" })).status, 422);
  assert.equal(count(env, "board"), 0);
  const mine = await join(env, ME);
  for (const rename of [true, false]) {
    for (const name of ["<b>x</b>", "a@b", "evil.com", "\u202eRahul", "", "x".repeat(21), 5, null, ["Rahul"], {}]) assert.equal((await send(env, { user: ME, name, rename })).status, 400, JSON.stringify(name));
    for (const name of ["Ustad", "f.u.c.k", "चूतिया"]) {
      const r = await send(env, { user: ME, name, rename });
      assert.equal(r.status, 422, name);
      assert.deepEqual(await r.json(), { error: "Try another name" });
    }
  }
  assert.equal((await list(env, ME)).you.name, mine);
});
test("the longest name fits in what the server reads", async () => {
  const env = base(), name = "क्षि".repeat(20);
  assert.deepEqual(await say(env, { user: ME, name, rename: false }), [200, name]);
});
test("deleting everything deletes a typed name", async () => {
  const env = base(), url = new URL("https://u.test/api/workouts");
  await send(env, { user: ME, name: "Asha" });
  await workouts(new Request(url, { method: "DELETE", headers: { Origin: url.origin }, body: JSON.stringify({ user: ME }) }), url, env);
  assert.equal(count(env, "board"), 0);
});

test("days change at midnight in India", async () => {
  const env = base(); await join(env, ME);
  train(env, ME, at(19, "23:59")); train(env, ME, at(20, "00:01")); // the same day in London
  assert.deepEqual(await mine(env), [2, 2]);
});
test("two workouts in one day are one day", async () => {
  const env = base(); await join(env, ME);
  train(env, ME, at(20, "00:10")); train(env, ME, at(20, "23:50"));
  assert.deepEqual(await mine(env, at(20, "23:55")), [1, 1]);
});
test("a missed day ends the streak, but not the days trained", async () => {
  const env = base(); await join(env, ME);
  for (const d of [14, 15, 16, 17, 19, 20]) train(env, ME, at(d));
  assert.deepEqual(await mine(env), [2, 6]);
});
test("yesterday keeps the streak alive until midnight", async () => {
  const env = base(); await join(env, ME);
  train(env, ME, at(18)); train(env, ME, at(19));
  assert.deepEqual(await mine(env, at(20, "23:59")), [2, 2]);
  assert.deepEqual(await mine(env, at(21, "00:01")), [0, 2]);
});
test("workouts with nothing counted don't count", async () => {
  const env = base(); await join(env, ME);
  train(env, ME, at(18)); train(env, ME, at(19), 0); train(env, ME, at(20));
  assert.deepEqual(await mine(env), [1, 2]);
});

test("orders by streak, then days, then who joined first", async () => {
  const env = base();
  const names: string[] = [];
  for (const n of [1, 2, 3, 4, 5]) names[n] = await join(env, who(n), { now: NOW + (n === 4 ? -1000 : n * 1000) });
  train(env, who(2), at(20)); // streak 1, days 1
  train(env, who(3), at(19)); train(env, who(3), at(20)); // streak 2
  train(env, who(4), at(20)); // ties with 2, joined earlier
  train(env, who(5), at(10)); train(env, who(5), at(20)); // streak 1, days 2
  train(env, who(1), at(1)); train(env, who(1), at(2)); train(env, who(1), at(3)); // old streak is 0
  const { rows, you } = await list(env, who(2));
  assert.deepEqual(rows.map((r: any) => r.name), [3, 5, 4, 2, 1].map((n) => names[n]));
  assert.deepEqual(rows.map((r: any) => r.you), [false, false, false, true, false]);
  assert.deepEqual(rows[0], { name: names[3], streak: 2, days: 2, you: false });
  assert.deepEqual(you, { rank: 4, name: names[2], streak: 1, days: 1 });
});
test("sends fifty rows, and yours even when you are lower", async () => {
  const env = base();
  for (let n = 1; n <= 55; n++) await join(env, who(n), { now: NOW + n });
  const { rows, you } = await list(env, who(53));
  assert.equal(rows.length, 50);
  assert.ok(rows.every((r: any) => !r.you && r.name !== you.name));
  assert.equal(you.rank, 53);
  assert.equal((await list(env)).you, null);
});
test("shows nobody who hasn't joined", async () => {
  const env = base();
  train(env, YOU, at(20));
  assert.deepEqual(await list(env, YOU), { rows: [], you: null });
  await join(env, ME);
  const { rows, you } = await list(env, YOU);
  assert.equal(rows.length, 1); assert.equal(you, null);
});
test("no answer carries an id or its hash", async () => {
  const env = base();
  const answers = [await send(env, { user: ME }), await send(env, { user: ME, rename: true }), await send(env, { user: ME }, { path: "/api/board/list" }), await send(env, {}, { path: "/api/board/list" }), await send(env, { user: ME }, { method: "DELETE" })];
  for (const r of answers) {
    assert.equal(r.status, 200);
    assert.equal(r.headers.get("Cache-Control"), "no-store");
    const text = await r.text();
    assert.ok(!text.includes(ME) && !text.includes(hashed(ME)) && !text.includes("user"), text);
  }
});

test("leaving takes you off, and only you", async () => {
  const env = base(); await join(env, ME); const you = await join(env, YOU); train(env, ME, at(20));
  assert.equal((await send(env, { user: ME }, { method: "DELETE" })).status, 200);
  assert.deepEqual((await list(env, ME)).rows.map((r: any) => r.name), [you]);
  assert.equal(count(env, "workouts"), 1, "your results stay");
});
test("delete everything takes you off the board too", async () => {
  const env = base(); await join(env, ME); await join(env, YOU); train(env, ME, at(20));
  const url = new URL("https://u.test/api/workouts");
  const r = await workouts(new Request(url, { method: "DELETE", headers: { Origin: url.origin }, body: JSON.stringify({ user: ME }) }), url, env);
  assert.equal(r.status, 200);
  assert.equal(count(env, "board"), 1); assert.equal(count(env, "users"), 1);
});

test("refuses other sites, bad ids, wrong methods and long bodies", async () => {
  const env = base();
  for (const path of ["/api/board", "/api/board/list"]) {
    assert.equal((await send(env, { user: ME }, { path, origin: "https://evil.test" })).status, 403);
    for (const bad of ["{", "null", { user: "me" }, { user: 5 }, { user: null }, JSON.stringify({ user: ME, more: "x".repeat(500) })]) assert.equal((await send(env, bad, { path })).status, 400, path + JSON.stringify(bad));
    for (const method of ["GET", "PUT"]) assert.equal((await send(env, { user: ME }, { path, method })).status, 404);
    assert.equal((await send({}, { user: ME }, { path })).status, 503);
    assert.equal((await send({ ...env, SAVE_LIMIT: { limit: async () => ({ success: false }) } }, { user: ME }, { path })).status, 429);
  }
  assert.equal((await send(env, {})).status, 400, "joining needs an id");
  assert.equal((await send(env, {}, { method: "DELETE" })).status, 400);
  assert.equal((await send(env, { user: ME }, { path: "/api/board/list", method: "DELETE" })).status, 404);
  assert.equal(count(env, "board"), 0);
});
test("the worker sends both addresses to the board", async () => {
  for (const path of ["/api/board", "/api/board/list"]) assert.equal((await handle(new Request(`https://u.test${path}`, { method: "POST", headers: { Origin: "https://u.test" }, body: "{}" }), {})).status, 503);
});
test("workouts of exercises we no longer have still count for the board, and new ones are refused", async () => {
  const env = base(); await join(env, ME);
  for (const [i, old] of ["dip", "climber", "pushdown"].entries()) { train(env, ME, at(18 + i, "10:00")); env.db.prepare("UPDATE workouts SET exercise = ? WHERE workout_id = ?").run(old, String(sets)); }
  assert.deepEqual(await mine(env), [3, 3]);
  for (const exercise of ["dip", "climber", "pushdown"]) {
    const url = new URL("https://u.test/api/workouts"), body = JSON.stringify({ user: ME, workout: "33333333-3333-4333-8333-000000000001", exercise, seconds: 60, counted: 5, refused: 0 });
    assert.equal((await workouts(new Request(url, { method: "POST", headers: { Origin: "https://u.test" }, body }), url, env as any)).status, 400);
  }
});
