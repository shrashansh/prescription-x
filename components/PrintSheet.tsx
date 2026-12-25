import { useEffect, useState } from "react";
import { findMedicine } from "@/lib/medicines";
import { readingText, type Line, type Med, type Note } from "@/lib/note";
import { KINDS } from "@/lib/readings";
import type { Profile } from "@/lib/profile";

export type Patient = { name: string; age: string; sex: string };
const Rule = ({ wide }: { wide?: boolean }) => <span className={wide ? "p-rule wide" : "p-rule"} />;

/** What the patient carries away. A gap prints as a dotted rule, so a pen can still finish it. */
export function PrintSheet({ note, profile, patient }: { note: Note; profile: Profile; patient: Patient }) {
  // The page is built once and opened on later days, so the date is only written in the doctor's own browser.
  const [here, setHere] = useState(false);
  useEffect(() => setHere(true), []);
  const h = profile.head;
  const s = note.sections;
  const block = (title: string, lines: Line[]) => lines.length > 0 && <div className="p-block"><h4>{title}</h4>{lines.map((l) => <p key={l.id}>{l.text}</p>)}</div>;
  const med = (m: Med, i: number) => {
    const known = findMedicine(m.name);
    return (
      <li key={m.id}>
        <b>{i + 1}. {m.name}</b> {m.strength?.v ?? ((!known || known.strengths.length > 0) && <Rule />)}
        {known && known.salts.join() !== m.name && <small>{known.salts.join(" + ")}</small>}
        <div>{m.frequency?.v ?? <Rule />}{m.frequency?.v !== "SOS" && <> for {m.duration?.v ?? <Rule />}</>}{m.timing && <>, {m.timing.v}</>}</div>
      </li>
    );
  };
  const fresh = note.meds.filter((m) => m.status === "new");
  const taking = note.meds.filter((m) => m.status !== "new");
  return (
    <div className="print-sheet">
      <header>
        <div><b>{h.doctor || <Rule wide />}</b><p>{h.degree}</p><p>{h.reg}</p></div>
        <div><b>{h.clinic}</b><p>{h.address}</p></div>
      </header>
      <div className="p-patient">
        <span>Name: {patient.name || <Rule wide />}</span><span>Age/Sex: {patient.age || <Rule />} / {patient.sex || <Rule />}</span>
        <span>Date: {here && new Date().toLocaleDateString("en-IN")}</span>
      </div>
      <p className="p-allergy"><b>Allergy:</b> {note.allergy.status === "not heard" ? <Rule wide /> : note.allergy.items.map((i) => i.text).join(", ")}</p>
      <div className="p-cols">
        <div>{note.readings.length > 0 && <div className="p-block"><h4>Readings</h4>{KINDS.flatMap((k) => note.readings.filter((r) => r.kind === k)).map((r) => <p key={r.kind}>{readingText(r)}</p>)}</div>}{block("Complaints", s.complaints)}{block("History", s.history)}{block("From reports", s.reports)}{block("On examination", s.exam)}{block("Tests to do", s.tests)}</div>
        <div>
          <p className="p-dx"><b>Diagnosis:</b> {s.diagnosis.length ? s.diagnosis.map((d) => d.text).join(", ") : <Rule wide />}</p>
          <div className="p-rx">℞</div>
          <ol>{fresh.length ? fresh.map(med) : [1, 2, 3].map((k) => <li key={k}><Rule wide /></li>)}</ol>
          {taking.length > 0 && <div className="p-block"><h4>Already taking</h4>{taking.map((m) => <p key={m.id}>{[m.name, m.strength?.v].filter(Boolean).join(" ")}{m.status === "stop" ? <b>: STOP</b> : m.frequency && `, ${m.frequency.v}`}</p>)}</div>}
          {block("Advice", s.advice)}
          <p><b>Follow-up:</b> {s.followUp.length ? s.followUp[0].text : <Rule />}</p>
        </div>
      </div>
      <footer>Signature <Rule wide /></footer>
    </div>
  );
}
