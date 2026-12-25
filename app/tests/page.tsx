"use client";
import { useState } from "react";
import Link from "next/link";
import { readDoctorLine, writeNote } from "@/lib/calls";
import { asLive, CASES } from "@/lib/cases";
import { applyLine } from "@/lib/note";

type Result = { marks: boolean[]; secs: number } | { error: string } | "running";

export default function Tests() {
  const [results, setResults] = useState<Record<number, Result>>({});
  const [on, setOn] = useState(false);

  const [live, setLive] = useState(false);

  const one = async (i: number, voices = live) => {
    const c = CASES[i];
    setResults((r) => ({ ...r, [i]: "running" }));
    const t = performance.now();
    try {
      let { note, sent } = await writeNote(voices ? asLive(c.talk) : c.talk);
      if (c.say) { const a = await readDoctorLine(c.say, note, []); note = applyLine(note, a.line, a.targets, a.remove); }
      setResults((r) => ({ ...r, [i]: { marks: c.checks.map((k) => k.ok(note, sent.text)), secs: (performance.now() - t) / 1000 } }));
    } catch (e) { setResults((r) => ({ ...r, [i]: { error: (e as Error).message } })); }
  };
  const run = async (voices: boolean) => { setOn(true); setLive(voices); setResults({}); for (let i = 0; i < CASES.length; i++) await one(i, voices); setOn(false); };

  const done = Object.values(results).filter((r): r is { marks: boolean[]; secs: number } => typeof r === "object" && "marks" in r);
  const marks = done.flatMap((d) => d.marks);

  return (
    <div className="exam">
      <header className="exam-head">
        <Link href="/" className="act">Back to the pad</Link>
        <h1>{CASES.length} awkward visits</h1>
        <p>All of them are made up. Each goes through the same steps as a real visit and is marked here, misses included. Answers can vary a little between runs. This tests written conversations, not speech recognition.</p>
        <button className="slab" onClick={() => run(false)} disabled={on}>{on ? "Running" : "Run all of them"}</button>
        <p><button className="act" onClick={() => run(true)} disabled={on}>Run them without saying who is the doctor</button>, which is how a live visit arrives.</p>
        <p className="score" aria-live="polite">{!on && marks.length > 0 && `${marks.filter(Boolean).length} of ${marks.length} checks passed. Average ${(done.reduce((s, d) => s + d.secs, 0) / done.length).toFixed(1)} seconds a visit.`}</p>
      </header>
      <main>
        {CASES.map((c, i) => {
          const r = results[i];
          return (
            <section className="case" key={c.title}>
              <div className="case-talk"><h2>{c.title}</h2><p>{c.why}.</p><pre>{live ? asLive(c.talk) : c.talk}</pre>{c.say && <p>The doctor’s line: <span className="doctor">{c.say}</span></p>}</div>
              <div className="case-marks">
                <ul>{c.checks.map((k, j) => {
                  const m = typeof r === "object" && "marks" in r ? r.marks[j] : undefined;
                  return <li key={k.want} className={m === undefined ? "" : m ? "pass" : "miss"}><b>{m === undefined ? "" : m ? "✓" : "✗"}<span className="sr">{m === undefined ? "Not run" : m ? "Pass" : "Miss"}</span></b>{k.want}</li>;
                })}</ul>
                {typeof r === "object" && "error" in r && <p className="problem">{r.error}</p>}
                <button className="act" disabled={on || r === "running"} onClick={() => one(i)}>{r === "running" ? "Running" : "Run this one"}</button>
              </div>
            </section>
          );
        })}
      </main>
    </div>
  );
}
