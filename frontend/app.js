// Screens around the engine: camera, counting, shouts, song, talking, pain, 112 and saving.
import { call, onset } from "./live.js";
import { watchBody } from "./pose.js";
import { LIMITS, squatCounter, trouble } from "./squat.js";
import { coach } from "./coach.js";
import { LANGUAGES, SPOKEN } from "./lines.js";
import { moods } from "./mood.js";
import { embed, jukebox, youtube } from "./songs.js";
import { forget, save } from "./results.js";
import { face, moustache } from "./face.js";
import { finishLine } from "./finish.js";
import { keep, prefs, wipe } from "./prefs.js";
import { QUESTIONS, SCREENS } from "./screens.js";
import { fill, pickLang, voiceOf, words } from "./words.js";
const $ = (q) => document.querySelector(q), query = new URLSearchParams(location.search);
let lang = pickLang([query.get("lang"), prefs.lang, ...navigator.languages]);
const t = () => words(lang);
const say = (text) => { if ($("#say").textContent !== text) { $("#say").textContent = text; $("#say").className = text.length > 45 ? "long" : ""; } };
const log = [], voices = {};
let counter = squatCounter(), sound, media, line = null, ringing = false, back = false, on = false, resting = false;
let problem = "", problemAt = 0, startedAt = 0, checks = 0, lastMove = 0, talkedAt = 0, frameAt = 0, awake, playing, told = "", lastHeard = "", seenAt = 0, frames = 0, froze = 0, connectedAt = 0;
let starting = false, seeing = false, hurtToday = false, mood = "", moodTimer = 0, screen = "", step = 0, again = false, sure = false, talking = false, shown = null;

// Talking can be switched off on the server. Then he only counts and shouts, and we never ask for the microphone.
const canTalk = fetch("/api/ready").then((r) => r.json()).then(({ talk }) => { talking = talk; if (screen === "ready") show("ready"); return talk; }).catch(() => false);
const lines = () => LANGUAGES[voiceOf(lang)];
const load = (name) => fetch(`/voice/${voiceOf(lang)}/${name}.mp3`).then((r) => r.arrayBuffer()).then((b) => sound.decodeAudioData(b)).then((b) => (voices[name] = b)).catch(() => {});

/** His face in the corner. A passing look goes back to the usual one: a glare, or calm when you hurt. */
const look = (next, ms = 0) => {
  clearTimeout(moodTimer);
  if (ms) moodTimer = setTimeout(() => { $("#workout").classList.replace("R", "K"); $("#workout").classList.remove("good"); $("#workout").classList.remove("jolt"); look(resting ? "worry" : "glare"); }, ms);
  if (mood !== next) $("#face").innerHTML = face((mood = next));
};
const react = (kind) => {
  $("#workout").classList.remove("good"); $("#workout").classList.remove("jolt", "R"); $("#workout").classList.add("K");
  void $("#workout").offsetWidth; // so the same animation can run again
  if (kind === "counted") { $("#workout").classList.add("good"); look("proud", 1200); }
  else { $("#workout").classList.replace("K", "R"); $("#workout").classList.add("jolt"); look("shout", 2500); }
};
/** You hurt: everything goes quiet and plain, and stays that way. */
const calm = () => {
  hurtToday = true;
  look("worry"); clearTimeout(moodTimer);
  $("#workout").classList.remove("good", "low"); $("#workout").classList.remove("jolt", "R", "K"); $("#workout").classList.add("W");
};
const rest = () => { $("#guide").hidden = true; $("#cue").hidden = $("#fine").hidden = false; $("#cue").textContent = t().rest; $("#cue").style.fontSize = ""; };

