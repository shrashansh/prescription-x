/** Every patient here is invented. */
export type Sample = { token: number; opens: string; title: string; note: string; age: string; sex: string; lines: string[]; say: string; name?: string; papers?: string[] };

export const SAMPLES: Sample[] = [
  {
    token: 12, opens: "Mummy ko teen din se bukhar hai", title: "The son does the talking",
    note: "No new medicine is named aloud",
    age: "58", sex: "F",
    lines: [
      "Beta: Doctor sahab, mummy ko teen din se bukhar hai, badan toot raha hai.",
      "Doctor: Khansi, zukaam?",
      "Maa: Khansi nahi hai. Bas gala dard karta hai.",
      "Doctor: Koi purani bimari?",
      "Beta: BP ki goli leti hain, Telma 40, roz subah ek.",
      "Maa: Aur ghutne ke dard ke liye Combiflam le leti hoon kabhi kabhi.",
      "Doctor: Muh kholiye... aaa... theek hai.",
      "Beta: Haan aur ek baat, sulfa ki dawai se inko daane nikal aate hain.",
      "Doctor: Achha. Main dawai likh raha hoon, garam paani peete rahiye. Teen din baad dikhana.",
    ],
    say: "Viral fever, gala laal, Dolo 650 teen baar 3 din, Combiflam band",
  },
  {
    token: 13, opens: "Kaan mein bahut dard hai", title: "The doctor changes a dose mid-sentence",
    note: "An old allergy matters",
    age: "34", sex: "F",
    lines: [
      "Patient: Do din se kaan mein bahut dard hai, raat ko neend nahi aati.",
      "Doctor: Bukhar aaya?",
      "Patient: Nahi, bukhar nahi hai. Halka zukaam hai.",
      "Doctor: Kisi dawai se dikkat hui hai kabhi?",
      "Patient: Haan, ek baar Mox li thi toh poore sharir pe rash ho gaya tha.",
      "Doctor: Hmm. Kaan dikhaiye... kaan ka parda laal hai.",
      "Doctor: Dard ke liye Dolo 500... nahi, 650 de do, din mein do baar, teen din.",
      "Doctor: Kaan mein paani mat jaane dena. Paanch din baad dikhana.",
    ],
    say: "Ear infection, Augmentin 625 BD 5 din",
  },
  {
    token: 14, opens: "Ghar pe sugar 160 ya 170 thi", title: "He has brought his old papers",
    note: "The room is noisy",
    age: "61", sex: "M", name: "Ramesh Sharma", papers: ["/samples/lab-report.jpg", "/samples/old-prescription.jpg"],
    lines: [
      "Compounder: Sir, inka weight 78 hai.",
      "Doctor: Aaiye uncle, sugar kaisi chal rahi hai?",
      "Patient: Ghar pe naapi thi, khali pet shayad 160 ya 170 thi. Pichhli report aur parcha bhi laya hoon.",
      "Compounder: Sir, bahar 12 number wale ko pet dard bahut hai.",
      "Doctor: Haan do minute. Uncle, Glycomet 500 le rahe hain?",
      "Patient: Haan subah shaam. Pair mein jhunjhuni rehti hai raat ko.",
      "Doctor: BP dekhte hain... 150 by 90.",
      "Patient: Namak kam kar diya hai doctor sahab.",
      "Doctor: Achha hai. HbA1c aur creatinine karwa lo. Ek mahine baad aana.",
    ],
    say: "Type 2 diabetes with hypertension, Glycomet 500 chalu rakho, Telma 40 subah ek, 30 din",
  },
];
