import { allergyTargets, clean, distance, findMedicine, groupsOf, MEDICINES, nearestMedicine, strengthUnit } from "./medicines";
import { KINDS, plausible, readingAgrees, READINGS, spokenBp, tidyReading, unitOf, type Reading, type ReadingKind } from "./readings";
import { frequencyAgrees, isNumberWord, normaliseFrequency, numberAgrees, numbersIn, type Agreement } from "./numbers";

/** heard = from the conversation. doctor = the doctor said, typed or tapped it. paper = picked from an old report or prescription. */
export type Src = "heard" | "doctor" | "paper";
export type Line = { id: string; text: string; quote: string; src: Src; by?: string };
export type Field = { v: string; src: Src; quote: string; unsure?: boolean };
export type Med = {
  id: string;
  name: string;
  src: Src;
  quote: string;
  status: "new" | "current" | "stop";
  strength?: Field;
  frequency?: Field;
  duration?: Field;
  timing?: Field;
  was?: string;
  /** other medicines this could have been, for the doctor to settle */
  maybe?: string[];
  okd?: string[];
  /** the doctor chose this status, so a fresh pass must not change it */
  settled?: boolean;
};
export type Section = "complaints" | "history" | "reports" | "exam" | "diagnosis" | "tests" | "advice" | "followUp";
export const SECTIONS: Section[] = ["complaints", "history", "reports", "exam", "diagnosis", "tests", "advice", "followUp"];
export type Aside = { id: string; text: string; quote: string; why: "not placed" | "no source" | "allergy word" | "guess" | "missed" | "denied"; topic?: Section };
export type Note = {
  allergy: { status: "not heard" | "stated" | "none"; items: Line[]; src: Src };
  sections: Record<Section, Line[]>;
  readings: Reading[];
  meds: Med[];
  asides: Aside[];
};

export const emptyNote = (): Note => ({
  allergy: { status: "not heard", items: [], src: "heard" },
  sections: { complaints: [], history: [], reports: [], exam: [], diagnosis: [], tests: [], advice: [], followUp: [] },
  readings: [],
  meds: [],
  asides: [],
});

// ---------- tracing ----------

const close = (a: string, b: string) => distance(a, b) <= (a.length > 5 ? 2 : 1);
/** A small filler word may slip. A number, a medicine or any longer word that was not said may not. */
const slip = (w: string, near: string[]) => !isNumberWord(w) && !findMedicine(w) && (w.length <= 3 || near.some((x) => close(w, x)));

/** The quote must really be in the source. Small spelling slips pass; a changed number, medicine or "no" does not. */
export function isTraced(quote: string, source: string): boolean {
  const q = clean(quote).split(" ").filter(Boolean);
  if (!q.length) return false;
  const s = clean(source);
  if (` ${s} `.includes(` ${q.join(" ")} `)) return true;
  if (q.length < 3) return false;
  const words = s.split(" ");
  const span = q.length + 3;
  for (let i = 0; i < words.length; i++) {
    let at = i;
    const hits: number[] = [];
    const missed: string[] = [];
    for (const w of q) {
      const k = words.indexOf(w, at);
      if (k >= 0 && k < i + span) { hits.push(k); at = k + 1; } else missed.push(w);
    }
    if (hits[0] !== i || hits.length / q.length < 0.8) continue;
    const from = i, to = hits[hits.length - 1] + 1;
    const end = missed.includes(q[q.length - 1]) ? to + 1 : to;
    const near = words.slice(Math.max(0, from - 1), to + 1);
    if (missed.every((w) => slip(w, near)) && NEGATIVE.test(q.join(" ")) === NEGATIVE.test(words.slice(from, end).join(" "))) return true;
  }
  return false;
}

const NEGATIVE = /\b(no|not|never|without|denies|nahi|nahin|nai|na|mat|bina|nil)\b|नहीं|नही|ना(?![\p{L}\p{M}])|बिना|मत/iu;

const SYMPTOMS: [RegExp, string][] = [
  [/fever|febrile/i, "bukhar|bukhaar|fever|बुखार"], [/cough/i, "khansi|khaansi|cough|खांसी|खाँसी"], [/vomit/i, "ulti|ultiyan|vomiting|vomit|उल्टी"],
  [/loose|diarr/i, "dast|loose motions?|दस्त"], [/blood|bleed/i, "khoon|blood|bleeding|खून"], [/pain|ache/i, "dard|pain|दर्द"], [/swell/i, "sujan|soojan|swelling|सूजन"],
  [/burn/i, "jalan|burning|जलन"], [/gidd|dizz|vertigo/i, "chakkar|dizziness|चक्कर"], [/itch/i, "khujli|itching|खुजली"], [/cold|runny/i, "zukaa?m|jukaa?m|cold|जुकाम"],
];
const SAYS_LESS = /\b(no|not|never|without|denies|nil|absent|cannot|better|settled|resolved|gone|subsided|stopped|less|reduced|improv\w*|relie\w*)\b/i;
const pieces = (t: string) => t.split(/[\n.?!।,]+/).map(clean).filter(Boolean);

