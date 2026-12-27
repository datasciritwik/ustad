// The workout itself: camera, counting, sets and rest, shouts, song, talking, pain, 112 and saving.
import { call, onset } from "./live.js";
import { watchBody } from "./pose.js";
import { LIMITS } from "./squat.js";
import { framing, stall } from "./frame.js";
import { GO, VIEW, repCounter } from "./reps.js";
import { coach } from "./coach.js";
import { LANGUAGES, SPOKEN } from "./lines.js";
import { moods } from "./mood.js";
import { embed, jukebox, shuffled, songsOf, youtube } from "./songs.js";
import { myNumber, save } from "./results.js";
import { finishLine } from "./finish.js";
import { DROPPED, LASTED, comeBack, floor, nameOf, shoutFile } from "./floor.js";
import { TRAINERS, shoutsOf, trainerOf } from "./trainers.js";
import { face, moustache } from "./face.js";
import { figure } from "./figure.js";
import { STEP, demoBody, drawn } from "./demo.js";
import { EXERCISES } from "./exercises.js";
import { restLeft, stopwatch } from "./pace.js";
import { panel } from "./panels.js";
import { session } from "./session.js";
import { attend, daysAway, keep, prefs, record } from "./prefs.js";
import { fill, voiceOf, words } from "./words.js";
const $ = (q) => document.querySelector(q);
const still = matchMedia("(prefers-reduced-motion: reduce)");

/**
 * `done` gets how it went, `left` is Stop before anything happened, `problem` is a workout that couldn't start.
 * @param {{ lang: () => string, mind: string, talk: Promise<boolean>, paint: (el: Element) => void, done: (result: any) => void, cheer: (who: string, text: string) => void, left: () => void, problem: (kind: string) => void }} app
 */
