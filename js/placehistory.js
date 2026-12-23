/**
 * placehistory.js: who governed a place when someone was born there.
 * ─────────────────────────────────────────────────────────────
 * Not all of South Gujarat was British India. Surat district was, but Navsari,
 * Gandevi, Kamrej, Palsana, Mahuva and Vyara belonged to Baroda State, and
 * Dharampur and Bansda were small states of their own. Daman was Portuguese.
 *
 *   PlaceHistory.village('Orna', 1929)          { then, today }, or null when there is nothing to add
 *                                               (today is null if the district isn't certain)
 *   PlaceHistory.village('Orna', [1898, 1943])  the same for a birth year that is only roughly known:
 *                                               null unless the answer is the same for the whole range
 *   PlaceHistory.country('Kitwe, Zambia', 1958) 'Northern Rhodesia, under British rule', or null
 *   PlaceHistory.former('ZM')                   'Northern Rhodesia until October 1964', or null
 *
 * A village's ruler is worked out from the taluka it is in today. Boundaries
 * moved a little, so before 1950 it says "probably". Villages whose name is found in
 * several talukas, or in none, are left out: add one to TALUKAS once it is known.
 *
 * Sources: Census of India 2011 (villages by taluka); Census of Baroda 1901
 * (the talukas of Baroda's Navsari division); Encyclopaedia Britannica 1911
 * (Surat, and the states of the Surat Agency).
 */
