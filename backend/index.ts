import { hear } from "./sarvam.ts";

type Env = { SARVAM_API_KEY?: string; HEAR_LIMIT?: { limit(o: { key: string }): Promise<{ success: boolean }> } };
const MAX_CLIP = 400_000; // bytes: several seconds of speech, no more

export async function handle(req: Request, env: Env, get: typeof fetch = fetch): Promise<Response> {
  const url = new URL(req.url);
  if (url.pathname === "/api/hear") return listen(req, url, env, get);
  return fail(404, "Not found");
}

// The clip goes to Saaras and is never stored.
async function listen(req: Request, url: URL, env: Env, get: typeof fetch): Promise<Response> {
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
    return Response.json({ heard: await hear(new Blob([clip], { type }), env.SARVAM_API_KEY, get) }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error(e instanceof Error ? e.message : "Saaras failed");
    return fail(502, "Ustad didn't catch that. Try again.");
  }
}

const fail = (status: number, error: string) => Response.json({ error }, { status, headers: { "Cache-Control": "no-store" } });

export default { fetch: (req: Request, env: Env) => handle(req, env) };
