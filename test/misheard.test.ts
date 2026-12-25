import { describe, expect, it } from "vitest";
import { buildNote, checksFor, doctorField, parseTypedMedicine, type RawMed, type RawNote } from "../lib/note";
import { newProfile } from "../lib/profile";
import { questionsFor } from "../lib/questions";

const med = (name: string, strength: string, quote: string): RawMed => ({ name, quote, by: "doctor", status: "new", strength, strength_quote: quote, frequency: null, frequency_quote: null, duration: null, duration_quote: null, timing: null, timing_quote: null, replaced: null });
const raw = (r: Partial<RawNote>): RawNote => ({ allergy_status: "not_heard", allergies: [], complaints: [], history: [], exam: [], diagnosis: [], tests: [], advice: [], follow_up: [], medicines: [], not_placed: [], ...r });
const heard = (name: string, strength: string, quote: string) => buildNote(raw({ medicines: [med(name, strength, quote)] }), `Doctor: ${quote}.`, "heard");
const holds = (n: ReturnType<typeof heard>) => checksFor(n).filter((c) => c.level === "stop").map((c) => c.title);

describe("a strength the medicine does not come in", () => {
  it("holds the print and asks", () => {
    const n = heard("Dolo", "600 mg", "Dolo 600");
    expect(holds(n)).toEqual(["Dolo 600 mg?"]);
    const q = questionsFor(n, newProfile(), new Set(["allergy"]))[0];
    expect(q.because).toBe("Dolo 600");
    expect(q.options.map((o) => o.label)).toContain("650 mg");
  });
  it("lets go once the doctor settles it, either way", () => {
    const n = heard("Dolo", "600 mg", "Dolo 600");
    const picked = { ...n, meds: [{ ...n.meds[0], strength: doctorField("650 mg") }] };
    expect(checksFor(picked).some((c) => c.key.startsWith("strength/"))).toBe(false);
    const kept = { ...n, meds: [{ ...n.meds[0], okd: [checksFor(n)[0].key] }] };
    expect(holds(kept)).toEqual([]);
    expect(questionsFor(kept, newProfile(), new Set(["allergy"]))).toEqual([]);
  });
  it("only points it out when the doctor wrote it", () => {
    const n = heard("Dolo", "650 mg", "Dolo 650");
    const wrote = { ...n, meds: [{ ...n.meds[0], strength: doctorField("325 mg") }] };
    expect(checksFor(wrote).find((c) => c.key.startsWith("strength/"))?.level).toBe("look");
  });
  it.each([["Dolo", "650 mg", "Dolo 650"], ["Augmentin", "625 mg", "Augmentin 625"], ["Augmentin", "500/125 mg", "Augmentin 500 125"], ["Glycomet", "1 g", "Glycomet 1 gram"], ["Pan D", "40 mg", "Pan D 40"], ["Uprise D3", "60000 IU", "Uprise D3 60000"]])("says nothing about %s %s", (a, b, c) => expect(holds(heard(a, b, c))).toEqual([]));
});

it("a complaint repeated as the diagnosis is left off", () => {
  const l = (text: string, quote: string) => ({ text, quote, by: "doctor", basis: "said" as const });
  const talk = "Patient has fever for three days. It is viral fever.";
  const dx = (d: string, q: string) => buildNote(raw({ complaints: [l("Fever × 3 days", "fever for three days")], diagnosis: [l(d, q)] }), talk, "heard").sections.diagnosis.map((x) => x.text);
  expect(dx("Fever × 3 days", "fever for three days")).toEqual([]);
  expect(dx("Viral fever", "It is viral fever")).toEqual(["Viral fever"]);
});

describe("medicines that are not measured in mg", () => {
  it.each([["Thyronorm", "50 mg", "Thyronorm 50", "50 mcg"], ["Uprise D3", "60000 mg", "Uprise D3 60000", "60000 IU"], ["Dolo", "650 mg", "Dolo 650", "650 mg"]])("%s heard as %s", (n, v, q, want) => expect(heard(n, v, q).meds[0].strength?.v).toBe(want));
  it("typed without a unit", () => expect(parseTypedMedicine("thyronorm 50 od")!.strength?.v).toBe("50 mcg"));
  it("offers thyroid strengths in micrograms", () => {
    const n = heard("Thyronorm", "", "Thyronorm");
    const o = questionsFor({ ...n, meds: [{ ...n.meds[0], id: "med:eltroxin", name: "Eltroxin" }] }, newProfile(), new Set(["allergy"]))[0].options.map((x) => x.label);
    expect(o).toEqual(["25 mcg", "50 mcg", "75 mcg", "100 mcg"]);
  });
});
