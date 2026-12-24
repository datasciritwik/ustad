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
