// Every word a person can see, by language. English and Hindi (Hinglish) are written; the rest fall back to
// English, apart from the language screen and the cues he already speaks, which come from lines.js.
import { LANGUAGES } from "./lines.js";

export const LANGS = ["hi", "en", "bn", "ta", "te", "mr", "gu", "kn", "ml", "pa", "od"];
const hi = LANGUAGES.hi, shown = /** @type {{ half: string, idle: string }} */ (hi.shown);

const en = {
  name: "English", title: "Pick your language", go: "Next",
  app: "Ustad", back: "Back", skip: "Skip", of: "{n} of 3", home: "Home", again: "Again", retry: "Try again",
  often: "Tell me straight. How often?", oftenSub: "How often do you exercise?",
  oftenOptions: ["Every day", "A few times a week", "Sometimes", "Does walking to the fridge count?"],
  goal: "What do you want in 2027?", goalSub: "What’s your fitness goal for 2027?",
  goalOptions: ["Get stronger", "Build a habit", "Feel more active", "Just survive the stairs"],
  stops: "And which excuse is it?", stopsSub: "What usually stops you?",
  stopsOptions: ["No time", "No energy", "“I’ll start Monday”", "Nothing, I’m ready"],
  replies: ["No time? You had time for your phone.", "Energy won’t come while you sit. Get up.", "Monday? Today is Monday. Done.", "We’ll see. Five squats.", "Come on. Less talk, more squats."],
  goalWas: "Goal for 2027: {goal}", answerLater: "You can answer his questions later from Home.", chalo: "Chalo",
  homeLine: "No talking. Squats.", homeAgain: "Back again. Good. Start.", homePain: "How are you now? Go easy.",
  lastCount: "Last time: {n} counted", start: "Start",
  language: "Language", answers: "My answers", forget: "Delete my results", forgetSure: "Tap again to delete", forgetFailed: "That didn’t work. Check your internet and try again.",
  privacy: "Privacy", code: "Code",
  privacyTitle: "What goes where",
  privacyText: [
    "Your video never leaves this device.",
    "Your language, your three answers and your last count stay on this phone. Our server doesn’t get them.",
    "We save your squat counts, when and for how long, under a random number your browser makes up. No name, email, voice or video.",
    "While he listens, your voice goes to Sarvam. We don’t store it.",
    "Songs come from YouTube and the letters from Google Fonts, so they see your visit.",
    "“Delete my results” removes all of it, here and on our server.",
  ],
  readyTitle: "Camera on?", readySub: "It checks whether each squat counts.",
  video: "Your video", videoNote: "Never leaves this device", voice: "Your voice", voiceNote: "Goes to Sarvam while he listens",
  phone: "Phone", phoneNote: "Knee height or lower", stand: "You", standNote: "Step back until it sees your feet",
  work: "Workout", counted: "Good squats", stop: "Stop", starting: "Starting…", fine: "I feel fine now", nextSong: "Next song", songPage: "Song", cameraPage: "Camera",
  songTitle: "Song, played by YouTube", tapSong: "Tap the picture to start the song", noSong: "No song: this browser is blocking YouTube, or it didn’t load",
  down: "Down", more: "A bit more", up: "Up!", short: "Lower!", halfLine: "Not counted! That was half.", idleLine: "What are you looking at? Get down!",
  nobody: "I can’t see you", feet: "Show your feet", still: "Stand still", rest: "Rest", loading: "Loading {p}%", noNet: "No internet?",
  place: "Phone at knee height. Stand still for a second.", froze: "The camera froze. If I missed that one, do it again.",
  slowly: "Slowly. Stop if it hurts again.", cantHear: "Ustad can’t hear you right now.", stillCount: "Squats still count.",
  wentOffline: "Internet gone. Counting still works.", listening: "Listening", thinking: "Thinking", speaking: "Speaking", callEnded: "Call ended",
  reasons: {
    "Ustad has talked enough for today. Try tomorrow.": "Ustad has talked enough for today. Try tomorrow.",
    "Ustad can't pick up right now. Try again.": "Ustad can’t pick up right now.",
    "He lost the line.": "He lost the line.",
    "That's all the talking for now.": "That’s all the talking for now.",
    "You went quiet, so he hung up.": "You went quiet, so he hung up.",
    "Ustad can't hear you right now.": "Ustad can’t hear you right now.",
  },
  helpEnglish: "Stop and sit down. Call 112 now.", okay: "I’m okay",
  doneWait: "Done.",
  finish: {
    more: "More than last time. Don’t get proud.",
    same: "Same as last time. Next time, one more.",
    fewer: "Fewer today. But the excuse lost. Come back.",
    short: "That’s it? The warm-up isn’t over.",
    refused: "Not one counted. All halves. Go all the way down.",
    first: "First one done. Now the hard part: coming back.",
    hurt: "Enough for today. Rest.",
    unsaved: "Done. It didn’t save, but you did the work.",
  },
  countedWord: "counted", refusedWord: "not counted",
  vsMore: "Last time: {n}. Today {d} more.", vsSame: "Last time: {n}. Same today.", vsFewer: "Last time: {n}. Today {d} fewer.", vsFirst: "Your first one saved.",
  notSaved: "Couldn’t save this one. Check your internet.", nothing: "Nothing to save yet.",
  hurtNote: "If the pain stays or feels wrong, see a doctor.",
  copy: "Copy results", copied: "Copied",
  denied: "Camera is blocked.", deniedDo: "Allow the camera for this site in your browser’s settings, then try again.",
  missing: "No camera found.", missingDo: "Use a phone or laptop with a camera, then try again.",
  failed: "That didn’t start.", failedDo: "Close other apps that are using the camera, then try again.",
  offline: "No internet.", offlineDo: "He needs it to load. Check your data or Wi-Fi, then try again.",
};

