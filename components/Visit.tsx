"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { readDoctorLine, sendPaper, transcribe, writeNote, type Sent } from "@/lib/calls";
import { alreadyDone } from "@/lib/papers";
import { openPages, seal, type Box } from "@/lib/pages";
import { questionsFor, type Question } from "@/lib/questions";
import { applyLine, blanksIn, checksFor, doctorField, doctorLine, emptyNote, keepParts, medId, mergeHeard, nothingSaid, struck, type Line, type AgentName, type Med, type Note, type Section } from "@/lib/note";
import { learn, loadProfile, medFromUsual, newProfile, rankSets, sampleProfile, saveProfile, type MedSet, type Profile } from "@/lib/profile";
import { SAMPLES } from "@/lib/samples";
import { withoutVoices } from "@/lib/speakers";
import { startRecorder, useListening, type Recorder } from "@/lib/useListening";
import { Entry, Lines, Pick } from "./Lines";
import { Medicines } from "./Medicines";
import { Papers, when, type Slot } from "./Papers";
import { Readings } from "./Readings";
import { PrintSheet, type Patient } from "./PrintSheet";

type Saved = { words: string[]; note: Note; patient: Patient; removed: string[]; slots?: Slot[] };
const DRAFT = "parcha.visit.v1";
const NOBODY: Patient = { name: "", age: "", sex: "" };

