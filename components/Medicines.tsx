"use client";
import { useState } from "react";
import { findMedicine, searchMedicines, strengthUnit } from "@/lib/medicines";
import { doctorField, medKey, parseTypedMedicine, type Check, type Med, type Note } from "@/lib/note";
import { medFromUsual, usuallyFor, type MedSet, type Profile, type Usual } from "@/lib/profile";
import { Entry, Pick } from "./Lines";

const FIELDS = ["strength", "frequency", "duration", "timing"] as const;
type FieldName = (typeof FIELDS)[number];
const CHOICES: Record<Exclude<FieldName, "strength">, string[]> = {
  frequency: ["1-0-0", "0-0-1", "1-0-1", "1-1-1", "SOS"],
  duration: ["3 days", "5 days", "7 days", "30 days"],
  timing: ["before food", "after food"],
};
const NAMES: Record<FieldName, string> = { strength: "Strength", frequency: "Times a day", duration: "How long", timing: "Food" };
const HOLES: Record<FieldName, string> = { strength: "strength?", frequency: "times a day?", duration: "how long?", timing: "" };

type Props = {
  note: Note; started: boolean; profile: Profile; sets: MedSet[]; checks: Check[]; blocked: boolean; open: string | null;
  onOpen: (id: string | null, quote?: string) => void; onMed: (id: string, change: Partial<Med>) => void;
  onAdd: (m: Med) => void; onRemove: (id: string) => void; onSet: (s: { meds: Usual[] }) => void;
};

export function Medicines(p: Props) {
  const { note, started, checks, open } = p;
  const usually = started ? usuallyFor(p.profile, note) : null;
  const sets = p.sets.filter((s) => s.name !== usually?.set);
  const [adding, setAdding] = useState(false);
  const fresh = note.meds.filter((m) => m.status === "new");
  const taking = note.meds.filter((m) => m.status !== "new");
  // a warning sits under the last medicine it is about
  const order = [...fresh, ...taking].map((m) => m.id);
  const home = (c: Check) => [...c.meds].sort((a, b) => order.indexOf(a) - order.indexOf(b)).find((id) => fresh.some((m) => m.id === id)) ?? c.meds[0];
  const row = (m: Med) => <MedRow key={m.id} m={m} {...p} open={open === m.id} mine={checks.filter((c) => home(c) === m.id)} hot={checks.some((c) => c.level === "stop" && c.meds.includes(m.id))} />;
  return (
    <>
      <section className="rx" aria-label="Medicines">
        <span className="rx-sign" aria-hidden="true">℞</span>
        <div>
          {fresh.map(row)}
          {!fresh.length && !adding && <button className={started ? "hole hole-rx" : "rule"} onClick={() => setAdding(true)} aria-label="Medicines: fill in">{started ? "no medicine heard" : ""}</button>}
          {adding && (
            <Entry label="Medicine" hint="dolo 650 tds 3 days" action="Write" focus list={searchMedicines}
              onDone={(t) => { const m = t && parseTypedMedicine(t); if (m) p.onAdd(m); setAdding(false); }} />
          )}
          {!adding && fresh.length > 0 && <button className="add-med" onClick={() => setAdding(true)}>+ Another medicine</button>}
          {usually && (
            <div className="usually" role="group" aria-label="What you usually write">
              <p>For {usually.dx} you usually write:</p>
              {usually.meds.map((m) => (
                <button key={m.name} className="usually-med" aria-label={`Add ${m.name}`} onClick={() => p.onAdd(medFromUsual(m))}>
                  <span>+ <b>{m.name}</b> {m.strength}</span><span>{m.frequency}</span><span>{m.duration}</span>
                </button>
              ))}
              {usually.meds.length > 1 && <button className="act" onClick={() => p.onSet(usually)}>Add all {usually.meds.length}</button>}
            </div>
          )}
          {started && note.sections.diagnosis.length > 0 && !p.sets.length && p.profile.printed < 3 && <p className="usually-soon">Print the same medicines for an illness three times, and they will be offered here.</p>}
          {sets.length > 0 && <Pick label="Your sets" options={sets.slice(0, 4).map((s) => s.name)} onPick={(n) => p.onSet(sets.find((s) => s.name === n)!)} />}
        </div>
      </section>
      {taking.length > 0 && <section className="row row-taking"><h3>Already takes</h3><div>{taking.map(row)}</div></section>}
    </>
  );
}

