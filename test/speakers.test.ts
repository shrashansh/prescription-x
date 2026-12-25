import { expect, it } from "vitest";
import { asLive } from "../lib/cases";
import { linesOf, withoutVoices } from "../lib/speakers";

const say = (who: string | null, t: string) => t.split(" ").flatMap((x, i) => [...(i ? [{ text: " ", type: "spacing" }] : []), { text: x, type: "word", speaker_id: who }]);
it("starts a line when the voice changes, and claims no roles", () => {
  expect(linesOf([{ text: "", words: [...say("s0", "Kya hua?"), { text: " ", type: "spacing" }, ...say("s1", "Bukhar hai")] }])).toEqual(["Voice A: Kya hua?", "Voice B: Bukhar hai"]);
});
it("leaves one voice, or words without voices, unlabelled", () => {
  expect(linesOf([{ text: "", words: say("s0", "Bukhar hai") }, { text: "aur khansi" }])).toEqual(["Bukhar hai", "aur khansi"]);
});
it("joins two labels that turn out to be one person", () => {
  const heard = [{ text: "", words: say("s0", "ek") }, { text: "", words: say("s1", "do") }, { text: "", words: say("s2", "teen") }];
  expect(linesOf(heard, new Map([["s2", "s0"]]))).toEqual(["Voice A: ek", "Voice B: do", "Voice A: teen"]);
});
it("keeps labels out of the doctor's own line", () => expect(withoutVoices("Voice A: Viral fever,\nVoice B: Dolo 650")).toBe("Viral fever, Dolo 650"));
it("hides the roles in a test visit", () => expect(asLive("Doctor: Naam?\nPatient: Haan.\nDoctor: Theek.")).toBe("Voice A: Naam?\nVoice B: Haan.\nVoice A: Theek."));
