import { board } from "./board.ts";
import { live } from "./live.ts";
import { Meter } from "./talk.ts";
import { workouts, type Database } from "./workouts.ts";

export type Env = {
  DB?: Database;
  SAVE_LIMIT?: { limit(o: { key: string }): Promise<{ success: boolean }> };
  SARVAM_API_KEY?: string;
  HEAR_LIMIT?: { limit(o: { key: string }): Promise<{ success: boolean }> };
  METER?: { idFromName(n: string): unknown; get(id: any): { fetch(url: string): Promise<Response> } };
};

// The only way to spend Sarvam credit is the live call, and that has a daily limit.
export async function handle(req: Request, env: Env, get: typeof fetch = fetch): Promise<Response> {
  const url = new URL(req.url);
  if (url.pathname === "/api/live") return live(req, url, env, get);
  if (url.pathname === "/api/workouts") return workouts(req, url, env);
  if (url.pathname === "/api/board" || url.pathname === "/api/board/list") return board(req, url, env);
  // No key, no talking: the page then never asks for the microphone.
  if (url.pathname === "/api/ready") return Response.json({ talk: !!(env.SARVAM_API_KEY && env.METER) }, { headers: { "Cache-Control": "no-store" } });
  return Response.json({ error: "Not found" }, { status: 404, headers: { "Cache-Control": "no-store" } });
}

export default { fetch: (req: Request, env: Env) => handle(req, env) };
export { Meter };
