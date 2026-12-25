import assert from "node:assert/strict";
import { test } from "node:test";
import { download } from "./pose.js";

/** A pretend server: each try sends some pieces, then finishes, hangs, crawls or fails. */
const server = (...tries) => {
  const get = async (_url, { signal }) => {
    const [pieces, end] = tries[Math.min(get.asked++, tries.length - 1)];
    return new Response(new ReadableStream({ start(c) {
      let drip;
      for (const p of pieces) c.enqueue(new TextEncoder().encode(p));
      if (end === "crawl") drip = setInterval(() => c.enqueue(new TextEncoder().encode("x")), 5);
      signal.addEventListener("abort", () => { clearInterval(drip); get.stopped++; if (end !== "done") c.error(new Error("stopped")); });
      if (end === "done") c.close();
    } }), { status: end === "broken" ? 500 : 200 });
  };
  return Object.assign(get, { asked: 0, stopped: 0 });
};
const fast = { every: 20, bytes: 10 };
for (const end of ["hang", "crawl"]) test(`a download that starts to ${end} loses to a fresh one`, async () => {
  const get = server([["mo"], end], [["mod", "el"], "done"]);
  assert.equal(await (await download("https://x.test/m", undefined, fast, get)).text(), "model");
  assert.equal(get.asked, 2);
  assert.equal(get.stopped, 2, "nothing left running");
});
test("a quick download is asked for once, and progress never goes back", async () => {
  const get = server([["mod", "el"], "done"]), seen = [];
  await download("https://x.test/m", (n) => seen.push(n), fast, get);
  assert.deepEqual([get.asked, seen], [1, [3, 5]]);
});
test("gives up after four failures, so the page can say so", async () => {
  const get = server([[], "broken"]);
  await assert.rejects(download("https://x.test/m", undefined, fast, get), /500/);
  assert.equal(get.asked, 4);
});