// The song stops while anyone talks. If the microphone keeps hearing the singer, only his answers stop it.
let yt, sung = 0, moment = moods();
const nowPlaying = () => {
  const title = document.createElement("b");
  title.textContent = music.song.title;
  $("#now").replaceChildren(title, music.song.by);
};
/** Ustad can control the song, so he's told which one it is and how far along. */
const tellSong = () => line?.song($("#workout").classList.contains("nosong") ? "" : music.song.id, music.playing, yt?.getCurrentTime?.() ?? 0, yt?.getDuration?.() ?? 0);
const songOk = (ok) => { $("#workout").classList.toggle("nosong", !ok); $("#song").style.visibility = ok ? "" : "hidden"; };
const music = jukebox({ play: () => yt?.playVideo?.(), pause: () => yt?.pauseVideo?.(), load: (s) => yt?.loadVideoById?.(s.id), cue: (s) => yt?.cueVideoById?.(s.id), seek: (to) => yt?.seekTo?.(to, true), at: () => yt?.getCurrentTime?.() ?? 0, length: () => yt?.getDuration?.() ?? 0 }, {
  show: (s) => { songOk(true); $("#next").hidden = !on; nowPlaying(); if (on) note(`song: ${s.title}`); },
  stuck: (yes) => { if (yes) { note("the song didn't start"); $("#now").textContent = t().tapSong; } else nowPlaying(); },
  gone: () => { note("YouTube won't play here"); songOk(false); $("#next").hidden = true; $("#now").textContent = t().noSong; tellSong(); },
});
$("#song").src = embed(music.song.id); nowPlaying();
youtube($("#song"), { ready: () => music.ready(), state: (s) => { if (on && s < 4) note(`song ${["", "ended", "playing", "paused", "loading"][s + 1] || "waiting"}`); music.state(s); tellSong(); }, broken: (code) => { note(`that song won't play here (${code})`); music.broken(code); } }).then((p) => { yt = p; }).catch(() => {});
$("#next").onclick = () => music.next();

// Two pages on an upright phone: a big song, or a big camera with the song in the corner. YouTube only lets a song play
// where you can see it, so the player changes size in place and never leaves the screen.
const turn = (to) => {
  $("#workout").classList.toggle("cam", to === 1);
  for (const b of document.querySelectorAll("#pages button")) b.setAttribute("aria-pressed", String(Number(b.dataset.page) === to));
  if (on) fitCue();
};
$("#pages").onclick = (e) => { if (e.target.dataset.page) turn(Number(e.target.dataset.page)); };
let from = null;
$("#pager").onpointerdown = (e) => (from = [e.clientX, e.clientY]);
$("#pager").onpointerup = (e) => {
  const [x, y] = from ?? [e.clientX, e.clientY], dx = e.clientX - x;
  from = null;
  if (Math.abs(dx) > 50 && Math.abs(dx) > 1.5 * Math.abs(e.clientY - y)) turn(dx < 0 ? 1 : 0);
};
$("#pager").onpointercancel = () => (from = null);

