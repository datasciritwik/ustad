import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DEMO, STEP, demoBody, drawn } from "./demo.js";
import { framing } from "./frame.js";
import { repCounter } from "./reps.js";
import { session } from "./session.js";
import { SCREENS } from "./screens.js";

/** The whole demo through the real counter and the real set, at this many pictures a second. */
const watch = (step = STEP) => {
  const counter = repCounter(DEMO.key), sess = session(DEMO.plan), kinds = [];
  for (let ms = 0; ms < 60_000; ms += step) {
    const rep = counter.see(demoBody(ms), ms, 4 / 3);
    if (!rep) continue;
    kinds.push(rep.kind);
    if (sess.rep(rep.kind) === "done") return { kinds, ms, totals: sess.totals };
  }
  return { kinds, ms: Infinity, totals: sess.totals };
};

test("the real counter gives the demo five good squats and refuses the half one", () => {
  const { kinds, totals } = watch();
  assert.deepEqual(kinds, ["counted", "counted", "refused", "counted", "counted", "counted"]);
  assert.deepEqual(totals, { counted: 5, refused: 1, sets: 1, early: false });
});
test("the demo lasts 25 to 35 seconds", () => { const { ms } = watch(); assert.ok(ms > 25_000 && ms < 34_000, `${ms}`); });
test("a slower phone counts the same", () => assert.deepEqual(watch(66).totals, watch().totals));
test("the drawn person is always whole in the picture", () => {
  for (let ms = 0; ms < 32_000; ms += 100) assert.equal(framing(demoBody(ms), DEMO.key), "ok", `${ms} ms`);
});
test("the drawing is made of those joints", () => {
  assert.doesNotMatch(drawn(demoBody(0)), /NaN|undefined/);
  assert.notEqual(drawn(demoBody(0)), drawn(demoBody(4200)));
});
test("the demo's end screen offers nothing to share, save or compare", () => {
  const html = SCREENS.watched({ lang: "en", counted: 5, refused: 1 }).html;
  assert.deepEqual([...html.matchAll(/data-act="([^"]+)"/g)].map((m) => m[1]), ["ready", "demo", "home"]);
  assert.match(html, /Demo/); assert.match(html, /Nothing was saved/);
});

/** The page, as thin as it can be: every element takes anything and does nothing. */
function pretend() {
  const asked = { camera: 0, fetched: [], kept: [], sockets: 0 }, frames = [], found = new Map();
  const element = () => {
    const own = { textContent: "", innerHTML: "", className: "", hidden: false, dataset: {}, style: { setProperty() {} }, children: [], currentTime: 0, clientWidth: 300, scrollWidth: 100, classList: { add() {}, remove() {}, replace() {}, toggle() {}, contains: () => false } };
    return new Proxy(own, { get: (o, k) => (k in o ? o[k] : k === "querySelector" ? () => element() : k === "querySelectorAll" ? () => [] : k === "play" ? async () => {} : k === "then" ? undefined : () => {}) });
  };
  const $ = (q) => found.get(q) ?? found.set(q, element()).get(q);
  const node = () => ({ frequency: {}, gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect: (to) => to, start() {}, stop() {} });
  const world = {
    document: { querySelector: $, querySelectorAll: () => [], createElement: element, hidden: false, head: { append() {} } },
    matchMedia: () => ({ matches: false }), addEventListener() {}, location: { origin: "http://localhost", search: "" },
    getComputedStyle: () => ({ fontSize: "40px" }), requestAnimationFrame: (f) => frames.push(f),
    localStorage: { getItem: () => null, setItem: (...it) => asked.kept.push(it), removeItem() {} },
    navigator: { onLine: true, mediaDevices: { getUserMedia: async () => { asked.camera++; throw new Error("no camera"); } } },
    fetch: async (url, init) => { asked.fetched.push(`${init?.method ?? "GET"} ${url}`); throw new Error("offline"); },
    WebSocket: class { constructor() { asked.sockets++; } },
    AudioContext: class { state = "running"; currentTime = 0; destination = {}; createOscillator = node; createGain = node; async resume() {} async close() {} },
  };
  world.window = globalThis;
  for (const [name, value] of Object.entries(world)) Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
  return { asked, frames, $ };
}

test("on the real workout screen the demo counts, and asks for, sends and keeps nothing", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout", "setInterval"] });
  let now = 1000;
  t.mock.method(performance, "now", () => now);
  const { asked, frames, $ } = pretend();
  const { workouts } = await import("./workout.js");
  const { prefs } = await import("./prefs.js"), before = JSON.stringify(prefs);
  let ended;
  const app = workouts({ lang: () => "en", mind: "", talk: Promise.resolve(true), paint() {}, done: (r) => (ended = r), left: () => assert.fail("left"), problem: (kind) => assert.fail(kind) });
  asked.fetched.length = 0; // the body tracker, which loads with the page
  await app.start(DEMO.key, DEMO.plan, true);
  assert.match($("#say").textContent, /demo/i);
  const seen = new Set();
  for (; !ended && now < 60_000; ) {
    now += 16; t.mock.timers.tick(16);
    for (const f of frames.splice(0)) f(now);
    seen.add($("#say").textContent);
  }
  assert.equal(ended?.counted, 5); assert.equal(ended.refused, 1); assert.equal(ended.demo, true); assert.equal(ended.saving, null);
  assert.ok(seen.has("Not counted! That was half."), "he says the half one didn't count");
  assert.equal(asked.camera, 0, "camera or microphone"); assert.equal(asked.sockets, 0, "a call");
  assert.deepEqual(asked.fetched.filter((f) => !/^GET (\/voice\/|https:\/\/(cdn\.jsdelivr\.net|storage\.googleapis\.com)\/)/.test(f)), []);
  assert.deepEqual(asked.kept, [], "kept on the phone"); assert.equal(JSON.stringify(prefs), before);
});