/** @type {typeof en} */
const hindi = {
  name: "हिन्दी", title: "अपनी भाषा चुनो", go: "आगे",
  app: "Ustad", back: "Peeche", skip: "Chhodo", of: "{n} / 3", home: "Home", again: "Phir se", retry: "Phir try karo",
  often: "Sach bata. Kitni baar?", oftenSub: "Kasrat kitni baar karte ho?",
  oftenOptions: ["Roz", "Hafte mein kuch baar", "Kabhi kabhi", "Fridge tak chalna count hota hai?"],
  goal: "2027 mein kya chahiye?", goalSub: "Naye saal ka fitness goal kya hai?",
  goalOptions: ["Taakat badhani hai", "Aadat banani hai", "Zyada active rehna hai", "Bas seedhiyan chadh jaun"],
  stops: "Aur bahana kaunsa hai?", stopsSub: "Aam taur pe kya rokta hai?",
  stopsOptions: ["Time nahi", "Energy nahi", "“Monday se pakka”", "Kuch nahi, ready hoon"],
  replies: ["Time nahi? Phone ke liye toh hai.", "Energy baith ke nahi aati. Uth.", "Monday? Aaj hi Monday samajh.", "Dekhte hain. Paanch squat.", "Chal. Baatein kam, squat zyada."],
  goalWas: "2027 ka goal: {goal}", answerLater: "Jawab baad mein Home se de sakte ho.", chalo: "Chalo",
  homeLine: "Baatein baad mein. Pehle squat.", homeAgain: "Wapas. Achha hai. Shuru karo.", homePain: "Ab kaisa hai? Aaram se.",
  lastCount: "Pichhli baar: {n} gine", start: "Shuru",
  language: "Bhasha", answers: "Mere jawab", forget: "Mera data mitao", forgetSure: "Mitane ke liye phir dabao", forgetFailed: "Nahi hua. Internet dekho aur phir try karo.",
  privacy: "Privacy", code: "Code",
  privacyTitle: "Kya kahan jaata hai",
  privacyText: [
    "Tumhari video is phone se bahar nahi jaati.",
    "Bhasha, teen jawab aur pichhli ginti sirf is phone pe rehte hain. Hamare server ko nahi milte.",
    "Squat ki ginti, kab aur kitni der, ek random number ke saath save hoti hai. Na naam, na email, na awaaz, na video.",
    "Jab woh sunta hai, tumhari awaaz Sarvam ke paas jaati hai. Hum use save nahi karte.",
    "Gaane YouTube se aur akshar Google Fonts se aate hain, toh unhe pata chalta hai tum aaye the.",
    "“Mera data mitao” sab mita deta hai, yahan bhi aur server pe bhi.",
  ],
  readyTitle: "Camera on karein?", readySub: "Har squat gina jaaye ya nahi, yeh dekhta hai.",
  video: "Tumhari video", videoNote: "Phone se bahar nahi jaati", voice: "Tumhari awaaz", voiceNote: "Sunte waqt Sarvam ko jaati hai",
  phone: "Phone", phoneNote: "Ghutne tak ya neeche", stand: "Tum", standNote: "Peeche jao jab tak pair na dikhein",
  work: "Workout", counted: "Gine hue squat", stop: "Bas", starting: "Shuru ho raha hai…", fine: "Ab theek hoon", nextSong: "Agla gaana", songPage: "Gaana", cameraPage: "Camera",
  songTitle: "Gaana, YouTube pe", tapSong: "Gaana chalane ke liye tasveer dabao", noSong: "Gaana nahi: browser YouTube rok raha hai, ya load nahi hua",
  down: hi.down, more: hi.more, up: hi.up, short: "Aur neeche!", halfLine: shown.half, idleLine: shown.idle,
  nobody: "Dikh nahi rahe", feet: "Pair dikhao", still: "Seedhe khade raho", rest: "Aaram", loading: "Load ho raha hai {p}%", noNet: "Internet nahi?",
  place: "Phone ghutne tak rakho. Ek second seedhe khade raho.", froze: "Camera atak gaya. Woh wala chhoot gaya ho toh phir karo.",
  slowly: "Dheere. Phir dard ho toh ruk jao.", cantHear: "Ustad abhi sun nahi pa raha.", stillCount: "Squat phir bhi gine jayenge.",
  wentOffline: "Internet gaya. Ginti chalu hai.", listening: "Sun raha hai", thinking: "Soch raha hai", speaking: "Bol raha hai", callEnded: "Call khatam",
  reasons: {
    "Ustad has talked enough for today. Try tomorrow.": "Ustad aaj bahut bol liya. Kal aana.",
    "Ustad can't pick up right now. Try again.": "Ustad abhi phone nahi utha pa raha.",
    "He lost the line.": "Line kat gayi.",
    "That's all the talking for now.": "Abhi ke liye itni hi baat.",
    "You went quiet, so he hung up.": "Tum chup ho gaye, toh usne phone rakh diya.",
    "Ustad can't hear you right now.": "Ustad abhi sun nahi pa raha.",
  },
  helpEnglish: en.helpEnglish, okay: "Main theek hoon",
  doneWait: "Ho gaya.",
  finish: {
    more: "Pichhli baar se zyada. Par udna mat.",
    same: "Utne hi. Agli baar ek aur.",
    fewer: "Aaj kam. Par bahana haar gaya. Phir aana.",
    short: "Bas? Abhi toh garam bhi nahi hue.",
    refused: "Ek bhi nahi gina. Sab aadhe. Poora neeche jao.",
    first: "Pehla ho gaya. Asli kaam hai wapas aana.",
    hurt: "Aaj ke liye bas. Aaram karo.",
    unsaved: "Ho gaya. Save nahi hua, par mehnat hui.",
  },
  countedWord: "gine", refusedWord: "nahi gine",
  vsMore: "Pichhli baar: {n}. Aaj {d} zyada.", vsSame: "Pichhli baar: {n}. Aaj bhi utne.", vsFewer: "Pichhli baar: {n}. Aaj {d} kam.", vsFirst: "Pehla workout save ho gaya.",
  notSaved: "Yeh save nahi hua. Internet dekho.", nothing: "Abhi save karne ko kuch nahi.",
  hurtNote: "Dard rahe ya kuch ajeeb lage, toh doctor ko dikhao.",
  copy: "Results copy karo", copied: "Copy ho gaya",
  denied: "Camera band hai.", deniedDo: "Browser ki settings mein is site ko camera do, phir try karo.",
  missing: "Camera nahi mila.", missingDo: "Camera wala phone ya laptop lo, phir try karo.",
  failed: "Shuru nahi hua.", failedDo: "Camera use karne wale dusre apps band karo, phir try karo.",
  offline: "Internet nahi hai.", offlineDo: "Load hone ko internet chahiye. Data ya Wi-Fi dekho, phir try karo.",
};

