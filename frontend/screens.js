// The screens around the workout, as HTML. They only draw: app.js decides what a tap does.
import { face } from "./face.js";
import { LANGS, WORDS, fill, words } from "./words.js";

const act = (name, label, cls = "q", more = "") => `<button type="button" class="${cls}" data-act="${name}"${more}>${label}</button>`;
/** One layout: stacked on a phone, his face beside the words when the screen is wide. */
const page = ({ colour, top = "", title, sub = "", mood = null, body = "", end = "", titleAttrs = "" }) => ({
  colour, faced: !!mood,
  html: `${mood ? `<div class="fa">${face(mood)}</div>` : ""}<div class="co"><div class="top">${top}</div><div class="hd"><h1 tabindex="-1"${titleAttrs}>${title}</h1>${sub ? `<p>${sub}</p>` : ""}</div>${body ? `<div class="bd">${body}</div>` : ""}<div class="end">${end}</div></div>`,
});
const row = (a, b) => `<div class="li"><b>${a}</b><span>${b}</span></div>`;

export const QUESTIONS = /** @type {const} */ (["often", "goal", "stops"]);

export const SCREENS = {
  lang: ({ lang }) => {
    const w = words(lang), tag = (code) => (code === "hi" ? "hi" : code === "od" ? "or" : code);
    return page({
      colour: "W", top: `<span>${w.app}</span>`, title: w.title, titleAttrs: ` class="native" lang="${tag(lang)}"`,
      body: `<div class="lg">${LANGS.map((code) => act("pick", WORDS[code]?.name, "", ` data-lang="${code}" lang="${tag(code)}" aria-pressed="${code === lang}"`)).join("")}</div>`,
      end: act("lang-done", `<span lang="${tag(lang)}">${w.go}</span>`, "go"),
    });
  },
  question: ({ lang, step, answers }) => {
    const w = words(lang), key = QUESTIONS[step];
    return page({
      colour: "W", title: w[key], sub: w[`${key}Sub`], mood: key === "often" ? "doubt" : "glare",
      top: `${act("back", w.back)}<span class="sp"><span>${fill(w.of, { n: step + 1 })}</span>${act("skip", w.skip)}</span>`,
      body: w[`${key}Options`].map((o, n) => act("answer", `<b>${o}</b>`, "li", ` data-n="${n}" aria-pressed="${answers[key] === n}"`)).join(""),
    });
  },
  reply: ({ lang, answers }) => {
    const w = words(lang), stops = answers.stops, goal = w.goalOptions[answers.goal];
    return page({
      colour: "R", top: act("back", w.back), title: w.replies[stops ?? 4], mood: stops === 3 ? "proud" : "glare",
      sub: goal ? fill(w.goalWas, { goal }) : w.answerLater,
      end: act("chalo", w.chalo, "go"),
    });
  },
  home: ({ lang, last, sure, failed }) => {
    const w = words(lang);
    return page({
      colour: "R", top: `<span>${w.app}</span>${last ? `<span>${fill(w.lastCount, { n: last.counted })}</span>` : ""}`,
      title: last?.hurt ? w.homePain : last ? w.homeAgain : w.homeLine, mood: last?.hurt ? "worry" : "doubt",
      sub: failed ? `<span role="alert">${w.forgetFailed}</span>` : "",
      end: act("ready", w.start, "go") + `<nav>${act("language", w.language)}${act("answers", w.answers)}${act("privacy", w.privacy)}<a class="q" href="https://github.com/datasciritwik/ustad" target="_blank" rel="noopener">${w.code}</a>${act("forget", sure ? w.forgetSure : w.forget)}</nav>`,
    });
  },
  ready: ({ lang, talk }) => {
    const w = words(lang);
    return page({
      colour: "K", top: act("home", w.back), title: w.readyTitle, sub: w.readySub, mood: "calm",
      body: row(w.video, w.videoNote) + (talk ? row(w.voice, w.voiceNote) : "") + row(w.phone, w.phoneNote) + row(w.stand, w.standNote),
      end: act("start", w.start, "go"),
    });
  },
  privacy: ({ lang }) => {
    const w = words(lang);
    return page({ colour: "W", top: act("home", w.back), title: w.privacyTitle, body: w.privacyText.map((t) => `<p class="para">${t}</p>`).join(""), end: act("home", w.home, "go") });
  },
  /** `line` is from finishLine(); `note` is how it compares, or why it can't. */
  finish: ({ lang, line, counted, refused, note, log }) => {
    const w = words(lang), hurt = line === "hurt";
    const mood = hurt ? "worry" : { more: "proud", first: "proud", same: "glare", fewer: "doubt", short: "doubt", refused: "glare", unsaved: "calm", wait: "calm" }[line];
    return page({
      colour: hurt ? "W" : line === "more" || line === "first" ? "R" : "K", top: `<span>${w.app}</span>`, mood,
      title: line === "wait" ? w.doneWait : w.finish[line],
      body: `<div class="nums"><p><b>${counted}</b>${w.countedWord}</p>${refused ? `<p class="no"><b>${refused}</b>${w.refusedWord}</p>` : ""}</div><p class="para" id="note" role="status">${note}</p>${hurt ? `<p class="para">${w.hurtNote}</p>` : ""}`,
      // After pain the easy button takes you home, not straight into another set.
      end: (hurt ? act("home", w.home, "go") + act("start", w.again) : act("start", w.again, "go") + act("home", w.home)) + (log ? act("copy", w.copy, "q small") : ""),
    });
  },
  problem: ({ lang, kind, log }) => {
    const w = words(lang);
    return page({
      colour: "K", top: act("home", w.back), title: w[kind], sub: w[`${kind}Do`], mood: "worry",
      end: act("start", w.retry, "go") + act("home", w.home) + (log ? act("copy", w.copy, "q small") : ""),
    });
  },
};
