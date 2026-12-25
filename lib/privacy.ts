import { findMedicine } from "./medicines";

/**
 * Runs in the browser, before any text leaves it, and again on the server as a second net.
 * Rules catch what has a shape (phones, IDs, addresses) and names that are announced, typed or common.
 * An unusual name dropped in mid-sentence can still get through, so the doctor can see what was sent.
 */
export type Hidden = { tag: string; real: string; what: "name" | "phone" | "id" | "address" | "email" };

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const W = "[\\p{L}\\p{M}]";
const DIGIT_WORDS = "zero|one|two|three|four|five|six|seven|eight|nine|double|triple|shunya|ek|do|teen|tin|char|chaar|paanch|panch|chhe|chah|saat|sat|aath|nau|शून्य|एक|दो|तीन|चार|पांच|पाँच|छह|छः|सात|आठ|नौ";

const SURNAMES = "sharma|verma|varma|gupta|agarwal|aggarwal|agrawal|singh|kumar|kumari|yadav|mishra|tiwari|tripathi|pandey|dubey|dwivedi|chaturvedi|shukla|dixit|awasthi|srivastava|shrivastava|saxena|mathur|bhatnagar|jain|goel|goyal|garg|bansal|mittal|singhal|khandelwal|maheshwari|chauhan|rathore|rajput|thakur|rawat|negi|bisht|joshi|pant|bhatt|kapoor|khanna|malhotra|mehra|chopra|arora|ahuja|sethi|bhatia|kohli|gill|sandhu|sidhu|dhillon|grewal|khan|ansari|qureshi|siddiqui|sheikh|shaikh|pathan|syed|begum|hussain|patel|shah|mehta|desai|parekh|trivedi|solanki|parmar|patil|kulkarni|deshmukh|deshpande|jadhav|shinde|pawar|gaikwad|more|naik|reddy|rao|naidu|chowdary|iyer|iyengar|nair|menon|pillai|krishnan|subramanian|venkatesh|das|dey|ghosh|bose|banerjee|mukherjee|chatterjee|chakraborty|sarkar|mondal|dutta|sen|roy|biswas|saha|barua|bora|lal|prasad|chaudhary|choudhary|chowdhury|meena|gurjar|jat|saini|kashyap|maurya|kushwaha|chaurasia|शर्मा|वर्मा|गुप्ता|अग्रवाल|सिंह|कुमार|कुमारी|यादव|मिश्रा|तिवारी|त्रिपाठी|पांडे|पाण्डेय|दुबे|शुक्ला|दीक्षित|श्रीवास्तव|सक्सेना|जैन|गोयल|गर्ग|चौहान|ठाकुर|जोशी|कपूर|अरोड़ा|खान|अंसारी|पटेल|शाह|मेहता|पाटिल|रेड्डी|राव|दास|घोष|चौधरी|सैनी|देवी";
/** Surnames that are ordinary words in a clinic. They count only next to a capitalised first name. */
const WORDLIKE = new Set(["more", "sen", "das", "lal", "gill", "rao", "bora"]);
/** People are called these in every clinic. They say who is speaking and identify no one. */
const ROLES = new Set(("doctor dr sir madam maam uncle aunty auntie chacha chachi bhai bhaiya didi behen mummy mama papa maa pitaji mataji beta beti dada dadi nana nani sister nurse compounder patient relative attendant boss saab sahab sahib " +
  "haan han ji nahi nahin achha accha theek thik ok okay namaste namaskar bilkul sahi aap suno dekho aaiye baithiye boliye kya kaise wife husband pati patni son daughter father mother mausi bua " +
  "डॉक्टर अंकल आंटी भाई भैया दीदी बहन मम्मी पापा मां माँ बेटा बेटी माताजी पिताजी हां हाँ नहीं अच्छा ठीक नमस्ते जी").split(" "));
/** Words that follow "naam" without being a name. */
const NOT_NAMES = new Set("yaad pata nahi nahin kya batao bataiye bata hai tha thi the toh to se ka ki ke par pe likh likho likha dawa dawai goli tablet wali wala and or is not known unknown याद पता नहीं क्या है था दवा दवाई गोली का की के".split(" "));

const usable = (w: string) => { const x = w.toLowerCase(); return x.length > 2 && !ROLES.has(x) && !NOT_NAMES.has(x) && !findMedicine(w); };

export class Privacy {
  readonly hidden: Hidden[] = [];
  constructor(private typedNames: string[] = []) {}

  private tag(real: string, what: Hidden["what"]): string {
    const seen = this.hidden.find((h) => h.what === what && h.real.toLowerCase() === real.toLowerCase());
    if (seen) return seen.tag;
    const n = this.hidden.filter((h) => h.what === what).length;
    const tag = `[${what.toUpperCase()}-${n < 26 ? LETTERS[n] : LETTERS[Math.floor(n / 26) - 1] + LETTERS[n % 26]}]`;
    this.hidden.push({ tag, real, what });
    return tag;
  }

