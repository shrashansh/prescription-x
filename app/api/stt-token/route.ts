import { NextResponse } from "next/server";
import { fail, guard } from "@/lib/guard";

const BASE = process.env.ELEVENLABS_BASE_URL || "https://api.elevenlabs.io";

/** The browser gets a single-use token. The account key never leaves the server. */
export async function POST(req: Request) {
  const no = guard(req, "listen", 8, 80);
  if (no) return no;
  if (!process.env.ELEVENLABS_API_KEY) return fail(503, "Listening is not set up on this server. Paste the conversation instead.");
  const r = await fetch(`${BASE}/v1/single-use-token/realtime_scribe`, {
    method: "POST", headers: { "xi-api-key": process.env.ELEVENLABS_API_KEY }, cache: "no-store",
  }).catch(() => null);
  if (!r?.ok) {
    console.error("stt-token", r?.status);
    return fail(502, "Live listening is not available right now. Paste the conversation instead.");
  }
  return NextResponse.json({ token: (await r.json()).token, model: process.env.ELEVENLABS_LIVE_MODEL || "scribe_v3_live", keep: process.env.ELEVENLABS_ZERO_RETENTION !== "1", base: BASE.replace(/^http/, "ws") });
}
