import { describe, expect, it } from "vitest";
import { allergyTargets, findMedicine, KEYTERMS, MEDICINES, nearestMedicine, searchMedicines } from "../lib/medicines";
import { frequencyAgrees, normaliseFrequency, numberAgrees, numbersIn } from "../lib/numbers";
import { applyLine, blanksIn, buildNote, checksFor, doctorField, doctorLine, doctorMed, emptyNote, isTraced, mergeHeard, parseTypedMedicine, type RawMed, type RawNote } from "../lib/note";

const raw = (p: Partial<RawNote> = {}): RawNote => ({
  allergy_status: "not_heard", allergies: [], complaints: [], history: [], exam: [], diagnosis: [], tests: [], advice: [], follow_up: [], medicines: [], not_placed: [], ...p,
});
const rm = (p: Partial<RawMed>): RawMed => ({
  name: "", quote: "", status: "new", strength: null, strength_quote: null, frequency: null, frequency_quote: null,
  duration: null, duration_quote: null, timing: null, timing_quote: null, replaced: null, ...p,
});

describe("medicine list", () => {
  it("has unique brands and usable key terms", () => {
    expect(new Set(MEDICINES.map((m) => m.brand)).size).toBe(MEDICINES.length);
    expect(MEDICINES.every((m) => m.salts.every((s) => s.trim() === s && s))).toBe(true);
    expect(KEYTERMS.length).toBeLessThanOrEqual(50);
    expect(KEYTERMS.every((k) => k.length <= 20)).toBe(true);
  });
  it("tells similar brands apart", () => {
    expect(findMedicine("Pan-D")?.salts).toContain("Domperidone");
    expect(findMedicine("Pan 40")?.salts).toEqual(["Pantoprazole"]);
    expect(findMedicine("Telma H 40")?.salts).toContain("Hydrochlorothiazide");
    expect(findMedicine("tab dolo 650 mg")?.brand).toBe("Dolo");
    expect(findMedicine("P-650")?.salts).toEqual(["Paracetamol"]);
    expect(findMedicine("O2")?.salts).toContain("Ornidazole");
    expect(findMedicine("paracetamol 500")?.salts).toEqual(["Paracetamol"]);
  });
  it("asks about a near miss and never accepts it", () => {
    expect(findMedicine("Azithrol")).toBeNull();
    expect(nearestMedicine("Azithrol")).toBe("Azithral");
    expect(findMedicine("Zxqv")).toBeNull();
  });
  it("searches by brand and by salt", () => {
    expect(searchMedicines("dol")).toContain("Dolo 650");
    expect(searchMedicines("pantop")).toContain("Pan");
  });
  it("reads allergies in Hindi, English and by brand", () => {
    expect(allergyTargets("sulfa ki dawai").groups).toContain("sulfa");
    expect(allergyTargets("सल्फा से एलर्जी").groups).toContain("sulfa");
    expect(allergyTargets("Brufen se daane").groups).toContain("NSAID painkiller");
    expect(allergyTargets("dust").groups).toEqual([]);
  });
});

describe("numbers", () => {
  it.each([["six fifty", 650], ["saadhe chhe sau", 650], ["paanch sau", 500], ["one twenty five", 125], ["पांच सौ", 500], ["teen din", 3], ["ढाई", 2.5], ["six hundred and twenty five", 625], ["६५०", 650], ["twenty five", 25]])("%s", (t, n) => {
    expect(numbersIn(t).has(n)).toBe(true);
  });
  it("catches a wrong strength and allows weeks as days", () => {
    expect(numberAgrees("650 mg", "Dolo paanch sau")).toBe("mismatch");
    expect(numberAgrees("7 days", "ek hafte")).toBe("ok");
    expect(numberAgrees("1 week", "saat din")).toBe("ok");
    expect(numberAgrees("5 days", "teen din")).toBe("mismatch");
    expect(numberAgrees("40 mg", "Telma")).toBe("unsure");
  });
  it("counts doses a day", () => {
    expect(frequencyAgrees("1-1-1", "din mein teen baar")).toBe("ok");
    expect(frequencyAgrees("1-0-1", "TDS")).toBe("mismatch");
    expect(frequencyAgrees("0-0-1", "रात को")).toBe("ok");
    expect(frequencyAgrees("1-0-1", "subah shaam")).toBe("ok");
    expect(normaliseFrequency("TDS")).toBe("1-1-1");
    expect(normaliseFrequency("at night")).toBe("0-0-1");
  });
});