// Recorded lines play from the phone at once, with or without a connection.
const shout = (name) => {
  const buffer = voices[name];
  if (!buffer) return false;
  music.hold("shout", buffer.duration * 1000);
  if (line) line.interject(buffer, lines()[name]);
  else { playing?.stop(); playing = sound.createBufferSource(); playing.buffer = buffer; playing.connect(sound.destination); playing.start(0, onset(buffer)); }
  return true;
};
const note = (text) => log.push(`${((performance.now() - startedAt) / 1000).toFixed(0)} s: ${text}`);
// What's in the way, in big letters where you can read it from across the room. His words can't cover it.
const guide = (body, now) => {
  const seen = trouble(body) ?? (counter.ready ? "" : "still");
  if (seen !== problem) { problem = seen; problemAt = now; }
  const stuck = problem && (now - problemAt > 700 || !counter.ready) ? problem : ""; // a blink isn't worth a word
  if (stuck !== told) { told = stuck; note(stuck ? `lost you: ${words("en")[stuck]}` : "sees you"); }
  const low = !stuck && counter.cue === "up";
  $("#guide").hidden = $("#cue").hidden = false;
  $("#guide").style.opacity = stuck ? 0.4 : 1;
  $("#guide").style.setProperty("--p", Math.max(0, Math.min(1, counter.progress)));
  $("#workout").classList.toggle("low", low);
  const cue = stuck ? t()[stuck] : low ? `↑ ${t().up}` : counter.progress > 0.6 ? `↓ ${t().more}` : `↓ ${t().down}`;
  const el = $("#cue");
  if (el.textContent === cue) return;
  el.textContent = cue; fitCue();
};
/** Some scripts need more room: shrink the cue until it fits, also when the phone is turned. */
const fitCue = () => {
  const el = $("#cue");
  el.style.fontSize = "";
  const room = el.clientWidth - 28, wide = el.scrollWidth - 28;
  if (room > 0 && wide > room) el.style.fontSize = `${Math.floor((parseFloat(getComputedStyle(el).fontSize) * room) / wide)}px`;
};
addEventListener("resize", () => { if (on) fitCue(); });
const lower = coach(() => {
  if (!shout("short")) return;
  say(t().short); react("short");
  note(`shouted ${Math.round(performance.now() - frameAt + 1000 * (sound.outputLatency || sound.baseLatency || 0))} ms after the camera saw it`);
  line?.rep("short", counter.counted, counter.refused);
});
const onBody = (body, now) => {
  if (!on) return;
  const gap = seenAt ? now - seenAt : 0, mid = counter.progress > 0.2;
  seenAt = now; frames++;
  if (gap > LIMITS.blind) { // the device hung. Say so, and don't blame you for it
    froze++;
    if (froze <= 20) note(`froze for ${Math.round(gap)} ms${mid ? ", mid-squat" : ""}`);
    if (mid) say(t().froze);
  }
  if (resting) return void (lastMove = now); // you hurt: no counting, no shouting
  const rep = counter.see(body, now);
  guide(body, now);
  frameAt = now;
  lower(counter, rep, performance.now() - now);
  if (rep) {
    note(`${rep.kind}, depth ${rep.depth.toFixed(2)}, ${(rep.ms / 1000).toFixed(1)} s, legs ${counter.legs}`);
    $("#count").textContent = counter.counted;
    say(rep.kind === "counted" ? "✓" : t().halfLine);
    react(rep.kind);
    line?.rep(rep.kind, counter.counted, counter.refused);
    checks = 0;
    const what = moment(rep.kind, now);
    if (what && line) { note(`told him: ${what}`); line.quiet(what); }
    if (back) connect();
  }
  if (rep || counter.progress > 0.3) lastMove = now;
  // Quiet for a while: he checks on you, three times at most until you squat again.
  else if (checks < 3 && now - Math.max(lastMove, talkedAt) > 12000) {
    checks++; lastMove = now;
    if (line) line.quiet(told === "nobody" || told === "feet" ? "gone" : "still"); else if (counter.ready && shout("idle")) { say(t().idleLine); look("glare"); }
  }
};