function MedRow({ m, open, mine, hot, note, profile, blocked, onOpen, onMed, onRemove }: Omit<Props, "open"> & { m: Med; open: boolean; mine: Check[]; hot: boolean }) {
  const known = findMedicine(m.name);
  const isNew = m.status === "new";
  const usual = profile.usual[medKey(m.name)];
  const need: FieldName[] = isNew ? [...(!known || known.strengths.length ? (["strength"] as const) : []), "frequency", ...(m.frequency?.v === "SOS" ? [] : (["duration"] as const))] : [];
  const quotes = [m, ...FIELDS.map((f) => m[f])].map((x) => x?.quote).filter((q, i, a) => q && a.indexOf(q) === i);
  const lacks = usual && isNew ? FIELDS.filter((f) => !m[f] && usual[f]) : [];
  const cell = (f: FieldName) => {
    const v = m[f];
    if (v) return <span className={`${v.src} ${v.unsure ? "unsure" : ""}`} title={v.unsure ? "Heard unclearly. Check it" : undefined}>{v.v}{v.unsure ? "?" : ""}</span>;
    return need.includes(f) ? <span className="hole">{HOLES[f]}</span> : null;
  };
  const keep = (c: Check) => onMed(c.meds[0], { okd: [...(note.meds.find((x) => x.id === c.meds[0])?.okd ?? []), c.key] });
  return (
    <div className={`med ${m.status === "stop" ? "med-stop" : ""} ${hot ? "med-hot" : ""}`}>
      <button className="med-line" aria-expanded={open} onClick={() => onOpen(open ? null : m.id, m.quote)}>
        <span className="med-what"><b className={m.src}>{m.name}</b> {cell("strength")}{m.was && <s>{m.was}</s>}
          {known && known.salts.join() !== m.name && <small>{known.salts.join(" + ")}</small>}</span>
        <span className="med-when">{m.status === "stop" ? <span className="doctor">stop</span> : cell("frequency")}</span>
        <span className="med-long">{m.status !== "stop" && cell("duration")}{m.timing && <small className={m.timing.src}>{m.timing.v}</small>}</span>
      </button>
      {lacks.length > 0 && !open && (
        <button className="act usual" onClick={() => onMed(m.id, Object.fromEntries(lacks.map((f) => [f, doctorField(usual[f]!)])))}>Your usual: {lacks.map((f) => usual[f]).join(", ")}</button>
      )}
      {mine.map((c) => (
        <div key={c.key} className={`warn ${c.level}`} tabIndex={-1} role={blocked && c.level === "stop" ? "alert" : undefined}>
          {blocked && c.level === "stop" && <p><b>Decide this before printing.</b></p>}
          <p><b>{c.title}{c.title.endsWith("?") ? "" : "."}</b> {c.detail}</p>
          <p className="acts">
            {c.level === "stop" && c.meds.map((id) => { const x = note.meds.find((y) => y.id === id)!; return (
              <button key={id} className="act bad" onClick={() => (x.status === "current" ? onMed(id, { status: "stop", settled: true }) : onRemove(id))}>{x.status === "current" ? `Stop ${x.name}` : `Remove ${x.name}`}</button>); })}
            <button className="act" onClick={() => keep(c)}>{c.level === "stop" ? "Keep it, I have checked" : "Seen"}</button>
          </p>
        </div>
      ))}
      {open && (
        <div className="under">
          <p className="said">{m.src === "paper" ? "From an old paper. You marked it as still taken." : quotes.length ? <>{m.src === "doctor" ? "Your line" : "Heard"}: “{quotes.join("” … “")}”</> : "You wrote this."}</p>
          {FIELDS.map((f) => <Choice key={f} label={NAMES[f]} value={m[f]?.v} options={f === "strength" ? (known?.strengths ?? []).map((s) => `${s} ${strengthUnit(m.name)}`) : CHOICES[f]} onPick={(v) => onMed(m.id, { [f]: v ? doctorField(v) : undefined })} />)}
          <p className="acts">
            {!isNew && <button className="act" onClick={() => onMed(m.id, { status: m.status === "stop" ? "current" : "stop", settled: true })}>{m.status === "stop" ? "Do not stop it" : "Stop this medicine"}</button>}
            <button className="act bad" onClick={() => { onRemove(m.id); onOpen(null); }}>Strike it off</button>
          </p>
        </div>
      )}
    </div>
  );
}

function Choice({ label, value, options, onPick }: { label: string; value?: string; options: string[]; onPick: (v: string) => void }) {
  const [typed, setTyped] = useState(value && !options.includes(value) ? value : "");
  return (
    <Pick label={label} options={options} value={value ?? ""} onPick={(o) => onPick(value === o ? "" : o)}>
      <input className="pen" aria-label={`${label}, other`} placeholder="other" value={typed} onChange={(e) => setTyped(e.target.value)}
        onBlur={() => typed.trim() && typed !== value && onPick(typed.trim())} onKeyDown={(e) => e.key === "Enter" && typed.trim() && onPick(typed.trim())} />
    </Pick>
  );
}