export function Visit() {
  const [words, setWords] = useState<string[]>([]);
  const [note, setNote] = useState<Note>(emptyNote);
  const [patient, setPatient] = useState<Patient>(NOBODY);
  const [mine, setMine] = useState<Profile>(newProfile);
  const [sample, setSample] = useState<Profile | null>(null);
  const [slots, setSlots] = useState<Slot[]>([]);
  const [sent, setSent] = useState<Sent | null>(null);
  const [showSent, setShowSent] = useState(false);
  const [skipped, setSkipped] = useState<Set<string>>(new Set());
  const [open, setOpen] = useState<string | null>(null);
  const [quote, setQuote] = useState("");
  const [playing, setPlaying] = useState(false);
  const [writing, setWriting] = useState(false);
  const [say, setSay] = useState("");
  const [hint, setHint] = useState("");
  const [lineState, setLineState] = useState<"idle" | "recording" | "hearing" | "applying">("idle");
  const [problem, setProblem] = useState("");
  const [quietTalk, setQuietTalk] = useState(false);
  const [retry, setRetry] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [offer, setOffer] = useState<MedSet | null>(null);
  const [printed, setPrinted] = useState("");
  const [blocked, setBlocked] = useState(false);
  const [headOpen, setHeadOpen] = useState(false);
  const [sure, setSure] = useState(false);
  const [unfolded, setUnfolded] = useState<Section[]>([]);
  const removed = useRef(new Set<string>());
  const seq = useRef({ sent: 0, shown: 0 });
  const busy = useRef(false);
  const last = useRef({ at: 0, len: 0 });
  const [secs, setSecs] = useState(0);
  const doneAt = useRef(0);
  const visitNo = useRef(0);
  const learnt = useRef(-1);
  const lineRec = useRef<Recorder | null>(null);
  const sheet = useRef<HTMLElement>(null);

  const profile = sample ?? mine;
  const setProfile = (p: Profile) => { if (sample) setSample(p); else { setMine(p); saveProfile(p); } };

  const wordsNow = useRef<string[]>([]);
  const showWords = useCallback((lines: string[]) => { wordsNow.current = lines; setWords(lines); }, []);
  const listen = useListening(showWords, setProblem);
  const listening = listen.mode !== "idle";
  const running = listening || playing;
  const text = words.join("\n");
  const started = words.length > 0;
  const touched = started || slots.length > 0 || note.readings.length > 0;

  useEffect(() => {
    setMine(loadProfile());
    try {
      const d = JSON.parse(sessionStorage.getItem(DRAFT) ?? "null") as Saved | null;
      if (d && (d.words.length || d.slots?.length || d.note.readings?.length)) { wordsNow.current = d.words; setWords(d.words); setNote({ ...emptyNote(), ...d.note, sections: { ...emptyNote().sections, ...d.note.sections } }); setSlots((d.slots ?? []).filter((s) => s.state === "done")); setPatient(d.patient); removed.current = new Set(d.removed); }
    } catch {}
  }, []);
  useEffect(() => {
    try { if (touched) sessionStorage.setItem(DRAFT, JSON.stringify({ words, note, patient, slots: slots.filter((s) => s.state === "done"), removed: [...removed.current] })); } catch {}
  }, [words, note, patient, slots, touched]);

  const names = useRef<string[]>([]);
  names.current = patient.name ? [patient.name] : [];
  const write = useCallback(async (transcript: string, final = true) => {
    const mineNo = ++seq.current.sent;
    const visit = visitNo.current;
    busy.current = true;
    last.current = { at: Date.now(), len: transcript.length };
    setWriting(true);
    try {
      const { note: fresh, checked, silent, sent } = await writeNote(transcript, final, names.current);
      if (visit !== visitNo.current || mineNo < seq.current.shown) return;
      seq.current.shown = mineNo;
      setSent(sent);
      setNote((prev) => mergeHeard(prev, keepParts(prev, fresh, final ? silent : [...silent, "plan"]), removed.current));
      setProblem(silent.length ? `${silent.map((a) => PART_NAME[a]).join(" and ")} did not come back, so that part of the sheet is unchanged.` : final && !checked ? "The second check did not run, so read this one through more carefully." : "");
      setRetry(final && (!checked || silent.length > 0)); setQuietTalk(final && nothingSaid(fresh));
    } catch (e) {
      if (visit === visitNo.current) { setProblem((e as Error).message); setRetry(true); }
    } finally {
      if (mineNo === seq.current.sent) { busy.current = false; setWriting(false); }
    }
  }, []);

  // While people talk, write again once there is something new and the last pass is back.
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => {
      if (!busy.current && text.length - last.current.len >= 40 && Date.now() - last.current.at > 5000) write(text, false);
    }, 700);
    return () => clearInterval(t);
  }, [running, text, write]);

  const finish = (full: string) => { doneAt.current = Date.now(); if (full.trim()) write(full); };

  const stopListening = async () => {
    const lost = await listen.stop();
    if (lost !== null) { const lines = lost.split("\n").filter(Boolean); setWords(lines); finish(lines.join("\n")); }
    else finish(wordsNow.current.join("\n"));
  };

  /** Back to an empty front page. The letterhead and what was learned from printing stay. */
  const reset = async () => {
    if (touched && !sure) { setSure(true); return; }
    setSure(false);
    visitNo.current++; // answers still on their way belong to the old visit
    if (listening) await listen.stop();
    if (lineState === "recording") await lineRec.current?.stop();
    clear(); setLineState("idle"); setHeadOpen(false); setSample(null);
  };

  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const play = (i: number) => {
    const s = SAMPLES[i];
    clear();
    setPatient({ name: s.name ?? "", age: s.age, sex: s.sex });
    const visit = visitNo.current;
    s.papers?.forEach(async (u) => { const b = await fetch(u).then((r) => r.blob()); if (visit === visitNo.current) addPapers([new File([b], u.split("/").pop()!, { type: b.type })], SAMPLE_COVERS[u]); });
    setHint(s.say);
    setPlaying(true);
    let k = 0;
    const step = () => {
      const line = s.lines[k++];
      setWords((w) => [...w, line]);
      if (k >= s.lines.length) { if (timer.current) clearInterval(timer.current); setPlaying(false); finish(s.lines.join("\n")); }
    };
    step();
    timer.current = setInterval(step, 1400);
  };
  useEffect(() => () => { if (timer.current) clearInterval(timer.current); }, []);

  /** Starting to listen keeps whatever the desk has already filled in. */
  function begin() { const keep = { slots, note, patient }; clear(); setSlots(keep.slots); setNote(keep.note); setPatient(keep.patient); wordsNow.current = []; }

  function readPaper(id: string, page: HTMLCanvasElement, boxes: Box[]) {
    const visit = visitNo.current;
    setSlots((s) => s.map((x) => (x.id === id ? { ...x, state: "reading", page: undefined } : x)));
    seal(page, boxes).then(sendPaper).then((paper) => ({ state: "done" as const, paper }), (e: Error) => ({ state: "failed" as const, error: e.message }))
      .then((r) => { if (visit === visitNo.current) setSlots((s) => s.map((x) => (x.id === id ? { ...x, ...r } : x))); });
  }

  /** A photo opens on this device first. It goes nowhere until the names on it have been dealt with. */
  async function addPapers(files: File[], covers?: Box[]) {
    const visit = visitNo.current;
    for (const f of files.slice(0, 6)) {
      try {
        for (const page of await openPages(f)) {
          if (visit !== visitNo.current) return;
          const id = crypto.randomUUID();
          setSlots((s) => [...s, { id, name: f.name, state: "cover", page }]);
          if (covers) readPaper(id, page, covers);
        }
      } catch (e) { const id = crypto.randomUUID(); setSlots((s) => [...s, { id, name: f.name, state: "failed", error: (e as Error).message }]); }
    }
  }

  function clear() {
    visitNo.current++;
    if (timer.current) clearInterval(timer.current);
    seq.current.shown = seq.current.sent;
    busy.current = false;
    removed.current = new Set();
    last.current = { at: 0, len: 0 };
    wordsNow.current = []; setWords([]); setSlots([]); setSent(null); setShowSent(false); setSkipped(new Set()); setQuietTalk(false); setNote(emptyNote()); setPatient(NOBODY); setOpen(null); setQuote(""); setPlaying(false); setWriting(false);
    setSay(""); setHint(""); setProblem(""); setRetry(false); setEditing(null); setOffer(null); setPrinted(""); setBlocked(false); setUnfolded([]);
    try { sessionStorage.removeItem(DRAFT); } catch {}
    window.scrollTo({ top: 0 }); sheet.current?.scrollTo({ top: 0 });
  }

  useEffect(() => {
    if (!listening) { setSecs(0); return; }
    const t = setInterval(() => setSecs((x) => x + 1), 1000);
    return () => clearInterval(t);
  }, [listening]);

  // ---- the doctor's hand ----
  const show = (id: string | null, q?: string) => { setOpen(id); setQuote(id ? q ?? "" : ""); };
  /** Remembers what came off, by id and by its words, so that a later pass cannot bring it back. */
  const strike = (id: string) => {
    removed.current.add(id);
    for (const [k, list] of Object.entries(note.sections)) for (const l of list) if (l.id === id && l.quote) removed.current.add(struck(k as Section, l));
  };
  const remove = (id: string) => {
    strike(id);
    setNote((n) => ({ ...n, meds: n.meds.filter((m) => m.id !== id), asides: n.asides.filter((a) => a.id !== id),
      sections: Object.fromEntries(Object.entries(n.sections).map(([k, l]) => [k, l.filter((x) => x.id !== id)])) as Note["sections"] }));
  };
  const paperLine = (l: Line, on: boolean) => setNote((n) => ({ ...n, sections: { ...n.sections, reports: on ? [...n.sections.reports, l] : n.sections.reports.filter((x) => x.id !== l.id) } }));
  const paperMedicine = (m: Med, on: boolean) => setNote((n) => {
    const old = n.meds.find((x) => x.id === m.id);
    if (!on) return { ...n, meds: n.meds.filter((x) => x.id !== m.id) };
    removed.current.delete(m.id);
    return { ...n, meds: old ? n.meds : [...n.meds, m] };
  });
  const addLine = (k: Section, t: string) => setNote((n) => ({ ...n, sections: { ...n.sections, [k]: k === "followUp" ? [doctorLine(k, t)] : [...n.sections[k].filter((l) => l.id !== doctorLine(k, t).id), doctorLine(k, t)] } }));
  const editLine = (k: Section, id: string, t: string) => {
    strike(id);
    setNote((n) => ({ ...n, sections: { ...n.sections, [k]: n.sections[k].map((l) => (l.id === id ? { ...doctorLine(k, t), quote: l.quote } : l)) } }));
  };
  const changeMed = (id: string, change: Partial<Med>) => setNote((n) => ({ ...n, meds: n.meds.map((m) => (m.id === id ? { ...m, ...change } : m)) }));
  const addMeds = (list: Med[]) => setNote((n) => {
    list.forEach((m) => removed.current.delete(m.id));
    return { ...n, meds: [...n.meds, ...list.filter((m) => !n.meds.some((x) => x.id === m.id))] };
  });
  const setAllergy = (t: string | null) => setNote((n) => ({
    ...n, asides: n.asides.filter((a) => a.why !== "allergy word"),
    allergy: { status: t ? "stated" : "none", src: "doctor", items: [{ id: `allergy:${t ?? "none"}`, text: t ?? "None known", quote: "", src: "doctor" }] },
  }));

  const applySaid = async (saidWords: string) => {
    if (!saidWords.trim()) { setLineState("idle"); return; }
    const visit = visitNo.current;
    setLineState("applying"); setProblem("");
    try {
      const a = await readDoctorLine(saidWords, note, profile.sets.map((s) => s.name), names.current);
      if (visit !== visitNo.current) return;
      a.remove.forEach(strike);
      for (const [from, to] of Object.entries(a.targets)) if (from !== to) removed.current.add(to);
      a.line.meds.filter((m) => m.status === "stop").forEach((m) => { if (note.meds.some((x) => x.id === (a.targets[m.id] ?? m.id) && x.status === "new")) removed.current.add(a.targets[m.id] ?? m.id); });
      setNote((n) => applyLine(n, a.line, a.targets, a.remove));
      const picked = profile.sets.filter((s) => a.sets.includes(s.name)).flatMap((s) => s.meds.map(medFromUsual));
      if (picked.length) addMeds(picked);
      setSay(""); setHint("");
      if (!words.length) setWords([`Doctor: ${saidWords}`]);
    } catch (e) { setProblem((e as Error).message); } finally { setLineState("idle"); }
  };
  const talk = async () => {
    if (lineState === "recording") {
      setLineState("hearing");
      try {
        const clip = await lineRec.current!.stop();
        const t = withoutVoices(await transcribe(clip));
        setSay(t);
        await applySaid(t);
      } catch (e) { setProblem((e as Error).message); setLineState("idle"); }
      return;
    }
    try { lineRec.current = await startRecorder(); setLineState("recording"); setProblem(""); }
    catch { setProblem("The microphone is blocked. Allow it in the browser's address bar, or type the line."); }
  };

  const upload = async (f?: File) => {
    if (!f) return;
    begin(); setWriting(true);
    try { const t = await transcribe(f, f.name); const lines = t.split("\n").filter(Boolean); setWords(lines); finish(lines.join("\n")); if (!lines.length) { setWriting(false); setProblem("No words were found in that recording."); } }
    catch (e) { setWriting(false); setProblem((e as Error).message); }
  };

  const answer = (q: Question, o: Question["options"][number]) => {
    const a = o.act;
    setSkipped((s) => new Set(s).add(q.id));
    if (a.do === "strength") changeMed(a.med, { strength: doctorField(a.v) });
    else if (a.do === "rename") {
      const to = medId(a.v);
      if (to !== a.med) { removed.current.add(a.med); removed.current.delete(to); }
      setNote((n) => ({ ...n, meds: n.meds.filter((m) => m.id !== to || m.id === a.med).map((m) => (m.id === a.med ? { ...m, id: medId(a.v), name: a.v, src: "doctor", maybe: undefined } : m)) }));
    }
    else if (a.do === "no allergy") setAllergy(null);
    else if (a.do === "write allergy") show("allergy");
    else { if (a.do === "history") addLine("history", a.v); remove(a.aside); }
  };

  const blanks = useMemo(() => blanksIn(note), [note]);
  const checks = useMemo(() => checksFor(note), [note]);
  const stops = checks.filter((c) => c.level === "stop");
  const sets = useMemo(() => rankSets(profile, note), [profile, note]);
  const often = Object.entries(profile.dx).sort((a, b) => b[1] - a[1]).map(([d]) => d).slice(0, 5);

  const print = () => {
    if (stops.length) {
      setBlocked(true);
      const w = sheet.current?.querySelector<HTMLElement>(".warn.stop");
      w?.scrollIntoView({ block: "center" }); w?.focus({ preventScroll: true });
      return;
    }
    const secs = doneAt.current ? Math.round((Date.now() - doneAt.current) / 1000) : 0;
    const again = learnt.current === visitNo.current;
    learnt.current = visitNo.current;
    const r = learn(profile, note, again);
    setProfile(r.profile); if (!again) setOffer(r.offer);
    setPrinted(secs && secs < 3600 ? `Ready ${secs} seconds after the talking stopped.` : "Sent to the printer.");
    setTimeout(() => window.print(), 50);
  };

  const rowFor = (k: Section, title: string, extra: { gap?: boolean; suggestions?: string[]; say?: string; big?: boolean } = {}) => (
    <Lines key={k} title={title} lines={note.sections[k]} started={started} open={open} onOpen={show} onAdd={(t) => addLine(k, t)} onEdit={(id, t) => editLine(k, id, t)} onRemove={remove} {...extra} />
  );
  // Headings with nothing under them fold into one line, so the sheet holds only what matters.
  const QUIET: [Section, string][] = [["complaints", "Complains of"], ["history", "History"], ["exam", "On examination"], ["advice", "Advice"]];
  const empty = QUIET.filter(([k]) => started && !note.sections[k].length && !unfolded.includes(k));
  const quietRow = (k: Section) => { const q = QUIET.find(([x]) => x === k)!; return empty.includes(q) ? null : rowFor(k, q[1]); };
  const allergyOpen = open === "allergy";
  const ready = !started && !running && editing === null;
  const idle = ready && !touched;
  const h = profile.head;
  const papers = slots.flatMap((s) => (s.paper ? [s.paper] : []));
  const repeats = note.sections.tests.flatMap((t) => { const d = alreadyDone(t.text, papers); return d ? [{ t, ...d }] : []; });
  const young = patient.age !== "" && +patient.age < 18;
  const asks = useMemo(() => questionsFor(note, profile, skipped), [note, profile, skipped]);
  const asking = started && !running && !writing && lineState === "idle" ? asks[0] : undefined;
  const leftOff = note.asides.filter((a) => !(a.why === "guess" && a.topic === "history"));
  const used = useMemo(() => quotesOf(note), [note]);

  return (
    <>
      <div className={`app ${idle ? "app-idle" : ""}`}>
        <aside className="copy" aria-label="What was said">
          <header className="brand">
            <h1>Prescription X</h1>
            <nav>
              <Link href="/tests">Test sheet</Link>
              <Link href="/assumptions">Assumptions</Link>
              <Link href="/architecture">Architecture</Link>
            </nav>
            <div className="days" role="group" aria-label="See it on">
              <span aria-hidden="true">See it on</span>
              <button aria-pressed={!sample} onClick={() => setSample(null)}>Day 1</button>
              <button aria-pressed={!!sample} onClick={() => setSample(sampleProfile())}>Day 30</button>
            </div>
          </header>

          <div className="copy-body">
            {idle && <p className="promise">It writes what was said, and leaves a blank where nothing was.</p>}
            {sample && idle && <p className="aside-note">This is a made-up doctor’s pad after 30 days. It knows their sets and usual doses.</p>}
            {idle && (
              <>
                <h2>Pick a made-up patient to see it work</h2>
                <ol className="queue">
                  {SAMPLES.map((s, i) => (
                    <li key={s.token}><button onClick={() => play(i)}>
                      <span className="token">{s.token}</span>
                      <span><q>{s.opens}</q><small>{s.title}. {s.note}.</small></span>
                      <span className="play">Play</span>
                    </button></li>
                  ))}
                </ol>
                <div className="own"><p>Or use your own:</p><button className="act" onClick={() => setEditing("")}>Paste a conversation</button><label className="act file">Upload a recording<input type="file" accept="audio/*,video/mp4,video/webm" onChange={(e) => { upload(e.target.files?.[0]); e.target.value = ""; }} /></label><label className="act file">Add old papers<input type="file" multiple accept="image/jpeg,image/png,image/webp,application/pdf" onChange={(e) => { void addPapers([...(e.target.files ?? [])]); e.target.value = ""; }} /></label></div>
              </>
            )}
            {ready && touched && (
              <div className="fine"><p>The desk work is on the sheet. Start when the patient sits down.</p>
                <p><button className="act" onClick={() => setEditing("")}>Paste a conversation</button></p><p><button className="act" onClick={clear}>Start over</button></p></div>
            )}
            {editing !== null && (
              <div className="paste">
                <label htmlFor="conv">What was said, in any mix of Hindi and English</label>
                <textarea id="conv" value={editing} autoFocus onChange={(e) => setEditing(e.target.value)} placeholder={"Doctor: Kya takleef hai?\nPatient: Do din se pet dard hai…"} />
              </div>
            )}
            {!ready && editing === null && (
              <>
                {listen.mode === "recording" && <p className="aside-note">Live words are not available, but the visit is being recorded. The prescription will fill when you stop.</p>}
                <Transcript words={words} quote={quote} used={used} partial={listen.partial} />
                {sent && !running && (
                  <div className="sent">
                    <button className="act" aria-expanded={showSent} onClick={() => setShowSent(!showSent)}>{showSent ? "Hide" : "See"} what was sent to OpenAI</button>
                    <span>{sent.hidden.length ? `${sent.hidden.length} personal detail${sent.hidden.length > 1 ? "s" : ""} hidden first` : "No personal details found to hide"}</span>
                    {showSent && <SentText text={sent.text} />}
                  </div>
                )}
                {leftOff.length > 0 && !running && (
                  <section className="left" aria-label="Left off the prescription">
                    <h2>Left off the prescription</h2>
                    <ul>{leftOff.map((a) => (
                      <li key={a.id}>
                        <p>{a.why === "no source" ? <><b>{a.text}.</b> Could not find it in the talk.</> : a.why === "denied" ? <><b>{a.text}.</b> The talk says no: “{a.quote}”</> : a.why === "guess" && a.topic === "complaints" ? <><b>{a.text}.</b> The second check could not confirm this: “{a.quote}”</> : a.why === "guess" ? <><b>{a.text}.</b> A guess, not something the doctor said{a.quote && <>: “{a.quote}”</>}</> : <><b>{a.text}.</b> “{a.quote}”</>}</p>
                        <p className="acts">
                          {a.why === "missed" ? null : a.why === "allergy word" ? <button className="act" onClick={() => show("allergy")}>Write the allergy</button>
                            : <button className="act" onClick={() => { addLine(a.topic === "complaints" ? "complaints" : "history", a.text); remove(a.id); }}>Put it on</button>}
                          <button className="act" onClick={() => remove(a.id)}>Leave it</button>
                        </p>
                      </li>))}</ul>
                  </section>
                )}
              </>
            )}
          </div>

          <footer className="copy-foot">
            {ready && <button className="slab" onClick={() => { begin(); listen.start(); }}><Mic /> <span>Start listening</span></button>}
            {ready && <p className="fine consent">Use made-up patients only, and tell people before you record. Voice goes to ElevenLabs as spoken. Names, phones and IDs it spots are hidden before the words go to OpenAI. Our server stores nothing.</p>}
            {listening && (
              <button className="slab slab-stop" disabled={listen.mode === "finishing" || listen.mode === "starting"} onClick={stopListening}>
                <span>{listen.mode === "starting" ? "Opening the microphone" : listen.mode === "finishing" ? "Catching the last words" : "Stop listening"}</span>
                <span className="clock" aria-hidden="true">{Math.floor(secs / 60)}:{String(secs % 60).padStart(2, "0")}</span>
              </button>
            )}
            {editing !== null && (
              <div className="pair">
                <button className="slab" disabled={editing.trim().length < 8} onClick={() => { const l = editing.split("\n").map((x) => x.trim()).filter(Boolean); setWords(l); setEditing(null); finish(l.join("\n")); }}>Write the prescription</button>
                <button className="act" onClick={() => setEditing(null)}>Cancel</button>
              </div>
            )}
            {started && !running && editing === null && (
              <div className="pair pair-after"><button className="slab" onClick={clear}>Next patient</button><button className="act" onClick={() => setEditing(text)}>Correct these words</button></div>
            )}
          </footer>
        </aside>

        <button className="act reset" onClick={reset} onBlur={() => setSure(false)} disabled={listen.mode === "starting" || listen.mode === "finishing"}>{sure ? "Clear this visit?" : "Reset"}</button>
        <main className="sheet-col">
          <article className="pad" ref={sheet} aria-label="Prescription">
            <button className="head" onClick={() => setHeadOpen(!headOpen)} aria-expanded={headOpen}>
              <span><b>{h.doctor || "Your name here"}</b><small>{h.doctor ? [h.degree, h.reg].filter(Boolean).join(", ") : "Tap to set up the letterhead"}</small></span>
              {(h.clinic || h.address) && <span><b>{h.clinic}</b><small>{h.address}</small></span>}
            </button>
            {headOpen && (
              <div className="head-form">
                {([["doctor", "Doctor’s name"], ["degree", "Degrees"], ["reg", "Registration number"], ["clinic", "Clinic"], ["address", "Address and timings"]] as const).map(([k, l]) => (
                  <label key={k}>{l}<input className="pen" value={h[k]} onChange={(e) => setProfile({ ...profile, head: { ...h, [k]: e.target.value } })} /></label>
                ))}
                <button className="act" onClick={() => setHeadOpen(false)}>Done</button>
              </div>
            )}
            <div className="who">
              <label className="grow">Name<input className="pen" value={patient.name} onChange={(e) => setPatient({ ...patient, name: e.target.value })} autoComplete="off" /></label>
              <label>Age<input className="pen" value={patient.age} inputMode="numeric" onChange={(e) => setPatient({ ...patient, age: e.target.value })} autoComplete="off" /></label>
              <label>Sex<input className="pen" value={patient.sex} maxLength={2} onChange={(e) => setPatient({ ...patient, sex: e.target.value.toUpperCase() })} autoComplete="off" /></label>
            </div>

            <section className={`row ${note.allergy.status === "stated" ? "row-allergy" : ""}`}>
              <h3>Allergy</h3>
              <div className="run">
                {note.allergy.status === "not heard"
                  ? <button className={started ? "hole" : "rule"} onClick={() => show(allergyOpen ? null : "allergy")} aria-label="Allergy: fill in">{started ? "not heard" : ""}</button>
                  : <button className={`line ${note.allergy.src}`} aria-expanded={allergyOpen} onClick={() => show(allergyOpen ? null : "allergy", note.allergy.items[0]?.quote)}>{note.allergy.items.map((i) => i.text).join(", ")}</button>}
              </div>
              {allergyOpen && (
                <div className="under">
                  {note.allergy.items[0]?.quote && <p className="said">Heard: “{note.allergy.items.map((i) => i.quote).join("” … “")}”</p>}
                  <Entry label="Allergic to" hint="allergic to" action="Write" focus onDone={(t) => { if (t) setAllergy(t); show(null); }} />
                  <Pick label="Or" options={["None known"]} onPick={() => { setAllergy(null); show(null); }} />
                </div>
              )}
            </section>
            {young && <p className="odd">This version is for adults. It does not check doses against a child’s weight.</p>}
            {quietTalk && <p className="calm">Nothing to write yet. No complaint, finding or medicine was said, so the sheet stays empty.</p>}
            <Readings note={note} open={open} onOpen={show} onChange={(kind, r) => setNote((n) => { if (!r) removed.current.add(`reading:${kind}`); return { ...n, readings: [...n.readings.filter((x) => x.kind !== kind), ...(r ? [r] : [])] }; })} />
            {quietRow("complaints")}{quietRow("history")}
            <Papers slots={slots} note={note} patient={patient.name} onFiles={(f) => addPapers([...(f ?? [])])} onDrop={(id) => setSlots((s) => s.filter((x) => x.id !== id))} onRead={(id, b) => { const p = slots.find((x) => x.id === id)?.page; if (p) readPaper(id, p, b); }} onLab={paperLine} onMed={paperMedicine} />
            {note.sections.reports.length > 0 && rowFor("reports", "From reports")}
            {quietRow("exam")}
            {rowFor("diagnosis", "Diagnosis", { gap: true, suggestions: often, big: true })}
            <Medicines note={note} started={started} profile={profile} sets={sets} checks={checks} blocked={blocked} open={open} onOpen={show} onMed={changeMed} onAdd={(m) => addMeds([m])} onRemove={remove} onSet={(s) => addMeds(s.meds.map(medFromUsual))} />
            {started && rowFor("tests", "Tests to do", { suggestions: usualTests(profile), say: "Common tests" })}{!started && rowFor("tests", "Tests to do")}
            {repeats.map(({ t, row, date }) => <p key={t.id} className="repeat">Last {row.test}: {row.value} {row.unit}, {when(date)}</p>)}
            {quietRow("advice")}
            {rowFor("followUp", "Come back", { gap: true })}
            {!started && <p className="sign">Signature</p>}
            {empty.length > 0 && <p className="folded">Nothing heard for {empty.map(([k, t]) => <button key={k} className="act" onClick={() => setUnfolded([...unfolded, k])}>{t.toLowerCase()}</button>)}</p>}
            {started && <p className="key"><span>Black: heard in the room</span> <span className="doctor">Blue: written by you</span> <span className="paper-ink">Green: from old papers</span> <span className="hole">not heard</span></p>}
          </article>

          {!idle && (
            <footer className="sheet-foot">
              {problem && <p className="problem" role="alert">{problem} {retry && started && !running && <button className="act" onClick={() => write(text)}>Try again</button>}</p>}
              {offer && <SaveSet offer={offer} onDone={(name) => { if (name) setProfile({ ...profile, sets: [...profile.sets, { ...offer, name }] }); setOffer(null); }} />}
              {printed && !offer && <p className="done" role="status">{printed}</p>}
              {asking && !offer && (
                <div className="question" role="group" aria-label="A question for you">
                  <p><b>{asking.ask}</b>{asking.because && <span>Heard: “{asking.because}”</span>}</p>
                  <div>{asking.options.map((o) => <button key={o.label} className="choice-btn" onClick={() => answer(asking, o)}>{o.label}{o.note && <small>{o.note}</small>}</button>)}
                    <button className="act" onClick={() => setSkipped((s) => new Set(s).add(asking.id))}>Skip</button></div>
                </div>
              )}
              <form className="say" onSubmit={(e) => { e.preventDefault(); applySaid(say); }}>
                <button type="button" className={`mic ${lineState === "recording" ? "on" : ""}`} onClick={talk} disabled={running || lineState === "hearing" || lineState === "applying"}
                  aria-label={lineState === "recording" ? "Done speaking" : "Speak your line"}><Mic /></button>
                <div className="say-line">
                  <input className="pen" aria-label="Your line: diagnosis, medicines, anything to change" value={say} onChange={(e) => setSay(e.target.value)} disabled={lineState !== "idle" || running}
                    placeholder={running ? "You can finish this when they stop" : lineState === "recording" ? "Speak. Tap the mic when done" : lineState === "hearing" ? "Turning it into words" : lineState === "applying" ? "Writing it in" : "Finish in one line: say it or write it"} />
                  {hint && !say && lineState === "idle" && !running && <button key="try" type="button" className="act" onClick={() => setSay(hint)}>Use this patient’s line</button>}
                  {say.trim() && lineState === "idle" && <button key="go" className="act">Write it in</button>}
                </div>
              </form>
              <button className="slab print" onClick={print} disabled={!touched || running || writing}>
                {writing ? "Writing" : "Print"}
                {touched && !writing && !running && <small>{stops.length ? `${stops.length} to decide` : blanks.length ? `${blanks.length} left for your pen` : "nothing missing"}</small>}
              </button>
              <span className="sr" aria-live="polite">{writing ? "Writing the note" : started ? `${blanks.length} blanks, ${stops.length} to decide` : ""}</span>
            </footer>
          )}
          {idle && problem && <p className="problem problem-idle" role="alert">{problem}</p>}
        </main>
      </div>
      <PrintSheet note={note} profile={profile} patient={patient} />
    </>
  );
}