/**
 * "Bukhar nahi hai" must never become "Fever". "Bukhar nahi utar raha" must stay one.
 * The words just after the quote are read too, in case the quote stops short of the "nahi".
 */
function denied(text: string, quote: string, source: string): boolean {
  if (SAYS_LESS.test(text)) return false;
  const q = clean(quote);
  const home = pieces(source).map((p) => ` ${p} `).find((p) => p.includes(` ${q} `));
  const said = home ? home.slice(home.indexOf(` ${q} `)).trim().split(" ").slice(0, q.split(" ").length + 3).join(" ") : pieces(quote).join(" | ");
  return SYMPTOMS.some(([en, hi]) => {
    if (!en.test(text)) return false;
    const count = (re: string) => [...` ${said} `.matchAll(new RegExp(re, "giu"))].length;
    const no = count(`(?<= )(?:${hi}) (?:(?:to|toh|bhi|bilkul) )*(?:nahi|nahin|nai|नहीं|नही)(?= (?:$|\\||(?:hai|hain|hua|hui|hue|tha|thi|aaya|aayi|aya|ayi|aata|aati|h|है|हैं|था|थी|हुआ|हुई|आया|आई) ))`)
      + count(`(?<= )(?:no|without|denies) (?:${hi})(?= )`);
    return no > 0 && no >= count(`(?<= )(?:${hi})(?= )`);
  });
}

const REACTION = /\b(rash(es)?|hives|daa?ne|chakatt?e|soo?j\w*|suj\w*|swell\w*|swollen|saans|breath\w*|khujli|itch\w*|reaction|allerg\w*|alerg\w*)\b|रैश|दाने|चकत्त|सूज|सांस|साँस|खुजली|रिएक्शन|एलर्जी/iu;
/** "Mox li thi toh rash ho gaya": a medicine or its family, and what it did, in the patient's own words. */
const toldReaction = (l: Pick<Line, "text" | "quote">) => {
  const t = allergyTargets(`${l.text} ${l.quote}`);
  return (t.salts.length > 0 || t.groups.length > 0) && REACTION.test(l.quote) && !NEGATIVE.test(l.quote);
};

/** Every listed medicine named in the words. */
function namedIn(words: string) {
  const w = clean(words).split(" ");
  const out: NonNullable<ReturnType<typeof findMedicine>>[] = [];
  for (let i = 0; i < w.length; i++)
    for (let n = 3; n >= 1; n--) {
      const m = i + n <= w.length && !isNumberWord(w[i]) && !isNumberWord(w[i + n - 1]) ? findMedicine(w.slice(i, i + n).join(" ")) : null;
      if (m && !EVERYDAY.has(clean(m.brand))) { out.push(m); i += n - 1; break; }
    }
  return out;
}

// ---------- raw model output ----------

export type RawLine = { text: string; quote: string; by?: string; basis?: "said" | "inferred" };
export type RawReading = { kind: ReadingKind; value: string; context: string | null; quote: string; when: "today_here" | "elsewhere" };
export type RawMed = {
  target_id?: string | null;
  name: string;
  quote: string;
  by?: string;
  status: "new" | "current" | "stop";
  strength: string | null; strength_quote: string | null;
  frequency: string | null; frequency_quote: string | null;
  duration: string | null; duration_quote: string | null;
  timing: string | null; timing_quote: string | null;
  replaced: string | null;
  could_be?: string[];
};
export type RawNote = {
  allergy_status: "not_heard" | "stated" | "none";
  allergies: RawLine[];
  complaints: RawLine[]; history: RawLine[]; exam: RawLine[]; diagnosis: RawLine[];
  tests: RawLine[]; advice: RawLine[]; follow_up: RawLine[];
  medicines: RawMed[];
  readings?: RawReading[];
  not_placed: RawLine[];
  remove_ids?: string[];
  set_names?: string[];
};

const idOf = (kind: string, text: string) => `${kind}:${clean(text).replace(/ /g, "_")}`;
export const medKey = (name: string) => {
  const m = findMedicine(name);
  return m ? clean(m.brand) : clean(name).replace(/\b\d+(\.\d+)?\s*(mg|ml|mcg)?\b/g, "").trim() || clean(name);
};

