// Who is speaking during a workout, and what happens when the line drops. Only rules: no screen, no sound, no network.
import { TRAINERS, TRAINER_IDS, trainerOf } from "./trainers.js";
/** @typedef {import("./trainers.js").TrainerId} TrainerId */

/** A trainer's name as written on screen: Hindi is in English letters there. @param {unknown} who @param {string} lang */
export const nameOf = (who, lang) => { const { name } = TRAINERS[trainerOf(who)]; return (lang !== "hi" && name[lang]) || name.en; };
/** Where a recorded shout is. Ustad's have no folder of their own. @param {string} voice the language @param {TrainerId} who @param {string} name */
export const shoutFile = (voice, who, name) => `/voice/${voice}/${who === "ustad" ? "" : `${who}/`}${name}.mp3`;

/** Who has the floor. `main` runs the workout. @param {unknown} main */
export function floor(main) {
  const boss = trainerOf(main);
  let who = boss, changed = false;
  /** @type {{ trainer: TrainerId, reason: string }[]} */ const switches = [];
  return {
    get who() { return who; },
    get main() { return boss; },
    /** Everyone who isn't speaking, in the same order every time. */
    get others() { return TRAINER_IDS.filter((id) => id !== who); },
    /** Ustad alone, all workout: then nothing on screen needs to say who it is. */
    get named() { return changed || who !== "ustad"; },
    /** Each switch, to save with the workout. */
    switches,
    /** Someone took over. Nobody we don't know. @param {{ who?: unknown, why?: string }} m @returns {boolean} */
    take(m) {
      const next = trainerOf(m.who);
      if (next !== m.who) return false;
      if (switches.length < 12) switches.push({ trainer: next, reason: String(m.why ?? "") });
      changed ||= next !== who; who = next;
      return true;
    },
    /** What the server remembers, in case what we heard was cut short. @param {unknown} next */
    is(next) { if (trainerOf(next) === next && next !== who) { who = trainerOf(next); changed = true; } },
  };
}

export const DROPPED = "He lost the line.", LASTED = 10_000; // ms. A call shorter than this isn't worth trying again and again
/**
 * After a call ends: "now" tries once by itself, "rep" waits for your next rep, "" is for good.
 * `tries` is how often we've already tried since a call that lasted.
 * @param {{ reason: string, again: boolean, lasted: number, tries: number }} call @returns {"now" | "rep" | ""}
 */
export function comeBack({ reason, again, lasted, tries }) {
  if (!again) return "";
  if (reason === DROPPED) return lasted > LASTED || !tries ? "now" : "";
  return lasted > LASTED ? "rep" : "";
}

/**
 * The server sends faster than anyone speaks. This holds back who has the floor, and their words, until the voice
 * before them has finished. Anything about pain passes at once.
 * @param {(m: any) => void} on @param {(m: any) => number} ahead ms until this message's voice is heard @param {{ now?: () => number, later?: (f: () => void, ms: number) => any, cancel?: (id: any) => void }} [clock]
 */
export function inTurn(on, ahead, { now = () => performance.now(), later = setTimeout, cancel = clearTimeout } = {}) {
  let last = "", due = 0;
  /** @type {{ m: any, timer: any }[]} */ let waiting = [];
  /** Everything held back, now, in order: the voice before them was cut. */
  const flush = () => { const all = waiting; waiting = []; due = 0; for (const { m, timer } of all) { cancel(timer); on(m); } };
  return {
    flush,
    /** @param {any} m */
    see(m) {
      if (m.type === "help" || m.type === "over" || (m.type === "say" && m.kind)) { flush(); if (m.who) last = m.who; return on(m); }
      if (m.type === "memory" && waiting.length) { // it already knows who comes next: not before we've heard them
        const entry = { m, timer: later(() => { waiting = waiting.filter((w) => w !== entry); on(m); }, Math.max(0, due - now())) };
        return void waiting.push(entry);
      }
      if (!m.who || (m.type !== "floor" && m.type !== "say")) return on(m);
      if (last && m.who !== last) due = Math.max(due, now() + ahead(m));
      last = m.who;
      const wait = due - now();
      if (wait <= 0 && !waiting.length) return on(m);
      const entry = { m, timer: later(() => { waiting = waiting.filter((w) => w !== entry); on(m); }, Math.max(0, wait)) };
      waiting.push(entry);
    },
  };
}
