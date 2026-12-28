// The screens around the workout: which one shows, what each tap does, and how to go back. The workout is in workout.js.
import { boardList, forget, join, leave } from "./results.js";
import { finishLine, headlineOf, showedUp } from "./finish.js";
import { countedDays, streakOf } from "./greet.js";
import { DEMO } from "./demo.js";
import { EXERCISES } from "./exercises.js";
import { keep, planOf, prefs, star, stepPlan, wipe } from "./prefs.js";
import { cleanName } from "./name.js";
import { trainerOf } from "./trainers.js";
import { face } from "./face.js";
import { QUESTIONS, SCREENS, coloursOf } from "./screens.js";
import { loadCard, play } from "./card.js";
import { canSend, cardText, film, pictureOf, saveFile, send, videoType } from "./share.js";
import { chime, wake } from "./sounds.js";
import { workouts } from "./workout.js";
import { fill, pickLang, words } from "./words.js";
const $ = (q) => document.querySelector(q), query = new URLSearchParams(location.search);
let lang = pickLang([query.get("lang"), prefs.lang, ...navigator.languages]);
const t = () => words(lang);
let screen = "", step = 0, mode = "", again = false, sure = false, talking = false, result = null, run = 0, firstEver = false;
/** The share screen: the picture, the video, what's playing, and which visit this is. */
let blob = null, clip = null, playing = null, visit = 0, shape = "story";
/** What a screen was last drawn with, so going back draws it the same. */
const extras = {}, trail = [];

// Talking can be switched off on the server. Then he only counts and shouts, and we never ask for the microphone.
const canTalk = fetch("/api/ready").then((r) => r.json()).then(({ talk }) => { talking = talk; if (screen === "ready") show("ready"); return talk; }).catch(() => false);

/** Days in a row, as of now. */
const streak = () => streakOf(countedDays(prefs.days, prefs.log), new Date());

/** Draws one of the screens around the workout, and puts focus on its heading. */
const show = (name, extra = extras[name] ?? {}) => {
  const fresh = name !== screen;
  screen = name; extras[name] = extra;
  if (name !== "finish") app.hush();
  if (name !== "share") { visit++; playing?.stop(); playing = null; }
  if (name === "home" || name === "finish") trail.length = 0;
  const focused = document.activeElement?.closest?.("#screen [data-act]");
  const key = prefs.plan.key;
  const view = SCREENS[name]({ lang, step, mode: mode || EXERCISES[key].mode, answers: prefs.answers, last: prefs.last, talk: talking, sure, log: app.log.length, key, plan: planOf(key), days: prefs.days, entries: prefs.log, today: new Date(), stars: prefs.stars, shape, who: trainerOf(prefs.trainer), met: prefs.met, called: prefs.name, ...extra });
  const el = $("#screen");
  el.style.cssText = coloursOf(trainerOf(prefs.trainer));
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
    const head = headlineOf({ counted: today.counted, best: answer.best, kilos: today.plan.kilos, lastKilos: today.lastKilos, gap: today.gap, streak: streak(), first: firstEver });
    extras.finish = { line, head, note, counted: today.counted, refused: today.refused, sets: today.sets, early: today.early, key: today.key, plan: today.plan };
  };
  draw({});
  screen = "workout"; // so it arrives as a new screen
  show("finish");
  const heard = (answer) => { if (run !== mine) return; draw(answer); if (screen === "finish") show("finish"); };
  today.saving?.then(heard, () => heard({ unsaved: true }));
};

/** After the demo: what he counted, and nothing kept. If something hurt while they watched, he's as careful as ever. */
const watched = ({ counted, refused, hurt }) => {
  screen = "workout";
  if (hurt) show("finish", { line: "hurt", counted, refused, note: t().demoNote, key: DEMO.key, plan: DEMO.plan });
  else show("watched", { counted, refused });
};

const app = workouts({
  lang: () => lang, mind: query.get("mind") ?? "", talk: canTalk, paint,
  done: (today) => (today.demo ? watched(today) : finished(today)),
  left: () => show("home", {}),
  /** At the finish of a new record they each say a line: their face, their colour, their words. */
  cheer: (who, text) => {
    if (screen !== "finish" || !$("#cheer")) return;
    $("#cheer").textContent = text;
    $("#screen .fa").innerHTML = face("proud", who);
    $("#screen").style.cssText = coloursOf(who); paint($("#screen"));
  },
  problem: (kind) => { screen = "workout"; show("problem", { kind }); },
});