export const medId = (name: string) => idOf("med", medKey(tidyName(name)));

/**
 * Turns the model's answer into a note, trusting none of it.
 * A line with no real source leaves the note. A dose that disagrees with its words becomes a blank.
 */
export function buildNote(raw: RawNote, source: string, src: Src): Note {
  const note = emptyNote();
  const aside = (text: string, quote: string, why: Aside["why"], topic?: Section) => {
    const id = idOf("aside", text + quote);
    if (text && !note.asides.some((a) => a.id === id)) note.asides.push({ id, text, quote, why, ...(topic ? { topic } : {}) });
  };

  const lines = (kind: Section, list: RawLine[]) => {
    for (const l of list ?? []) {
      const text = l.text?.trim();
      if (!text) continue;
      const flipped = /^(no|denies|without|not)\b/i.test(text) && !NEGATIVE.test(l.quote);
      if (!isTraced(l.quote, source) || flipped) { aside(text, l.quote, "no source"); continue; }
      if (denied(text, l.quote, source)) { aside(text, l.quote, "denied", kind); continue; }
      // A diagnosis or a finding is the doctor's to state. A patient's own theory is not one.
      const theory = (kind === "diagnosis" || kind === "exam") && (l.by === "patient" || l.by === "relative");
      if (l.basis === "inferred" || theory) { aside(text, l.quote, "guess", kind); continue; }
      const id = idOf(kind, text);
      if (!note.sections[kind].some((x) => x.id === id)) note.sections[kind].push({ id, text, quote: l.quote, src, by: l.by });
    }
  };
  lines("complaints", raw.complaints);
  lines("history", raw.history);
  lines("exam", raw.exam);
  lines("diagnosis", raw.diagnosis);
  // "Fever for three days" is what the patient came with. Repeating it does not make it the diagnosis.
  const came = new Set(note.sections.complaints.map((l) => clean(l.text)));
  note.sections.diagnosis = note.sections.diagnosis.filter((l) => !came.has(clean(l.text)));
  lines("tests", raw.tests);
  lines("advice", raw.advice);
  // "CBC karwa lo" is a test. It must not print a second time as advice. Advice that says more, "bring the report", stays.
  const ordered = new Set(note.sections.tests.flatMap((t) => clean(t.text).split(" ")));
  note.sections.advice = note.sections.advice.filter((l) => { const w = clean(l.text).split(" ").filter((x) => !ORDERING.has(x)); return !w.length || !ordered.size || !w.every((x) => ordered.has(x)); });
  lines("followUp", (raw.follow_up ?? []).slice(-1));

  const allergies = (raw.allergies ?? []).filter((a) => {
    const ok = isTraced(a.quote, source);
    if (!ok && a.text) aside(`Allergy: ${a.text}`, a.quote, "no source");
    return ok;
  });
  if (raw.allergy_status === "stated" && allergies.length)
    note.allergy = { status: "stated", src, items: allergies.map((a) => ({ id: idOf("allergy", a.text), text: a.text, quote: a.quote, src })) };
  else if (raw.allergy_status === "none" && allergies.length && NEGATIVE.test(allergies[0].quote))
    note.allergy = { status: "none", src, items: [{ id: "allergy:none", text: "None known", quote: allergies[0].quote, src }] };

  for (const m of raw.medicines ?? []) {
    if (!m.name?.trim()) continue;
    if (!isTraced(m.quote, source)) { aside(`Medicine: ${m.name}`, m.quote, "no source"); continue; }
    if (m.status === "new" && (m.by === "patient" || m.by === "relative")) { aside(`${m.name}, named by the patient`, m.quote, "guess"); continue; }
    const field = (v: string | null, q: string | null, agrees?: (v: string, q: string) => Agreement): Field | undefined => {
      if (!v?.trim() || !q || !isTraced(q, source)) return undefined;
      const a = agrees ? agrees(v, q) : "ok";
      return a === "mismatch" ? undefined : { v: v.trim(), src, quote: q, ...(a === "unsure" ? { unsure: true } : {}) };
    };
    const freq = m.frequency ? normaliseFrequency(m.frequency) : null;
    const name = tidyName(m.name);
    // The words name one listed medicine and the answer names another. The doctor settles it.
    const known = findMedicine(name), named = known ? namedIn(m.quote) : [];
    const other = named.some((x) => x.salts.join() === known!.salts.join()) ? [] : named.map((x) => x.brand);
    const med: Med = {
      id: idOf("med", medKey(name)), name, src, quote: m.quote, status: m.status,
      strength: field(withUnit(name, m.strength, m.strength_quote), m.strength_quote, numberAgrees),
      frequency: field(freq, m.frequency_quote, frequencyAgrees),
      duration: field(m.duration, m.duration_quote, numberAgrees),
      timing: field(m.timing, m.timing_quote),
      was: m.replaced?.trim() || undefined,
      maybe: [...new Set([...(m.could_be ?? []), ...other])].filter((x) => findMedicine(x) && medKey(x) !== medKey(name)).slice(0, 2),
    };
    const same = note.meds.findIndex((x) => x.id === med.id);
    if (same < 0) note.meds.push(med);
    else if (med.status !== "current") note.meds[same] = { ...note.meds[same], ...strip(med) };
  }
  for (const r of raw.readings ?? []) {
    if (!KINDS.includes(r.kind) || !r.value?.trim()) continue;
    const { label } = READINGS[r.kind];
    const value = tidyReading(r.kind, r.value);
    if (!isTraced(r.quote, source) || !readingAgrees(value, r.quote)) { aside(`${label} ${value}`, r.quote, "no source"); continue; }
    const context = r.kind === "sugar" ? r.context?.trim() || undefined : undefined;
    if (r.when === "elsewhere") {
      const text = `${label} ${value} at home or earlier${context ? `, ${context}` : ""}`;
      note.sections.history.push({ id: idOf("history", text), text, quote: r.quote, src, by: "patient" });
      continue;
    }
    const read: Reading = { kind: r.kind, value, context, src: src === "paper" ? "doctor" : src, quote: r.quote, ...(plausible(r.kind, value) ? {} : { unsure: true }) };
    note.readings = [...note.readings.filter((x) => x.kind !== r.kind), read];
  }
  for (const l of raw.not_placed ?? []) if (isTraced(l.quote, source)) aside(l.text, l.quote, "not placed");

  // Safety net that does not depend on the model: an allergy word was said, but the note has no allergy.
  if (note.allergy.status === "not heard") {
    const hit = source.split(/[\n.?!।]+/).find((s) => /allerg|alergi|एलर्जी|ऐलर्जी|\breaction\b|रिएक्शन/i.test(s))
      ?? source.split(/[\n.?!।]+/).find((s) => { const at = s.search(/\b(rash|daa?ne|hives|chakatt?e)\b|रैश|दाने|चकत्त/iu); return at > 0 && !NEGATIVE.test(s) && namedIn(s.slice(0, at)).length > 0; });
    if (hit) aside("Allergy was mentioned", hit.trim(), "allergy word");
  }
  // The same idea for medicines and blood pressure: said aloud, found by code, missing from the note.
  const onNote = clean([...note.meds.map((m) => m.name), ...note.allergy.items.map((a) => `${a.text} ${a.quote}`), ...note.asides.map((a) => `${a.text} ${a.quote}`),
    ...Object.values(note.sections).flat().map((l) => `${l.text} ${l.quote}`), ...note.meds.map((m) => m.was ?? "")].join(" "));
  const said = ` ${clean(source)} `;
  for (const m of MEDICINES) {
    const b = clean(m.brand);
    if (b.length > 4 && !EVERYDAY.has(b) && said.includes(` ${b} `) && !` ${onNote} `.includes(` ${b} `)) aside(`${m.brand} was mentioned`, sentenceWith(source, b), "missed");
  }
  const bp = spokenBp(source);
  if (bp && !note.readings.some((r) => r.kind === "bp") && !/\bbp\b/.test(onNote)) aside("A BP was mentioned", bp, "missed");
  return note;
}

