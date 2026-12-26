// Stands in for OpenAI and ElevenLabs so the whole app can be driven without keys.
import http from "node:http";
import fs from "node:fs";
let live = false;
const L = (text, quote, by = "patient") => ({ text, quote, by });
const M = (o) => ({ target_id: null, status: "new", strength: null, strength_quote: null, frequency: null, frequency_quote: null, duration: null, duration_quote: null, timing: null, timing_quote: null, replaced: null, ...o });
const empty = () => ({ allergy_status: "not_heard", allergies: [], complaints: [], history: [], exam: [], diagnosis: [], tests: [], advice: [], follow_up: [], medicines: [], not_placed: [] });
const VISITS = [
  [/teen din se bukhar hai, badan/, { ...empty(), allergy_status: "stated", allergies: [L("Sulfa (rash)", "sulfa ki dawai se inko daane nikal aate hain", "relative")],
    complaints: [L("Fever × 3 days", "teen din se bukhar hai", "relative"), L("Body ache", "badan toot raha hai", "relative"), L("No cough", "Khansi nahi hai"), L("Sore throat", "gala dard karta hai")],
    history: [L("On BP treatment", "BP ki goli leti hain", "relative"), L("Diabetes", "sugar ki bimari hai", "relative")],
    advice: [L("Warm fluids", "garam paani peete rahiye", "doctor")], follow_up: [L("After 3 days", "Teen din baad dikhana", "doctor")],
    medicines: [M({ name: "Telma", quote: "Telma 40", status: "current", strength: "40 mg", strength_quote: "Telma 40", frequency: "1-0-0", frequency_quote: "roz subah ek" }), M({ name: "Combiflam", quote: "Combiflam le leti hoon", status: "current", timing: null })],
    not_placed: [L("Knee pain", "ghutne ke dard ke liye")] }],
  [/kaan mein bahut dard/, { ...empty(), allergy_status: "stated", allergies: [L("Mox (rash)", "Mox li thi toh poore sharir pe rash")],
    complaints: [L("Ear pain × 2 days", "Do din se kaan mein bahut dard"), L("No fever", "bukhar nahi hai")], exam: [L("Eardrum red", "kaan ka parda laal hai", "doctor")],
    medicines: [M({ name: "Dolo", quote: "Dolo 500", strength: "650 mg", strength_quote: "nahi, 650 de do", frequency: "BD", frequency_quote: "din mein do baar", duration: "3 days", duration_quote: "teen din", replaced: "500 mg" })] }],
];
VISITS.push([/Ghar pe naapi thi|inka weight 78/, { ...empty(), history: [L("Tingling in legs at night", "Pair mein jhunjhuni rehti hai raat ko"), L("Type 2 diabetes", "Glycomet 500 le rahe hain")], advice: [],
  tests: [L("HbA1c", "HbA1c aur creatinine", "doctor"), L("Creatinine", "creatinine karwa lo", "doctor")], follow_up: [L("After 1 month", "Ek mahine baad aana", "doctor")],
  readings: [{ kind: "weight", value: "78", context: null, quote: "weight 78", when: "today_here" }, { kind: "bp", value: "150/90", context: null, quote: "150 by 90", when: "today_here" }, { kind: "sugar", value: "160-170", context: "fasting", quote: "khali pet shayad 160 ya 170 thi", when: "elsewhere" }],
  medicines: [M({ name: "Glycomet", quote: "Glycomet 500 le rahe hain", status: "current", strength: "500 mg", strength_quote: "Glycomet 500", frequency: "BD", frequency_quote: "subah shaam" })] }]);
