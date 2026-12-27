// The picture you can send: his face and your numbers. No name, no video, no song.
import { EXERCISES } from "./exercises.js";
import { face } from "./face.js";
import { fill, words } from "./words.js";

const W = 1080, H = 1350, EDGE = 84, INK = "#0d0c0c";
const NAME = "ustad.png";
export const SITE = "ustad.meetdev.in";

const asFile = (/** @type {BlobPart} */ blob) => new File([blob], NAME, { type: "image/png" });
/** Can this browser hand a picture to other apps? */
export const canSend = () => !!globalThis.navigator?.canShare?.({ files: [asFile("x")] });

/** What's written on the card. @param {{ lang: string, key: string, counted: number, refused?: number, today?: Date }} what */
export function cardText({ lang, key, counted, refused = 0, today = new Date() }) {
  const w = words(lang), names = /** @type {Record<string, string>} */ (w.exercise), line = EXERCISES[key].holds ? w.cardSeconds : w.cardReps;
  return {
    number: String(counted),
    // The number is drawn huge by itself, so the line under it starts after it.
    line: line.startsWith("{n}") ? line.slice(3).trim() : fill(line, { n: counted }),
    exercise: names[key],
    refused: refused ? fill(w.cardRefused, { n: refused }) : "",
    date: today.toLocaleDateString(lang === "en" || lang === "hi" ? "en-IN" : `${lang === "od" ? "or" : lang}-IN`, { day: "numeric", month: "long" }),
    try: w.cardTry, app: w.app, site: SITE,
  };
}

/** @param {string} svg @returns {Promise<HTMLImageElement>} */
const picture = (svg) => new Promise((done, fail) => {
  const image = new Image();
  image.onload = () => done(image);
  image.onerror = () => fail(new Error("face"));
  image.src = "data:image/svg+xml," + encodeURIComponent(svg.replace("<svg", '<svg xmlns="http://www.w3.org/2000/svg" width="1170" height="1020"').replaceAll("var(--i)", INK));
});

/** 1080×1350 PNG. Also fills the preview on the share screen, if it's open. @param {Parameters<typeof cardText>[0]} what @returns {Promise<Blob>} */
export async function card(what) {
  const text = cardText(what);
  const [him] = await Promise.all([picture(face("proud")), document.fonts.load("900 100px Archivo").catch(() => {})]);
  const canvas = Object.assign(document.createElement("canvas"), { width: W, height: H });
  const c = /** @type {CanvasRenderingContext2D} */ (canvas.getContext("2d"));
  c.fillStyle = "#f22f1d";
  c.fillRect(0, 0, W, H);
  /** One line of text, made smaller until it fits. */
  const write = (/** @type {string} */ s, /** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ size, { colour = "#fff", align = "left", weight = 900, room = W - 2 * EDGE } = {}) => {
    const font = () => (c.font = `${weight} ${size}px Archivo, system-ui, sans-serif`);
    for (font(); size > 20 && c.measureText(s).width > room; font()) size -= 2;
    c.fillStyle = colour;
    c.textAlign = /** @type {CanvasTextAlign} */ (align);
    c.fillText(s, x, y);
  };
  write(text.app, EDGE, 134, 64, { room: 420 });
  write(text.date, W - EDGE, 134, 42, { align: "right", weight: 700, room: 420 });
  c.drawImage(him, (W - 620) / 2, 170, 620, 540);
  write(text.number, EDGE - 10, 960, 300);
  write(text.line, EDGE, 1054, 76);
  write(text.exercise, EDGE, 1132, 50, { colour: INK });
  if (text.refused) write(text.refused, EDGE, 1190, 42, { colour: INK, weight: 700 });
  write(text.try, EDGE, 1284, 40, { weight: 700, room: 420 });
  write(text.site, W - EDGE, 1284, 40, { align: "right", room: 480 });
  const blob = /** @type {Blob} */ (await new Promise((done, fail) => canvas.toBlob((b) => (b ? done(b) : fail(new Error("card"))), "image/png")));
  const preview = /** @type {HTMLImageElement | null} */ (document.querySelector("#screen img#card"));
  if (preview) preview.src = URL.createObjectURL(blob);
  return blob;
}

/** Opens the phone's share menu. Call it from the tap itself. Resolves false if they closed it. @param {Blob} blob @param {string} text */
export const send = (blob, text) => navigator.share({ files: [asFile(blob)], text }).then(() => true, (e) => { if (e.name === "AbortError") return false; throw e; });

/** Puts the picture in the downloads. @param {Blob} blob */
export function saveFile(blob) {
  const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: NAME });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
}