/** Words that only say "have this test done". */
const ORDERING = new Set("get do done test tests advised order ordered a the for".split(" "));
/** Brand names that are also everyday words. */
const EVERYDAY = new Set(["pause", "candid", "digene"]);
const sentenceWith = (source: string, word: string) => source.split(/[\n.?!।]+/).find((s) => ` ${clean(s)} `.includes(` ${word} `))?.trim() ?? "";

const strip = <T extends object>(o: T) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as T;

/** "Thyronorm 50" is micrograms. When no unit was said, "mg" is only the model's habit, so the medicine's own unit is used. */
const withUnit = (name: string, v: string | null, quote: string | null) =>
  v && !/\d\s*mg\b|\bmilli/i.test(quote ?? "") ? v.replace(/^(\s*\d+(?:\.\d+)?)\s*mg\s*$/i, `$1 ${strengthUnit(name)}`) : v;

/** Keeps the strength out of the name, so that it can be checked and left blank on its own. */
function tidyName(n: string) {
  const m = findMedicine(n);
  if (m) return m.brand;
  return n.replace(/\b\d+(\.\d+)?\s*(mg|mcg|ml|gm|g)\b/gi, "").replace(/\s+/g, " ").trim();
}

// ---------- merging ----------

/** What the doctor took off or rewrote is remembered by its words, because the next pass may phrase it differently. */
export const struck = (k: Section, l: Line) => JSON.stringify([k, l.text, l.quote]);
const SMALL = new Set("for since from the and with of in on at to day days week weeks month months year years hour hours times time ago last x no not without denies".split(" "));
const gist = (t: string) => [...new Set(clean(t).split(" ").filter((w) => w.length > 1 && !SMALL.has(w) && !/\d/.test(w)).map((w) => w.slice(0, 4)))];
function sameFact(aText: string, aQuote: string, b: Line): boolean {
  const no = /^(no|not|without|denies)\b/i;
  if (no.test(aText) !== no.test(b.text)) return false;
  const [q, r] = [clean(aQuote).split(" "), clean(b.quote).split(" ")].sort((x, y) => x.length - y.length);
  if (!q[0] || q.filter((w) => r.includes(w)).length / q.length < 0.6) return false;
  const [s, t] = [gist(aText), gist(b.text)].sort((x, y) => x.length - y.length);
  return s.length > 0 && s.every((w) => t.includes(w));
}

