import { hear } from "./sarvam.ts";
import { Meter } from "./talk.ts";
import { live } from "./live.ts";

export type Env = {
  SARVAM_API_KEY?: string;
  HEAR_LIMIT?: { limit(o: { key: string }): Promise<{ success: boolean }> };
  METER?: { idFromName(n: string): unknown; get(id: any): { fetch(url: string): Promise<Response> } };
};
const MAX_CLIP = 400_000; // bytes: several seconds of speech, no more

export async function handle(req: Request, env: Env, get: typeof fetch = fetch): Promise<Response> {
  const url = new URL(req.url);
  if (url.pathname === "/api/live") return live(req, url, env, get);
  if (url.pathname === "/api/hear") return listen(req, url, env, async (clip, key) => ({ heard: await hear(clip, key, get) }));
  return fail(404, "Not found");
}

// The clip goes to Sarvam and is never stored.
async function listen(req: Request, url: URL, env: Env, use: (clip: Blob, key: string) => Promise<object>): Promise<Response> {
  if (req.method !== "POST") return fail(405, "Use POST");
  if (new URL(req.headers.get("Origin") ?? "http://none").host !== url.host) return fail(403, "Only from Ustad's own page");
  const type = (req.headers.get("Content-Type") ?? "").split(";")[0];
  if (type !== "audio/webm" && type !== "audio/mp4") return fail(415, "Send a recording");
  if (!env.SARVAM_API_KEY) return fail(503, "Ustad can't hear yet");
  if (Number(req.headers.get("Content-Length")) > MAX_CLIP) return fail(413, "Keep it short");
  const limited = await env.HEAR_LIMIT?.limit({ key: req.headers.get("CF-Connecting-IP") ?? "local" });
  if (limited && !limited.success) return fail(429, "Slow down. Try again in a minute.");
  const clip = await req.arrayBuffer();
  if (!clip.byteLength) return fail(400, "That recording was empty");
  if (clip.byteLength > MAX_CLIP) return fail(413, "Keep it short");
  try {
    return ok(await use(new Blob([clip], { type }), env.SARVAM_API_KEY));
  } catch (e) {
    console.error(e instanceof Error ? e.message : "Sarvam failed");
    return fail(502, "Ustad didn't catch that. Try again.");
  }
}

const ok = (body: object) => Response.json(body, { headers: { "Cache-Control": "no-store" } });
const fail = (status: number, error: string) => Response.json({ error }, { status, headers: { "Cache-Control": "no-store" } });

export default { fetch: (req: Request, env: Env) => handle(req, env) };
export { Meter };
