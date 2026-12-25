import { findMedicine, nearestMedicine, strengthUnit } from "./medicines";
import { medKey, oddStrength, type Note } from "./note";
import type { Profile } from "./profile";

/**
 * When the talk leaves something open, the app asks. It does not pick.
 * Short, one at a time, always skippable, and only where a tap is quicker than writing.
 */
export type Question = {
  id: string; ask: string; because?: string;
  options: { label: string; note?: string; act: { do: "strength"; med: string; v: string } | { do: "rename"; med: string; v: string } | { do: "no allergy" } | { do: "write allergy" } | { do: "history"; aside: string; v: string } | { do: "drop"; aside: string } }[];
};
const MOST = 3;

export function questionsFor(note: Note, profile: Profile, skipped: Set<string>): Question[] {
  const out: Question[] = [];
  const fresh = note.meds.filter((m) => m.status === "new");

  for (const m of fresh) {
    // two medicines could have been meant
    const known = findMedicine(m.name);
    const maybe = (m.okd?.includes(`which/${m.id}`) ? [] : m.maybe ?? []).map((x) => findMedicine(x)?.brand).filter((x): x is string => !!x && x !== known?.brand);
    const near = known ? null : nearestMedicine(m.name);
    const names = [...new Set([...(known ? [known.brand] : []), ...maybe, ...(near ? [near] : [])])].slice(0, 3);
    if (names.length && (maybe.length || near))
      out.push({ id: `name/${m.id}`, ask: names.length > 1 ? `${names.slice(0, -1).join(", ")} or ${names.at(-1)}?` : `Did you say ${names[0]}?`, because: m.quote,
        options: names.map((v) => ({ label: v, act: { do: "rename" as const, med: m.id, v } })) });
  }
  if (note.allergy.status === "not heard" && fresh.length && !note.asides.some((a) => a.why === "allergy word"))
    out.push({ id: "allergy", ask: "Any allergy? It was not mentioned.", options: [{ label: "None known", act: { do: "no allergy" } }, { label: "Write it", act: { do: "write allergy" } }] });
  for (const m of fresh) {
    const known = findMedicine(m.name);
    const odd = !!m.strength && m.strength.src === "heard" && !m.okd?.includes(`strength/${m.id}/${m.strength.v}`) && !!oddStrength(m);
    if ((m.strength && !odd) || !known || known.strengths.length < (odd ? 1 : 2) || known.strengths.length > 4) continue;
    const usual = profile.usual[medKey(m.name)]?.strength;
    out.push({ id: `strength/${m.id}`, ask: `${m.name}: which strength?`, ...(odd ? { because: m.strength!.quote } : {}),
      options: known.strengths.map((s) => `${s} ${strengthUnit(m.name)}`).map((v) => ({ label: v, ...(usual === v ? { note: "your usual" } : {}), act: { do: "strength" as const, med: m.id, v } })) });
  }
  for (const a of note.asides)
    if (a.why === "guess" && a.topic === "history")
      out.push({ id: `guess/${a.id}`, ask: `Write “${a.text}” in the history?`, because: a.quote,
        options: [{ label: "Yes, write it", act: { do: "history", aside: a.id, v: a.text } }, { label: "No", act: { do: "drop", aside: a.id } }] });
  return out.filter((q) => !skipped.has(q.id)).slice(0, MOST);
}
