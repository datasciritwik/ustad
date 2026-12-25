import assert from "node:assert/strict";
import { test } from "node:test";
import { download } from "./pose.js";

/** A pretend server: each try sends some pieces, then finishes, hangs or fails. */
const server = (...tries) => {
  const get = async (_url, { signal }) => {
    const [pieces, end] = tries[Math.min(get.asked++, tries.length - 1)];
    return new Response(new ReadableStream({ start(c) {
      for (const p of pieces) c.enqueue(new TextEncoder().encode(p));
      if (end === "done") c.close(); else signal.addEventListener("abort", () => c.error(new Error("stopped")));
    } }), { status: end === "broken" ? 500 : 200 });
  };
  get.asked = 0;
  return get;
};
test("a stuck download starts again, and the half file is thrown away", async () => {
  const get = server([["mo"], "hang"], [["mod", "el"], "done"]), seen = [];
  assert.equal(await (await download("https://x.test/m", (n) => seen.push(n), 20, get)).text(), "model");
  assert.equal(get.asked, 2);
  assert.deepEqual(seen, [2, 0, 3, 5]);
});
test("gives up after five tries, so the page can say so", async () => {
  for (const end of ["hang", "broken"]) { const get = server([[], end]); await assert.rejects(download("https://x.test/m", undefined, 5, get)); assert.equal(get.asked, 5); }
});
