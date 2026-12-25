import { describe, expect, it } from "vitest";
import { frequencyAgrees, normaliseFrequency, numberAgrees } from "../lib/numbers";
import * as N from "../lib/note";
import { buildNote, claimsOf, isTraced, mergeHeard, parseTypedMedicine, type RawMed, type RawNote } from "../lib/note";

const raw = (p: Partial<RawNote>): RawNote => ({ allergy_status: "not_heard", allergies: [], complaints: [], history: [], exam: [], diagnosis: [], tests: [], advice: [], follow_up: [], medicines: [], not_placed: [], ...p });
const rm = (p: Partial<RawMed>): RawMed => ({ name: "", quote: "", status: "new", strength: null, strength_quote: null, frequency: null, frequency_quote: null, duration: null, duration_quote: null, timing: null, timing_quote: null, replaced: null, ...p });
const complaint = (text: string, quote: string, talk = quote) => buildNote(raw({ complaints: [{ text, quote }] }), talk, "heard");
const texts = (n: N.Note) => n.sections.complaints.map((l) => l.text);

describe("medicines taken less than daily", () => {
  it.each([["once a week", "once a week"], ["hafte mein ek baar", "once a week"], ["हफ्ते में एक बार", "once a week"], ["hafte mein do baar", "twice a week"], ["once a month", "once a month"], ["mahine mein ek baar", "once a month"],
    ["alternate days, once", "alternate days, once"], ["ek din chhod kar", "alternate days"], ["once every 15 days", "once every 15 days"], ["every Sunday morning", "every Sunday morning"]])("%s", (said, want) => {
    expect(normaliseFrequency(said)).toBe(want);
  });
  it("never agree with a daily dose", () => {
    expect(frequencyAgrees("1-0-0", "hafte mein ek baar")).toBe("mismatch");
    expect(frequencyAgrees("once a week", "roz ek baar")).toBe("mismatch");
    expect(frequencyAgrees("once a month", "hafte mein ek baar")).toBe("mismatch");
    expect(frequencyAgrees("once a week", "hafte mein do baar")).toBe("mismatch");
    expect(frequencyAgrees("once a week", "hafte mein ek baar")).toBe("ok");
    expect(frequencyAgrees("once every 15 days", "pandrah din mein ek baar")).toBe("ok");
  });
  it("leave daily doses for a week alone", () => {
    expect(normaliseFrequency("BD for a week")).toBe("1-0-1");
    expect(frequencyAgrees("1-0-1", "din mein do baar, ek hafte tak")).toBe("ok");
    expect(frequencyAgrees("1-1-1", "paanch din, din mein teen baar")).toBe("ok");
  });
  it("do not move a night tablet to the morning", () => {
    expect([frequencyAgrees("1-0-0", "raat ko ek"), frequencyAgrees("0-0-1", "roz subah ek"), frequencyAgrees("1-0-0", "roz subah ek"), frequencyAgrees("1-0-0", "roz ek baar")]).toEqual(["mismatch", "mismatch", "ok", "ok"]);
  });
});

describe("numbers next to other numbers", () => {
  const line = "Dolo 650 teen baar paanch din";
  it("reads the length from the days, not from the times", () => {
    expect([numberAgrees("3 days", line), numberAgrees("5 days", line), numberAgrees("2 days", "dawai likh do")]).toEqual(["mismatch", "ok", "unsure"]);
  });
  it("does not take a strength from the times or the days", () => {
    expect([numberAgrees("5 mg", line), numberAgrees("650 mg", line), numberAgrees("500 mg", "nahi, 500 de do"), numberAgrees("60000 IU", "60,000 wali")]).toEqual(["mismatch", "ok", "ok", "ok"]);
  });
});

