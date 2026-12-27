/**
 * countries.js: the countries to choose from, in every <select data-countries>.
 * ─────────────────────────────────────────────────────────────
 * The countries most of the family has lived in come first, then all the others
 * from js/places.js, so that whatever is chosen has a place on the map.
 *
 * Needs places.js and lang.js. Load it before livedin.js and knownfields.js.
 */
(() => {
  // [saved as, Gujarati, English if it is longer than what is saved]
  const FAMILY = [
    ['India', 'ભારત (ક્યારેય બહાર ગયા નથી)', 'India (never moved away)'], ['Kenya', 'કેન્યા'], ['Uganda', 'યુગાન્ડા'], ['Tanzania', 'ટાન્ઝાનિયા'],
    ['Zambia', 'ઝામ્બિયા'], ['Malawi', 'મલાવી'], ['Zimbabwe', 'ઝિમ્બાબ્વે'], ['Mozambique', 'મોઝામ્બિક'], ['South Africa', 'દક્ષિણ આફ્રિકા'],
    ['United Kingdom', 'યુનાઇટેડ કિંગડમ'], ['United States', 'અમેરિકા'], ['Canada', 'કેનેડા'], ['Australia', 'ઑસ્ટ્રેલિયા'], ['New Zealand', 'ન્યૂઝીલેન્ડ'],
  ];
  const OTHERS = [['Myanmar', 'મ્યાનમાર (બર્મા)', 'Myanmar (Burma)'], ['UAE', 'યુએઈ', 'United Arab Emirates (UAE)']];
  const plain = s => s.toLowerCase().replace(/[^a-z]/g, '');
  const listed = new Set([...FAMILY, ...OTHERS].map(([name]) => COUNTRY_ALIASES[plain(name)]));
  let inGujarati = null;
  try { if (Intl.DisplayNames.supportedLocalesOf('gu').length) inGujarati = new Intl.DisplayNames('gu', { type: 'region' }); } catch (e) { /* older browser: English names */ }
  Object.entries(COUNTRY_POINTS).forEach(([cc, [name]]) => { if (!listed.has(cc)) OTHERS.push([name, inGujarati ? inGujarati.of(cc) : name]); });
  OTHERS.sort((a, b) => (a[2] || a[0]).localeCompare(b[2] || b[0]));

  function group(en, gu, countries) {
    const el = document.createElement('optgroup');
    el.dataset.enLabel = en; el.dataset.guLabel = gu; el.label = SiteLang.t(en, gu);
    countries.forEach(([name, guName, enName = name]) => {
      const o = new Option(SiteLang.t(enName, guName), name);
      o.dataset.en = enName; o.dataset.gu = guName;
      el.append(o);
    });
    return el;
  }
  document.querySelectorAll('select[data-countries]').forEach(el => el.append(
    group('Bhakta family countries', 'ભક્ત પરિવારના દેશો', FAMILY), group('All other countries', 'બીજા બધા દેશો', OTHERS)));
})();
