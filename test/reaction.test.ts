import { describe, expect, it } from "vitest";
import { buildNote, checksFor, claimsOf, doctorMed, dropClaims, type RawNote } from "../lib/note";
import { newProfile } from "../lib/profile";
import { questionsFor } from "../lib/questions";

const talk = (said: string, text: string | null, quote = said) => {
  const raw: RawNote = { allergy_status: text ? "stated" : "not_heard", allergies: text ? [{ text, quote, by: "patient", basis: "said" }] : [], complaints: [], history: [], exam: [], diagnosis: [], tests: [], advice: [], follow_up: [], medicines: [], not_placed: [] };
  return buildNote(raw, `Patient: ${said}.`, "heard");
};
const doubted = (n: ReturnType<typeof talk>) => dropClaims(n, new Set(claimsOf(n).map((c) => c.id)));

describe("a reaction told without the word allergy", () => {
  it.each([["ek baar Mox li thi toh poore sharir pe rash ho gaya tha", "Mox (rash)"], ["Augmentin khayi thi toh muh sooj gaya tha", "Augmentin (swelling)"], ["sulfa ki goli se daane nikal aaye the", "Sulfa (rash)"]])("the second reader cannot remove it: %s", (said, text) => {
    expect(doubted(talk(said, text)).allergy).toMatchObject({ status: "stated", items: [{ text }] });
  });
  it("still stops a medicine from the same family", () => {
    const n = doubted(talk("ek baar Mox li thi toh rash ho gaya tha", "Mox (rash)"));
    n.meds = [doctorMed("Augmentin", { strength: "625 mg" })];
    expect(checksFor(n).some((c) => c.level === "stop" && /Augmentin and the Mox/.test(c.title))).toBe(true);
  });
  it("is pointed out by code when the model misses it", () => {
    const n = talk("ek baar Mox li thi toh rash ho gaya tha", null);
    expect(n.asides).toMatchObject([{ why: "allergy word" }]);
    n.meds = [doctorMed("Dolo")];
    expect(questionsFor(n, newProfile(), new Set()).some((q) => q.id === "allergy")).toBe(false); // it was mentioned
  });
  it.each(["Mox li thi, rash nahi hua", "Haath pe rash hai. Dolo li thi bukhar ke liye", "Rash ke liye Candid lagaya"])("is not made up from: %s", (said) => expect(talk(said, null).asides.filter((a) => a.why === "allergy word")).toEqual([]));
  it("an allergy the second reader doubts is shown to the doctor", () => {
    const n = doubted(talk("Mox se pet kharab hota hai", "Mox"));
    expect(n.allergy.status).toBe("not heard");
    expect(n.asides).toMatchObject([{ why: "allergy word", text: "Allergy: Mox" }]);
  });
});
