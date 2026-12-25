/** Opens a photo or the first pages of a PDF on this device, as pictures small enough to send. */
const EDGE = 2200;

function fit(w: number, h: number) { const k = Math.min(1, EDGE / Math.max(w, h)); return [Math.round(w * k), Math.round(h * k)]; }
const canvas = (w: number, h: number) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };

export async function openPages(f: File): Promise<HTMLCanvasElement[]> {
  if (f.type === "application/pdf") {
    const pdfjs = await import("pdfjs-dist");
    pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
    const doc = await pdfjs.getDocument({ data: await f.arrayBuffer() }).promise.catch(() => { throw new Error("This PDF could not be opened. It may need a password. Send a photo of the page instead."); });
    const out: HTMLCanvasElement[] = [];
    for (let i = 1; i <= Math.min(doc.numPages, 3); i++) {
      const page = await doc.getPage(i);
      const base = page.getViewport({ scale: 1 });
      const view = page.getViewport({ scale: Math.min(2.4, EDGE / Math.max(base.width, base.height)) });
      const c = canvas(Math.round(view.width), Math.round(view.height));
      await page.render({ canvas: c, viewport: view }).promise;
      out.push(c);
    }
    return out;
  }
  const img = await createImageBitmap(f).catch(() => { throw new Error("This photo could not be opened. Try a JPG, a PNG or a PDF."); });
  const [w, h] = fit(img.width, img.height);
  const c = canvas(w, h);
  c.getContext("2d")!.drawImage(img, 0, 0, w, h);
  return [c];
}

/** Covers are painted into the picture itself, so what is under them is gone before it is sent. */
export type Box = { x: number; y: number; w: number; h: number };
export function seal(page: HTMLCanvasElement, boxes: Box[]): Promise<Blob> {
  const c = canvas(page.width, page.height);
  const g = c.getContext("2d")!;
  g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);
  g.drawImage(page, 0, 0);
  g.fillStyle = "#000";
  for (const b of boxes) g.fillRect(b.x * c.width, b.y * c.height, b.w * c.width, b.h * c.height);
  return new Promise((ok) => c.toBlob((b) => ok(b!), "image/jpeg", 0.88));
}
