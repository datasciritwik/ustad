// The four trainers: plain facts, shared by the page and the server. What they say on screen lives in words/, how they talk in backend/talk.ts.
/** @typedef {"ustad" | "fauji" | "mummy" | "yaar"} TrainerId */
/**
 * `accent` is their colour, `ink` the dark to put behind it, `on` the text to put over it.
 * `taste` is a line for the model, never shown. `voice` is Bulbul's settings.
 * @typedef {{ id: TrainerId, name: Record<string, string>, accent: string, ink: string, on: string, taste: string, voice: { speaker: string, pitch?: number, pace?: number, temperature?: number } }} Trainer
 */
/** @type {Record<TrainerId, Trainer>} */
export const TRAINERS = {
  ustad: {
    id: "ustad", accent: "#f22f1d", ink: "#0d0c0c", on: "#fff",
    name: { en: "Ustad", hi: "उस्ताद", bn: "উস্তাদ", ta: "உஸ்தாத்", te: "ఉస్తాద్", mr: "उस्ताद", gu: "ઉસ્તાદ", kn: "ಉಸ್ತಾದ್", ml: "ഉസ്താദ്", pa: "ਉਸਤਾਦ", od: "ଉସ୍ତାଦ" },
    taste: "likes any song that makes a person push harder: wrestling, boxing, comeback and sports songs. Loud drums, big voices",
    voice: { speaker: "ratan_hi_sports" },
  },
  fauji: {
    id: "fauji", accent: "#4f6b35", ink: "#0f150a", on: "#fff",
    name: { en: "Fauji", hi: "फौजी", bn: "ফৌজি", ta: "ஃபௌஜி", te: "ఫౌజీ", mr: "फौजी", gu: "ફૌજી", kn: "ಫೌಜಿ", ml: "ഫൗജി", pa: "ਫੌਜੀ", od: "ଫୌଜୀ" },
    taste: "likes patriotic and army songs with energy. Never the national anthem or the national song, because people should stand for those",
    voice: { speaker: "shubh_hi_stories_dramatic", pitch: -0.3, pace: 1.1, temperature: 0.8 },
  },
  mummy: {
    id: "mummy", accent: "#ff8db4", ink: "#430b27", on: "#430b27",
    name: { en: "Mummy", hi: "मम्मी", bn: "মাম্মি", ta: "மம்மி", te: "మమ్మీ", mr: "मम्मी", gu: "મમ્મી", kn: "ಮಮ್ಮಿ", ml: "മമ്മി", pa: "ਮੰਮੀ", od: "ମମି" },
    taste: "likes hopeful songs, cheerful old Hindi classics and wedding songs. Nothing rude or violent",
    voice: { speaker: "advait_hi_character" },
  },
  yaar: {
    id: "yaar", accent: "#ffc21c", ink: "#17120a", on: "#17120a",
    // In Tamil the letters of "yaar" spell "who", so there he's Machi: the same friend.
    name: { en: "Yaar", hi: "यार", bn: "ইয়ার", ta: "மச்சி", te: "యార్", mr: "यार", gu: "યાર", kn: "ಯಾರ್", ml: "യാർ", pa: "ਯਾਰ", od: "ୟାର" },
    taste: "likes party songs, Punjabi beats and Hindi rap. The more people would dance, the better",
    voice: { speaker: "sunny_hi_ads" },
  },
};
export const TRAINER_IDS = /** @type {TrainerId[]} */ (Object.keys(TRAINERS));
/** Only ever one of ours; anything else is Ustad. @param {unknown} id @returns {TrainerId} */
export const trainerOf = (id) => (typeof id === "string" && Object.hasOwn(TRAINERS, id) ? /** @type {TrainerId} */ (id) : "ustad");

// ---- What the page and the server say to each other about them. ----
/** @typedef {"called" | "walked" | "asked"} How */
/** @typedef {"half" | "excuse" | "low" | "sad" | "last" | "asked" | "record"} Why */
/** The page's copy of the conversation, sent back in `start` if the line drops. @typedef {{ lines: { user: string, said: { who: TrainerId, text: string }[] }[], floor: TrainerId, switches: number, excuses: number, usedMs: number }} Memory */
/**
 * The page's first message, as soon as the socket opens. Without it he works alone, as before.
 * `user` is this phone's random number, if it has one: it looks up past workouts. `answers` holds which option was tapped, by number.
 * @typedef {{ type: "start", trainer: TrainerId, answers?: Record<string, number>, user?: string, resume?: Memory }} Start
 */
/** Sent as their first sound goes out. @typedef {{ type: "floor", who: TrainerId, from: TrainerId, how: How, why: Why }} Floor */

// ---- Their own shouts, in Hindi. Other languages use the lines in lines.js. ----
/** @typedef {{ half: string, idle: string, short: string, shown: { half: string, idle: string } }} Shouts */
/** @type {Partial<Record<TrainerId, Shouts>>} */
const HINDI = {
  fauji: { half: "रेप कैंसल! आधा था। दोबारा!", idle: "खड़े क्यों हो, जवान? चलो, पोज़ीशन लो! नीचे!", short: "और नीचे!", shown: { half: "Rep cancel. Aadha tha.", idle: "Khade kyun ho? Neeche!" } },
  mummy: { half: "आधा काम? फिर से करो, बेटा।", idle: "बेटा, खड़े खड़े क्या सोच रहे हो? चलो, नीचे।", short: "थोड़ा और, बेटा!", shown: { half: "Aadha kaam? Phir se, beta.", idle: "Kya soch rahe ho? Chalo, neeche." } },
  yaar: { half: "ये रेप था या ट्रेलर? फिर से!", idle: "भाई, बफ़रिंग हो रही है क्या? चल, नीचे!", short: "थोड़ा और!", shown: { half: "Yeh rep tha ya trailer?", idle: "Buffering ho rahi hai? Neeche!" } },
};
/** What this trainer shouts, or nothing if they have no lines of their own in this language. @param {string} lang @param {TrainerId} who @returns {Shouts | undefined} */
export const shoutsOf = (lang, who) => (lang === "hi" ? HINDI[who] : undefined);
