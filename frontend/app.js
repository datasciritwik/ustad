// The screens around the workout: which one shows, what each tap does, and how to go back. The workout is in workout.js.
import { forget } from "./results.js";
import { finishLine } from "./finish.js";
import { EXERCISES } from "./exercises.js";
import { keep, planOf, prefs, stepPlan, wipe } from "./prefs.js";
import { QUESTIONS, SCREENS } from "./screens.js";
import { card, saveFile, send } from "./share.js";
import { workouts } from "./workout.js";
import { fill, pickLang, words } from "./words.js";
const $ = (q) => document.querySelector(q), query = new URLSearchParams(location.search);
let lang = pickLang([query.get("lang"), prefs.lang, ...navigator.languages]);
const t = () => words(lang);
let screen = "", step = 0, mode = "", again = false, sure = false, talking = false, result = null, run = 0, blob = null;
/** What a screen was last drawn with, so going back draws it the same. */
const extras = {}, trail = [];

// Talking can be switched off on the server. Then he only counts and shouts, and we never ask for the microphone.
const canTalk = fetch("/api/ready").then((r) => r.json()).then(({ talk }) => { talking = talk; if (screen === "ready") show("ready"); return talk; }).catch(() => false);

/** Draws one of the screens around the workout, and puts focus on its heading. */
const show = (name, extra = extras[name] ?? {}) => {
  const fresh = name !== screen;
  screen = name; extras[name] = extra;
  if (name === "home" || name === "finish") trail.length = 0;
  const focused = document.activeElement?.closest?.("#screen [data-act]");
  const key = prefs.plan.key;
  const view = SCREENS[name]({ lang, step, mode: mode || EXERCISES[key].mode, answers: prefs.answers, last: prefs.last, talk: talking, sure, log: app.log.length, key, plan: planOf(key), days: prefs.days, today: new Date(), ...extra });
  const el = $("#screen");
  const top = el.scrollTop, inner = el.querySelector(".co")?.scrollTop ?? 0;
  el.innerHTML = view.html; el.className = `${view.colour}${view.faced ? " faced" : ""}`;
  el.hidden = false; $("#workout").classList.add("off"); $("#workout").inert = true;
  paint(el);
  if (fresh || (name === "question")) el.querySelector("h1").focus({ preventScroll: true });
  else if (focused) {
    const same = Object.entries(focused.dataset).map(([k, v]) => `[data-${k}="${v}"]`).join("");
    el.querySelector(same)?.focus({ preventScroll: true });
  }
  el.scrollTop = fresh ? 0 : top;
  if (!fresh && el.querySelector(".co")) el.querySelector(".co").scrollTop = inner;
};
/** Forward, remembering where we were. @param {() => void} [change] */
const go = (name, change, extra = {}) => {
  if (screen && screen !== "workout") trail.push({ name: screen, step, mode });
  change?.();
  show(name, extra);
};
const goBack = () => {
  const was = trail.pop();
  if (!was) return show(prefs.met ? "home" : "lang", {});
  ({ step, mode } = was);
  show(was.name);
};
/** The colour behind everything, for the phone's own bars too, and the language of the page. */
const paint = (el) => {
  const bg = getComputedStyle(el).getPropertyValue("--bg").trim();
  document.body.style.setProperty("--bg", bg); document.querySelector('meta[name="theme-color"]').content = bg;
  document.documentElement.lang = lang === "hi" ? "hi-Latn" : lang === "od" ? "or" : lang;
};

/** How today went. It shows at once, and again when we hear how last time went. */
const finished = (today) => {
  const w = t(), mine = ++run;
  result = today;
  const draw = (answer) => {
    const line = finishLine({ ...today, unsaved: answer.unsaved, last: answer.last, best: answer.best, kilos: today.plan.kilos });
    let note = "";
    if (today.hurt) note = ""; // after pain, no scores against each other
    else if (!(today.counted + today.refused)) note = w.nothing;
    else if (answer.unsaved) note = w.notSaved;
    else if (answer.last === null) note = w.vsFirst;
    else if (answer.last) {
      const d = today.counted - answer.last.counted;
      note = fill(d > 0 ? w.vsMore : d < 0 ? w.vsFewer : w.vsSame, { n: answer.last.counted, d: Math.abs(d) });
    }
    extras.finish = { line, note, counted: today.counted, refused: today.refused, sets: today.sets, early: today.early, key: today.key, plan: today.plan };
  };
  draw({});
  screen = "workout"; // so it arrives as a new screen
  show("finish");
  const heard = (answer) => { if (run !== mine) return; draw(answer); if (screen === "finish") show("finish"); };
  today.saving?.then(heard, () => heard({ unsaved: true }));
};

