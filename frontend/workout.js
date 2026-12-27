// The workout itself: camera or his pace, counting, sets and rest, shouts, song, talking, pain, 112 and saving.
import { call, onset } from "./live.js";
import { watchBody } from "./pose.js";
import { LIMITS, squatCounter, trouble } from "./squat.js";
import { coach } from "./coach.js";
import { LANGUAGES, SPOKEN } from "./lines.js";
import { moods } from "./mood.js";
import { embed, jukebox, youtube } from "./songs.js";
import { save } from "./results.js";
import { face, moustache } from "./face.js";
import { figure, move } from "./figure.js";
import { EXERCISES } from "./exercises.js";
import { pace, restLeft, stopwatch } from "./pace.js";
import { panel } from "./panels.js";
import { session } from "./session.js";
import { attend, daysAway, keep, prefs } from "./prefs.js";
import { fill, voiceOf, words } from "./words.js";
const $ = (q) => document.querySelector(q);
const still = matchMedia("(prefers-reduced-motion: reduce)");

/**
 * `done` gets how it went, `left` is Stop before anything happened, `problem` is a workout that couldn't start.
 * @param {{ lang: () => string, mind: string, talk: Promise<boolean>, paint: (el: Element) => void, done: (result: any) => void, left: () => void, problem: (kind: string) => void }} app
 */