/** A fresh pass over the conversation never overwrites what the doctor entered or removed. */
export function mergeHeard(prev: Note, fresh: Note, removed: Set<string>): Note {
  const out = emptyNote();
  const gone = [...removed].filter((r) => r.startsWith("[")).map((r) => JSON.parse(r) as [Section, string, string]);
  for (const k of SECTIONS) {
    const mine = prev.sections[k].filter((l) => l.src !== "heard");
    const settled = (k === "diagnosis" || k === "followUp") && mine.length > 0;
    out.sections[k] = settled ? mine : [
      ...fresh.sections[k].filter((l) => !removed.has(l.id) && !gone.some(([s, t, q]) => s === k && sameFact(t, q, l)) && !mine.some((m) => m.id === l.id)), ...mine,
    ];
  }
  const typed = prev.readings.filter((r) => r.src === "doctor");
  out.readings = [...typed, ...fresh.readings.filter((r) => !typed.some((t) => t.kind === r.kind) && !removed.has(`reading:${r.kind}`))];
  out.allergy = prev.allergy.src === "doctor" ? prev.allergy : fresh.allergy;
  const before = new Map(prev.meds.map((m) => [m.id, m]));
  out.meds = fresh.meds.filter((m) => !removed.has(m.id)).map((m) => {
    const old = before.get(m.id);
    if (!old) return m;
    if (old.src !== "heard") return { ...old, status: old.settled ? old.status : m.status === "new" ? "new" : old.status, frequency: old.frequency ?? m.frequency, strength: old.strength ?? m.strength };
    const keep: Partial<Med> = { okd: old.okd, ...(old.settled ? { status: old.status, settled: true } : {}) };
    for (const f of ["strength", "frequency", "duration", "timing"] as const) if (old[f]?.src === "doctor") keep[f] = old[f];
    return { ...m, ...strip(keep) };
  });
  for (const m of prev.meds)
    if (!out.meds.some((x) => x.id === m.id) && (m.src !== "heard" || m.settled || [m.strength, m.frequency, m.duration, m.timing].some((f) => f?.src === "doctor")))
      out.meds.push(m);
  out.asides = fresh.asides.filter((a) => !removed.has(a.id) && !(a.why === "allergy word" && out.allergy.status !== "not heard"));
  return out;
}

/** One agent did not answer. Its part of the sheet stays as it was, and the others still move. */
export type AgentName = "story" | "desk" | "plan";
const PART: Record<AgentName, Section[]> = { story: ["complaints", "history"], desk: ["exam", "tests"], plan: ["diagnosis", "advice", "followUp"] };
export function keepParts(prev: Note, fresh: Note, silent: AgentName[]): Note {
  const out: Note = structuredClone(fresh);
  for (const a of silent) {
    for (const k of PART[a]) out.sections[k] = prev.sections[k].filter((l) => l.src === "heard");
    if (a === "story" && prev.allergy.src === "heard") out.allergy = prev.allergy;
    if (a === "desk") out.readings = prev.readings.filter((r) => r.src === "heard");
    if (a === "plan") out.meds = prev.meds.filter((m) => m.src === "heard");
  }
  return out;
}

