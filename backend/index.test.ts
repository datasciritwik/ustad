import assert from "node:assert/strict";
import { statSync } from "node:fs";
import { test } from "node:test";
import { handle } from "./index.ts";
import { LANGUAGES, SPOKEN, pick } from "../frontend/lines.js";
import { speak } from "./sarvam.ts";
import { HELP, LIVE_MINUTES, Meter, URGENT } from "./talk.ts";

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

test("refuses other paths and methods, and listens only when it has a key", async () => {
  assert.equal((await handle(new Request("http://localhost/api/other"), {}, never)).status, 404);
  assert.equal((await handle(new Request("http://localhost/api/hear"), {}, never)).status, 405);
  assert.equal((await send(never, { env: { SARVAM_API_KEY: "" } })).status, 503);
});

test("hides the reason when Saaras fails", async () => {
  const res = await send(async () => new Response(`rejected ${KEY}`, { status: 403 }));
  assert.equal(res.status, 502);
  assert.ok(!(await res.text()).includes(KEY));
});

const send = (get: typeof fetch, { body = "clip", type = "audio/webm;codecs=opus", origin = "http://localhost", env = {} as object } = {}) =>
  handle(new Request("http://localhost/api/hear", { method: "POST", body, headers: { "Content-Type": type, Origin: origin } }), { SARVAM_API_KEY: KEY, ...env }, get);

test("refuses clips from elsewhere, wrong types, empty, too long or too many, without calling Sarvam", async () => {
  assert.equal((await send(never, { origin: "https://other.example" })).status, 403);
  assert.equal((await send(never, { type: "text/plain" })).status, 415);
  assert.equal((await send(never, { body: "" })).status, 400);
  assert.equal((await send(never, { body: "x".repeat(400_001) })).status, 413);
  assert.equal((await send(never, { env: { HEAR_LIMIT: { limit: async () => ({ success: false }) } } })).status, 429);
});

test("sends a clip to Saaras and returns only the words", async () => {
  const calls: RequestInit[] = [];
  const res = await send(async (_url, init) => (calls.push(init!), Response.json({ transcript: "gaana badlo", request_id: "x" })));
  assert.deepEqual(await res.json(), { heard: "gaana badlo" });
  const form = calls[0].body as FormData;
  assert.equal(form.get("model"), "saaras:v4");
  assert.equal(await (form.get("file") as Blob).text(), "clip");
});



test("the day's minutes run out, and come back at midnight in India", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: Date.parse("2026-12-26T10:00:00Z") });
  const kept = new Map<string, any>();
  const m = new Meter({ storage: { get: async (k) => kept.get(k), put: async (k, v) => void kept.set(k, v) } });
  for (let i = 0; i < LIVE_MINUTES; i++) assert.equal((await m.fetch()).status, 204);
  assert.equal((await m.fetch()).status, 429);
  t.mock.timers.setTime(Date.parse("2026-12-26T18:31:00Z")); // 12:01 am in India
  assert.equal((await m.fetch()).status, 204);
});

test("every language has its own emergency line", () => {
  assert.deepEqual(Object.keys(HELP).sort(), Object.keys(LANGUAGES).sort());
  for (const line of Object.values(HELP)) assert.match(line, /112/);
  for (const said of ["साँस नहीं आ रही", "Ustad, saans nahi aa rahi", "सीने में बहुत दर्द है", "I can't breathe", "மூச்சு விட முடியல"]) assert.match(said, URGENT);
  assert.doesNotMatch("घुटने में दर्द है", URGENT);
});
