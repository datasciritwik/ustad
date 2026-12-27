// The card, drawn on a canvas: his proud face, your numbers and his rubber stamp. One drawing makes the picture, the reveal and the video.
import { MOUSTACHE_D, face } from "./face.js";
import { thud } from "./sounds.js";

const W = 1080, E = 84, RED = "#f22f1d", INK = "#0d0c0c";
const FONT = "Archivo, system-ui, sans-serif";
/** Story for Instagram and WhatsApp status, post for X and LinkedIn. @param {string} shape @returns {[number, number]} */
export const sizeOf = (shape) => [W, shape === "post" ? 1350 : 1920];
/** Seconds: when the stamp lands, and when everything is still. */
export const HIT = 1.4, END = 2.15;

// Where things go in each shape. `head` is [top, height, most lines, biggest size].
const PLACES = {
  story: { top: 150, head: [215, 310, 3, 132], face: [200, 525, 680], number: [1450, 430], unit: [1540, 84], exercise: [1625, 50], refused: [1695, 48], rule: 1750, foot: 1830, stamp: [800, 1245, 480] },
  post: { top: 112, head: [155, 210, 2, 108], face: [300, 375, 460], number: [1030, 330], unit: [1100, 66], exercise: [1163, 42], refused: [1216, 40], rule: 1246, foot: 1308, stamp: [815, 905, 430] },
};

/** Fast at first, then settling. 0 to 1. */
const ease = (/** @type {number} */ x) => (x >= 1 ? 1 : x <= 0 ? 0 : 1 - 2 ** (-10 * x));
const within = (/** @type {number} */ x) => Math.min(1, Math.max(0, x));

/** @param {CanvasRenderingContext2D} c @param {number} size */
const set = (c, size, weight = 900) => {
  c.font = `${weight} ${size}px ${FONT}`;
  if ("fontStretch" in c) c.fontStretch = weight === 900 ? "semi-expanded" : "normal";
};
const latin = (/** @type {string} */ s) => !/[\u0900-\u0D7F]/.test(s); // Indian scripts keep their own spacing and need more height

/** One line, made smaller until it fits. @param {CanvasRenderingContext2D} c @param {string} s @param {number} x @param {number} y @param {number} size */
function write(c, s, x, y, size, { colour = "#fff", align = "left", weight = 900, room = W - 2 * E } = {}) {
  set(c, size, weight);
  const wide = c.measureText(s).width;
  if (wide > room) set(c, (size = (size * room) / wide), weight);
  c.fillStyle = colour;
  c.textAlign = /** @type {CanvasTextAlign} */ (align);
  c.fillText(s, x, y);
}

/** Every way to break words into `n` lines. @param {string[]} words @param {number} n @returns {string[][]} */
const breaks = (words, n) => (n === 1 ? [[words.join(" ")]] : words.slice(0, words.length - n + 1).flatMap((_, i) => breaks(words.slice(i + 1), n - 1).map((rest) => [words.slice(0, i + 1).join(" "), ...rest])));

/** The breaking that lets the words be biggest in this box. @param {CanvasRenderingContext2D} c */
function fit(c, /** @type {string} */ text, /** @type {number} */ room, /** @type {number} */ height, /** @type {number} */ most, /** @type {number} */ biggest) {
  const words = text.split(" "), leading = latin(text) ? 1.05 : 1.42;
  let best = { lines: [text], size: 0, leading };
  set(c, 100);
  const widest = (/** @type {string[]} */ lines) => Math.max(...lines.map((l) => c.measureText(l).width));
  for (let n = 1; n <= Math.min(most, words.length); n++) {
    // The most even breaking into n lines; another line has to earn its place.
    const lines = breaks(words, n).sort((a, b) => widest(a) - widest(b))[0];
    const size = Math.min(biggest, (100 * room) / widest(lines), height / (n * leading));
    if (size > best.size * 1.08) best = { lines, size, leading };
  }
  return best;
}

/** Numbers that look random but never change. */
const noise = (/** @type {number} */ x, /** @type {number} */ y) => {
  const at = (/** @type {number} */ i, /** @type {number} */ j) => { const n = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return n - Math.floor(n); };
  const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, s = u * u * (3 - 2 * u), t = v * v * (3 - 2 * v);
  return (at(i, j) * (1 - s) + at(i + 1, j) * s) * (1 - t) + (at(i, j + 1) * (1 - s) + at(i + 1, j + 1) * s) * t;
};