const app = workouts({
  lang: () => lang, mind: query.get("mind") ?? "", talk: canTalk, paint,
  done: finished,
  left: () => show("home", {}),
  problem: (kind) => { screen = "workout"; show("problem", { kind }); },
});

/** Call this inside a tap. */
const start = () => {
  // The workout comes on screen first, so the song's player is in view when it starts.
  $("#screen").hidden = true; $("#screen").innerHTML = ""; screen = "workout"; trail.length = 0; run++;
  app.dress();
  app.start(prefs.plan.key, planOf(prefs.plan.key));
};

const copy = async (button) => {
  await navigator.clipboard.writeText(app.report());
  button.textContent = t().copied;
  setTimeout(() => (button.textContent = t().copy), 1500);
};

/** The picture is made as the screen opens: sharing has to happen on the tap itself. */
const share = () => {
  go("share");
  blob = null;
  const buttons = () => document.querySelectorAll('#screen [data-act^="share-"]');
  for (const b of buttons()) b.disabled = true;
  const { key, counted, refused } = result;
  card({ lang, key, counted, refused, today: new Date() }).then(
    (made) => { blob = made; for (const b of buttons()) b.disabled = false; },
    () => status(t().shareFailed),
  );
};
const status = (text) => { if ($("#shared")) $("#shared").textContent = text; };

// What every tap on the other screens does.
const question = (n) => go("question", () => (step = n));
const met = () => { prefs.met = true; keep(); go("reply"); };
const ACTS = {
  pick: (b) => { lang = b.dataset.lang; prefs.lang = lang; keep(); show("lang"); },
  "lang-done": () => { prefs.lang = lang; keep(); if (prefs.met) show("home", {}); else question(0); },
  back: goBack,
  skip: () => (step < 2 ? question(step + 1) : met()),
  answer: (b) => { prefs.answers[QUESTIONS[step]] = Number(b.dataset.n); keep(); ACTS.skip(); },
  chalo: () => (again ? show("home", {}) : go("mode")),
  mode: (b) => go("pick", () => (mode = b.dataset.mode)),
  "mode-tab": (b) => { mode = b.dataset.mode; show("pick"); },
  exercise: (b) => { prefs.plan = { key: b.dataset.key }; keep(); go("plan"); },
  step: (b) => {
    const { key } = prefs.plan, field = /** @type {"sets" | "reps" | "kilos"} */ (b.dataset.field);
    prefs.plans[key] = stepPlan(key, planOf(key), field, Number(b.dataset.by)); keep(); show("plan");
  },
  // On the first visit the plan leads on to Start; later, back home.
  "plan-done": () => (trail.some((s) => s.name === "mode") ? go("ready") : show("home", {})),
  plan: () => go("plan"),
  change: () => go("pick", () => (mode = "")),
  home: () => { sure = false; again = false; show("home", {}); },
  ready: () => go("ready"),
  attendance: () => go("attendance"),
  settings: () => go("settings"),
  language: () => go("lang"),
  answers: () => { again = true; question(0); },
  privacy: () => go("privacy"),
  forget: async () => {
    if (!sure) { sure = true; return show("settings", {}); }
    sure = false;
    try { await forget(); } catch { return show("settings", { failed: true }); }
    wipe(); app.log.length = 0; again = false; result = null; mode = ""; trail.length = 0; lang = pickLang([query.get("lang"), ...navigator.languages]);
    show("lang", {});
  },
  start,
  copy,
  share,
  // Straight from the tap, with nothing awaited first.
  "share-send": () => blob && send(blob, t().cardText).catch(() => status(t().shareFailed)),
  "share-save": () => { if (blob) { saveFile(blob); status(t().shareSaved); } },
};
$("#screen").onclick = (e) => {
  const button = e.target.closest("[data-act]");
  if (!button) return;
  if (button.dataset.act !== "forget") sure = false;
  ACTS[button.dataset.act](button);
};
app.dress();
show(prefs.met ? "home" : "lang");
