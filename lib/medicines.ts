/**
 * Hand-written list of common Indian OPD brands and what is inside them.
 * Used for: search, printing the generic name, allergy and same-ingredient checks,
 * and priming speech recognition. It is not a formulary and needs a clinician's review.
 */
export type Medicine = { brand: string; salts: string[]; strengths: string[]; aka: string[] };

// Brand | salts joined by + | strengths joined by / | other spellings joined by ,
const RAW = `
Dolo|Paracetamol|500/650
Crocin|Paracetamol|500/650
Calpol|Paracetamol|500/650
Pacimol|Paracetamol|500/650
P-650|Paracetamol|650
Combiflam|Ibuprofen+Paracetamol|
Flexon|Ibuprofen+Paracetamol|
Brufen|Ibuprofen|200/400/600
Sumo|Nimesulide+Paracetamol|
Nise|Nimesulide|100
Zerodol|Aceclofenac|100
Zerodol P|Aceclofenac+Paracetamol|
Zerodol SP|Aceclofenac+Paracetamol+Serratiopeptidase|
Hifenac P|Aceclofenac+Paracetamol|
Voveran|Diclofenac|50
Voveran SR|Diclofenac|100
Volini gel|Diclofenac||Volini
Ultracet|Tramadol+Paracetamol|
Naprosyn|Naproxen|250/500
Naxdom|Naproxen+Domperidone|250/500
Meftal|Mefenamic acid|250/500
Meftal Spas|Mefenamic acid+Dicyclomine|
Cyclopam|Dicyclomine+Paracetamol|
Drotin|Drotaverine|40/80
Buscopan|Hyoscine butylbromide|10
Ketorol|Ketorolac|10
Nucoxia|Etoricoxib|60/90/120
Saridon|Propyphenazone+Paracetamol+Caffeine|
Myoril|Thiocolchicoside|4/8
Sinarest|Paracetamol+Chlorpheniramine+Phenylephrine|
Wikoryl|Paracetamol+Chlorpheniramine+Phenylephrine|
Febrex Plus|Paracetamol+Chlorpheniramine+Phenylephrine|
Solvin Cold|Paracetamol+Chlorpheniramine+Phenylephrine|
Cheston Cold|Paracetamol+Cetirizine+Phenylephrine|
Cetzine|Cetirizine|10
Okacet|Cetirizine|10
Alerid|Cetirizine|10
Levocet|Levocetirizine|5
Xyzal|Levocetirizine|5
Allegra|Fexofenadine|120/180
Montair|Montelukast|5/10
Montair LC|Montelukast+Levocetirizine|
Montek LC|Montelukast+Levocetirizine|
Telekast L|Montelukast+Levocetirizine|
Avil|Pheniramine|25/50
Atarax|Hydroxyzine|10/25
Lorfast|Loratadine|10
Pan|Pantoprazole|20/40
Pan D|Pantoprazole+Domperidone|||PanD
Pantocid|Pantoprazole|20/40
Pantop|Pantoprazole|20/40
Omez|Omeprazole|20/40
Omez D|Omeprazole+Domperidone|
Razo|Rabeprazole|10/20
Razo D|Rabeprazole+Domperidone|
Nexpro|Esomeprazole|20/40
Rantac|Ranitidine|150/300
Aciloc|Ranitidine|150/300
Famocid|Famotidine|20/40
Digene|Antacid|
Gelusil|Antacid|
Domstal|Domperidone|10
Emeset|Ondansetron|4/8
Vomikind|Ondansetron|4/8
Perinorm|Metoclopramide|10
Stemetil|Prochlorperazine|5
ORS|Oral rehydration salts|
Electral|Oral rehydration salts|
Imodium|Loperamide|2
Redotil|Racecadotril|100
Enterogermina|Bacillus clausii|
Econorm|Saccharomyces boulardii|250
Norflox|Norfloxacin|400
Norflox TZ|Norfloxacin+Tinidazole|
O2|Ofloxacin+Ornidazole|
Zenflox|Ofloxacin|200/400
Zenflox OZ|Ofloxacin+Ornidazole|
Flagyl|Metronidazole|200/400
Metrogyl|Metronidazole|200/400
Augmentin|Amoxicillin+Clavulanic acid|375/625/1000
Moxikind CV|Amoxicillin+Clavulanic acid|375/625
Clavam|Amoxicillin+Clavulanic acid|375/625/1000
Mox|Amoxicillin|250/500
Novamox|Amoxicillin|250/500
Azithral|Azithromycin|250/500
Azee|Azithromycin|250/500
Taxim O|Cefixime|100/200
Zifi|Cefixime|100/200
Ceftum|Cefuroxime|250/500
Phexin|Cephalexin|250/500
Droxyl|Cefadroxil|250/500
Cepodem|Cefpodoxime|100/200
Monocef|Ceftriaxone|
Ciplox|Ciprofloxacin|250/500
Cifran|Ciprofloxacin|250/500
Glevo|Levofloxacin|250/500/750
Septran|Sulfamethoxazole+Trimethoprim|||Septran DS
Bactrim|Sulfamethoxazole+Trimethoprim|||Bactrim DS
Niftran|Nitrofurantoin|50/100
Linid|Linezolid|600
Forcan|Fluconazole|50/150/200
Canditral|Itraconazole|100/200
Candid cream|Clotrimazole||Candid
Candid B|Clotrimazole+Beclomethasone|
Zovirax|Aciclovir|200/400/800
Acivir|Aciclovir|200/400/800
Fluvir|Oseltamivir|75
Zentel|Albendazole|400
Bandy|Albendazole|400
Bandy Plus|Albendazole+Ivermectin|
Ivecop|Ivermectin|6/12
Lariago|Chloroquine|250/500
Lumerax|Artemether+Lumefantrine|
HCQS|Hydroxychloroquine|200/300/400
Telma|Telmisartan|20/40/80
Telmikind|Telmisartan|20/40/80
Telma H|Telmisartan+Hydrochlorothiazide|40/80
Telma AM|Telmisartan+Amlodipine|40/80
Amlong|Amlodipine|2.5/5/10
Amlokind|Amlodipine|2.5/5/10
Amlokind AT|Amlodipine+Atenolol|
Stamlo|Amlodipine|2.5/5/10
Aten|Atenolol|25/50/100
Met XL|Metoprolol|25/50/100
Losar|Losartan|25/50
Losar H|Losartan+Hydrochlorothiazide|
Olmezest|Olmesartan|10/20/40
Cilacar|Cilnidipine|5/10/20
Cardace|Ramipril|2.5/5/10
Envas|Enalapril|2.5/5/10
Concor|Bisoprolol|2.5/5
Nebicard|Nebivolol|2.5/5
Lasix|Furosemide|40
Dytor|Torasemide|5/10/20
Aldactone|Spironolactone|25/50
Ecosprin|Aspirin|75/150
Ecosprin AV|Aspirin+Atorvastatin|
Clopilet|Clopidogrel|75
Clopitab A|Clopidogrel+Aspirin|
Atorva|Atorvastatin|10/20/40
Storvas|Atorvastatin|10/20/40
Rosuvas|Rosuvastatin|5/10/20
Sorbitrate|Isosorbide dinitrate|5/10
Warf|Warfarin|1/2/5
Acitrom|Acenocoumarol|1/2/4
Eliquis|Apixaban|2.5/5
Xarelto|Rivaroxaban|10/15/20
Glycomet|Metformin|500/850/1000
Glyciphage|Metformin|500/850/1000
Glycomet GP|Metformin+Glimepiride|1/2
Amaryl|Glimepiride|1/2/4
Amaryl M|Glimepiride+Metformin|1/2
Januvia|Sitagliptin|50/100
Janumet|Sitagliptin+Metformin|
Galvus|Vildagliptin|50
Galvus Met|Vildagliptin+Metformin|
Jardiance|Empagliflozin|10/25
Forxiga|Dapagliflozin|5/10
Lantus|Insulin glargine|
Thyronorm|Levothyroxine|12.5/25/50/75/100|Thyronorm mcg
Eltroxin|Levothyroxine|25/50/75/100
Asthalin|Salbutamol|2/4
Levolin|Levosalbutamol|1/2
Duolin|Levosalbutamol+Ipratropium|
Budecort|Budesonide|
Foracort|Formoterol+Budesonide|
Seroflo|Salmeterol+Fluticasone|
Deriphyllin|Etofylline+Theophylline|
Ascoril LS|Ambroxol+Levosalbutamol+Guaifenesin|
Grilinctus|Dextromethorphan+Chlorpheniramine+Guaifenesin+Ammonium chloride|
Benadryl|Diphenhydramine|
Ambrodil|Ambroxol|30
Mucinac|Acetylcysteine|600
Otrivin|Xylometazoline|
Nasivion|Oxymetazoline|
Wysolone|Prednisolone|5/10/20/40
Omnacortil|Prednisolone|5/10/20/40
Medrol|Methylprednisolone|4/8/16
Defcort|Deflazacort|6/30
Dexona|Dexamethasone|0.5
Betnesol|Betamethasone|0.5
Shelcal|Calcium+Vitamin D3|250/500
Calcirol|Vitamin D3|60000
Uprise D3|Vitamin D3|60000
Becosules|B-complex vitamins|
Neurobion Forte|B-complex vitamins|
Limcee|Vitamin C|500
Zincovit|Multivitamin|
Orofer XT|Iron+Folic acid|
Livogen|Iron+Folic acid|
Folvite|Folic acid|5
Evion|Vitamin E|200/400
Methycobal|Mecobalamin|500
Alprax|Alprazolam|0.25/0.5/1
Restyl|Alprazolam|0.25/0.5/1
Lonazep|Clonazepam|0.25/0.5/1
Vertin|Betahistine|8/16/24
Stugeron|Cinnarizine|25/75
Sibelium|Flunarizine|5/10
Gabapin|Gabapentin|100/300/400
Lyrica|Pregabalin|75/150
Eptoin|Phenytoin|50/100/300
Levipil|Levetiracetam|250/500/750
Encorate|Sodium valproate|200/300/500
Nexito|Escitalopram|5/10/20
Tryptomer|Amitriptyline|10/25/50
Zyloric|Allopurinol|100/300
Febutaz|Febuxostat|40/80
Urimax|Tamsulosin|0.4
Urispas|Flavoxate|200
Primolut N|Norethisterone|5
Duphaston|Dydrogesterone|10
Pause|Tranexamic acid|500
Pause MF|Tranexamic acid+Mefenamic acid|
T-Bact|Mupirocin|
Betadine|Povidone iodine|
Soframycin|Framycetin|
Duphalac|Lactulose|
Dulcolax|Bisacodyl|5
Refresh Tears|Carboxymethylcellulose|
`;

