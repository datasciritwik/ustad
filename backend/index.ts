import { LINES } from "./lines.ts";
import { speak } from "./sarvam.ts";

type Env = { SARVAM_API_KEY?: string };
const made = new Map<string, Promise<Uint8Array<ArrayBuffer>>>(); // each line is paid for once per running server

export async function handle(req: Request, env: Env, get: typeof fetch = fetch): Promise<Response> {
  const url = new URL(req.url);
  if (url.pathname !== "/api/say") return fail(404, "Not found");
  if (req.method !== "GET") return fail(405, "Use GET");
  const name = url.searchParams.get("line") ?? "";
  if (!Object.hasOwn(LINES, name)) return fail(404, "Ustad doesn't have that line");
  if (!env.SARVAM_API_KEY) return fail(503, "Ustad has no voice yet");

  let audio = made.get(name);
  if (!audio) made.set(name, (audio = speak(LINES[name], env.SARVAM_API_KEY, get)));
  try {
    return new Response(await audio, { headers: { "Content-Type": "audio/mpeg", "Cache-Control": "public, max-age=86400" } });
  } catch (e) {
    made.delete(name); // so the next tap tries again
    console.error(e instanceof Error ? e.message : "Bulbul failed");
    return fail(502, "Ustad lost his voice. Try again.");
  }
}

const fail = (status: number, error: string) => Response.json({ error }, { status, headers: { "Cache-Control": "no-store" } });

export default { fetch: (req: Request, env: Env) => handle(req, env) };