const listen = () => {
  return (m) => {
    if (m.type === "heard" && m.final) lastHeard = m.text;
    if (m.type !== "timing") talkedAt = performance.now();
    if (m.type === "state") m.state === "listening" ? music.release("him") : music.hold("him");
    if (m.type === "heard" && sung < 2) music.hold("you", 2500);
    if (m.type === "skip" && music.song) sung++; else if (m.type === "say") sung = 0;
    if (m.type === "state") { if (m.state !== "thinking") $("#ear").textContent = t()[m.state]; }
    else if (m.type === "ready") { line?.rep("counted", counter.counted, counter.refused); tellSong(); }
    else if (m.type === "song") { if (!resting && music.order(m)) { note(`Ustad: song ${m.do}${m.by ? ` ${m.by} s` : ""}${m.id ? ` ${music.song.title}` : ""}. Last heard: ${lastHeard}`); if (m.do === "jump") say(`${m.by > 0 ? "⏩ +" : "⏪ −"}${Math.abs(m.by)} s`); } }
    else if (m.type === "heard") $("#ear").textContent = m.text;
    else if (m.type === "help") emergency(m.text);
    else if (m.type === "say") {
      say(m.text);
      if (m.kind) music.hold("hurt");
      if (m.kind && !resting) { resting = true; calm(); note(`paused, he thought you were hurt. Heard: ${lastHeard}`); rest(); }
    }
    else if (m.type === "over") {
      note(`call ended: ${m.reason || (m.again ? "dropped" : "you tapped Stop")}`); line = null; back = m.again && performance.now() - connectedAt > 10_000; // not in a loop, each try costs a minute
      $("#ear").textContent = t().callEnded; music.release("him"); music.release("you");
      if (on && m.reason && !back) say(`${t().reasons[m.reason] ?? m.reason} ${t().stillCount}`); // gone for good: say so
    }
  };
};
let helpAt = 0;
const emergency = (text) => {
  note(`showed the emergency message. Heard: ${lastHeard}`);
  music.hold("hurt"); resting = true; calm(); $("#help-say").textContent = text; $("#help-say").lang = voiceOf(lang) === "od" ? "or" : voiceOf(lang);
  if ($("#help").hidden) { $("#app").inert = true; $("#help").hidden = false; $("#help").focus(); helpAt = performance.now(); } // never select the call button: a stray Enter would press it
};
// Only a person's own tap may open the dialler, and not one already on its way when this appeared.
$("#dial").onclick = (e) => { if (!e.isTrusted || performance.now() - helpAt < 800) e.preventDefault(); };
$("#dial").onkeydown = (e) => { if (e.key !== "Tab") e.preventDefault(); }; // a tap only, never a key
$("#okay").onclick = () => { $("#help").hidden = true; $("#app").inert = false; if (!on) resting = false; else rest(); };
const connect = async () => {
  if (line || ringing || !media.getAudioTracks().length) return;
  ringing = true; back = false;
  try {
    const l = await call({ sound, mic: new MediaStream(media.getAudioTracks()), lang: voiceOf(lang), mind: query.get("mind") ?? "", on: listen() });
    if (!on) return l.hangUp();
    line = l; connectedAt = performance.now(); $("#ear").hidden = false; $("#ear").textContent = t().listening;
  } catch { say(`${t().cantHear} ${t().stillCount}`); }
  finally { ringing = false; }
};
let workout = "";
// Once per workout, whether you tap Stop or just close the page.
const finish = () => {
  const today = { counted: counter.counted, refused: counter.refused }, id = workout;
  workout = "";
  if (!id || !(today.counted + today.refused)) return null;
  prefs.last = { counted: today.counted, ...(hurtToday && { hurt: true }) }; keep();
  return Object.assign(save({ workout: id, seconds: Math.round((performance.now() - startedAt) / 1000), ...today }), { today });
};
addEventListener("pagehide", () => { if (on) finish()?.catch(() => {}); });
/** Draws one of the screens around the workout, and puts focus on its heading. */
const show = (name, extra = {}) => {
  const fresh = name !== screen;
  screen = name;
  const focused = document.activeElement?.closest?.("#screen [data-act]");
  const view = SCREENS[name]({ lang, step, answers: prefs.answers, last: prefs.last, talk: talking, sure, log: log.length, ...extra });
  const el = $("#screen");
  el.innerHTML = view.html; el.className = `${view.colour}${view.faced ? " faced" : ""}`;
  el.hidden = false; $("#workout").classList.add("off"); $("#workout").inert = true;
  paint(el);
  if (fresh || (name === "question")) el.querySelector("h1").focus({ preventScroll: true });
  else if (focused) el.querySelector(`[data-act="${focused.dataset.act}"]${focused.dataset.lang ? `[data-lang="${focused.dataset.lang}"]` : ""}`)?.focus({ preventScroll: true });
  if (fresh) el.scrollTop = 0;
};
/** The colour behind everything, for the phone's own bars too, and the language of the page. */
const paint = (el) => {
  const bg = getComputedStyle(el).getPropertyValue("--bg").trim();
  document.body.style.setProperty("--bg", bg); document.querySelector('meta[name="theme-color"]').content = bg;
  document.documentElement.lang = lang === "hi" ? "hi-Latn" : "en";
};
$("#rider").innerHTML = moustache;
const dress = () => {
  const w = t();
  $("#work").textContent = w.work; $("#count").setAttribute("aria-label", w.counted); $("#song").title = w.songTitle;
  $("#next").textContent = w.nextSong; $("#fine").textContent = w.fine; $("#go").textContent = w.stop;
  for (const b of document.querySelectorAll("#pages button")) b.textContent = b.dataset.page === "0" ? w.songPage : w.cameraPage;
  $("#help-en").textContent = words("en").helpEnglish; // always English too, under whatever he says
  $("#okay").textContent = w.okay;
};