/** The doctor's own line wins over anything heard earlier. */
export function applyLine(note: Note, line: Note, targets: Record<string, string>, removeIds: string[]): Note {
  const out: Note = structuredClone(note);
  const gone = new Set(removeIds);
  for (const k of SECTIONS) {
    out.sections[k] = out.sections[k].filter((l) => !gone.has(l.id));
    const add = line.sections[k];
    if (!add.length) continue;
    if (k === "diagnosis" || k === "followUp") out.sections[k] = add;
    else out.sections[k].push(...add.filter((l) => !out.sections[k].some((x) => x.id === l.id)));
  }
  if (line.allergy.status !== "not heard") {
    const old = out.allergy.status === "stated" && line.allergy.status === "stated" ? out.allergy.items : [];
    out.allergy = { ...line.allergy, items: [...old, ...line.allergy.items.filter((i) => !old.some((o) => o.id === i.id))] };
  }
  out.meds = out.meds.filter((m) => !gone.has(m.id));
  out.readings = [...out.readings.filter((r) => !line.readings.some((x) => x.kind === r.kind)), ...line.readings];
  for (const m of line.meds) {
    const id = targets[m.id] ?? m.id;
    const i = out.meds.findIndex((x) => x.id === id || x.id === m.id);
    if (m.status === "stop") {
      if (i >= 0 && out.meds[i].status === "new") out.meds.splice(i, 1);
      else if (i >= 0) out.meds[i] = { ...out.meds[i], status: "stop", settled: true };
      else out.meds.push(m);
    } else if (i >= 0) {
      const { id: _i, name, src: _s, quote: _q, status, ...fields } = m;
      const renamed = targets[m.id] && medKey(name) !== medKey(out.meds[i].name);
      out.meds[i] = renamed ? { ...m, was: out.meds[i].name } : { ...out.meds[i], ...strip(fields), status: status === "new" ? "new" : out.meds[i].status };
    } else out.meds.push(m);
  }
  out.asides = [...out.asides.filter((a) => !(a.why === "allergy word" && out.allergy.status !== "not heard")), ...line.asides];
  return out;
}

// ---------- blanks and checks ----------

export type Blank = { key: string; label: string; med?: string };

export function blanksIn(note: Note): Blank[] {
  const out: Blank[] = [];
  if (note.allergy.status === "not heard") out.push({ key: "allergy", label: "Allergy" });
  if (!note.sections.diagnosis.length) out.push({ key: "diagnosis", label: "Diagnosis" });
  const fresh = note.meds.filter((m) => m.status === "new");
  if (!fresh.length) out.push({ key: "medicines", label: "Medicines" });
  for (const m of fresh) {
    const known = findMedicine(m.name);
    if (!m.strength && (!known || known.strengths.length)) out.push({ key: `${m.id}/strength`, label: `${m.name} strength`, med: m.id });
    if (!m.frequency) out.push({ key: `${m.id}/frequency`, label: `${m.name} times a day`, med: m.id });
    if (!m.duration && m.frequency?.v !== "SOS") out.push({ key: `${m.id}/duration`, label: `${m.name} how long`, med: m.id });
  }
  if (!note.sections.followUp.length) out.push({ key: "followUp", label: "Follow-up" });
  return out;
}

/** A strength this brand is not listed in, such as Dolo 600. Speech may have lost or joined a number. Returns the listed ones. */
export function oddStrength(m: Med): string[] | null {
  const listed = findMedicine(m.name)?.strengths ?? [];
  const v = m.strength?.v ?? "";
  if (!listed.length || /\bml\b/i.test(v)) return null;
  const grams = /\d\s*(g|gm|grams?)\b/i.test(v);
  const said = [...v.matchAll(/\d+(?:\.\d+)?/g)].map((x) => +x[0] * (grams || /\d\s*k\b/i.test(v) ? 1000 : 1));
  if (!said.length) return null;
  const real = listed.flatMap((s) => [...s.matchAll(/\d+(?:\.\d+)?/g)].map((x) => +x[0]));
  return [...said, said.reduce((a, b) => a + b, 0)].some((n) => real.includes(n)) ? null : listed;
}

export type Check = { key: string; level: "stop" | "look"; title: string; detail: string; meds: string[] };

