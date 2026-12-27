// A phone call with Ustad. The browser holds one WebSocket to us; we hold one to Saaras (ears),
// one to Bulbul (voice) and stream Token Factory (mind). The key never leaves the Worker.
import { LANGUAGES } from "../frontend/lines.js";
import type { Env } from "./index.ts";
import { DEFAULT_MIND, EARS, MINDS, MODEL, MOODS, SPEAKER, muse, type Message } from "./sarvam.ts";
import { HELP, NOTES, URGENT, numbers, order, rules, today, type Order, type Plan, type Song } from "./talk.ts";
import { address, hash, ours } from "./workouts.ts";
import { SONGS } from "../frontend/songs.js";
import { EXERCISES, RANGE } from "../frontend/exercises.js";

export const SILENCE = 200; // ms of quiet before Saaras says you've stopped
const HOLD = 300; // ms more before he opens his mouth, in case you only paused
const LOUD = 0.03; // mic loudness (RMS, 0 to 1) that sounds like you've started again
const RATE = 24000; // his voice, samples a second
const MS_PER_CHAR = 65; // roughly how long one written letter takes him to say
export const MAX_MS = 3 * 60_000, IDLE_MS = 40_000, SEEN_IDLE_MS = 90_000, KEEP = 8;
// More than a real phone ever sends: sound a little faster than it's spoken, and a few messages a second.
const EARLY_MS = 5000, BYTES_PER_MS = 32, BURST = 100, PER_SECOND = 20;
const ALL_USED = "Ustad has talked enough for today. Try tomorrow.", MINE_USED = "You've talked enough for today. Try tomorrow.";

// ---- Turn-taking: plain functions, no network. ----

/** Words as we compare them: no punctuation, and spellings Saaras varies are folded together. */
export const words = (text: string) =>
  text.normalize("NFD").toLowerCase().replace(/[\u093c\u0901\u0902]/g, "").replace(/\u0940/g, "\u093f").replace(/\u0942/g, "\u0941")
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, " ").trim().split(" ").filter(Boolean);
const set = (list: string) => new Set(words(list));
const STOP = set("रुको रुक रुकिए बस स्टॉप चुप ruko ruk bas stop wait থামো நிறுத்து ఆపు थांब રોકો ನಿಲ್ಲಿಸು നിർത്തൂ ਰੁਕੋ ରୁହ");
// Sounds people make while listening. None of them means "stop talking".
const NODS = set("हां हाँ हा हम्म हम हूँ हूं अच्छा अच्चा ठीक है जी ओके अरे अ आ ए ओ उ वाह सही क्या haan han ha hmm hm mm uh um achha acha accha theek thik hai ji ok okay yes yeah oh wah sahi হ্যাঁ হুম ஆமா ம் అవును హూ हो હા ಹೌದು അതെ ਹਾਂ ହଁ");
// Counting your own squats out loud isn't talking to him.
const COUNTS = set("एक दो तीन चार पांच पाँच छह छः छे सात आठ नौ दस ग्यारह बारह तेरह चौदह पंद्रह सोलह सत्रह अठारह उन्नीस बीस वन टू थ्री फोर फाइव सिक्स सेवन एट नाइन टेन ek do teen char paanch chhe saat aath nau das one two three four five six seven eight nine ten");
// The same word, or the same stem: Saaras often hears his "मोटिवेट" as "मोटिवेशन".
const near = (a: string, b: string) => {
  const short = Math.min(a.length, b.length);
  let same = 0;
  while (same < short && a[same] === b[same]) same++;
  return a === b || (same >= 3 && same >= short * 0.75);
};

export type Verdict = "nothing" | "echo" | "nod" | "wait" | "interrupt";
/** What did that transcript mean, heard while he was saying `saying`? "wait": not enough words yet. */
export function classify(text: string, saying: string, { done = false, guarded = false, busy = false } = {}): Verdict {
  const all = words(text);
  if (!all.length) return "nothing";
  // A partial's last word is often only half there.
  const his = words(saying), fresh = all.filter((w, i) => !his.some((h) => near(w, h) || (!done && i === all.length - 1 && h.startsWith(w))));
  if (fresh.length && (URGENT.test(text) || fresh.some((w) => STOP.has(w)))) return "interrupt";
  if (fresh.length <= all.length * 0.4) return "echo";
  const real = fresh.filter((w) => !NODS.has(w) && !(busy && (COUNTS.has(w) || /^\d+$/.test(w))) && !(w.length > 1 && [...NODS].some((n) => n.length > w.length && n.startsWith(w))));
  if (!real.length) return "nod";
  if (guarded) return real.length >= 4 ? "interrupt" : "wait"; // HELP and CARE: a noise can't talk over them
  // Some of his own words in there? It may be a garbled echo, so wait for a second new word.
  return real.length >= 2 || (fresh.length === all.length && real[0].length >= 3) || done ? "interrupt" : "wait";
}

