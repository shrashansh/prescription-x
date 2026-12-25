/** Speech services give words with a speaker number. People need lines, and the note needs to know when the voice changed. */
export type SpokenWord = { text: string; type?: string; speaker_id?: string | null };
export type Heard = { text: string; index?: number; words?: SpokenWord[] };

/**
 * One line each time the voice changes: "Voice A: ...". Which voice is the doctor is not known here, so it is not claimed.
 * With a single voice, or none told apart, the words are left without a label.
 */
export function linesOf(heard: Heard[], merged: Map<string, string> = new Map()): string[] {
  const real = (id: string) => { const been = new Set<string>(); while (merged.has(id) && !been.has(id)) { been.add(id); id = merged.get(id)!; } return id; };
  const runs: { who: string; text: string }[] = [];
  for (const h of heard) {
    if (!h.words?.some((w) => w.speaker_id)) { runs.push({ who: "", text: h.text }); continue; }
    const gap = h.words.some((w) => w.type === "spacing" || /\s/.test(w.text)) ? "" : " ";
    let who = real(h.words.find((w) => w.speaker_id)!.speaker_id!);
    let text = "";
    for (const w of h.words) {
      const now = w.speaker_id && w.type !== "spacing" ? real(w.speaker_id) : who;
      if (now !== who) { runs.push({ who, text }); who = now; text = ""; }
      text += (text ? gap : "") + w.text;
    }
    runs.push({ who, text });
  }
  const voices = [...new Set(runs.map((r) => r.who).filter(Boolean))];
  return runs.map((r) => ({ ...r, text: r.text.trim() })).filter((r) => r.text)
    .map((r) => (r.who && voices.length > 1 ? `Voice ${String.fromCharCode(65 + (voices.indexOf(r.who) % 26))}: ${r.text}` : r.text));
}
export const withoutVoices = (text: string) => text.replace(/^Voice [A-Z]: /gm, "").replace(/\s*\n\s*/g, " ");
