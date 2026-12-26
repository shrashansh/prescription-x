import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Architecture: Prescription X" };

type Step = { by: "model" | "code" | "doctor"; blocks: string[]; does: string };
const STEPS: Step[] = [
  { by: "model", blocks: ["Speech to text"], does: "ElevenLabs turns the talk into words, live. A recording runs beside it as a backup." },
  { by: "code", blocks: ["Hide names"], does: "Names, phones and IDs become tags in the browser. The server checks again." },
  { by: "model", blocks: ["Story", "Desk", "Plan"], does: "Three agents read side by side. Story takes complaints, history and allergies. Desk takes readings, examination and tests. Plan takes diagnosis, medicines and advice, and runs only when the talk ends." },
  { by: "code", blocks: ["Find the proof"], does: "Each line must quote the talk, and each dose must match its words. If not, it stays off the sheet." },
  { by: "model", blocks: ["Second reader"], does: "Checks the main lines against the talk. It can take a line off, never add one." },
  { by: "code", blocks: ["Safety checks"], does: "Allergies, the same ingredient twice, and strengths a medicine does not come in. These hold the print." },
  { by: "doctor", blocks: ["The doctor"], does: "Finishes in one line, settles anything unclear, and prints. Their entries always win." },
];

const WHY: [string, string][] = [
  ["Narrow agents", "Each has fewer rules to follow. If one fails, the rest of the sheet still arrives."],
  ["Code runs the agents", "They never talk to each other, so every line can be traced to the words behind it."],
  ["Safety is not left to a model", "The same prescription gets the same warning every time."],
  ["Two more agents, only when needed", "One reads the doctor’s closing line. One reads old papers, twice, and marks where the readings differ."],
  ["No database", "What the app learns about a doctor stays in that doctor’s browser."],
];

export default function Architecture() {
  return (
    <div className="exam">
      <header className="exam-head">
        <Link href="/" className="act">Back to the pad</Link>
        <h1>Architecture</h1>
        <p>Models read. Plain code checks. The doctor decides.</p>
      </header>
      <main>
        <p className="flow-key"><span className="block model">AI model</span><span className="block code">Plain code</span></p>
        <ol className="flow">
          {STEPS.map((s) => (
            <li key={s.blocks[0]}>
              <div className="flow-blocks">{s.blocks.map((b) => <span key={b} className={`block ${s.by}`}>{b}</span>)}</div>
              <p>{s.does}</p>
            </li>
          ))}
        </ol>
        <section className="assume">
          <h2>Why it is built this way</h2>
          <ul>{WHY.map(([t, d]) => <li key={t}><b>{t}.</b> {d}</li>)}</ul>
        </section>
      </main>
    </div>
  );
}
