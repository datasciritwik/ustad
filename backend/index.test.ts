import assert from "node:assert/strict";
import { statSync } from "node:fs";
import { test } from "node:test";
import { handle } from "./index.ts";
import { LANGUAGES, SPOKEN, pick } from "../frontend/lines.js";
import { hear, speak } from "./sarvam.ts";
import { HELP, LIVE_MINUTES, MY_MINUTES, Meter, URGENT } from "./talk.ts";

const KEY = "test-key";
const never: typeof fetch = async () => assert.fail("should not call Sarvam");
test("asks Bulbul for his voice, and says when it fails", async () => {
  const calls: RequestInit[] = [];
  const sound = await speak("उठो!", KEY, async (_url, init) => (calls.push(init!), Response.json({ audios: [btoa("sound")] })));
  assert.equal(new TextDecoder().decode(sound), "sound");
  assert.equal(new Headers(calls[0].headers).get("api-subscription-key"), KEY);
  assert.equal(JSON.parse(calls[0].body as string).model, "bulbul:v4-flash");
  await assert.rejects(speak("उठो!", KEY, async () => new Response("no", { status: 403 })), /403/);
});

test("ten languages, with every line written and recorded", () => {
  assert.equal(Object.keys(LANGUAGES).length, 10);
  for (const [code, lines] of Object.entries(LANGUAGES)) {
    for (const key of ["name", "half", "idle", "short", "down", "more", "up"] as const) assert.ok(lines[key], `${code} ${key}`);
    for (const name of SPOKEN) assert.ok(statSync(new URL(`../frontend/voice/${code}/${name}.mp3`, import.meta.url)).size > 5000, `${code} ${name}`);
  }
});

test("picks a language from the link or the browser, or Hindi", () => {
  assert.equal(pick(["ta", "en-IN"]), "ta");
  assert.equal(pick([null, "en-IN", "mr-IN"]), "mr");
  assert.equal(pick(["or-IN"]), "od");
  assert.equal(pick(["constructor", "en"]), "hi");
});

test("the live call is the only thing here that can spend credit", async () => {
  for (const path of ["/api/other", "/api/hear", "/api/talk", "/api/live"]) for (const method of ["GET", "POST"]) {
    const res = await handle(new Request(`http://localhost${path}`, { method, headers: { Origin: "http://localhost" } }), { SARVAM_API_KEY: KEY }, never);
    assert.equal(res.status, path === "/api/live" ? 426 : 404, `${method} ${path}`);
  }
});

test("without a key there's no talking, and it doesn't say why", async () => {
  const ready = async (env: object) => (await handle(new Request("http://localhost/api/ready"), env, never)).json();
  const METER = { idFromName: () => 1, get: () => ({ fetch: async () => new Response() }) };
  assert.deepEqual(await ready({ METER }), { talk: false });
  assert.deepEqual(await ready({ SARVAM_API_KEY: KEY }), { talk: false });
  assert.deepEqual(await ready({ SARVAM_API_KEY: KEY, METER }), { talk: true });
});

test("sends a clip to Saaras and returns only the words", async () => {
  const calls: RequestInit[] = [];
  const words = await hear(new Blob(["clip"]), KEY, async (_url, init) => (calls.push(init!), Response.json({ transcript: "gaana badlo", request_id: "x" })));
  assert.equal(words, "gaana badlo");
  assert.equal((calls[0].body as FormData).get("model"), "saaras:v4");
});



const meter = () => {
  const kept = new Map<string, any>(), m = new Meter({ storage: { get: async (k) => kept.get(k), put: async (k, v) => void kept.set(k, v) } });
  return { kept, ask: async (who: string) => (await m.fetch(`https://meter/live?who=${who}`)).status };
};
test("the day's minutes run out for everyone, and come back at midnight in India", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: Date.parse("2026-12-26T10:00:00Z") });
  const { ask } = meter();
  for (let i = 0; i < LIVE_MINUTES; i++) assert.equal(await ask(`p${i}`), 204);
  assert.equal(await ask("someone-new"), 429);
  t.mock.timers.setTime(Date.parse("2026-12-26T18:31:00Z")); // 12:01 am in India
  assert.equal(await ask("someone-new"), 204);
});
test("one person gets 15 minutes a day, and the rest is left for others", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: Date.parse("2026-12-26T10:00:00Z") });
  const { ask, kept } = meter();
  assert.equal(MY_MINUTES, 15);
  for (let i = 0; i < 15; i++) assert.equal(await ask("greedy"), 204);
  assert.equal(await ask("greedy"), 403);
  for (let i = 0; i < 45; i++) assert.equal(await ask(`p${i % 5}`), 204, "refusals cost nobody a minute");
  assert.equal(await ask("late"), 429);
  t.mock.timers.setTime(Date.parse("2026-12-26T18:31:00Z"));
  assert.equal(await ask("greedy"), 204);
  assert.deepEqual(kept.get("minutes").by, { greedy: 1 }, "yesterday's codes are gone");
});
test("carries on from a day counted before each person had a limit", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: Date.parse("2026-12-26T10:00:00Z") });
  const { ask, kept } = meter();
  kept.set("minutes", { day: "2026-12-26", used: 59 });
  assert.equal(await ask("a"), 204); assert.equal(await ask("b"), 429);
});

test("every language has its own emergency line", () => {
  assert.deepEqual(Object.keys(HELP).sort(), Object.keys(LANGUAGES).sort());
  for (const line of Object.values(HELP)) assert.match(line, /112/);
  for (const said of ["साँस नहीं आ रही", "Ustad, saans nahi aa rahi", "सीने में बहुत दर्द है", "I can't breathe", "மூச்சு விட முடியல"]) assert.match(said, URGENT);
  assert.doesNotMatch("घुटने में दर्द है", URGENT);
});
