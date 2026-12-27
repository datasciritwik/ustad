// Ustad's voice (Bulbul), ears (Saaras), mind (Token Factory) and dictionary (Sarvam Translate).
import { TRAINERS, type TrainerId } from "../frontend/trainers.js";
export const MODEL = "bulbul:v4-flash";
export const EARS = "saaras:v4";
// The only Token Factory models he may think with. Change DEFAULT_MIND to switch.
export const MINDS = { gemma4: "gemma4", "105b": "sarvam-105b-conversations" };
export const DEFAULT_MIND: keyof typeof MINDS = "gemma4"; // the quickest and funniest in Hinglish of the six we tried

// Bulbul Flash reads tags like [angry] out loud, so his mood is set with the voice controls instead.
export const MOODS = {
  usual: {},
  strict: { pace: 1.12, loudness: 1.6, temperature: 0.9 },
  kind: { pace: 0.9, pitch: -0.05, loudness: 0.9, temperature: 0.4 },
};

/** How one trainer sounds. Strict is Ustad's own; hurt or worried, everyone slows down and softens, still in their own pitch. */
export function sounds(who: TrainerId, mood: keyof typeof MOODS = "usual") {
  const own = TRAINERS[who].voice;
  if (mood === "kind") return { ...own, ...MOODS.kind, ...(own.pitch !== undefined && { pitch: own.pitch }) };
  return who === "ustad" ? { ...own, ...MOODS[mood] } : { ...own };
}

const call = async (path: string, key: string, init: RequestInit, get: typeof fetch) => {
  const res = await get(`https://api.sarvam.ai/${path}`, {
    ...init,
    method: "POST",
    headers: { ...init.headers, "api-subscription-key": key },
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error(`${path} returned ${res.status}`);
  return res.json();
};

export async function speak(text: string, key: string, get: typeof fetch = fetch, language = "hi-IN", mood: keyof typeof MOODS = "usual", who: TrainerId = "ustad"): Promise<Uint8Array<ArrayBuffer>> {
  const body = JSON.stringify({ text, language_code: language, model: MODEL, output_audio_codec: "mp3", ...sounds(who, mood) });
  const { audios } = (await call("text-to-speech", key, { body, headers: { "Content-Type": "application/json" } }, get)) as { audios?: string[] };
  if (!audios?.[0]) throw new Error("Bulbul returned no audio");
  return Uint8Array.from(atob(audios[0]), (c) => c.charCodeAt(0));
}

export async function hear(clip: Blob, key: string, get: typeof fetch = fetch, language = "hi-IN"): Promise<string> {
  const body = new FormData();
  body.set("file", clip, `clip.${{ "audio/mp4": "mp4", "audio/mpeg": "mp3" }[clip.type] ?? "webm"}`);
  body.set("model", EARS);
  body.set("language_code", language);
  const { transcript } = (await call("speech-to-text", key, { body }, get)) as { transcript?: string };
  return transcript ?? "";
}

export async function toEnglish(text: string, from: string, key: string, get: typeof fetch = fetch): Promise<string> {
  const body = JSON.stringify({ input: text, source_language_code: from, target_language_code: "en-IN", model: "sarvam-translate:v1" });
  const { translated_text } = (await call("translate", key, { body, headers: { "Content-Type": "application/json" } }, get)) as { translated_text?: string };
  return translated_text ?? "";
}

export type Message = { role: "system" | "user" | "assistant"; content: string };
/** The reply, piece by piece, as Token Factory writes it. */
export async function* muse(model: string, messages: Message[], key: string, signal: AbortSignal, session: string, get: typeof fetch = fetch, most = 110): AsyncGenerator<string> {
  const res = await get("https://api.sarvam.ai/v2/chat/completions", {
    method: "POST",
    headers: { "api-subscription-key": key, "Content-Type": "application/json", "x-session-affinity": session },
    body: JSON.stringify({ model, messages, stream: true, max_tokens: most, temperature: 0.7 }),
    signal: AbortSignal.any([signal, AbortSignal.timeout(15_000)]),
  });
  if (!res.ok || !res.body) throw new Error(`v2/chat/completions returned ${res.status}`);
  const text = new TextDecoder();
  let held = "";
  for await (const part of res.body) {
    const lines = (held + text.decode(part, { stream: true })).split("\n");
    held = lines.pop()!;
    for (const line of lines) {
      if (!line.startsWith("data:") || line.includes("[DONE]")) continue;
      const piece = JSON.parse(line.slice(5)).choices?.[0]?.delta?.content;
      if (piece) yield piece;
    }
  }
}
