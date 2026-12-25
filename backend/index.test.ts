import assert from "node:assert/strict";
import { test } from "node:test";
import { handle } from "./index.ts";

const KEY = "test-key";
const ask = (path: string, get: typeof fetch, env = { SARVAM_API_KEY: KEY }, method = "GET") =>
  handle(new Request(`http://localhost${path}`, { method }), env, get);
const never: typeof fetch = async () => assert.fail("should not call Sarvam");
const good = (calls: RequestInit[]): typeof fetch => async (_url, init) => {
  calls.push(init!);
  return Response.json({ audios: [btoa("sound")] });
};

test("refuses unknown lines without calling Sarvam", async () => {
  for (const line of ["", "anything", "constructor", "__proto__"])
    assert.equal((await ask(`/api/say?line=${line}`, never)).status, 404);
});

test("refuses other methods and paths without calling Sarvam", async () => {
  assert.equal((await ask("/api/say?line=hello", never, undefined, "POST")).status, 405);
  assert.equal((await ask("/other", never)).status, 404);
});

test("says so when there is no key", async () => {
  assert.equal((await ask("/api/say?line=hello", never, { SARVAM_API_KEY: "" })).status, 503);
});

test("hides the reason when Sarvam fails, then recovers and pays only once", async () => {
  const bad: typeof fetch = async () => new Response(`rejected ${KEY}`, { status: 403 });
  const res = await ask("/api/say?line=hello", bad);
  assert.equal(res.status, 502);
  assert.ok(!(await res.text()).includes(KEY));

  const calls: RequestInit[] = [];
  for (let i = 0; i < 3; i++) {
    const ok = await ask("/api/say?line=hello", good(calls));
    assert.equal(ok.headers.get("Content-Type"), "audio/mpeg");
    assert.equal(await ok.text(), "sound");
  }
  assert.equal(calls.length, 1);
  assert.equal(new Headers(calls[0].headers).get("api-subscription-key"), KEY);
  assert.equal(JSON.parse(calls[0].body as string).model, "bulbul:v4-flash");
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
