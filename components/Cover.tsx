"use client";
import { useEffect, useRef, useState } from "react";
import type { Box } from "@/lib/pages";

/** The doctor or the desk hides names and numbers on the photo. Nothing is sent until they say so. */
export function Cover({ page, name, onRead, onDrop }: { page: HTMLCanvasElement; name: string; onRead: (boxes: Box[]) => void; onDrop: () => void }) {
  const [boxes, setBoxes] = useState<Box[]>([]);
  const [draft, setDraft] = useState<Box | null>(null);
  const from = useRef<{ x: number; y: number } | null>(null);
  const view = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = view.current;
    if (!c) return;
    const k = Math.min(1, 1100 / page.width);
    c.width = page.width * k; c.height = page.height * k;
    const g = c.getContext("2d")!;
    g.drawImage(page, 0, 0, c.width, c.height);
    g.fillStyle = "#0f2a42";
    for (const b of draft ? [...boxes, draft] : boxes) g.fillRect(b.x * c.width, b.y * c.height, b.w * c.width, b.h * c.height);
  }, [page, boxes, draft]);
  const at = (e: React.PointerEvent) => {
    const r = view.current!.getBoundingClientRect();
    const clamp = (n: number) => Math.max(0, Math.min(1, n));
    return { x: clamp((e.clientX - r.left) / r.width), y: clamp((e.clientY - r.top) / r.height) };
  };
  const box = (a: { x: number; y: number }, b: { x: number; y: number }): Box => ({ x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(a.x - b.x), h: Math.abs(a.y - b.y) });
  return (
    <div className="cover">
      <p><b>Hide the name, phone and address.</b> Drag across them. What you cover is painted over before the photo leaves this device.</p>
      <p className="acts">
        <button className="slab small-slab" onClick={() => onRead(boxes)}>{boxes.length ? "Read it" : "Nothing to hide, read it"}</button>
        <button className="act" onClick={() => setBoxes((b) => [...b, { x: 0, y: 0, w: 1, h: 0.2 }])}>Cover the top</button>
        {boxes.length > 0 && <button className="act" onClick={() => setBoxes((b) => b.slice(0, -1))}>Undo</button>}
        <button className="act" onClick={onDrop}>Do not use this paper</button>
      </p>
      <canvas ref={view} role="img" aria-label={`Photo of ${name}`}
        onPointerDown={(e) => { from.current = at(e); e.currentTarget.setPointerCapture(e.pointerId); }}
        onPointerMove={(e) => { if (from.current) setDraft(box(from.current, at(e))); }}
        onPointerUp={(e) => { if (from.current) { const b = box(from.current, at(e)); if (b.w > 0.01 && b.h > 0.005) setBoxes((x) => [...x, b]); } from.current = null; setDraft(null); }}
        onPointerCancel={() => { from.current = null; setDraft(null); }} />
    </div>
  );
}