describe("tracing", () => {
  const src = "Patient: Teen din se bukhar hai, khansi nahi hai.\nDoctor: Dolo paanch sau de raha hoon, din mein teen baar.";
  it("accepts real words and rejects invented ones", () => {
    expect(isTraced("teen din se bukhar", src)).toBe(true);
    expect(isTraced("hypertension since five years", src)).toBe(false);
    expect(isTraced("", src)).toBe(false);
  });
  it("keeps an invented line off the note", () => {
    const n = buildNote(raw({ complaints: [{ text: "Fever × 3 days", quote: "teen din se bukhar hai" }], history: [{ text: "Hypertension", quote: "BP ki problem hai" }] }), src, "heard");
    expect(n.sections.complaints).toHaveLength(1);
    expect(n.sections.history).toHaveLength(0);
    expect(n.asides[0].why).toBe("no source");
  });
  it("refuses a negative the patient never said", () => {
    const n = buildNote(raw({ complaints: [{ text: "No fever", quote: "teen din se bukhar hai" }, { text: "No cough", quote: "khansi nahi hai" }] }), src, "heard");
    expect(n.sections.complaints.map((l) => l.text)).toEqual(["No cough"]);
  });
  it("blanks a dose that disagrees with its words", () => {
    const n = buildNote(raw({ medicines: [rm({ name: "Dolo 650", quote: "Dolo paanch sau", strength: "650 mg", strength_quote: "Dolo paanch sau", frequency: "TDS", frequency_quote: "din mein teen baar" })] }), src, "heard");
    expect(n.meds[0].name).toBe("Dolo");
    expect(n.meds[0].strength).toBeUndefined();
    expect(n.meds[0].frequency?.v).toBe("1-1-1");
    expect(blanksIn(n).map((b) => b.label)).toContain("Dolo strength");
  });
  it("raises an allergy word that the model missed", () => {
    const n = buildNote(raw(), "Patient: mujhe sulfa se allergy hai", "heard");
    expect(n.asides.some((a) => a.why === "allergy word")).toBe(true);
  });
});

describe("checks", () => {
  const withMeds = (...names: string[]) => ({ ...emptyNote(), meds: names.map((n) => doctorMed(n)) });
  it("finds a shared ingredient across brands", () => {
    expect(checksFor(withMeds("Dolo 650", "Combiflam"))[0].title).toBe("Paracetamol twice");
    expect(checksFor(withMeds("Dolo 650", "Pan 40"))).toEqual([]);
  });
  it("links an allergy to a brand that never names it", () => {
    const n = withMeds("Septran");
    n.allergy = { status: "stated", src: "heard", items: [{ id: "a", text: "Sulfa", quote: "sulfa se daane", src: "heard" }] };
    expect(checksFor(n)[0].level).toBe("stop");
  });
  it("goes quiet when the doctor stops one or accepts both", () => {
    const n = withMeds("Dolo 650", "Combiflam");
    n.meds[1].status = "stop";
    expect(checksFor(n)).toEqual([]);
    n.meds[1].status = "new";
    n.meds[0].okd = [checksFor(n)[0].key];
    expect(checksFor(n)).toEqual([]);
  });
  it("says so when a medicine was not checked", () => {
    expect(checksFor(withMeds("Zxqvol"))[0].title).toContain("not checked");
  });
});

