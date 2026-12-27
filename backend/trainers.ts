// Four trainers, one conversation. Who takes over, when, and what a page may say about it. Plain functions, no network.
import { TRAINERS, TRAINER_IDS, trainerOf, type How, type Memory, type TrainerId, type Why } from "../frontend/trainers.js";
import { MOMENTS, NOTES } from "./talk.ts";

export const LIMIT = 2; // switches a workout that nobody asked for
export const KEEP = 8; // exchanges he remembers
const LONGEST = { user: 400, said: 300 }; // letters of one remembered line

/** Words as we compare them: no punctuation, and spellings Saaras varies are folded together. */
export const words = (text: string) =>
  text.normalize("NFD").toLowerCase().replace(/[\u093c\u0901\u0902]/g, "").replace(/\u0940/g, "\u093f").replace(/\u0942/g, "\u0941")
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, " ").trim().split(" ").filter(Boolean);
export const set = (list: string) => new Set(words(list));

// ---- Who and when. ----

/** `cast` is everyone who speaks, in order. The last one keeps the floor. */
export type Move = { cast: TrainerId[]; to: TrainerId; how: How; why: Why };
const NAMED: Partial<Record<Why, TrainerId>> = { half: "fauji", excuse: "mummy", low: "yaar", sad: "yaar" };
const CALLED: Why[] = ["half", "sad"];

/** Who comes in for this reason, or nothing if they're already here. */
export function moveFor(why: Why, main: TrainerId, floor: TrainerId, asked: TrainerId = main): Move | null {
  if (why === "record") return { cast: [...TRAINER_IDS.filter((id) => id !== main).sort((a, b) => Number(b === floor) - Number(a === floor)), main], to: main, how: "walked", why };
  const named = NAMED[why], to = why === "asked" ? asked : !named ? main : named === main ? "ustad" : named;
  if (to === floor) return null;
  const how: How = why === "asked" ? "asked" : CALLED.includes(why) ? "called" : "walked";
  return { cast: how === "walked" ? [to] : [floor, to], to, how, why };
}

/** Is this the time for it? In pain, never. What you ask for, always. `sore`: something hurt earlier today, so nobody drops in for fun. */
export function allowed(why: Why, now: { hurt: boolean; sore?: boolean; switches: number; state?: "set" | "rest" | "pause"; holds?: boolean }): boolean {
  if (now.hurt) return false;
  if (why === "asked") return true;
  if (now.sore) return false;
  if (why === "record") return true;
  if (now.state === "pause" || (now.holds && now.state !== "rest")) return false; // a hold has no "between reps"
  return why === "last" || now.switches < LIMIT;
}
/** Going back to the main trainer, being asked, and the finish are free. */
export const counts = (why: Why) => why !== "asked" && why !== "last" && why !== "record";

// ---- "Mummy ko bulao". ----

const also: Record<TrainerId, string> = { ustad: "ustaad ustad उस्ताद उसताद", fauji: "fauji fouji foji phauji फ़ौजी फोजी", mummy: "mummy mommy mumma मम्मी ममी मम्मा", yaar: "yaar machi यार" };
const NAMES = TRAINER_IDS.flatMap((id) => words(`${also[id]} ${Object.values(TRAINERS[id].name).join(" ")}`).map((name) => ({ id, name })));
// Orders to bring someone. Only orders: "Mummy bula rahi hai" is your real mother calling.
const BRING = set(`बुलाओ बुलाइए बुलाइये बुलवाओ बुलाना लाओ लाइए भेजो भेजिए bulao bulaao bulaiye bulwao bulana lao laao bhejo
  बोलवा बोलाव बोलावा बोलव बोलावून आण आणा पाठव पाठवा ডাকো ডাকুন ডাক আনো আনুন পাঠাও கூப்பிடு கூப்பிடுங்க கூப்பிடுங்கள் கூப்டு கூப்புடு அழை அழைங்க வரச்சொல்லு
  పిలువు పిలవండి పిలు పిలవు పిలువండి రమ్మను రమ్మనండి పంపు పంపించు બોલાવો બોલાવ મોકલો લાવો ಕರಿ ಕರೆ ಕರೆಯಿರಿ ಕರೀರಿ ಕರಿಯಿರಿ ಕಳಿಸು വിളിക്ക് വിളിക്കൂ വിളി വിളിക്കുക ਬੁਲਾਓ ਸੱਦੋ ਸੱਦ ਲਿਆਓ ਭੇਜੋ ଡାକ ଡାକନ୍ତୁ ଡାକିଦିଅ ପଠାଅ ଆଣ`);
