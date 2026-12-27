// Sending the card: what's written on it, the picture, the video, and the phone's share menu. No name, no camera, no song.
import { END, HIT, sizeOf } from "./card.js";
import { EXERCISES } from "./exercises.js";
import { tape, thud } from "./sounds.js";
import { fill, words } from "./words.js";

export const SITE = "ustad.meetdev.in";
const HEAD = /** @type {const} */ ({ record: "headRecord", back: "headBack", streak: "headStreak", first: "headFirst", every: "headEvery" });

/**
 * Everything written on the card, and nothing else goes on it. `days` is the streak, `showed` changes the stamp.
 * @param {{ lang: string, key: string, counted: number, refused?: number, sets?: number, kilos?: number, head?: keyof typeof HEAD, days?: number, showed?: boolean, today?: Date }} what
 */
export function cardText({ lang, key, counted, refused = 0, sets = 0, kilos = 0, head = "every", days = 3, showed = false, today = new Date() }) {
  // Some browsers have no month names for some languages and print "M01"; English then.
  const day = (/** @type {string} */ locale) => today.toLocaleDateString(locale, { day: "numeric", month: "long", numberingSystem: "latn" });
  const date = day(lang === "en" || lang === "hi" ? "en-IN" : `${lang === "od" ? "or" : lang}-IN`);
  const w = words(lang), names = /** @type {Record<string, string>} */ (w.exercise), ex = EXERCISES[key];
  return {
    number: String(counted),
    unit: ex.holds ? w.secondsDone : w.repsDone,
    exercise: [names[key], ex.mode === "gym" && kilos ? fill(w.kg, { n: kilos }) : "", sets ? (sets === 1 ? w.cardSet : fill(w.cardSets, { n: sets })) : ""].filter(Boolean).join(" · "),
    refused: refused ? fill(w.cardRefused, { n: refused }) : "",
    headline: fill(w[HEAD[head]], { n: days }),
    stamp: showed ? w.stampShow : w.stampPass,
    date: /M\d/.test(date) ? day("en-IN") : date,
    try: w.cardTry, app: w.app, site: SITE,
    record: head === "record",
  };
}

const nameOf = (/** @type {string} */ type) => `ustad.${type.startsWith("video/mp4") ? "mp4" : type.startsWith("video/webm") ? "webm" : "png"}`;
const asFile = (/** @type {Blob | string} */ blob, type = (typeof blob !== "string" && blob.type) || "image/png") => new File([blob], nameOf(type), { type });
/** Can this browser hand a file of this type to other apps? */
export const canSend = (type = "image/png") => !!globalThis.navigator?.canShare?.({ files: [asFile("x", type)] });

/** Opens the phone's share menu. Call it from the tap itself. Resolves false if they closed it. @param {Blob} blob @param {string} text */
export const send = (blob, text) => navigator.share({ files: [asFile(blob)], text }).then(() => true, (e) => { if (e.name === "AbortError") return false; throw e; });

/** Puts it in the downloads. @param {Blob} blob */
export function saveFile(blob) {
  const file = asFile(blob);
  const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(file), download: file.name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
}

const canvasFor = (/** @type {string} */ shape) => {
  const [width, height] = sizeOf(shape);
  const canvas = Object.assign(document.createElement("canvas"), { width, height });
  return { canvas, c: /** @type {CanvasRenderingContext2D} */ (canvas.getContext("2d")) };
};
/** The finished card as a PNG. @param {Awaited<ReturnType<typeof import("./card.js").loadCard>>} scene @returns {Promise<Blob>} */
export function pictureOf(scene) {
  const { canvas, c } = canvasFor(scene.shape);
  scene.draw(c, END);
  return new Promise((done, fail) => canvas.toBlob((b) => (b ? done(b) : fail(new Error("card"))), "image/png"));
}

/** What this browser can record, mp4 first. "" if it can't, and then the video isn't offered. */
export function videoType() {
  const Recorder = globalThis.MediaRecorder;
  if (!Recorder || !globalThis.HTMLCanvasElement?.prototype.captureStream) return "";
  return ["video/mp4;codecs=avc1.640028,mp4a.40.2", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm"].find((t) => Recorder.isTypeSupported(t)) ?? "";
}
export const SECONDS = 5;
const SLOW = 0.8; // the reveal runs a little slower in the video
/** Records the reveal. It takes as long as the video is. @param {Parameters<typeof pictureOf>[0]} scene @param {string} type @returns {Promise<Blob>} */
export function film(scene, type) {
  const { canvas, c } = canvasFor(scene.shape);
  scene.draw(c, 0);
  const sound = tape(), stream = canvas.captureStream(30);
  for (const track of sound?.stream.getAudioTracks() ?? []) stream.addTrack(track);
  const recorder = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 6_000_000 }), parts = /** @type {Blob[]} */ ([]);
  return new Promise((done, fail) => {
    recorder.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); };
    recorder.onerror = () => fail(new Error("video"));
    recorder.onstop = () => {
      for (const track of stream.getTracks()) track.stop();
      const blob = new Blob(parts, { type: type.split(";")[0] });
      if (blob.size) done(blob); else fail(new Error("video"));
    };
    recorder.start();
    if (sound) thud(HIT / SLOW, sound);
    const from = performance.now();
    const frame = () => {
      const at = (performance.now() - from) / 1000;
      if (at >= SECONDS) return recorder.stop();
      scene.draw(c, at * SLOW); // drawn every frame, even when still: the recorder only takes what's drawn
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  });
}
