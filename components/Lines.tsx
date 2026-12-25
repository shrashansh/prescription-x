"use client";
import { useState } from "react";
import type { Line } from "@/lib/note";

const WHO: Record<string, string> = { patient: "The patient", relative: "A relative", doctor: "You" };

type Props = {
  title: string; lines: Line[]; started: boolean; gap?: boolean; open: string | null; big?: boolean;
  onOpen: (id: string | null, quote?: string) => void; onAdd: (text: string) => void;
  onEdit: (id: string, text: string) => void; onRemove: (id: string) => void; suggestions?: string[]; say?: string;
};

/** One heading, with its lines running on after it the way they do on paper. */
export function Lines({ title, lines, started, gap, open, onOpen, onAdd, onEdit, onRemove, suggestions = [], say = "You often write", big }: Props) {
  const [adding, setAdding] = useState(false);
  const shown = lines.find((l) => l.id === open);
  return (
    <section className={big ? "row row-big" : "row"}>
      <h3>{title}</h3>
      <div className="run">
        {lines.map((l, i) => (
          <span key={l.id} className="bit">
            <button className={`line ${l.src}`} aria-expanded={open === l.id} onClick={() => onOpen(open === l.id ? null : l.id, l.quote)}>{i ? softStart(l.text) : l.text}</button>
          </span>
        ))}
        {lines.length > 0 && !adding && <button className="plus" onClick={() => setAdding(true)} aria-label={`Add to ${title}`}>+</button>}
        {!lines.length && !adding && (
          <button className={started && gap ? "hole" : "rule"} onClick={() => setAdding(true)} aria-label={`${title}: ${started ? "not heard, fill in" : "fill in"}`}>{started && gap ? "not heard" : ""}</button>
        )}
      </div>
      {shown && (
        <div className="under">
          <p className="said">{shown.src === "paper" ? "From their old papers." : shown.quote ? <>{shown.src === "doctor" ? "Your line" : WHO[shown.by ?? ""] ?? "Heard"}: “{shown.quote}”</> : "You wrote this."}</p>
          <Entry key={shown.id} start={shown.text} label={`Change ${title}`} action="Change" onDone={(t) => { if (t && t !== shown.text) onEdit(shown.id, t); onOpen(null); }} />
          <button className="act bad" onClick={() => { onRemove(shown.id); onOpen(null); }}>Strike it off</button>
        </div>
      )}
      {adding && (
        <div className="under">
          <Entry label={title} action="Write" focus onDone={(t) => { if (t) onAdd(t); setAdding(false); }} />
          {suggestions.length > 0 && <Pick label={say} options={suggestions} onPick={(s) => { onAdd(s); setAdding(false); }} />}
        </div>
      )}
    </section>
  );
}

export function Entry({ start = "", label, action, onDone, focus, list, hint }: { start?: string; label: string; action: string; onDone: (t: string) => void; focus?: boolean; list?: (q: string) => string[]; hint?: string }) {
  const [t, setT] = useState(start);
  const found = list ? list(t) : [];
  return (
    <form className="entry" onSubmit={(e) => { e.preventDefault(); onDone(t.trim()); }}>
      <input className="pen" aria-label={label} placeholder={hint} value={t} autoFocus={focus} autoComplete="off" onChange={(e) => setT(e.target.value)} onKeyDown={(e) => e.key === "Escape" && onDone("")} />
      <button className="act">{action}</button>
      {found.length > 0 && <Pick label="" options={found} onPick={onDone} />}
    </form>
  );
}

/** "Fever, body ache, no cough": only the first item of a run keeps its capital. */
const softStart = (t: string) => (/^[A-Z][a-z]*( |$)/.test(t) ? t[0].toLowerCase() + t.slice(1) : t);

/** Printed options that the doctor circles, as on a lab form. */
export function Pick({ label, options, value, onPick, children }: { label: string; options: string[]; value?: string; onPick: (v: string) => void; children?: React.ReactNode }) {
  return (
    <div className="pick" role="group" aria-label={label || "Matches"}>
      {label && <span className="pick-label">{label}</span>}
      <div>{options.map((o) => <button type="button" key={o} aria-pressed={value === undefined ? undefined : value === o} className={value === o ? "ring" : ""} onClick={() => onPick(o)}>{o}</button>)}{children}</div>
    </div>
  );
}
