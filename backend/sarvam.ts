// Ustad's voice (Bulbul), ears (Saaras) and dictionary (Sarvam Translate).
export const MODEL = "bulbul:v4-flash";
export const SPEAKER = "ratan_hi_sports"; // a starting voice, not the final choice
export const EARS = "saaras:v4";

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

export async function speak(text: string, key: string, get: typeof fetch = fetch, language = "hi-IN"): Promise<Uint8Array<ArrayBuffer>> {
  const body = JSON.stringify({ text, language_code: language, model: MODEL, speaker: SPEAKER, output_audio_codec: "mp3" });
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