describe("the doctor's own entries", () => {
  it("survive a fresh pass over the conversation", () => {
    const prev = emptyNote();
    prev.sections.diagnosis = [doctorLine("diagnosis", "Viral fever")];
    prev.meds = [{ ...doctorMed("Dolo"), src: "heard", frequency: doctorField("1-0-1") }];
    const fresh = emptyNote();
    fresh.sections.diagnosis = [{ ...doctorLine("diagnosis", "Flu"), src: "heard" }];
    fresh.meds = [{ ...doctorMed("Dolo", { frequency: "1-1-1" }), src: "heard" }];
    const out = mergeHeard(prev, fresh, new Set());
    expect(out.sections.diagnosis[0].text).toBe("Viral fever");
    expect(out.meds[0].frequency?.v).toBe("1-0-1");
  });
  it("stay removed", () => {
    const fresh = { ...emptyNote(), meds: [doctorMed("Dolo")] };
    expect(mergeHeard(emptyNote(), fresh, new Set([fresh.meds[0].id])).meds).toEqual([]);
  });
  it("change one field and leave the rest", () => {
    const note = { ...emptyNote(), meds: [doctorMed("Dolo", { strength: "650 mg", frequency: "1-1-1" }), doctorMed("Pan", { strength: "40 mg" })] };
    const line = { ...emptyNote(), meds: [doctorMed("Dolo", { duration: "3 days" })] };
    const out = applyLine(note, line, {}, []);
    expect(out.meds[0].strength?.v).toBe("650 mg");
    expect(out.meds[0].duration?.v).toBe("3 days");
    expect(out.meds[1]).toEqual(note.meds[1]);
  });
  it("stop a current medicine but drop a new one", () => {
    const note = { ...emptyNote(), meds: [{ ...doctorMed("Combiflam"), status: "current" as const }, doctorMed("Pan D")] };
    const line = { ...emptyNote(), meds: ["Combiflam", "Pan D"].map((n) => ({ ...doctorMed(n), status: "stop" as const })) };
    const out = applyLine(note, line, {}, []);
    expect(out.meds.map((m) => [m.name, m.status])).toEqual([["Combiflam", "stop"]]);
  });
});

describe("typed medicines", () => {
  it.each([
    ["dolo 650 tds 3 days", "Dolo", "650 mg", "1-1-1", "3 days"],
    ["pan d od", "Pan D", undefined, "1-0-0", undefined],
    ["azithral 500 od 3 din", "Azithral", "500 mg", "1-0-0", "3 days"],
    ["P-650 sos", "P-650", undefined, "SOS", undefined],
    ["Telma 40 1-0-0 1 month", "Telma", "40 mg", "1-0-0", "1 month"],
  ])("%s", (t, name, s, f, d) => {
    const m = parseTypedMedicine(t)!;
    expect([m.name, m.strength?.v, m.frequency?.v, m.duration?.v]).toEqual([name, s, f, d]);
  });
});

import { claimsOf, dropClaims, nothingSaid } from "../lib/note";
import { plausible, readingAgrees, readingsToShow, tidyReading } from "../lib/readings";
import { agree, alreadyDone, nameClash, sideOf, type RawPaper } from "../lib/papers";

describe("readings", () => {
  const src = "Doctor: BP dekhte hain, 150 by 90. Weight 72.\nPatient: Ghar pe sugar 210 thi.";
  const read = (p: object) => ({ kind: "bp" as const, value: "150/90", context: null, quote: "150 by 90", when: "today_here" as const, ...p });
  it("keeps today's and moves home readings to history", () => {
    const n = buildNote(raw({ readings: [read({}), read({ kind: "sugar", value: "210", quote: "sugar 210", when: "elsewhere" })] }), src, "heard");
    expect(n.readings.map((r) => r.value)).toEqual(["150/90"]);
    expect(n.sections.history[0].text).toContain("210");
  });
  it("refuses a number that was not said", () => {
    const n = buildNote(raw({ readings: [read({ value: "150/95" })] }), src, "heard");
    expect(n.readings).toEqual([]);
  });
  it("notices a BP the model missed", () => expect(buildNote(raw(), src, "heard").asides.some((a) => a.why === "missed")).toBe(true));
  it("questions odd numbers", () => {
    expect([plausible("bp", "150/90"), plausible("bp", "15/90"), plausible("bp", "90/150"), plausible("bp", "160"), plausible("temp", "101.4"), plausible("temp", "38.5"), plausible("spo2", "110")]).toEqual([true, false, false, false, true, true, false]);
    expect(tidyReading("bp", "150 by 90 mmHg")).toBe("150/90");
    expect(readingAgrees("150/90", "ek sau pachas by nabbe")).toBe(false);
  });
  it("shows boxes by a fixed rule", () => {
    expect(readingsToShow("Fever", [])).toEqual(["bp", "temp"]);
    expect(readingsToShow("", [])).toEqual(["bp"]);
  });
  it("lets the desk's number stand over a later pass", () => {
    const prev = { ...emptyNote(), readings: [{ kind: "bp" as const, value: "140/80", src: "doctor" as const, quote: "" }] };
    expect(mergeHeard(prev, buildNote(raw({ readings: [read({})] }), src, "heard"), new Set()).readings[0].value).toBe("140/80");
  });
});