export function workouts(app) {
  const t = () => words(app.lang());
  const say = (text) => {
    if (cover === "hurt" && $("#said")) $("#said").textContent = text;
    if ($("#say").textContent !== text) { $("#say").textContent = text; $("#say").className = text.length > 45 ? "long" : ""; }
  };
  const log = [], voices = {}, watch = stopwatch(), total = stopwatch();
  let counter = repCounter("squat"), sound, media, line = null, ringing = false, back = false, on = false, sess = session({ sets: 1, reps: 1 });
  let key = "squat", ex = EXERCISES.squat, plan = { sets: 3, reps: 8, kilos: 0 };
  /** @type {"" | "pause" | "quit" | "hurt"} */ let cover = "";
  let problem = "", problemAt = 0, startedAt = 0, checks = 0, lastMove = 0, talkedAt = 0, frameAt = 0, awake, playing, told = "", lastHeard = "", seenAt = 0, frames = 0, froze = 0, connectedAt = 0;
  let demo = false; // a drawn person instead of you: no camera, no microphone, and nothing is saved
  let starting = false, seeing = false, hurtToday = false, mood = "", moodTimer = 0, sent = "", restUp = false, gap = 0, workout = "";
  // What the camera sees of you: since when all of it, since when not, and why your moving isn't counting.
  /** @type {import("./frame.js").Framing} */ let framed = "ok";
  let framedAt = -1, badAt = -1, readyUntil = 0, whyUntil = 0, why = "", stuckOn = stall("squat", "down");
  // `begun`: you took the start position, so this set is on. `holdMs` is time held, `seenHeld` what the counter last said.
  let begun = false, holdMs = 0, seenHeld = 0, squatting = true;
  /** @type {ReturnType<typeof repCounter>["skipped"]} */ let skips = [];

  // Who is speaking, and the conversation so far. Only here in memory: it's never stored.
  let stage = floor(prefs.trainer), speaking = stage.who, cameTimer = 0, noteTimer = 0, tries = 0, called = "";
  /** @type {import("./trainers.js").Memory | null} */ let memory = null;
  /** After the finish, while they cheer. @type {any} */ let cheering = null;

  /** A shout's words as recorded: their own, or Ustad's lines in a language where they have none yet. */
  const spoken = (name) => (shoutsOf(voiceOf(app.lang()), stage.who) ?? LANGUAGES[voiceOf(app.lang())])[name];
  /** And as they show on screen. @param {"half" | "idle"} name */
  const shown = (name) => (app.lang() === "hi" && shoutsOf("hi", stage.who)?.shown[name]) || t()[`${name}Line`];
  /** One trainer's shouts, once. Not recorded yet: he shouts in words on screen, never in another's voice. */
  const loadVoice = (who) => {
    if (voices[who]) return;
    const mine = (voices[who] = {}), into = sound;
    for (const name of SPOKEN) fetch(shoutFile(voiceOf(app.lang()), who, name)).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject())).then((b) => into.decodeAudioData(b)).then((b) => (mine[name] = b)).catch(() => {});
  };

  /** His face in the corner. A passing look goes back to the usual one: a glare, or calm when you hurt. */
  const look = (next, ms = 0) => {
    clearTimeout(moodTimer);
    if (ms) moodTimer = setTimeout(() => { $("#workout").classList.replace("R", "K"); $("#workout").classList.remove("good"); $("#workout").classList.remove("jolt"); look(cover === "hurt" ? "worry" : "glare"); }, ms);
    if (mood !== next) $("#face").innerHTML = face((mood = next), speaking);
  };
  /** The face, the name and the colour of whoever is speaking. */
  const wear = (who) => {
    if (speaking === who && $("#workout").dataset.who === who) return;
    speaking = who;
    const el = $("#workout"), { accent, ink, on: over } = TRAINERS[who], now = mood;
    el.dataset.who = who;
    for (const [k, v] of [["--a", accent], ["--ink", ink], ["--over", over]]) el.style.setProperty(k, v);
    mood = "";
    if (now) $("#face").innerHTML = face((mood = now), who);
  };
  /** Their name, once anyone but Ustad has spoken, and in a rest the faces of the other three. */
  const team = () => {
    $("#who").hidden = !stage.named || hurtToday && cover === "hurt"; $("#who").textContent = nameOf(speaking, app.lang());
    const el = $("#team"), open = !!line && sess.phase === "rest" && !cover;
    el.hidden = !open;
    const want = open ? `${stage.who} ${called} ${app.lang()}` : "";
    if (el.dataset.drawn === want) return;
    el.dataset.drawn = want;
    const w = t(), focused = document.activeElement?.closest?.("#team button")?.dataset.who;
    el.innerHTML = open ? stage.others.map((id) => `<button type="button" class="R" data-who="${id}" style="--a:${TRAINERS[id].accent};--ink:${TRAINERS[id].ink};--over:${TRAINERS[id].on}" aria-label="${fill(w.callIn, { name: nameOf(id, app.lang()) })}"${called === id ? ' aria-busy="true"' : ""}>${face("calm", id)}<span>${nameOf(id, app.lang())}</span></button>`).join("") : "";
    if (focused) (el.querySelector(`[data-who="${focused}"]`) ?? el.querySelector("button"))?.focus({ preventScroll: true });
  };
  /** One line: who came, and why. */
  const came = (text) => {
    clearTimeout(cameTimer);
    const el = $("#came");
    el.textContent = text; el.hidden = !text; el.style.fontSize = "";
    if (!text) return;
    if (el.scrollWidth > el.clientWidth) el.style.fontSize = `${Math.max(12, Math.floor((parseFloat(getComputedStyle(el).fontSize) * (el.clientWidth - 28)) / (el.scrollWidth - 28)))}px`;
    cameTimer = setTimeout(() => came(""), 8000);
  };
  const takeOver = (m) => {
    if (!stage.take(m)) return;
    called = ""; wear(stage.who); loadVoice(stage.who);
    note(`${m.who} has the floor (${m.how}, ${m.why})`);
    const w = t(), why = Object.hasOwn(w.why, m.why) ? w.why[m.why] : "";
    if (cover !== "hurt") came([fill(w.arrived, { name: nameOf(m.who, app.lang()) }), why].filter(Boolean).join(" · "));
    team();
  };
  /** A small note where his ears are, for a moment. */
  const aside = (text) => { clearTimeout(noteTimer); $("#ear").textContent = text; noteTimer = setTimeout(() => { noteTimer = 0; if (line) $("#ear").textContent = t().listening; }, 4000); };
  const react = (kind) => {
    $("#workout").classList.remove("good"); $("#workout").classList.remove("jolt", "R"); $("#workout").classList.add("K");
    void $("#workout").offsetWidth; // so the same animation can run again
    if (kind === "counted") { $("#workout").classList.add("good"); look("proud", 1200); }
    else { $("#workout").classList.replace("K", "R"); $("#workout").classList.add("jolt"); look("shout", 2500); }
  };
  /** You hurt: everything goes quiet and plain, and stays that way. */
  const calm = () => {
    hurtToday = true; came(""); team();
    look("worry"); clearTimeout(moodTimer);
    $("#workout").classList.remove("good", "low"); $("#workout").classList.remove("jolt", "R", "K"); $("#workout").classList.add("W");
  };
  /** A soft note of our own: the end of a rest, the start of a set, or a half rep. */
  const tone = (hz, seconds, loud = 0.12) => {
    const osc = sound.createOscillator(), volume = sound.createGain();
    osc.frequency.value = hz;
    volume.gain.setValueAtTime(loud, sound.currentTime);
    volume.gain.exponentialRampToValueAtTime(0.001, sound.currentTime + seconds);
    osc.connect(volume).connect(sound.destination);
    osc.start(); osc.stop(sound.currentTime + seconds);
  };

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
    songs: shuffled(songsOf(stage.main)),
    show: (s) => { songOk(true); $("#next").hidden = !on; nowPlaying(); if (on) note(`song: ${s.title}`); },
    stuck: (yes) => { if (yes) { note("the song didn't start"); $("#now").textContent = t().tapSong; } else nowPlaying(); },
    gone: () => { note("YouTube won't play here"); songOk(false); $("#next").hidden = true; $("#now").textContent = t().noSong; tellSong(); },
  });
  const first = music.song.id;
  $("#song").src = embed(first); nowPlaying();
  youtube($("#song"), { ready: () => { if (music.song.id !== first) yt?.cueVideoById?.(music.song.id); music.ready(); }, state: (s) => { if (on && s < 4) note(`song ${["", "ended", "playing", "paused", "loading"][s + 1] || "waiting"}`); music.state(s); tellSong(); }, broken: (code) => { note(`that song won't play here (${code})`); music.broken(code); } }).then((p) => { yt = p; }).catch(() => {});
  $("#next").onclick = () => music.next();

  // Two pages on an upright phone: a big song, or a big camera (or figure) with the song in the corner. YouTube only lets a
  // song play where you can see it, so the player changes size in place and never leaves the screen.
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
    const buffer = voices[stage.who]?.[name];
    if (!buffer) return stage.who !== "ustad"; // no recording of this one: the words on screen are enough
    music.hold("shout", buffer.duration * 1000);
    if (line) line.interject(buffer, spoken(name));
    else { playing?.stop(); playing = sound.createBufferSource(); playing.buffer = buffer; playing.connect(sound.destination); playing.start(0, onset(buffer)); }
    return true;
  };
  const note = (text) => log.push(`${((performance.now() - startedAt) / 1000).toFixed(0)} s: ${text}`);

  /** The big words at the bottom. Some scripts need more room: they shrink until they fit. */
  const cue = (text) => {
    const el = $("#cue");
    el.hidden = false;
    if (el.textContent === text) return;
    el.textContent = text; fitCue();
  };
  const fitCue = () => {
    const el = $("#cue");
    el.style.fontSize = "";
    const room = el.clientWidth - 28, wide = el.scrollWidth - 28;
    if (room > 0 && wide > room) el.style.fontSize = `${Math.floor((parseFloat(getComputedStyle(el).fontSize) * room) / wide)}px`;
  };
  addEventListener("resize", () => { if (on) fitCue(); });

  /** Set, count and buttons, as they stand. */
  const draw = () => {
    const w = t(), rest = sess.phase === "rest";
    $("#workout").dataset.state = rest ? "rest" : "set";
    $("#setof").textContent = fill(w.setOf, { n: sess.set, m: sess.sets });
    if (!rest) $("#count").textContent = sess.done;
    $("#target").textContent = `/${sess.target}`;
    $("#workout").classList.toggle("two", sess.target > 9);
    $("#onward").hidden = !rest;
    $("#count").setAttribute("aria-label", rest ? w.rest : ex.holds ? w.secondsDone : squatting ? w.counted : w.repsDone);
    team();
    if (rest) { $("#guide").hidden = $("#figure").hidden = true; $("#view").dataset.frame = ""; $("#cue").classList.remove("long"); }
  };
  /** Ustad hears which set this is and how far along, whenever that changes. */
  const tell = () => {
    const now = { set: sess.set, sets: sess.sets, target: sess.target, state: /** @type {"set" | "rest" | "pause"} */ (cover ? "pause" : sess.phase === "rest" ? "rest" : "set"), done: sess.done, ...(hurtToday && { hurt: true }) };
    const next = JSON.stringify(now);
    if (line && next !== sent) { sent = next; line.plan(now); }
  };

  const startSet = () => {
    watch.reset(); restUp = false; lastMove = performance.now();
    begun = false; holdMs = 0; told = problem = why = ""; framedAt = badAt = -1; readyUntil = whyUntil = 0; stuckOn = stall(key, GO[key]);
    // A fresh counter makes you take the position again. The squat's keeps how tall you stand, as it always has.
    if (!squatting) { skips.push(...counter.skipped); counter = repCounter(key); seenHeld = 0; }
    music.release("rest"); turn(1); draw();
    $("#workout").classList.remove("low");
    $("#view").dataset.frame = ""; $("#cue").classList.remove("long");
    $("#figure").hidden = false;
    cue(t()[squatting ? "still" : "pose"]); say(demo ? t().demoSay : squatting ? t().place : t().placeAny);
    tell();
  };
  /** Seconds of rest left, as big as the count was. */
  const countdown = (left) => { $("#count").textContent = left; };
  const startRest = () => {
    watch.reset(); restUp = false; turn(0); draw();
    $("#workout").classList.remove("low");
    countdown(restLeft(0)); cue(t().rest);
    say(hurtToday ? t().rest : sess.set === sess.sets - 1 ? t().lastSet : t().restTitle);
    look("calm"); tell();
  };

  /** One rep, or one second of a hold, or a half one he refuses. */
  const rep = (kind) => {
    const { counted, refused } = sess.totals;
    if (!demo && !(counted + refused)) { prefs.days = attend(prefs.days, new Date()); keep(); }
    const end = sess.rep(kind);
    draw();
    return end;
  };
  const after = (end) => {
    if (end === "rest") startRest();
    else if (end === "done") { const id = workout; setTimeout(() => { if (on && id === workout) finishUp(); }, 900); } // a moment to see the last one
  };

  /** Which words say what's in the way. */
  const wrong = () => {
    const what = counter.trouble ?? (counter.ready ? "" : "still");
    if (squatting) return what === "body" ? "feet" : what;
    if (what === "side" && VIEW[key] === "front") return "facing";
    return what === "still" ? "holdStill" : what;
  };
  /** What to do now, while you're in position. */
  const doing = () => {
    const w = t(), go = GO[key], back = counter.cue === "back";
    if (ex.holds) return w.hold;
    if (go === "knees") return back ? w.legsOut : counter.progress > 0.6 ? w.more : w.knees;
    if (go === "up") return back ? `↓ ${w.down}` : counter.progress > 0.6 ? `↑ ${w.higher}` : `↑ ${w.up}`;
    return back ? `↑ ${w.up}` : counter.progress > 0.6 ? `↓ ${w.more}` : `↓ ${w.down}`;
  };
  // What's in the way, in big letters where you can read it from across the room. His words can't cover it.
  const guide = (now) => {
    const seen = wrong();
    if (seen !== problem) { problem = seen; problemAt = now; }
    let stuck = problem && (now - problemAt > 700 || !counter.ready || !begun) ? problem : ""; // a blink isn't worth a word
    // Before the set: is all of you in, and which way to move. During it: why your moving isn't counting.
    const help = begun ? (now < whyUntil ? why : "") : framed === "ok" ? "" : framed;
    if (help) stuck = FRAME[help];
    else if (!begun && !stuck) stuck = "still";
    if (stuck === "still" && !squatting) stuck = "holdStill";
    if (stuck !== told) { told = stuck; note(stuck ? `lost you: ${words("en")[stuck]}` : "sees you"); }
    $("#view").dataset.frame = begun ? (now < readyUntil ? "ready" : "") : framed === "ok" ? "nearly" : "out";
    $("#cue").classList.toggle("long", !!stuck || now < readyUntil);
    // The line and the moustache show how far you've got. They'd mislead for a hold or a knee drive.
    $("#guide").hidden = !!ex.holds || GO[key] === "knees";
    $("#guide").style.opacity = stuck || !begun ? 0.4 : 1;
    $("#guide").style.setProperty("--p", Math.max(0, Math.min(1, counter.progress)));
    $("#figure").hidden = begun && !stuck;
    $("#workout").classList.toggle("low", !stuck && begun && !ex.holds && counter.cue === "back");
    cue(stuck ? t()[stuck] : now < readyUntil ? t().frameReady : doing());
  };
  /** You're in the start position: the set begins. */
  const begin = (now) => {
    begun = true; lastMove = now; readyUntil = now + 1200; stuckOn.rep();
    tone(660, 0.35); if (!demo) say(t().go1); note(`set ${sess.set} began`);
  };
  /** Which word on screen says each thing in the way. */
  const FRAME = { nobody: "nobody", back: "frameBack", tilt: "frameTilt", up: "frameUp", middle: "frameMiddle", feet: "feet", far: "frameFar", body: "body", lower: "whyLower", higher: "whyHigher", angle: "whyAngle" };
  const lower = coach(() => {
    // The recorded shout says "go lower", so it's only for moves that go down.
    if (GO[key] === "down") {
      if (!shout("short")) return;
      say(t().short);
      if (voices[stage.who]?.short) note(`shouted ${Math.round(performance.now() - frameAt + 1000 * (sound.outputLatency || sound.baseLatency || 0))} ms after the camera saw it`);
    } else { tone(220, 0.3); say(t().halfUp); }
    react("short");
    line?.rep("short", sess.totals.counted, sess.totals.refused);
  });
  const onBody = (body, now) => {
    if (!on) return;
    const frozen = seenAt ? now - seenAt : 0, mid = counter.progress > 0.2;
    seenAt = now; frames++;
    const active = !cover && sess.phase === "set";
    if (frozen > LIMITS.blind) { // the device hung. Say so, and don't blame you for it
      froze++;
      if (froze <= 20) note(`froze for ${Math.round(frozen)} ms${mid ? ", mid-rep" : ""}`);
      if (mid && active) say(t().froze);
    }
    const video = $("video");
    const seen = counter.see(body, now, demo ? 4 / 3 : video.videoWidth / video.videoHeight); // always, so he doesn't lose you during a rest
    const held = Math.max(0, Math.min(500, counter.held - seenHeld)); // a gap can't add seconds
    seenHeld = counter.held;
    if (!active) return void (lastMove = now); // resting, paused or hurt: no counting, no shouting
    framed = framing(body, key);
    if (!begun) {
      if (framed !== "ok") { framedAt = -1; if (badAt < 0) badAt = now; }
      else if (framedAt < 0) {
        // How you stood while setting up, half out of the picture, mustn't be what reps are measured from.
        if (badAt >= 0 && now - badAt > 1000) { skips.push(...counter.skipped); counter = repCounter(key); seenHeld = 0; }
        framedAt = now; badAt = -1;
      }
      // Only once all of you has been in for a moment. A rep counted all the same proves the camera sees enough.
      if (seen?.kind === "counted" || (framedAt >= 0 && now - framedAt >= 700 && counter.ready && counter.progress < 0.25)) begin(now);
    } else if (!ex.holds) {
      if (seen) { stuckOn.rep(); whyUntil = 0; }
      const found = stuckOn.see(body, now, { lost: counter.trouble === "body" || counter.trouble === "nobody", progress: counter.progress });
      if (found) { why = found; whyUntil = now + 4000; }
    }
    guide(now);
    if (begun && ex.holds && held > 0) hold(held, now);
    frameAt = now;
    lower(counter, seen, performance.now() - now);
    if (seen && begun) {
      note(`${seen.kind}, depth ${seen.depth.toFixed(2)}, ${(seen.ms / 1000).toFixed(1)} s, ${counter.legs}`);
      const end = rep(seen.kind);
      say(seen.kind === "counted" ? "✓" : GO[key] === "down" ? shown("half") : t().halfUp);
      if (seen.kind === "refused" && GO[key] !== "down") tone(220, 0.3);
      react(seen.kind);
      line?.rep(seen.kind, sess.totals.counted, sess.totals.refused);
      checks = 0;
      const what = moment(seen.kind, now);
      if (what && line && !end) { note(`told him: ${what}`); line.quiet(what); }
      if (back) connect();
      after(end);
      tell();
    }
    if ((seen && begun) || counter.progress > 0.3) lastMove = now;
    // Quiet for a while: he checks on you, three times at most until you squat again.
    else if (checks < 3 && now - Math.max(lastMove, talkedAt) > 12000) {
      checks++; lastMove = now;
      if (line) line.quiet(/^(nobody|feet|body|frame)/.test(told) ? "gone" : "still");
      else if (counter.ready && GO[key] === "down" && shout("idle")) { say(shown("idle")); look("glare"); }
      else if (counter.ready && GO[key] !== "down") { tone(220, 0.3); say(t().idleMove); look("glare"); } // the recording says "get down"
    }
  };
  /** A hold counts whole seconds, and only the ones the camera saw you in position. */
  const hold = (ms, now) => {
    lastMove = now; checks = 0;
    holdMs += ms;
    while (holdMs >= 1000 && sess.phase === "set") {
      holdMs -= 1000;
      const end = rep("counted");
      if (end) { tone(760, 0.5); react("counted"); }
      line?.rep("counted", sess.totals.counted, sess.totals.refused);
      if (back) connect();
      after(end);
      tell();
    }
  };

  /** The demo: a drawn person's joints go where the camera's would. It waits while the workout is paused. */
  const perform = () => {
    const mine = workout;
    let at = performance.now(), ms = 0;
    const next = (/** @type {number} */ now) => {
      if (!on || mine !== workout) return;
      requestAnimationFrame(next);
      if (cover || document.hidden || now - at > 1000) { at = now; return onBody(demoBody(ms), now); }
      for (; at + STEP <= now && on; at += STEP) onBody(demoBody((ms += STEP)), at + STEP); // a slow phone misses none
      $("#double").innerHTML = drawn(demoBody(ms));
    };
    next(at);
  };

  /** Runs while a workout is on: the time spent, and rest counting down. */
  const loop = (now) => {
    if (!on) return;
    requestAnimationFrame(loop);
    const running = !cover && !document.hidden;
    total.tick(now, running);
    const ms = watch.tick(now, running);
    if (!running) return;
    if (sess.phase === "rest") {
      if (restUp) return;
      const left = restLeft(ms);
      countdown(left);
      if (left) return;
      restUp = true; tone(520, 0.8); music.hold("rest"); $("#cue").classList.toggle("long", !$("#team").hidden); cue(t().restOver); say(fill(t().setOf, { n: sess.set + 1, m: sess.sets }));
      note("rest over");
    }
  };

  /** Covers the workout: paused, about to quit, or hurt. Empty takes it away. @param {"" | "pause" | "quit" | "hurt"} kind */
  const setCover = (kind) => {
    cover = kind;
    const el = $("#cover");
    for (const part of $("#workout").children) if (part !== el && part.id !== "work") /** @type {HTMLElement} */ (part).inert = !!kind;
    el.hidden = !kind;
    if (kind) {
      const view = panel(kind, { w: t(), set: sess.set, sets: sess.sets, left: sess.target - sess.done, calm: hurtToday, who: speaking });
      el.className = view.colour; el.innerHTML = view.html; el.scrollTop = 0;
      el.querySelector("h2").focus({ preventScroll: true });
    } else { el.innerHTML = ""; lastMove = talkedAt = performance.now(); }
    tell(); team();
  };
  const pause = () => {
    if (!on || cover || sess.phase === "done") return;
    music.hold("pause"); playing?.stop(); note("paused"); setCover("pause");
  };
  /** Only ever from a tap, so a phone lets the sound and the camera start again. */
  const resume = () => {
    setCover(""); music.release("pause"); sound.resume();
    $("video").play().catch(() => {});
    $("#pause").focus({ preventScroll: true });
  };
  const hurt = () => {
    music.hold("hurt"); playing?.stop(); calm();
    if (cover !== "hurt") setCover("hurt");
  };
  const fine = () => {
    music.release("hurt"); $("#workout").classList.replace("W", "K"); look("glare"); note("you said you feel fine"); resume(); say(t().slowly);
  };
  /** Stop. In the middle of a set, with something done, he asks once. */
  const stopAsked = () => {
    if (!on) return;
    const { counted, refused } = sess.totals;
    if (sess.phase !== "set" || !(counted + refused) || cover === "hurt") return finishUp();
    music.hold("pause"); setCover("quit");
  };
  $("#cover").onclick = (e) => {
    const act = /** @type {HTMLElement | null} */ (/** @type {Element} */ (e.target).closest("[data-act]"))?.dataset.act;
    if (!act) return;
    ({ resume, fine, stop: stopAsked, end: () => finishUp(), hurts: () => { note("you said something hurts"); hurt(); say(""); } })[act]();
  };
  $("#pause").onclick = pause;
  $("#onward").onclick = () => { if (on && !cover && sess.next()) { sound.resume(); $("video").play().catch(() => {}); look("glare"); startSet(); } };
  $("#go").onclick = stopAsked;
  addEventListener("visibilitychange", () => {
    if (!on) return;
    if (document.hidden) pause(); // time away doesn't count, and nobody is there to watch
    else navigator.wakeLock?.request("screen").then((lock) => (awake = lock), () => {});
  });

  $("#team").onclick = (e) => {
    const who = /** @type {HTMLElement | null} */ (/** @type {Element} */ (e.target).closest("[data-who]"))?.dataset.who;
    if (!who || !line || called) return;
    called = who; note(`you called ${who}`); line.callIn(who); team();
    setTimeout(() => { if (called === who) { called = ""; team(); } }, 6000); // nobody came: you can tap again
  };

  const listen = () => {
    return (m) => {
      if (cheering) return cheer(m);
      if (m.type === "floor") return takeOver(m);
      if (m.type === "memory") { const { type, ...rest } = m; memory = rest; if (rest.floor !== stage.who) { stage.is(rest.floor); wear(stage.who); team(); } return; }
      if (m.type === "heard" && m.final) lastHeard = m.text;
      if (m.type !== "timing") talkedAt = performance.now();
      if (m.type === "state") m.state === "listening" ? music.release("him") : music.hold("him");
      if (m.type === "heard" && sung < 2) music.hold("you", 2500);
      if (m.type === "skip" && music.song) sung++; else if (m.type === "say") sung = 0;
      if (m.type === "state") { if (m.state !== "thinking" && !noteTimer) $("#ear").textContent = t()[m.state]; }
      else if (m.type === "ready") { if (memory) aside(t().backOnLine); line?.rep("counted", sess.totals.counted, sess.totals.refused); sent = ""; tell(); tellSong(); }
      else if (m.type === "song") { if (cover !== "hurt" && music.order(m)) { note(`Ustad: song ${m.do}${m.by ? ` ${m.by} s` : ""}${m.id ? ` ${music.song.title}` : ""}. Last heard: ${lastHeard}`); if (m.do === "jump") say(`${m.by > 0 ? "⏩ +" : "⏪ −"}${Math.abs(m.by)} s`); } }
      else if (m.type === "heard") { clearTimeout(noteTimer); noteTimer = 0; $("#ear").textContent = m.text; }
      else if (m.type === "help") emergency(m.text);
      else if (m.type === "say") {
        if (m.kind && cover !== "hurt") { note(`paused, he thought you were hurt. Heard: ${lastHeard}`); hurt(); }
        else if (m.kind) music.hold("hurt");
        if (m.who && trainerOf(m.who) === m.who) { wear(m.who); team(); }
        say(m.text);
      }
      else if (m.type === "over") {
        note(`call ended: ${m.reason || (m.again ? "dropped" : "you tapped Stop")}`); line = null; called = "";
        const lasted = performance.now() - connectedAt;
        if (lasted > LASTED) tries = 0; // not in a loop, each try costs a minute
        const next = on ? comeBack({ reason: m.reason, again: m.again, lasted, tries }) : "";
        back = next === "rep"; team(); clearTimeout(noteTimer); noteTimer = 0;
        $("#ear").textContent = next === "now" ? t().reasons[DROPPED] : t().callEnded; music.release("him"); music.release("you");
        if (next === "now") { tries++; redial(); }
        else if (on && m.reason && !back) say(`${t().reasons[m.reason] ?? m.reason} ${t().stillCount}`); // gone for good: say so
      }
    };
  };
  /** Once, by himself, as soon as there is internet. */
  const redial = () => {
    const id = workout, go = () => { if (on && id === workout) connect(); };
    if (navigator.onLine === false) addEventListener("online", () => setTimeout(go, 800), { once: true }); else setTimeout(go, 800);
  };
  let helpAt = 0;
  const emergency = (text) => {
    note(`showed the emergency message. Heard: ${lastHeard}`);
    if (on) hurt(); else { music.hold("hurt"); calm(); }
    $("#help-say").textContent = text; $("#help-say").lang = voiceOf(app.lang()) === "od" ? "or" : voiceOf(app.lang());
    if ($("#help").hidden) { $("#app").inert = true; $("#help").hidden = false; $("#help").focus(); helpAt = performance.now(); } // never select the call button: a stray Enter would press it
  };
  // Only a person's own tap may open the dialler, and not one already on its way when this appeared.
  $("#dial").onclick = (e) => { if (!e.isTrusted || performance.now() - helpAt < 800) e.preventDefault(); };
  $("#dial").onkeydown = (e) => { if (e.key !== "Tab") e.preventDefault(); }; // a tap only, never a key
  $("#okay").onclick = () => { $("#help").hidden = true; $("#app").inert = false; if (on) $("#cover h2")?.focus({ preventScroll: true }); };
  const connect = async () => {
    if (line || ringing || !media?.getAudioTracks().length) return;
    ringing = true; back = false;
    const id = workout;
    try {
      const l = await call({ sound, mic: new MediaStream(media.getAudioTracks()), lang: voiceOf(app.lang()), mind: app.mind, ex: key, start: { trainer: stage.main, answers: prefs.answers, user: myNumber(), ...(memory && { resume: memory }) }, on: listen() });
      if (!on || id !== workout) return l.hangUp();
      line = l; sent = ""; connectedAt = performance.now(); $("#ear").hidden = false; if (!memory) $("#ear").textContent = t().listening; team();
    } catch { say(`${t().cantHear} ${t().stillCount}`); }
    finally { ringing = false; }
  };

  // Once per workout, whether you tap Stop or just close the page.
  const bank = () => {
    const { counted, refused } = sess.totals, id = workout;
    workout = "";
    if (demo || !id || !(counted + refused)) return null;
    prefs.last = { counted, key, ...(hurtToday && { hurt: true }) }; prefs.lifted[key] = plan.kilos; keep();
    record({ key, sets: sess.totals.sets, counted, kilos: ex.mode === "gym" ? plan.kilos : 0 }, new Date());
    return save({ workout: id, exercise: key, seconds: Math.round(total.ms / 1000), counted, refused, ...(stage.switches.length && { switches: stage.switches }) });
  };
  addEventListener("pagehide", () => { if (on) bank()?.catch(() => {}); });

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

  /** A new record: everyone gets a line. Anything else, and he hangs up as he always did. */
  const celebrate = (call, saving, totals) => {
    const mine = (cheering = { call, sound, spoke: false, timer: setTimeout(hush, 2500) });
    call.enough();
    Promise.resolve(saving).then(({ last, best }) => {
      if (cheering !== mine) return;
      if (finishLine({ ...totals, last, best }) !== "record") return hush();
      clearTimeout(mine.timer); mine.timer = setTimeout(hush, 30_000); mine.asked = true;
      call.record(totals.counted, best);
    }).catch(() => { if (cheering === mine) hush(); });
  };
  const cheer = (m) => {
    if (cheering.closing) return;
    if (m.type === "help") { hush(); return emergency(m.text); }
    if (m.type === "over" || (m.type === "say" && m.kind)) return hush();
    if (!cheering.asked) return;
    if (m.type === "say") { cheering.spoke = true; app.cheer(trainerOf(m.who), m.text); }
    else if (m.type === "state" && cheering.spoke) { clearTimeout(cheering.quiet); if (m.state === "listening") cheering.quiet = setTimeout(hush, 3000); }
  };
  /** Everyone stops, and the line closes. */
  const hush = () => {
    if (!cheering || cheering.closing) return;
    const { call, sound: theirs, timer, quiet } = cheering;
    cheering = { closing: true }; clearTimeout(timer); clearTimeout(quiet);
    call.hangUp(); theirs.close().catch(() => {}); cheering = null;
  };

  const finishUp = () => {
    if (!on) return;
    const totals = sess.totals, lastKilos = prefs.lifted[key], sore = hurtToday;
    const saving = bank();
    note(health());
    note(`${Math.round((1000 * frames) / (performance.now() - startedAt))} pictures a second, froze ${froze} times`);
    const best = line && !sore && totals.counted ? line : null; // he stays on the line only until we know if it's a record
    if (best) celebrate(best, saving, { ...totals, gap, kilos: plan.kilos, lastKilos }); else line?.hangUp();
    on = back = false; line = null; memory = null; came(""); setCover(""); music.stop(); $("#next").hidden = true;
    media?.getTracks().forEach((track) => track.stop()); media = null;
    $("video").srcObject = null; if (!best) sound.close(); awake?.release(); $("#double").innerHTML = "";
    $("#guide").hidden = $("#cue").hidden = $("#ear").hidden = $("#figure").hidden = true; $("#view").dataset.frame = "";
    if (!(totals.counted + totals.refused) && !sore) return app.left();
    app.done({ ...totals, demo, key, plan, hurt: sore, gap, lastKilos, saving });
  };

  /** Call this inside a tap: the sound, the song and the camera all need one. @param {string} exercise @param {import("./exercises.js").Plan} chosen @param {boolean} [show] a demo */
  const start = async (exercise, chosen, show = false) => {
    if (on || starting) return;
    starting = true; demo = show; hush();
    const was = stage.main;
    stage = floor(prefs.trainer); memory = null; tries = 0; called = ""; came(""); clearTimeout(noteTimer); noteTimer = 0;
    if (stage.main !== was) music.taste(songsOf(stage.main));
    key = exercise; ex = EXERCISES[key]; plan = chosen; squatting = key === "squat" || key === "barbell-squat";
    sess = session(plan); watch.reset(); total.reset(); hurtToday = false; cover = ""; sent = ""; restUp = false;
    // The workout comes on screen first, so the song's player is in view when it starts.
    const el = $("#workout");
    el.classList.remove("off", "R", "W", "jolt", "nosong", "good", "low"); el.classList.add("K"); el.classList.toggle("upward", GO[key] === "up"); el.classList.toggle("demo", demo); el.inert = false;
    $("#cover").hidden = true;
    for (const part of el.children) /** @type {HTMLElement} */ (part).inert = false;
    $("#ear").hidden = true; $("#cue").hidden = true; $("#guide").hidden = true;
    $("#figure").hidden = true;
    $("#figure").innerHTML = figure(ex.figure, 0, { gym: ex.mode === "gym" }); // the position to start in
    $("#pages [data-page='1']").textContent = t().cameraPage;
    mood = ""; wear(stage.who); draw(); app.paint(el); look("glare"); say(t().starting);
    $("#go").disabled = $("#pause").disabled = true;
    sound = new AudioContext(); // inside the tap, or iPhones stay silent
    turn(1); // the camera first, so you can find your spot
    sound.resume(); music.start(); // the same tap unlocks the song
    $("#work").focus({ preventScroll: true });
    const talk = !demo && (await app.talk);
    if (navigator.audioSession) navigator.audioSession.type = talk ? "play-and-record" : "playback";
    const audio = talk && { echoCancellation: true, noiseSuppression: true, autoGainControl: true }, video = { facingMode: "user", width: 640, height: 480 };
    try {
      for (const name in voices) delete voices[name];
      if (!demo && !seeing && navigator.onLine === false) throw Object.assign(new Error("offline"), { name: "Offline" });
      if (!demo) media = await navigator.mediaDevices.getUserMedia({ audio, video }).catch(() => navigator.mediaDevices.getUserMedia({ video })); // no mic: he can still count
      loadVoice(stage.who);
      if (media) { $("video").srcObject = new MediaStream(media.getVideoTracks()); await $("video").play(); }
      awake = await navigator.wakeLock?.request("screen").catch(() => null);
      counter = repCounter(key); skips = []; seenHeld = 0; moment = moods(); log.length = checks = 0; seenAt = frames = froze = 0; startedAt = performance.now(); workout = crypto.randomUUID();
      gap = daysAway(prefs.days, new Date());
      lastMove = talkedAt = performance.now();
      $("#next").hidden = $("#song").style.visibility === "hidden"; sung = 0;
      on = true;
      for (const track of media?.getTracks() ?? []) for (const what of ["ended", "mute", "unmute"]) track.addEventListener(what, () => on && note(`${track.kind} ${what}`));
      startSet();
      requestAnimationFrame(loop);
      if (demo) perform();
      watchHealth();
      connect();
      if (document.hidden) pause();
    } catch (e) {
      media?.getTracks().forEach((track) => track.stop()); media = null; $("video").srcObject = null; sound.close(); music.stop(); $("#next").hidden = true;
      note(`didn't start: ${e.name}`);
      app.problem({ NotAllowedError: "denied", SecurityError: "denied", NotFoundError: "missing", OverconstrainedError: "missing", Offline: "offline" }[e.name] ?? "failed");
    } finally { $("#go").disabled = $("#pause").disabled = false; starting = false; }
  };

  const loading = (text) => { if (on && !demo && !cover && sess.phase === "set") { cue(text); $("#cue").style.fontSize = "clamp(26px, 7vw, 52px)"; } };
  const get = () => watchBody($("video"), onBody, (text) => on && note(text), (p) => loading(fill(t().loading, { p: Math.round(p * 100) }))).then(() => { seeing = true; if (on) note("vision ready"); }, () => {
    loading(t().noNet); setTimeout(get, 3000);
  });
  get(); // from the first screen, so it's ready by the time you are
  addEventListener("offline", () => { if (on && !cover) say(t().wentOffline); });
  $("#rider").innerHTML = moustache;

  return {
    start,
    hush,
    log,
    /** Words on the parts that are always there. */
    dress() {
      const w = t();
      $("#work").textContent = w.work; $("#song").title = w.songTitle;
      $("#next").textContent = w.nextSong; $("#pause").textContent = w.pause; $("#onward").textContent = w.nextSet; $("#go").textContent = w.stop;
      for (const b of document.querySelectorAll("#pages button")) b.textContent = b.dataset.page === "0" ? w.songPage : w.cameraPage;
      $("#help-en").textContent = words("en").helpEnglish; // always English too, under whatever he says
      $("#okay").textContent = w.okay; $("#demo").textContent = w.demoWord;
    },
    /** For a bug report. */
    report: () => [`${demo ? "Demo" : "Live"}. ${key} ${plan.sets}x${plan.reps}. Counted ${sess.totals.counted}, refused ${sess.totals.refused}, ${app.lang()}`, ...log, ...[...skips, ...counter.skipped].map((s) => `skipped, depth ${s.depth.toFixed(2)}, ${(s.ms / 1000).toFixed(2)} s`), navigator.userAgent].join("\n"),
  };
}
