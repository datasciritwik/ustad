// The panels that cover a workout: paused, about to quit, hurt. Only the drawing; workout.js decides what a tap does.
import { face } from "./face.js";
import { fill } from "./words.js";

/** @param {string} name @param {string} label @param {string} [cls] @param {string} [id] */
const act = (name, label, cls = "q", id = "") => `<button type="button" class="${cls}" data-act="${name}"${id ? ` id="${id}"` : ""}>${label}</button>`;

/**
 * `who` is speaking now. `calm` is for after pain: no jokes for the rest of the day.
 * @param {"pause" | "quit" | "hurt"} kind
 * @param {{ w: ReturnType<typeof import("./words.js").words>, set: number, sets: number, left: number, calm?: boolean, who?: string }} view
 */
export function panel(kind, { w, set, sets, left, calm, who }) {
  const hurt = kind === "hurt";
  const [title, sub, mood, buttons] = hurt
    ? [w.hurtTitle, w.hurtDo, "worry", act("end", w.hurtStop, "go") + act("fine", w.fine, "q", "fine")]
    : kind === "quit"
      ? [calm ? w.stop : w.quitTitle, fill(w.leftReps, { n: left }), calm ? "worry" : "shout", act("resume", calm ? w.resume : w.quitNo, "go") + act("hurts", w.hurts) + act("end", w.quitYes)]
      : [calm ? w.pause : w.pauseTitle, "", calm ? "worry" : "doubt", act("resume", w.resume, "go") + act("hurts", w.hurts) + act("stop", w.stop)];
  return {
    colour: hurt ? "W" : kind === "quit" && !calm ? "R" : "K",
    html: `<p class="at">${fill(w.setOf, { n: set, m: sets })}</p><h2 id="cover-title" tabindex="-1">${title}</h2>${sub ? `<p class="sub">${sub}</p>` : ""}<div class="him">${face(/** @type {any} */ (mood), who)}</div>${hurt ? `<p id="said" role="status"></p>` : ""}<div class="choose">${buttons}</div>`,
  };
}