export const MEDICINES: Medicine[] = RAW.trim().split("\n").map((row) => {
  const cells = row.split("|");
  const aka = cells.slice(3).join(",").split(",").map((s) => s.trim()).filter(Boolean);
  return {
    brand: cells[0],
    salts: cells[1].split("+"),
    strengths: cells[2] ? cells[2].split("/") : [],
    aka,
  };
});

const GROUP_OF: Record<string, string[]> = {
  sulfa: ["Sulfamethoxazole"],
  penicillin: ["Amoxicillin", "Ampicillin"],
  cephalosporin: ["Cefixime", "Cefuroxime", "Cephalexin", "Cefadroxil", "Cefpodoxime", "Ceftriaxone"],
  quinolone: ["Ciprofloxacin", "Levofloxacin", "Ofloxacin", "Norfloxacin"],
  macrolide: ["Azithromycin"],
  nitroimidazole: ["Metronidazole", "Tinidazole", "Ornidazole"],
  "NSAID painkiller": [
    "Ibuprofen", "Nimesulide", "Aceclofenac", "Diclofenac", "Naproxen", "Mefenamic acid",
    "Ketorolac", "Etoricoxib", "Aspirin", "Propyphenazone",
  ],
};

const ALLERGY_WORDS: [RegExp, string][] = [
  [/sul(f|ph)a|सल्फ|सल्फा/i, "sulfa"],
  [/penic|पेनि?सिलि/i, "penicillin"],
  [/cephalo|cefa|सेफ/i, "cephalosporin"],
  [/quinolone|flox/i, "quinolone"],
  [/pain\s?-?killer|nsaid|dard ki (dawa|goli)|दर्द की (दवा|गोली)|पेन ?किलर/i, "NSAID painkiller"],
];

