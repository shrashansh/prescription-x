import { NextResponse } from "next/server";
import { fail, guard } from "@/lib/guard";
import { KEYTERMS } from "@/lib/medicines";
import { linesOf, type SpokenWord } from "@/lib/speakers";

export const maxDuration = 60;
const BASE = process.env.ELEVENLABS_BASE_URL || "https://api.elevenlabs.io";

/** Short clips: the doctor's closing line, an uploaded recording, or the backup when live listening drops. */
export async function POST(req: Request) {
  const no = guard(req, "transcribe", 15, 200);
  if (no) return no;
  if (!process.env.ELEVENLABS_API_KEY) return fail(503, "Speech is not set up on this server. Type instead.");
  const file = (await req.formData().catch(() => null))?.get("audio");
  if (!(file instanceof Blob) || file.size < 200) return fail(400, "The recording was empty. Check the microphone and try again.");
  if (file.size > 4_200_000) return fail(413, "The recording is over 4 MB. Upload a shorter clip.");

  const form = new FormData();
  form.append("file", file, file instanceof File ? file.name : "clip.webm");
  form.append("model_id", process.env.ELEVENLABS_MODEL || "scribe_v3");
  form.append("diarize", "true");
  form.append("tag_audio_events", "false");
  for (const k of KEYTERMS) form.append("keyterms", k);
  const r = await fetch(`${BASE}/v1/speech-to-text${process.env.ELEVENLABS_ZERO_RETENTION === "1" ? "?enable_logging=false" : ""}`, { method: "POST", headers: { "xi-api-key": process.env.ELEVENLABS_API_KEY }, body: form }).catch(() => null);
  if (!r?.ok) {
    console.error("transcribe", r?.status, (await r?.text().catch(() => ""))?.slice(0, 300));
    return fail(502, "The recording could not be turned into words. Try again, or type it.");
  }
  const out = (await r.json()) as { text?: string; words?: SpokenWord[] };
  return NextResponse.json({ text: linesOf([{ text: out.text ?? "", words: out.words }]).join("\n") });
}
