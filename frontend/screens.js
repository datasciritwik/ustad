// The screens around the workout, as HTML. They only draw: app.js decides what a tap does.
import { face } from "./face.js";
import { EXERCISES, RANGE, firstPlan } from "./exercises.js";
import { figure, STILL } from "./figure.js";
import { homeLine } from "./greet.js";
import { canSend } from "./share.js";
import { LANGS, WORDS, fill, words } from "./words.js";

const act = (name, label, cls = "q", more = "") => `<button type="button" class="${cls}" data-act="${name}"${more}>${label}</button>`;
/** One layout: stacked on a phone, the big picture (his face, or `art`) beside the words when the screen is wide. */
const page = ({ colour, top = "", title, sub = "", mood = null, art = mood ? face(mood) : "", body = "", end = "", titleAttrs = "", kind = "", name = "" }) => ({
  colour, faced: !!art,
  html: `${art ? `<div class="fa${kind ? ` ${kind}` : ""}">${art}</div>` : ""}<div class="co${name ? ` on-${name}` : ""}"><div class="top">${top}</div><div class="hd"><h1 tabindex="-1"${titleAttrs}>${title}</h1>${sub ? `<p>${sub}</p>` : ""}</div>${body ? `<div class="bd${kind && !art ? ` ${kind}` : ""}">${body}</div>` : ""}${end ? `<div class="end">${end}</div>` : ""}</div>`,
});
const row = (a, b) => `<div class="li"><b>${a}</b><span>${b}</span></div>`;
/** A row that goes somewhere. */
const link = (name, a, b = "") => act(name, `<b>${a}</b>${b ? `<span>${b}</span>` : ""}`, "li");
const picture = (key, d) => figure(EXERCISES[key].figure, d ?? STILL[EXERCISES[key].figure], { gym: EXERCISES[key].mode === "gym" });
const planned = (view) => {
  const key = view.key ?? "squat";
  return { key, ex: EXERCISES[key], plan: view.plan ?? firstPlan(key) };
};
/** "3 sets of 8, 20 kg" */
const planText = (w, ex, plan) => fill(ex.holds ? w.planSeconds : w.planReps, { sets: plan.sets, n: plan.reps }) + (ex.mode === "gym" && plan.kilos ? ` · ${fill(w.kg, { n: plan.kilos })}` : "");
const failedNote = (w, failed) => (failed ? `<span role="alert">${w.forgetFailed}</span>` : "");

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
  home: (view) => {
    const { lang, last, days, today = new Date(), failed } = view, w = words(lang), { key, ex, plan } = planned(view), { line, n } = homeLine({ last, days, today });
    // "counted" is only true of what the camera saw.
    const seen = last && (!last.key || EXERCISES[last.key]?.sees);
    return page({
      colour: "R", top: `<span>${w.app}</span>${seen ? `<span>${fill(w.lastCount, { n: last.counted })}</span>` : ""}`,
      title: fill(w[line], { n: n ?? 0 }), mood: line === "homePain" ? "worry" : line === "homeStreak" ? "proud" : line === "homeGap" ? "glare" : "doubt",
      sub: failedNote(w, failed),
      body: link("plan", w.exercise[key], planText(w, ex, plan)) + link("change", w.change),
      end: act("ready", w.start, "go") + `<nav>${act("attendance", w.attendance)}${act("settings", w.settings)}</nav>`,
    });
  },
  mode: ({ lang }) => {
    const w = words(lang), card = (mode, colour, drawing, d) => act("mode", `${figure(drawing, d, { gym: true })}<b>${w[mode]}</b><small>${w[`${mode}Note`]}</small>`, `card ${colour}`, ` data-mode="${mode}"`);
    return page({ colour: "W", kind: "fill", top: act("back", w.back), title: w.modeTitle, body: `<div class="modes">${card("gym", "K", "squat", 0.7)}${card("cali", "R", "pullup", 0.55)}</div>` });
  },
  pick: (view) => {
    const w = words(view.lang), key = view.key ?? "squat", mode = view.mode ?? EXERCISES[key].mode;
    const tiles = Object.entries(EXERCISES).filter(([, ex]) => ex.mode === mode)
      .map(([k, ex]) => act("exercise", `${ex.sees ? `<i>${w.seesIt}</i>` : ""}${picture(k)}<b>${w.exercise[k]}</b>`, "tile", ` data-key="${k}" aria-pressed="${k === key}"`)).join("");
    return page({
      colour: "W", kind: "fill", name: "pick", top: act("back", w.back), title: w.pickTitle,
      body: `<div class="tabs">${["gym", "cali"].map((m) => act("mode-tab", w[m], "tab", ` data-mode="${m}" aria-pressed="${m === mode}"`)).join("")}</div><div class="ex">${tiles}</div>`,
    });
  },
  plan: (view) => {
    const w = words(view.lang), { key, ex, plan } = planned(view);
    const stepper = (field, label, range) => {
      const to = (by, sign, say) => act("step", sign, "st", ` data-field="${field}" data-by="${by}" aria-label="${label}: ${say}"${(by < 0 ? plan[field] <= range[0] : plan[field] >= range[1]) ? " disabled" : ""}`);
      return `<div class="step"><b>${label}</b>${to(-1, "−", w.fewer)}<output>${plan[field]}</output>${to(1, "+", w.more1)}</div>`;
    };
    return page({
      colour: "W", kind: "move", art: picture(key), top: act("back", w.back), title: w.exercise[key], sub: ex.sees ? w.planSees : w.planPaces,
      body: stepper("sets", w.setsWord, RANGE.sets) + stepper("reps", ex.holds ? w.secondsWord : w.repsWord, ex.holds ? RANGE.seconds : RANGE.reps) + (ex.mode === "gym" ? stepper("kilos", w.kilosWord, RANGE.kilos) : ""),
      end: act("plan-done", w.planDone, "go"),
    });
  },
  settings: ({ lang, sure, failed }) => {
    const w = words(lang);
    return page({
      colour: "W", top: act("back", w.back), title: w.settings, sub: failedNote(w, failed),
      body: link("language", w.language, WORDS[lang]?.name) + link("answers", w.answers) + link("privacy", w.privacy) +
        `<a class="li" href="https://github.com/datasciritwik/ustad" target="_blank" rel="noopener"><b>${w.code}</b></a>` + link("forget", sure ? w.forgetSure : w.forget),
      end: act("home", w.home, "go"),
    });
  },
  attendance: ({ lang, days = [], today = new Date() }) => {
    const w = words(lang), y = today.getFullYear(), m = today.getMonth(), month = `${y}-${String(m + 1).padStart(2, "0")}-`;
    const first = (new Date(y, m, 1).getDay() + 6) % 7, length = new Date(y, m + 1, 0).getDate(); // Monday first
    let came = 0, cells = w.weekdays.map((d) => `<span class="wd" aria-hidden="true">${d}</span>`).join("") + "<span></span>".repeat(first);
    for (let d = 1; d <= length; d++) {
      const here = days.includes(month + String(d).padStart(2, "0")), now = d === today.getDate();
      if (here) came++;
      const label = [d, now && w.todayWord, here && w.came].filter(Boolean).join(", ");
      cells += `<span class="day${here ? " came" : ""}${now ? " now" : ""}" role="img" aria-label="${label}">${d}</span>`;
    }
    return page({
      colour: "W", kind: "month", art: `<div class="cal" style="--weeks:${Math.ceil((first + length) / 7)}">${cells}</div>`,
      top: act("home", w.back), title: w.attendance, sub: came === 0 ? w.noDays : came === 1 ? w.dayCame : fill(w.daysCame, { n: came }),
      body: `<p class="para">${w.attendanceNote}</p>`, end: act("home", w.home, "go"),
    });
  },
  /** E puts the picture from share.js into #card; #shared says what happened. */
  share: ({ lang, canShare = canSend() }) => {
    const w = words(lang);
    return page({
      colour: "K", kind: "shot", art: `<img id="card" alt="${w.share}">`, top: act("back", w.back), title: w.shareTitle, sub: w.shareNote,
      body: `<p class="para" id="shared" role="status"></p>`,
      end: (canShare ? act("share-send", w.shareSend, "go") + act("share-save", w.shareSave) : act("share-save", w.shareSave, "go")) + act("home", w.home),
    });
  },
  ready: (view) => {
    const w = words(view.lang), { ex } = planned(view), voice = view.talk ? row(w.voice, w.voiceNote) : "";
    return page({
      colour: "K", top: act("back", w.back), mood: "calm", title: ex.sees ? w.readyTitle : w.paceTitle, sub: ex.sees ? w.readySub : w.paceSub,
      body: ex.sees ? row(w.video, w.videoNote) + voice + row(w.phone, w.phoneNote) + row(w.stand, w.standNote)
        : voice + row(w.phone, w.placePhone) + row(w.stand, w.standSafe) + (ex.mode === "gym" ? `<p class="para">${w.standGym}</p>` : ""),
      end: act("start", w.start, "go"),
    });
  },
  privacy: ({ lang }) => {
    const w = words(lang);
    return page({ colour: "W", name: "text", top: act("back", w.back), title: w.privacyTitle, body: w.privacyText.map((t) => `<p class="para">${t}</p>`).join(""), end: act("home", w.home, "go") });
  },
  /** `line` is from finishLine(); `note` is how it compares, or why it can't. `counted` is reps, or seconds held. */
  finish: (view) => {
    const { lang, line, counted, refused, note, log, sets } = view, w = words(lang), { key, ex, plan } = planned(view), hurt = line === "hurt";
    const good = ["more", "first", "record", "comeback", "done"].includes(line);
    const mood = hurt ? "worry" : good ? "proud" : { same: "glare", fewer: "doubt", short: "doubt", early: "doubt", refused: "glare", unsaved: "calm", wait: "calm" }[line];
    const num = (n, word, cls = "") => `<p${cls}><b>${n}</b>${word}</p>`;
    return page({
      colour: hurt ? "W" : good && line !== "done" ? "R" : "K", name: "finish", top: `<span>${w.app}</span><span>${w.exercise[key]}${ex.mode === "gym" && plan.kilos ? ` · ${fill(w.kg, { n: plan.kilos })}` : ""}</span>`, mood,
      title: line === "wait" ? w.doneWait : w.finish[line],
      body: `<div class="nums">${num(counted, ex.sees ? w.countedWord : ex.holds ? w.secondsDone : w.repsDone)}${refused ? num(refused, w.refusedWord, ' class="no"') : ""}${sets ? num(sets, w.setsDone) : ""}</div><p class="para" id="note" role="status">${note ?? ""}</p>${ex.sees || hurt ? "" : `<p class="para">${w.honest}</p>`}${hurt ? `<p class="para">${w.hurtNote}</p>` : ""}`,
      // After pain the easy button takes you home, not straight into another set, and there is nothing to show off.
      end: (hurt ? act("home", w.home, "go") : act("start", w.again, "go")) +
        `<nav>${hurt ? act("start", w.again) : act("home", w.home) + (counted ? act("share", w.share) : "")}${act("attendance", w.attendance)}${log ? act("copy", w.copy, "q small") : ""}</nav>`,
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