/** The tests a general physician orders most, with this doctor's own first. Offered in a fixed order, not picked for the patient. */
const COMMON_TESTS = ["CBC", "Fasting sugar", "HbA1c", "Urine routine", "TSH", "Lipid profile", "KFT", "LFT", "Dengue NS1", "Malaria test", "Chest X-ray", "ECG"];
const usualTests = (p: Profile) => [...new Set([...Object.entries(p.tests ?? {}).sort((a, b) => b[1] - a[1]).map(([t]) => t), ...COMMON_TESTS])].slice(0, 12);

const PART_NAME: Record<AgentName, string> = { story: "Complaints and history", desk: "Readings and tests", plan: "Diagnosis and medicines" };
/** Where the name sits on the two made-up papers, covered in advance. */
const SAMPLE_COVERS: Record<string, Box[]> = { "/samples/lab-report.jpg": [{ x: 0.17, y: 0.158, w: 0.182, h: 0.04 }], "/samples/old-prescription.jpg": [{ x: 0.115, y: 0.14, w: 0.26, h: 0.045 }] };

const SentText = ({ text }: { text: string }) => (
  <pre>{text.split(/(\[[A-Z]+-[A-Z]+\])/).map((t, i) => (i % 2 ? <mark key={i}>{t}</mark> : t))}</pre>
);