/** Plain code, no model. States what the medicines contain and never proposes a drug or a dose. */
export function checksFor(note: Note): Check[] {
  const out: Check[] = [];
  const active = note.meds.filter((m) => m.status !== "stop").map((m) => ({ m, known: findMedicine(m.name) }));
  const ok = (key: string, ids: string[]) => note.meds.some((m) => ids.includes(m.id) && m.okd?.includes(key));
  const push = (c: Check) => { if (!ok(c.key, c.meds) && !out.some((x) => x.key === c.key)) out.push(c); };

  if (note.allergy.status === "stated")
    for (const a of note.allergy.items) {
      const t = allergyTargets(`${a.text} ${a.quote}`);
      for (const { m, known } of active) {
        if (!known) continue;
        const salt = known.salts.find((s) => t.salts.includes(s));
        const group = groupsOf(known.salts).find((g) => t.groups.includes(g));
        if (salt || group)
          push({ key: `allergy/${a.id}/${m.id}`, level: "stop", meds: [m.id], title: `${m.name} and the ${a.text.replace(/\s*\(.*\)/, "")} allergy`,
            detail: `${m.name} contains ${known.salts.join(" + ")}${group ? `, from the ${group} family` : ""}. The patient's allergy is on this note.` });
        else if (t.groups.includes("penicillin") && groupsOf(known.salts).includes("cephalosporin"))
          push({ key: `related/${a.id}/${m.id}`, level: "look", meds: [m.id], title: `${m.name} is related to penicillin`,
            detail: `${m.name} contains ${known.salts.join(" + ")}, a cephalosporin. A penicillin allergy is on this note.` });
      }
    }

  // Skipping the question is fine. Printing one of two possible medicines as if it were settled is not.
  for (const { m } of active)
    if (m.maybe?.length && m.status === "new")
      push({ key: `which/${m.id}`, level: "stop", meds: [m.id], title: `${[m.name, ...m.maybe].join(" or ")}?`, detail: `What was heard fits ${m.maybe.length > 1 ? "more than one" : "both"}: “${m.quote}”.` });

  // A misheard strength holds the print. One the doctor wrote is only pointed out.
  for (const { m } of active) {
    const listed = m.status === "new" ? oddStrength(m) : null;
    if (listed)
      push({ key: `strength/${m.id}/${m.strength!.v}`, level: m.strength!.src === "heard" ? "stop" : "look", meds: [m.id], title: `${m.name} ${m.strength!.v}?`,
        detail: `Our list has ${m.name} as ${listed.join(", ")}.${m.strength!.quote ? ` Heard: “${m.strength!.quote}”.` : ""}` });
  }

  for (let i = 0; i < active.length; i++)
    for (let j = i + 1; j < active.length; j++) {
      const a = active[i], b = active[j];
      if (!a.known || !b.known || (a.m.status === "current" && b.m.status === "current")) continue;
      const shared = a.known.salts.filter((s) => b.known!.salts.includes(s));
      if (shared.length)
        push({ key: `same/${[a.m.id, b.m.id].sort().join("/")}`, level: "stop", meds: [a.m.id, b.m.id],
          title: `${shared.join(" and ")} twice`, detail: `${a.m.name} and ${b.m.name} both contain ${shared.join(" and ")}.` });
    }

  for (const { m, known } of active)
    if (!known) {
      const near = nearestMedicine(m.name);
      push({ key: `unknown/${m.id}`, level: "look", meds: [m.id], title: `${m.name} was not checked`,
        detail: `It is not in our medicine list${near ? `. Did you mean ${near}?` : ", so allergy and same-ingredient checks skipped it."}` });
    }
  return out;
}

const CHECKED = ["complaints", "history", "exam", "diagnosis"] as const;
/** Lines that must be exactly what was said. They go through a second, separate check when the talk ends. */
export function claimsOf(note: Note): { id: string; claim: string; quote: string }[] {
  return [
    ...CHECKED.flatMap((k) => note.sections[k].map((l) => ({ id: l.id, claim: `${k === "diagnosis" ? "diagnosis made by the doctor" : k}: ${l.text}`, quote: l.quote }))),
    ...note.allergy.items.filter((i) => note.allergy.status === "stated").map((l) => ({ id: l.id, claim: `allergic to, or had a reaction to: ${l.text}`, quote: l.quote })),
    ...note.meds.filter((m) => m.status === "new").map((m) => ({ id: m.id, claim: `the doctor is prescribing now: ${m.name}`, quote: m.quote })),
  ];
}
export function dropClaims(note: Note, ids: Set<string>): Note {
  const out: Note = structuredClone(note);
  const off = (id: string, text: string, quote: string, topic?: Section) => { if (!ids.has(id)) return true; out.asides.push({ id: `aside:${id}`, text, quote, why: "guess", topic }); return false; };
  for (const k of CHECKED) out.sections[k] = out.sections[k].filter((l) => off(l.id, l.text, l.quote, k));
  // A reaction told in plain words stays, whatever the second reader thinks. Any other allergy it doubts goes to the doctor, not out of sight.
  out.allergy.items = out.allergy.items.filter((l) => {
    if (!ids.has(l.id) || toldReaction(l)) return true;
    out.asides.push({ id: `aside:${l.id}`, text: `Allergy: ${l.text}`, quote: l.quote, why: "allergy word" });
    return false;
  });
  if (out.allergy.status === "stated" && !out.allergy.items.length) out.allergy.status = "not heard";
  out.meds = out.meds.filter((m) => m.status !== "new" || off(m.id, m.name, m.quote));
  return out;
}
export const nothingSaid = (n: Note) => !SECTIONS.some((k) => n.sections[k].length) && !n.meds.length && !n.readings.length && n.allergy.status === "not heard" && !n.asides.length;
export const readingText = (r: Reading) => `${READINGS[r.kind].label} ${r.value} ${unitOf(r)}${r.context ? `, ${r.context}` : ""}`;

