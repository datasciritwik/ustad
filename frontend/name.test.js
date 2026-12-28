// What a name may be, where it's shown, and where it must never go.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { cardText } from "./share.js";
import { cleanName, lengthOf } from "./name.js";
import { keep, prefs, restore, wipe } from "./prefs.js";
import { SCREENS } from "./screens.js";
import { LANGS, WORDS } from "./words.js";

const kept = new Map();
Object.defineProperty(globalThis, "localStorage", { configurable: true, value: { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v), removeItem: (k) => kept.delete(k) } });
const draw = (name, view) => SCREENS[name]({ lang: "en", today: new Date(2027, 0, 20, 9), who: "ustad", ...view }).html;
const EVIL = `"><img src=x onerror=alert(1)>`;

for (const name of ["Rahul", "D'Souza", "Anne-Marie", "A.P.J. Abdul Kalam", "S.K. Singh", "Rahul 2", "José", "हर्षित", "ਗੁਰਪ੍ਰੀਤ", "ராகுல்", "రాహుల్", "രാഹുൽ", "ରାହୁଲ", "আশিস", "رضا", "राहुल २", "র‍্যাচেল", "ರ್‍ಯಾನ್", "അവന്‍"])
  test(`lets in ${name}`, () => assert.equal(cleanName(name), name.normalize("NFKC")));
for (const [typed, name] of [["  Rahul   Kumar ", "Rahul Kumar"], ["Rahul\tKumar", "Rahul Kumar"], ["Ｒａｈｕｌ", "Rahul"], ["O’Brien", "O'Brien"], ["Anne\u2013Marie", "Anne-Marie"], ["Jose\u0301", "José"]])
  test(`tidies ${JSON.stringify(typed)}`, () => assert.equal(cleanName(typed), name));
for (const [why, name] of Object.entries({
  "nothing": "", "only spaces": "   ", "no letter": "1234", "only marks": "\u0301", "an @": "me@home", "an address": "https://a.in", "a bare link": "ustad.com", "a link with www": "www.rahul", "a link in Hindi letters": "राहुल.भारत", "a slash": "a/b", "HTML": "<b>Rahul</b>", "an emoji": "Rahul 😀",
  "a control letter": "Rahul\u0007", "a zero-width space": "Ra\u200bhul", "right-to-left override": "\u202eluhaR", "an isolate": "\u2066Rahul", "a byte order mark": "\ufeffRa\ufeffhul", "a joiner between Latin letters": "Ra\u200dhul", "a joiner in front": "\u200dराहुल", "a blank Hangul letter": "\u3164", "a variation selector": "A\ufe0f", "a grapheme joiner": "a\u034fb",
  "a tower of marks": `A${"\u0301".repeat(9)}`, "a mark on a space": "Rahul \u0301a", "one endless joined letter": "क्".repeat(60) + "क", "a number": 5, "null": null, "undefined": undefined, "a list": ["Rahul"],
})) test(`refuses ${why}`, () => assert.equal(cleanName(name), null));

test("twenty characters as people see them, not twenty-one", () => {
  assert.equal(cleanName("क्षि".repeat(20)), "क्षि".repeat(20));
  assert.equal(cleanName("क्षि".repeat(21)), null);
  assert.equal(cleanName("a".repeat(20)), "a".repeat(20));
  assert.equal(cleanName("a".repeat(21)), null);
});
test("older browsers count without the segmenter", () => {
  const real = Intl.Segmenter;
  try {
    /** @type {any} */ (Intl).Segmenter = undefined;
    assert.deepEqual([lengthOf("Rahul"), lengthOf("राहुल")], [5, 3]);
    assert.equal(cleanName("a".repeat(21)), null);
  } finally { /** @type {any} */ (Intl).Segmenter = real; }
});

test("the name is kept on the phone, and goes when everything is deleted", () => {
  prefs.name = "Rahul"; keep();
  assert.equal(restore(JSON.parse(kept.get("ustad.phone"))).name, "Rahul");
  wipe();
  assert.deepEqual([prefs.name, "name" in prefs, kept.size], [undefined, false, 0]);
});
test("a bad name in storage is dropped", () => {
  for (const name of [EVIL, 7, "", { a: 1 }]) assert.ok(!("name" in restore({ name })), String(name));
});