export function workouts(app) {
  const t = () => words(app.lang());
  const say = (text) => {
    if (cover === "hurt" && $("#said")) $("#said").textContent = text;
    if ($("#say").textContent !== text) { $("#say").textContent = text; $("#say").className = text.length > 45 ? "long" : ""; }
  };
  const log = [], voices = {}, watch = stopwatch(), total = stopwatch();
  let counter = squatCounter(), sound, media, line = null, ringing = false, back = false, on = false, sess = session({ sets: 1, reps: 1 });
  let key = "squat", ex = EXERCISES.squat, plan = { sets: 3, reps: 8, kilos: 0 }, sees = true;
  /** @type {"" | "pause" | "quit" | "hurt"} */ let cover = "";
  let problem = "", problemAt = 0, startedAt = 0, checks = 0, lastMove = 0, talkedAt = 0, frameAt = 0, awake, playing, told = "", lastHeard = "", seenAt = 0, frames = 0, froze = 0, connectedAt = 0;
  let starting = false, seeing = false, hurtToday = false, mood = "", moodTimer = 0, sent = "", beats = 0, restUp = false, gap = 0, workout = "";

  const lines = () => LANGUAGES[voiceOf(app.lang())];
  const load = (name) => fetch(`/voice/${voiceOf(app.lang())}/${name}.mp3`).then((r) => r.arrayBuffer()).then((b) => sound.decodeAudioData(b)).then((b) => (voices[name] = b)).catch(() => {});

  /** His face in the corner. A passing look goes back to the usual one: a glare, or calm when you hurt. */
  const look = (next, ms = 0) => {
    clearTimeout(moodTimer);
    if (ms) moodTimer = setTimeout(() => { $("#workout").classList.replace("R", "K"); $("#workout").classList.remove("good"); $("#workout").classList.remove("jolt"); look(cover === "hurt" ? "worry" : "glare"); }, ms);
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
  /** A soft note of our own: the end of a rest, or each rep he paces. */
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
    show: (s) => { songOk(true); $("#next").hidden = !on; nowPlaying(); if (on) note(`song: ${s.title}`); },
    stuck: (yes) => { if (yes) { note("the song didn't start"); $("#now").textContent = t().tapSong; } else nowPlaying(); },
    gone: () => { note("YouTube won't play here"); songOk(false); $("#next").hidden = true; $("#now").textContent = t().noSong; tellSong(); },
  });
  $("#song").src = embed(music.song.id); nowPlaying();
  youtube($("#song"), { ready: () => music.ready(), state: (s) => { if (on && s < 4) note(`song ${["", "ended", "playing", "paused", "loading"][s + 1] || "waiting"}`); music.state(s); tellSong(); }, broken: (code) => { note(`that song won't play here (${code})`); music.broken(code); } }).then((p) => { yt = p; }).catch(() => {});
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
    const buffer = voices[name];
    if (!buffer) return false;
    music.hold("shout", buffer.duration * 1000);
    if (line) line.interject(buffer, lines()[name]);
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
    $("#onward").hidden = !rest;
    $("#count").setAttribute("aria-label", rest ? w.rest : sees ? w.counted : ex.holds ? w.secondsDone : w.repsDone);
    if (rest) $("#guide").hidden = true;
  };
  /** Ustad hears which set this is and how far along, whenever that changes. */
  const tell = () => {
    const now = { set: sess.set, sets: sess.sets, target: sess.target, state: /** @type {"set" | "rest" | "pause"} */ (cover ? "pause" : sess.phase === "rest" ? "rest" : "set"), done: sess.done };
    const next = JSON.stringify(now);
    if (line && next !== sent) { sent = next; line.plan(now); }
  };

  const startSet = () => {
    watch.reset(); beats = 0; restUp = false; lastMove = performance.now();
    music.release("rest"); turn(1); draw();
    $("#cue").style.removeProperty("--t");
    if (sees) { cue(`↓ ${t().down}`); say(sess.set > 1 ? t().go1 : t().place); }
    else { say(/** @type {Record<string, string>} */ (t().exercise)[key]); paced(0); }
    tell();
  };
  /** Seconds of rest left, as big as the count was. */
  const countdown = (left) => { $("#count").textContent = left; };
  const startRest = () => {
    watch.reset(); restUp = false; turn(0); draw();
    $("#cue").style.removeProperty("--t");
    $("#workout").classList.remove("low");
    countdown(restLeft(0)); cue(t().rest);
    say(hurtToday ? t().rest : sess.set === sess.sets - 1 ? t().lastSet : t().restTitle);
    look("calm"); tell();
  };

  /** One rep, or one second of a hold, or a half one he refuses. */
  const rep = (kind) => {
    const { counted, refused } = sess.totals;
    if (!(counted + refused)) { prefs.days = attend(prefs.days, new Date()); keep(); }
    const end = sess.rep(kind);
    draw();
    return end;
  };
  const after = (end) => {
    if (end === "rest") startRest();
    else if (end === "done") { const id = workout; setTimeout(() => { if (on && id === workout) finishUp(); }, 900); } // a moment to see the last one
  };

  // What's in the way, in big letters where you can read it from across the room. His words can't cover it.
  const guide = (body, now) => {
    const seen = trouble(body) ?? (counter.ready ? "" : "still");
    if (seen !== problem) { problem = seen; problemAt = now; }
    const stuck = problem && (now - problemAt > 700 || !counter.ready) ? problem : ""; // a blink isn't worth a word
    if (stuck !== told) { told = stuck; note(stuck ? `lost you: ${words("en")[stuck]}` : "sees you"); }
    const low = !stuck && counter.cue === "up";
    $("#guide").hidden = false;
    $("#guide").style.opacity = stuck ? 0.4 : 1;
    $("#guide").style.setProperty("--p", Math.max(0, Math.min(1, counter.progress)));
    $("#workout").classList.toggle("low", low);
    cue(stuck ? t()[stuck] : low ? `↑ ${t().up}` : counter.progress > 0.6 ? `↓ ${t().more}` : `↓ ${t().down}`);
  };
  const lower = coach(() => {
    if (!shout("short")) return;
    say(t().short); react("short");
    note(`shouted ${Math.round(performance.now() - frameAt + 1000 * (sound.outputLatency || sound.baseLatency || 0))} ms after the camera saw it`);
    line?.rep("short", sess.totals.counted, sess.totals.refused);
  });
  const onBody = (body, now) => {
    if (!on || !sees) return;
    const frozen = seenAt ? now - seenAt : 0, mid = counter.progress > 0.2;
    seenAt = now; frames++;
    const active = !cover && sess.phase === "set";
    if (frozen > LIMITS.blind) { // the device hung. Say so, and don't blame you for it
      froze++;
      if (froze <= 20) note(`froze for ${Math.round(frozen)} ms${mid ? ", mid-squat" : ""}`);
      if (mid && active) say(t().froze);
    }
    const seen = counter.see(body, now); // always, so he doesn't lose you during a rest
    if (!active) return void (lastMove = now); // resting, paused or hurt: no counting, no shouting
    guide(body, now);
    frameAt = now;
    lower(counter, seen, performance.now() - now);
    if (seen) {
      note(`${seen.kind}, depth ${seen.depth.toFixed(2)}, ${(seen.ms / 1000).toFixed(1)} s, legs ${counter.legs}`);
      const end = rep(seen.kind);
      say(seen.kind === "counted" ? "✓" : t().halfLine);
      react(seen.kind);
      line?.rep(seen.kind, sess.totals.counted, sess.totals.refused);
      checks = 0;
      const what = moment(seen.kind, now);
      if (what && line && !end) { note(`told him: ${what}`); line.quiet(what); }
      if (back) connect();
      after(end);
      tell();
    }
    if (seen || counter.progress > 0.3) lastMove = now;
    // Quiet for a while: he checks on you, three times at most until you squat again.
    else if (checks < 3 && now - Math.max(lastMove, talkedAt) > 12000) {
      checks++; lastMove = now;
      if (line) line.quiet(told === "nobody" || told === "feet" ? "gone" : "still"); else if (counter.ready && shout("idle")) { say(t().idleLine); look("glare"); }
    }
  };

  /** Runs while a workout is on: rest counting down, and the figure keeping time. */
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
      restUp = true; tone(520, 0.8); music.hold("rest"); cue(t().restOver); say(fill(t().setOf, { n: sess.set + 1, m: sess.sets }));
      note("rest over");
    } else if (!sees && sess.phase === "set") paced(ms);
  };
  const paced = (ms) => {
    const w = t(), at = pace(ms, ex);
    move($("#figure"), ex.figure, still.matches ? Math.round(at.d) : at.d, { gym: ex.mode === "gym" });
    $("#workout").dataset.state = at.wait ? "ready" : "set";
    if (at.wait) { $("#count").textContent = at.wait; return cue(w.getReady); }
    $("#count").textContent = sess.done;
    while (beats < at.done && sess.phase === "set") {
      beats++;
      const end = rep("counted");
      if (!ex.holds) tone(760, 0.12);
      else if (end) tone(760, 0.5);
      if (back) connect();
      after(end);
    }
    if (sess.phase !== "set") return tell();
    cue(ex.holds ? w.hold : ms < 6500 ? w.go1 : w.inTime);
    $("#cue").style.setProperty("--t", String(ex.holds ? sess.done / sess.target : at.d));
    tell();
  };

  /** Covers the workout: paused, about to quit, or hurt. Empty takes it away. @param {"" | "pause" | "quit" | "hurt"} kind */
  const setCover = (kind) => {
    cover = kind;
    const el = $("#cover");
    for (const part of $("#workout").children) if (part !== el && part.id !== "work") /** @type {HTMLElement} */ (part).inert = !!kind;
    el.hidden = !kind;
    if (kind) {
      const view = panel(kind, { w: t(), set: sess.set, sets: sess.sets, left: sess.target - sess.done, calm: hurtToday });
      el.className = view.colour; el.innerHTML = view.html; el.scrollTop = 0;
      el.querySelector("h2").focus({ preventScroll: true });
    } else { el.innerHTML = ""; lastMove = talkedAt = performance.now(); }
    tell();
  };
  const pause = () => {
    if (!on || cover || sess.phase === "done") return;
    music.hold("pause"); playing?.stop(); note("paused"); setCover("pause");
  };
  /** Only ever from a tap, so a phone lets the sound and the camera start again. */
  const resume = () => {
    setCover(""); music.release("pause"); sound.resume();
    if (sees) $("video").play().catch(() => {});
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
  $("#onward").onclick = () => { if (on && !cover && sess.next()) { sound.resume(); if (sees) $("video").play().catch(() => {}); look("glare"); startSet(); } };
  $("#go").onclick = stopAsked;
  addEventListener("visibilitychange", () => {
    if (!on) return;
    if (document.hidden) pause(); // time away doesn't count, and nothing paces an empty screen
    else navigator.wakeLock?.request("screen").then((lock) => (awake = lock), () => {});
  });

  const listen = () => {
    return (m) => {
      if (m.type === "heard" && m.final) lastHeard = m.text;
      if (m.type !== "timing") talkedAt = performance.now();
      if (m.type === "state") m.state === "listening" ? music.release("him") : music.hold("him");
      if (m.type === "heard" && sung < 2) music.hold("you", 2500);
      if (m.type === "skip" && music.song) sung++; else if (m.type === "say") sung = 0;
      if (m.type === "state") { if (m.state !== "thinking") $("#ear").textContent = t()[m.state]; }
      else if (m.type === "ready") { if (sees) line?.rep("counted", sess.totals.counted, sess.totals.refused); sent = ""; tell(); tellSong(); }
      else if (m.type === "song") { if (cover !== "hurt" && music.order(m)) { note(`Ustad: song ${m.do}${m.by ? ` ${m.by} s` : ""}${m.id ? ` ${music.song.title}` : ""}. Last heard: ${lastHeard}`); if (m.do === "jump") say(`${m.by > 0 ? "⏩ +" : "⏪ −"}${Math.abs(m.by)} s`); } }
      else if (m.type === "heard") $("#ear").textContent = m.text;
      else if (m.type === "help") emergency(m.text);
      else if (m.type === "say") {
        if (m.kind && cover !== "hurt") { note(`paused, he thought you were hurt. Heard: ${lastHeard}`); hurt(); }
        else if (m.kind) music.hold("hurt");
        say(m.text);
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
      const l = await call({ sound, mic: new MediaStream(media.getAudioTracks()), lang: voiceOf(app.lang()), mind: app.mind, ex: key, on: listen() });
      if (!on || id !== workout) return l.hangUp();
      line = l; sent = ""; connectedAt = performance.now(); $("#ear").hidden = false; $("#ear").textContent = t().listening;
    } catch { say(`${t().cantHear} ${t().stillCount}`); }
    finally { ringing = false; }
  };

  // Once per workout, whether you tap Stop or just close the page.
  const bank = () => {
    const { counted, refused } = sess.totals, id = workout;
    workout = "";
    if (!id || !(counted + refused)) return null;
    prefs.last = { counted, key, ...(hurtToday && { hurt: true }) }; prefs.lifted[key] = plan.kilos; keep();
    return save({ workout: id, exercise: key, seconds: Math.round(total.ms / 1000), counted, refused });
  };
  addEventListener("pagehide", () => { if (on) bank()?.catch(() => {}); });

  // A browser can silently pause the camera or our sound when another player starts. Write it down, and start them again.
  const health = () => `${sees ? `camera ${$("video").paused ? "paused" : "on"} at ${$("video").currentTime.toFixed(1)} s, ` : ""}sound ${sound.state} at ${sound.currentTime.toFixed(1)} s, ${frames} pictures checked`;
  const watchHealth = () => {
    const mine = sound; let last = performance.now(), ticks = 0;
    $("video").onpause = () => { if (on && sees) { note("the browser paused the camera"); $("video").play().catch(() => note("the camera didn't restart")); } };
    mine.onstatechange = () => { if (on && mine === sound) { note(`sound ${mine.state}`); if (mine.state !== "running") mine.resume().catch(() => {}); } };
    const timer = setInterval(() => {
      if (!on || mine !== sound) return clearInterval(timer);
      const now = performance.now(), late = now - last - 1000; last = now; ticks++;
      if (late > 700) note(`the whole page was stuck for ${Math.round(late)} ms`);
      if (ticks === 3 || ticks % 10 === 0) note(health());
    }, 1000);
  };

  const finishUp = () => {
    if (!on) return;
    const totals = sess.totals, lastKilos = prefs.lifted[key], sore = hurtToday;
    const saving = bank();
    note(health());
    if (sees) note(`${Math.round((1000 * frames) / (performance.now() - startedAt))} pictures a second, froze ${froze} times`);
    on = back = false; line?.hangUp(); line = null; setCover(""); music.stop(); $("#next").hidden = true;
    media?.getTracks().forEach((track) => track.stop()); media = null;
    $("video").srcObject = null; sound.close(); awake?.release();
    $("#guide").hidden = $("#cue").hidden = $("#ear").hidden = true;
    if (!(totals.counted + totals.refused) && !sore) return app.left();
    app.done({ ...totals, key, plan, hurt: sore, gap, lastKilos, saving });
  };

  /** Call this inside a tap: the sound, the song and the camera all need one. @param {string} exercise @param {import("./exercises.js").Plan} chosen */
  const start = async (exercise, chosen) => {
    if (on || starting) return;
    starting = true;
    key = exercise; ex = EXERCISES[key]; plan = chosen; sees = !!ex.sees;
    sess = session(plan); watch.reset(); total.reset(); hurtToday = false; cover = ""; sent = ""; restUp = false; beats = 0;
    // The workout comes on screen first, so the song's player is in view when it starts.
    const el = $("#workout");
    el.classList.remove("off", "R", "W", "jolt", "nosong", "good", "low"); el.classList.add("K"); el.classList.toggle("paced", !sees); el.inert = false;
    $("#cover").hidden = true;
    for (const part of el.children) /** @type {HTMLElement} */ (part).inert = false;
    $("#ear").hidden = true; $("#cue").hidden = true; $("#guide").hidden = true;
    $("video").hidden = !sees; $("#figure").hidden = sees;
    if (!sees) $("#figure").innerHTML = figure(ex.figure, 0, { gym: ex.mode === "gym" });
    $("#pages [data-page='1']").textContent = sees ? t().cameraPage : t().work;
    draw(); app.paint(el); mood = ""; look("glare"); say(t().starting);
    $("#go").disabled = $("#pause").disabled = true;
    sound = new AudioContext(); // inside the tap, or iPhones stay silent
    turn(1); // the camera or the figure first, so you can find your spot
    sound.resume(); music.start(); // the same tap unlocks the song
    $("#work").focus({ preventScroll: true });
    const talk = await app.talk;
    if (navigator.audioSession) navigator.audioSession.type = talk ? "play-and-record" : "playback";
    const audio = talk && { echoCancellation: true, noiseSuppression: true, autoGainControl: true }, video = { facingMode: "user", width: 640, height: 480 };
    try {
      for (const name in voices) delete voices[name];
      if (sees) {
        if (!seeing && navigator.onLine === false) throw Object.assign(new Error("offline"), { name: "Offline" });
        media = await navigator.mediaDevices.getUserMedia({ audio, video }).catch(() => navigator.mediaDevices.getUserMedia({ video })); // no mic: he can still count
        SPOKEN.forEach(load);
        $("video").srcObject = new MediaStream(media.getVideoTracks()); await $("video").play();
      } else media = audio ? await navigator.mediaDevices.getUserMedia({ audio }).catch(() => null) : null; // no camera for these
      awake = await navigator.wakeLock?.request("screen").catch(() => null);
      counter = squatCounter(); moment = moods(); log.length = checks = 0; problem = told = ""; seenAt = frames = froze = 0; startedAt = performance.now(); workout = crypto.randomUUID();
      gap = daysAway(prefs.days, new Date());
      lastMove = talkedAt = performance.now();
      $("#next").hidden = $("#song").style.visibility === "hidden"; sung = 0;
      on = true;
      for (const track of media?.getTracks() ?? []) for (const what of ["ended", "mute", "unmute"]) track.addEventListener(what, () => on && note(`${track.kind} ${what}`));
      startSet();
      requestAnimationFrame(loop);
      watchHealth();
      connect();
      if (document.hidden) pause();
    } catch (e) {
      media?.getTracks().forEach((track) => track.stop()); media = null; $("video").srcObject = null; sound.close(); music.stop(); $("#next").hidden = true;
      note(`didn't start: ${e.name}`);
      app.problem({ NotAllowedError: "denied", SecurityError: "denied", NotFoundError: "missing", OverconstrainedError: "missing", Offline: "offline" }[e.name] ?? "failed");
    } finally { $("#go").disabled = $("#pause").disabled = false; starting = false; }
  };

  const loading = (text) => { if (on && sees && !cover && sess.phase === "set") { cue(text); $("#cue").style.fontSize = "clamp(26px, 7vw, 52px)"; } };
  const get = () => watchBody($("video"), onBody, (text) => on && note(text), (p) => loading(fill(t().loading, { p: Math.round(p * 100) }))).then(() => { seeing = true; if (on) note("vision ready"); }, () => {
    loading(t().noNet); setTimeout(get, 3000);
  });
  get(); // from the first screen, so it's ready by the time you are
  addEventListener("offline", () => { if (on && sees && !cover) say(t().wentOffline); });
  $("#rider").innerHTML = moustache;

  return {
    start,
    log,
    /** Words on the parts that are always there. */
    dress() {
      const w = t();
      $("#work").textContent = w.work; $("#song").title = w.songTitle;
      $("#next").textContent = w.nextSong; $("#pause").textContent = w.pause; $("#onward").textContent = w.nextSet; $("#go").textContent = w.stop;
      for (const b of document.querySelectorAll("#pages button")) b.textContent = b.dataset.page === "0" ? w.songPage : w.cameraPage;
      $("#help-en").textContent = words("en").helpEnglish; // always English too, under whatever he says
      $("#okay").textContent = w.okay;
    },
    /** For a bug report. */
    report: () => [`Live. ${key} ${plan.sets}x${plan.reps}. Counted ${sess.totals.counted}, refused ${sess.totals.refused}, ${app.lang()}`, ...log, ...counter.skipped.map((s) => `skipped, depth ${s.depth.toFixed(2)}, ${(s.ms / 1000).toFixed(2)} s`), navigator.userAgent].join("\n"),
  };
}
