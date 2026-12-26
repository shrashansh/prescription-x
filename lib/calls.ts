import type { AgentName, Note } from "./note";
import { Privacy, type Hidden } from "./privacy";
import type { Paper } from "./papers";

export async function post<T>(url: string, body: unknown): Promise<T> {
  const form = body instanceof FormData;
  const go = () => fetch(url, { method: "POST", headers: form ? undefined : { "content-type": "application/json" }, body: form ? body : JSON.stringify(body) });
  // Clinic internet drops for a moment. One quiet second try, then say so.
  const r = await go().catch(() => new Promise((next) => setTimeout(next, 1200)).then(go))
    .catch(() => { throw new Error("No connection. Your work is still here. Check the internet and try again."); });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error ?? "The server did not answer properly. Try again.");
  return data as T;
}

export async function transcribe(clip: Blob, name?: string): Promise<string> {
  const form = new FormData();
  form.append("audio", clip, name ?? (clip.type.includes("mp4") ? "clip.mp4" : "clip.webm"));
  return (await post<{ text: string }>("/api/transcribe", form)).text;
}

/** The only text that leaves the device, exactly as it left. Shown to the doctor on request. */
export type Sent = { text: string; hidden: Hidden[] };

export async function writeNote(transcript: string, final = true, names: string[] = []): Promise<{ note: Note; checked: boolean; silent: AgentName[]; sent: Sent }> {
  const p = new Privacy(names);
  const text = p.hide(transcript);
  const r = await post<{ note: Note; checked: boolean; silent: AgentName[] }>("/api/note", { transcript: text, final });
  return { ...r, note: p.reveal(r.note), sent: { text, hidden: p.hidden } };
}

/** Sent only after the doctor has seen the photo and covered what should not travel. */
export async function sendPaper(photo: Blob): Promise<Paper> {
  const form = new FormData();
  form.append("paper", photo, "paper.jpg");
  return (await post<{ paper: Paper }>("/api/paper", form)).paper;
}

export type LineAnswer = { line: Note; targets: Record<string, string>; remove: string[]; sets: string[] };
export async function readDoctorLine(words: string, note: Note, sets: string[], names: string[] = []): Promise<LineAnswer> {
  const p = new Privacy(names);
  return p.reveal(await post<LineAnswer>("/api/line", {
    words: p.hide(words), sets,
    note: {
      allergy: note.allergy.items.map((i) => p.hide(i.text)),
      lines: Object.entries(note.sections).flatMap(([section, list]) => list.map((l) => ({ id: l.id, section, text: p.hide(l.text) }))),
      medicines: note.meds.map((m) => ({ id: m.id, name: m.name, status: m.status, strength: m.strength?.v, frequency: m.frequency?.v, duration: m.duration?.v })),
    },
  }));
}