export const clean = (s: string) =>
  s.toLowerCase().normalize("NFKC").replace(/[^\p{L}\p{M}\p{N}.]+/gu, " ").replace(/(?<!\p{N})\.|\.(?!\p{N})/gu, " ").replace(/\s+/g, " ").trim();

const FORM = /\b(tab|tabs|tablet|tablets|cap|caps|capsule|capsules|syp|syrup|inj|injection|susp|suspension|drops?|sachet|goli|mg|mcg|ml|gm|g)\b/g;

const stem = (s: string) =>
  clean(s).replace(FORM, " ").replace(/\b\d+(\.\d+)?\b/g, " ").replace(/\s+/g, " ").trim();

const byKey = new Map<string, Medicine>();
for (const m of MEDICINES) {
  // brands such as P-650 and O2 carry their number in the name
  for (const n of [m.brand, ...m.aka]) {
    byKey.set(clean(n), m);
    const s = stem(n);
    if (s.length > 2 && !byKey.has(s)) byKey.set(s, m);
  }
}
const SALTS = [...new Set(MEDICINES.flatMap((m) => m.salts))];
const saltByKey = new Map(SALTS.map((s) => [clean(s), s]));
saltByKey.set("pcm", "Paracetamol");
saltByKey.set("acetaminophen", "Paracetamol");
saltByKey.set("levocetrizine", "Levocetirizine");
saltByKey.set("cetrizine", "Cetirizine");
saltByKey.set("amoxycillin", "Amoxicillin");
saltByKey.set("thyroxine", "Levothyroxine");