/** How today went. It shows at once, and again when we hear how last time went. */
const results = (today, saving, hurt) => {
  const w = t();
  const draw = (answer) => {
    const line = finishLine({ ...today, hurt, unsaved: answer.unsaved, last: answer.last });
    let note = "";
    if (!(today.counted + today.refused)) note = w.nothing;
    else if (answer.unsaved) note = w.notSaved;
    else if (answer.last === null) note = w.vsFirst;
    else if (answer.last) {
      const d = today.counted - answer.last.counted;
      note = fill(d > 0 ? w.vsMore : d < 0 ? w.vsFewer : w.vsSame, { n: answer.last.counted, d: Math.abs(d) });
    }
    show("finish", { line, note, ...today });
  };
  const mine = (shown = {});
  draw({});
  saving?.then((last) => { if (shown === mine && screen === "finish" && !on) draw({ last }); }, () => { if (shown === mine && screen === "finish" && !on) draw({ unsaved: true }); });
};

const stop = () => {
  const today = { counted: counter.counted, refused: counter.refused }, hurt = hurtToday;
  const result = finish();
  note(health());
  note(`${Math.round((1000 * frames) / (performance.now() - startedAt))} pictures a second, froze ${froze} times`);
  on = resting = back = false; line?.hangUp(); line = null; music.stop(); $("#next").hidden = true;
  media?.getTracks().forEach((track) => track.stop());
  $("video").srcObject = null; sound.close(); awake?.release();
  $("#guide").hidden = $("#cue").hidden = $("#ear").hidden = $("#fine").hidden = true;
  results(today, result, hurt);
};

// A browser can silently pause the camera or our sound when another player starts. Write it down, and start them again.
const health = () => `camera ${$("video").paused ? "paused" : "on"} at ${$("video").currentTime.toFixed(1)} s, sound ${sound.state} at ${sound.currentTime.toFixed(1)} s, ${frames} pictures checked`;
const watchHealth = () => {
  const mine = sound; let last = performance.now(), ticks = 0;
  $("video").onpause = () => { if (on) { note("the browser paused the camera"); $("video").play().catch(() => note("the camera didn't restart")); } };
  mine.onstatechange = () => { if (on && mine === sound) { note(`sound ${mine.state}`); if (mine.state !== "running") mine.resume().catch(() => {}); } };
  const timer = setInterval(() => {
    if (!on || mine !== sound) return clearInterval(timer);
    const now = performance.now(), late = now - last - 1000; last = now; ticks++;
    if (late > 700) note(`the whole page was stuck for ${Math.round(late)} ms`);
    if (ticks === 3 || ticks % 10 === 0) note(health());
  }, 1000);
};
$("#fine").onclick = () => { music.release("hurt"); resting = false; $("#fine").hidden = true; $("#workout").classList.replace("W", "K"); look("glare"); lastMove = performance.now(); note("you said you feel fine"); say(t().slowly); };
$("#go").onclick = () => { if (on) stop(); };