/** Call this inside a tap. @param {string} key @param {import("./exercises.js").Plan} plan @param {boolean} [demo] */
const begin = (key, plan, demo) => {
  // The workout comes on screen first, so the song's player is in view when it starts.
  $("#screen").hidden = true; $("#screen").innerHTML = ""; screen = "workout"; trail.length = 0; run++;
  firstEver = !prefs.last && !prefs.days.length;
  app.dress();
  app.start(key, plan, demo);
};
const start = () => begin(prefs.plan.key, planOf(prefs.plan.key));

const copy = async (button) => {
  await navigator.clipboard.writeText(app.report());
  button.textContent = t().copied;
  setTimeout(() => (button.textContent = t().copy), 1500);
};

const status = (text) => { if ($("#shared")) $("#shared").textContent = text; };
const ready = (yes) => { for (const b of document.querySelectorAll('#screen [data-act^="share-"]')) b.disabled = !yes; };
/** What goes on the card, from what we know now. */
const onCard = () => {
  const { key, counted, refused, sets, plan } = result;
  return cardText({ lang, key, counted, refused, sets, kilos: plan.kilos, head: extras.finish.head, days: streak(), showed: showedUp(result), today: new Date() });
};
/** Puts the card on screen, moving or still, and makes the picture: sharing has to happen on the tap itself. */
const drawCard = async (moving) => {
  const mine = ++visit;
  playing?.stop(); playing = null; blob = null;
  for (const b of document.querySelectorAll('#screen [data-act="share-send"], #screen [data-act="share-save"]')) b.disabled = true;
  try {
    const scene = await loadCard(onCard(), shape);
    if (mine !== visit) return;
    playing = play($("#card"), scene, moving && !matchMedia("(prefers-reduced-motion: reduce)").matches);
    const made = await pictureOf(scene);
    if (mine !== visit) return;
    blob = made; ready(true);
  } catch { if (mine === visit) status(t().shareFailed); }
};
const share = (again) => {
  wake(); // inside the tap, so the stamp can be heard
  if (again) show("share", {}); else go("share");
  clip = null; ready(false);
  // How last time went decides the headline: wait a moment for it, not for ever.
  const heard = Promise.race([result.saving, new Promise((done) => setTimeout(done, 2500))]).catch(() => {});
  const mine = visit;
  heard.then(() => { if (mine === visit) drawCard(true); });
};
/** The video is made only when asked for. Then the same button sends it. */
const makeFilm = async (button) => {
  wake();
  const mine = visit, type = videoType();
  button.disabled = true; button.textContent = t().filming;
  try {
    const made = await film(await loadCard(onCard(), "story"), type);
    if (screen !== "share" || !button.isConnected) return;
    clip = made;
    const sendable = canSend(made.type);
    button.dataset.act = sendable ? "share-film" : "share-keep";
    button.textContent = sendable ? t().filmSend : t().filmSave;
    button.classList.add("lit"); button.disabled = false;
  } catch {
    if (mine !== visit || !button.isConnected) return;
    button.textContent = t().film; button.disabled = false; status(t().shareFailed);
  }
};
/** They chose an app: he's proud, and today gets a star. Closing the menu does nothing. */
const sent = (yes) => {
  if (!yes || screen !== "share") return;
  const n = star(new Date());
  show("proud", { n });
  chime(); navigator.vibrate?.([40, 70, 90]);
};
const handOver = (file) => send(file, t().cardText).then(sent, () => status(t().shareFailed));

/** Which request for the board is the latest. */
let asking = 0;
const drawBoard = (/** @type {object} */ state) => {
  if (screen !== "board") return;
  show("board", state);
  // Your row, wherever it is in the list.
  const list = $("#screen .honour:not(.mine)"), row = list?.querySelector(".me");
  if (row) list.scrollTop += row.getBoundingClientRect().top - list.getBoundingClientRect().top - (list.clientHeight - row.clientHeight) / 2;
  if (document.activeElement === document.body) $("#screen h1").focus({ preventScroll: true });
};
const loadBoard = async () => {
  const mine = ++asking;
  try {
    const got = await boardList(prefs.board);
    if (mine !== asking) return;
    if (prefs.board && !got.you) { prefs.board = false; keep(); }
    drawBoard({ state: "ready", ...got });
  } catch { if (mine === asking) drawBoard({ state: "failed" }); }
};
/** Joining, renaming or leaving, then the board again. */
const onBoard = async (/** @type {() => Promise<void>} */ change) => {
  if (extras.board.busy) return;
  drawBoard({ ...extras.board, busy: true, failed: false });
  try { await change(); } catch (e) { return drawBoard({ ...extras.board, busy: false, failed: refused(e) ? "name" : true }); }
  await loadBoard();
};
/** The board answered, and it won't show this name. */
const refused = (/** @type {any} */ e) => ["400", "422"].includes(e?.message);