  hide(text: string): string {
    let t = text;
    const swap = (re: RegExp, what: Hidden["what"], keep?: (m: string) => boolean) => { t = t.replace(re, (m) => (keep?.(m) ? m : this.tag(m.trim(), what) + (m.match(/\s$/)?.[0] ?? ""))); };

    swap(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, "email");
    swap(/\b[\w.-]{3,}@(?:ok\w+|upi|ybl|paytm|ibl|axl|apl)\b/gi, "id");
    swap(/\b\d{2}[- ]?\d{4}[- ]?\d{4}[- ]?\d{4}\b/g, "id"); // ABHA, 14 digits
    swap(/\b\d{4}[- ]?\d{4}[- ]?\d{4}\b/g, "id"); // Aadhaar
    swap(/(?:\+?91[- ]?|\b0)?\b[6-9]\d{4}[- ]?\d{5}\b/g, "phone");
    swap(/\b[6-9]\d{2}[- ]\d{3}[- ]\d{4}\b/g, "phone");
    swap(/\b\d{9,}\b/g, "id");
    swap(new RegExp(`(?<!${W})(?:(?:${DIGIT_WORDS}|\\d)[\\s,-]+){7,}(?:${DIGIT_WORDS}|\\d)(?!${W}|\\d)`, "giu"), "phone");
    swap(/\b[A-Z]{5}\d{4}[A-Z]\b/g, "id"); // PAN card
    swap(/\b(?:uhid|mrn|abha|aadhaar|aadhar|reg(?:istration)?|bill|lab|patient)\s*(?:no\.?|number|id)\s*[:#-]?\s*[A-Z0-9][A-Z0-9/-]{3,}/gi, "id");
    swap(/\b(?:sector|house|makaan|flat|plot|gali|pin ?code)\s*(?:no\.?|number|num)?\s*[:-]?\s*[A-Z]?-?\d+[A-Z]?\b/gi, "address");
    // A bare six-digit number is left alone: it is as likely a platelet count as a PIN code.

    // the name typed on the sheet, wherever it is spoken
    for (const n of this.typedNames.flatMap((x) => x.split(/\s+/)).filter((x) => x.length > 2 && !ROLES.has(x.toLowerCase())))
      swap(new RegExp(`(?<!${W})${n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?!${W})`, "giu"), "name", (m) => !!findMedicine(m));

    const cue = (re: RegExp) => {
      t = t.replace(re, (m, lead: string, name: string) => {
        const words = name.trim().split(/\s+/);
        const real: string[] = [];
        for (const w of words) { if (!usable(w) || real.length === 2) break; real.push(w); }
        return real.length ? lead + this.tag(real.join(" "), "name") + m.slice(lead.length + real.join(" ").length) : m;
      });
    };
    cue(new RegExp(`((?<!${W})(?:naam|nam|name is|name's|नाम)\\s*[:,-]?\\s+)(${W}+(?:\\s${W}+)?)`, "giu"));
    cue(new RegExp(`((?<!${W})(?:mr|mrs|ms|shri|shrimati|smt|श्री|श्रीमती)\\.?\\s+)(${W}+(?:\\s${W}+)?)`, "giu"));
    // "Ramesh ji", but not "uncle ji"
    t = t.replace(new RegExp(`(?<!${W}|\\[)(${W}{3,})(?=\\s(?:ji|जी)(?!${W}))`, "giu"), (m) => (usable(m) && !/^(name|phone)$/i.test(m) ? this.tag(m, "name") : m));
    // a known surname, with the capitalised word before it
    t = t.replace(new RegExp(`(?<!${W})(?:(\\p{Lu}${W}+)\\s)?(${SURNAMES})(?!${W})`, "giu"), (m, first: string | undefined, last: string) => {
      const real = first && /^\p{Lu}/u.test(first) && usable(first) ? first : undefined;
      if (WORDLIKE.has(last.toLowerCase()) && !(real && /^\p{Lu}/u.test(last))) return m;
      return real ? this.tag(m, "name") : (first ? first + " " : "") + this.tag(last, "name");
    });
    return t;
  }

  /** Puts the real words back, on this device only. */
  show = (text: string): string => this.hidden.reduce((t, h) => t.split(h.tag).join(h.real), text);

  /** Restores every string inside an answer. */
  reveal<T>(x: T): T {
    if (typeof x === "string") return this.show(x) as T;
    if (Array.isArray(x)) return x.map((y) => this.reveal(y)) as T;
    if (x && typeof x === "object") return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, this.reveal(v)])) as T;
    return x;
  }
}

export const scrub = (text: string) => new Privacy().hide(text);