export const doctorField = (v: string): Field => ({ v, src: "doctor", quote: "" });
export const doctorLine = (kind: Section, text: string): Line => ({ id: idOf(kind, text), text, quote: "", src: "doctor" });
export const doctorMed = (name: string, f: Partial<Record<"strength" | "frequency" | "duration" | "timing", string>> = {}): Med => ({
  id: idOf("med", medKey(name)), name: tidyName(name), src: "doctor", quote: "", status: "new",
  ...Object.fromEntries((["strength", "frequency", "duration", "timing"] as const).filter((k) => f[k]).map((k) => [k, doctorField(f[k]!)])),
});

/** "dolo 650 tds 3 days" typed by the doctor, read without any network call. */
export function parseTypedMedicine(text: string): Med | null {
  let rest = ` ${text.trim()} `;
  const take = (re: RegExp) => { const m = rest.match(re); if (m) rest = rest.replace(m[0], " "); return m; };
  const N = "(\\d+|ek|do|teen|tin|chaa?r|paanch|panch|saat|das|dus|pandrah|one|two|three|four|five|seven|ten)";
  const pat = take(/\b\d-\d-\d(?:-\d)?\b/)
    ?? take(new RegExp(`\\b(?:haft[ae]|mah[ie]+n[ae]) (?:mein|me) ${N} baa?r\\b|\\b(?:once|twice|${N} times) (?:a|in a|every) (?:week|month)\\b|\\b(?:weekly|monthly|alternate days?|ek din chh?od ?kar)\\b`, "i"))
    ?? take(new RegExp(`\\b(?:(?<!\\b\\d{1,2} )(?:din|roz) (?:(?:mein|me) )?)?${N} ?(?:baa?r|times?)(?: (?:a day|daily|roz|din mein))?\\b`, "i"))
    ?? take(/\b(once|twice|thrice)(?: (?:a day|daily))?\b/i) ?? take(/\b(od|bd|bid|tds|tid|qid|hs|sos)\b/i)
    ?? take(/\b(subah (?:aur )?shaa?m|raat ko|at night|subah)\b/i);
  const dur = take(new RegExp(`\\b(?:for |x ?|× ?)?${N}\\s*(days?|din|d|weeks?|haft[ae]|months?|mah[ie]+n[ae])\\b`, "i"));
  const long = dur && [...numbersIn(dur[1])][0];
  const timing = take(/\b(before food|after food|empty stomach|khali pet|khane ke baad|khane se pehle)\b/i);
  const name = rest.replace(/\s+/g, " ").trim().replace(/ (?:mein|me|tak|ke liye|for|roz)$/i, "");
  const full = findMedicine(name);
  const strength = /\d/.test(full?.brand ?? "") ? null : name.match(/(\d+(?:\.\d+)?)\s*(mg|mcg|ml|k)?\s*$/i);
  const bare = strength ? name.slice(0, strength.index).trim() : name;
  if (!clean(bare)) return null;
  const unit = dur && (/w|haft/i.test(dur[2]) ? "week" : /m/i.test(dur[2]) ? "month" : "day");
  return doctorMed(findMedicine(bare)?.brand ?? bare.replace(/^./, (c) => c.toUpperCase()), {
    strength: strength ? `${strength[1]} ${strength[2]?.toLowerCase() ?? strengthUnit(bare)}` : undefined,
    frequency: pat ? normaliseFrequency(pat[0]) : undefined,
    duration: dur ? `${long} ${unit}${long === 1 ? "" : "s"}` : undefined,
    timing: timing?.[0]?.toLowerCase().replace("khali pet", "empty stomach").replace("khane ke baad", "after food").replace("khane se pehle", "before food"),
  });
}
