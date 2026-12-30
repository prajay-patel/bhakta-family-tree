/**
 * multiedit.js: "Update several people" on the tree page (viewer.html).
 * ─────────────────────────────────────────────────────────────
 * Choose people (by tapping them on the tree, by name, or everyone who matches
 * the filters), choose one detail, and send it for all of them.
 *
 * Each person gets an update of their own, the same as add.html sends, so the
 * sync checks every one by the usual rules. Nothing here changes the tree.
 * People who already have the detail are left out. People who have something
 * else are left out too, unless the box to change them is ticked.
 *
 *   MultiEdit.open(ids)   show the panel, adding these people if given
 *   MultiEdit.close()     hide it; who was chosen is kept
 *   MultiEdit.picking()   true while tapping someone on the tree chooses them
 *   MultiEdit.toggle(id)  choose someone, or leave them out again
 *   MultiEdit.mark()      outline the chosen people, after the tree is drawn
 *   MultiEdit.refresh()   write the lists again (language, filters, details unlocked)
 *
 * Needs storage.js, villages.js, translit.js, names.js and viewer.html's own
 * helpers (T, num, nameOf, nodeMap, filteredPeople, attachTypeahead, …).
 */
const MultiEdit = (() => {
  const MOST = 100;                 // people in one go
  const $ = id => document.getElementById(id);
  const chosen = new Set();
  const sent = new Map();           // person + detail → { at, done }: trying again keeps the time, so nothing is added twice
  let picking = false, sending = false;

  const COUNTRIES = ['India', 'Kenya', 'Uganda', 'Tanzania', 'Zambia', 'Malawi', 'Zimbabwe', 'Mozambique', 'South Africa', 'United Kingdom',
    'United States', 'Canada', 'Australia', 'New Zealand', 'Myanmar', 'Fiji', 'Trinidad and Tobago', 'Guyana', 'Panama'];

  const dead = n => isDeceasedNode(n) || n.is_living === false;
  const plain = s => String(s || '').trim().replace(/\s+/g, ' ').toLowerCase();
  function homeOf(n) {
    if (n.current_location) return n.current_location;
    try { return n.geo?.current?.cc ? new Intl.DisplayNames(['en'], { type: 'region' }).of(n.geo.current.cc) : ''; } catch (e) { return ''; }
  }
  // has: what the tree shows now. send: what goes in the update (names as in add.html)
  const DETAILS = {
    village: { has: n => villageOf(n), send: v => ({ villageOrigin: v }), same: (a, b) => plain(findVillage(a)?.name || a) === plain(findVillage(b)?.name || b), show: v => placeGu(v) },
    died:    { has: n => dead(n) ? 'yes' : '', send: () => ({ dodUnknown: true }) },
    country: { has: n => n.country_emigrated || '', send: v => ({ countryEmigrated: v }), show: v => countryGu(v) },
    home:    { has: homeOf, send: v => ({ currentLocation: v }), show: v => countryGu(v) },
    gotra:   { has: n => n.gotra || '', send: v => ({ gotra: v }), show: v => placeGu(v) },
  };
  const detail = () => $('meDetail').value;
  function value() {
    if (detail() === 'died') return 'yes';
    const el = { village: $('meVillage'), country: $('meCountry'), home: $('meHome'), gotra: $('meGotra') }[detail()];
    const typed = el ? el.value.trim().replace(/\s+/g, ' ') : '';
    return detail() === 'village' ? findVillage(typed)?.name || typed : typed;
  }
  const keyOf = (n, v) => [n.id, detail(), plain(v)].join('|');

  // What would happen to one person: [state, note]
  function plan(n) {
    const d = DETAILS[detail()], v = value();
    if (!d) return ['wait', ''];
    if (detail() === 'home' && dead(n)) return ['skip', T('has died, so not needed', 'સ્વર્ગસ્થ છે, તેથી જરૂર નથી')];
    if (v && sent.get(keyOf(n, v))?.done) return ['same', T('✓ sent just now', '✓ હમણાં મોકલ્યું')];
    const has = d.has(n);
    if (detail() === 'died') return has ? ['same', T('already recorded', 'પહેલેથી નોંધાયેલું')] : ['add', T('will be added', 'ઉમેરાશે')];
    const now = has && d.show(has);
    if (!v) return ['wait', has ? T(`now: ${now}`, `હાલ: ${now}`) : T('nothing shown on the tree', 'વૃક્ષ પર કંઈ દેખાતું નથી')];
    if (has && (d.same || ((a, b) => plain(a) === plain(b)))(has, v)) return ['same', T('already recorded', 'પહેલેથી નોંધાયેલું')];
    if (has) return $('meChange').checked ? ['change', T(`now ${now}, will ask to change`, `હાલ ${now}, બદલવા વિનંતી થશે`)] : ['differs', T(`left out, has ${now}`, `બાકાત, હાલ ${now} છે`)];
    return ['add', T('will be added', 'ઉમેરાશે')];
  }
  const people = () => [...chosen].map(id => nodeMap[id]).filter(Boolean);
  const ready = () => people().filter(n => ['add', 'change'].includes(plan(n)[0]));

  // ── Choosing people ─────────────────────────────────────────
  // Someone known only as "Asha's mother" needs a name before anything else
  const canChoose = n => n && !n.unnamed && n.first_name;
  function add(ids) {
    if (ids.length === 1 && nodeMap[ids[0]]?.pet) toast(T('That is a pet. Open its own form to change it', 'આ પાલતુ છે. સુધારવા તેનું પોતાનું ફોર્મ ખોલો'), 4000);
    ids = ids.filter(id => !nodeMap[id]?.pet);      // a village or a country is asked of people only
    let full = false, unnamed = 0;
    ids.forEach(id => {
      if (chosen.has(id)) return;
      if (!canChoose(nodeMap[id])) { unnamed++; return; }
      if (chosen.size >= MOST) { full = true; return; }
      chosen.add(id);
    });
    if (full) toast(T(`You can update up to ${MOST} people at a time`, `એક વખતે ${num(MOST)} વ્યક્તિ સુધી સુધારી શકાય`), 4000);
    else if (unnamed) toast(unnamed === 1 && ids.length === 1
      ? T('Their name isn’t recorded yet. Add it on their own form first', 'તેમનું નામ હજુ નોંધાયેલું નથી. પહેલાં તેમના ફોર્મમાં ઉમેરો')
      : T(`${unnamed} left out because their name isn’t recorded yet`, `${num(unnamed)} વ્યક્તિ બાકાત, કારણ કે નામ નોંધાયેલું નથી`), 4000);
    refresh();
  }
  function toggle(id) {
    if (sending) return;
    if (chosen.delete(id)) refresh(); else add([id]);
  }
  function mark() {
    document.dispatchEvent(new CustomEvent('bft-picked'));   // for the 3D tree
    document.querySelectorAll('#tree :is(.node-g,.card-g)').forEach(g => g.classList.toggle('picked', picking && chosen.has(g.dataset.id)));
  }

  // ── The panel ───────────────────────────────────────────────
  function refresh() {
    mark();
    const all = people(), box = $('mePeople'), d = detail(), go = ready(), plans = all.map(n => [n, ...plan(n)]);
    box.replaceChildren(...plans.map(([n, state, note]) => {
      const row = document.createElement('div'), text = document.createElement('div'), x = document.createElement('button');
      row.className = `me-row ${state}`;
      const line = (cls, words) => { const e = document.createElement('div'); e.className = cls; e.textContent = words; text.append(e); };
      line('n', nameApart(n));
      if (note) line('m', note);
      x.type = 'button'; x.textContent = '✕'; x.disabled = sending;
      x.setAttribute('aria-label', T(`Leave out ${nameOf(n)}`, `${nameOf(n)} ને બાકાત રાખો`));
      x.addEventListener('click', () => toggle(n.id));
      row.append(text, x);
      return row;
    }));
    const many = k => k === 1 ? T('1 person', '1 વ્યક્તિ') : T(`${k} people`, `${num(k)} વ્યક્તિ`);
    $('meCount').textContent = all.length ? T(`${many(all.length)} chosen`, `${many(all.length)} પસંદ કરી`) : T('Nobody chosen yet', 'હજુ કોઈ પસંદ નથી');
    $('meClear').hidden = !all.length;
    $('meChipText').textContent = $('meCount').textContent;

    const matching = filteredPeople().filter(n => !chosen.has(n.id));
    $('meAddMatches').hidden = !matching.length;
    $('meAddMatches').textContent = T(`+ Add the ${many(matching.length)} your filters show`, `+ ફિલ્ટર પ્રમાણેની ${many(matching.length)} ઉમેરો`);

    for (const [id, k] of [['meVillageBox', 'village'], ['meCountryBox', 'country'], ['meHomeBox', 'home'], ['meGotraBox', 'gotra']]) $(id).hidden = d !== k;
    $('meDiedNote').hidden = d !== 'died';
    const other = plans.filter(([, state]) => state === 'differs' || state === 'change').length;
    $('meChangeBox').hidden = !other;
    $('meChangeText').textContent = T(`Also ask to change ${many(other)} with something else recorded. Without your name, the curator checks these first.`,
      `${many(other)} માટે બીજું કંઈ નોંધાયેલું છે, તે પણ બદલવા વિનંતી કરો. તમારા નામ વગર, સંચાલક પહેલાં તપાસશે.`);
    $('meSend').disabled = sending || !go.length;
    if (!sending) $('meSend').textContent = go.length ? T(`Send for ${many(go.length)}`, `${many(go.length)} માટે મોકલો`) : T('Send', 'મોકલો');
    ['meDetail', 'meVillage', 'meCountry', 'meHome', 'meGotra', 'meChange', 'meName', 'meBy', 'meAddMatches', 'meClear'].forEach(id => { $(id).disabled = sending; });
  }
  const say = (text, bad) => { $('meStatus').textContent = text; $('meStatus').classList.toggle('bad', !!bad); };

  function open(ids) {
    closeConnectors(); closeRelated(); closeAdvanced(); closeExport();
    if (relPathIds) clearRelPath();
    if (focusNodeId) closePanel();
    if (arrangeMode) toggleArrange();
    $('multiPanel').classList.remove('hidden');
    $('meChip').hidden = true;
    picking = true;
    say('');
    if (ids) add(ids); else refresh();
  }
  function close() {
    $('multiPanel').classList.add('hidden');
    $('meChip').hidden = true;
    picking = false;
    mark();
  }
  // On a phone the panel covers the tree, so it steps aside while people are tapped
  function pickOnTree() { $('multiPanel').classList.add('hidden'); $('meChip').hidden = false; }

  // ── Sending ─────────────────────────────────────────────────
  function updateFor(n, v, at) {
    const name = [n.first_name, n.last_name].filter(Boolean).join(' ');
    return {
      merge_target_node_id: n.id, merge_target_name: name, is_node_update: true,
      firstName: n.first_name, lastName: n.last_name || null, relationBranch: n.relation_branch || null,
      ...DETAILS[detail()].send(v),
      father: {}, mother: {}, spouses: [], children: [],
      submitterName: $('meBy').value.trim() || null, submitterEmail: null, submittedAt: at, isStub: false,
      anchorFirstName: name.split(' ')[0], anchorLastName: name.split(' ').pop(),
    };
  }
  let lastTime = 0;
  function newTime() {              // an entry's time is also what identifies it, so no two can share one
    lastTime = Math.max(Date.now(), lastTime + 1);
    return new Date(lastTime).toISOString();
  }

  async function send() {
    const v = value(), todo = ready();
    if (sending || !todo.length) return;
    const jobs = todo.map(n => {
      const key = keyOf(n, v), job = sent.get(key) || { at: newTime() };
      sent.set(key, job);
      return { job, data: updateFor(n, v, job.at) };
    });
    sending = true;
    refresh();
    let next = 0, done = 0;
    const progress = () => { $('meSend').textContent = T(`Sending ${done} of ${jobs.length}…`, `${num(jobs.length)} માંથી ${num(done)} મોકલ્યાં…`); };
    progress();
    await Promise.all([0, 1, 2].map(async () => {
      while (next < jobs.length) {
        const { job, data } = jobs[next++];
        try { await submitToSheets(data); job.done = true; done++; progress(); }
        catch (e) { console.warn('Not confirmed:', e.message); }
      }
    }));
    sending = false;
    const left = jobs.length - done;
    say(left
      ? T(`${done} of ${jobs.length} were received. We couldn’t confirm the other ${left}. Check your internet connection and press Send again. Sending twice does no harm.`,
          `${num(jobs.length)} માંથી ${num(done)} મળ્યાં. બાકીનાં ${num(left)} ની ખાતરી થઈ નથી. ઇન્ટરનેટ તપાસો અને ફરી મોકલો. બે વાર મોકલવાથી વાંધો નથી.`)
      : T(`Thank you. Your update for ${done === 1 ? '1 person' : `${done} people`} was received. These changes will be applied after the next update.`,
          `આભાર. ${num(done)} વ્યક્તિ માટેનો સુધારો મળ્યો. આ ફેરફારો આગામી અપડેટ પછી લાગુ થશે.`), left);
    refresh();
    $('meStatus').scrollIntoView({ block: 'nearest' });
  }

  function init() {
    COUNTRIES.forEach(c => { const o = new Option(c, c); o.dataset.en = c; o.dataset.gu = Translit.country(c); $('meCountry').add(o); });
    attachTypeahead($('meName'), n => { $('meName').value = ''; add([n.id]); $('meName').focus(); });
    $('meAddMatches').addEventListener('click', () => add(filteredPeople().map(n => n.id)));
    $('meClear').addEventListener('click', () => { chosen.clear(); say(''); refresh(); });
    $('meSend').addEventListener('click', send);
    ['meDetail', 'meVillage', 'meCountry', 'meHome', 'meGotra', 'meChange'].forEach(id =>
      ['input', 'change'].forEach(type => $(id).addEventListener(type, () => { say(''); refresh(); })));
    window.addEventListener('beforeunload', e => { if (sending) e.preventDefault(); });
  }

  return { init, open, close, pickOnTree, picking: () => picking, picked: id => picking && chosen.has(id), toggle, mark, refresh };
})();
