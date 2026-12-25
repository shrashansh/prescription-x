import { NextResponse } from "next/server";

/**
 * The link is public, so every paid call passes here first.
 * Counts live in server memory: they slow abuse but reset with the server.
 * The spending limit on the OpenAI and ElevenLabs accounts is the real ceiling.
 */
const seen = new Map<string, { at: number; n: number }>();

export function guard(req: Request, what: string, perMinute: number, perDay: number): NextResponse | null {
  const origin = req.headers.get("origin");
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  if (!origin || new URL(origin).host !== host) return fail(403, "Open the app page to use this.");
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "local";
  const now = Date.now();
  if (seen.size > 20000) seen.clear();
  for (const [span, max] of [[60_000, perMinute], [86_400_000, perDay]] as const) {
    const key = `${what}/${ip}/${span}`;
    const e = seen.get(key);
    if (!e || now - e.at > span) seen.set(key, { at: now, n: 1 });
    else if (++e.n > max)
      return fail(429, span === 60_000 ? "Too many requests this minute. Wait a moment, then try again." : "Today's limit for this connection is used up. It resets within 24 hours.");
  }
  return null;
}

export const fail = (status: number, error: string) => NextResponse.json({ error }, { status });
