/**
 * villages.js
 * ─────────────────────────────────────────────────────────────
 * All 243 Leuva Patidar villages of South Gujarat, with known
 * transliteration variants and district assignments.
 *
 * Used by:
 *   - The form: autocomplete on the "Village / ancestral origin" field
 *   - collate.py: canonical alias lookup before fuzzy matching
 *
 * Districts covered: Surat, Navsari, Valsad, Tapi
 * (Originally all one Surat district — see PATIDAR_HISTORY.md)
 *
 * Source: Leuva Patidar Villages of South Gujarat
 */

const LEUVA_VILLAGES = [
  // ── A ──
  { name: 'Adada',           aliases: [],                           district: 'Navsari' },
  { name: 'Afva',            aliases: ['Isroli-Afva'],              district: 'Surat'   },
  { name: 'Amadhara',        aliases: [],                           district: 'Navsari' },
  { name: 'Amadpore',        aliases: ['Amadpor'],                  district: 'Navsari' },
  { name: 'Ambach',          aliases: [],                           district: 'Navsari' },
  { name: 'Ambheti',         aliases: [],                           district: 'Valsad'  },
  { name: 'Amdhar',          aliases: [],                           district: 'Navsari' },
  { name: 'Anklav',          aliases: ['Anklave'],                  district: 'Surat'   },
  { name: 'Asta',            aliases: [],                           district: 'Surat'   },
  { name: 'Astagam',         aliases: [],                           district: 'Navsari' },
  { name: 'Astan',           aliases: [],                           district: 'Surat'   },

  // ── B ──
  { name: 'Baben',           aliases: [],                           district: 'Surat'   },
  { name: 'Babla',           aliases: [],                           district: 'Surat'   },
  { name: 'Bagumara',        aliases: [],                           district: 'Surat'   },
  { name: 'Bajipura',        aliases: [],                           district: 'Valsad'  },
  { name: 'Bamanvel',        aliases: ['Bamanvela'],                district: 'Navsari' },
  { name: 'Barasadi',        aliases: [],                           district: 'Surat'   },
  { name: 'Bardoli',         aliases: ['Badoli'],                   district: 'Surat'   },
  { name: 'Bhamadia',        aliases: [],                           district: 'Valsad'  },
  { name: 'Bhamaiya',        aliases: [],                           district: 'Surat'   },
  { name: 'Bharampore',      aliases: ['Bharampora'],               district: 'Surat'   },
  { name: 'Bharmre-Manekpore', aliases: [],                         district: 'Surat'   },
  { name: 'Bhestan',         aliases: [],                           district: 'Surat'   },
  { name: 'Bhutsad',         aliases: [],                           district: 'Navsari' },
  { name: 'Bhuvasan',        aliases: [],                           district: 'Surat'   },
  { name: 'Bid-Ghej',        aliases: ['Bid Ghej','Ghej-Bid'],      district: 'Navsari' },
  { name: 'Bilimora',        aliases: ['Bilimoda','Bilimore'],       district: 'Navsari' },
  { name: 'Binwada',         aliases: [],                           district: 'Valsad'  },
  { name: 'Bodali',          aliases: [],                           district: 'Navsari' },
  { name: 'Bodlai',          aliases: [],                           district: 'Valsad'  },
  { name: 'Butwada',         aliases: [],                           district: 'Tapi'    },

  // ── C ──
  { name: 'Chanvai',         aliases: [],                           district: 'Valsad'  },
  { name: 'Chikhli',         aliases: ['Chikli','Chikhali','Chikali','Chichli'], district: 'Navsari' },
  { name: 'Chikhli-Derod',   aliases: [],                           district: 'Navsari' },
  { name: 'Chikhli-Dungar',  aliases: [],                           district: 'Navsari' },
  { name: 'Chokhad',         aliases: [],                           district: 'Navsari' },
  { name: 'Chovisi-Moti',    aliases: [],                           district: 'Navsari' },
  { name: 'Chovisi-Nani',    aliases: [],                           district: 'Navsari' },

  // ── D ──
  { name: 'Daman',           aliases: [],                           district: 'Daman'   },
  { name: 'Dandeshwar',      aliases: [],                           district: 'Navsari' },
  { name: 'Dandvalli',       aliases: ['Dandvali'],                 district: 'Valsad'  },
  { name: 'Dastan',          aliases: [],                           district: 'Surat'   },
  { name: 'Degaam',          aliases: [],                           district: 'Surat'   },
  { name: 'Degama',          aliases: [],                           district: 'Tapi'    },
  { name: 'Delad',           aliases: [],                           district: 'Navsari' },
  { name: 'Derod',           aliases: [],                           district: 'Navsari' },
  { name: 'Devadh',          aliases: [],                           district: 'Navsari' },
  { name: 'Dhaman',          aliases: [],                           district: 'Navsari' },
  { name: 'Dhamdod',         aliases: [],                           district: 'Navsari' },
  { name: 'Dhanori',         aliases: [],                           district: 'Navsari' },
  { name: 'Dharampur',       aliases: [],                           district: 'Valsad'  },
  { name: 'Dharotha',        aliases: [],                           district: 'Surat'   },
  { name: 'Digas',           aliases: [],                           district: 'Surat'   },
  { name: 'Donja',           aliases: [],                           district: 'Navsari' },
  { name: 'Drangadhra',      aliases: [],                           district: 'Surat'   },
  { name: 'Dumbhal',         aliases: [],                           district: 'Surat'   },
  { name: 'Dungar',          aliases: [],                           district: 'Surat'   },
  { name: 'Dungar-Chikhli',  aliases: [],                           district: 'Navsari' },
  { name: 'Dungari',         aliases: [],                           district: 'Navsari' },

  // ── E ──
  { name: 'Ena-Tundi',       aliases: ['Enatundi'],                 district: 'Surat'   },
  { name: 'Endhal',          aliases: [],                           district: 'Navsari' },

  // ── F ──
  { name: 'Fadvel',          aliases: [],                           district: 'Navsari' },
  { name: 'Falod-Moti',      aliases: [],                           district: 'Surat'   },
  { name: 'Fulpada',         aliases: [],                           district: 'Surat'   },

  // ── G ──
  { name: 'Gandeva',         aliases: ['Gandheva'],                 district: 'Navsari' },
  { name: 'Gandevi',         aliases: ['Gandhevi'],                 district: 'Navsari' },
  { name: 'Ganesh-Sisodra',  aliases: [],                           district: 'Navsari' },
  { name: 'Gekti',           aliases: [],                           district: 'Navsari' },
  { name: 'Ghej-Bid',        aliases: ['Bid-Ghej'],                 district: 'Navsari' },
  { name: 'Godadha',         aliases: [],                           district: 'Tapi'    },
  { name: 'Goji',            aliases: [],                           district: 'Surat'   },
  { name: 'Golwad',          aliases: [],                           district: 'Navsari' },
  { name: 'Gordha',          aliases: [],                           district: 'Surat'   },
  { name: 'Gorgam',          aliases: [],                           district: 'Valsad'  },
  { name: 'Gunaswel',        aliases: ['Gunasvel'],                 district: 'Navsari' },
  { name: 'Gurukul-Supa',    aliases: [],                           district: 'Navsari' },

  // ── H ──
  { name: 'Haladhava',       aliases: [],                           district: 'Navsari' },
  { name: 'Hanuman Bhagda',  aliases: [],                           district: 'Surat'   },
  { name: 'Hathuka',         aliases: [],                           district: 'Tapi'    },

  // ── I ──
  { name: 'Isroli-Afva',     aliases: ['Afva'],                     district: 'Surat'   },

  // ── J ──
  { name: 'Jalalpore',       aliases: ['Jalalpor'],                 district: 'Navsari' },
  { name: 'Jamania',         aliases: [],                           district: 'Tapi'    },
  { name: 'Jatpor',          aliases: ['Jatpore'],                  district: 'Navsari' },
  { name: 'Jujva',           aliases: [],                           district: 'Valsad'  },

  // ── K ──
  { name: 'Kachigam',        aliases: [],                           district: 'Valsad'  },
  { name: 'Kadod',           aliases: [],                           district: 'Surat'   },
  { name: 'Kadodara',        aliases: [],                           district: 'Surat'   },
  { name: 'Kalakachha',      aliases: [],                           district: 'Navsari' },
  { name: 'Kalakva',         aliases: ['Kalakwa'],                  district: 'Navsari' },
  { name: 'Kaliyari',        aliases: [],                           district: 'Navsari' },
  { name: 'Kalvada',         aliases: [],                           district: 'Valsad'  },
  { name: 'Kani',            aliases: [],                           district: 'Surat'   },
  { name: 'Kanjanhari',      aliases: ['kanjanhari'],               district: 'Valsad'  },
  { name: 'Kantali',         aliases: [],                           district: 'Surat'   },
  { name: 'Karachka',        aliases: [],                           district: 'Surat'   },
  { name: 'Kareli',          aliases: [],                           district: 'Surat'   },
  { name: 'Kevada',          aliases: [],                           district: 'Valsad'  },
  { name: 'Khad-Chhipa',     aliases: [],                           district: 'Surat'   },
  { name: 'Khad-Supa',       aliases: [],                           district: 'Navsari' },
  { name: 'Khajurdi',        aliases: [],                           district: 'Valsad'  },
  { name: 'Khambhda',        aliases: [],                           district: 'Navsari' },
  { name: 'Khaparia',        aliases: [],                           district: 'Surat'   },
  { name: 'Kharad-Chhitra',  aliases: [],                           district: 'Surat'   },
  { name: 'Kharvasa',        aliases: [],                           district: 'Navsari' },
  { name: 'Khergam',         aliases: [],                           district: 'Navsari' },
  { name: 'Khoj-Pardi',      aliases: [],                           district: 'Surat'   },
  { name: 'Kholwad',         aliases: [],                           district: 'Surat'   },
  { name: 'Kikwad',          aliases: [],                           district: 'Surat'   },
  { name: 'Kolasana',        aliases: [],                           district: 'Navsari' },
  { name: 'Kosmada',         aliases: [],                           district: 'Surat'   },
  { name: 'Kothamdi',        aliases: [],                           district: 'Navsari' },
  { name: 'Kuched',          aliases: [],                           district: 'Navsari' },
  { name: 'Kukeri',          aliases: [],                           district: 'Navsari' },
  { name: 'Kumbharia',       aliases: [],                           district: 'Navsari' },
  { name: 'Kurel',           aliases: ['Matvad-Kurel'],             district: 'Navsari' },

  // ── L ──
  { name: 'Lakhanpore',      aliases: ['Lakhanpor'],                district: 'Surat'   },
  { name: 'Laskana',         aliases: [],                           district: 'Surat'   },
  { name: 'Lilapore',        aliases: ['Lilapor'],                  district: 'Valsad'  },

  // ── M ──
  { name: 'Machhad',         aliases: [],                           district: 'Navsari' },
  { name: 'Madhi',           aliases: [],                           district: 'Surat'   },
  { name: 'Mahuva',          aliases: [],                           district: 'Surat'   },
  { name: 'Malekpore',       aliases: ['Malekpor'],                 district: 'Surat'   },
  { name: 'Mandvi',          aliases: [],                           district: 'Surat',
    note: 'Mandvi (Surat district) — distinct from Mandvi in Kutch' },
  { name: 'Manekpore',       aliases: ['Manekpor'],                 district: 'Surat'   },
  { name: 'Mangrolia',       aliases: [],                           district: 'Surat'   },
  { name: 'Matvad-Kurel',    aliases: ['Kurel'],                    district: 'Navsari' },
  { name: 'Minkach',         aliases: [],                           district: 'Navsari' },
  { name: 'Minkachha',       aliases: [],                           district: 'Navsari' },
  { name: 'Mori',            aliases: [],                           district: 'Navsari' },
  { name: 'Mota',            aliases: [],                           district: 'Surat'   },
  { name: 'Munsad',          aliases: [],                           district: 'Navsari' },

  // ── N ──
  { name: 'Nagod',           aliases: [],                           district: 'Surat'   },
  { name: 'Nandida',         aliases: [],                           district: 'Surat'   },
  { name: 'Nansad',          aliases: [],                           district: 'Valsad'  },
  { name: 'Nasura',          aliases: [],                           district: 'Surat'   },
  { name: 'Navafalia',       aliases: ['Navafalia'],                district: 'Navsari' },
  { name: 'Navagam',         aliases: [],                           district: 'Surat'   },
  { name: 'Navsari',         aliases: ['Navasari','Naosari'],       district: 'Navsari',
    note: 'District headquarters' },
  { name: 'Nevri',           aliases: [],                           district: 'Valsad'  },
  { name: 'Ninat',           aliases: [],                           district: 'Surat'   },
  { name: 'Niyol',           aliases: [],                           district: 'Surat'   },
  { name: 'Nizar',           aliases: [],                           district: 'Surat'   },
  { name: 'Nogama',          aliases: [],                           district: 'Navsari' },

  // ── O ──
  { name: 'Orgam',           aliases: [],                           district: 'Surat'   },
  { name: 'Orna',            aliases: [],                           district: 'Surat'   },

  // ── P ──
  { name: 'Padaria',         aliases: [],                           district: 'Surat'   },
  { name: 'Pahadfalia',      aliases: [],                           district: 'Valsad'  },
  { name: 'Palan',           aliases: [],                           district: 'Valsad'  },
  { name: 'Panaj',           aliases: [],                           district: 'Navsari' },
  { name: 'Pardi-Arak',      aliases: [],                           district: 'Valsad'  },
  { name: 'Pardi-Khoj',      aliases: [],                           district: 'Surat'   },
  { name: 'Pardi-Killa',     aliases: [],                           district: 'Valsad'  },
  { name: 'Pardi-Nogama',    aliases: [],                           district: 'Valsad'  },
  { name: 'Pardi-Pata',      aliases: [],                           district: 'Surat'   },
  { name: 'Pardi-Valsad',    aliases: [],                           district: 'Valsad'  },
  { name: 'Pariya',          aliases: [],                           district: 'Navsari' },
  { name: 'Parsivad',        aliases: [],                           district: 'Navsari' },
  { name: 'Pathradia',       aliases: [],                           district: 'Surat'   },
  { name: 'Pathron',         aliases: [],                           district: 'Surat'   },
  { name: 'Pera',            aliases: [],                           district: 'Navsari' },
  { name: 'Pinsad',          aliases: [],                           district: 'Navsari' },
  { name: 'Pipalgabhan',     aliases: [],                           district: 'Navsari' },
  { name: 'Pisad',           aliases: [],                           district: 'Surat'   },
  { name: 'Pitha',           aliases: [],                           district: 'Valsad'  },
  { name: 'Puna',            aliases: [],                           district: 'Surat'   },

  // ── R ──
  { name: 'Rajpura',         aliases: [],                           district: 'Surat'   },
  { name: 'Ranirajpura',     aliases: [],                           district: 'Navsari' },
  { name: 'Ratania',         aliases: [],                           district: 'Surat'   },
  { name: 'Rola-Dungari',    aliases: [],                           district: 'Valsad'  },
  { name: 'Rumla',           aliases: [],                           district: 'Navsari' },
  { name: 'Rundhvada',       aliases: ['Rundhwada'],                district: 'Surat'   },
  { name: 'Rupwada (Vyara)', aliases: ['Rupwada'],                  district: 'Tapi'    },
  { name: 'Ruva',            aliases: [],                           district: 'Surat'   },

  // ── S ──
  { name: 'Sadadvel',        aliases: [],                           district: 'Surat'   },
  { name: 'Sadakpor',        aliases: ['Sadakpore'],                district: 'Navsari' },
  { name: 'Sadlav',          aliases: [],                           district: 'Navsari' },
  { name: 'Sadodra',         aliases: [],                           district: 'Navsari' },
  { name: 'Samthan',         aliases: [],                           district: 'Surat'   },
  { name: 'Sandalpore',      aliases: ['Sandalpor'],                district: 'Navsari' },
  { name: 'Sanjan',          aliases: [],                           district: 'Valsad'  },
  { name: 'Sarai',           aliases: [],                           district: 'Navsari' },
  { name: 'Saravni',         aliases: [],                           district: 'Navsari' },
  { name: 'Sarbhon',         aliases: [],                           district: 'Surat'   },
  { name: 'Saroli',          aliases: [],                           district: 'Surat'   },
  { name: 'Sarona',          aliases: [],                           district: 'Navsari' },
  { name: 'Satem',           aliases: [],                           district: 'Navsari' },
  { name: 'Sayadla',         aliases: [],                           district: 'Navsari' },
  { name: 'Segva',           aliases: [],                           district: 'Navsari' },
  { name: 'Sejvad',          aliases: [],                           district: 'Surat'   },
  { name: 'Sevani',          aliases: [],                           district: 'Surat'   },
  { name: 'Shahu',           aliases: [],                           district: 'Navsari' },
  { name: 'Shamalfalia',     aliases: [],                           district: 'Navsari' },
  { name: 'Shampura',        aliases: [],                           district: 'Navsari' },
  { name: 'Sindhai (Bansda)',aliases: ['Sindhai'],                  district: 'Navsari' },
  { name: 'Singod',          aliases: [],                           district: 'Navsari' },
  { name: 'Sisodra-Arak',    aliases: ['Sisodra'],                  district: 'Navsari' },
  { name: 'Siyada',          aliases: [],                           district: 'Navsari' },
  { name: 'Siyod',           aliases: [],                           district: 'Surat'   },
  { name: 'Sonwada',         aliases: [],                           district: 'Valsad'  },
  { name: 'Soyani',          aliases: [],                           district: 'Surat'   },
  { name: 'Supa',            aliases: ['Gurukul-Supa','Khad-Supa'], district: 'Navsari' },
  { name: 'Surat',           aliases: ['Surate'],                   district: 'Surat',
    note: 'District city — British-era spelling was Surate' },
  { name: 'Surkhai',         aliases: [],                           district: 'Navsari' },
  { name: 'Syadla',          aliases: [],                           district: 'Navsari' },

  // ── T ──
  { name: 'Tankal',          aliases: [],                           district: 'Navsari' },
  { name: 'Tarbhon',         aliases: [],                           district: 'Surat'   },
  { name: 'Tarsadi',         aliases: [],                           district: 'Surat'   },
  { name: 'Thakkarwada',     aliases: [],                           district: 'Valsad'  },
  { name: 'Tighra',          aliases: [],                           district: 'Surat'   },
  { name: 'Timba',           aliases: [],                           district: 'Surat'   },
  { name: 'Timberva',        aliases: [],                           district: 'Navsari' },
  { name: 'Toli',            aliases: [],                           district: 'Navsari' },
  { name: 'Tundi',           aliases: [],                           district: 'Surat'   },

  // ── U ──
  { name: 'Uchharel',        aliases: [],                           district: 'Surat'   },
  { name: 'Udvada',          aliases: ['Udwada'],                   district: 'Valsad'  },
  { name: 'Umrakh',          aliases: [],                           district: 'Surat'   },
  { name: 'Unai',            aliases: [],                           district: 'Tapi'    },
  { name: 'Undach',          aliases: [],                           district: 'Navsari' },
  { name: 'Unn',             aliases: [],                           district: 'Navsari' },
  { name: 'Uva',             aliases: [],                           district: 'Surat'   },

  // ── V ──
  { name: 'Vachharvad',      aliases: [],                           district: 'Navsari' },
  { name: 'Vadhvania',       aliases: [],                           district: 'Surat'   },
  { name: 'Vadoli',          aliases: [],                           district: 'Navsari' },
  { name: 'Vaghchhhipa-Moti', aliases: [],                          district: 'Valsad'  },
  { name: 'Vaghech',         aliases: [],                           district: 'Surat'   },
  { name: 'Vaghecha',        aliases: [],                           district: 'Surat'   },
  { name: 'Vaghrech',        aliases: [],                           district: 'Navsari' },
  { name: 'Valod',           aliases: [],                           district: 'Tapi'    },
  { name: 'Valsad',          aliases: ['Bulsar','Bulsad'],          district: 'Valsad',
    note: 'British-era name was Bulsar — will not fuzzy-match without alias' },
  { name: 'Vandervella',     aliases: [],                           district: 'Navsari' },
  { name: 'Vanesa',          aliases: [],                           district: 'Surat'   },
  { name: 'Vankal',          aliases: [],                           district: 'Valsad'  },
  { name: 'Vankaner',        aliases: [],                           district: 'Surat'   },
  { name: 'Vansda',          aliases: [],                           district: 'Navsari' },
  { name: 'Vanz',            aliases: [],                           district: 'Surat'   },
  { name: 'Vanzana',         aliases: [],                           district: 'Navsari' },
  { name: 'Vapi',            aliases: [],                           district: 'Valsad'  },
  { name: 'Varad',           aliases: [],                           district: 'Surat'   },
  { name: 'Velanpur',        aliases: [],                           district: 'Navsari' },
  { name: 'Vihan',           aliases: [],                           district: 'Surat'   },
  { name: 'Viraval',         aliases: [],                           district: 'Navsari' },
  { name: 'Vyara',           aliases: ['Biara','Rupwada (Vyara)'],  district: 'Tapi'    },

  // ── Z ──
  { name: 'Zervavra',        aliases: [],                           district: 'Navsari' },
];