/** Which change of name is the latest. */
let naming = 0;
/** Saves your name, or removes it. On the board, the board changes first: if that fails nothing changes here either, so the two never disagree without you knowing. */
const rename = async (/** @type {string | undefined} */ name, /** @type {string} */ typed) => {
  if (extras.name.busy) return;
  const mine = ++naming, say = (/** @type {string} */ said) => { if (mine !== naming) return; extras.name = { typed, said }; if (screen === "name") { show("name"); $("#named").focus(); } };
  if (prefs.board) {
    show("name", { typed, busy: true });
    try { if (!(await join({ name, rename: true }))) prefs.board = false; } catch (e) { return say(refused(e) ? "nameTry" : "nameFailed"); }
    if (mine !== naming) return; // everything was deleted meanwhile, or there's a newer name
  }
  if (name) prefs.name = name; else delete prefs.name;
  keep(); extras.name = {};
  if (screen === "settings" || screen === "home") show(screen);
  if (screen !== "name") return;
  goBack();
  if (screen === "board") { drawBoard({ state: "loading" }); loadBoard(); }
};

// What every tap on the other screens does.
const question = (n) => go("question", () => (step = n));
const met = () => { prefs.met = true; keep(); go("reply"); };
const ACTS = {
  pick: (b) => { lang = b.dataset.lang; prefs.lang = lang; keep(); show("lang"); },
  "lang-done": () => { prefs.lang = lang; keep(); if (prefs.met) show("home", {}); else go("trainer"); },
  trainer: () => go("trainer"),
  "trainer-pick": (b) => { prefs.trainer = trainerOf(b.dataset.who); keep(); show("trainer"); },
  "trainer-done": () => (prefs.met ? goBack() : question(0)),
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
  day: (b) => show("attendance", { day: b.dataset.day }),
  board: () => { go("board", undefined, { state: "loading" }); loadBoard(); },
  "board-retry": () => { drawBoard({ state: "loading" }); loadBoard(); },
  // Joining is remembered before asking: if the answer gets lost, the next look finds out.
  join: () => { prefs.board = true; keep(); onBoard(() => join({ name: prefs.name })); },
  rename: () => onBoard(() => join({ rename: true })),
  leave: () => onBoard(async () => { await leave(); prefs.board = false; keep(); }),
  settings: () => go("settings"),
  name: () => go("name"),
  "name-save": () => {
    const typed = $("#named").value, name = cleanName(typed);
    if (name) return rename(name, typed);
    show("name", { typed, said: "nameBad" }); $("#named").focus();
  },
  "name-remove": () => rename(undefined, prefs.name ?? ""),
  language: () => go("lang"),
  answers: () => { again = true; question(0); },
  privacy: () => go("privacy"),
  forget: async () => {
    if (!sure) { sure = true; return show("settings", {}); }
    sure = false; naming++;
    try { await forget(); } catch { return show("settings", { failed: true }); }
    wipe(); app.log.length = 0; again = false; result = null; mode = ""; trail.length = 0; lang = pickLang([query.get("lang"), ...navigator.languages]);
    show("lang", {});
  },
  start,
  demo: () => begin(DEMO.key, DEMO.plan, true),
  copy,
  share: () => share(),
  "share-again": () => share(true),
  shape: (b) => {
    shape = b.dataset.shape;
    for (const pill of document.querySelectorAll('#screen [data-act="shape"]')) pill.setAttribute("aria-pressed", String(pill === b));
    drawCard(false);
  },
  // Straight from the tap, with nothing awaited first.
  "share-send": () => blob && handOver(blob),
  "share-save": () => { if (blob) { saveFile(blob); status(t().shareSaved); } },
  "share-video": makeFilm,
  "share-film": () => clip && handOver(clip),
  "share-keep": () => { if (clip) { saveFile(clip); status(t().shareSaved); } },
};
$("#screen").onclick = (e) => {
  const button = e.target.closest("[data-act]");
  if (!button) return;
  if (button.dataset.act !== "forget") sure = false;
  ACTS[button.dataset.act](button);
};
// Enter in the name box presses Save by itself; the page must not reload.
$("#screen").addEventListener("submit", (e) => e.preventDefault());
$("#screen").addEventListener("click", (e) => { if (e.target.id === "card") playing?.skip(); });
app.dress();
show(prefs.met ? "home" : "lang");
