// A phone call with Ustad, and the three who drop in. The browser holds one WebSocket to us; we hold one to Saaras (ears),
// one to Bulbul for each trainer who speaks (voice) and stream Token Factory (mind). The key never leaves the Worker.
import { LANGUAGES } from "../frontend/lines.js";
import type { Env } from "./index.ts";
import { DEFAULT_MIND, EARS, MINDS, MODEL, muse, sounds, type Message } from "./sarvam.ts";
import { HELP, MOMENTS, NOTES, URGENT, direction, notes, numbers, letters, order, rules, today, type Order, type Past, type Plan, type Song } from "./talk.ts";
import { KEEP, allowed, askedFor, counts, keepsake, moveFor, recall, set, words, type Exchange, type Move } from "./trainers.ts";
import { address, before, hash, ours } from "./workouts.ts";
import { SONGS } from "../frontend/songs.js";
import { EXERCISES, RANGE } from "../frontend/exercises.js";
import { TRAINERS, TRAINER_IDS, trainerOf, type TrainerId, type Why } from "../frontend/trainers.js";

export const SILENCE = 200; // ms of quiet before Saaras says you've stopped
const HOLD = 300; // ms more before he opens his mouth, in case you only paused
const LOUD = 0.03; // mic loudness (RMS, 0 to 1) that sounds like you've started again
const RATE = 24000; // his voice, samples a second
const MS_PER_CHAR = 65; // roughly how long one written letter takes him to say
export const MAX_MS = 3 * 60_000, IDLE_MS = 40_000, SEEN_IDLE_MS = 90_000;
const EARLY = 100; // ms before a trainer is heard that the page is told, with the exact moment. Their sound goes long before, so a slow connection leaves no hole
const STOCK = 800; // ms of sound in hand before a handover starts, so the first voice can't run dry either
const LAST = 3; // reps left in a set when the main trainer wants it back
// More than a real phone ever sends: sound a little faster than it's spoken, and a few messages a second.
const EARLY_MS = 5000, BYTES_PER_MS = 32, BURST = 100, PER_SECOND = 20;
const ALL_USED = "Ustad has talked enough for today. Try tomorrow.", MINE_USED = "You've talked enough for today. Try tomorrow.";

// ---- Turn-taking: plain functions, no network. ----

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