/** What's written for each language. The last nine have only their own title and button so far. */
export const WORDS = /** @type {Record<string, Partial<typeof en>>} */ ({
  en, hi: hindi,
  bn: { name: LANGUAGES.bn.name, title: "তোমার ভাষা বেছে নাও", go: "এগিয়ে চলো" },
  ta: { name: LANGUAGES.ta.name, title: "உன் மொழியைத் தேர்ந்தெடு", go: "அடுத்து" },
  te: { name: LANGUAGES.te.name, title: "నీ భాషను ఎంచుకో", go: "తర్వాత" },
  mr: { name: LANGUAGES.mr.name, title: "तुझी भाषा निवड", go: "पुढे" },
  gu: { name: LANGUAGES.gu.name, title: "તારી ભાષા પસંદ કર", go: "આગળ" },
  kn: { name: LANGUAGES.kn.name, title: "ನಿನ್ನ ಭಾಷೆ ಆರಿಸು", go: "ಮುಂದೆ" },
  ml: { name: LANGUAGES.ml.name, title: "നിന്റെ ഭാഷ തിരഞ്ഞെടുക്കൂ", go: "അടുത്തത്" },
  pa: { name: LANGUAGES.pa.name, title: "ਆਪਣੀ ਭਾਸ਼ਾ ਚੁਣੋ", go: "ਅੱਗੇ" },
  od: { name: LANGUAGES.od.name, title: "ନିଜ ଭାଷା ବାଛ", go: "ଆଗକୁ" },
});

/** The voice he shouts and talks in. English on screen uses the Hindi one. @param {string} lang */
export const voiceOf = (lang) => (lang === "en" ? "hi" : lang);

/** All the words for one language. @param {string} lang @returns {typeof en} */
export function words(lang) {
  const spoken = lang !== "en" && lang !== "hi" && Object.hasOwn(LANGUAGES, lang) ? LANGUAGES[lang] : null;
  const cues = spoken && { down: spoken.down, more: spoken.more, up: spoken.up, short: spoken.short, halfLine: spoken.half, idleLine: spoken.idle };
  return { ...en, ...cues, ...WORDS[lang] };
}

/** The first language we offer from a list like ["ta-IN", "en"], or Hindi. @param {readonly (string | null | undefined)[]} wanted */
export const pickLang = (wanted) => wanted.map((w) => (w ?? "").toLowerCase().split("-")[0].replace(/^or$/, "od")).find((c) => LANGS.includes(c)) ?? "hi";

/** Puts values into "{name}" places. @param {string} text @param {Record<string, string | number>} values */
export const fill = (text, values) => text.replace(/\{(\w+)\}/g, (_, k) => String(values[k]));