/**
 * Flat list of all searchable strings (canonical + aliases).
 * Used to populate the autocomplete datalist.
 */
const VILLAGE_SEARCH_TERMS = (() => {
  const terms = new Set();
  LEUVA_VILLAGES.forEach(v => {
    terms.add(v.name);
    v.aliases.forEach(a => terms.add(a));
  });
  return Array.from(terms).sort();
})();

/**
 * Alias map: any variant → canonical village name.
 * Used by collate.py (via the raw_json column) to normalise
 * before fuzzy matching.
 */
const VILLAGE_ALIAS_MAP = (() => {
  const map = {};
  LEUVA_VILLAGES.forEach(v => {
    map[v.name.toLowerCase()] = v.name;
    v.aliases.forEach(a => { map[a.toLowerCase()] = v.name; });
  });
  return map;
})();

/**
 * Look up a village name (or alias) → canonical entry.
 * Returns null if not found (may be outside South Gujarat).
 */
function findVillage(input) {
  if (!input) return null;
  const key = input.trim().toLowerCase();
  const canonical = VILLAGE_ALIAS_MAP[key];
  if (!canonical) return null;
  return LEUVA_VILLAGES.find(v => v.name === canonical) || null;
}

/**
 * Village picker: a drop-down list with type-to-filter, on any input.
 * ─────────────────────────────────────────────────────────────
 * Tapping the field or its ▾ button opens the full list (A–Z, with
 * district and the Gujarati spelling), at the village already filled in. Typing narrows it, matching
 * other spellings too ("Biara" finds Vyara). Picking an entry fills in
 * the standard spelling, so the same village is always written the same
 * way. A village that isn't listed can still be typed in.
 *
 * Inputs marked data-village are wired automatically on page load;
 * attachVillageAutocomplete(input) wires one by hand (safe to repeat).
 */
