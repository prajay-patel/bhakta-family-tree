/**
 * translit.js — names and places in English letters ⇄ Gujarati script.
 * ─────────────────────────────────────────────────────────────
 *   Translit.toGu('Mukesh Bharatbhai Patel')  → 'મુકેશ ભરતભાઈ પટેલ'
 *   Translit.toLatin('ઓધવભાઈ પટેલ')           → 'Odhavbhai Patel'
 *   Translit.hasGu(text)                      → true if it contains Gujarati script
 *   Translit.digits('1956')                   → '૧૯૫૬'
 *
 * English → Gujarati is a best guess (English spellings of Indian names
 * are ambiguous: t/ત or ટ, a/અ or આ, i/ઇ or ઈ). Common words that the rules
 * get wrong are fixed in WORDS below — add to it when you spot one. A
 * Gujarati spelling typed on the form (name_gu) always wins over a guess.
 * Gujarati → English is regular (the script is phonetic).
 *
 * python/translit.py in the private repo has the same Gujarati → English rules.
 */
const Translit = (() => {
  // Exact spellings for words the rules would get wrong (lower-case key)
  const WORDS = {
    patel: 'પટેલ', bhakta: 'ભક્ત', bhagat: 'ભગત', desai: 'દેસાઈ', amin: 'અમીન', naik: 'નાયક',
    mistry: 'મિસ્ત્રી', shah: 'શાહ', mehta: 'મહેતા', rana: 'રાણા', kanbi: 'કણબી', gandhi: 'ગાંધી',
    modi: 'મોદી', prajapati: 'પ્રજાપતિ', thakor: 'ઠાકોર', solanki: 'સોલંકી', chauhan: 'ચૌહાણ',
    parmar: 'પરમાર', rathod: 'રાઠોડ', joshi: 'જોશી', trivedi: 'ત્રિવેદી', pandya: 'પંડ્યા',
    bhai: 'ભાઈ', ben: 'બેન', bhen: 'બહેન', behn: 'બહેન', ji: 'જી', ba: 'બા', bapu: 'બાપુ',
    muks: 'મુક્સ', krishna: 'કૃષ્ણ', shri: 'શ્રી', shree: 'શ્રી', prakash: 'પ્રકાશ', kanti: 'કાંતિ', shanti: 'શાંતિ',
    lakshmi: 'લક્ષ્મી', laxmi: 'લક્ષ્મી', ganesh: 'ગણેશ', ramesh: 'રમેશ', dinesh: 'દિનેશ', mahesh: 'મહેશ',
    suresh: 'સુરેશ', naresh: 'નરેશ', kishor: 'કિશોર', kishore: 'કિશોર', jayesh: 'જયેશ', hitesh: 'હિતેશ',
    nikki: 'નિક્કી', jay: 'જય', ram: 'રામ', jim: 'જીમ', lal: 'લાલ', bhanu: 'ભાનુ', bhanumati: 'ભાનુમતી',
    shivani: 'શિવાની', hemlata: 'હેમલતા', karsan: 'કરસન', mrudula: 'મૃદુલા', urmila: 'ઊર્મિલા', sunita: 'સુનિતા',
    shruti: 'શ્રુતિ', odhav: 'ઓધવ', mukesh: 'મુકેશ', bharat: 'ભરત', vinay: 'વિનય', priya: 'પ્રિયા',
    chandrika: 'ચંદ્રિકા', geeta: 'ગીતા', gita: 'ગીતા', sita: 'સીતા', radha: 'રાધા', usha: 'ઉષા', asha: 'આશા',
    jaya: 'જયા', kamla: 'કમળા', kamala: 'કમળા', shanta: 'શાંતા', kalpana: 'કલ્પના', harshad: 'હર્ષદ', gandevi: 'ગણદેવી', manu: 'મનુ', nanu: 'નાનુ', bapuji: 'બાપુજી', kaka: 'કાકા',
    // Villages / places in South Gujarat whose spelling the rules miss
    surat: 'સુરત', navsari: 'નવસારી', valsad: 'વલસાડ', bardoli: 'બારડોલી', chikhli: 'ચીખલી',
    bilimora: 'બીલીમોરા', gandevi: 'ગણદેવી', vyara: 'વ્યારા', tapi: 'તાપી', orna: 'ઓરણા',
    pathradia: 'પથરાડિયા', mandvi: 'માંડવી', daman: 'દમણ', vapi: 'વાપી', india: 'ભારત',
  };
  // Countries (by the English name used on the form)
  const COUNTRIES = {
    'india': 'ભારત', 'kenya': 'કેન્યા', 'uganda': 'યુગાન્ડા', 'tanzania': 'તાંઝાનિયા', 'zambia': 'ઝામ્બિયા',
    'malawi': 'માલાવી', 'zimbabwe': 'ઝિમ્બાબ્વે', 'mozambique': 'મોઝામ્બિક', 'south africa': 'દક્ષિણ આફ્રિકા',
    'united kingdom': 'યુનાઇટેડ કિંગડમ', 'uk': 'યુનાઇટેડ કિંગડમ', 'united states': 'અમેરિકા',
    'united states of america': 'અમેરિકા', 'usa': 'અમેરિકા', 'canada': 'કેનેડા', 'australia': 'ઓસ્ટ્રેલિયા',
    'new zealand': 'ન્યુઝીલેન્ડ', 'myanmar': 'મ્યાનમાર', 'fiji': 'ફિજી', 'trinidad and tobago': 'ત્રિનિદાદ અને ટોબેગો',
    'guyana': 'ગયાના', 'panama': 'પનામા', 'portugal': 'પોર્ટુગલ', 'netherlands': 'નેધરલેન્ડ્સ',
    'germany': 'જર્મની', 'france': 'ફ્રાન્સ', 'belgium': 'બેલ્જિયમ', 'switzerland': 'સ્વિટ્ઝર્લેન્ડ',
    'uae': 'યુએઈ', 'united arab emirates': 'યુએઈ', 'singapore': 'સિંગાપોર', 'malaysia': 'મલેશિયા',
  };

  const GU_RANGE = /[઀-૿]/;
  const hasGu = s => GU_RANGE.test(String(s || ''));

  // ── English letters → Gujarati ───────────────────────────────
  const CONS = [['chh', 'છ'], ['ksh', 'ક્ષ'], ['gny', 'જ્ઞ'], ['kh', 'ખ'], ['gh', 'ઘ'], ['ch', 'ચ'], ['jh', 'ઝ'],
    ['th', 'થ'], ['dh', 'ધ'], ['ph', 'ફ'], ['bh', 'ભ'], ['sh', 'શ'], ['k', 'ક'], ['g', 'ગ'], ['c', 'ક'], ['j', 'જ'],
    ['t', 'ત'], ['d', 'દ'], ['n', 'ન'], ['p', 'પ'], ['b', 'બ'], ['m', 'મ'], ['y', 'ય'], ['r', 'ર'], ['l', 'લ'],
    ['v', 'વ'], ['w', 'વ'], ['s', 'સ'], ['h', 'હ'], ['z', 'ઝ'], ['f', 'ફ'], ['q', 'ક'], ['x', 'ક્સ']];
  // [latin, independent vowel, matra]
  const VOW = [['aa', 'આ', 'ા'], ['ai', 'ઐ', 'ૈ'], ['au', 'ઔ', 'ૌ'], ['ee', 'ઈ', 'ી'], ['ii', 'ઈ', 'ી'], ['oo', 'ઊ', 'ૂ'],
    ['ou', 'ઔ', 'ૌ'], ['a', 'અ', ''], ['i', 'ઇ', 'િ'], ['u', 'ઉ', 'ુ'], ['e', 'એ', 'ે'], ['o', 'ઓ', 'ો']];
  const VIRAMA = '્', ANUSVARA = 'ં';
  const take = (w, i, table) => table.find(([l]) => w.startsWith(l, i));

  function wordToGu(word) {
    const w = word.toLowerCase();
    if (WORDS[w]) return WORDS[w];
    // Honorific suffixes written into a name: Odhavbhai, Shantaben
    for (const suf of ['bhai', 'ben', 'bhen', 'lal']) {
      if (w.length > suf.length + 1 && w.endsWith(suf)) return wordToGu(word.slice(0, -suf.length)) + WORDS[suf];
    }
    let out = '', i = 0, prevCons = false, prevLat = '';
    const STOPS = /^(k|kh|g|gh|ch|chh|j|jh|t|th|d|dh|p|ph|b|bh)$/;
    while (i < w.length) {
      const c = take(w, i, CONS);
      if (c) {
        const next = take(w, i + c[0].length, CONS);
        // n / m before a stop consonant → anusvara (Chandrika → ચંદ્રિકા, Champa → ચંપા)
        if ((c[0] === 'n' || c[0] === 'm') && !prevCons && out && next && STOPS.test(next[0])) {
          out += ANUSVARA; i += 1; continue;
        }
        // Two consonants together: a true cluster at the start of a word, before
        // r / y / v, or a doubled letter (Prajay, Vidya, Nikki); otherwise
        // Gujarati usually writes the vowel between (Hemlata → હેમલતા, Karsan → કરસન)
        if (prevCons) {
          const cluster = !out.slice(0, -1).replace(/[\u0ACD]/g, '').length || /^[ryvw]$/.test(c[0]) || prevLat === 'r' || c[0] === prevLat;
          if (cluster) out += VIRAMA;
        }
        out += c[1]; i += c[0].length; prevCons = true; prevLat = c[0];
        continue;
      }
      const v = take(w, i, VOW);
      if (v) {
        let [lat, ind, mat] = v;
        const atEnd = i + lat.length >= w.length;
        if (atEnd && lat === 'i' && prevCons) mat = 'ી';            // final -i is usually long in Gujarati names
        if (atEnd && lat === 'a' && prevCons && w.length > 3) mat = 'ા';   // Urmila → ઉર્મિલા, Priya → પ્રિયા
        if (atEnd && lat === 'ai') { out += prevCons ? 'ાઈ' : 'આઈ'; i += 2; prevCons = false; continue; }  // Desai
        out += prevCons ? mat : ind;
        i += lat.length; prevCons = false; prevLat = '';
        continue;
      }
      out += w[i]; i += 1; prevCons = false; prevLat = '';   // digits, hyphens, anything else
    }
    return out;
  }

  function toGu(text) {
    if (!text) return '';
    if (hasGu(text)) return String(text);
    return String(text).split(/(\s+|-|,|\.|\(|\))/).map(p => /^[A-Za-z]+$/.test(p) ? wordToGu(p) : p).join('');
  }

  // ── Gujarati → English letters ───────────────────────────────
  const G_CONS = { 'ક': 'k', 'ખ': 'kh', 'ગ': 'g', 'ઘ': 'gh', 'ઙ': 'n', 'ચ': 'ch', 'છ': 'chh', 'જ': 'j', 'ઝ': 'jh', 'ઞ': 'n',
    'ટ': 't', 'ઠ': 'th', 'ડ': 'd', 'ઢ': 'dh', 'ણ': 'n', 'ત': 't', 'થ': 'th', 'દ': 'd', 'ધ': 'dh', 'ન': 'n',
    'પ': 'p', 'ફ': 'f', 'બ': 'b', 'ભ': 'bh', 'મ': 'm', 'ય': 'y', 'ર': 'r', 'લ': 'l', 'ળ': 'l', 'વ': 'v',
    'શ': 'sh', 'ષ': 'sh', 'સ': 's', 'હ': 'h' };
  const G_IND = { 'અ': 'a', 'આ': 'a', 'ઇ': 'i', 'ઈ': 'i', 'ઉ': 'u', 'ઊ': 'u', 'ઋ': 'ru', 'એ': 'e', 'ઐ': 'ai', 'ઓ': 'o', 'ઔ': 'au', 'ઍ': 'e', 'ઑ': 'o' };
  const G_MAT = { 'ા': 'a', 'િ': 'i', 'ી': 'i', 'ુ': 'u', 'ૂ': 'u', 'ૃ': 'ru', 'ે': 'e', 'ૈ': 'ai', 'ો': 'o', 'ૌ': 'au', 'ૅ': 'e', 'ૉ': 'o' };
  const G_DIG = '૦૧૨૩૪૫૬૭૮૯';

  const GU_SUFFIX = [['ભાઈ', 'bhai'], ['બેન', 'ben'], ['બહેન', 'bahen'], ['લાલ', 'lal']];
  function wordToLatin(w) {
    for (const [g, l] of GU_SUFFIX) {
      if (w.length > g.length + 1 && w.endsWith(g)) return wordToLatin(w.slice(0, -g.length)) + l;
    }
    // Syllables: { c: consonant latin|'', v: vowel latin, inherent: bool, cluster: bool }
    const syl = [];
    for (let i = 0; i < w.length; i++) {
      const ch = w[i];
      if (G_CONS[ch]) { const prev = syl[syl.length - 1]; syl.push({ c: G_CONS[ch], v: 'a', inherent: true, cluster: !!(prev && prev.halant) }); continue; }
      if (G_IND[ch]) { syl.push({ c: '', v: G_IND[ch], inherent: false }); continue; }
      const last = syl[syl.length - 1];
      if (G_MAT[ch] && last) { last.v = G_MAT[ch]; last.inherent = false; continue; }
      if (ch === VIRAMA && last) { last.v = ''; last.inherent = false; last.halant = true; continue; }
      if ((ch === ANUSVARA || ch === 'ઁ') && last) { last.nasal = true; continue; }
      if (ch === 'ઃ') continue;
      if (G_DIG.includes(ch)) { syl.push({ c: String(G_DIG.indexOf(ch)), v: '', inherent: false }); continue; }
      syl.push({ c: ch, v: '', inherent: false });
    }
    // Schwa deletion: the final inherent a is silent; then, right to left, an
    // inherent a is silent between a vowel and a consonant that keeps its own
    // inherent a (કરસન → Karsan, હેમલતા → Hemlata, but ભાનુમતી → Bhanumati).
    const fin = syl[syl.length - 1];
    if (syl.length > 1 && fin.inherent && !fin.cluster) { fin.v = ''; fin.inherent = false; }   // ભક્ત keeps it: Bhakta
    for (let i = syl.length - 2; i >= 1; i--) {
      const s = syl[i], next = syl[i + 1], prev = syl[i - 1];
      if (s.inherent && !s.nasal && s.c && next.c && next.inherent && next.v && prev.v) { s.v = ''; s.inherent = false; }
    }
    let out = '';
    syl.forEach((s, i) => {
      out += s.c + s.v;
      if (s.nasal) out += (syl[i + 1] && /^[pbm]/.test(syl[i + 1].c)) ? 'm' : 'n';
    });
    return out.charAt(0).toUpperCase() + out.slice(1);
  }

  function toLatin(text) {
    if (!text) return '';
    if (!hasGu(text)) return String(text);
    return String(text).split(/(\s+|-|,|\.|\(|\))/).map(p => hasGu(p) ? wordToLatin(p) : p).join('');
  }

  const digits = s => String(s == null ? '' : s).replace(/[0-9]/g, d => G_DIG[+d]);
  const country = s => COUNTRIES[String(s || '').trim().toLowerCase()] || toGu(s);

  return { toGu, toLatin, hasGu, digits, country, WORDS };
})();
if (typeof module !== 'undefined') module.exports = Translit;
