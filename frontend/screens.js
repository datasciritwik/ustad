// The screens around the workout, as HTML. They only draw: app.js decides what a tap does.
import { face } from "./face.js";
import { EXERCISES, RANGE, firstPlan } from "./exercises.js";
import { figure, STILL } from "./figure.js";
import { proudLine } from "./finish.js";
import { bestOf, countedDays, homeLine, streakOf } from "./greet.js";
import { dayOf, sumsOf } from "./prefs.js";
import { nameOf } from "./floor.js";
import { VIEW } from "./reps.js";
import { canSend, videoType } from "./share.js";
import { TRAINERS, TRAINER_IDS } from "./trainers.js";
import { LANGS, WORDS, fill, words } from "./words.js";

const act = (name, label, cls = "q", more = "") => `<button type="button" class="${cls}" data-act="${name}"${more}>${label}</button>`;
/** Someone's colours, for CSS. @param {import("./trainers.js").TrainerId} who */
export const coloursOf = (who) => { const { accent, ink, on } = TRAINERS[who]; return `--a:${accent};--ink:${ink};--over:${on}`; };
/** One layout: stacked on a phone, the big picture (`who`'s face, or `art`) beside the words when the screen is wide. */
const page = ({ colour, top = "", title, sub = "", mood = null, who = "ustad", art = mood ? face(mood, who) : "", body = "", end = "", titleAttrs = "", kind = "", name = "" }) => ({
  colour, faced: !!art,
  html: `${art ? `<div class="fa${kind ? ` ${kind}` : ""}">${art}</div>` : ""}<div class="co${name ? ` on-${name}` : ""}"><div class="top">${top}</div><div class="hd"><h1 tabindex="-1"${titleAttrs}>${title}</h1>${sub ? `<p>${sub}</p>` : ""}</div>${body ? `<div class="bd${kind && !art ? ` ${kind}` : ""}">${body}</div>` : ""}${end ? `<div class="end">${end}</div>` : ""}</div>`,
});
const row = (a, b) => `<div class="li"><b>${a}</b><span>${b}</span></div>`;
/** A row that goes somewhere. */
const link = (name, a, b = "") => act(name, `<b>${a}</b>${b ? `<span>${b}</span>` : ""}`, "li");
/** Text from somewhere else, safe inside HTML. */
const plain = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
/** "Today: 2 workouts, 31 reps", or nothing. */
const todayLine = (w, entries, day) => {
  const { workouts, reps, seconds } = sumsOf(entries, day);
  if (!workouts) return "";
  return [workouts === 1 ? w.todayOne : fill(w.todayMany, { n: workouts }), reps ? `${reps} ${w.repsDone}` : "", seconds ? `${seconds} ${w.secondsDone}` : ""].filter(Boolean).join(", ");
};
/** "20 January", in ordinary digits. */
const dateText = (lang, day) => {
  const [y, m, d] = day.split("-").map(Number), at = (locale) => new Date(y, m - 1, d).toLocaleDateString(locale, { day: "numeric", month: "long", numberingSystem: "latn" });
  const text = at(lang === "en" || lang === "hi" ? "en-IN" : `${lang === "od" ? "or" : lang}-IN`);
  return /M\d/.test(text) ? at("en-IN") : text;
};
/** What you did on one day. */
const dayList = (w, entries, day) => entries.filter((e) => e.day === day).map((e) => {
  const ex = EXERCISES[e.key];
  return `<li class="li"><b>${w.exercise[e.key] ?? w.retired}</b><span>${[e.sets ? (e.sets === 1 ? w.cardSet : fill(w.cardSets, { n: e.sets })) : "", `${e.counted} ${ex?.holds ? w.secondsDone : w.repsDone}`, e.kilos ? fill(w.kg, { n: e.kilos }) : ""].filter(Boolean).map((part) => part.replaceAll(" ", "\u00a0")).join(" · ")}</span></li>`;
}).join("");
const picture = (key, d) => figure(EXERCISES[key].figure, d ?? STILL[EXERCISES[key].figure], { gym: EXERCISES[key].mode === "gym" });
const planned = (view) => {
  const key = view.key ?? "squat";
  return { key, ex: EXERCISES[key], plan: view.plan ?? firstPlan(key) };
};
/** "3 sets of 8, 20 kg" */
const planText = (w, ex, plan) => fill(ex.holds ? w.planSeconds : w.planReps, { sets: plan.sets, n: plan.reps }) + (ex.mode === "gym" && plan.kilos ? ` · ${fill(w.kg, { n: plan.kilos })}` : "");
const FLOOR = ["push-up", "plank", "crunch", "leg-raise", "burpee"];
/** Where the phone goes and how far you stand, for one exercise. */
const placing = (w, key) => {
  if (key === "squat" || key === "barbell-squat") return [w.phoneNote, w.standNote];
  if (FLOOR.includes(key)) return [w.phoneFloor, w.standBody];
  if (key === "incline-push-up") return [w.phoneSide, w.handsUp];
  return [{ side: w.phoneSide, front: w.phoneFront, any: w.phoneAny }[VIEW[key]], w.standBody];
};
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
  /** Four faces, one line each. First time, or from Settings. */
  trainer: ({ lang, who = "ustad", met }) => {
    const w = words(lang);
    return page({
      colour: "W", kind: "fill", name: "trainer", top: act("back", w.back), title: w.trainerTitle, sub: w.trainerSub,
      body: `<div class="four">${TRAINER_IDS.map((id) => act("trainer-pick", `${face(id === "yaar" ? "proud" : id === "mummy" ? "worry" : "glare", id)}<b>${nameOf(id, lang)}</b><small>${w.trainerLines[id]}</small>`, "one R", ` data-who="${id}" style="${coloursOf(id)}" aria-pressed="${id === who}"`)).join("")}</div>`,
      end: act("trainer-done", met ? w.planDone : w.chalo, "go"),
    });
  },
  question: ({ lang, step, answers, who }) => {
    const w = words(lang), key = QUESTIONS[step];
    return page({
      colour: "W", title: w[key], sub: w[`${key}Sub`], mood: key === "often" ? "doubt" : "glare", who,
      top: `${act("back", w.back)}<span class="sp"><span>${fill(w.of, { n: step + 1 })}</span>${act("skip", w.skip)}</span>`,
      body: w[`${key}Options`].map((o, n) => act("answer", `<b>${o}</b>`, "li", ` data-n="${n}" aria-pressed="${answers[key] === n}"`)).join(""),
    });
  },
  reply: ({ lang, answers, who }) => {
    const w = words(lang), stops = answers.stops, goal = w.goalOptions[answers.goal];
    return page({
      colour: "R", top: act("back", w.back), title: w.replies[stops ?? 4], mood: stops === 3 ? "proud" : "glare", who,
      sub: goal ? fill(w.goalWas, { goal }) : w.answerLater,
      end: act("chalo", w.chalo, "go"),
    });
  },
  home: (view) => {
    const { lang, called, last, days = [], entries = [], today = new Date(), failed, who } = view, w = words(lang), { key, ex, plan } = planned(view), { line, n } = homeLine({ last, days, today });
    const streak = streakOf(countedDays(days, entries), today), did = todayLine(w, entries, dayOf(today));
    const run = streak >= 2 || did ? act("attendance", `${streak >= 2 ? `<b>${streak}</b>` : ""}<span>${streak >= 2 ? `<strong>${w.runMany}</strong>` : ""}${did ? `<small>${did}</small>` : ""}</span>`, "li run") : "";
    return page({
      colour: "R", name: "home", top: `<span>${w.app}${called ? ` · <bdi>${plain(called)}</bdi>` : ""}</span>${last ? `<span>${fill(w.lastCount, { n: last.counted })}</span>` : ""}`,
      title: fill(w[line], { n: n ?? 0 }), mood: line === "homePain" ? "worry" : line === "homeGap" ? "glare" : streak >= 3 ? "proud" : "doubt", who,
      sub: failedNote(w, failed),
      body: run + link("plan", w.exercise[key], planText(w, ex, plan)) + link("change", w.change),
      end: act("ready", w.start, "go") + act("demo", w.demo) + `<nav>${act("attendance", w.attendance)}${act("board", w.board)}${act("settings", w.settings)}</nav>`,
    });
  },
  mode: ({ lang }) => {
    const w = words(lang), card = (mode, colour, drawing, d) => act("mode", `${figure(drawing, d, { gym: true })}<b>${w[mode]}</b><small>${w[`${mode}Note`]}</small>`, `card ${colour}`, ` data-mode="${mode}"`);
    return page({ colour: "W", kind: "fill", top: act("back", w.back), title: w.modeTitle, body: `<div class="modes">${card("gym", "K", "squat", 0.7)}${card("cali", "R", "pullup", 0.55)}</div>` });
  },
  pick: (view) => {
    const w = words(view.lang), key = view.key ?? "squat", mode = view.mode ?? EXERCISES[key].mode;
    const tiles = Object.entries(EXERCISES).filter(([, ex]) => ex.mode === mode)
      .map(([k]) => act("exercise", `${picture(k)}<b>${w.exercise[k]}</b>`, "tile", ` data-key="${k}" aria-pressed="${k === key}"`)).join("");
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
      colour: "W", kind: "move", art: picture(key), top: act("back", w.back), title: w.exercise[key], sub: ex.holds ? w.planHold : w.planSees,
      body: stepper("sets", w.setsWord, RANGE.sets) + stepper("reps", ex.holds ? w.secondsWord : w.repsWord, ex.holds ? RANGE.seconds : RANGE.reps) + (ex.mode === "gym" ? stepper("kilos", w.kilosWord, RANGE.kilos) : ""),
      end: act("plan-done", w.planDone, "go"),
    });
  },
  settings: ({ lang, sure, failed, who, called }) => {
    const w = words(lang);
    return page({
      colour: "W", name: "settings", top: act("back", w.back), title: w.settings, sub: failedNote(w, failed),
      body: link("name", w.yourName, called ? `<bdi>${plain(called)}</bdi>` : w.notSet) + link("language", w.language, WORDS[lang]?.name) + link("trainer", w.trainer, nameOf(who, lang)) + link("answers", w.answers) + link("privacy", w.privacy) +
        `<a class="li" href="https://github.com/datasciritwik/ustad" target="_blank" rel="noopener"><b>${w.code}</b></a>` + link("forget", sure ? w.forgetSure : w.forget),
      end: act("home", w.home, "go"),
    });
  },
  /** `called` is your name now, `typed` what's in the box after a try, `said` why that didn't work. Save sits right under the box, so a phone's keyboard doesn't cover it. */
  name: ({ lang, called = "", typed = called, said = "", busy = false }) => {
    const w = words(lang), off = busy ? " disabled" : "";
    return page({
      colour: "W", name: "name", top: act("back", w.back), title: w.yourName, titleAttrs: ' id="name-title"',
      body: `<form id="naming"><input id="named" type="text" value="${plain(typed)}" maxlength="100" autocomplete="nickname" autocapitalize="words" spellcheck="false" enterkeyhint="done" dir="auto" aria-labelledby="name-title" aria-describedby="${said ? "name-said " : ""}name-what"${said ? ' aria-invalid="true"' : ""}>` +
        `${said ? `<p class="para" id="name-said" role="alert">${w[said]}</p>` : ""}<button class="go" data-act="name-save"${off}>${w.nameSave}</button></form>` +
        `<p class="para" id="name-what">${w.nameWhat}</p>${called ? act("name-remove", w.nameRemove, "q", off) : ""}`,
    });
  },
  /** `day` is the one being looked at, today unless another was tapped. */
  attendance: ({ lang, days = [], stars = [], entries = [], day, today = new Date() }) => {
    const w = words(lang), y = today.getFullYear(), m = today.getMonth(), month = `${y}-${String(m + 1).padStart(2, "0")}-`, now = dayOf(today), shown = day ?? now;
    const real = countedDays(days, entries), streak = streakOf(real, today), best = bestOf(real);
    const first = (new Date(y, m, 1).getDay() + 6) % 7, length = new Date(y, m + 1, 0).getDate(); // Monday first
    let came = 0, starred = false, cells = w.weekdays.map((d) => `<span class="wd" aria-hidden="true">${d}</span>`).join("") + "<span></span>".repeat(first);
    for (let d = 1; d <= length; d++) {
      const date = month + String(d).padStart(2, "0"), here = days.includes(date), shared = stars.includes(date);
      if (here) came++;
      starred ||= shared;
      const label = [d, date === now && w.todayWord, here && w.came, shared && w.starred].filter(Boolean).join(", ");
      const cls = `day${here ? " came" : ""}${date === now ? " now" : ""}${shared ? " star" : ""}`;
      // Days you came, and today, can be tapped.
      cells += here || date === now ? act("day", d, cls, ` data-day="${date}" aria-label="${label}" aria-pressed="${date === shown}"`) : `<span class="${cls}" role="img" aria-label="${label}">${d}</span>`;
    }
    const list = dayList(w, entries, shown);
    return page({
      colour: "W", kind: "month", name: "attendance", art: `<div class="cal" style="--weeks:${Math.ceil((first + length) / 7)}">${cells}</div>`,
      top: act("home", w.back) + (streak ? `<span>${w.attendance}</span>` : ""),
      title: streak ? `<b class="huge">${streak}</b> <span>${streak === 1 ? w.runOne : w.runMany}</span>` : w.attendance,
      sub: best ? fill(w.best, { n: best }) : "",
      body: `<h2>${shown === now ? w.todayWord : dateText(lang, shown)}</h2>${list ? `<ul>${list}</ul>` : `<p class="para">${days.includes(shown) ? w.came : w.noneToday}</p>`}`,
      end: act("board", w.board, "go") + `<p class="para">${came === 0 ? w.noDays : came === 1 ? w.dayCame : fill(w.daysCame, { n: came })}. ${w.attendanceNote}${starred ? ` ${w.starNote}` : ""}</p>` + act("home", w.home),
    });
  },
  /** `state` is loading, failed or ready. `you` is there only once you've joined. `failed` means a tap didn't work: "name" if it was the name itself. */
  board: ({ lang, called, state = "loading", rows = [], you = null, busy = false, failed = false }) => {
    const w = words(lang), off = busy ? " disabled" : "";
    const line = (r, rank) => `<li${r.you ? ' class="me"' : ""}><span>${rank}</span><b dir="ltr">${plain(r.name)}</b><strong>${Number(r.streak)}</strong><span>${Number(r.days)}</span></li>`;
    let body = `<p class="para" role="status">${w.boardLoading}</p>`, end = "";
    if (state === "failed") { body = `<p class="para" role="alert">${w.forgetFailed}</p>`; end = act("board-retry", w.retry, "go"); }
    if (state === "ready") {
      // Lower than the list goes: your row comes after it.
      const below = you && !rows.some((r) => r.you) ? `<p class="gap" aria-hidden="true">⋯</p><ol class="honour mine">${line({ ...you, you: true }, Number(you.rank))}</ol>` : "";
      body = rows.length ? `<div class="heads" aria-hidden="true"><span>${w.boardStreak}</span><span>${w.boardDays}</span></div><ol class="honour">${rows.map((r, i) => line(r, i + 1)).join("")}</ol>${below}` : `<p class="empty">${w.boardEmpty}</p>`;
      const said = failed ? `<p class="para" role="alert">${failed === "name" ? w.nameTry : w.forgetFailed}</p>` : "", type = act("name", w.boardType, "q", off);
      end = said + (you
        ? `<p class="para">${fill(w.boardYou, { name: `<b dir="ltr">${plain(you.name)}</b>` })}</p>` + act("rename", w.boardRename, "q", off) + type + act("leave", w.boardLeave, "q", off)
        : `<p class="para">${called ? fill(w.boardSeesYou, { name: `<b dir="ltr">${plain(called)}</b>` }) : w.boardSees}</p>` + act("join", w.boardJoin, "go", off) + type);
    }
    return page({ colour: "K", name: "board", top: act("back", w.back), title: w.board, body, end });
  },
  /** app.js plays the card into #card; #shared says what happened. */
  share: ({ lang, canShare = canSend(), canFilm = !!videoType(), shape = "story" }) => {
    const w = words(lang), pill = (name, label) => act("shape", label, "tab", ` data-shape="${name}" aria-pressed="${name === shape}"`);
    return page({
      colour: "K", kind: "shot", name: "share", art: `<canvas id="card" width="1080" height="${shape === "post" ? 1350 : 1920}" role="img" aria-label="${w.share}"></canvas>`,
      top: act("back", w.back) + act("home", w.home), title: w.shareTitle, sub: w.shareNote,
      body: `<div class="shapes" role="group" aria-label="${w.shapeLabel}">${pill("story", w.shapeStory)}${pill("post", w.shapePost)}</div><p class="para" id="shared" role="status"></p>`,
      end: (canShare ? act("share-send", w.shareSend, "go") + act("share-save", w.shareSave) : act("share-save", w.shareSave, "go")) + (canFilm ? act("share-video", w.film) : ""),
    });
  },
  /** Only after it's really shared. `n` is how many times before. */
  proud: ({ lang, n = 0, who }) => {
    const w = words(lang), [title, sub] = w.proud[proudLine(n, w.proud.length)];
    return page({ colour: "R", name: "proud", kind: "beam", art: face("beaming", who), title, sub, end: act("home", w.seeYou, "go") + act("share-again", w.shareAgain) });
  },
  ready: (view) => {
    const w = words(view.lang), { key, ex } = planned(view), voice = view.talk ? row(w.voice, w.voiceNote) : "", [phone, stand] = placing(w, key);
    return page({
      colour: "K", top: act("back", w.back), mood: "calm", who: view.who, title: w.readyTitle, sub: ex.holds ? w.readyHold : w.readySub,
      body: row(w.video, w.videoNote) + voice + row(w.phone, phone) + row(w.stand, stand) + (ex.mode === "gym" && key !== "barbell-squat" ? `<p class="para">${w.standGym}</p>` : ""),
      end: act("start", w.start, "go"),
    });
  },
  privacy: ({ lang }) => {
    const w = words(lang);
    return page({ colour: "W", name: "text", top: act("back", w.back), title: w.privacyTitle, body: w.privacyText.map((t) => `<p class="para">${t}</p>`).join(""), end: act("home", w.home, "go") });
  },
  /** `line` is from finishLine(); `note` is how it compares, or why it can't. `counted` is reps, or seconds held. */
  finish: (view) => {
    const { lang, line, counted, refused, note, log, sets, head } = view, w = words(lang), { key, ex, plan } = planned(view), hurt = line === "hurt";
    // Something to show for it: Share gets the second big button. Otherwise it's a small link.
    const offer = !hurt && !!counted && !!head && head !== "every";
    const good = ["more", "first", "record", "comeback", "done"].includes(line);
    const mood = hurt ? "worry" : good ? "proud" : { same: "glare", fewer: "doubt", short: "doubt", early: "doubt", refused: "glare", unsaved: "calm", wait: "calm" }[line];
    const num = (n, word, cls = "") => `<p${cls}><b>${n}</b>${word}</p>`;
    return page({
      colour: hurt ? "W" : good && line !== "done" ? "R" : "K", name: "finish", top: `<span>${w.app}</span><span>${w.exercise[key]}${ex.mode === "gym" && plan.kilos ? ` · ${fill(w.kg, { n: plan.kilos })}` : ""}</span>`, mood, who: view.who,
      title: line === "wait" ? w.doneWait : w.finish[line], sub: line === "record" ? `<span id="cheer" role="status"></span>` : "",
      body: `<div class="nums">${num(counted, ex.holds ? w.secondsDone : w.countedWord)}${refused ? num(refused, w.refusedWord, ' class="no"') : ""}${sets ? num(sets, w.setsDone) : ""}</div><p class="para" id="note" role="status">${note ?? ""}</p>${hurt ? `<p class="para">${w.hurtNote}</p>` : ""}`,
      // After pain the easy button takes you home, not straight into another set, and there is nothing to show off.
      end: (hurt ? act("home", w.home, "go") : act("start", w.again, "go")) + (offer ? act("share", w.showOff, "go two") : "") +
        `<nav>${hurt ? act("start", w.again) : act("home", w.home) + (counted && !offer ? act("share", w.share) : "")}${act("attendance", w.attendance)}${log ? act("copy", w.copy, "q small") : ""}</nav>`,
    });
  },
  /** The end of the demo. Nothing to share or compare: it wasn't you. */
  watched: ({ lang, counted, refused, who }) => {
    const w = words(lang), num = (n, word, cls = "") => `<p${cls}><b>${n}</b>${word}</p>`;
    return page({
      colour: "K", name: "finish", top: `<span>${w.app}</span><span>${w.demoWord}</span>`, mood: "glare", who, title: w.demoTitle,
      body: `<div class="nums">${num(counted, w.countedWord)}${refused ? num(refused, w.refusedWord, ' class="no"') : ""}</div><p class="para">${w.demoNote}</p>`,
      end: act("ready", w.start, "go") + `<nav>${act("demo", w.demoAgain)}${act("home", w.home)}</nav>`,
    });
  },
  problem: ({ lang, kind, log, who }) => {
    const w = words(lang);
    return page({
      colour: "K", top: act("home", w.back), title: w[kind], sub: w[`${kind}Do`], mood: "worry", who,
      end: act("start", w.retry, "go") + act("demo", w.demo) + act("home", w.home) + (log ? act("copy", w.copy, "q small") : ""),
    });
  },
};
