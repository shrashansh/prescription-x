"use client";
import { useState } from "react";
import { KINDS, plausible, READINGS, readingsToShow, SUGAR_TIMES, tidyReading, unitOf, type Reading, type ReadingKind } from "@/lib/readings";
import type { Note } from "@/lib/note";
import { Pick } from "./Lines";

/** Filled at the desk before the patient sits, or heard in the room. The number only, with no opinion on it. */
export function Readings({ note, onChange, onOpen, open }: { note: Note; onChange: (kind: ReadingKind, r: Reading | null) => void; onOpen: (id: string | null, q?: string) => void; open: string | null }) {
  const [more, setMore] = useState(false);
  const words = [...note.sections.complaints, ...note.sections.history].filter((l) => !/^no\b/i.test(l.text)).map((l) => l.text).join(" ") + " " + note.meds.map((m) => m.name).join(" ");
  const show = more ? KINDS : readingsToShow(words, note.readings);
  const set = (kind: ReadingKind, v: string) => {
    const old = note.readings.find((r) => r.kind === kind);
    const value = tidyReading(kind, v);
    if (value === (old?.value ?? "")) return;
    onChange(kind, value ? { kind, value, src: "doctor", quote: "", context: old?.context, ...(plausible(kind, value) ? {} : { unsure: true }) } : null);
  };
  const sugar = note.readings.find((r) => r.kind === "sugar");
  const shown = note.readings.find((r) => open === `reading:${r.kind}`);
  const odd = note.readings.filter((r) => r.unsure);
  return (
    <section className="row row-readings">
      <h3>Readings</h3>
      <div className="readings">
        {show.map((k) => {
          const r = note.readings.find((x) => x.kind === k);
          return (
            <label key={k} className="reading">{READINGS[k].label}
              <input key={`${k}${r?.value ?? ""}`} className={`pen ${r?.src ?? ""} ${r?.unsure ? "unsure" : ""}`} defaultValue={r?.value ?? ""} inputMode={k === "bp" ? "text" : "decimal"} autoComplete="off"
                onFocus={() => r?.quote && onOpen(`reading:${k}`, r.quote)} onBlur={(e) => { set(k, e.target.value); }} onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()} />
              <small>{unitOf({ kind: k, value: r?.value ?? "" })}</small>
            </label>
          );
        })}
        {!more && show.length < KINDS.length && <button className="act" onClick={() => setMore(true)}>More</button>}
      </div>
      {(sugar && !sugar.context) || odd.length > 0 || shown ? (
        <div className="under">
          {shown && <p className="said">Heard: “{shown.quote}”</p>}
          {sugar && !sugar.context && <div className="ask"><span className="hole">sugar taken when?</span><Pick label="" options={SUGAR_TIMES} onPick={(c) => onChange("sugar", { ...sugar, context: c })} /></div>}
          {odd.map((r) => <p key={r.kind} className="odd">{READINGS[r.kind].label} {r.value} does not look like a full reading. Please check it.</p>)}
        </div>
      ) : null}
    </section>
  );
}
