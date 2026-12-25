import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Assumptions: Prescription X" };

const PARTS: [string, string[]][] = [
  ["Who it is for", [
    "One general physician in a busy Indian OPD, seeing adults for a few minutes each, in Hindi, English or a mix.",
    "The doctor still hands over a printed sheet and signs it. The scribe prepares it, and the doctor decides.",
    "Many doctors do not say medicine names aloud. So a prescription can be finished with one spoken or typed line, a tap, or a pen on the printed blank.",
  ]],
  ["What it must never get wrong", [
    "A missing detail is safer than an invented one. If it was not said, the sheet shows a blank.",
    "Every line taken from the talk must point to the words it came from. If a dose does not match those words, it is left blank.",
    "A weekly tablet must never print as a daily one.",
    "The doctor’s own changes always win over the software.",
  ]],
  ["Why a doctor would keep using it", [
    "It has to get faster with use. After a doctor prints the same medicines for an illness three times, it offers them for that illness, one tap each.",
    "“Day 30” shows this with an invented doctor’s history, so you do not have to wait for it.",
  ]],
  ["What is left out on purpose", [
    "Suggested diagnoses or medicines. In a short visit, a wrong suggestion is easy to accept. Not yet, rather than never.",
    "Children’s doses, drug interactions and dose limits. These need a medicine list reviewed by a clinician, and this one has not been.",
    "Logins, stored patient records and ABDM links. There is no patient database.",
  ]],
  ["What to know when you try it", [
    "Please use made-up patients only.",
    "Hindi and English are supported. Other Indian languages can work in part, but the safety checks do not cover them yet.",
    "Speech goes to ElevenLabs as spoken. Names and phone numbers are hidden before text goes to OpenAI, but an unusual name can slip through.",
    "It is a proof of concept. It has not been tested with real doctors or patients.",
  ]],
];

export default function Assumptions() {
  return (
    <div className="exam">
      <header className="exam-head">
        <Link href="/" className="act">Back to the pad</Link>
        <h1>Assumptions</h1>
        <p>What this scribe takes for granted, what it must never get wrong, and what it leaves out.</p>
      </header>
      <main>
        {PARTS.map(([title, points]) => (
          <section className="assume" key={title}>
            <h2>{title}</h2>
            <ul>{points.map((p) => <li key={p}>{p}</li>)}</ul>
          </section>
        ))}
      </main>
    </div>
  );
}