/** A real rubber stamp: a double frame, the words, then a rough edge and ink that didn't take everywhere. */
function rubberStamp(/** @type {string} */ text, /** @type {number} */ width, /** @type {string} */ colour) {
  const upper = text.toUpperCase(), words = upper.split(" ");
  const canvas = Object.assign(document.createElement("canvas"), { width, height: width });
  const c = /** @type {CanvasRenderingContext2D} */ (canvas.getContext("2d", { willReadFrequently: true }));
  const room = width - 100; // inside both frames
  set(c, 100);
  // Short words stay on one line; "PASSED BY / USTAD" takes two, each as wide as the stamp.
  const lines = upper.length <= 10 || words.length === 1 ? [upper]
    : breaks(words, 2).sort((a, b) => Math.max(...a.map((l) => c.measureText(l).width)) - Math.max(...b.map((l) => c.measureText(l).width)))[0];
  const rows = lines.map((line) => {
    set(c, 100);
    const size = Math.min(150, (10000 / c.measureText(line).width) * (room / 100));
    set(c, size);
    const m = c.measureText(line);
    return { line, size, up: m.actualBoundingBoxAscent, down: m.actualBoundingBoxDescent };
  });
  const gap = 22, tache = 46, textHeight = rows.reduce((sum, r) => sum + r.up + r.down + gap, 0);
  const height = Math.round(textHeight + tache + 92);
  canvas.height = height;
  c.strokeStyle = c.fillStyle = colour;
  c.lineJoin = "round";
  for (const [inset, thick] of [[11, 17], [32, 6]]) {
    c.lineWidth = thick;
    c.beginPath();
    c.roundRect(inset, inset, width - 2 * inset, height - 2 * inset, 40 - inset / 2);
    c.stroke();
  }
  c.textAlign = "center";
  let y = 48;
  for (const r of rows) {
    set(c, r.size);
    c.fillText(r.line, width / 2, y + r.up);
    if (!latin(r.line)) { c.lineWidth = 3.5; c.strokeText(r.line, width / 2, y + r.up); } // thinner letters than Archivo's, so press harder
    y += r.up + r.down + gap;
  }
  c.save();
  c.translate(width / 2 - 195 * 0.36, y - 164 * 0.36);
  c.scale(0.36, 0.36);
  c.fill(new Path2D(MOUSTACHE_D));
  c.restore();

  // Indian letters are finer, so their edge and grain are gentler, or they'd turn to mud.
  const rough = latin(upper) ? 1 : 0.55;
  const from = c.getImageData(0, 0, width, height), to = c.createImageData(width, height);
  for (let py = 0; py < height; py++) {
    for (let px = 0; px < width; px++) {
      const sx = Math.round(px + rough * ((noise(px / 5, py / 5) - 0.5) * 6 + (noise(px / 23, py / 23) - 0.5) * 4));
      const sy = Math.round(py + rough * ((noise(px / 5 + 40, py / 5) - 0.5) * 6 + (noise(px / 23, py / 23 + 40) - 0.5) * 4));
      if (sx < 0 || sy < 0 || sx >= width || sy >= height) continue;
      const s = 4 * (sy * width + sx), d = 4 * (py * width + px);
      if (!from.data[s + 3]) continue;
      let ink = 0.8 + 0.34 * noise(px / 70 + 7, py / 45 + 3); // pressed harder here than there
      const worn = noise(px / 26 + 11, py / 26 + 5), grain = noise(px / 2.4, py / 2.4);
      if (grain < 0.16 * rough) ink *= 0.45;
      if (worn > 0.7 && grain < 0.5 * rough) ink *= 0.4;
      to.data[d] = from.data[s]; to.data[d + 1] = from.data[s + 1]; to.data[d + 2] = from.data[s + 2];
      to.data[d + 3] = from.data[s + 3] * within(ink);
    }
  }
  c.putImageData(to, 0, 0);
  return canvas;
}

/** @param {string} svg @returns {Promise<HTMLImageElement>} */
const picture = (svg) => new Promise((done, fail) => {
  const image = new Image();
  image.onload = () => done(image);
  image.onerror = () => fail(new Error("face"));
  image.src = "data:image/svg+xml," + encodeURIComponent(svg.replace("<svg", '<svg xmlns="http://www.w3.org/2000/svg" width="1170" height="1020"'));
});

// The moustaches that fly out from under the stamp: which way, how big, how far they turn.
const FLYING = [[-2.6, 0.42, -0.7], [-1.75, 0.3, 0.5], [-0.75, 0.46, 0.8], [0.35, 0.3, -0.5], [2.45, 0.36, 0.6]];

/**
 * Gets the card ready. `draw(c, t)` paints it as it is `t` seconds into the reveal; from END on it's the picture.
 * @param {ReturnType<typeof import("./share.js").cardText>} text @param {string} shape
 */