describe("quotes that are nearly right", () => {
  const src = "Doctor: Dolo 650 teen baar paanch din. Mujhe do din se bukhar nahi hai.";
  it("refuse a changed number, medicine or nahi", () => {
    expect(isTraced("Dolo 500 teen baar paanch din", src)).toBe(false);
    expect(isTraced("Crocin 650 teen baar paanch din", src)).toBe(false);
    expect(isTraced("mujhe do din se bukhar hai", src)).toBe(false);
  });
  it("still allow a spelling slip", () => expect(isTraced("Dolo 650 teen baar panch din", "Dolo 650 teen baar paanch din aur mujhe")).toBe(false));
  it("allow a slip in an ordinary word", () => expect(isTraced("mujhe teen din se kamjori hai", "mujhe teen din se kamzori hai")).toBe(true));
  it("ask when the words name another medicine", () => {
    const n = buildNote(raw({ medicines: [rm({ name: "Telma H", quote: "Telma 40" })] }), "Doctor: Telma 40 subah ek", "heard");
    expect(n.meds[0].maybe).toEqual(["Telma"]);
    expect(N.checksFor(n).some((c) => c.key.startsWith("which/"))).toBe(true);
    expect(buildNote(raw({ medicines: [rm({ name: "Paracetamol", quote: "Dolo 650" })] }), "Dolo 650 lo", "heard").meds[0].maybe).toEqual([]);
  });
});

describe("a no stays a no", () => {
  it.each([["Fever", "bukhar nahi hai"], ["Fever", "बुखार नहीं है"], ["Vomiting", "Ulti nahi hui"], ["Fever", "no fever"]])("%s from %s is left off", (t, q) => {
    const n = complaint(t, q);
    expect(texts(n)).toEqual([]);
    expect(n.asides[0].why).toBe("denied");
  });
  it("even when the quote stops short", () => expect(texts(complaint("Fever", "mujhe bukhar", "Patient: mujhe bukhar nahi hai"))).toEqual([]));
  it.each([["Fever × 5 days", "Paanch din se bukhar nahi utar raha"], ["No fever", "bukhar nahi hai"], ["Cough", "bukhar nahi hai, khansi hai"], ["Fever since today", "kal bukhar nahi tha, aaj bukhar hai"], ["Poor sleep", "neend nahi aati"], ["Pain not relieved", "dard nahi jaata"]])("%s from %s stays", (t, q) => {
    expect(texts(complaint(t, q))).toEqual([t]);
  });
  it("complaints go to the second reader too", () => expect(claimsOf(complaint("Weakness", "kamzori hai"))).toHaveLength(1));
});

describe("what the doctor took off", () => {
  const live = complaint("Fever × 3 days", "teen din se bukhar");
  const gone = () => new Set([live.sections.complaints[0].id, N.struck("complaints", live.sections.complaints[0])]);
  it("stays off when the next pass words it differently", () => {
    expect(texts(mergeHeard(N.emptyNote(), complaint("Fever for 3 days", "teen din se bukhar hai"), gone()))).toEqual([]);
  });
  it("does not take other facts with it", () => {
    const talk = "teen din se bukhar aur khansi hai";
    const fresh = buildNote(raw({ complaints: [{ text: "Cough × 3 days", quote: talk }, { text: "No fever", quote: talk + " nahi" }] }), talk + " nahi", "heard");
    expect(texts(mergeHeard(N.emptyNote(), fresh, gone()))).toEqual(["Cough × 3 days", "No fever"]);
    const chest = complaint("Chest pain", "seene aur kamar mein dard").sections.complaints[0];
    expect(texts(mergeHeard(N.emptyNote(), complaint("Back pain", "seene aur kamar mein dard"), new Set([N.struck("complaints", chest)])))).toEqual(["Back pain"]);
  });
});

describe("typing the way doctors speak", () => {
  it.each([
    ["Dolo 650 teen baar 3 din", "Dolo", "650 mg", "1-1-1", "3 days"],
    ["azithral 500 din mein ek baar paanch din", "Azithral", "500 mg", "1-0-0", "5 days"],
    ["cetzine 10 raat ko 5 din", "Cetzine", "10 mg", "0-0-1", "5 days"],
    ["Uprise D3 hafte mein ek baar do mahine", "Uprise D3", undefined, "once a week", "2 months"],
    ["pan 40 subah ek hafte", "Pan", "40 mg", "1-0-0", "1 week"],
  ])("%s", (t, name, s, f, d) => {
    const m = parseTypedMedicine(t)!;
    expect([m.name, m.strength?.v, m.frequency?.v, m.duration?.v]).toEqual([name, s, f, d]);
  });
});