/** Call this inside a tap: the sound, the song and the camera all need one. */
const start = async () => {
  if (on || starting) return;
  starting = true; shown = null;
  // The workout comes on screen first, so the song's player is in view when it starts.
  $("#screen").hidden = true; $("#screen").innerHTML = ""; screen = "workout";
  $("#workout").classList.remove("off", "R", "W", "jolt", "nosong"); $("#workout").classList.add("K"); $("#workout").inert = false;
  $("#workout").classList.remove("good", "low"); $("#count").textContent = 0; $("#ear").hidden = true;
  dress(); paint($("#workout")); mood = ""; look("glare"); say(t().starting);
  $("#go").disabled = true;
  sound = new AudioContext(); // inside the tap, or iPhones stay silent
  turn(1); // the camera first, so you can find your spot
  sound.resume(); music.start(); // the same tap unlocks the song
  $("#work").focus({ preventScroll: true });
  const talk = await canTalk;
  if (navigator.audioSession) navigator.audioSession.type = talk ? "play-and-record" : "playback";
  const audio = talk && { echoCancellation: true, noiseSuppression: true, autoGainControl: true }, video = { facingMode: "user", width: 640, height: 480 };
  try {
    if (!seeing && navigator.onLine === false) throw Object.assign(new Error("offline"), { name: "Offline" });
    media = await navigator.mediaDevices.getUserMedia({ audio, video }).catch(() => navigator.mediaDevices.getUserMedia({ video })); // no mic: he can still count
    for (const name in voices) delete voices[name];
    SPOKEN.forEach(load);
    $("video").srcObject = new MediaStream(media.getVideoTracks()); await $("video").play();
    awake = await navigator.wakeLock?.request("screen").catch(() => null);
    counter = squatCounter(); moment = moods(); log.length = checks = 0; problem = told = ""; seenAt = frames = froze = 0; hurtToday = false; startedAt = performance.now(); $("#count").textContent = 0; workout = crypto.randomUUID();
    lastMove = talkedAt = performance.now();
    $("#next").hidden = $("#song").style.visibility === "hidden"; sung = 0;
    on = true;
    say(t().place);
    for (const track of media.getTracks()) for (const what of ["ended", "mute", "unmute"]) track.addEventListener(what, () => on && note(`${track.kind} ${what}`));
    watchHealth();
    connect();
  } catch (e) {
    media?.getTracks().forEach((track) => track.stop()); $("video").srcObject = null; sound.close(); music.stop(); $("#next").hidden = true;
    note(`didn't start: ${e.name}`);
    show("problem", { kind: { NotAllowedError: "denied", SecurityError: "denied", NotFoundError: "missing", OverconstrainedError: "missing", Offline: "offline" }[e.name] ?? "failed" });
  } finally { $("#go").disabled = false; starting = false; }
};

const loading = (text) => { if (on && !resting) { $("#cue").hidden = false; $("#cue").textContent = text; $("#cue").style.fontSize = "clamp(26px, 7vw, 52px)"; } };
const get = () => watchBody($("video"), onBody, (text) => on && note(text), (p) => loading(fill(t().loading, { p: Math.round(p * 100) }))).then(() => { seeing = true; if (on) note("vision ready"); }, () => {
  loading(t().noNet); setTimeout(get, 3000);
});
get(); // from the first screen, so it's ready by the time you are
addEventListener("offline", () => { if (on && !resting) say(t().wentOffline); });

const copy = async (button) => {
  await navigator.clipboard.writeText([`Live. Counted ${counter.counted}, refused ${counter.refused}, ${lang}`, ...log, ...counter.skipped.map((s) => `skipped, depth ${s.depth.toFixed(2)}, ${(s.ms / 1000).toFixed(2)} s`), navigator.userAgent].join("\n"));
  button.textContent = t().copied;
  setTimeout(() => (button.textContent = t().copy), 1500);
};

// What every tap on the other screens does.
const questions = (n) => { step = n; show("question"); };
const met = () => { prefs.met = true; keep(); show("reply"); };
const ACTS = {
  pick: (b) => { lang = b.dataset.lang; prefs.lang = lang; keep(); show("lang"); },
  "lang-done": () => { prefs.lang = lang; keep(); if (prefs.met) show("home"); else questions(0); },
  back: () => { if (screen === "reply") questions(2); else if (step) questions(step - 1); else if (again) show("home"); else show("lang"); },
  skip: () => (step < 2 ? questions(step + 1) : met()),
  answer: (b) => { prefs.answers[QUESTIONS[step]] = Number(b.dataset.n); keep(); ACTS.skip(); },
  chalo: () => show("ready"),
  home: () => { sure = false; again = false; show("home"); },
  ready: () => show("ready"),
  language: () => show("lang"),
  answers: () => { again = true; questions(0); },
  privacy: () => show("privacy"),
  forget: async () => {
    if (!sure) { sure = true; return show("home"); }
    sure = false;
    try { await forget(); } catch { return show("home", { failed: true }); }
    wipe(); log.length = 0; again = false; lang = pickLang([query.get("lang"), ...navigator.languages]);
    show("lang");
  },
  start: () => start(),
  copy,
};
$("#screen").onclick = (e) => {
  const button = e.target.closest("[data-act]");
  if (!button) return;
  if (button.dataset.act !== "forget") sure = false;
  ACTS[button.dataset.act](button);
};
dress();
show(prefs.met ? "home" : "lang");