const PlaceHistory = (() => {
  const TALUKAS = {
    Bardoli: 'Afva, Astan, Baben, Babla, Bardoli, Bhamaiya, Bharampore, Bhuvasan, Falod-Moti, Goji, Isroli-Afva, Kadod, Kantali, Karachka, Kharad-Chhitra, Khoj-Pardi, Kikwad, Madhi, Mangrolia, Mota, Nandida, Nasura, Ninat, Nizar, Orgam, Pardi-Khoj, Pathradia, Rajpura, Ruva, Samthan, Sarbhon, Sejvad, Tarbhon, Uchharel, Umrakh, Uva, Vadhvania, Vaghech, Vaghecha, Vankaner, Varad',
    Kamrej: 'Asta, Dharotha, Digas, Dungar, Kholwad, Kosmada, Nagod, Navagam, Orna, Rundhvada, Sevani, Timba, Vihan',
    Palsana: 'Bagumara, Barasadi, Dastan, Ena-Tundi, Kadodara, Lakhanpore, Malekpore, Niyol, Pardi-Pata, Pisad, Siyod, Soyani, Tundi, Vanesa',
    Mahuva: 'Kani, Mahuva, Pathron',
    Chorasi: 'Surat, Vanz',
    Mandvi: 'Mandvi, Ratania',
    Navsari: 'Adada, Amadpore, Astagam, Dandeshwar, Dhaman, Ganesh-Sisodra, Gurukul-Supa, Khad-Supa, Kurel, Matvad-Kurel, Munsad, Navsari, Pera, Pinsad, Sadlav, Satem, Shahu, Supa, Toli, Vachharvad, Viraval',
    Jalalpore: 'Bhutsad, Bodali, Chokhad, Jalalpore, Kalakachha, Kolasana, Kothamdi, Kuched, Machhad, Sadodra, Sandalpore',
    Gandevi: 'Bilimora, Endhal, Gandeva, Gandevi, Undach, Vaghrech',
    Chikhli: 'Amadhara, Amdhar, Bamanvel, Bid-Ghej, Chikhli, Donja, Fadvel, Gekti, Ghej-Bid, Kaliyari, Khambhda, Kukeri, Minkach, Minkachha, Panaj, Pipalgabhan, Rumla, Sadakpor, Saravni, Siyada, Surkhai, Tankal, Vanzana, Velanpur',
    Bansda: 'Sindhai (Bansda), Vandervella, Vansda',
    Valsad: 'Binwada, Bodlai, Chanvai, Gorgam, Jujva, Kalvada, Kanjanhari, Kevada, Khajurdi, Lilapore, Palan, Pitha, Rola-Dungari, Thakkarwada, Valsad',
    Pardi: 'Nevri, Udvada, Vaghchhhipa-Moti, Vapi',
    Umbergaon: 'Sanjan',
    Dharampur: 'Dharampur',
    Valod: 'Butwada, Degama, Hathuka, Jamania, Valod',
    Vyara: 'Rupwada (Vyara), Vyara',
  };
  // Names found in more than one taluka, all of them in British Surat district
  const BRITISH_EITHER_WAY = 'Ambach, Degaam, Kharvasa, Pariya, Puna, Saroli, Sayadla, Sonwada, Syadla';
  const BARODA = ['Kamrej', 'Palsana', 'Mahuva', 'Navsari', 'Gandevi', 'Vyara'];
  const STATES = { Dharampur: ['Dharampur State', 'ધરમપુર રાજ્ય'], Bansda: ['Bansda State', 'વાંસદા રાજ્ય'] };

  const rulers = { Daman: 'portugal' }, placed = new Set();   // placed: the taluka, and so today's district, is known
  Object.entries(TALUKAS).forEach(([t, names]) => names.split(', ').forEach(v => {
    placed.add(v);
    rulers[v] = BARODA.includes(t) ? 'baroda' : STATES[t] ? t : t === 'Umbergaon' ? 'thana' : 'surat';
  }));
  BRITISH_EITHER_WAY.split(', ').forEach(v => { rulers[v] = 'surat'; });

  const t = (en, gu) => SiteLang.t(en, gu);
  const FIRST = 1858;   // British Crown rule; who held which village before that isn't covered

  // What a village was part of in one year. Null: before the years covered, or the same as today
  function villageIn(ruler, y) {
    if (y < FIRST) return null;
    if (ruler === 'portugal') return y < 1961 ? t('Portuguese India', 'પોર્ટુગીઝ ભારત') : null;
    const british = ruler === 'surat' || ruler === 'thana';
    const district = ruler === 'surat' ? t('Surat district, ', 'સુરત જિલ્લો, ') : '';
    if (british && y < 1947) return district + t('Bombay Presidency, British India', 'મુંબઈ ઇલાકો, બ્રિટિશ ભારત');
    if (british && y === 1947) return district + t('British India until independence that August', 'ઑગસ્ટમાં આઝાદી સુધી બ્રિટિશ ભારત');
    if (ruler === 'baroda' && y < 1949) return t('Baroda State, ruled by the Gaekwad', 'વડોદરા રાજ્ય, ગાયકવાડનું શાસન') + (y < 1947 ? t(' under British oversight', ', બ્રિટિશ દેખરેખ હેઠળ') : '');
    if (ruler === 'baroda' && y === 1949) return t('Baroda State until it joined India that May', 'મે મહિનામાં ભારતમાં જોડાયું ત્યાં સુધી વડોદરા રાજ્ય');
    if (STATES[ruler] && y < 1948) return t(...STATES[ruler]) + (y < 1947 ? t(', under British oversight', ', બ્રિટિશ દેખરેખ હેઠળ') : '');
    if (STATES[ruler] && y === 1948) return t(...STATES[ruler]) + t(' until it joined India that year', ', તે વર્ષે ભારતમાં જોડાયું ત્યાં સુધી');
    if (y < 1960) return t('Bombay State, India (Gujarat was formed in 1960)', 'મુંબઈ રાજ્ય, ભારત (ગુજરાત ૧૯૬૦માં બન્યું)');
    return null;
  }

  // The answer for a year, or for a range if it never changes within it
  function steady(fn, when) {
    if (!when) return null;
    const [a, b] = Array.isArray(when) ? when : [when, when];
    if (!(a <= b)) return null;
    const first = fn(a);
    for (let y = a + 1; y <= b; y++) if (fn(y) !== first) return null;
    return first;
  }

  function village(name, when) {
    const v = findVillage(String(name || '').split(',')[0]);
    const ruler = v && rulers[v.name];
    const was = ruler && steady(y => villageIn(ruler, y), when);
    if (!was) return null;
    const place = isGujarati() ? Translit.toGu(v.district) : v.district;
    return {
      // From 1950 to 1960 it was Bombay State whichever taluka it was in
      then: ruler === 'portugal' || was === villageIn('surat', 1955) ? was : t(`Probably ${was}`, `સંભવતઃ ${was}`),
      today: ruler === 'portugal' ? t('Daman, India', 'દમણ, ભારત') : !placed.has(v.name) ? null : t(`${place} district, Gujarat, India`, `${place} જિલ્લો, ગુજરાત, ભારત`),
    };
  }
  const isGujarati = () => SiteLang.get() === 'gu';

  // African countries the family settled in, by the name they had before independence.
  // [country code, how it may be written, name, first year of that name, last year, when it ended]
  const COLONIES = [
    ['KE', /kenya/i, ['Kenya Colony', 'કેન્યા કોલોની'], 1920, 1963, ['December 1963', 'ડિસેમ્બર ૧૯૬૩']],
    ['UG', /uganda/i, ['Uganda Protectorate', 'યુગાન્ડા સંરક્ષિત પ્રદેશ'], 1894, 1962, ['October 1962', 'ઑક્ટોબર ૧૯૬૨']],
    ['TZ', /tanzania|tanganyika/i, ['Tanganyika', 'ટાંગાનિકા'], 1920, 1961, ['December 1961', 'ડિસેમ્બર ૧૯૬૧']],
    ['ZM', /zambia|northern rhodesia/i, ['Northern Rhodesia', 'ઉત્તર રોડેશિયા'], 1911, 1964, ['October 1964', 'ઑક્ટોબર ૧૯૬૪']],
    ['MW', /malawi|nyasaland/i, ['Nyasaland', 'ન્યાસાલેન્ડ'], 1907, 1964, ['July 1964', 'જુલાઈ ૧૯૬૪']],
    ['ZW', /zimbabwe|southern rhodesia/i, ['Southern Rhodesia', 'દક્ષિણ રોડેશિયા'], 1923, 1965, ['November 1965', 'નવેમ્બર ૧૯૬૫']],
    ['MZ', /mozambique/i, ['Portuguese Mozambique', 'પોર્ટુગીઝ મોઝામ્બિક'], 1891, 1975, ['June 1975', 'જૂન ૧૯૭૫']],
  ];
  function country(text, when) {
    if (/zanzibar/i.test(text || '')) return null;   // not part of Tanganyika
    const c = COLONIES.find(x => x[1].test(text || ''));
    if (!c) return null;
    const [cc, , name, from, to] = c;
    return steady(y => y < from || y >= to ? null : t(...name) + (cc === 'MZ' ? '' : t(', under British rule', ', બ્રિટિશ શાસન હેઠળ')), when);
  }
  function former(cc) {
    const c = COLONIES.find(x => x[0] === cc);
    return c ? t(`${c[2][0]} until ${c[5][0]}`, `${c[5][1]} સુધી ${c[2][1]}`) : null;
  }

  return { village, country, former };
})();
