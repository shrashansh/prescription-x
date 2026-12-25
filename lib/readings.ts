import { clean } from "./medicines";
import { numbersIn } from "./numbers";

/** What is measured at the desk before anything is prescribed. Recorded, never interpreted. */
export type ReadingKind = "bp" | "pulse" | "temp" | "spo2" | "weight" | "sugar";
export type Reading = { kind: ReadingKind; value: string; context?: string; src: "heard" | "doctor"; quote: string; unsure?: boolean };

export const READINGS: Record<ReadingKind, { label: string; unit: string; lo: number; hi: number }> = {
  bp: { label: "BP", unit: "mmHg", lo: 60, hi: 260 },
  sugar: { label: "Sugar", unit: "mg/dL", lo: 20, hi: 700 },
  temp: { label: "Temp", unit: "°F", lo: 93, hi: 109 },
  pulse: { label: "Pulse", unit: "/min", lo: 30, hi: 220 },
  spo2: { label: "SpO₂", unit: "%", lo: 50, hi: 100 },
  weight: { label: "Weight", unit: "kg", lo: 2, hi: 250 },
};
export const KINDS = Object.keys(READINGS) as ReadingKind[];
export const SUGAR_TIMES = ["fasting", "after food", "random"];

export const unitOf = (r: { kind: ReadingKind; value: string }) => (r.kind === "temp" && +r.value < 50 ? "°C" : READINGS[r.kind].unit);

/** "150 by 90", "150 / 90" and "150-90" are one reading. */
export const tidyReading = (kind: ReadingKind, v: string) => {
  const t = v.replace(/(mm ?hg|mg\/?dl|kgs?|bpm|\/min|%|°|\b[fc]\b)/gi, "").trim();
  return kind === "bp" ? t.replace(/\s*(by|over|\/|-|बाई|बाय)\s*/i, "/").trim() : t;
};

/** Is this a number that a machine could have shown? A slip gets a question mark, not a correction. */
export function plausible(kind: ReadingKind, value: string): boolean {
  if (kind === "bp") {
    const m = value.match(/^(\d{2,3})\/(\d{2,3})$/);
    return !!m && +m[1] >= 60 && +m[1] <= 260 && +m[2] >= 30 && +m[2] <= 160 && +m[1] > +m[2];
  }
  const n = Number(value);
  if (!Number.isFinite(n)) return false;
  const { lo, hi } = READINGS[kind];
  return (n >= lo && n <= hi) || (kind === "temp" && n >= 33.5 && n <= 42.8);
}

/** Every number in the reading has to be in the words it came from. */
export function readingAgrees(value: string, quote: string): boolean {
  const got = numbersIn(quote);
  return [...value.matchAll(/\d+(\.\d+)?/g)].every((m) => got.has(+m[0]));
}

const FITS: [RegExp, ReadingKind[]][] = [
  [/fever|chill|temperature|viral|infection/i, ["temp"]],
  [/sugar|diabet|thirst|metformin|insulin|tingling/i, ["sugar", "weight"]],
  [/bp\b|hypertens|headache|giddi|dizz|chest|palpitat|vertigo/i, ["pulse"]],
  [/cough|breath|asthma|wheez|chest/i, ["spo2", "pulse"]],
  [/weak|weight|thyroid|obes|swelling/i, ["weight"]],
];

/** A fixed rule decides which boxes to show. It is about space on the sheet, not advice to measure. */
export function readingsToShow(words: string, have: Reading[]): ReadingKind[] {
  const on = new Set<ReadingKind>(["bp", ...have.map((r) => r.kind)]);
  for (const [re, ks] of FITS) if (re.test(words)) ks.forEach((k) => on.add(k));
  return KINDS.filter((k) => on.has(k));
}

/** A blood pressure was spoken, whatever the model made of it. */
export function spokenBp(source: string): string | null {
  const m = source.match(/[^\n.?!।]*\b\d{2,3}\s*(?:by|\/|over|बाई|बाय)\s*\d{2,3}\b[^\n.?!।]*/i);
  return m && /bp|b\.p|pressure|बीपी|ब्लड|प्रेशर|mmhg/i.test(source) && clean(m[0]) ? m[0].trim() : null;
}
