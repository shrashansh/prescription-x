import { describe, expect, it } from "vitest";
import { doctorLine, doctorMed, emptyNote } from "../lib/note";
import { learn, medFromUsual, newProfile, rankSets, sampleProfile } from "../lib/profile";

const visit = () => {
  const n = emptyNote();
  n.meds = [doctorMed("Dolo", { strength: "650 mg", frequency: "1-1-1" }), doctorMed("Cetzine")];
  n.sections.diagnosis = [doctorLine("diagnosis", "Viral fever")];
  return n;
};

describe("the doctor's own pad", () => {
  it("turns a saved medicine back into a prescription line", () => {
    const m = medFromUsual(sampleProfile().sets[0].meds[0]);
    expect(m.name).toBe("Dolo");
    expect(m.strength?.v).toBe("650 mg");
  });
  it("offers a set on the third time, once", () => {
    let p = newProfile();
    const offers = [1, 2, 3, 4].map(() => { const r = learn(p, visit()); p = r.profile; return !!r.offer; });
    expect(offers).toEqual([false, false, true, false]);
    expect(p.usual.dolo).toMatchObject({ frequency: "1-1-1", n: 4 });
  });
  it("puts the matching set first and ignores a denied symptom", () => {
    const n = emptyNote();
    n.sections.complaints = [doctorLine("complaints", "No fever"), doctorLine("complaints", "Acidity")];
    expect(rankSets(sampleProfile(), n)[0].name).toBe("Acidity");
  });
});