test("Settings says the name, or that there isn't one", () => {
  assert.match(draw("settings", {}), /data-act="name"><b>Your name<\/b><span>Not set</);
  assert.match(draw("settings", { called: "Rahul" }), /data-act="name"><b>Your name<\/b><span><bdi>Rahul</);
});
test("Home shows it only when it's set", () => {
  assert.match(draw("home", { called: "Rahul" }), /class="top"><span>Ustad · <bdi>Rahul<\/bdi><\/span>/);
  assert.match(draw("home", {}), /class="top"><span>Ustad<\/span>/);
});
test("the welcome screens never ask for it", () => {
  for (const name of ["lang", "trainer", "question", "reply", "mode"]) assert.doesNotMatch(draw(name, { step: 0, answers: {} }), /data-act="name|<input/, name);
});
test("the page has a box, Save, and Remove only when there's something to remove", () => {
  const empty = draw("name", {}), set = draw("name", { called: "Rahul" });
  assert.match(empty, /<input id="named"[^>]*value=""[^]*data-act="name-save"[^]*optional[^]*this phone[^]*only if you join the board/);
  assert.doesNotMatch(empty, /name-remove|role="alert"/);
  assert.match(set, /value="Rahul"[^]*data-act="name-remove"/);
});
test("a try that failed keeps what you typed and says why", () => {
  const html = draw("name", { called: "Rahul", typed: "a@b", said: "nameBad" });
  assert.match(html, /value="a@b"[^>]*aria-invalid="true"[^]*role="alert">Use 1 to 20/);
  assert.match(draw("name", { said: "nameFailed" }), /role="alert">[^<]*nothing was saved/);
  assert.match(draw("name", { busy: true, called: "Rahul" }), /data-act="name-save" disabled[^]*data-act="name-remove" disabled/);
});
test("before joining, the board says exactly which name", () => {
  assert.match(draw("board", { state: "ready", called: "Rahul" }), /the name <b dir="ltr">Rahul<\/b>, your streak[^]*data-act="join"[^]*data-act="name">Type my own name/);
  assert.match(draw("board", { state: "ready" }), /a made-up name[^]*data-act="join"/);
  assert.match(draw("board", { state: "ready", failed: "name" }), /role="alert">Try another name/);
});
test("on the board there's a random name and your own", () => {
  assert.match(draw("board", { state: "ready", you: { rank: 1, name: "Rahul 2", streak: 1, days: 1 } }), /data-act="rename">New name[^]*data-act="name">Type my own name[^]*data-act="leave"/);
});
test("every screen that shows a name writes it as text, in every language", () => {
  const you = { rank: 90, name: EVIL, streak: 1, days: 1 };
  for (const lang of LANGS) for (const html of [draw("home", { lang, called: EVIL }), draw("settings", { lang, called: EVIL }), draw("name", { lang, called: EVIL }), draw("name", { lang, typed: EVIL, said: "nameBad" }), draw("board", { lang, state: "ready", called: EVIL }), draw("board", { lang, state: "ready", rows: [{ ...you, you: false }], you })]) {
    assert.doesNotMatch(html, /<img/, lang);
    assert.match(html, /&#34;&#62;&#60;img/, lang);
  }
});
test("no language still promises that every name is made up, or that the server has no name", () => {
  const old = { en: "No name", hi: "Na naam", bn: "। নাম,", ta: "பேர், ஈ", te: "పేరు, ఈ", mr: "नाव, ई", gu: "નામ, ઈ", kn: "ಹೆಸರು, ಇಮೇಲ್", ml: "പേരോ ഇ", pa: "ਨਾ ਨਾਮ", od: "ନାମ, ଇ" };
  assert.deepEqual(Object.keys(old).sort(), [...LANGS].sort());
  for (const lang of LANGS) assert.ok(!WORDS[lang].privacyText.join("\n").includes(old[lang]), lang);
  for (const lang of LANGS) assert.ok(WORDS[lang].boardSeesYou.includes("{name}"), lang);
});

test("the card says nothing about who you are", () => {
  prefs.name = "Zubeida";
  const text = cardText({ lang: "en", key: "squat", counted: 8, refused: 0, sets: 1, kilos: 0, head: "every", days: 1, showed: false, today: new Date(2027, 0, 20) });
  delete prefs.name;
  assert.ok(!JSON.stringify(text).includes("Zubeida"));
});
test("only the screens and the board ever read your name: not the call, the workout, the card or the video", () => {
  const here = new URL(".", import.meta.url), users = readdirSync(here).filter((f) => f.endsWith(".js") && !f.endsWith(".test.js") && /prefs\.name|prefs\[|\.\.\.prefs|\bname\b[^=;\n]*\} = prefs|stringify\(prefs|cleanName/.test(readFileSync(new URL(f, here), "utf8")));
  assert.deepEqual(users.sort(), ["app.js", "name.js", "prefs.js"]);
  // In app.js it goes to join() and to the screens, and nowhere else.
  const lines = readFileSync(new URL("app.js", here), "utf8").split("\n").filter((l) => l.includes("prefs.name")).map((l) => l.replace(/called: prefs\.name|join\(\{ name: prefs\.name \}\)|prefs\.name = name|delete prefs\.name|rename\(undefined, prefs\.name \?\? ""\)/g, ""));
  assert.ok(lines.length >= 4 && lines.every((l) => !l.includes("prefs.name")), lines.join("\n"));
});