/** The same thing said: a trailing "ना" the partial missed doesn't count. */
const same = (a: string, b: string) => { const key = (s: string) => words(s).filter((w) => !set("ना na").has(w)).join(" "); return key(a) === key(b); };

const plain = (s: string) => s.replace(/[*_#`"“”]|\p{Extended_Pictographic}|[\u200d\ufe0f]/gu, "").replace(/\s+/g, " ").trim();

/** Cuts the model's stream into pieces fit to speak, and keeps the CARE, HELP, SKIP and SONG: markers off his tongue. */
export function clauses() {
  let held = "", opened = false, sent = 0, spoken = 0, sentences = 0;
  const out = { kind: false, help: false, skip: false, full: false, song: "" };
  const take = (piece: string, rest: string) => {
    held = rest;
    const text = plain(piece);
    if (!/[\p{L}\p{N}]/u.test(text)) return "";
    sent++; spoken += words(text).length;
    const ends = /[।.!?]$/.test(text);
    if (ends) sentences++;
    // The 20-word limit, kept by force. A CARE reply gets room to say "see a doctor".
    out.full = sentences >= (out.kind ? 3 : 2) || (ends && spoken >= (out.kind ? 30 : 18)) || spoken >= (out.kind ? 40 : 26);
    return text;
  };
  return Object.assign(out, {
    /** @returns the pieces that are ready */
    push(delta: string, end = false): string[] {
      held += delta;
      if (/\bHELP\b/.test(held)) out.help = true;
      if (out.help || out.skip || out.full) return [];
      // "SONG:NEXT;" is an order for the phone, wherever he puts it. Take it out, and wait for the rest of a half-written one.
      let later = "";
      const from = held.search(/[*`[(]*\bSONG\s*:/i);
      if (from >= 0) {
        const mark = /^[*`[(]*SONG\s*:([^;\n\])]*)(?:[;\n\])]+[*`]*|$)/i.exec(held.slice(from))!, whole = end || mark[0].length < held.length - from || /[;\n\])]$/.test(mark[0]);
        if (whole) { out.song ||= mark[1].trim(); held = `${held.slice(0, from)} ${held.slice(from + mark[0].length)}`; return this.push("", end); }
        later = held.slice(from); held = held.slice(0, from);
        if (!held.trim()) { held = later; return []; }
      }
      if (!opened) { // hold the first letters back until we know they aren't a marker
        const start = held.replace(/^[\s*"'“]+/, ""), head = start.toUpperCase();
        if (!end && head.length <= 4 && ["CARE", "HELP", "SKIP"].some((m) => m.startsWith(head))) return [];
        if (head.startsWith("HELP")) return (out.help = true), [];
        if (/^SKIP\b/.test(head)) return (out.skip = true), [];
        if (/^CARE\b/.test(head)) {
          const after = start.slice(4).replace(/^[\s:*.!-]+/, "");
          if (!after && !end) return [];
          out.kind = true; held = after;
        }
        opened = true;
      }
      const ready: string[] = [];
      while (!out.full) {
        // The first piece goes at the first comma, so he starts early. After that, whole sentences.
        const found = (sent ? /^[\s\S]*?[।.!?]+(?=\s)/ : /^[\s\S]{5,}?[,।.!?—;:]+(?=\s)/).exec(held)?.[0].length;
        const cut = found ?? (held.length > (sent ? 140 : 45) ? held.lastIndexOf(" ") : 0);
        if (cut <= 0) break;
        const text = take(held.slice(0, cut), held.slice(cut));
        if (text) ready.push(text);
      }
      if (end && !out.full) { const text = take(held, ""); if (text) ready.push(text); }
      held += later;
      return ready;
    },
  });
}

/** The part of a reply you actually heard, cut at a word. */
export function heardPart(text: string, playedMs: number, totalMs: number): string {
  const part = totalMs > 0 ? Math.min(1, playedMs / totalMs) : 0;
  if (part >= 0.95) return text;
  const cut = text.slice(0, Math.round(text.length * part));
  return cut.slice(0, Math.max(0, cut.lastIndexOf(" ")));
}

// ---- One call. ----

export type Voice = { send(o: object): void; close(): void };
export type Line = {
  browser(data: object | Uint8Array): void;
  ears(data: ArrayBuffer): void;
  voice(onMessage: (m: any) => void, onClose: () => void): Voice;
  think(messages: Message[], signal: AbortSignal): AsyncIterable<string>;
  charge(): Promise<boolean | "mine">; // one minute from the day's allowance. "mine": only yours is used up
  open(): Promise<void>; // the ears
  close(): void; // every socket
};
type Exchange = { user: string; said: string; did?: string }; // did: his order for the song
type Turn = {
  id: number; user: string; guess: boolean; confirmed: boolean; released: boolean; guarded: boolean;
  text: string; audio: Uint8Array[]; audioMs: number; startedAt: number; playedMs: number | null;
  asked: number; finals: number; written: boolean; finished: boolean; voiced: boolean;
  stop: AbortController; endAt: number; times: Record<string, number>; past?: Exchange;
  song: string; ordered: boolean; note: boolean; before: string; heard: string; held: [string, boolean][]; // a guess isn't voiced until the transcript agrees
};
type FromBrowser = { type?: string; turn?: number; ms?: number; kind?: string; counted?: number; refused?: number; lasts?: number; said?: string; id?: string; playing?: boolean; at?: number; length?: number; set?: unknown; sets?: unknown; target?: unknown; state?: unknown; done?: unknown };

/** A number from the page, made whole and kept in range. Anything else is nothing. */
const within = (n: unknown, [low, high]: number[]) => (typeof n === "number" && Number.isFinite(n) ? Math.min(high, Math.max(low, Math.round(n))) : null);

export class Call {
  line: Line; lang: string; now: () => number;
  history: Exchange[] = [];
  song: (Song & { since: number }) | undefined;
  turn: Turn | null = null; old: Turn | null = null; count = 0;
  voice: Voice | null = null; voiceTurn: Turn | null = null;
  began = 0; active = 0; minutes = 0; over = false; ready = false;
  partial = ""; uttering = false; ducked = false; heardAt = 0; endAt = 0; loudAt = 0; finishedAt = 0;
  bytes = 0; messages = 0; // how much the page has sent
  notes = 0; notedAt = -Infinity; // how often he spoke up because you went quiet
  carry = ""; // words he never answered, because you carried on talking
  reps: { counted: number; refused: number; short: boolean } | null = null; // the latest from the camera, if any
  repAt = -Infinity; // when the last squat finished
  ex: string; // which exercise, always one of ours
  plan: Plan | undefined; // where the workout is, if the page says
  shout = { said: "", until: 0 }; // a recorded line the phone played by itself

  constructor(line: Line, lang: string, now: () => number = Date.now, ex = "squat") {
    this.line = line; this.lang = lang; this.now = now;
    this.ex = Object.hasOwn(EXERCISES, ex) ? ex : "squat";
  }

  async start() {
    this.began = this.active = this.now();
    if (!(await this.paid())) return;
    this.minutes = 1;
    try { await this.line.open(); this.freshVoice(); } catch (e) {
      console.error(e instanceof Error ? e.message : "no line");
      return this.end("Ustad can't pick up right now. Try again.");
    }
    if (this.over) return this.line.close();
    this.ready = true;
    this.line.browser({ type: "ready" });
    this.state("listening");
  }

  /** Takes a minute, or ends the call and says why. */
  private async paid() {
    const yes = await this.line.charge().catch(() => false);
    if (yes !== true) this.end(yes === "mine" ? MINE_USED : ALL_USED);
    return yes === true;
  }

  /** @param again he comes back by himself when you do */
  end(reason = "", again = false) {
    if (this.over) return;
    this.over = true;
    this.turn?.stop.abort();
    if (reason || again) this.line.browser({ type: "bye", reason, again });
    this.voice?.close();
    this.line.close();
  }

  /** Your microphone: 16-bit mono at 16 kHz. */
  mic(pcm: ArrayBuffer) {
    if (!this.ready || this.over || pcm.byteLength > 16_000 || pcm.byteLength % 2) return;
    // Sarvam charges for every second of sound, so nobody can send an hour of it in a minute.
    if (this.bytes + pcm.byteLength > (this.now() - this.began + EARLY_MS) * BYTES_PER_MS) return;
    this.bytes += pcm.byteLength;
    const samples = new Int16Array(pcm);
    let sum = 0;
    for (const s of samples) sum += s * s;
    if (Math.sqrt(sum / (samples.length || 1)) / 32768 > LOUD) this.loudAt = this.now();
    this.line.ears(pcm);
  }

  fromBrowser(m: FromBrowser) {
    if (this.over || !m) return;
    if (++this.messages > BURST + ((this.now() - this.began) / 1000) * PER_SECOND) return this.end(); // no page of ours talks this much
    if (m.type === "song") {
      const song = SONGS.find((s) => s.id === m.id), sec = (n: unknown) => (typeof n === "number" && n >= 0 && n < 36_000 ? n : 0);
      return void (this.song = song && { title: song.title, by: song.by, playing: m.playing === true, at: sec(m.at), length: sec(m.length), since: this.now() }); // only from our own list, so a page can't put words in the prompt
    }
    if (m.type === "plan") return this.follow(m);
    if (m.type === "rep") { // facts for his next reply. A rep never makes him talk by itself.
      const count = (n: unknown) => Number.isInteger(n) && (n as number) >= 0 && (n as number) <= 999;
      if (["counted", "refused", "short"].includes(m.kind!) && count(m.counted) && count(m.refused)) {
        if (this.reps) this.repAt = this.active = this.now(); // the first one only says the camera is on
        this.reps = { counted: m.counted!, refused: m.refused!, short: m.kind === "short" };
      }
      return;
    }
    if (m.type === "quiet") { // you stopped moving and talking: he checks on you, but not forever
      const now = this.now();
      if (this.plan && this.plan.state !== "set") return; // resting or paused: quiet is fine
      if (!Object.hasOwn(NOTES, m.kind!) || (EXERCISES[this.ex].holds && m.kind !== "still" && m.kind !== "gone") || this.turn || this.uttering || !this.ready || this.notes >= 12 || now - this.notedAt < 10_000) return;
      this.notes++; this.notedAt = now;
      return this.begin(NOTES[m.kind as keyof typeof NOTES], false, true);
    }
    const turn = [this.turn, this.old].find((t) => t && t.id === m.turn);
    const ms = typeof m.ms === "number" && m.ms >= 0 ? m.ms : null;
    if (turn && ms !== null) {
      turn.playedMs = ms;
      if (turn === this.old && turn.past) turn.past.said = this.said(turn);
      if (m.type === "done" && turn === this.turn && turn.finished) this.settle();
    }
    if (m.type === "interject") { // the phone shouted over him: keep only what he'd said
      const lasts = Math.min(10_000, Math.max(0, Number(m.lasts) || 0));
      this.shout = { said: String(m.said ?? "").slice(0, 120), until: this.now() + lasts };
      if (turn && turn === this.turn && turn.released) this.interrupt();
    }
  }

  /** The workout moved on. Like a rep, only facts for his next reply. */
  private follow(m: FromBrowser) {
    const state = m.state, sets = within(m.sets, RANGE.sets), set = within(m.set, [1, sets ?? 1]), done = within(m.done, [0, 999]);
    const target = within(m.target, EXERCISES[this.ex].holds ? RANGE.seconds : RANGE.reps);
    if ((state !== "set" && state !== "rest" && state !== "pause") || sets === null || set === null || target === null || done === null) return;
    const was = this.plan;
    this.plan = { set, sets, target, state, done };
    if (was && JSON.stringify(was) !== JSON.stringify(this.plan)) this.active = this.now();
    // A nudge still on its way would tell a resting person they've stopped.
    if (state !== "set" && this.turn?.note && !this.turn.released) { this.drop(); this.carry = ""; this.state("listening"); }
  }

  fromEars(m: { event?: string; text?: string; is_fatal?: boolean }) {
    if (this.over) return;
    const now = this.now(), t = this.turn;
    if (m.event === "error" && m.is_fatal) return this.end("He lost the line.", true);
    if (m.event === "vad.speech_start") {
      this.uttering = true; this.partial = ""; this.heardAt = this.active = now;
      if (t?.released && !t.guarded) this.duck(true);
    } else if (m.event === "transcript.partial" && m.text) {
      this.partial = m.text; this.heardAt = this.active = now;
      if (t?.guess && !t.confirmed) return void (same(m.text, t.heard) || this.guessAgain(t, m.text));
      const verdict = this.judge(m.text, false);
      if (t && verdict === "echo") this.duck(false); // only himself: bring his voice back up
      if (!t || verdict === "interrupt") {
        if (verdict !== "echo" && verdict !== "nothing") this.line.browser({ type: "heard", text: `${this.carry} ${m.text}`.trim() });
        if (t && verdict === "interrupt") this.interrupt();
      }
    } else if (m.event === "vad.speech_end") {
      this.endAt = now; this.active = now;
      // Start thinking on the last partial; the final transcript follows in a moment.
      if (!this.turn && words(this.partial).length && this.judge(this.partial, false) !== "echo") this.begin(this.partial, true);
    } else if (m.event === "transcript.final") {
      this.uttering = false; this.active = now;
      this.final(m.text ?? "");
      this.partial = "";
    }
  }

  private final(text: string) {
    let t = this.turn;
    if (t?.guess && !t.confirmed) { // this turn was started from this very utterance
      const agreed = same(text, t.heard);
      if (!agreed) { this.guessAgain(t, text); t = this.turn!; }
      t.confirmed = true; t.times.heard = this.now() - t.endAt;
      t.user = `${t.before} ${text}`.trim().slice(-400);
      this.line.browser({ type: "heard", text: t.user, final: true });
      for (const [piece, kind] of t.held.splice(0)) this.say(t, piece, kind);
      this.finish(t);
      this.quietly(t);
      return this.release();
    }
    if (t) {
      if (this.judge(text, true) !== "interrupt") return this.duck(false); // a cough, a "haan", or himself
      this.interrupt();
    } else if (!words(text).length || this.judge(text, true) === "echo") return this.duck(false);
    this.begin(text, false);
  }

  /** A later transcript says something else: think again. Nothing was voiced, so nothing is wasted there. */
  private guessAgain(t: Turn, text: string) {
    const { before, endAt } = t;
    this.drop();
    this.carry = before;
    this.begin(text, true);
    if (this.turn) this.turn.endAt = endAt;
  }

  /** While he's talking or about to, and just after, his own words don't count. */
  private judge(text: string, done: boolean): Verdict {
    const t = this.turn, now = this.now(), recent = now - this.finishedAt < 2000, shouting = now - this.shout.until < 1500, busy = now - this.repAt < 4000;
    const before = t || recent ? this.old?.text ?? this.history.at(-1)?.said ?? "" : "";
    const saying = `${t?.released ? t.text : ""} ${before} ${shouting ? this.shout.said : ""}`;
    const verdict = classify(text, saying, { done, guarded: !!t?.guarded && t.released, busy });
    if (t) return verdict;
    // Mid-set, a grunt or a count isn't for him, unless he just asked you something.
    const asked = now - this.finishedAt < 6000 && !!this.history.at(-1)?.said.endsWith("?");
    if (busy && verdict === "nod" && !asked) return "echo";
    return verdict === "echo" && (recent || shouting) ? "echo" : words(text).length ? "interrupt" : "nothing"; // your turn: even "haan" counts
  }

  private duck(on: boolean) {
    if (this.ducked === on) return;
    this.ducked = on;
    this.line.browser({ type: on ? "duck" : "unduck" });
  }

  private state(name: "listening" | "thinking" | "speaking") { this.line.browser({ type: "state", state: name }); }

  private begin(user: string, guess: boolean, note = false) {
    if (this.over || this.count >= 240) return;
    const full = note ? user : `${this.carry} ${user}`.trim().slice(-400), now = this.now();
    const t: Turn = (this.turn = {
      id: ++this.count, user: full, guess, confirmed: !guess, released: false, guarded: false,
      text: "", audio: [], audioMs: 0, startedAt: 0, playedMs: null, asked: 0, finals: 0, written: false, finished: false, voiced: false,
      stop: new AbortController(), endAt: note ? now : this.endAt || now, times: {},
      song: "", ordered: false, note, before: this.carry, heard: user, held: [],
    });
    if (!guess && !note) { t.times.heard = now - t.endAt; this.line.browser({ type: "heard", text: full, final: true }); }
    if (!note) this.state("thinking"); // nobody asked, and he may do nothing: the song plays on until he speaks
    void this.reply(t);
  }

  private async reply(t: Turn) {
    const cut = clauses(), stale = () => this.turn !== t || this.over;
    try {
      if (URGENT.test(t.user)) cut.help = true;
      else {
        const messages: Message[] = [{ role: "system", content: rules(this.lang, !!this.reps, this.ex, !!this.plan) }];
        for (const h of this.history.slice(-KEEP)) messages.push({ role: "user", content: h.user }, { role: "assistant", content: `${h.did ? `SONG:${h.did}; ` : ""}${h.said}`.trim() || "…" });
        messages.push({ role: "user", content: this.reps || this.plan ? `${t.user}\n${numbers(this.reps, this.where(), this.plan, this.ex)}` : t.user }); // what changes goes last, so Sarvam can reuse the rest
        const enough = new AbortController();
        for await (const delta of this.line.think(messages, AbortSignal.any([t.stop.signal, enough.signal]))) {
          if (stale()) return;
          for (const piece of cut.push(delta)) this.say(t, piece, cut.kind);
          t.song = cut.kind ? "" : cut.song;
          if (cut.help || cut.skip || cut.full) break;
        }
        if (stale()) return;
        for (const piece of cut.push("", true)) this.say(t, piece, cut.kind);
        t.song = cut.kind ? "" : cut.song;
      }
      if (cut.skip) { // that wasn't for him
        this.drop(); this.carry = "";
        if (!t.note) this.line.browser({ type: "skip" });
        return this.state("listening");
      }
      if (cut.help) {
        t.held = []; t.song = "";
        if (t.voiced) { // the marker came late: unsay what he began, and say only our words
          this.revoice();
          t.text = ""; t.audio = []; t.audioMs = 0; t.asked = t.finals = 0; t.voiced = false;
          if (t.released) { t.released = false; this.line.browser({ type: "stop", turn: t.id }); t.id = ++this.count; }
        }
        this.say(t, HELP[this.lang], true);
      }
      if (!t.text && !t.held.length && order(t.song)) { t.written = true; return this.quietly(t); }
      if (!t.text && !t.held.length) throw new Error("Token Factory returned nothing");
      t.written = true;
      this.finish(t);
    } catch (e) {
      if (stale()) return;
      console.error(e instanceof Error ? e.message : "reply failed");
      this.drop(); this.carry = "";
      this.line.browser({ type: "sorry" });
      this.state("listening");
    }
  }

  /** Where the song is by now. */
  private where(): Song | undefined {
    const s = this.song;
    return s && { ...s, at: Math.min(s.length || Infinity, s.at! + (s.playing ? (this.now() - s.since) / 1000 : 0)) };
  }

  /** The song does what he said, once, as he starts to say it. */
  private obey(t: Turn) {
    const what: Order | undefined = t.ordered ? undefined : order(t.song);
    if (what) { t.ordered = true; this.line.browser({ type: "song", ...what }); }
    return what;
  }

  /** He only touched the music, and said nothing. */
  private quietly(t: Turn) {
    if (this.turn !== t || !t.written || !t.confirmed || t.text || t.held.length || !this.obey(t)) return;
    this.drop(); this.carry = "";
    this.history.push({ user: t.user, said: "", did: t.song });
    if (this.history.length > KEEP) this.history.shift();
    this.state("listening");
  }

  private say(t: Turn, piece: string, kind: boolean) {
    if (this.turn !== t || this.over) return;
    t.times.model ??= this.now() - t.endAt;
    t.guarded = kind;
    if (!t.confirmed) return void t.held.push([piece, kind]);
    if (kind && piece === HELP[this.lang]) this.line.browser({ type: "help", text: piece }); // on screen now, even if his voice is slow or fails
    if (!t.voiced) {
      t.voiced = true;
      if (!this.voice) this.freshVoice();
      this.voiceTurn = t;
      this.voice!.send({ type: "config", data: { language_code: `${this.lang}-IN`, speaker: SPEAKER, output_audio_codec: "linear16", speech_sample_rate: RATE, min_buffer_size: 30, ...MOODS[kind ? "kind" : "strict"] } });
    }
    t.text = `${t.text} ${piece}`.trim();
    t.asked++;
    this.voice!.send({ type: "text", data: { text: piece } });
    this.voice!.send({ type: "flush" });
    if (t.released) this.line.browser({ type: "say", turn: t.id, text: t.text, kind: t.guarded });
  }

  private freshVoice() {
    // Bulbul has no cancel. A socket that was interrupted is closed, and nothing from it is listened to again.
    const voice: Voice = this.line.voice(
      (m) => { if (this.voice === voice) this.fromVoice(m); },
      () => { if (this.voice === voice) this.voice = null; },
    );
    this.voice = voice;
  }

  private fromVoice(m: { type?: string; data?: { audio?: string; event_type?: string; message?: string } }) {
    const t = this.voiceTurn;
    if (!t || t !== this.turn || this.over) return;
    if (m.type === "audio" && m.data?.audio) {
      const pcm = Uint8Array.from(atob(m.data.audio), (c) => c.charCodeAt(0));
      t.times.voice ??= this.now() - t.endAt;
      t.audioMs += pcm.length / (RATE * 2 / 1000);
      if (t.released) this.sendAudio(t, pcm);
      else { t.audio.push(pcm); this.release(); }
    } else if (m.type === "event" && m.data?.event_type === "final") {
      t.finals++;
      this.finish(t);
    } else if (m.type === "error") console.error("Bulbul:", m.data?.message);
  }

  private sendAudio(t: Turn, pcm: Uint8Array) {
    const frame = new Uint8Array(4 + pcm.length);
    new DataView(frame.buffer).setUint32(0, t.id, true);
    frame.set(pcm, 4);
    this.line.browser(frame);
  }

  /** Let him start, once we're sure you've stopped. */
  private release() {
    const t = this.turn, now = this.now();
    if (!t || t.released || !t.confirmed || !t.audio.length || now - t.endAt < HOLD || now < this.shout.until) return;
    if (this.uttering || (this.loudAt > t.endAt + 250 && now - this.loudAt < 200)) return;
    t.released = true; t.startedAt = now; this.carry = ""; this.old = null;
    t.past = { user: t.user, said: t.text, ...(this.obey(t) && { did: t.song }) };
    this.history.push(t.past);
    if (this.history.length > KEEP) this.history.shift();
    this.state("speaking");
    this.line.browser({ type: "say", turn: t.id, text: t.text, kind: t.guarded });
    this.line.browser({ type: "timing", turn: t.id, ...t.times, sent: now - t.endAt });
    for (const pcm of t.audio.splice(0)) this.sendAudio(t, pcm);
    this.finish(t);
  }

  private finish(t: Turn) {
    if (this.turn !== t || t.finished || !t.released || !t.written || t.held.length || t.finals < t.asked) return;
    t.finished = true;
    if (t.past) t.past.said = t.text;
    this.line.browser({ type: "end", turn: t.id });
  }

  /** His turn is over: the browser has played it all. */
  private settle() {
    this.old = this.turn; this.turn = null; this.finishedAt = this.active = this.now();
    this.duck(false);
    this.state("listening");
  }

  private played(t: Turn) { return t.playedMs ?? Math.min(t.audioMs, this.now() - t.startedAt); }
  private said(t: Turn) {
    const total = t.written && t.finals >= t.asked ? t.audioMs : Math.max(t.audioMs, t.text.length * MS_PER_CHAR);
    const part = heardPart(t.text, this.played(t), total);
    return part === t.text ? part : `${part}—`;
  }

  /** Forget the current turn: nothing more from the mind or the voice reaches you. */
  private drop() {
    const t = this.turn!;
    this.turn = null;
    t.stop.abort();
    if (t.voiced && t.finals < t.asked) this.revoice();
    this.voiceTurn = null;
    this.line.browser({ type: "stop", turn: t.id });
    this.ducked = false;
    // Nothing heard yet: what you said still needs an answer.
    if (t.released) this.finishedAt = this.now(); // his echo may still be on its way
    if (!t.released || this.played(t) < 400) {
      if (t.past) this.history.splice(this.history.indexOf(t.past), 1);
      this.carry = t.note || t.ordered ? "" : t.user; // done already: don't do it twice
    } else if (t.past) t.past.said = this.said(t);
    if (t.released) this.old = t;
  }

  /** It's still making sound: throw the socket away and warm a new one. */
  private revoice() {
    const voice = this.voice;
    this.voice = null;
    this.voiceTurn = null;
    voice?.close();
    if (!this.over) this.freshVoice();
  }

  private interrupt() {
    this.drop();
    this.state("listening");
  }

  /** Every 50 ms: the clock, the money and anything waiting. */
  async tick() {
    if (this.over || !this.ready) return;
    const now = this.now(), t = this.turn;
    if (now - this.began >= MAX_MS) return this.end("That's all the talking for now.");
    if (t?.released) this.active = now;
    if (now - this.active >= (this.reps ? SEEN_IDLE_MS : IDLE_MS)) return this.end("You went quiet, so he hung up.", true);
    if (this.uttering && now - this.heardAt > 1500 && now - this.loudAt > 500) { this.uttering = false; this.duck(false); } // a cough: no words ever came
    if (t && !t.released) this.release();
    // Nobody told us he finished (lost message, or a voice that went silent): don't stay deaf.
    if (t?.released && now - t.startedAt > t.audioMs + 2500) {
      if (!t.finished) { t.written = true; t.finals = t.asked; this.finish(t); }
      this.settle();
    } else if (t && !t.released && now - t.endAt > 8000 && !this.uttering) { this.drop(); this.carry = ""; this.state("listening"); }
    if (now - this.began >= this.minutes * 60_000) {
      this.minutes++;
      await this.paid();
    }
  }
}

// ---- The Worker's side of it. ----

const fail = (status: number, error: string) => Response.json({ error }, { status, headers: { "Cache-Control": "no-store" } });

/** A code for one person for one day. Without the key nobody can work out the address from it, and we keep only this. */
export const person = (req: Request, key: string, now = Date.now()) => hash(`${key} ${today(now)} ${address(req)}`);

export async function live(req: Request, url: URL, env: Env, get: typeof fetch = fetch): Promise<Response> {
  if (req.headers.get("Upgrade")?.toLowerCase() !== "websocket") return fail(426, "Call from Ustad's own page");
  if (!ours(req, url)) return fail(403, "Only from Ustad's own page");
  const lang = url.searchParams.get("lang") ?? "", mind = url.searchParams.get("mind") ?? "";
  if (!Object.hasOwn(LANGUAGES, lang)) return fail(400, "Pick a language");
  const model = MINDS[Object.hasOwn(MINDS, mind) ? (mind as keyof typeof MINDS) : DEFAULT_MIND];
  const key = env.SARVAM_API_KEY, meter = env.METER;
  if (!key || !meter) return fail(503, "Ustad can't talk yet");
  const limited = await env.HEAR_LIMIT?.limit({ key: address(req) });
  if (limited && !limited.success) return fail(429, "Slow down. Try again in a minute.");

  const [client, server] = Object.values(new (globalThis as any).WebSocketPair()) as any[];
  server.accept();
  server.binaryType = "arraybuffer";
  const connect = async (path: string) => {
    const res: any = await get(`https://api.sarvam.ai/${path}`, { headers: { Upgrade: "websocket", "api-subscription-key": key } });
    if (!res.webSocket) throw new Error(`${path.split("?")[0]} returned ${res.status}`);
    res.webSocket.accept();
    return res.webSocket as WebSocket;
  };
  const push = (ws: any, data: unknown) => { try { ws.send(data instanceof ArrayBuffer || data instanceof Uint8Array ? data : JSON.stringify(data)); } catch { /* already gone */ } };
  const shut = (ws: any) => { try { ws.close(1000); } catch { /* already gone */ } };
  let ears: WebSocket | undefined, clock: ReturnType<typeof setInterval> | undefined, pings: ReturnType<typeof setInterval> | undefined;
  const session = crypto.randomUUID();

  const call: Call = new Call({
    browser: (data) => push(server, data),
    ears: (data) => ears && push(ears, data),
    async charge() {
      const { status } = await meter.get(meter.idFromName("all")).fetch(`https://meter/live?who=${await person(req, key)}`);
      return status === 403 ? "mine" : status === 204;
    },
    think: (messages, signal) => muse(model, messages, key, signal, session, get),
    async open() {
      // Saaras calls Odia or-IN; Bulbul calls it od-IN.
      const q = new URLSearchParams({ language_code: `${lang === "od" ? "or" : lang}-IN`, model: EARS, stream_type: "fast", encoding: "linear16", sample_rate: "16000", silence_duration_ms: String(SILENCE) });
      ears = await connect(`speech-to-text-realtime/ws?${q}`);
      ears.addEventListener("message", (e) => call.fromEars(JSON.parse(e.data as string)));
      ears.addEventListener("close", () => call.end("He lost the line.", true));
    },
    voice(onMessage, onClose) {
      // Messages sent while it's still connecting wait in a queue.
      let ws: WebSocket | undefined, closed = false;
      const queue: object[] = [];
      connect(`text-to-speech/ws?model=${MODEL}&send_completion_event=true`).then((s) => {
        if (closed) return shut(s);
        ws = s;
        s.addEventListener("message", (e) => onMessage(JSON.parse(e.data as string)));
        s.addEventListener("close", onClose);
        for (const m of queue.splice(0)) push(s, m);
      }).catch((e) => { console.error(e.message); onClose(); });
      return { send: (o) => (ws ? push(ws, o) : void queue.push(o)), close: () => { closed = true; if (ws) shut(ws); } };
    },
    close() {
      clearInterval(clock); clearInterval(pings);
      if (ears) shut(ears);
      shut(server);
    },
  }, lang, Date.now, url.searchParams.get("ex") ?? undefined);

  server.addEventListener("message", (e: MessageEvent) => {
    if (typeof e.data !== "string") return call.mic(e.data);
    let m = null;
    try { if (e.data.length <= 400) m = JSON.parse(e.data); } catch { /* not ours */ }
    call.fromBrowser(m ?? {}); // nonsense counts towards the limit too
  });
  server.addEventListener("close", () => call.end());
  server.addEventListener("error", () => call.end());
  clock = setInterval(() => void call.tick(), 50);
  pings = setInterval(() => { if (ears) push(ears, { event: "ping" }); call.voice?.send({ type: "ping" }); }, 20_000);
  void call.start();
  return new Response(null, { status: 101, webSocket: client } as ResponseInit);
}
