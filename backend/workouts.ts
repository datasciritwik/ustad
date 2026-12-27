import { EXERCISES } from "../frontend/exercises.js";
import { TRAINERS } from "../frontend/trainers.js";
import type { Past } from "./talk.ts";
// Remembers each workout, so today can be compared with last time. Counts only: nothing that says who you are.
export type Workout = { exercise: string; started_at: number; seconds: number; counted: number; refused: number };
type Statement = { bind(...values: unknown[]): Statement; first<T>(): Promise<T | null>; all<T>(): Promise<{ results: T[] }> };
export type Database = { prepare(sql: string): Statement; batch(statements: Statement[]): Promise<unknown> };
export type Limit = { limit(o: { key: string }): Promise<{ success: boolean }> };

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
export const isId = (id: unknown): id is string => typeof id === "string" && UUID.test(id);
const whole = (n: unknown, max: number): n is number => Number.isInteger(n) && (n as number) >= 0 && (n as number) <= max;
export const reply = (body: object, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

/** We keep a hash, so nobody who reads the database can pretend to be your phone. */
export const hash = async (id: string) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(id)))].map((b) => b.toString(16).padStart(2, "0")).join("");

/** Did our own page ask? Other sites can't use this server through someone's browser. */
export const ours = (req: Request, url: URL) => { const from = req.headers.get("Origin") ?? ""; return URL.canParse(from) && new URL(from).host === url.host; };

/** Who is asking, for limits only. A home gets a whole /64 of the newer addresses, so only that part counts, or one person could be thousands. */
export function address(req: Request): string {
  const ip = req.headers.get("CF-Connecting-IP") ?? "local";
  if (!ip.includes(":") || ip.includes(".")) return ip;
  const [head, tail] = ip.toLowerCase().split("::"), a = head ? head.split(":") : [], b = tail ? tail.split(":") : [];
  const all = tail === undefined ? a : [...a, ...Array(Math.max(0, 8 - a.length - b.length)).fill("0"), ...b];
  return all.slice(0, 4).map((part) => part.replace(/^0+(?=.)/, "")).join(":");
}

const LONGEST = 500; // letters in anything our page sends
/** Reads no more than it needs: a huge message is dropped, not held in memory. */
async function short(req: Request, most: number): Promise<string | null> {
  if (!req.body) return "";
  const parts: Uint8Array[] = [];
  let size = 0;
  for await (const part of req.body as unknown as AsyncIterable<Uint8Array>) {
    if ((size += part.length) > most) return null; // leaving the loop cancels the rest
    parts.push(part);
  }
  return new TextDecoder().decode(await new Blob(parts as BlobPart[]).arrayBuffer());
}

/** The checks every saving call goes through. Returns what was sent, or the answer that says no. */
export async function read(req: Request, url: URL, env: { DB?: Database; SAVE_LIMIT?: Limit }, most = LONGEST): Promise<any> {
  if (!ours(req, url)) return reply({ error: "Only from Ustad's own page" }, 403);
  if (!env.DB) return reply({ error: "Ustad isn't keeping results yet" }, 503);
  const limited = await env.SAVE_LIMIT?.limit({ key: address(req) });
  if (limited && !limited.success) return reply({ error: "Slow down. Try again in a minute." }, 429);

  try { return JSON.parse((await short(req, most)) ?? "null"); } catch { return null; }
}

const REASONS = ["half", "excuse", "low", "sad", "last", "asked", "record"], MOST = 12;
type Switch = { trainer: string; reason: string };
/** The first few switches a workout brings along, or null if they aren't ours. */
const switched = (all: unknown): Switch[] | null =>
  all === undefined ? [] : Array.isArray(all) && all.slice(0, MOST).every((s) => typeof s?.trainer === "string" && Object.hasOwn(TRAINERS, s.trainer) && REASONS.includes(s.reason)) ? all.slice(0, MOST) : null;

/** Before a call: how the last time went, the best, and how many days ago by the calendar in India. Nothing if this is the first. */
export async function before(DB: Database, id: unknown, exercise: string, now = Date.now()): Promise<Past | null> {
  if (typeof id !== "string" || !UUID.test(id)) return null;
  const user = await hash(id), day = (ms: number) => Math.floor((ms + 5.5 * 3600_000) / 864e5);
  const last = await DB.prepare("SELECT counted, started_at FROM workouts WHERE user_id = ? AND exercise = ? ORDER BY started_at DESC LIMIT 1").bind(user, exercise).first<Workout>();
  if (!last) return null;
  const top = await DB.prepare("SELECT max(counted) AS best FROM workouts WHERE user_id = ? AND exercise = ?").bind(user, exercise).first<{ best: number }>();
  return { last: last.counted, best: top?.best ?? last.counted, days: Math.max(0, day(now) - day(last.started_at)) };
}

/** POST saves a workout and returns the one before it and your best (`counted` is reps, or seconds held). DELETE forgets everything about you. */
export async function workouts(req: Request, url: URL, env: { DB?: Database; SAVE_LIMIT?: Limit }, now = Date.now()): Promise<Response> {
  if (req.method !== "POST" && req.method !== "DELETE") return reply({ error: "Not found" }, 404);
  const m = await read(req, url, env, 1500); // a workout may bring its switches
  if (m instanceof Response) return m;
  const DB = env.DB!;
  if (!isId(m?.user)) return reply({ error: "That doesn't look right" }, 400);
  const user = await hash(m.user);
  if (req.method === "DELETE") {
    await DB.batch([DB.prepare("DELETE FROM workouts WHERE user_id = ?").bind(user), DB.prepare("DELETE FROM users WHERE user_id = ?").bind(user)]);
    return reply({ deleted: true });
  }
  if (!isId(m.workout) || typeof m.exercise !== "string" || !Object.hasOwn(EXERCISES, m.exercise) || !whole(m.seconds, 6 * 3600) || !whole(m.counted, 5000) || !whole(m.refused, 5000) || !(m.counted + m.refused)) return reply({ error: "That doesn't look right" }, 400);
  const switches = switched(m.switches);
  if (!switches) return reply({ error: "That doesn't look right" }, 400);
  const started = now - m.seconds * 1000; // our clock, because phones can be wrong
  // Sent twice, on a bad connection? The second one changes nothing.
  await DB.batch([
    DB.prepare("INSERT OR IGNORE INTO users (user_id, created_at) VALUES (?, ?)").bind(user, now),
    DB.prepare("INSERT OR IGNORE INTO workouts (workout_id, user_id, exercise, started_at, seconds, counted, refused) VALUES (?, ?, ?, ?, ?, ?, ?)").bind(m.workout, user, m.exercise, started, m.seconds, m.counted, m.refused),
    ...switches.map((s, i) => DB.prepare("INSERT OR IGNORE INTO switches (switch_id, workout_id, trainer, reason) SELECT ?, workout_id, ?, ? FROM workouts WHERE workout_id = ? AND user_id = ?").bind(`${m.workout}:${i}`, s.trainer, s.reason, m.workout, user)),
  ]);
  const last = await DB.prepare("SELECT exercise, started_at, seconds, counted, refused FROM workouts WHERE user_id = ? AND exercise = ? AND workout_id <> ? ORDER BY started_at DESC LIMIT 1").bind(user, m.exercise, m.workout).first<Workout>();
  const top = await DB.prepare("SELECT max(counted) AS best FROM workouts WHERE user_id = ? AND exercise = ? AND workout_id <> ?").bind(user, m.exercise, m.workout).first<{ best: number | null }>();
  return reply({ last, best: top?.best ?? null });
}
