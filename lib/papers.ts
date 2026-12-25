import { clean, findMedicine } from "./medicines";
import { normaliseFrequency } from "./numbers";
import { medKey } from "./note";

/** What a patient brings along: a lab report, an old prescription, or the strip itself. */
export type LabRow = { id: string; test: string; value: string; unit: string; range: string; side: "above" | "below" | null; unsure: boolean };
export type PaperMed = { id: string; name: string; strength: string; frequency: string; duration: string; unsure: boolean };
export type Paper = {
  id: string; kind: "report" | "prescription" | "strip" | "other"; date: string; person: string; from: string;
  labs: LabRow[]; meds: PaperMed[]; notes: string[];
};
export type RawPaper = {
  kind: Paper["kind"]; date: string | null; person: string | null; from: string | null;
  labs: { test: string; value: string; unit: string | null; range: string | null; clear: boolean }[];
  medicines: { name: string; strength: string | null; frequency: string | null; duration: string | null; clear: boolean }[];
  notes: { text: string; clear: boolean }[];
};

const ALIAS: [RegExp, string][] = [
  [/hba1c|a1c|glycated|glycosylated/i, "hba1c"], [/fasting.*(sugar|glucose)|(sugar|glucose).*fasting|\bfbs\b|\bfpg\b/i, "fbs"],
  [/(post|pp).*(sugar|glucose)|\bppbs\b/i, "ppbs"], [/random.*(sugar|glucose)|\brbs\b/i, "rbs"], [/creatinine/i, "creatinine"],
  [/\btsh\b|thyroid/i, "tsh"], [/ha?emoglobin|\bhb\b/i, "hb"], [/\bcbc\b|complete blood|ha?emogram/i, "cbc"], [/\bldl\b/i, "ldl"],
  [/lipid/i, "lipid"], [/urine/i, "urine"], [/platelet/i, "platelet"], [/dengue|ns1/i, "dengue"], [/\blft\b|liver/i, "lft"], [/\bkft\b|\brft\b|kidney|renal/i, "kft"],
];
export const testKey = (t: string) => ALIAS.find(([re]) => re.test(t))?.[1] ?? clean(t);
const PANEL: Record<string, string[]> = { kft: ["creatinine"], cbc: ["hb", "platelet"], lipid: ["ldl"] };

/** Compared only with the range printed on that same report. */
export function sideOf(value: string, range: string): LabRow["side"] {
  const n = parseFloat(value.replace(/,/g, "").replace(/^[<>]\s*/, ""));
  if (!Number.isFinite(n)) return null;
  const r = range.replace(/,/g, "");
  const span = r.match(/(\d+(?:\.\d+)?)\s*(?:-|–|to)\s*(\d+(?:\.\d+)?)/i);
  if (span) return n < +span[1] ? "below" : n > +span[2] ? "above" : null;
  const top = r.match(/(?:<|≤|up ?to|less than|below)\s*=?\s*(\d+(?:\.\d+)?)/i);
  if (top) return n > +top[1] ? "above" : null;
  const low = r.match(/(?:>|≥|more than|above)\s*=?\s*(\d+(?:\.\d+)?)/i);
  return low && n < +low[1] ? "below" : null;
}

const same = (a?: string | null, b?: string | null) => clean(a ?? "").replace(/ /g, "") === clean(b ?? "").replace(/ /g, "");

/**
 * A photo cannot be checked against its words the way a conversation can, so it is read twice.
 * Anything the two readings disagree on, or that either found hard to read, is marked for the doctor.
 */
export function agree(a: RawPaper, b: RawPaper, id: string): Paper {
  const labs: LabRow[] = [];
  for (const x of [...a.labs, ...b.labs.filter((y) => !a.labs.some((z) => testKey(z.test) === testKey(y.test)))]) {
    if (!x.test?.trim() || !x.value?.trim()) continue;
    const p = a.labs.find((y) => same(y.test, x.test) || testKey(y.test) === testKey(x.test));
    const q = b.labs.find((y) => same(y.test, x.test)) ?? b.labs.find((y) => testKey(y.test) === testKey(x.test));
    const unsure = !p || !q || !p.clear || !q.clear || !same(p.value, q.value);
    const range = x.range ?? "";
    labs.push({ id: `${id}/lab/${clean(x.test)}`, test: x.test.trim(), value: x.value.trim(), unit: x.unit ?? "", range, side: unsure ? null : sideOf(x.value, range), unsure });
  }
  const meds: PaperMed[] = [];
  for (const x of [...a.medicines, ...b.medicines.filter((y) => !a.medicines.some((z) => medKey(z.name) === medKey(y.name)))]) {
    if (!x.name?.trim()) continue;
    const p = a.medicines.find((y) => medKey(y.name) === medKey(x.name));
    const q = b.medicines.find((y) => medKey(y.name) === medKey(x.name));
    const both = !!p && !!q && p.clear && q.clear;
    const pick = (f: "strength" | "frequency" | "duration") => (both && same(p[f], q[f]) ? (x[f] ?? "") : "");
    const m = findMedicine(x.name);
    meds.push({
      id: `${id}/med/${medKey(x.name)}`, name: m?.brand ?? x.name.trim(), strength: pick("strength"),
      frequency: pick("frequency") && normaliseFrequency(pick("frequency")), duration: pick("duration"), unsure: !both || !m,
    });
  }
  const uniq = <T extends { id: string }>(l: T[]) => l.filter((r, i) => l.findIndex((s) => s.id === r.id) === i);
  return {
    id, kind: a.kind, date: same(a.date, b.date) ? (a.date ?? "") : "", person: same(a.person, b.person) ? (a.person ?? "") : "", from: a.from ?? "",
    labs: uniq(labs), meds: uniq(meds), notes: a.notes.filter((n) => n.clear && b.notes.some((m) => same(m.text, n.text))).map((n) => n.text),
  };
}

/** The same test is already in the papers, so the doctor may not need it again. */
export function alreadyDone(order: string, papers: Paper[]): { row: LabRow; date: string } | null {
  const k = testKey(order);
  for (const p of papers) for (const row of p.labs) {
    const t = testKey(row.test);
    if (!row.unsure && (t === k || PANEL[k]?.includes(t))) return { row, date: p.date };
  }
  return null;
}

export const nameClash = (paper: string, patient: string) => {
  const words = (s: string) => clean(s).split(" ").filter((w) => w.length > 1 && !/^(mr|mrs|ms|dr|shri|smt|kumari)$/.test(w));
  const a = words(paper), b = words(patient);
  return a.length > 0 && b.length > 0 && !a.some((w) => b.includes(w));
};