VISITS.push([/Pan ya Pan D/, { ...empty(), complaints: [L("Acidity × 2 days", "do din se acidity")], medicines: [M({ name: "Pan D", quote: "Pan ya Pan D", could_be: ["Pan"] })] }]);
VISITS.push([/PLANDOWN/, { ...empty(), complaints: [L("Headache", "sir dard hai")], medicines: [M({ name: "Dolo", quote: "Dolo" })] }]);
const lab = (test, value, unit, range) => ({ test, value, unit, range, clear: true });
const med = (name, strength, frequency, duration = null) => ({ name, strength, frequency, duration, clear: true });
let n = 0;
const PAPERS = [
  { kind: "report", date: "12 Nov 2026", person: "Ramesh Sharma", from: "Sample Diagnostics", medicines: [], notes: [], labs: [lab("HbA1c", "8.4", "%", "4.0 - 5.6"), lab("Fasting Blood Sugar", "168", "mg/dL", "70 - 100"), lab("Serum Creatinine", "1.1", "mg/dL", "0.7 - 1.3"), lab("LDL Cholesterol", "131", "mg/dL", "< 100"), lab("TSH", "2.8", "uIU/mL", "0.4 - 4.0")] },
  { kind: "prescription", date: "20/8/26", person: "Ramesh Sharma", from: "Dr. A. Sample", labs: [], notes: [{ text: "T2DM, HTN", clear: true }], medicines: [med("Glycomet", "500 mg", "1-0-1"), med("Telma", "40 mg", "1-0-0"), med("Zerodol P", null, "1-0-1", "5 days")] },
];
const LINES = [
  [/Viral fever, gala laal/, { ...empty(), diagnosis: [L("Viral fever", "Viral fever", "doctor")], exam: [L("Throat congested", "gala laal", "doctor")],
    medicines: [M({ name: "Dolo", quote: "Dolo 650", strength: "650 mg", strength_quote: "Dolo 650", frequency: "TDS", frequency_quote: "teen baar", duration: "3 days", duration_quote: "3 din" }), M({ target_id: "med:combiflam", name: "Combiflam", quote: "Combiflam band", status: "stop" })], remove_ids: [], set_names: [] }],
  [/Ear infection, Augmentin/, { ...empty(), diagnosis: [L("Ear infection", "Ear infection", "doctor")], medicines: [M({ name: "Augmentin", quote: "Augmentin 625 BD 5 din", strength: "625 mg", strength_quote: "Augmentin 625", frequency: "BD", frequency_quote: "BD", duration: "5 days", duration_quote: "5 din" })], remove_ids: [], set_names: [] }],
  [/viral wala set/, { ...empty(), diagnosis: [L("Viral fever", "viral", "doctor")], remove_ids: [], set_names: ["Viral"] }],
];
http.createServer(async (req, res) => {
  const parts = []; for await (const c of req) parts.push(c);
  const send = (o, s = 200) => { res.writeHead(s, { "content-type": "application/json" }); res.end(JSON.stringify(o)); };
  if (req.url === "/live") { live = true; return send({}); }
  if (req.url.includes("single-use-token")) return live ? send({ token: "t" }) : send({ detail: "off" }, 500); // off forces the recording backup
  if (req.url.includes("speech-to-text")) { console.log("STT", Buffer.concat(parts).length); return send({ text: "Viral fever, gala laal, Dolo 650 teen baar 3 din, Combiflam band" }); }
  const b = JSON.parse(Buffer.concat(parts).toString());
  fs.appendFileSync("shots/sent.log", JSON.stringify({ to: b.text.format.name, text: typeof b.input === "string" ? b.input : "photo" }) + "\n");
  if (/FAILNOW/.test(b.input) || (/PLANDOWN/.test(b.input) && b.text.format.name === "visit_plan")) return send({ error: { message: "quota" } }, 429);
  const answer = (raw) => setTimeout(() => send({ id: "r", object: "response", status: "completed", output: [{ type: "message", role: "assistant", id: "m", status: "completed", content: [{ type: "output_text", text: JSON.stringify(raw), annotations: [] }] }] }), 500);
  if (b.text.format.name === "paper") {
    const p = structuredClone(PAPERS[Buffer.byteLength(b.input[0].content[1].image_url) > 130000 ? 0 : 1]);
    if (p.kind === "prescription" && n++ % 2) p.medicines[2].name = "Zerodol SP"; // the second reading differs
    fs.writeFileSync("shots/sent-paper.jpg", Buffer.from(b.input[0].content[1].image_url.split(",")[1], "base64"));
    console.log("PAPER", p.kind, b.input[0].content[1].image_url.length);
    return answer(p);
  }
  if (b.text.format.name === "claim_check") return answer({ results: JSON.parse(b.input.split("<claims>")[1].split("</claims>")[0]).map((c) => ({ id: c.id, verdict: /diabetes/i.test(c.claim) ? "goes_further" : "states_it" })) });
  const isLine = b.text.format.name === "doctor_line";
  const words = isLine ? b.input.split("<doctor_line>")[1] : b.input;
  const hit = (isLine ? LINES : VISITS).find(([re]) => re.test(words));
  const raw = structuredClone(hit?.[1] ?? { ...empty(), remove_ids: [], set_names: [] });
  const has = (x) => words.includes(x.quote);
  if (!isLine) { for (const k of ["allergies", "complaints", "advice", "follow_up", "medicines", "tests", "not_placed", "history", "readings"]) raw[k] = (raw[k] ?? []).filter((x) => has(x) || /sugar ki bimari/.test(x.quote)); if (!raw.allergies.length) raw.allergy_status = "not_heard"; }
  answer(isLine ? raw : Object.fromEntries(Object.keys(b.text.format.schema.properties).map((k) => [k, raw[k] ?? []])));
}).listen(4010, () => console.log("mock ready"));
