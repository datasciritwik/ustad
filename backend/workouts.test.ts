import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import { workouts } from "./workouts.ts";
import { EXERCISES } from "../frontend/exercises.js";

// The real SQL and the real tables, on SQLite, which is what D1 is.
const base = () => {
  const db = new DatabaseSync(":memory:");
  db.exec("PRAGMA foreign_keys = ON"); db.exec(readFileSync(new URL("../migrations/0001_workouts.sql", import.meta.url), "utf8"));
  const prepare = (sql: string, values: any[] = []): any => ({ bind: (...v: any[]) => prepare(sql, v), first: async () => db.prepare(sql).get(...values) ?? null, run: () => db.prepare(sql).run(...values) });
  return { db, DB: { prepare, batch: async (all: any[]) => all.map((s) => s.run()) } };
};
const ME = "11111111-1111-4111-8111-111111111111", YOU = "22222222-2222-4222-8222-222222222222";
const id = (n: number) => `33333333-3333-4333-8333-${String(n).padStart(12, "0")}`;
const send = (env: any, body: unknown, { method = "POST", origin = "https://u.test", now = 1e12 } = {}) =>
  workouts(new Request("https://u.test/api/workouts", { method, headers: { Origin: origin }, body: typeof body === "string" ? body : JSON.stringify(body) }), new URL("https://u.test/api/workouts"), env, now);
const set = (user: string, n: number, counted: number, refused = 0) => ({ user, workout: id(n), exercise: "squat", seconds: 60, counted, refused });

test("remembers your last workout, and never someone else's", async () => {
  const env = base();
  assert.deepEqual(await (await send(env, set(ME, 1, 5, 2))).json(), { last: null, best: null });
  assert.deepEqual(await (await send(env, set(YOU, 2, 50), { now: 1e12 + 1e5 })).json(), { last: null, best: null });
  const { last } = await (await send(env, set(ME, 3, 8), { now: 1e12 + 2e5 })).json() as any;
  assert.equal(last.counted, 5); assert.equal(last.refused, 2);
  assert.equal(((await (await send(env, set(ME, 4, 1), { now: 1e12 + 3e5 })).json()) as any).last.counted, 8);
});
test("the same workout sent twice is saved once", async () => {
  const env = base();
  await send(env, set(ME, 1, 5)); assert.deepEqual(await (await send(env, set(ME, 1, 5))).json(), { last: null, best: null });
  assert.equal((env.db.prepare("SELECT count(*) n FROM workouts").get() as any).n, 1);
});
test("keeps a hash, not your phone's number", async () => {
  const env = base(); await send(env, set(ME, 1, 5));
  assert.ok(!JSON.stringify([env.db.prepare("SELECT * FROM users").all(), env.db.prepare("SELECT * FROM workouts").all()]).includes(ME));
});
test("delete forgets you, and only you", async () => {
  const env = base(); await send(env, set(ME, 1, 5)); await send(env, set(YOU, 2, 5));
  assert.equal((await send(env, { user: ME }, { method: "DELETE" })).status, 200);
  assert.equal((env.db.prepare("SELECT count(*) n FROM workouts").get() as any).n, 1);
  assert.equal((env.db.prepare("SELECT count(*) n FROM users").get() as any).n, 1);
});
test("refuses other sites, nonsense and empty workouts", async () => {
  const env = base();
  assert.equal((await send(env, set(ME, 1, 5), { origin: "https://evil.test" })).status, 403);
  for (const origin of ["null", "nonsense", "https://u.test.evil.test"]) assert.equal((await send(env, set(ME, 1, 5), { origin })).status, 403, origin);
  for (const bad of ["{", "x".repeat(600), "null", { ...set(ME, 1, 5), user: "me" }, { ...set(ME, 1, 5), workout: "1" }, { ...set(ME, 1, 5), workout: [id(1)] }, { ...set(ME, 1, 5), user: [ME] }, set(ME, 1, 0), set(ME, 1, -1, 3), set(ME, 1, 1.5), set(ME, 1, 9999), { ...set(ME, 1, 5), exercise: "flying" }]) assert.equal((await send(env, bad)).status, 400, JSON.stringify(bad));
  assert.equal((await send({}, set(ME, 1, 5))).status, 503);
  assert.equal((await send({ ...env, SAVE_LIMIT: { limit: async () => ({ success: false }) } }, set(ME, 1, 5))).status, 429);
  assert.equal((env.db.prepare("SELECT count(*) n FROM workouts").get() as any).n, 0);
});

test("saves any of the twenty exercises", async () => {
  const env = base();
  let n = 0;
  for (const exercise of Object.keys(EXERCISES)) assert.equal((await send(env, { ...set(ME, ++n, 5), exercise })).status, 200, exercise);
  assert.equal(n, 20);
});
test("answers your last and your best for that exercise, without this one", async () => {
  const env = base();
  const go = async (n: number, counted: number, exercise = "squat", user = ME) => (await send(env, { ...set(user, n, counted), exercise }, { now: 1e12 + n * 1e5 })).json() as any;
  await go(1, 12); await go(2, 7); await go(3, 90, "plank"); await go(4, 500, "squat", YOU);
  const now = await go(5, 30);
  assert.equal(now.last.counted, 7); assert.equal(now.best, 12);
  assert.equal((await go(5, 30)).best, 12, "sent twice");
  assert.equal((await go(6, 1, "curl")).best, null);
});
test("refuses keys and numbers that aren't real", async () => {
  const env = base();
  for (const exercise of ["__proto__", "constructor", "toString", ["squat"], 1, null, ""]) assert.equal((await send(env, { ...set(ME, 1, 5), exercise })).status, 400, JSON.stringify(exercise));
  for (const bad of [{ counted: "5" }, { counted: null }, { counted: 1e308 }, { refused: -1 }, { seconds: 1e9 }]) assert.equal((await send(env, { ...set(ME, 1, 5), ...bad })).status, 400, JSON.stringify(bad));
});
test("a huge message is dropped without reading it all", async () => {
  let read = 0;
  const body = new ReadableStream({ pull(c) { if (read++ < 10_000) c.enqueue(new Uint8Array(1000).fill(120)); else c.close(); } });
  const url = "https://u.test/api/workouts", req = new Request(url, { method: "POST", headers: { Origin: "https://u.test" }, body, duplex: "half" } as RequestInit);
  assert.equal((await workouts(req, new URL(url), base())).status, 400);
  assert.ok(read < 5, `${read} pieces read`);
});
