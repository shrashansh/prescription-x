"use client";
import { useState } from "react";
import type { Box } from "@/lib/pages";
import { Cover } from "./Cover";
import { nameClash, type LabRow, type Paper, type PaperMed } from "@/lib/papers";
import { doctorMed, type Line, type Med, type Note } from "@/lib/note";

export type Slot = { id: string; name: string; state: "cover" | "reading" | "done" | "failed"; page?: HTMLCanvasElement; paper?: Paper; error?: string };
const KIND = { report: "Lab report", prescription: "Old prescription", strip: "Medicine strip", other: "Paper" };
export const when = (d: string) => d || "no date on it";

export const labLine = (r: LabRow, p: Paper): Line => ({ id: `reports:${r.id}`, text: `${r.test} ${r.value}${r.unit === "%" ? "%" : r.unit ? ` ${r.unit}` : ""} (${when(p.date)})`, quote: "", src: "paper" });
export const paperMed = (m: PaperMed): Med => ({
  ...doctorMed(m.name), src: "paper", status: "current", settled: true,
  ...Object.fromEntries((["strength", "frequency"] as const).filter((f) => m[f]).map((f) => [f, { v: m[f], src: "paper", quote: "" }])),
});

type Props = {
  slots: Slot[]; note: Note; patient: string; onFiles: (f: FileList | null) => void; onDrop: (id: string) => void; onRead: (id: string, boxes: Box[]) => void;
  onLab: (l: Line, on: boolean) => void; onMed: (m: Med, on: boolean) => void;
};

/** Old papers are read out here. Only what the doctor taps goes on today's prescription. */
export function Papers({ slots, note, patient, onFiles, onDrop, onRead, onLab, onMed }: Props) {
  return (
    <section className="row row-papers">
      <h3>Old papers</h3>
      <div>
        {slots.map((s) => (
          <div key={s.id} className="paper">
            {s.state === "cover" && s.page && <Cover page={s.page} name={s.name} onRead={(b) => onRead(s.id, b)} onDrop={() => onDrop(s.id)} />}
            {s.state === "reading" && <p role="status">Reading {s.name}, twice to be sure</p>}
            {s.state === "failed" && <p className="problem">{s.error} <button className="act" onClick={() => onDrop(s.id)}>Remove</button></p>}
            {s.paper && <OnePaper p={s.paper} note={note} patient={patient} onDrop={() => onDrop(s.id)} onLab={onLab} onMed={onMed} />}
          </div>
        ))}
        <label className="act file">{slots.length ? "Add another paper" : "Add a report, old prescription or strip"}
          <input type="file" multiple accept="image/jpeg,image/png,image/webp,application/pdf" onChange={(e) => { onFiles(e.target.files); e.target.value = ""; }} /></label>
      </div>
    </section>
  );
}

function OnePaper({ p, note, patient, onDrop, onLab, onMed }: { p: Paper; note: Note; patient: string; onDrop: () => void; onLab: Props["onLab"]; onMed: Props["onMed"] }) {
  const [all, setAll] = useState(false);
  const loud = p.labs.filter((r) => r.side || r.unsure);
  const quiet = p.labs.filter((r) => !r.side && !r.unsure);
  const rows = all || !loud.length ? p.labs : loud;
  const empty = !p.labs.length && !p.meds.length && !p.notes.length;
  return (
    <>
      <p className="paper-head"><b>{KIND[p.kind]}, {when(p.date)}</b>{p.person && <span>Name on it: {p.person}</span>}<button className="act" onClick={onDrop}>Remove</button></p>
      {nameClash(p.person, patient) && <p className="odd">This paper says {p.person}, not {patient}. Check that it is this patient’s.</p>}
      {empty && <p>Nothing on it could be read. Try a clearer photo.</p>}
      {rows.length > 0 && (
        <ul className="labs">
          {rows.map((r) => {
            const l = labLine(r, p);
            const on = note.sections.reports.some((x) => x.id === l.id);
            return (
              <li key={r.id}>
                <span>{r.test}</span>
                <span className={r.unsure ? "unsure" : ""}><b>{r.value}</b> {r.unit}{r.unsure ? "?" : ""}</span>
                <span className="range">{r.unsure ? "hard to read, check it" : r.side ? <em>{r.side} the printed range, {r.range}</em> : r.range && `range ${r.range}`}</span>
                <button className="act" aria-pressed={on} onClick={() => onLab(l, !on)}>{on ? "Take off" : "Put on"}</button>
              </li>
            );
          })}
        </ul>
      )}
      {loud.length > 0 && quiet.length > 0 && !all && <button className="act" onClick={() => setAll(true)}>Show {quiet.length} within the printed range</button>}
      {p.meds.length > 0 && (
        <ul className="labs">
          {p.meds.map((m) => {
            const x = paperMed(m);
            const here = note.meds.find((y) => y.id === x.id);
            const on = !!here;
            return (
              <li key={m.id}>
                <span className={m.unsure ? "unsure" : ""}><b>{m.name}</b>{m.unsure ? "?" : ""}</span>
                <span>{m.strength}</span>
                <span className="range">{[m.frequency, m.duration && `for ${m.duration}`].filter(Boolean).join(", ")}{m.unsure && " hard to read, check it"}</span>
                {here && here.src !== "paper" ? <span className="range on-sheet">on the sheet</span> : <button className="act" aria-pressed={on} onClick={() => onMed(x, !on)}>{on ? "Take off" : "Still takes it"}</button>}
              </li>
            );
          })}
        </ul>
      )}
      {p.notes.length > 0 && <p className="said">Also written: {p.notes.join("; ")}</p>}
    </>
  );
}