/** Exact match only. A near miss is never silently accepted. */
/** Most strengths are in mg. Thyroid tablets and B12 are in micrograms, and vitamin D is in units. */
export const strengthUnit = (name: string) => {
  const salts = findMedicine(name)?.salts.join("+");
  return salts === "Levothyroxine" || salts === "Mecobalamin" ? "mcg" : salts === "Vitamin D3" ? "IU" : "mg";
};
export function findMedicine(name: string): Medicine | null {
  const full = clean(name);
  const s = stem(name);
  const joined = s.replace(/ /g, "");
  const hit = byKey.get(full) ?? byKey.get(s) ?? byKey.get(joined);
  if (hit) return hit;
  const salt = saltByKey.get(s);
  return salt ? { brand: salt, salts: [salt], strengths: [], aka: [] } : null;
}

export function distance(a: string, b: string) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}

/** Closest name for an unknown one, offered as a question for the doctor. */
export function nearestMedicine(name: string): string | null {
  const s = stem(name);
  if (s.length < 4) return null;
  let best: [number, string] | null = null;
  for (const n of [...MEDICINES.map((m) => m.brand), ...SALTS]) {
    const d = distance(s, clean(n));
    if (d <= (s.length > 6 ? 2 : 1) && (!best || d < best[0])) best = [d, n];
  }
  return best ? best[1] : null;
}

export function searchMedicines(q: string, limit = 6): string[] {
  const s = clean(q);
  if (s.length < 2) return [];
  const names = MEDICINES.flatMap((m) =>
    m.strengths.length && !/\d/.test(m.brand) ? m.strengths.map((x) => `${m.brand} ${x}`) : [m.brand],
  );
  const starts = names.filter((n) => clean(n).startsWith(s));
  const viaSalt = MEDICINES.filter((m) => m.salts.some((x) => clean(x).startsWith(s))).map((m) => m.brand);
  return [...new Set([...starts, ...viaSalt])].slice(0, limit);
}

export const groupsOf = (salts: string[]) =>
  Object.entries(GROUP_OF).filter(([, list]) => salts.some((s) => list.includes(s))).map(([g]) => g);

/** What an allergy statement rules out: ingredient names and drug families. */
export function allergyTargets(text: string): { salts: string[]; groups: string[] } {
  const groups = ALLERGY_WORDS.filter(([re]) => re.test(text)).map(([, g]) => g);
  const salts: string[] = [];
  const words = clean(text).split(" ");
  for (let i = 0; i < words.length; i++)
    for (let n = 3; n >= 1; n--) {
      const m = findMedicine(words.slice(i, i + n).join(" "));
      if (m && words.slice(i, i + n).join("").length > 2) {
        salts.push(...m.salts);
        groups.push(...groupsOf(m.salts));
        break;
      }
    }
  return { salts: [...new Set(salts)], groups: [...new Set(groups)] };
}

/** Fifty short names to prime live speech recognition, the most often misheard first. */
export const KEYTERMS = [
  "Dolo 650", "Crocin", "Calpol", "Combiflam", "Zerodol SP", "Pan D", "Pan 40", "Omez", "Rantac", "Emeset",
  "Azithral", "Augmentin 625", "Taxim O", "Zifi", "Ciplox", "Septran", "Norflox TZ", "Metrogyl", "Montair LC", "Allegra",
  "Cetirizine", "Levocet", "Avil", "Sinarest", "Ascoril LS", "Asthalin", "Telma 40", "Telma H", "Amlong", "Losar",
  "Met XL", "Ecosprin", "Atorva", "Glycomet", "Glycomet GP", "Amaryl", "Januvia", "Thyronorm", "Wysolone", "Shelcal",
  "Meftal Spas", "Cyclopam", "Drotin", "Electral", "Becosules", "TDS", "BD", "SOS", "HbA1c", "CBC",
];
