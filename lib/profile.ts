import { clean, findMedicine } from "./medicines";
import { doctorMed, medKey, type Med, type Note } from "./note";

/** Everything here is counted from what this doctor printed. It lives in this browser only. */
export type Usual = { name: string; strength?: string; frequency?: string; duration?: string; timing?: string };
/** "dx" counts prints for each diagnosis, from visits with only that one. */
export type MedSet = { name: string; meds: Usual[]; for: string[]; n: number; dx?: Record<string, number> };
export type Profile = {
  head: { doctor: string; degree: string; reg: string; clinic: string; address: string };
  usual: Record<string, Usual & { n: number }>;
  sets: MedSet[];
  combos: Record<string, Omit<MedSet, "name">>;
  dx: Record<string, number>;
  tests: Record<string, number>;
  printed: number;
};

export const newProfile = (): Profile => ({
  head: { doctor: "", degree: "", reg: "", clinic: "", address: "" },
  usual: {}, sets: [], combos: {}, dx: {}, tests: {}, printed: 0,
});

const u = (name: string, strength?: string, frequency?: string, duration?: string, timing?: string): Usual => ({ name, strength, frequency, duration, timing });

/** Invented history, so that a visitor can feel the thirtieth day without waiting for it. */
export function sampleProfile(): Profile {
  const viral = [u("Dolo", "650 mg", "1-1-1", "3 days", "after food"), u("Cetzine", "10 mg", "0-0-1", "3 days"), u("Electral", undefined, "SOS")];
  const acidity = [u("Pan", "40 mg", "1-0-0", "7 days", "before food"), u("Digene", undefined, "SOS")];
  const bp = [u("Telma", "40 mg", "1-0-0", "30 days")];
  const p = newProfile();
  p.head = { doctor: "Dr. A. Sample", degree: "MBBS, MD (Medicine)", reg: "Reg. no. 00000 (sample)", clinic: "Sample Clinic", address: "Made-up address, Gurugram" };
  p.sets = [
    { name: "Viral", meds: viral, for: ["viral fever", "fever"], n: 61, dx: { "viral fever": 61 } },
    { name: "Acidity", meds: acidity, for: ["gastritis", "acidity"], n: 34, dx: { gastritis: 34 } },
    { name: "BP follow-up", meds: bp, for: ["hypertension", "bp"], n: 27, dx: { hypertension: 27 } },
  ];
  for (const x of [...viral, ...acidity, ...bp]) p.usual[medKey(x.name)] = { ...x, n: 30 };
  p.dx = { "Viral fever": 61, Gastritis: 34, Hypertension: 27, "Acute pharyngitis": 19, UTI: 12 };
  p.tests = { CBC: 88, HbA1c: 52, "Fasting sugar": 41, "Urine routine": 33 };
  p.printed = 412;
  return p;
}

const asUsual = (m: Med): Usual => ({ name: m.name, strength: m.strength?.v, frequency: m.frequency?.v, duration: m.duration?.v, timing: m.timing?.v });
export const medFromUsual = (x: Usual): Med => doctorMed(x.name, x);
const comboKey = (meds: { name: string }[]) => meds.map((m) => medKey(m.name)).sort().join("+");

/**
 * Called on print. Returns a combination worth saving once it has been written three times.
 * Printing the same visit "again" may correct a dose, but it is not a second visit.
 */
export function learn(p: Profile, note: Note, again = false): { profile: Profile; offer: MedSet | null } {
  const next: Profile = structuredClone(p);
  if (!again) next.printed++;
  const meds = note.meds.filter((m) => m.status === "new");
  for (const m of meds) {
    const k = medKey(m.name);
    next.usual[k] = { ...next.usual[k], ...JSON.parse(JSON.stringify(asUsual(m))), n: (next.usual[k]?.n ?? 0) + (again && next.usual[k] ? 0 : 1) };
  }
  if (again) return { profile: next, offer: null };
  for (const d of note.sections.diagnosis) next.dx[d.text] = (next.dx[d.text] ?? 0) + 1;
  next.tests ??= {};
  for (const t of note.sections.tests) next.tests[t.text] = (next.tests[t.text] ?? 0) + 1;
  if (!meds.length) return { profile: next, offer: null };
  const key = comboKey(meds);
  const why = note.sections.diagnosis.map((d) => clean(d.text));
  // With two illnesses there is no telling which medicine was for which.
  const only = why.length === 1 ? illnesses(note)[0] : undefined;
  const count = (dx: Record<string, number> = {}) => (only ? { ...dx, [only]: (dx[only] ?? 0) + 1 } : dx);
  const known = next.sets.find((s) => comboKey(s.meds) === key);
  if (known) { known.n++; known.for = [...new Set([...known.for, ...why])]; known.dx = count(known.dx); return { profile: next, offer: null }; }
  const c = next.combos[key];
  next.combos[key] = { meds: meds.map(asUsual), for: [...new Set([...(c?.for ?? []), ...why])], n: (c?.n ?? 0) + 1, dx: count(c?.dx) };
  return { profile: next, offer: meds.length > 1 && next.combos[key].n === 3 ? { name: note.sections.diagnosis[0]?.text ?? "", ...next.combos[key] } : null };
}

/** Order only. A set is never applied until the doctor taps or says it. */
export function rankSets(p: Profile, note: Note): MedSet[] {
  const words = ` ${clean([...note.sections.diagnosis, ...note.sections.complaints].filter((l) => !/^no\b/i.test(l.text)).map((l) => l.text).join(" "))} `;
  const fit = (s: MedSet) => s.for.filter((f) => words.includes(` ${f} `)).length;
  return [...p.sets].sort((a, b) => fit(b) - fit(a) || b.n - a.n);
}

const HEDGE = /\b(likely|probable|probably|possible|possibly|suspected|acute|early|mild)\b/g;
/** The illnesses written as the diagnosis, without "likely" and the like. A denied one is left as it is, so it matches nothing. */
const illnesses = (note: Note) => note.sections.diagnosis.flatMap((d) => d.text.split(/,|;|\/|\+|\bwith\b|\band\b/i)).map((t) => clean(clean(t).replace(HEDGE, " "))).filter(Boolean);

/**
 * What this doctor has printed at least three times for the diagnosis now on the sheet, less what is there already.
 * The whole diagnosis must match: medicines for "fever" are not offered for "typhoid fever". Nothing is written without a tap.
 */
export function usuallyFor(p: Profile, note: Note): { dx: string; n: number; meds: Usual[]; set?: string } | null {
  const pool: (Omit<MedSet, "name"> & { name?: string })[] = [...p.sets, ...Object.values(p.combos)];
  const best = illnesses(note).flatMap((dx) => pool.map((s) => ({ dx, s, n: s.dx?.[dx] ?? 0 }))).filter((x) => x.n >= 3).sort((a, b) => b.n - a.n)[0];
  if (!best) return null;
  const salts = (name: string) => findMedicine(name)?.salts.join("+") ?? medKey(name);
  const there = new Set(note.meds.map((m) => salts(m.name)));
  const meds = best.s.meds.filter((m) => !there.has(salts(m.name)));
  return meds.length ? { dx: best.dx, n: best.n, meds, set: best.s.name } : null;
}

const KEY = "parcha.pad.v1";
export function loadProfile(): Profile {
  try { const s = localStorage.getItem(KEY); if (s) return { ...newProfile(), ...JSON.parse(s) }; } catch {}
  return newProfile();
}
export function saveProfile(p: Profile) { try { localStorage.setItem(KEY, JSON.stringify(p)); } catch {} }