// The same order in two words. `call` is here too, because that's how it lands in Hindi letters.
const TWO = new Set(["बुला दो", "बुला लो", "बुला दीजिए", "कॉल करो", "bula do", "bula lo", "call karo", "வர சொல்லு", "வரச் சொல்லு", "ਬੁਲਾ ਦਿਓ", "ਬੁਲਾ ਦੋ", "ਸੱਦ ਲਓ", "ডেকে দাও", "ডেকে আনো", "ડાકી દો", "બોલાવી લો", "बोलावून घे"].map((s) => words(s).join(" ")));
// Said to them: "Ustad, wapas aao". Never for Yaar, because "yaar, aa jao" is anyone.
const COME = set("आओ आइए आजाओ चाहिए aao aaiye aajao chahiye");
const COME_TWO = new Set(["आ जाओ", "aa jao"].map((s) => words(s).join(" ")));
const TALK = new Set(["बात कराओ", "बात करवाओ", "baat karao", "baat karwao"].map((s) => words(s).join(" "))); // "Mummy se baat karao"
const TO = set("को ko ਨੂੰ");
const SMALL = set("वापस वापिस फिर से अब अभी जल्दी ज़रा प्लीज़ जी यहाँ इधर wapas vapas wapis back please ab abhi jaldi zara phir ji yahan परत पुन्हा আবার ফিরিয়ে திரும்ப மறுபடி మళ్ళీ తిరిగి પાછા ફરી ಮತ್ತೆ ವಾಪಸ್ തിരിച്ച് വീണ്ടും ਵਾਪਸ ਫੇਰ ਹੁਣ ପୁଣି ଫେରାଇ");
const NOT = set("मत नहीं mat nahi nahin don't नको நான் வேண்டாம் వద్దు નહીં ಬೇಡ വേണ്ട ਨਾ ਨਹੀਂ ନାହିଁ না");
const DUTY = set("है हैं पड़ेगा पड़ा hai padega था tha"); // "bulana hai" is a plan, not an order

/** The trainer they're clearly asking for. "Yaar, thak gaya" asks for nobody. */
export function askedFor(text: string): TrainerId | null {
  const all: string[] = [];
  const raw = words(text);
  for (let i = 0; i < raw.length; i++) {
    const pair = `${raw[i]} ${raw[i + 1]}`;
    if (TWO.has(pair)) { all.push("BRING"); i++; } else if (COME_TWO.has(pair)) { all.push("COME"); i++; } else if (TALK.has(pair)) { all.push("TALK"); i++; } else all.push(raw[i]);
  }
  const who = (w = "") => NAMES.find(({ name }) => w.startsWith(name) && w.length - name.length <= 6);
  for (let v = 0; v < all.length; v++) {
    const talk = all[v] === "TALK", bring = talk || all[v] === "BRING" || BRING.has(all[v]), come = all[v] === "COME" || COME.has(all[v]);
    if ((!bring && !come) || NOT.has(all[v + 1]) || (/^(bulana|बुलाना)$/.test(all[v]) && DUTY.has(all[v + 1]))) continue;
    let marked = talk;
    for (let i = v - 1; i >= Math.max(0, v - 5); i--) {
      const found = who(all[i]);
      if (found) {
        if (come ? found.id !== "yaar" && !marked : marked || all[i] !== found.name) return found.id;
        break;
      }
      if (TO.has(all[i])) marked = true;
      else if (!SMALL.has(all[i])) break;
    }
  }
  // English puts the name after: "call Mummy", "bring back Ustad".
  const [, name = ""] = /\b(?:call|bring|fetch|switch to|get me)\s+(?:back\s+|in\s+)?(\p{L}+)/iu.exec(text) ?? [];
  const order = !/\b(don.?t|do not|never|will|to|should)\s+(call|bring|fetch|switch)/i.test(text);
  return (order && words(name).map(who)[0]?.id) || null;
}

// ---- What the page sends back after a dropped line. It can say anything, so little of it is believed. ----

const LABEL = new RegExp(`\\b(${TRAINER_IDS.join("|")}|CARE|HELP|SKIP|SONG|EXCUSE|LOW|SAD)\\s*:`, "gi");
const OURS = new Set<string>([...Object.values(NOTES), ...Object.values(MOMENTS)]);
/** One line, without the brackets and names that mean something to the model. */
const tame = (s: unknown, most: number) => (typeof s === "string" ? s.slice(0, most).replace(LABEL, " ").replace(/[[\](){}<>\p{C}\s]+/gu, " ").trim() : "");
const upTo = (n: unknown, most: number) => (typeof n === "number" && Number.isFinite(n) ? Math.min(most, Math.max(0, Math.round(n))) : 0);

export type Exchange = { user: string; said: string; did?: string; by: { who: TrainerId; text: string }[] }; // did: his order for the song
export function recall(raw: any, main: TrainerId, longest: number): { history: Exchange[]; floor: TrainerId; switches: number; excuses: number; usedMs: number } | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const history = (Array.isArray(raw.lines) ? raw.lines.slice(-KEEP) : []).map((l: any): Exchange => {
    const by = (Array.isArray(l?.said) ? l.said.slice(0, TRAINER_IDS.length) : [])
      .filter((s: any) => typeof s?.who === "string" && Object.hasOwn(TRAINERS, s.who))
      .map((s: any) => ({ who: s.who as TrainerId, text: tame(s.text, LONGEST.said) })).filter((s: { text: string }) => s.text);
    return { user: OURS.has(l?.user) ? l.user : tame(l?.user, LONGEST.user), said: by.map((s: { text: string }) => s.text).join(" "), by };
  }).filter((l: Exchange) => l.user);
  const floor = typeof raw.floor === "string" && Object.hasOwn(TRAINERS, raw.floor) ? trainerOf(raw.floor) : main;
  return { history, floor, switches: upTo(raw.switches, LIMIT), excuses: upTo(raw.excuses, 99), usedMs: upTo(raw.usedMs, longest) };
}
/** The same thing on its way out, short enough to be taken back. */
export const keepsake = (history: Exchange[]): Memory["lines"] =>
  history.map(({ user, by }) => ({ user: user.slice(0, LONGEST.user), said: by.map(({ who, text }) => ({ who, text: text.slice(0, LONGEST.said) })) }));
