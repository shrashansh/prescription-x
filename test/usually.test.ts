import { describe, expect, it } from "vitest";
import { buildNote, doctorLine, doctorMed, emptyNote, type RawNote } from "../lib/note";
import { learn, newProfile, sampleProfile, usuallyFor, type Profile } from "../lib/profile";

const visit = (dx: string[], meds = ["Dolo", "Cetzine"]) => {
  const n = emptyNote();
  n.meds = meds.map((m) => doctorMed(m, { frequency: "1-1-1" }));
  n.sections.diagnosis = dx.map((d) => doctorLine("diagnosis", d));
  return n;
};
const printed = (times: number, n = visit(["Viral fever"]), p: Profile = newProfile()) => { for (let i = 0; i < times; i++) p = learn(p, n).profile; return p; };
const offered = (p: Profile, dx: string[], meds: string[] = []) => usuallyFor(p, visit(dx, meds))?.meds.map((m) => m.name);

describe("what this doctor usually writes", () => {
  it("shows the medicines for the diagnosis, with how often they were printed", () => {
    expect(usuallyFor(sampleProfile(), visit(["Viral fever"], []))).toMatchObject({ dx: "viral fever", n: 61, meds: [{ name: "Dolo", strength: "650 mg" }, { name: "Cetzine" }, { name: "Electral" }] });
  });
  it.each(["Likely viral fever", "? Viral fever", "Viral fever with dehydration"])("reads %s as viral fever", (d) => expect(offered(sampleProfile(), [d])).toContain("Dolo"));
  it.each(["Typhoid fever", "Dengue fever", "No viral fever", "Viral fever ruled out", "Not viral fever"])("offers nothing for %s", (d) => expect(offered(sampleProfile(), [d])).toBeUndefined());
  it("needs a diagnosis, not only a complaint", () => {
    const n = emptyNote();
    n.sections.complaints = [doctorLine("complaints", "Fever")];
    expect(usuallyFor(sampleProfile(), n)).toBeNull();
  });
  it("starts after the third print, even if the set was never named", () => {
    expect(offered(printed(2), ["Viral fever"])).toBeUndefined();
    expect(offered(printed(3), ["Viral fever"])).toEqual(["Dolo", "Cetzine"]);
  });
  it("works for a single medicine, which is not offered as a set", () => {
    const one = visit(["Hypertension"], ["Telma"]);
    const p = printed(2, one);
    expect(learn(p, one).offer).toBeNull();
    expect(offered(learn(p, one).profile, ["Hypertension"])).toEqual(["Telma"]);
  });
  it("one use for another illness does not make it usual there", () => {
    expect(offered(printed(1, visit(["Typhoid"]), printed(5)), ["Typhoid"])).toBeUndefined();
  });
  it("learns nothing about a pair of illnesses, since it cannot tell which medicine was for which", () => {
    expect(offered(printed(4, visit(["Viral fever", "Hypertension"], ["Dolo", "Telma"])), ["Viral fever"])).toBeUndefined();
  });
  it("leaves out what is on the sheet already, by ingredient", () => {
    expect(offered(sampleProfile(), ["Viral fever"], ["Dolo"])).toEqual(["Cetzine", "Electral"]);
    expect(offered(sampleProfile(), ["Viral fever"], ["Crocin"])).toEqual(["Cetzine", "Electral"]);
    expect(offered(printed(3), ["Viral fever"], ["Dolo", "Cetzine"])).toBeUndefined();
  });
  it("printing the same visit again corrects the dose but does not count twice", () => {
    let p = printed(1);
    const fixed = visit(["Viral fever"]);
    fixed.meds[0] = doctorMed("Dolo", { frequency: "SOS" });
    p = learn(learn(p, fixed, true).profile, fixed, true).profile;
    expect(p.printed).toBe(1);
    expect(p.usual.dolo).toMatchObject({ frequency: "SOS", n: 1 });
    expect(offered(p, ["Viral fever"])).toBeUndefined();
  });
});

describe("a test is not also advice", () => {
  const raw = (tests: string[], advice: string[]): RawNote => {
    const l = (text: string) => ({ text, quote: "CBC karwa lijiye aur report leke aana", by: "doctor", basis: "said" as const });
    return { allergy_status: "not_heard", allergies: [], complaints: [], history: [], exam: [], diagnosis: [], follow_up: [], medicines: [], not_placed: [], tests: tests.map(l), advice: advice.map(l) };
  };
  const advice = (t: string[], a: string[]) => buildNote(raw(t, a), "Doctor: CBC karwa lijiye aur report leke aana.", "heard").sections.advice.map((x) => x.text);
  it.each(["CBC", "Get CBC done", "CBC test"])("drops the advice %s", (a) => expect(advice(["CBC"], [a])).toEqual([]));
  it("keeps advice that says more than the test", () => expect(advice(["CBC"], ["Bring CBC report"])).toEqual(["Bring CBC report"]));
  it("keeps it when no test was written", () => expect(advice([], ["CBC"])).toEqual(["CBC"]));
});
