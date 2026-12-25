import { NextResponse } from "next/server";
import { fail, guard } from "@/lib/guard";
import { explain, readLine } from "@/lib/model";
import { buildNote, medId } from "@/lib/note";
import { scrub } from "@/lib/privacy";

export const maxDuration = 60;

export async function POST(req: Request) {
  const no = guard(req, "line", 30, 600);
  if (no) return no;
  const body = await req.json().catch(() => null);
  const words = typeof body?.words === "string" ? scrub(body.words.trim()) : "";
  if (words.length < 2) return fail(400, "Nothing was heard. Try the line again.");
  if (words.length > 1500 || JSON.stringify(body?.note ?? {}).length > 20000) return fail(413, "That line is too long. Say it in two parts.");
  const sets: string[] = Array.isArray(body.sets) ? body.sets.filter((s: unknown) => typeof s === "string").slice(0, 40) : [];
  try {
    const raw = await readLine(words, body.note, sets);
    const line = buildNote(raw, words, "doctor");
    const targets: Record<string, string> = {};
    const known = new Set<string>((body.note?.medicines ?? []).map((m: { id: string }) => m.id));
    for (const m of raw.medicines) {
      if (m.target_id && known.has(m.target_id)) targets[medId(m.name)] = m.target_id;
    }
    return NextResponse.json({ line, targets, remove: raw.remove_ids ?? [], sets: (raw.set_names ?? []).filter((s) => sets.includes(s)) });
  } catch (e) {
    console.error("line", (e as Error).message);
    return fail(502, explain(e));
  }
}
