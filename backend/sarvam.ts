// Turns text into Ustad's voice with Sarvam's Bulbul model.
export const MODEL = "bulbul:v4-flash";
export const SPEAKER = "ratan_hi_sports"; // a starting voice, not the final choice

export async function speak(text: string, key: string, get: typeof fetch = fetch): Promise<Uint8Array<ArrayBuffer>> {
  const res = await get("https://api.sarvam.ai/text-to-speech", {
    method: "POST",
    headers: { "api-subscription-key": key, "Content-Type": "application/json" },
    body: JSON.stringify({ text, language_code: "hi-IN", model: MODEL, speaker: SPEAKER, output_audio_codec: "mp3" }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error(`Bulbul returned ${res.status}`);
  const { audios } = (await res.json()) as { audios?: string[] };
  if (!audios?.[0]) throw new Error("Bulbul returned no audio");
  return Uint8Array.from(atob(audios[0]), (c) => c.charCodeAt(0));
}
