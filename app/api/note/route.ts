import { NextResponse } from "next/server";
import { fail, guard } from "@/lib/guard";
import { explain, overreaching, readVisit } from "@/lib/model";
import { buildNote, claimsOf, dropClaims } from "@/lib/note";
import { scrub } from "@/lib/privacy";

export const maxDuration = 60;

export async function POST(req: Request) {
  const no = guard(req, "note", 40, 1200);
  if (no) return no;
  const body = await req.json().catch(() => null);
  // Already hidden in the browser. Done again here in case an old page or a direct call skipped it.
  const talk = typeof body?.transcript === "string" ? scrub(body.transcript.trim()) : "";
  const final = !!body?.final;
  if (talk.length < 8) return fail(400, "There is no conversation to write from yet.");
  if (talk.length > 16000) return fail(413, "This conversation is too long. Keep it under about 20 minutes of talk.");
  try {
    const { raw, silent } = await readVisit(talk, final);
    let note = buildNote(raw, talk, "heard");
    let checked = false;
    if (final) {
      try { note = dropClaims(note, await overreaching(talk, claimsOf(note))); checked = true; }
      catch (e) { console.error("second check", (e as Error).message); }
    }
    return NextResponse.json({ note, checked, silent });
  } catch (e) {
    console.error("note", (e as Error).message);
    return fail(502, explain(e));
  }
}