export async function loadCard(text, shape) {
  const [, H] = sizeOf(shape), at = PLACES[shape === "post" ? "post" : "story"];
  const record = text.record, back = record ? INK : RED, mark = record ? RED : INK, big = record ? RED : "#fff", soft = record ? "#fff" : INK;
  const all = Object.values(text).join(" ");
  const [him] = await Promise.all([
    picture(face("proud").replaceAll("var(--i)", mark)),
    ...[700, 900].map((weight) => document.fonts.load(`${weight} 100px Archivo`, all).catch(() => [])),
  ]);
  const stamp = rubberStamp(text.stamp, at.stamp[2], mark);

  /** @param {CanvasRenderingContext2D} c @param {number} t */
  const draw = (c, t) => {
    c.textBaseline = "alphabetic";
    c.fillStyle = back;
    c.fillRect(0, 0, W, H);
    c.save();
    // It lands, then the stamp shakes it.
    const land = 1.09 - 0.09 * ease(t / 0.45), since = t - HIT, shake = since > 0 && since < 0.28 ? 18 * (1 - since / 0.28) ** 2 : 0;
    c.translate(W / 2 + shake * Math.sin(since * 70), H / 2 + shake * Math.cos(since * 55));
    c.scale(land, land);
    c.translate(-W / 2, -H / 2);

    write(c, text.app, E, at.top, 64, { room: 420 });
    write(c, text.date, W - E, at.top, 42, { align: "right", weight: 700, room: 420 });
    const [top, height, most, biggest] = at.head, head = fit(c, text.headline, W - 2 * E, height, most, biggest);
    let y = top;
    head.lines.forEach((line) => {
      write(c, line, E, y + head.size * (head.leading > 1.2 ? 1.02 : 0.86), head.size);
      y += head.size * head.leading;
    });
    const [fx, fy, fw] = at.face;
    c.drawImage(him, fx, fy, fw, (fw * 340) / 390);

    const [ny, ns] = at.number, shown = String(Math.round(Number(text.number) * ease((t - 0.25) / 1)));
    set(c, ns);
    const fitted = Math.min(ns, (ns * 510) / c.measureText(text.number).width); // sized for where it ends, so it doesn't jump
    c.letterSpacing = `${-fitted * 0.04}px`;
    write(c, shown, E - 14, ny, fitted, { colour: big, room: W });
    c.letterSpacing = "0px";
    write(c, text.unit, E, at.unit[0], at.unit[1], { colour: big, room: 560 });
    write(c, text.exercise, E, at.exercise[0], at.exercise[1], { colour: soft });
    if (text.refused) write(c, text.refused, E, at.refused[0], at.refused[1], { colour: soft, weight: 700 });
    c.fillStyle = soft;
    c.fillRect(E, at.rule, W - 2 * E, 5);
    write(c, text.try, E, at.foot, 42, { weight: 700, room: 420 });
    write(c, text.site, W - E, at.foot, 42, { align: "right", room: 480 });

    const [sx, sy] = at.stamp;
    if (since > 0 && since < 0.7) {
      const out = ease(since / 0.7), path = new Path2D(MOUSTACHE_D);
      for (const [way, size, turn] of FLYING) {
        c.save();
        c.globalAlpha = 1 - (since / 0.7) ** 2;
        c.translate(sx + Math.cos(way) * (170 + 250 * out), sy + Math.sin(way) * (130 + 220 * out));
        c.rotate(turn * out);
        c.scale(size, size);
        c.translate(-195, -218);
        c.fillStyle = record ? RED : "#fff";
        c.fill(path);
        c.restore();
      }
    }
    const fall = within((t - (HIT - 0.16)) / 0.16);
    if (fall > 0) {
      c.translate(sx, sy);
      c.rotate(-0.19);
      const scale = 2.3 - 1.3 * fall * fall;
      c.scale(scale, scale);
      c.globalAlpha = Math.min(1, fall * 1.6);
      // A thin halo of the card's own colour keeps the ink readable where it crosses the number.
      c.shadowColor = back;
      c.shadowBlur = 14;
      c.drawImage(stamp, -stamp.width / 2, -stamp.height / 2);
    }
    c.restore();
  };
  return { shape, draw };
}

/**
 * Plays the reveal on the card on screen, once. `skip` jumps to the end.
 * @param {HTMLCanvasElement} canvas @param {Awaited<ReturnType<typeof loadCard>>} scene @param {boolean} moving
 */
export function play(canvas, scene, moving) {
  [canvas.width, canvas.height] = sizeOf(scene.shape);
  const c = /** @type {CanvasRenderingContext2D} */ (canvas.getContext("2d"));
  let frame = 0, hit = false, from = 0;
  const still = () => { cancelAnimationFrame(frame); frame = 0; scene.draw(c, END); canvas.dataset.still = "1"; };
  const next = (/** @type {number} */ now) => {
    from ||= now;
    const t = (now - from) / 1000;
    if (t >= END) return still();
    scene.draw(c, t);
    if (!hit && t >= HIT) { hit = true; thud(); navigator.vibrate?.(60); }
    frame = requestAnimationFrame(next);
  };
  delete canvas.dataset.still;
  if (moving) { scene.draw(c, 0); frame = requestAnimationFrame(next); } else still();
  return { skip: () => { if (frame) still(); }, stop: () => cancelAnimationFrame(frame) };
}