describe("overreach", () => {
  const src = "Patient: Sugar ki goli leta hoon. Azithral likh do na.\nDoctor: Viral hai.";
  it("drops what the model itself calls a guess", () => {
    const n = buildNote(raw({ history: [{ text: "Type 2 diabetes", quote: "Sugar ki goli leta hoon", basis: "inferred" }] }), src, "heard");
    expect(n.sections.history).toEqual([]);
    expect(n.asides[0].why).toBe("guess");
  });
  it("does not let a patient diagnose or prescribe", () => {
    const n = buildNote(raw({ diagnosis: [{ text: "Dengue", quote: "Sugar ki goli", by: "patient" }], medicines: [rm({ name: "Azithral", quote: "Azithral likh do na", by: "patient" })] }), src, "heard");
    expect([n.sections.diagnosis.length, n.meds.length]).toEqual([0, 0]);
  });
  it("mentions a medicine that was said but not written", () => expect(buildNote(raw(), src, "heard").asides.some((a) => /Azithral/.test(a.text))).toBe(true));
  it("takes off what the second check rejects, and only that", () => {
    const n = buildNote(raw({ history: [{ text: "Diabetes", quote: "Sugar ki goli" }], diagnosis: [{ text: "Viral illness", quote: "Viral hai", by: "doctor" }] }), src, "heard");
    const out = dropClaims(n, new Set([claimsOf(n)[0].id]));
    expect([out.sections.history.length, out.sections.diagnosis.length]).toEqual([0, 1]);
  });
  it("knows an empty visit", () => expect(nothingSaid(buildNote(raw(), "Doctor: Kaise hain? Patient: Badhiya.", "heard"))).toBe(true));
});

describe("old papers", () => {
  const lab = (v = "8.4", clear = true): RawPaper => ({ kind: "report", date: "12 Nov 2026", person: "Ramesh Sharma", from: null, labs: [{ test: "HbA1c", value: v, unit: "%", range: "4.0 - 5.6", clear }], medicines: [], notes: [] });
  const rx = (name: string, s: string): RawPaper => ({ ...lab(), kind: "prescription", labs: [], medicines: [{ name, strength: s, frequency: "BD", duration: null, clear: true }] });
  it("compares only with the printed range", () => {
    expect([sideOf("8.4", "4.0 - 5.6"), sideOf("5", "4.0 - 5.6"), sideOf("212", "< 200"), sideOf("30", "> 40"), sideOf("Negative", ""), sideOf("3", "4-10")]).toEqual(["above", null, "above", "below", null, "below"]);
  });
  it("marks a value when its two readings differ", () => {
    expect(agree(lab(), lab(), "p").labs[0]).toMatchObject({ unsure: false, side: "above" });
    expect(agree(lab(), lab("6.4"), "p").labs[0]).toMatchObject({ unsure: true, side: null });
    expect(agree(lab(), lab("8.4", false), "p").labs[0].unsure).toBe(true);
  });
  it("leaves out a strength the readings disagree on", () => {
    expect(agree(rx("Telma", "40 mg"), rx("Telma", "80 mg"), "p").meds[0].strength).toBe("");
    expect(agree(rx("Telma", "40 mg"), rx("Tolma", "40 mg"), "p").meds.every((m) => m.unsure)).toBe(true);
  });
  it("spots a repeated test and another person's paper", () => {
    const p = agree(lab(), lab(), "p");
    expect(alreadyDone("HbA1c", [p])?.date).toBe("12 Nov 2026");
    expect(alreadyDone("CBC", [p])).toBeNull();
    expect([nameClash("Ramesh Sharma", "R. Sharma"), nameClash("Sita Devi", "Ramesh Sharma"), nameClash("Sita Devi", "")]).toEqual([false, true, false]);
  });
});
