const RELATION_GROUPS = [
  { group:'Maternal side', subtitle:'Maa ki taraf', branch:'maternal', relations:[
    { key:'nana',        terms:['Nana','Nana-ji'],          gujaratiTerm:'નાના', label:"Grandparent · Mother's father",           gender:'m', branch:'maternal', generation:-2, kin:'nana' },
    { key:'nani',        terms:['Nani','Nani-ji'],          gujaratiTerm:'નાની', label:"Grandparent · Mother's mother",           gender:'f', branch:'maternal', generation:-2, kin:'nani' },
    { key:'mama',        terms:['Mama','Mamo','Mama-ji'],   gujaratiTerm:'મામા', label:"Uncle · Mother's brother",          gender:'m', branch:'maternal', generation:-1 },
    { key:'mami',        terms:['Mami','Mami-ji'],          gujaratiTerm:'મામી', label:"Aunt · Mother's brother's wife",   gender:'f', branch:'maternal', generation:-1 },
    { key:'masi',        terms:['Masi','Maasi','Masiba'],   gujaratiTerm:'માસી', label:"Aunt · Mother's sister",           gender:'f', branch:'maternal', generation:-1 },
    { key:'masiyai',     terms:['Masa','Masaji'],           gujaratiTerm:'માસા', label:"Uncle · Mother's sister's husband", gender:'m', branch:'maternal', generation:-1 },
    { key:'masera_bhai', terms:['Cousin', 'Masiyai bhai', "Masi's son"], gujaratiTerm:'માસિયાઈ ભાઈ', heading:"Cousin (male) — Masi's son", label:"Mother's sister's son · Masiyai bhai",    gender:'m', branch:'maternal', generation:0  },
    { key:'maseri_bhen', terms:['Cousin', 'Masiyai bhen', "Masi's daughter"], gujaratiTerm:'માસિયાઈ બહેન', heading:"Cousin (female) — Masi's daughter", label:"Mother's sister's daughter · Masiyai bhen", gender:'f', branch:'maternal', generation:0  },
    { key:'mama_son', terms:['Cousin', "Mama's son"], gujaratiTerm:'મામાનો દીકરો', heading:"Cousin (male) — Mama's son", label:"Mother's brother's son",      gender:'m', branch:'maternal', generation:0  },
    { key:'mama_daughter', terms:['Cousin', "Mama's daughter"], gujaratiTerm:'મામાની દીકરી', heading:"Cousin (female) — Mama's daughter", label:"Mother's brother's daughter", gender:'f', branch:'maternal', generation:0  },
  ]},
  { group:'Paternal side', subtitle:'Baap ki taraf', branch:'paternal', relations:[
    { key:'dada',          terms:['Dada','Dada-ji'],          gujaratiTerm:'દાદા', label:"Grandparent · Father's father",          gender:'m', branch:'paternal', generation:-2 },
    { key:'dadi',          terms:['Dadi','Dadi-ji','Dadima'], gujaratiTerm:'દાદી', label:"Grandparent · Father's mother",          gender:'f', branch:'paternal', generation:-2 },
    { key:'kaka',          terms:['Kaka','Chacha'],           gujaratiTerm:'કાકા', label:"Uncle · Father's brother",         gender:'m', branch:'paternal', generation:-1, kin:'kaka' },
    { key:'kaki',          terms:['Kaki','Chachi'],           gujaratiTerm:'કાકી', label:"Aunt · Father's brother's wife",  gender:'f', branch:'paternal', generation:-1, kin:'kaki' },
    { key:'foi',           terms:['Foi','Foiba','Bua'],       gujaratiTerm:'ફોઈ', label:"Aunt · Father's sister",          gender:'f', branch:'paternal', generation:-1 },
    { key:'fuva',          terms:['Fuva','Fuvaji','Phupha'],  gujaratiTerm:'ફુવા', label:"Uncle · Father's sister's husband",gender:'m', branch:'paternal', generation:-1 },
    { key:'pitrai_bhai', terms:['Cousin', 'Pitrai bhai', "Father's brother's son"], gujaratiTerm:'પિતરાઈ ભાઈ', heading:"Cousin (male) — Kaka's son", label:"Father's brother's son · Pitrai bhai",      gender:'m', branch:'paternal', generation:0  },
    { key:'pitrai_bhen', terms:['Cousin', 'Pitrai bhen', "Father's brother's daughter"], gujaratiTerm:'પિતરાઈ બહેન', heading:"Cousin (female) — Kaka's daughter", label:"Father's brother's daughter · Pitrai bhen", gender:'f', branch:'paternal', generation:0  },
    { key:'foiferal_bhai', terms:['Cousin', "Foi's son"], gujaratiTerm:'ફોઈનો દીકરો', heading:"Cousin (male) — Foi's son", label:"Father's sister's son",      gender:'m', branch:'paternal', generation:0  },
    { key:'foiferal_bhen', terms:['Cousin', "Foi's daughter"], gujaratiTerm:'ફોઈની દીકરી', heading:"Cousin (female) — Foi's daughter", label:"Father's sister's daughter", gender:'f', branch:'paternal', generation:0  },
  ]},
  { group:"Spouse's family", subtitle:'Sasurak paksh', branch:'inlaw', relations:[
    { key:'sasur',   terms:['Sasur','Sasurji'],   gujaratiTerm:'સસરા', label:"Spouse's father",           gender:'m', branch:'inlaw', generation:-1 },
    { key:'saas',    terms:['Saas','Sasu'],        gujaratiTerm:'સાસુ', label:"Spouse's mother",           gender:'f', branch:'inlaw', generation:-1 },
    { key:'jeth',    terms:['Jeth','Jethji'],      gujaratiTerm:'જેઠ',  label:"Husband's elder brother",   gender:'m', branch:'inlaw', generation:0  },
    { key:'jethani', terms:['Jethani'],             gujaratiTerm:'જેઠાણી',label:"Jeth's wife",             gender:'f', branch:'inlaw', generation:0  },
    { key:'devar',   terms:['Devar','Devru'],       gujaratiTerm:'દેવર', label:"Husband's younger brother", gender:'m', branch:'inlaw', generation:0  },
    { key:'devrani', terms:['Devrani'],              gujaratiTerm:'દેરાણી',label:"Devar's wife",            gender:'f', branch:'inlaw', generation:0  },
    { key:'nanad',   terms:['Nanad'],               gujaratiTerm:'નણંદ', label:"Husband's sister",          gender:'f', branch:'inlaw', generation:0  },
    { key:'jija',    terms:['Das','Banevi','Jija'], gujaratiTerm:'દાસ', label:"Sister's or cousin sister's husband", gender:'m', branch:'inlaw', generation:0, kin:'banevi' },
    { key:'bhabhi',  terms:['Bhabhi'],              gujaratiTerm:'ભાભી', label:"Brother's or cousin brother's wife", gender:'f', branch:'inlaw', generation:0  },
  ]},
  { group:'Direct family', subtitle:null, branch:'direct', relations:[
    { key:'bhai', terms:['Bhai','Bhaiya','Dada(elder)'], gujaratiTerm:'ભાઈ',  label:'Brother',     gender:'m', branch:'direct', generation:0 },
    { key:'bhen', terms:['Bhen','Didi'],                  gujaratiTerm:'બહેન', label:'Sister',      gender:'f', branch:'direct', generation:0 },
    { key:'beta', terms:['Beta','Dikro'],                 gujaratiTerm:'બેટા', label:'Son',         gender:'m', branch:'direct', generation:1 },
    { key:'beti', terms:['Beti','Dikri'],                 gujaratiTerm:'બેટી', label:'Daughter',    gender:'f', branch:'direct', generation:1 },
    { key:'pota', terms:['Pota','Potro'],                 gujaratiTerm:'પૌત્ર', label:'Grandson',  gender:'m', branch:'direct', generation:2 },
    { key:'poti', terms:['Poti','Potri'],                 gujaratiTerm:'પૌત્રી', label:'Granddaughter', gender:'f', branch:'direct', generation:2 },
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
const RELATION_MAP = {};
RELATION_GROUPS.forEach(g => g.relations.forEach(r => { RELATION_MAP[r.key] = r; }));
