const RELATION_GROUPS = [
  { group:'Maternal side', groupGu:'માતાનો પક્ષ', subtitle:'Maa ki taraf', branch:'maternal', relations:[
    { key:'nana',        terms:['Nana','Nana-ji'],          gujaratiTerm:'નાના', label:"Grandparent · Mother's father", labelGu:'માતાના પિતા',           gender:'m', branch:'maternal', generation:-2, kin:'nana' },
    { key:'nani',        terms:['Nani','Nani-ji'],          gujaratiTerm:'નાની', label:"Grandparent · Mother's mother", labelGu:'માતાની માતા',           gender:'f', branch:'maternal', generation:-2, kin:'nani' },
    { key:'mama',        terms:['Mama','Mamo','Mama-ji'],   gujaratiTerm:'મામા', label:"Uncle · Mother's brother", labelGu:'માતાના ભાઈ',          gender:'m', branch:'maternal', generation:-1 },
    { key:'mami',        terms:['Mami','Mami-ji'],          gujaratiTerm:'મામી', label:"Aunt · Mother's brother's wife", labelGu:'માતાના ભાઈની પત્ની',   gender:'f', branch:'maternal', generation:-1 },
    { key:'masi',        terms:['Masi','Maasi','Masiba'],   gujaratiTerm:'માસી', label:"Aunt · Mother's sister", labelGu:'માતાની બહેન',           gender:'f', branch:'maternal', generation:-1 },
    { key:'masiyai',     terms:['Masa','Masaji'],           gujaratiTerm:'માસા', label:"Uncle · Mother's sister's husband", labelGu:'માતાની બહેનના પતિ', gender:'m', branch:'maternal', generation:-1 },
    { key:'masera_bhai', terms:['Cousin', 'Masiyai bhai', "Masi's son"], gujaratiTerm:'માસિયાઈ ભાઈ', heading:"Cousin (male) — Masi's son", label:"Mother's sister's son · Masiyai bhai", labelGu:'માતાની બહેનનો દીકરો',    gender:'m', branch:'maternal', generation:0  },
    { key:'maseri_bhen', terms:['Cousin', 'Masiyai bhen', "Masi's daughter"], gujaratiTerm:'માસિયાઈ બહેન', heading:"Cousin (female) — Masi's daughter", label:"Mother's sister's daughter · Masiyai bhen", labelGu:'માતાની બહેનની દીકરી', gender:'f', branch:'maternal', generation:0  },
    { key:'mama_son', terms:['Cousin', "Mama's son"], gujaratiTerm:'મામાનો દીકરો', heading:"Cousin (male) — Mama's son", label:"Mother's brother's son", labelGu:'માતાના ભાઈનો દીકરો',      gender:'m', branch:'maternal', generation:0  },
    { key:'mama_daughter', terms:['Cousin', "Mama's daughter"], gujaratiTerm:'મામાની દીકરી', heading:"Cousin (female) — Mama's daughter", label:"Mother's brother's daughter", labelGu:'માતાના ભાઈની દીકરી', gender:'f', branch:'maternal', generation:0  },
  ]},
  { group:'Paternal side', groupGu:'પિતાનો પક્ષ', subtitle:'Baap ki taraf', branch:'paternal', relations:[
    { key:'dada',          terms:['Dada','Dada-ji'],          gujaratiTerm:'દાદા', label:"Grandparent · Father's father", labelGu:'પિતાના પિતા',          gender:'m', branch:'paternal', generation:-2 },
    { key:'dadi',          terms:['Dadi','Dadi-ji','Dadima'], gujaratiTerm:'દાદી', label:"Grandparent · Father's mother", labelGu:'પિતાની માતા',          gender:'f', branch:'paternal', generation:-2 },
    { key:'kaka',          terms:['Kaka','Chacha'],           gujaratiTerm:'કાકા', label:"Uncle · Father's brother", labelGu:'પિતાના ભાઈ',         gender:'m', branch:'paternal', generation:-1, kin:'kaka' },
    { key:'kaki',          terms:['Kaki','Chachi'],           gujaratiTerm:'કાકી', label:"Aunt · Father's brother's wife", labelGu:'પિતાના ભાઈની પત્ની',  gender:'f', branch:'paternal', generation:-1, kin:'kaki' },
    { key:'foi',           terms:['Foi','Foiba','Bua'],       gujaratiTerm:'ફોઈ', label:"Aunt · Father's sister", labelGu:'પિતાની બહેન',          gender:'f', branch:'paternal', generation:-1 },
    { key:'fuva',          terms:['Fuva','Fuvaji','Phupha'],  gujaratiTerm:'ફુવા', label:"Uncle · Father's sister's husband", labelGu:'પિતાની બહેનના પતિ',gender:'m', branch:'paternal', generation:-1 },
    { key:'pitrai_bhai', terms:['Cousin', 'Pitrai bhai', "Father's brother's son"], gujaratiTerm:'પિતરાઈ ભાઈ', heading:"Cousin (male) — Kaka's son", label:"Father's brother's son · Pitrai bhai", labelGu:'પિતાના ભાઈનો દીકરો',      gender:'m', branch:'paternal', generation:0  },
    { key:'pitrai_bhen', terms:['Cousin', 'Pitrai bhen', "Father's brother's daughter"], gujaratiTerm:'પિતરાઈ બહેન', heading:"Cousin (female) — Kaka's daughter", label:"Father's brother's daughter · Pitrai bhen", labelGu:'પિતાના ભાઈની દીકરી', gender:'f', branch:'paternal', generation:0  },
    { key:'foiferal_bhai', terms:['Cousin', "Foi's son"], gujaratiTerm:'ફોઈનો દીકરો', heading:"Cousin (male) — Foi's son", label:"Father's sister's son", labelGu:'પિતાની બહેનનો દીકરો',      gender:'m', branch:'paternal', generation:0  },
    { key:'foiferal_bhen', terms:['Cousin', "Foi's daughter"], gujaratiTerm:'ફોઈની દીકરી', heading:"Cousin (female) — Foi's daughter", label:"Father's sister's daughter", labelGu:'પિતાની બહેનની દીકરી', gender:'f', branch:'paternal', generation:0  },
  ]},
  { group:"Spouse's family", groupGu:'સાસરી પક્ષ', subtitle:'Sasurak paksh', branch:'inlaw', relations:[
    { key:'sasur',   terms:['Sasur','Sasurji'],   gujaratiTerm:'સસરા', label:"Spouse's father", labelGu:'પતિ કે પત્નીના પિતા',           gender:'m', branch:'inlaw', generation:-1 },
    { key:'saas',    terms:['Saas','Sasu'],        gujaratiTerm:'સાસુ', label:"Spouse's mother", labelGu:'પતિ કે પત્નીની માતા',           gender:'f', branch:'inlaw', generation:-1 },
    { key:'jeth',    terms:['Jeth','Jethji'],      gujaratiTerm:'જેઠ',  label:"Husband's elder brother", labelGu:'પતિના મોટા ભાઈ',   gender:'m', branch:'inlaw', generation:0  },
    { key:'jethani', terms:['Jethani'],             gujaratiTerm:'જેઠાણી',label:"Jeth's wife", labelGu:'પતિના મોટા ભાઈની પત્ની',             gender:'f', branch:'inlaw', generation:0  },
    { key:'devar',   terms:['Devar','Devru'],       gujaratiTerm:'દેવર', label:"Husband's younger brother", labelGu:'પતિના નાના ભાઈ', gender:'m', branch:'inlaw', generation:0  },
    { key:'devrani', terms:['Devrani'],              gujaratiTerm:'દેરાણી',label:"Devar's wife", labelGu:'પતિના નાના ભાઈની પત્ની',            gender:'f', branch:'inlaw', generation:0  },
    { key:'nanad',   terms:['Nanad'],               gujaratiTerm:'નણંદ', label:"Husband's sister", labelGu:'પતિની બહેન',          gender:'f', branch:'inlaw', generation:0  },
    { key:'jija',    terms:['Das','Banevi','Jija'], gujaratiTerm:'દાસ', label:"Sister's or cousin sister's husband", labelGu:'બહેન કે પિતરાઈ બહેનના પતિ', gender:'m', branch:'inlaw', generation:0, kin:'banevi' },
    { key:'bhabhi',  terms:['Bhabhi'],              gujaratiTerm:'ભાભી', label:"Brother's or cousin brother's wife", labelGu:'ભાઈ કે પિતરાઈ ભાઈની પત્ની', gender:'f', branch:'inlaw', generation:0  },
  ]},
  { group:'Half, step and adopted family', groupGu:'સાવકું અને દત્તક કુટુંબ', subtitle:'From another marriage, or adopted', subtitleGu:'બીજા લગ્નથી, અથવા દત્તક', branch:'direct', relations:[
    { key:'savko_bhai_baap', terms:['Savko bhai'], gujaratiTerm:'સાવકો ભાઈ', heading:'Half-brother — same father', label:'You share a father, not a mother', labelGu:'પિતા એક, માતા જુદી', gender:'m', branch:'direct', generation:0 },
    { key:'savko_bhai_maa',  terms:['Savko bhai'], gujaratiTerm:'સાવકો ભાઈ', heading:'Half-brother — same mother', label:'You share a mother, not a father', labelGu:'માતા એક, પિતા જુદા', gender:'m', branch:'direct', generation:0 },
    { key:'savki_bhen_baap', terms:['Savki bhen'], gujaratiTerm:'સાવકી બહેન', heading:'Half-sister — same father', label:'You share a father, not a mother', labelGu:'પિતા એક, માતા જુદી', gender:'f', branch:'direct', generation:0 },
    { key:'savki_bhen_maa',  terms:['Savki bhen'], gujaratiTerm:'સાવકી બહેન', heading:'Half-sister — same mother', label:'You share a mother, not a father', labelGu:'માતા એક, પિતા જુદા', gender:'f', branch:'direct', generation:0 },
    { key:'step_bhai_baap', terms:['Step-brother', 'Savko bhai'], gujaratiTerm:'સાવકો ભાઈ', heading:'Step-brother — father’s side', label:"Your father's wife's son, no shared parent", labelGu:'પિતાની પત્નીનો દીકરો, માતા-પિતા બંને જુદાં', gender:'m', branch:'direct', generation:0 },
    { key:'step_bhai_maa', terms:['Step-brother', 'Savko bhai'], gujaratiTerm:'સાવકો ભાઈ', heading:'Step-brother — mother’s side', label:"Your mother's husband's son, no shared parent", labelGu:'માતાના પતિનો દીકરો, માતા-પિતા બંને જુદાં', gender:'m', branch:'direct', generation:0 },
    { key:'step_bhen_baap', terms:['Step-sister', 'Savki bhen'], gujaratiTerm:'સાવકી બહેન', heading:'Step-sister — father’s side', label:"Your father's wife's daughter, no shared parent", labelGu:'પિતાની પત્નીની દીકરી, માતા-પિતા બંને જુદાં', gender:'f', branch:'direct', generation:0 },
    { key:'step_bhen_maa', terms:['Step-sister', 'Savki bhen'], gujaratiTerm:'સાવકી બહેન', heading:'Step-sister — mother’s side', label:"Your mother's husband's daughter, no shared parent", labelGu:'માતાના પતિની દીકરી, માતા-પિતા બંને જુદાં', gender:'f', branch:'direct', generation:0 },
    { key:'savka_baap', terms:['Savka pita'], gujaratiTerm:'સાવકા પિતા', heading:'Step-father', label:"Mother's husband, not your father", labelGu:'માતાના પતિ, પણ જન્મદાતા પિતા નહીં', gender:'m', branch:'direct', generation:-1 },
    { key:'savki_maa',  terms:['Savki maa'],  gujaratiTerm:'સાવકી મા', heading:'Step-mother', label:"Father's wife, not your mother", labelGu:'પિતાની પત્ની, પણ જન્મદાતા માતા નહીં', gender:'f', branch:'direct', generation:-1 },
    { key:'adopted_son',      terms:['Dattak dikro'], gujaratiTerm:'દત્તક દીકરો', heading:'Adopted son',      label:'A son you adopted', labelGu:'દત્તક લીધેલો દીકરો', gender:'m', branch:'direct', generation:1 },
    { key:'adopted_daughter', terms:['Dattak dikri'], gujaratiTerm:'દત્તક દીકરી', heading:'Adopted daughter', label:'A daughter you adopted', labelGu:'દત્તક લીધેલી દીકરી', gender:'f', branch:'direct', generation:1 },
  ]},
  { group:'Direct family', groupGu:'નજીકનું કુટુંબ', subtitle:null, branch:'direct', relations:[
    { key:'bhai', terms:['Bhai','Bhaiya','Dada(elder)'], gujaratiTerm:'ભાઈ',  label:'Brother', labelGu:'સગા ભાઈ',     gender:'m', branch:'direct', generation:0 },
    { key:'bhen', terms:['Bhen','Didi'],                  gujaratiTerm:'બહેન', label:'Sister', labelGu:'સગી બહેન',      gender:'f', branch:'direct', generation:0 },
    { key:'beta', terms:['Beta','Dikro'],                 gujaratiTerm:'બેટા', label:'Son', labelGu:'દીકરો',         gender:'m', branch:'direct', generation:1 },
    { key:'beti', terms:['Beti','Dikri'],                 gujaratiTerm:'બેટી', label:'Daughter', labelGu:'દીકરી',    gender:'f', branch:'direct', generation:1 },
    { key:'pota', terms:['Pota','Potro'],                 gujaratiTerm:'પૌત્ર', label:'Grandson', labelGu:'દીકરા કે દીકરીનો દીકરો',  gender:'m', branch:'direct', generation:2 },
    { key:'poti', terms:['Poti','Potri'],                 gujaratiTerm:'પૌત્રી', label:'Granddaughter', labelGu:'દીકરા કે દીકરીની દીકરી', gender:'f', branch:'direct', generation:2 },
    { key:'pet',  terms:['Pet'],                          gujaratiTerm:'પાલતુ', label:'Dog, cat or other family pet', labelGu:'કૂતરો, બિલાડી કે બીજું પાલતુ પ્રાણી', gender:null, branch:'direct', generation:1 },
  ]},
];
// Family titles (js/kinterms.js): "Nana (Kaka)" for father's brother, etc.
// The card shows the family's term with the common one in brackets.
if (typeof kinTerm !== 'undefined') RELATION_GROUPS.forEach(g => g.relations.forEach(r => {
  if (!r.kin) return;
  const t = kinTerm(r.kin);
  r.terms = [t.en, ...r.terms.filter(x => x !== t.short)];
  r.gujaratiTerm = t.gu;
}));
// The steps a relation goes through on the tree: Masi is a sister of the mother.
// The sync links the same steps (THROUGH and link() in the private repo's
// python/kin_links.py), so the form can show them, and ask for who is in between.
const STEP_WORDS = {
  father: ['father', 'પિતા'], mother: ['mother', 'માતા'], parents: ['parents', 'માતા-પિતા'], brother: ['brother', 'ભાઈ'], sister: ['sister', 'બહેન'],
  son: ['son', 'દીકરો'], daughter: ['daughter', 'દીકરી'], husband: ['husband', 'પતિ'], wife: ['wife', 'પત્ની'], spouse: ['husband or wife', 'પતિ કે પત્ની'],
  child: ['son or daughter', 'દીકરો કે દીકરી'], sisterOrCousin: ['sister or cousin', 'બહેન કે પિતરાઈ બહેન'], brotherOrCousin: ['brother or cousin', 'ભાઈ કે પિતરાઈ ભાઈ'],
};
const RELATION_STEPS = {
  bhai: ['parents', 'son'], bhen: ['parents', 'daughter'],
  dada: ['father', 'father'], dadi: ['father', 'mother'], nana: ['mother', 'father'], nani: ['mother', 'mother'],
  kaka: ['father', 'brother'], kaki: ['father', 'brother', 'wife'], foi: ['father', 'sister'], fuva: ['father', 'sister', 'husband'],
  mama: ['mother', 'brother'], mami: ['mother', 'brother', 'wife'], masi: ['mother', 'sister'], masiyai: ['mother', 'sister', 'husband'],
  pitrai_bhai: ['father', 'brother', 'son'], pitrai_bhen: ['father', 'brother', 'daughter'], foiferal_bhai: ['father', 'sister', 'son'], foiferal_bhen: ['father', 'sister', 'daughter'],
  mama_son: ['mother', 'brother', 'son'], mama_daughter: ['mother', 'brother', 'daughter'], masera_bhai: ['mother', 'sister', 'son'], maseri_bhen: ['mother', 'sister', 'daughter'],
  sasur: ['spouse', 'father'], saas: ['spouse', 'mother'], jeth: ['husband', 'brother'], devar: ['husband', 'brother'], nanad: ['husband', 'sister'],
  jethani: ['husband', 'brother', 'wife'], devrani: ['husband', 'brother', 'wife'],
  step_bhai_baap: ['father', 'wife', 'son'], step_bhen_baap: ['father', 'wife', 'daughter'], step_bhai_maa: ['mother', 'husband', 'son'], step_bhen_maa: ['mother', 'husband', 'daughter'],
  jija: ['sisterOrCousin', 'husband'], bhabhi: ['brotherOrCousin', 'wife'], pota: ['child', 'son'], poti: ['child', 'daughter'],
};
const RELATION_MAP = {};
RELATION_GROUPS.forEach(g => g.relations.forEach(r => { RELATION_MAP[r.key] = r; }));
