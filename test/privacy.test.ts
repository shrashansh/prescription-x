import { describe, expect, it } from "vitest";
import { checksFor, doctorMed, emptyNote, keepParts, buildNote, type RawNote } from "../lib/note";
import { newProfile, sampleProfile } from "../lib/profile";
import { Privacy } from "../lib/privacy";
import { questionsFor } from "../lib/questions";

const hide = (t: string, names: string[] = []) => new Privacy(names).hide(t);

describe("personal details are hidden", () => {
  it.each([
    ["Mera naam Ramesh Sharma hai", "Ramesh"], ["Mera number 98765 43210 hai", "43210"], ["call +91 9876543210", "9876543210"], ["Aadhaar 1234 5678 9012", "5678"],
    ["ABHA 12-3456-7890-1234 likh lo", "3456"], ["ramesh@gmail.com pe bhejo", "ramesh"], ["ramesh123@okaxis", "ramesh"], ["Sunita ji aaiye", "Sunita"], ["Mr. Verma ko bulao", "Verma"],
    ["nau aath saat chhe paanch char teen do ek zero", "saat"], ["Sector 45 mein rehta hoon", "45"], ["मेरा नाम रमेश शर्मा है", "रमेश"], ["Fatima Khan ki report", "Fatima"], ["UHID no: AB12345", "AB12345"],
  ])("%s", (t, secret) => expect(hide(t)).not.toContain(secret));
  it("hides the typed name wherever it is said", () => expect(hide("Arre bittoo beta, baitho", ["Bittoo Lal"])).not.toMatch(/bittoo/i));
});

describe("clinical words are left alone", () => {
  it.each([
    "BP 150 by 90, sugar 210, weight 72", "Dolo 650 teen baar, paanch din", "Platelets 150000 hai", "Uncle ji baithiye", "Haan ji doctor sahab", "Dawai ka naam yaad nahi",
    "Goli ka naam Glycomet hai", "One more tablet, do din baad", "HbA1c 8.4, creatinine 1.1", "Teen din se bukhar hai, khansi nahi hai", "Pan D subah khali pet, saat din", "Heart block hai", "मरीज़: तीन दिन से बुखार है",
  ])("%s", (t) => expect(hide(t)).toBe(t));
});

describe("the way back", () => {
  it("restores names on this device, with one tag per person", () => {
    const p = new Privacy(["Ramesh Sharma"]);
    const t = p.hide("Ramesh ji ko teen din se bukhar hai. Ramesh, muh kholo.");
    expect(t.match(/\[NAME-A\]/g)).toHaveLength(2);
    expect(p.reveal({ a: [{ quote: t }] }).a[0].quote).toContain("Ramesh ji ko");
  });
  it("does nothing the second time", () => { const t = hide("Mera naam Ramesh Sharma hai, 9876543210"); expect(hide(t)).toBe(t); });
  it("keeps tracing working on hidden text", () => {
    const t = hide("Patient: Mera naam Ramesh Sharma hai, teen din se bukhar hai");
    const raw = { allergy_status: "not_heard", allergies: [], complaints: [{ text: "Fever × 3 days", quote: "teen din se bukhar hai" }], history: [], exam: [], diagnosis: [], tests: [], advice: [], follow_up: [], medicines: [], not_placed: [] } as RawNote;
    expect(buildNote(raw, t, "heard").sections.complaints).toHaveLength(1);
  });
});

it("an undecided medicine holds the print until the doctor settles it", () => {
  const n = emptyNote(); n.meds = [{ ...doctorMed("Pan D"), src: "heard", quote: "pan ya pan d", maybe: ["Pan"] }];
  expect(checksFor(n).map((c) => [c.level, c.title])).toEqual([["stop", "Pan D or Pan?"]]);
  n.meds[0].maybe = undefined; expect(checksFor(n)).toEqual([]);
});

describe("questions for the doctor", () => {
  const none = new Set<string>();
  it("asks nothing when there is nothing to ask", () => expect(questionsFor(emptyNote(), newProfile(), none)).toEqual([]));
  it("asks rather than picking between two medicines or two strengths", () => {
    const n = emptyNote();
    n.allergy.status = "none";
    n.meds = [{ ...doctorMed("Pan D"), src: "heard", quote: "pan d", maybe: ["Pan"] }, { ...doctorMed("Dolo"), src: "heard" }];
    const q = questionsFor(n, sampleProfile(), none);
    expect(q.map((x) => x.ask)).toEqual(["Pan D or Pan?", "Dolo: which strength?"]);
    expect(q[1].options.map((o) => [o.label, o.note])).toEqual([["500 mg", undefined], ["650 mg", "your usual"]]);
  });
  it("offers the nearest name for one it does not know", () => {
    const n = emptyNote(); n.meds = [{ ...doctorMed("Azithrol"), src: "heard", quote: "azithrol" }];
    expect(questionsFor(n, newProfile(), none)[0].ask).toBe("Did you say Azithral?");
  });
  it("never asks more than three, and a skipped one stays skipped", () => {
    const n = emptyNote(); n.meds = ["Dolo", "Pan", "Cetzine", "Telma", "Azithral", "Omez"].map((x) => ({ ...doctorMed(x), src: "heard" as const }));
    expect(questionsFor(n, newProfile(), none)).toHaveLength(3);
    expect(questionsFor(n, newProfile(), new Set(["allergy"])).some((q) => q.id === "allergy")).toBe(false);
  });
});

it("one silent agent leaves its part of the sheet as it was", () => {
  const prev = emptyNote(); prev.meds = [{ ...doctorMed("Dolo"), src: "heard" }];
  expect(keepParts(prev, emptyNote(), ["plan"]).meds).toHaveLength(1);
  expect(keepParts(prev, emptyNote(), []).meds).toHaveLength(0);
});