type Mark = "excuse" | "low" | "sad";
const NAMES = TRAINER_IDS.flatMap((id) => [id, ...new Set(Object.values(TRAINERS[id].name).map((n) => n.toLowerCase()))].map((name) => ({ id, name })));
const HEADS = [...NAMES.map((n) => n.name), "care", "excuse", "low", "sad"];
/** Reads a reply written for several trainers: whose words are whose, and the marks before them, however the letters arrive. */
export function script(cast: TrainerId[]) {
  let at = 0, part = clauses(), said = "", held = "", mute = false, fresh = true; // fresh: a name may stand here
  const out = { kind: false, help: false, skip: false, full: false, song: "", mark: "" as "" | Mark };
  type Piece = { who: TrainerId; text: string };
  const spoke = () => /\p{L}/u.test(said.replace(/\bSONG\s*:[^;\n\])]*/gi, ""));
  const feed = (text: string, end = false): Piece[] => {
    if (mute || out.full) return [];
    said += text;
    const who = cast[at], pieces = part.push(text, end).map((text) => ({ who, text }));
    if (part.kind) out.kind = true;
    if (part.help) out.help = true;
    if (part.skip) out.skip = true;
    out.song ||= part.song;
    if (part.full && at === cast.length - 1) out.full = true;
    return pieces;
  };
  const next = (to: number) => { const rest = feed("", true); at = to; part = clauses(); said = ""; return rest; };
  return Object.assign(out, {
    push(delta: string, end = false): Piece[] {
      held += delta;
      const ready: Piece[] = [];
      while (held && !out.help && !out.skip && !out.full) {
        if (fresh) {
          const start = held.replace(/^[\s*"'“`([]+/, ""), head = /^[\p{L}\p{M}\u200c\u200d]*/u.exec(start)![0], low = head.toLowerCase(), after = start.slice(head.length);
          if (!start) { if (end) held = ""; break; }
          // Half a name, or a name whose colon hasn't come: wait for it.
          if (!end && /^[\s*`]*$/.test(after) && ("song".startsWith(low) || HEADS.some((h) => h.startsWith(low)))) break;
          const colon = /^[\s*`]*[:：][\s*`]*/.exec(after)?.[0], who = colon && NAMES.find((n) => n.name === low)?.id;
          if (who) {
            held = after.slice(colon.length);
            const to = cast.indexOf(who);
            if (out.kind || to === at) mute = out.kind && mute;
            else if (to > at) { mute = false; ready.push(...next(to)); }
            else if (spoke()) { mute = true; if (at === cast.length - 1) out.full = true; } // he wrote for someone who isn't here
            continue;
          }
          if (/^(EXCUSE|LOW|SAD)$/.test(head) || (colon && /^(excuse|low|sad)$/.test(low))) { if (!out.kind) out.mark ||= low as Mark; held = after.replace(/^[\s*:.`!-]+/, ""); continue; }
          if (/^CARE$/.test(head) || (colon && low === "care")) {
            if (spoke()) { part = clauses(); said = ""; }
            out.kind = true; mute = false; held = after.replace(/^[\s*:.`!-]+/, "");
            feed("CARE: "); continue;
          }
          const song = /^SONG\s*:[^;\n\])]*([;\n\])]+[*`]*)?/i.exec(start);
          if (song) {
            if (!song[1] && !end) break;
            held = start.slice(song[0].length);
            ready.push(...feed(song[1] ? song[0] : `${song[0]};`)); continue;
          }
          fresh = false;
        }
        // Up to the end of this line or sentence. A last full stop waits, because a name may follow it.
        const edge = /\n|[।.!?]+["”*]*\s+/.exec(held), stop = edge ? edge.index + edge[0].length : end ? held.length : held.search(/[।.!?]+["”*]*$/) < 0 ? held.length : held.search(/[।.!?]+["”*]*$/);
        if (!stop) break;
        const text = held.slice(0, stop);
        held = held.slice(stop);
        ready.push(...feed(text));
        if (!edge) { if (!end) break; continue; }
        fresh = true;
        if (!out.kind && at < cast.length - 1 && ((edge[0].includes("\n") && spoke()) || part.full)) ready.push(...next(at + 1));
      }
      if (end) ready.push(...feed("", true));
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
  think(messages: Message[], signal: AbortSignal, most?: number): AsyncIterable<string>;
  past?(user: unknown, ex: string): Promise<Past | null>; // earlier workouts
  charge(): Promise<boolean | "mine">; // one minute from the day's allowance. "mine": only yours is used up
  open(): Promise<void>; // the ears
  close(): void; // every socket
};
/** One trainer's words within a turn. Most turns have one; a handover has two. */
type Part = { who: TrainerId; text: string; audio: Uint8Array[]; audioMs: number; at: number; from: number; out: boolean; here: boolean; asked: number; finals: number };
type Turn = {
  id: number; user: string; guess: boolean; confirmed: boolean; released: boolean; guarded: boolean;
  parts: Part[]; startedAt: number; playedMs: number | null; written: boolean; finished: boolean;
  stop: AbortController; endAt: number; times: Record<string, number>; past?: Exchange;
  song: string; ordered: boolean; note: boolean; before: string; heard: string; held: [string, boolean, TrainerId][]; // a guess isn't voiced until the transcript agrees
  move: Move | null; mark: "" | Mark; counted: boolean;
};
const textOf = (t: Turn | null | undefined) => t?.parts.map((p) => p.text).join(" ") ?? "";
const waiting = (p: Part) => p.finals < p.asked;
type FromBrowser = { type?: string; turn?: number; ms?: number; kind?: string; counted?: number; refused?: number; lasts?: number; said?: string; id?: string; playing?: boolean; at?: number; length?: number; set?: unknown; sets?: unknown; target?: unknown; state?: unknown; done?: unknown; trainer?: unknown; answers?: unknown; user?: unknown; resume?: unknown; who?: unknown; hurt?: unknown; best?: unknown };

/** A number from the page, made whole and kept in range. Anything else is nothing. */
const within = (n: unknown, [low, high]: number[]) => (typeof n === "number" && Number.isFinite(n) ? Math.min(high, Math.max(low, Math.round(n))) : null);

export class Call {
  line: Line; lang: string; now: () => number;
  history: Exchange[] = [];
  song: (Song & { since: number }) | undefined;
  turn: Turn | null = null; old: Turn | null = null; count = 0;
  voices = new Map<TrainerId, { who: TrainerId; line: Voice }>();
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
  // The team. Until the page says who the main trainer is, there's only Ustad.
  team = false; main: TrainerId = "ustad"; floor: TrainerId = "ustad";
  switches = 0; excuses = 0; used = 0; keptAt = 0; // used: talking time before the line dropped
  hurtAt: number | null = null; // you said something hurts, and nothing since says it's over
  sore = false; // the page says something hurt in this workout
  wish: { why: Why; until: number } | null = null; // a switch waiting for a gap
  record: { counted: number; best: number } | null = null;
  bad = 0; gaps: number[] = []; slow = false; // refused reps in a row, and how this set's pace is going
  answers: unknown; past: Past | null = null;

  constructor(line: Line, lang: string, now: () => number = Date.now, ex = "squat") {
    this.line = line; this.lang = lang; this.now = now;
    this.ex = Object.hasOwn(EXERCISES, ex) ? ex : "squat";
  }

  async start() {
    this.began = this.active = this.now();
    if (!(await this.paid())) return;
    this.minutes = 1;
    try { await this.line.open(); this.freshVoice(this.floor); } catch (e) {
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
    for (const { line } of this.voices.values()) line.close();
    this.line.close();
  }

  /** The page's first message: who the main trainer is, and what we were saying if the line dropped. Once only. */
  private meet(m: FromBrowser) {
    if (this.team || this.count) return;
    this.team = true; this.main = this.floor = trainerOf(m.trainer); this.answers = m.answers;
    const back = recall(m.resume, this.main, MAX_MS);
    if (back) ({ history: this.history, floor: this.floor, switches: this.switches, excuses: this.excuses, usedMs: this.used } = back);
    const spare = this.voices.get("ustad"); // opened before we knew, and not told yet whose voice it is
    if (spare && this.floor !== "ustad") { this.voices.delete("ustad"); spare.who = this.floor; this.voices.set(this.floor, spare); }
    void this.line.past?.(m.user, this.ex).then((past) => (this.past = past), () => {}); // without it he just doesn't know
  }

  // ---- Who has the floor. ----

  private may(why: Why) {
    return this.team && allowed(why, { hurt: this.hurtAt !== null, sore: this.sore, switches: this.switches, state: this.plan?.state, holds: EXERCISES[this.ex].holds });
  }

  /** Something happened that brings a trainer in. They wait for a gap, but not for long. */
  private want(why: Why) {
    if (!this.may(why) || this.wish?.why === "record" || !moveFor(why, this.main, this.floor)) return;
    this.wish = { why, until: this.now() + (why === "record" ? 12_000 : 6000) };
    for (const who of moveFor(why, this.main, this.floor)!.cast) this.warm(who);
    this.grant();
  }
  private grant() {
    const w = this.wish, t = this.turn;
    if (!w || !this.ready) return;
    const move = moveFor(w.why, this.main, this.floor);
    if (this.now() > w.until || !this.may(w.why) || !move || (w.why === "last" && !this.closing())) return void (this.wish = null);
    if (this.uttering || (t && (!t.note || t.move || t.released))) return;
    if (t) this.drop(); // a nudge nobody has heard yet
    this.wish = null;
    this.begin(MOMENTS[w.why as keyof typeof MOMENTS], false, true, move);
  }
  /** The last reps of a set. */
  private closing() {
    const p = this.plan, left = p ? p.target - p.done : 0;
    return p?.state === "set" && left > 0 && left <= LAST;
  }
  /** You tapped a face. */
  private tapped(id: unknown) {
    if (!this.ready || typeof id !== "string" || !Object.hasOwn(TRAINERS, id) || !this.may("asked")) return;
    const move = moveFor("asked", this.main, this.floor, trainerOf(id)), t = this.turn;
    if (!move) return;
    const open = t && !t.released && !t.note ? t.user : ""; // what you'd just said still gets its answer, from the new one
    if (t) this.interrupt();
    this.carry = ""; this.wish = null;
    const now = moveFor("asked", this.main, this.floor, trainerOf(id)); // the turn we cut may have moved the floor
    if (now) this.begin(open || MOMENTS.asked, false, !open, now);
  }
  /** They're about to be heard: from here on, they have the floor. `at`: where in this turn's sound they start. */
  private arrive(t: Turn, who: TrainerId, at?: number) {
    if (!t.move || who === this.floor) return;
    const { how, why } = t.move, from = this.floor;
    this.floor = who;
    if (counts(why)) this.switches++;
    this.line.browser({ type: "floor", who, from, how, why, ...(at !== undefined && { at }) });
  }
  /** What the page needs to carry on from here if the line drops. */
  private keep() {
    if (!this.team || this.over) return;
    this.keptAt = this.now();
    this.line.browser({ type: "memory", lines: keepsake(this.history.filter((h) => h !== this.turn?.past)), floor: this.floor, switches: this.switches, excuses: this.excuses, usedMs: this.spent() });
  }
  private spent() { return this.used + this.now() - this.began; }

  private counted(counted: number, refused: number, short: boolean) {
    const was = this.reps, now = this.now(), good = was ? counted - was.counted : 0, half = was ? refused - was.refused : 0;
    if (was && (good > 0 || half > 0)) {
      const gap = now - this.lastRep, usual = this.gaps.length === 3 ? this.gaps.reduce((a, b) => a + b) / 3 : 0;
      this.slow = !!usual && gap > 4000 && gap < 12_000 && gap > 1.7 * usual; // as mood.js has it
      if (gap < 12_000 && this.gaps.length < 3) this.gaps.push(gap);
      this.lastRep = now;
      this.bad = good > 0 ? 0 : this.bad + half;
      if (good > 0 && this.hurtAt !== null && now - this.hurtAt > 3000) this.hurtAt = null; // working out again
    }
    this.reps = { counted, refused, short };
    if (this.bad === 2 && this.may("half")) for (const who of moveFor("half", this.main, this.floor)?.cast ?? []) this.warm(who);
    if (this.bad >= 3) { this.bad = 0; this.want("half"); }
  }
  lastRep = -Infinity;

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
    if (m.type === "start") return this.meet(m);
    if (m.type === "call") return this.tapped(m.who);
    if (m.type === "record") {
      const ours = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 0 && (n as number) <= 5000;
      if (this.record || !ours(m.counted) || !ours(m.best) || m.counted <= m.best || !this.may("record")) return;
      this.record = { counted: m.counted, best: m.best };
      return this.want("record");
    }
    if (m.type === "song") {
      const song = SONGS.find((s) => s.id === m.id), sec = (n: unknown) => (typeof n === "number" && n >= 0 && n < 36_000 ? n : 0);
      return void (this.song = song && { title: song.title, by: song.by, playing: m.playing === true, at: sec(m.at), length: sec(m.length), since: this.now() }); // only from our own list, so a page can't put words in the prompt
    }
    if (m.type === "plan") return this.follow(m);
    if (m.type === "rep") { // facts for his next reply. A rep never makes him talk by itself.
      const count = (n: unknown) => Number.isInteger(n) && (n as number) >= 0 && (n as number) <= 999;
      if (["counted", "refused", "short"].includes(m.kind!) && count(m.counted) && count(m.refused)) {
        if (this.reps) this.repAt = this.active = this.now(); // the first one only says the camera is on
        this.counted(m.counted!, m.refused!, m.kind === "short");
      }
      return;
    }
    if (m.type === "quiet") { // you stopped moving and talking: he checks on you, but not forever
      const now = this.now();
      if (this.plan && this.plan.state !== "set") return; // resting or paused: quiet is fine
      if (!Object.hasOwn(NOTES, m.kind!) || (EXERCISES[this.ex].holds && m.kind !== "still" && m.kind !== "gone") || this.turn || this.uttering || !this.ready || this.notes >= 12 || now - this.notedAt < 10_000) return;
      if (m.kind === "slowing" && this.closing() && this.floor !== this.main && this.may("last")) return this.want("last");
      if (this.wish) return;
      this.notes++; this.notedAt = now;
      return this.begin(NOTES[m.kind as keyof typeof NOTES], false, true);
    }
    const turn = [this.turn, this.old].find((t) => t && t.id === m.turn);
    const ms = typeof m.ms === "number" && m.ms >= 0 ? m.ms : null;
    if (turn && ms !== null) {
      turn.playedMs = ms;
      if (turn === this.old && turn.past) { this.recount(turn); this.keep(); }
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
    if (was?.state === "pause" && state !== "pause") this.hurtAt = null; // the page only carries on when you say you're fine
    if (m.hurt === true && !this.sore) { this.sore = true; this.wish = null; if (state === "pause") this.hurtAt = this.now(); } // you may have tapped it, not said it
    if (was && was.set !== set) { this.gaps = []; this.slow = false; }
    if (this.floor !== this.main && state === "set") {
      if (target - done <= LAST + 1) this.warm(this.main);
      if (this.slow && this.closing()) { this.slow = false; this.want("last"); }
    }
    // A nudge still on its way would tell a resting person they've stopped.
    if (state !== "set" && this.turn?.note && !this.turn.released && (!this.turn.move || this.turn.move.why === "last")) { this.drop(); this.carry = ""; this.state("listening"); }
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
      for (const [piece, kind, who] of t.held.splice(0)) this.say(t, piece, kind, who);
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
    const before = t || recent ? (this.old && textOf(this.old)) ?? this.history.at(-1)?.said ?? "" : "";
    const saying = `${t?.released ? textOf(t) : ""} ${before} ${shouting ? this.shout.said : ""}`;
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

  private begin(user: string, guess: boolean, note = false, move: Move | null = null) {
    if (this.over || this.count >= 240) return;
    const full = note ? user : `${this.carry} ${user}`.trim().slice(-400), now = this.now();
    const t: Turn = (this.turn = {
      id: ++this.count, user: full, guess, confirmed: !guess, released: false, guarded: false,
      parts: [], startedAt: 0, playedMs: null, written: false, finished: false, move, mark: "", counted: false,
      stop: new AbortController(), endAt: note ? now : this.endAt || now, times: {},
      song: "", ordered: false, note, before: this.carry, heard: user, held: [],
    });
    const wanted = move || note || !this.may("asked") || URGENT.test(full) ? null : askedFor(full);
    if (wanted) t.move = moveFor("asked", this.main, this.floor, wanted);
    for (const who of t.move?.cast ?? []) this.warm(who);
    if (!guess && !note) { t.times.heard = now - t.endAt; this.line.browser({ type: "heard", text: full, final: true }); }
    if (!note) this.state("thinking"); // nobody asked, and he may do nothing: the song plays on until he speaks
    void this.reply(t);
  }

  /** Everything the model reads. What never changes goes first and what always changes goes last, so Sarvam can reuse the rest. */
  private read(t: Turn): Message[] {
    const messages: Message[] = [{ role: "system", content: rules(this.lang, !!this.reps, this.ex, !!this.plan, this.team ? this.main : undefined) }];
    const known = this.team ? notes(this.answers, this.past, this.ex) : "";
    if (known) messages.push({ role: "user", content: known }, { role: "assistant", content: "…" });
    for (const h of this.history.slice(-KEEP)) {
      const said = this.team ? h.by.map(({ who, text }) => `${who.toUpperCase()}: ${text}`).join("\n") : h.said;
      messages.push({ role: "user", content: h.user }, { role: "assistant", content: `${h.did ? `SONG:${h.did}; ` : ""}${said}`.trim() || "…" });
    }
    const last = this.team ? [t.user, letters(this.lang)] : [t.user];
    if (this.reps || this.plan) last.push(numbers(this.reps, this.where(), this.plan, this.ex));
    if (this.team) last.push(direction(this.floor, t.move, this.record));
    messages.push({ role: "user", content: last.join("\n") });
    return messages;
  }

  /** Who the model is writing for. Alone, everything is Ustad's. */
  private pen(t: Turn) {
    if (this.team) return script(t.move?.cast ?? [this.floor]);
    const cut = clauses();
    // Reads through to `cut`, which calls its own push from inside.
    return Object.create(cut, { mark: { value: "" }, push: { value: (delta: string, end = false) => cut.push(delta, end).map((text) => ({ who: this.floor, text })) } }) as ReturnType<typeof script>;
  }

  /** What the mark before his words means: maybe someone else should be saying them. */
  private marked(t: Turn, mark: Mark): Move | null {
    if (t.note || t.mark) return null;
    t.mark = mark;
    if (t.move || (mark === "excuse" && this.excuses + 1 !== 2) || !this.may(mark)) return null;
    return moveFor(mark, this.main, this.floor);
  }

  private async reply(t: Turn) {
    const stale = () => this.turn !== t || this.over;
    let cut = this.pen(t);
    /** @returns true when someone else must say this instead, so it has to be written again */
    const take = (pieces: { who: TrainerId; text: string }[]) => {
      const move = cut.mark && !cut.kind && !cut.help && !cut.skip && this.marked(t, cut.mark);
      if (move) { t.move = move; for (const who of move.cast) this.warm(who); return true; }
      if (cut.kind && this.team) { // nobody comes in now, and what was begun as a joke is unsaid
        t.move = null;
        if (!t.guarded) { t.held = []; this.unsay(t); }
      }
      for (const { who, text } of pieces) this.say(t, text, cut.kind, t.move ? who : this.floor);
      t.song = cut.kind ? "" : cut.song || (t.move?.why === "sad" && this.song ? "NEXT" : ""); // a sad song is refused with a workout one, even if the model forgets
      return false;
    };
    try {
      if (URGENT.test(t.user)) cut.help = true;
      else for (let again = true; again; ) {
        again = false;
        const enough = new AbortController(), most = t.move ? (t.move.why === "record" ? 260 : 170) : this.team ? 120 : undefined;
        for await (const delta of this.line.think(this.read(t), AbortSignal.any([t.stop.signal, enough.signal]), most)) {
          if (stale()) return;
          if ((again = take(cut.push(delta)))) break;
          if (cut.help || cut.skip || cut.full) break;
        }
        if (stale()) return;
        again ||= take(cut.push("", true));
        if (again) { enough.abort(); cut = this.pen(t); }
      }
      if (cut.skip) { // that wasn't for him
        this.drop(); this.carry = "";
        if (!t.note) this.line.browser({ type: "skip" });
        return this.state("listening");
      }
      if (cut.help) {
        t.held = []; t.song = ""; t.move = null;
        this.unsay(t); // the marker came late: take back what he began, and say only our words
        this.say(t, HELP[this.lang], true, this.floor);
      }
      if (!t.parts.length && !t.held.length && order(t.song)) { t.written = true; return this.quietly(t); }
      if (!t.parts.length && !t.held.length) throw new Error("Token Factory returned nothing");
      t.written = true;
      this.flow(t);
      this.finish(t);
    } catch (e) {
      if (stale()) return;
      console.error(e instanceof Error ? e.message : "reply failed");
      this.drop(); this.carry = "";
      this.line.browser({ type: "sorry" });
      this.state("listening");
    }
  }

  /** Take back everything this turn has said, and start its words again. */
  private unsay(t: Turn) {
    if (!t.parts.length) return;
    for (const p of t.parts) this.revoice(p.who);
    t.parts = [];
    if (!t.released) return;
    t.released = false;
    if (t.past) this.history.splice(this.history.indexOf(t.past), 1);
    t.past = undefined;
    this.line.browser({ type: "stop", turn: t.id }); t.id = ++this.count;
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
    if (this.turn !== t || !t.written || !t.confirmed || t.parts.length || t.held.length || !this.obey(t)) return;
    this.drop(); this.carry = "";
    this.history.push({ user: t.user, said: "", did: t.song, by: [] });
    if (this.history.length > KEEP) this.history.shift();
    this.keep();
    this.state("listening");
  }

  private say(t: Turn, piece: string, kind: boolean, who: TrainerId) {
    if (this.turn !== t || this.over) return;
    t.times.model ??= this.now() - t.endAt;
    t.guarded = kind;
    if (!t.confirmed) return void t.held.push([piece, kind, who]);
    if (kind) { this.hurtAt = this.now(); this.wish = null; }
    if (kind && piece === HELP[this.lang]) this.line.browser({ type: "help", text: piece }); // on screen now, even if his voice is slow or fails
    this.warm(who);
    const voice = this.voices.get(who)!.line;
    let p = t.parts.at(-1);
    if (p?.who !== who) {
      t.parts.push((p = { who, text: "", audio: [], audioMs: 0, at: 0, from: 0, out: false, here: false, asked: 0, finals: 0 }));
      voice.send({ type: "config", data: { language_code: `${this.lang}-IN`, output_audio_codec: "linear16", speech_sample_rate: RATE, min_buffer_size: 30, ...sounds(who, kind ? "kind" : "strict") } });
    }
    p.text = `${p.text} ${piece}`.trim();
    p.asked++;
    voice.send({ type: "text", data: { text: piece } });
    voice.send({ type: "flush" });
    if (p.here) this.line.browser({ type: "say", turn: t.id, text: p.text, kind: t.guarded, who, at: p.from });
  }

  /** Open someone's voice before they need it. */
  private warm(who: TrainerId) { if (!this.voices.has(who) && !this.over) this.freshVoice(who); }

  private freshVoice(who: TrainerId) {
    // Bulbul has no cancel. A socket that was interrupted is closed, and nothing from it is listened to again.
    const seat = { who } as { who: TrainerId; line: Voice }, mine = () => this.voices.get(seat.who) === seat;
    this.voices.set(who, seat);
    seat.line = this.line.voice(
      (m) => { if (mine()) this.fromVoice(seat.who, m); },
      () => { if (mine()) this.voices.delete(seat.who); },
    );
  }

  private fromVoice(who: TrainerId, m: { type?: string; data?: { audio?: string; event_type?: string; message?: string } }) {
    const t = this.turn, p = t?.parts.find((p) => p.who === who);
    if (!t || !p || this.over) return;
    if (m.type === "audio" && m.data?.audio) {
      const pcm = Uint8Array.from(atob(m.data.audio), (c) => c.charCodeAt(0));
      t.times.voice ??= this.now() - t.endAt;
      p.audioMs += pcm.length / (RATE * 2 / 1000);
      p.audio.push(pcm);
      if (t.released) this.flow(t); else this.release();
    } else if (m.type === "event" && m.data?.event_type === "final") {
      p.finals++;
      this.flow(t);
      this.finish(t);
    } else if (m.type === "error") console.error("Bulbul:", m.data?.message);
  }

  /** Is this trainer's part all in? Not while the model may still add to it. */
  private whole(t: Turn, p: Part) { return (t.written || p !== t.parts.at(-1)) && !waiting(p); }

  /** Send all the sound we have, in order: the page plays it back to back. Who is speaking is told only when it's their turn, so if you cut in, nobody unheard has arrived. */
  private flow(t: Turn) {
    if (this.turn !== t || !t.released) return;
    const now = this.now();
    let end = t.startedAt;
    for (const [i, p] of t.parts.entries()) {
      const more = t.parts.slice(i + 1).some((q) => q.audio.length);
      if (!p.out) {
        if (!p.audio.length) { if (this.whole(t, p) || (more && now > end + 1500)) continue; return; } // their voice never came
        p.out = true; p.at = i ? Math.max(now, end) : t.startedAt;
        p.from = Math.round(t.parts.slice(0, i).reduce((ms, q) => ms + (q.out ? q.audioMs : 0), 0));
      }
      if (!p.here && now >= p.at - EARLY) this.meetNow(t, p);
      for (const pcm of p.audio.splice(0)) this.sendAudio(t, pcm);
      end = p.at + p.audioMs;
      if (!this.whole(t, p) && !(more && now > end + 1500)) return;
    }
  }

  private meetNow(t: Turn, p: Part) {
    p.here = true;
    this.arrive(t, p.who, p.from);
    this.line.browser({ type: "say", turn: t.id, text: p.text, kind: t.guarded, who: p.who, at: p.from });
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
    if (!t || t.released || !t.confirmed || now - t.endAt < HOLD || now < this.shout.until) return;
    if (!t.parts[0]?.audio.length && !(now - t.endAt > 3000 && t.parts.some((p) => p.audio.length))) return;
    const first = t.parts[0];
    if (t.move && first.audioMs < STOCK && !this.whole(t, first) && now - t.endAt < 2500) return;
    if (this.uttering || (this.loudAt > t.endAt + 250 && now - this.loudAt < 200)) return;
    t.released = true; t.startedAt = now; this.carry = ""; this.old = null;
    if (!t.guarded && !t.note && this.plan?.state !== "pause") this.hurtAt = null; // an ordinary answer: it's over
    if (t.mark === "excuse" && !t.counted) {
      t.counted = true; this.excuses++;
      const next = this.excuses === 1 && this.may("excuse") && moveFor("excuse", this.main, this.floor);
      if (next) this.warm(next.to);
    }
    t.past = { user: t.user, said: textOf(t), by: t.parts.map(({ who, text }) => ({ who, text })), ...(this.obey(t) && { did: t.song }) };
    this.history.push(t.past);
    if (this.history.length > KEEP) this.history.shift();
    this.state("speaking");
    this.line.browser({ type: "timing", turn: t.id, ...t.times, sent: now - t.endAt });
    this.flow(t);
    this.finish(t);
  }

  private finish(t: Turn) {
    if (this.turn !== t || t.finished || !t.released || !t.written || t.held.length || t.parts.some((p) => waiting(p) || p.audio.length)) return;
    t.finished = true;
    if (t.move && t.parts.every((p) => p.here || !p.out)) this.arrive(t, t.move.to); // even if their own voice failed
    if (t.past) { t.past.said = textOf(t); t.past.by = t.parts.map(({ who, text }) => ({ who, text })); }
    this.line.browser({ type: "end", turn: t.id });
  }

  /** His turn is over: the browser has played it all. */
  private settle() {
    for (const p of this.turn?.parts ?? []) if (p.out && !p.here) this.meetNow(this.turn!, p); // the page got there first
    this.old = this.turn; this.turn = null; this.finishedAt = this.active = this.now();
    this.duck(false);
    this.keep();
    this.state("listening");
    this.grant();
  }

  private played(t: Turn) {
    const now = this.now();
    return t.playedMs ?? t.parts.reduce((ms, p) => ms + (p.out ? Math.max(0, Math.min(p.audioMs, now - p.at)) : 0), 0);
  }
  /** Keep only what was heard, and from whom. */
  private recount(t: Turn) {
    let left = this.played(t);
    const by: Exchange["by"] = [];
    for (const [i, p] of t.parts.entries()) {
      const total = this.whole(t, p) ? p.audioMs : Math.max(p.audioMs, p.text.length * MS_PER_CHAR), part = p.out ? heardPart(p.text, left, total) : "";
      if (part || !i) by.push({ who: p.who, text: part === p.text ? part : `${part}—` });
      left = Math.max(0, left - p.audioMs);
    }
    t.past!.by = by; t.past!.said = by.map((b) => b.text).join(" ");
  }

  /** Forget the current turn: nothing more from the mind or the voice reaches you. */
  private drop() {
    const t = this.turn!;
    this.turn = null;
    t.stop.abort();
    for (const p of t.parts) if (waiting(p)) this.revoice(p.who);
    this.line.browser({ type: "stop", turn: t.id });
    this.ducked = false;
    // Nothing heard yet: what you said still needs an answer.
    if (t.released) this.finishedAt = this.now(); // his echo may still be on its way
    if (!t.released || this.played(t) < 400) {
      if (t.past) this.history.splice(this.history.indexOf(t.past), 1);
      this.carry = t.note || t.ordered ? "" : t.user; // done already: don't do it twice
      if (t.counted && this.carry) this.excuses--; // the same excuse comes round again
    } else if (t.past) this.recount(t);
    if (t.released) this.old = t;
    if (t.move?.why === "asked" && t.confirmed && this.hurtAt === null) this.arrive(t, t.move.to); // you asked, so they come, even if the words were lost
    if (t.released) this.keep();
  }

  /** It's still making sound: throw the socket away and warm a new one. */
  private revoice(who: TrainerId) {
    const seat = this.voices.get(who);
    this.voices.delete(who);
    seat?.line.close();
    this.warm(who);
  }

  private interrupt() {
    this.drop();
    this.state("listening");
  }

  /** When the last sound we have for this turn will have played. */
  private ends(t: Turn) { return t.parts.reduce((end, p) => (p.out ? p.at : end) + p.audioMs, t.startedAt); }

  /** Every 50 ms: the clock, the money and anything waiting. */
  async tick() {
    if (this.over || !this.ready) return;
    const now = this.now(), t = this.turn;
    if (this.spent() >= MAX_MS) return this.end("That's all the talking for now.");
    if (t?.released) this.active = now;
    if (now - this.active >= (this.reps ? SEEN_IDLE_MS : IDLE_MS)) return this.end("You went quiet, so he hung up.", true);
    if (this.uttering && now - this.heardAt > 1500 && now - this.loudAt > 500) { this.uttering = false; this.duck(false); } // a cough: no words ever came
    if (t && !t.released) this.release(); else if (t) { this.flow(t); this.finish(t); }
    if (this.wish) this.grant();
    if (this.team && now - this.keptAt >= 10_000) this.keep();
    // Nobody told us he finished (lost message, or a voice that went silent): don't stay deaf.
    if (t?.released && now > this.ends(t) + 2500) {
      if (!t.finished) {
        t.written = true;
        for (const p of t.parts) if (waiting(p)) { p.finals = p.asked; this.revoice(p.who); }
        this.flow(t); this.finish(t);
      }
      this.settle();
    } else if (t && !t.released && now - t.endAt > 8000 && !this.uttering) { this.drop(); this.carry = ""; this.state("listening"); }
    if (now - this.began >= this.minutes * 60_000) {
      this.minutes++;
      await this.paid();
    }
  }
}

// ---- The Worker's side of it. ----

/** A message from the page. Only the first one may be long, because it can bring a conversation back. */
export function opened(text: string): FromBrowser | null {
  if (text.length > 16_000) return null;
  try {
    const m = JSON.parse(text);
    return m && typeof m === "object" && (text.length <= 400 || m.type === "start") ? m : null;
  } catch { return null; }
}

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
    think: (messages, signal, most) => muse(model, messages, key, signal, session, get, most),
    past: async (user, ex) => (env.DB ? before(env.DB, user, ex) : null),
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
    call.fromBrowser(opened(e.data) ?? {}); // nonsense counts towards the limit too
  });
  server.addEventListener("close", () => call.end());
  server.addEventListener("error", () => call.end());
  clock = setInterval(() => void call.tick(), 50);
  pings = setInterval(() => { if (ears) push(ears, { event: "ping" }); for (const { line } of call.voices.values()) line.send({ type: "ping" }); }, 20_000);
  void call.start();
  return new Response(null, { status: 101, webSocket: client } as ResponseInit);
}