const _vt = (en, gu) => (typeof SiteLang !== 'undefined') ? SiteLang.t(en, gu) : en;
const _vGu = name => (typeof Translit !== 'undefined' && Translit.toGu) ? Translit.toGu(name) : '';

// Villages matching `q`, best first: name starts with q, then another
// spelling starts with q, then q anywhere. Empty q = every village A–Z.
function searchVillages(q) {
  q = (q || '').trim().toLowerCase();
  if (!q) return LEUVA_VILLAGES.map(v => ({ v, via: null }));
  const out = [];
  LEUVA_VILLAGES.forEach(v => {
    const name = v.name.toLowerCase();
    const alias = v.aliases.find(a => a.toLowerCase().startsWith(q)) || v.aliases.find(a => a.toLowerCase().includes(q));
    let rank = name.startsWith(q) ? 0 : (alias && alias.toLowerCase().startsWith(q)) ? 1 : name.includes(q) ? 2 : alias ? 3 : -1;
    if (rank < 0) return;
    out.push({ v, via: rank === 0 || rank === 2 ? null : alias, rank });
  });
  return out.sort((a, b) => a.rank - b.rank || a.v.name.localeCompare(b.v.name));
}

function attachVillageAutocomplete(inputEl) {
  if (!inputEl || inputEl.dataset.villageWired) return;
  inputEl.dataset.villageWired = '1';
  inputEl.removeAttribute('list');
  inputEl.setAttribute('autocomplete', 'off');
  if (!inputEl.placeholder) inputEl.placeholder = 'e.g. Chikhli';

  const uid = 'vc-' + (inputEl.id || Math.random().toString(36).slice(2));
  const wrap = document.createElement('div');
  wrap.className = 'vc';
  inputEl.parentNode.insertBefore(wrap, inputEl);
  wrap.appendChild(inputEl);

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'vc-toggle';
  btn.tabIndex = -1;
  btn.textContent = '▾';
  btn.setAttribute('aria-label', _vt('Show the list of villages', 'ગામોની યાદી બતાવો'));
  wrap.appendChild(btn);

  const list = document.createElement('ul');
  list.className = 'vc-list';
  list.id = uid + '-list';
  list.setAttribute('role', 'listbox');
  list.hidden = true;
  wrap.appendChild(list);

  let hint = inputEl.id && document.getElementById(inputEl.id + '-hint');
  if (!hint) {
    hint = document.createElement('span');
    hint.className = 'village-hint';
    hint.hidden = true;
    if (inputEl.id) hint.id = inputEl.id + '-hint';
    wrap.after(hint);
  }

  inputEl.setAttribute('role', 'combobox');
  inputEl.setAttribute('aria-autocomplete', 'list');
  inputEl.setAttribute('aria-expanded', 'false');
  inputEl.setAttribute('aria-controls', list.id);

  let items = [], active = -1;

  // Opened on a village that is already filled in, the whole list is shown, at
  // that village, so that another one can be picked. Typing narrows the list.
  function render(typing) {
    const current = !typing && findVillage(inputEl.value)?.name;
    const typed = current ? '' : inputEl.value.trim();
    const hits = searchVillages(typed);
    items = hits.map(h => ({ value: h.v.name, v: h.v, via: h.via }));
    const exact = typed && findVillage(typed);
    if (typed && !exact) items.push({ value: typed, other: true });
    list.innerHTML = '';
    if (!typed) {
      const head = document.createElement('li');
      head.className = 'vc-head';
      head.setAttribute('role', 'presentation');
      head.textContent = _vt(`${LEUVA_VILLAGES.length} villages · type to narrow, or pick one`, `${LEUVA_VILLAGES.length} ગામ · લખીને શોધો અથવા પસંદ કરો`);
      list.appendChild(head);
    }
    items.forEach((it, i) => {
      const li = document.createElement('li');
      li.id = `${uid}-opt-${i}`;
      li.setAttribute('role', 'option');
      li.className = 'vc-opt' + (it.other ? ' vc-other' : '');
      if (it.other) {
        li.textContent = _vt(`Use “${it.value}” — not in the list`, `“${it.value}” વાપરો — યાદીમાં નથી`);
      } else {
        const name = document.createElement('span');
        name.className = 'vc-name';
        name.textContent = it.v.name;
        const gu = _vGu(it.v.name);
        if (gu) { const g = document.createElement('span'); g.className = 'vc-gu'; g.lang = 'gu'; g.textContent = gu; name.appendChild(g); }
        const meta = document.createElement('span');
        meta.className = 'vc-meta';
        meta.textContent = [it.via ? _vt(`also “${it.via}”`, `“${it.via}” પણ`) : '', it.v.district].filter(Boolean).join(' · ');
        li.append(name, meta);
      }
      // mousedown, not click, so the input keeps focus
      li.addEventListener('mousedown', e => { e.preventDefault(); choose(i); });
      list.appendChild(li);
    });
    if (!items.length) {
      const none = document.createElement('li');
      none.className = 'vc-head';
      none.textContent = _vt('No match — type the village as you know it', 'મળ્યું નહીં — ગામ જેમ ખબર હોય તેમ લખો');
      list.appendChild(none);
    }
    setActive(current ? items.findIndex(it => it.value === current) : typed && items.length && !items[0].other ? 0 : -1);
  }
  function setActive(i) {
    active = i;
    [...list.querySelectorAll('.vc-opt')].forEach((li, k) => li.classList.toggle('active', k === i));
    const el = i >= 0 && document.getElementById(`${uid}-opt-${i}`);
    if (el) { inputEl.setAttribute('aria-activedescendant', el.id); el.scrollIntoView({ block: 'nearest' }); }
    else inputEl.removeAttribute('aria-activedescendant');
  }
  function open(typing) {
    if (!list.hidden) return;
    list.hidden = false;   // before render(), which scrolls to the chosen village
    render(typing);
    wrap.classList.add('open');
    inputEl.setAttribute('aria-expanded', 'true');
  }
  function close() {
    list.hidden = true;
    wrap.classList.remove('open');
    inputEl.setAttribute('aria-expanded', 'false');
    inputEl.removeAttribute('aria-activedescendant');
  }
  function choose(i) {
    const it = items[i];
    if (!it) return;
    inputEl.value = it.value;
    close();
    showHint();
    inputEl.dispatchEvent(new Event('input', { bubbles: true }));
    inputEl.dispatchEvent(new Event('change', { bubbles: true }));
  }
  // District under the field; another spelling is saved as the standard one
  function showHint() {
    const typed = inputEl.value.trim();
    const match = findVillage(typed);
    if (match) {
      const respelled = match.name !== typed;
      if (respelled) inputEl.value = match.name;
      hint.textContent = respelled
        ? _vt(`Saved as ${match.name} (${match.district} district) — the usual spelling of “${typed}”`, `${match.name} (${match.district} જિલ્લો) તરીકે — “${typed}”ની સામાન્ય જોડણી`)
        : _vt(`${match.district} district${match.note ? ' · ' + match.note : ''}`, `${match.district} જિલ્લો${match.note ? ' · ' + match.note : ''}`);
      hint.hidden = false;
    } else if (typed) {
      hint.textContent = _vt("Not in the South Gujarat list — that's fine, it's saved as typed", 'દક્ષિણ ગુજરાતની યાદીમાં નથી — વાંધો નહીં, લખ્યું તેમ સચવાશે');
      hint.hidden = false;
    } else {
      hint.hidden = true;
    }
  }

  inputEl.addEventListener('focus', () => open());
  inputEl.addEventListener('click', () => open());
  inputEl.addEventListener('input', e => { if (e.isTrusted) { if (list.hidden) open(true); else render(true); } });
  inputEl.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (list.hidden) { open(); return; }
      const n = items.length;
      if (!n) return;
      setActive(e.key === 'ArrowDown' ? (active + 1) % n : (active - 1 + n) % n);
    } else if (e.key === 'Enter' && !list.hidden && active >= 0) {
      e.preventDefault();
      choose(active);
    } else if (e.key === 'Escape' && !list.hidden) {
      e.preventDefault();
      close();
    } else if (e.key === 'Tab') {
      close();
    }
  });
  // afterPress is in fieldhints.js, which only the forms load
  inputEl.addEventListener('blur', () => { close(); typeof afterPress === 'function' ? afterPress(showHint) : showHint(); });
  btn.addEventListener('mousedown', e => {
    e.preventDefault();
    if (list.hidden) { inputEl.focus(); open(); } else close();
  });
}

function attachAllVillagePickers(root) {
  (root || document).querySelectorAll('input[data-village]').forEach(attachVillageAutocomplete);
}
if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => attachAllVillagePickers());
  else attachAllVillagePickers();
}
