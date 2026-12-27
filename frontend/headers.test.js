import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { embed } from "./songs.js";

const read = (name) => readFileSync(new URL(name, import.meta.url), "utf8");
const headers = read("_headers"), rules = Object.fromEntries(/Content-Security-Policy: (.*)/.exec(headers)[1].split("; ").map((r) => [r.split(" ")[0], r.split(" ").slice(1)]));
/** Would the browser fetch this address under this rule? A rule ending in / covers everything below it. */
const allows = (rule, url) => rules[rule].some((from) => from === url || from === new URL(url).origin || (from.endsWith("/") && url.startsWith(from)));

test("the script inside the page is the one the headers allow", () => {
  const inside = [...read("index.html").matchAll(/<script>([\s\S]*?)<\/script>/g)];
  assert.equal(inside.length, 1);
  const hash = `'sha256-${createHash("sha256").update(inside[0][1]).digest("base64")}'`;
  assert.ok(rules["script-src"].includes(hash), `put ${hash} in _headers`);
});
test("everything the page loads from elsewhere is allowed", async () => {
  globalThis.location ??= /** @type {any} */ ({ origin: "https://u.test" });
  const pose = read("pose.js"), cdn = /CDN = "([^"]+)"/.exec(pose)[1], model = /MODEL = "([^"]+)"/.exec(pose)[1];
  assert.ok(allows("script-src", `${cdn}/vision_bundle.mjs`)); assert.ok(allows("script-src", `${cdn}/wasm/vision_wasm_internal.js`));
  assert.ok(allows("connect-src", `${cdn}/wasm/vision_wasm_internal.wasm`)); assert.ok(allows("connect-src", model));
  assert.ok(allows("script-src", /src: "(https:[^"]+)"/.exec(read("songs.js"))[1]));
  assert.ok(allows("frame-src", embed("x")));
  assert.ok(allows("style-src", "https://fonts.googleapis.com/css2"));
});
test("nothing else may run here, and no other site may put us in a frame", () => {
  for (const bad of ["*", "https:", "'unsafe-inline'", "'unsafe-eval'", "data:", "blob:"]) assert.ok(!rules["script-src"].includes(bad), bad);
  assert.deepEqual(rules["frame-ancestors"], ["'none'"]);
  assert.match(headers, /camera=\(self\), microphone=\(self\)/);
});
test("each header fits in the 2,000 letters Cloudflare allows", () => { for (const line of headers.split("\n")) assert.ok(line.length < 2000); });
