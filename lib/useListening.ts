"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { CommitStrategy, RealtimeEvents, Scribe, type RealtimeConnection } from "@elevenlabs/client";
import { KEYTERMS } from "./medicines";
import { post, transcribe } from "./calls";
import { linesOf, type Heard } from "./speakers";

type Mode = "idle" | "starting" | "live" | "recording" | "finishing";

/**
 * Live words when possible. A plain recording runs beside it, held in memory only,
 * so that a dropped connection costs the live view and never the visit.
 */
export function useListening(onWords: (lines: string[]) => void, onProblem: (msg: string) => void) {
  const [mode, setMode] = useState<Mode>("idle");
  const [partial, setPartial] = useState("");
  const conn = useRef<RealtimeConnection | null>(null);
  const rec = useRef<Recorder | null>(null);
  const heard = useRef<Heard[]>([]);
  const merged = useRef(new Map<string, string>());
  const dropped = useRef(false);
  const pending = useRef("");
  const settle = useRef<(() => void) | null>(null);

  const start = useCallback(async () => {
    setMode("starting");
    heard.current = []; merged.current = new Map(); pending.current = ""; dropped.current = false; setPartial("");
    try {
      rec.current = await startRecorder();
    } catch {
      setMode("idle");
      onProblem("The microphone is blocked. Allow it in the browser's address bar, or paste the conversation.");
      return;
    }
    const drop = () => { if (!dropped.current) { dropped.current = true; setPartial(""); setMode((m) => (m === "live" || m === "starting" ? "recording" : m)); } settle.current?.(); };
    try {
      const { token, model, keep, base } = await post<{ token: string; model: string; keep: boolean; base: string }>("/api/stt-token", {});
      const voices = model.startsWith("scribe_v3");
      const show = () => onWords(linesOf(heard.current, merged.current));
      const c = Scribe.connect({
        token, modelId: model, baseUri: base, ...(keep ? {} : { enableLogging: false }), commitStrategy: CommitStrategy.VAD, vadSilenceThresholdSecs: 0.8, keyterms: KEYTERMS, diarize: voices,
        microphone: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
      conn.current = c;
      c.on(RealtimeEvents.SESSION_STARTED, () => setMode((m) => (m === "starting" ? "live" : m)));
      c.on(RealtimeEvents.PARTIAL_TRANSCRIPT, (d) => { pending.current = d.text ?? ""; setPartial(d.text ?? ""); });
      c.on(RealtimeEvents.COMMITTED_TRANSCRIPT, (d) => {
        pending.current = ""; setPartial("");
        if (d.text?.trim()) { heard.current.push({ text: d.text.trim(), index: d.segment_index }); show(); }
        // who spoke comes just after the words; do not wait long for it
        if (voices && d.text?.trim()) setTimeout(() => settle.current?.(), 700); else settle.current?.();
      });
      c.on(RealtimeEvents.DIARIZED_TRANSCRIPT, (d) => {
        const h = heard.current.find((x) => x.index !== undefined && x.index === d.segment_index) ?? heard.current.findLast((x) => !x.words && x.text === d.text?.trim());
        if (h) { h.words = d.words; show(); }
        settle.current?.();
      });
      c.on(RealtimeEvents.SPEAKERS_MERGED, (d) => { merged.current.set(d.from_speaker_id, d.to_speaker_id); show(); });
      c.on(RealtimeEvents.ERROR, drop);
      c.on(RealtimeEvents.CLOSE, drop);
    } catch { drop(); }
  }, [onProblem, onWords]);

  /** Resolves with the full text of the recording when live words were lost, otherwise null. */
  const stop = useCallback(async (): Promise<string | null> => {
    setMode("finishing");
    const c = conn.current;
    if (c && !dropped.current) {
      await new Promise<void>((done) => {
        const t = setTimeout(done, 1500);
        settle.current = () => { clearTimeout(t); done(); };
        try { c.commit(); } catch { done(); }
      });
      settle.current = null;
      if (pending.current.trim()) { heard.current.push({ text: pending.current.trim() }); onWords(linesOf(heard.current, merged.current)); }
    }
    const lost = dropped.current || !heard.current.length;
    dropped.current = true;
    try { c?.close(); } catch {}
    conn.current = null;
    const clip = await rec.current?.stop();
    rec.current = null;
    setPartial("");
    let text: string | null = null;
    if (lost && clip) {
      try { text = await transcribe(clip); } catch (e) { onProblem((e as Error).message); }
    }
    setMode("idle");
    return text;
  }, [onProblem, onWords]);

  useEffect(() => () => { try { conn.current?.close(); } catch {} rec.current?.stop(); }, []);
  return { mode, partial, start, stop };
}

export type Recorder = { stop: () => Promise<Blob> };

export async function startRecorder(): Promise<Recorder> {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
  const type = ["audio/webm;codecs=opus", "audio/mp4"].find((t) => MediaRecorder.isTypeSupported(t));
  const r = new MediaRecorder(stream, { ...(type ? { mimeType: type } : {}), audioBitsPerSecond: 32000 });
  const parts: Blob[] = [];
  r.ondataavailable = (e) => parts.push(e.data);
  r.start(1000);
  return {
    stop: () => new Promise((done) => {
      const end = () => { stream.getTracks().forEach((t) => t.stop()); done(new Blob(parts, { type: r.mimeType || "audio/webm" })); };
      if (r.state === "inactive") end(); else { r.onstop = end; r.stop(); }
    }),
  };
}
