import { clean } from "./medicines";

const UNIT: Record<string, number> = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19,
  ek: 1, do: 2, teen: 3, tin: 3, char: 4, chaar: 4, paanch: 5, panch: 5, paach: 5, chhe: 6, chhah: 6, che: 6, chah: 6, cheh: 6,
  saat: 7, aath: 8, nau: 9, das: 10, dus: 10, gyarah: 11, barah: 12, chaudah: 14, pandrah: 15, bees: 20, ikkis: 21,
  pachees: 25, pachis: 25, tees: 30, chalis: 40, chaalis: 40, pachas: 50, pachaas: 50, saath: 60, pachhattar: 75, assi: 80,
  "एक": 1, "दो": 2, "तीन": 3, "चार": 4, "पांच": 5, "पाँच": 5, "छह": 6, "छः": 6, "छे": 6, "सात": 7, "आठ": 8, "नौ": 9, "दस": 10,
  "ग्यारह": 11, "बारह": 12, "चौदह": 14, "पंद्रह": 15, "पन्द्रह": 15, "बीस": 20, "इक्कीस": 21, "पच्चीस": 25, "तीस": 30,
  "चालीस": 40, "पचास": 50, "साठ": 60, "पचहत्तर": 75, "अस्सी": 80,
  dhai: 2.5, dhaai: 2.5, "ढाई": 2.5, dedh: 1.5, "डेढ़": 1.5, aadha: 0.5, aadhi: 0.5, "आधा": 0.5, "आधी": 0.5, half: 0.5,
};
const TENS: Record<string, number> = { twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
const SCALE: Record<string, number> = {
  hundred: 100, sau: 100, so: 100, "सौ": 100, thousand: 1000, hazar: 1000, hazaar: 1000, "हज़ार": 1000, "हजार": 1000,
};
const HALF_MORE = new Set(["sadhe", "saadhe", "saade", "साढ़े", "साढे"]);

const digits = (s: string) => s.replace(/[०-९]/g, (d) => String("०१२३४५६७८९".indexOf(d))).replace(/(\d),(?=\d{3}(?!\d))/g, "$1");
/** "de do" and "likh do" mean "give it" and "write it". That "do" is not a two. */
const GIVE = new Set(["de", "likh", "kar", "laga", "rakh", "bana", "bata", "दे", "लिख", "कर", "लगा", "रख", "बना", "बता"]);
const isGive = (w: string[], i: number) => (w[i] === "do" || w[i] === "दो") && GIVE.has(w[i - 1]);
export const isNumberWord = (w: string) => /\d/.test(digits(w)) || w in UNIT || w in TENS || (w in SCALE && w !== "so");

/** Every number that could reasonably be meant by the words, in English, Hindi or Roman Hindi. */
export function numbersIn(text: string): Set<number> {
  const out = new Set<number>();
  const t = digits(text);
  for (const m of t.matchAll(/\d+(?:\.\d+)?/g)) out.add(parseFloat(m[0]));
  const w = clean(t).split(" ");
  const val = (x?: string) => (x === undefined ? undefined : UNIT[x] ?? TENS[x] ?? (/^\d+(\.\d+)?$/.test(x) ? +x : undefined));
  for (let i = 0; i < w.length; i++) {
    if (isGive(w, i)) continue;
    let j = i;
    let plusHalf = false;
    if (HALF_MORE.has(w[j])) { plusHalf = true; j++; }
    let v = val(w[j]);
    if (v === undefined) continue;
    if (w[j] in TENS && val(w[j + 1]) !== undefined && val(w[j + 1])! < 10 && !(w[j + 1] in TENS)) { v += val(w[j + 1])!; j++; }
    if (plusHalf) v += 0.5;
    out.add(v);
    const scale = SCALE[w[j + 1] ?? ""];
    if (scale) {
      let total = v * scale;
      out.add(total);
      const k = w[j + 2] === "and" ? j + 3 : j + 2;
      const rest = val(w[k]);
      if (rest !== undefined && rest < scale) {
        total += rest;
        const more = val(w[k + 1]);
        if (w[k] in TENS && more !== undefined && more < 10) total += more;
        out.add(total);
      }
    } else if (v >= 1 && v < 20 && w[j + 1] in TENS) {
      // "six fifty" is 650 and "one twenty five" is 125
      const tail = TENS[w[j + 1]];
      const more = val(w[j + 2]);
      out.add(v * 100 + tail + (more !== undefined && more < 10 && !(w[j + 2] in TENS) ? more : 0));
    }
  }
  return out;
}

export type Agreement = "ok" | "unsure" | "mismatch";

const SPANS: [RegExp, number][] = [[/^(din|dino|days?|दिन|दिनों)$/, 1], [/^(haft[aeo]n?|weeks?|हफ़?्त.*)$/, 7], [/^(mah[ie]+n[aeo]n?|months?|महीन.*|माह)$/, 30]];
const spanOf = (w?: string) => SPANS.find(([re]) => re.test(w ?? ""))?.[1];
const WITHIN = /^(mein|me|mai|में)$/;
const wordsOf = (t: string) => clean(digits(t)).split(" ");
const countAt = (w: string[], i: number) => (isGive(w, i) ? undefined : UNIT[w[i]] ?? TENS[w[i]] ?? (/^\d+(\.\d+)?$/.test(w[i] ?? "") ? +w[i] : undefined));

/** Lengths of time in days. "teen din" is 3, and the "din" of "din mein teen baar" is not a length. */
function daysIn(text: string): number[] {
  const w = wordsOf(text);
  return w.flatMap((x, i) => {
    const k = spanOf(x), n = countAt(w, i - 1);
    if (!k || n === undefined || WITHIN.test(w[i + 1] ?? "")) return [];
    return [(n < 10 && w[i - 2] in TENS ? n + TENS[w[i - 2]] : n) * k];
  });
}
/** The words without "3 days" and "3 times", so that neither can pass for a strength. */
const withoutTimes = (text: string) => {
  const w = wordsOf(text);
  return w.filter((_, i) => !(countAt(w, i) !== undefined && (spanOf(w[i + 1]) || /^(baa?r|times?|बार)$/.test(w[i + 1] ?? "")))).join(" ");
};

/** Does the number we are about to print match the words it came from? */
export function numberAgrees(value: string, quote: string): Agreement {
  const want = [...numbersIn(value)];
  if (!want.length) return "ok";
  const length = daysIn(value), said = daysIn(quote);
  if (length.length && said.length) return length.some((n) => said.includes(n)) ? "ok" : "mismatch";
  if (/(mg|mcg|ml|gm|iu)\b|\d\s*g\b/i.test(value)) {
    const left = numbersIn(withoutTimes(quote));
    if (!left.size) return numbersIn(quote).size ? "mismatch" : "unsure";
    const exact = [...digits(value).matchAll(/\d+(?:\.\d+)?/g)].map((m) => +m[0]);
    return (exact.length ? exact : want).every((n) => left.has(n)) ? "ok" : "mismatch";
  }
  const got = numbersIn(quote);
  if (!got.size) return "unsure";
  const days = /day|week|month|din|दिन/i.test(value);
  const reach = new Set(got);
  if (days) for (const g of got) for (const k of [7, 30]) { reach.add(g * k); reach.add(g / k); }
  return want.some((n) => reach.has(n)) ? "ok" : "mismatch";
}

const TIMES: [RegExp, number][] = [
  [/\b(qid|qds|four times|char baar|chaar baar|char bar|4 times|4 baar)\b|चार बार/i, 4],
  [/\b(tds|tid|thrice|three times|teen baar|teen bar|tin bar|3 times|3 baar|1-1-1|subah dopahar)\b|तीन बार|सुबह दोपहर/i, 3],
  [/\b(bd|bid|twice|two times|do baar|do bar|2 times|2 baar|1-0-1|subah sham|subah shaam|subah aur sham|subah aur shaam|subah raat|morning and (evening|night))\b|दो बार|सुबह शाम|सुबह और शाम|सुबह-शाम/i, 2],
  [/\b(od|hs|once|ek baar|ek bar|1 time|raat ko|rat ko|raat mein|sote waqt|sone se pehle|subah|morning|night|bedtime|roz ek|daily one|one daily)\b|एक बार|रात को|रात में|सुबह|सोते/i, 1],
];
export const timesPerDay = (text: string) => TIMES.find(([re]) => re.test(text))?.[1];

/** Medicines taken less often than daily. Printing one of these as a daily dose is the worst slip this app could make. */
type Rare = "alternate" | "days" | "week" | "month";
const FEW = "(?:\\d{1,2}|two|three|four|five|seven|ten|fifteen|teen|tin|chaa?r|paanch|panch|saat|aath|das|dus|pandrah|bees)";
const RARE: [RegExp, Rare][] = [
  [/\b(alternate|every other|every (2nd|second))\b|\bek din ch+h?od|एक दिन छोड़/iu, "alternate"],
  [new RegExp(`\\bevery ${FEW} days|\\b${FEW} din (?:mein|me|mai) (?:ek|1)\\b|\\bhar ${FEW} din|fortnight`, "i"), "days"],
  [/\bweekly\b|\b(once|twice|times?|baa?r) in a week|(?<!\b(?:for|in|after|within) )\b(a|per|each|every) week|\/ ?week|\bhaft[ae] (mein|me|mai|ko)\b|\bhar haft|हफ़?्त[ेा] में|हर हफ़?्त|\b(sun|mon|tues|wednes|thurs|fri|satur)days?\b|\b(som|mangal|budh|guru|shukra|shani|ravi)va+r\b|\bit[vw]a+r\b/iu, "week"],
  [/\bmonthly\b|\b(once|twice|times?|baa?r) in a month|(?<!\b(?:for|in|after|within) )\b(a|per|each|every) month|\bmah[ie]+n[ae] (mein|me|mai)\b|\bhar mah[ie]+n|महीन[ेा] में|हर महीन/iu, "month"],
];
export const rarely = (text: string): Rare | undefined => RARE.find(([re]) => re.test(text))?.[1];
const MORNING = /\b(subah|morning)\b|सुबह/i;
const NIGHT = /\b(raat|rat ko|night|hs|bedtime|sote|sone|shaa?m|evening)\b|रात|सोते|शाम/i;

/** "TDS", "1-1-1" and "teen baar" should all count to three. */
export function frequencyAgrees(value: string, quote: string): Agreement {
  const pattern = value.match(/^(\d)-(\d)-(\d)(?:-(\d))?$/);
  const want = pattern ? pattern.slice(1).filter((x) => x && +x > 0).length : timesPerDay(value);
  const got = timesPerDay(quote);
  const rare = rarely(value), rareSaid = rarely(quote);
  if (rare !== rareSaid) return rare && !rareSaid && got === undefined ? "unsure" : "mismatch";
  if (rare === "days") { const n = [...numbersIn(value)], said = numbersIn(quote); if (n.length && said.size && !n.some((x) => said.has(x))) return "mismatch"; }
  if (rare) return want !== undefined && got !== undefined && want !== got ? "mismatch" : "ok";
  // once a day is not enough to agree on: a night tablet must not print under morning
  if (pattern && want === 1) {
    const am = MORNING.test(quote), pm = NIGHT.test(quote);
    if (am !== pm && (am ? !+pattern[1] : !!+pattern[1])) return "mismatch";
  }
  if (want === undefined || got === undefined) return /sos|zarurat|jarurat|when needed|as needed/i.test(value + quote) ? "ok" : "unsure";
  return want === got ? "ok" : "mismatch";
}

export function normaliseFrequency(v: string): string {
  const s = v.trim();
  if (/^\d-\d-\d(-\d)?$/.test(s)) return s;
  const rare = rarely(s);
  if (rare) {
    if (rare === "days" || /week|month|alternate|every|day\b/i.test(s)) return s;
    if (rare === "alternate") return "alternate days";
    const n = timesPerDay(s) ?? 1;
    return `${n === 1 ? "once" : n === 2 ? "twice" : `${n} times`} a ${rare}`;
  }
  if (/\bsos\b|as needed|when needed|zarurat|jarurat/i.test(s)) return "SOS";
  if (/\bhs\b|night|raat|bedtime|रात/i.test(s)) return "0-0-1";
  const n = timesPerDay(s);
  return n === 4 ? "1-1-1-1" : n === 3 ? "1-1-1" : n === 2 ? "1-0-1" : n === 1 ? "1-0-0" : s;
}
