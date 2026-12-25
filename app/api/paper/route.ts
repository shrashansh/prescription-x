import { NextResponse } from "next/server";
import { fail, guard } from "@/lib/guard";
import { explain, readPaper } from "@/lib/model";
import { agree } from "@/lib/papers";

export const maxDuration = 60;
const KINDS = ["image/jpeg", "image/png", "image/webp"];

export async function POST(req: Request) {
  const no = guard(req, "paper", 12, 120);
  if (no) return no;
  const f = (await req.formData().catch(() => null))?.get("paper");
  if (!(f instanceof File) || f.size < 100) return fail(400, "That file was empty. Try the photo again.");
  if (!KINDS.includes(f.type)) return fail(415, "Use a photo, JPG or PNG.");
  if (f.size > 4_000_000) return fail(413, "That file is over 4 MB. Send a photo of the page instead.");
  const file = { type: f.type, name: f.name, data: `data:${f.type};base64,${Buffer.from(await f.arrayBuffer()).toString("base64")}` };
  try {
    const [a, b] = await Promise.all([readPaper(file), readPaper(file)]);
    return NextResponse.json({ paper: agree(a, b, crypto.randomUUID()) });
  } catch (e) {
    console.error("paper", (e as Error).message);
    return fail(502, explain(e).replace("The note could not be written. Your conversation is safe here. Try again.", "The paper could not be read. Try a clearer photo."));
  }
}