const quotesOf = (n: Note) => [
  ...n.allergy.items, ...Object.values(n.sections).flat(), ...n.readings, ...n.meds, ...n.meds.flatMap((m) => [m.strength, m.frequency, m.duration, m.timing]),
].map((x) => x?.quote ?? "").filter((q) => q.length > 1);

function SaveSet({ offer, onDone }: { offer: MedSet; onDone: (name: string) => void }) {
  return (
    <div className="done">
      <p>You have written {offer.meds.map((m) => m.name).join(" and ")} together three times. Name the set, and next time it takes one tap.</p>
      <Entry start={offer.name} label="Name for this set" action="Save set" onDone={onDone} />
      <button className="act" onClick={() => onDone("")}>No thanks</button>
    </div>
  );
}

/** Words that made it to the prescription are lit, so what was passed over is plain to see. */
function Transcript({ words, quote, used, partial }: { words: string[]; quote: string; used: string[]; partial: string }) {
  const end = useRef<HTMLDivElement>(null);
  const mark = useRef<HTMLElement>(null);
  useEffect(() => { const p = end.current?.closest(".copy-body"); if (p && !quote) p.scrollTop = p.scrollHeight; }, [words.length, partial, quote]);
  useEffect(() => { if (quote) mark.current?.scrollIntoView({ block: "nearest" }); }, [quote]);
  return (
    <div className="words">
      {words.map((w, i) => {
        const tag = w.match(/^([\p{L}\p{M} ]{2,14}):\s*/u);
        const body = tag ? w.slice(tag[0].length) : w;
        return <p key={i} className={/^(doctor|dr)$/i.test(tag?.[1] ?? "") ? "dr" : ""}>{tag && <span className="speaker">{tag[1]}</span>}{paint(body, used, quote).map((b, j) => b.on
          ? <mark key={j} className={b.now ? "now" : ""} ref={b.now ? mark : undefined}>{b.t}</mark> : b.t)}</p>;
      })}
      {partial && <p className="partial">{partial}</p>}
      <div ref={end} />
    </div>
  );
}

function paint(body: string, used: string[], now: string) {
  const low = body.toLowerCase();
  const state = new Uint8Array(body.length);
  const lay = (q: string, v: number) => { const k = q ? low.indexOf(q.toLowerCase()) : -1; if (k >= 0) state.fill(v, k, k + q.length); };
  used.forEach((q) => lay(q, 1));
  lay(now, 2);
  const out: { t: string; on: boolean; now: boolean }[] = [];
  for (let i = 0; i < body.length; ) {
    let j = i;
    while (j < body.length && state[j] === state[i]) j++;
    out.push({ t: body.slice(i, j), on: state[i] > 0, now: state[i] === 2 });
    i = j;
  }
  return out;
}

const Mic = () => <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><rect x="9" y="2.5" width="6" height="12" rx="3" /><path d="M5 11.5a7 7 0 0 0 14 0M12 18.5V22" /></svg>;
