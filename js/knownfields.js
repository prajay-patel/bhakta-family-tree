/**
 * knownfields.js: fills the update form (add.html) with what the tree already
 * shows about someone, so nobody has to guess what is missing.
 * ─────────────────────────────────────────────────────────────
 * Everything here comes from the public file (js/treedata.js). Middle and
 * maiden names, full dates, birthplaces, towns and notes are not in it. It only
 * says which of them are on file (on_file, dob_full), and so do those fields.
 *
 *   KnownFields.load(id)     → { node, kin, byId }, or null if it can't be loaded
 *                              or the person isn't on the tree
 *   KnownFields.fill(known)  fill in the form: the person's own fields, and
 *                              their family as cards linking to their own forms
 *   KnownFields.news(field)  what was typed in a field, or null when it is empty
 *                              or only repeats what the tree has
 *   KnownFields.value(field) what the tree has for a field, or ''
 *   KnownFields.removed()    relatives marked as linked by mistake, for the
 *                              curator to check: [{ kind, id, name }]
 *
 * Needs treepick.js, treedata.js, kinship.js, names.js, translit.js, lang.js, namefield.js,
 * fieldhints.js, livedin.js, villages.js and L() from the page.
 */
const KnownFields = (() => {
  const CURATOR = 'mailto:bhakta.family.tree@gmail.com';
  const known = new Map();   // field id → the value the tree has
  const removing = new Map();   // 'child:id' → { kind, id, name }
  const $ = id => document.getElementById(id);

  async function load(id) {
    if (!id) return null;
    const late = new Promise(done => setTimeout(done, 10000, { byId: {} }));
    const { byId, kin } = await Promise.race([TreePick.load(), late]);
    return byId[id] ? { node: byId[id], kin, byId } : null;
  }

  // ── One field ───────────────────────────────────────────────
  function make(tag, className, en, gu) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (en) L(el, en, gu);
    return el;
  }

  // Village spellings the list treats as one are the same value
  function same(el, a, b) {
    const plain = v => (el.hasAttribute('data-village') && findVillage(v)?.name || v).trim().replace(/\s+/g, ' ');
    return plain(a) === plain(b);
  }

  function shown(el, value) {
    const option = el.tagName === 'SELECT' && [...el.options].find(o => o.value === value);
    return option ? [option.dataset.en || option.text, option.dataset.gu || option.text] : [value, value];
  }

  function noteAfter(el, note) { (el.closest('.vc') || el).after(note); }

  function set(id, value) {
    if (value == null || value === '') return;
    const el = $(id);
    value = String(value);
    if (el.tagName === 'SELECT' && ![...el.options].some(o => o.value === value)) el.add(new Option(value, value));
    el.value = value;
    known.set(id, value);
    const note = make('span', 'on-tree');
    note.id = `${id}-on-tree`;
    noteAfter(el, note);
    const [en, gu] = shown(el, value);
    let showing = '';
    const refresh = () => {
      const now = el.value.trim(), kept = same(el, now, value), state = kept ? 'kept' : now ? 'changed' : 'empty';
      // Left alone when nothing is different: pressing "Put it back" leaves the
      // field first, and a button replaced at that moment loses the click
      if (state === showing) return;
      showing = state;
      note.replaceChildren();
      note.classList.toggle('changed', !kept);
      if (kept) { note.append(make('span', '', '✓ On the tree', '✓ વૃક્ષ પર છે')); return; }
      if (now) note.append(make('span', '', `On the tree: ${en}`, `વૃક્ષ પર: ${gu}`));
      else {
        note.append(make('span', '', `Still on the tree as ${en}. To have it removed,`, `વૃક્ષ પર હજુ ${gu} છે. કઢાવવા માટે`), ' ');
        const ask = make('a', '', 'write to the curator', 'સંચાલકને લખો');
        ask.href = CURATOR;
        note.append(ask);
      }
      const undo = make('button', '', 'Put it back', 'પાછું મૂકો');
      undo.type = 'button';
      undo.addEventListener('click', () => {
        el.value = value;
        for (const type of ['input', 'change']) el.dispatchEvent(new Event(type, { bubbles: true }));
        el.focus();
      });
      note.append(' ', undo);
    };
    el.addEventListener('input', refresh);
    el.addEventListener('change', refresh);
    refresh();
  }

  const value = id => known.get(id) || '';
  function news(id) {
    const now = $(id).value.trim();
    return now && !(known.has(id) && same($(id), now, known.get(id))) ? now : null;
  }

  // ── The person ──────────────────────────────────────────────
  const yearOf = v => (String(v || '').match(/\b(1[6-9]\d{2}|20\d{2})\b/) || [''])[0];
  const GENDER = { m: 'male', f: 'female' };

  function countryName(cc) {
    try { return new Intl.DisplayNames(['en'], { type: 'region' }).of(cc); } catch (e) { return ''; }
  }

  function dateUnknown(box, fields) {
    $(box).checked = true;
    $(box).dataset.known = '1';
    $(fields).hidden = true;
  }

  function fillPerson(n) {
    if (n.pet) Object.assign($('aPet'), { checked: true, disabled: true }).dataset.known = '1';
    if (n.pet_kind) $('aPetKind').value = window.knownPetKind = n.pet_kind;
    if (!n.unnamed) {
      set('aFirst', n.first_name);
      set('aLast', n.last_name);
      NameGuField.set('a', n.name_gu);
      set('aNameGu', n.name_gu);
    }
    set('aAlias', n.alias);
    set('aShowAs', n.show_as);
    set('aGender', GENDER[n.gender] || n.gender);
    const born = yearOf(n.dob || n.birth_year), died = yearOf(n.dod), home = countryName(n.geo?.current?.cc);
    set('aDobYear', born);
    $('aApproxAgeGroup').hidden = !!born;   // the year says more
    if (!born && n.dob_unknown) dateUnknown('aDobUnknown', 'aDobFields');
    set('aVillageOrigin', n.village_origin);
    $('aVillageOrigin').dispatchEvent(new Event('blur'));      // its district
    set('aCountryEmigrated', n.country_emigrated);
    const dead = died || n.dod_unknown || n.is_living === false;
    if (!dead) set('aCurrentLocation', home);   // not asked for someone who has died
    set('aGotra', n.gotra);
    set('aDodYear', died);
    if (!died && (n.dod_unknown || n.is_living === false)) dateUnknown('aDodUnknown', 'aDodFields');

    // On file or not: said for every detail, also for those that aren't shown
    const say = (el, state, en, gu) => noteAfter(el, make('span', { yes: 'on-tree', no: 'not-yet', maybe: 'not-shown' }[state], en, gu));
    const missing = ['Not on file yet. Please add it if you know it.', 'હજુ નોંધાયેલું નથી. ખબર હોય તો ઉમેરો.'];
    const hidden = (el, field, yes, no = missing) => {
      const state = TreePick.onFile(n, field);
      say(el, state, ...{ yes, no, maybe: ['Not shown here for privacy. It may already be recorded.', 'ગોપનીયતા માટે અહીં બતાવ્યું નથી. કદાચ પહેલેથી નોંધાયેલું હોય.'] }[state]);
    };
    const kept = ['✓ Already on file, but kept private. Fill this in only to correct it.', '✓ પહેલેથી નોંધાયેલું છે, પણ ખાનગી રાખ્યું છે. સુધારવું હોય તો જ ભરો.'];
    for (const id of ['aAlias', 'aGender', 'aVillageOrigin', 'aCountryEmigrated', 'aGotra']) if (!known.has(id)) say($(id), 'no', ...missing);
    hidden($('aMiddle'), 'middle_name', kept);
    hidden($('aMaiden'), 'maiden_name', kept);
    hidden($('aBirthPlace'), 'birth_place', kept);
    LivedIn.refresh();   // it follows the first country, filled in above
    hidden($('aLivedIn-add').parentElement.lastElementChild, 'lived_in', ['✓ Already on file, but kept private. To correct it, add the whole list again.', '✓ પહેલેથી નોંધાયેલું છે, પણ ખાનગી રાખ્યું છે. સુધારવું હોય તો આખી યાદી ફરી ઉમેરો.']);
    hidden($('aNotes'), 'notes', ['✓ There are notes on file, kept private. What you write here is added to them.', '✓ નોંધ પહેલેથી છે, ખાનગી રાખી છે. તમે અહીં લખશો તે તેમાં ઉમેરાશે.'],
      ['No notes on file yet.', 'હજુ કોઈ નોંધ નથી.']);
    if (home && !dead) hidden($('aCurrentLocation-on-tree'), 'home_town', ['✓ Their town is already on file, but kept private. Fill this in only to correct it.', '✓ શહેર પહેલેથી નોંધાયેલું છે, પણ ખાનગી રાખ્યું છે. સુધારવું હોય તો જ ભરો.'],
      ['Only the country is on file. Please add the town if you know it.', 'ફક્ત દેશ નોંધાયેલો છે. ખબર હોય તો શહેર ઉમેરો.']);
    else if (!dead) hidden($('aCurrentLocation'), 'current_location', kept);
    // dob_full says whether the day and month of birth are on file, never what they are
    const bornRow = $('aDobYear').closest('.field-row'), diedRow = $('aDodYear').closest('.field-row');
    if (n.dob_full) say(bornRow, 'yes', '✓ The full birthday is already on file, but kept private. Fill in the day, month and year only to correct it.', '✓ પૂરી જન્મ તારીખ પહેલેથી નોંધાયેલી છે, પણ ખાનગી રાખી છે. સુધારવી હોય તો જ દિવસ, મહિનો અને વર્ષ ભરો.');
    else if (!born) say(bornRow, 'no', 'No birthday on file yet. A year alone helps.', 'જન્મ તારીખ હજુ નોંધાયેલી નથી. ફક્ત વર્ષ પણ ઉપયોગી છે.');
    else if (n.dob_full === false) say(bornRow, 'no', 'Only the year is on file. Please add the day and month if you know them. They are kept private.', 'ફક્ત વર્ષ નોંધાયેલું છે. દિવસ અને મહિનો ખબર હોય તો ઉમેરો. તે ખાનગી રહેશે.');
    else say(bornRow, 'maybe', 'Only the year is shown here. The day and month may already be recorded.', 'અહીં ફક્ત વર્ષ બતાવ્યું છે. દિવસ અને મહિનો કદાચ પહેલેથી નોંધાયેલા હોય.');
    if (died) hidden(diedRow, 'dod', ['✓ The full date is already on file, but kept private. Fill this in only to correct it.', '✓ પૂરી તારીખ પહેલેથી નોંધાયેલી છે, પણ ખાનગી રાખી છે. સુધારવી હોય તો જ ભરો.'],
      ['Only the year is on file. Please add the day and month if you know them. They are kept private.', 'ફક્ત વર્ષ નોંધાયેલું છે. દિવસ અને મહિનો ખબર હોય તો ઉમેરો. તે ખાનગી રહેશે.']);
  }

  // ── Their family ────────────────────────────────────────────
  const plainName = n => [n.first_name, n.last_name].filter(Boolean).join(' ');

  // Someone already on the tree, with a link to their own form
  function card(n, ...extra) {
    const box = make('div', 'known-person'), text = make('div');
    const born = yearOf(n.dob || n.birth_year), died = yearOf(n.dod), village = n.village_origin || '';
    const dead = died || n.dod_unknown || n.is_living === false;
    const facts = [
      n.alias && PersonName.en(n) !== n.alias && [`“${n.alias}”`, `“${Translit.toGu(n.alias)}”`],
      born && [`b. ${born}`, `જન્મ ${Translit.digits(born)}`],
      dead && (died ? [`d. ${died}`, `અવસાન ${Translit.digits(died)}`] : ['deceased', 'સ્વર્ગસ્થ']),
      village && [village, Translit.toGu(village)],
      ...extra,
    ].filter(Boolean);
    text.append(make('div', 'kp-name', PersonName.en(n), PersonName.gu(n)));
    if (facts.length) text.append(make('div', 'kp-facts', facts.map(f => f[0]).join(' · '), facts.map(f => f[1]).join(' · ')));
    const open = make('a', '', 'Open their form', 'તેમનું ફોર્મ ખોલો');
    open.href = formLink(n);
    open.target = '_blank';                    // what is typed here stays
    open.rel = 'noopener';
    box.append(text, open);
    return box;
  }

  // "Remove" on a card asks for that one link to be taken away. Nothing is
  // removed by the form itself: the curator checks it first. Only someone with an
  // entry of their own can be changed this way; others hang on a relative's form.
  function removable(box, kind, n, toggled) {
    const key = `${kind}:${n.id}`, actions = make('div', 'kp-actions'), button = make('button'), note = make('div', 'kp-note');
    const name = PersonName.en(n), nameGu = PersonName.gu(n);
    button.type = 'button';
    actions.append(box.querySelector('a'), button);
    note.setAttribute('role', 'status');
    const draw = () => {
      const on = removing.has(key);
      box.classList.toggle('removing', on);
      L(button, on ? 'Keep' : 'Remove', on ? 'રહેવા દો' : 'કાઢી નાખો');
      const [label, labelGu] = on ? [`Keep ${name}`, `${nameGu}: રહેવા દો`] : [`Remove ${name}`, `${nameGu}: કાઢી નાખો`];
      button.setAttribute('data-en-label', label); button.setAttribute('data-gu-label', labelGu);
      button.setAttribute('aria-label', SiteLang.t(label, labelGu));
      const why = ['The curator checks this before the link is removed. Say why under Notes if you can.', 'જોડાણ કાઢતા પહેલાં સંચાલક આ તપાસશે. બની શકે તો કારણ નોંધમાં લખો.'];
      const ended = kind === 'spouse' ? [' If they divorced or one of them died, keep them here instead.', ' છૂટાછેડા થયા હોય કે એકનું અવસાન થયું હોય, તો અહીં રહેવા દો.'] : ['', ''];
      if (on) L(note, why[0] + ended[0], why[1] + ended[1]);
      else ['data-en', 'data-gu'].forEach(a => note.removeAttribute(a)), note.textContent = '';
    };
    button.addEventListener('click', () => {
      if (!removing.delete(key)) removing.set(key, { kind, id: n.id, name: plainName(n) });
      draw();
      toggled(removing.has(key));
      button.dispatchEvent(new Event('input', { bubbles: true }));
    });
    box.append(actions, note);
    draw();
    return box;
  }

  function fillFamily({ node, kin, byId }) {
    const may = !node.is_stub;
    const people = ids => [...(ids || [])].filter(id => byId[id] && id !== node.id && !byId[id].unnamed && plainName(byId[id]));
    const parents = people(kin.parents.get(node.id)), spouses = people(kin.spouses.get(node.id)), children = people(kin.children.get(node.id));
    const siblings = new Set(people(kin.siblings.get(node.id)));
    if (!node.pet) (kin.parents.get(node.id) || []).forEach(p => people(kin.children.get(p)).forEach(id => { if (!byId[id].pet) siblings.add(id); }));

    // A father or mother already there is shown instead of the empty boxes
    // Of two mothers or two fathers, the second takes the other place. So do the owners of a pet
    const sexes = parents.map(id => G_(byId[id].gender)), two = !node.pet && parents.length === 2 && sexes[0] && sexes[0] === sexes[1];
    // One mother on the tree who is married to a woman: the box that is left is for a second mother, not a father
    const couple = !node.pet && parents.length === 1 && sexes[0] && people(kin.spouses.get(parents[0])).some(id => G_(byId[id].gender) === sexes[0] && !isPrevious(kin, parents[0], id));
    if (two || couple) setParentsAre('aParentsAre', sexes[0] === 'f' ? 'mothers' : 'fathers');
    const place = i => $((node.pet || two) ? ['fatherPart', 'motherPart', 'parentPart'][Math.min(i, 2)] : { m: 'fatherPart', f: 'motherPart' }[sexes[i]] || 'parentPart');
    const gone = id => removing.has(`parent:${id}`), there = g => parents.some((id, i) => !gone(id) && sexes[i] === g);
    const offerTwo = () => {        // "Two moms" can't be said beside a father who is on the tree
      const sel = $('aParentsAre'), left = parents.filter(id => !gone(id)).length;
      sel.disabled = left > 1;
      sel.querySelector('[value=mothers]').disabled = there('m');
      sel.querySelector('[value=fathers]').disabled = there('f');
      document.querySelector('[data-parents=aParentsAre]').hidden = node.pet || left > 1;
    };
    parents.forEach((id, i) => {
      const part = place(i);
      part.hidden = false;
      const rows = part.querySelectorAll('.field-row'), box = card(byId[id]);
      rows.forEach(row => { row.hidden = true; });
      // With the wrong one gone, the empty boxes are there for the right one
      if (may) removable(box, 'parent', byId[id], gone => {
        const left = part.querySelectorAll('.known-person:not(.removing)').length;
        rows.forEach(row => { row.hidden = !gone || left > 0; });
        if (!gone) { part.querySelectorAll('input[type=hidden]').forEach(el => { el.value = ''; }); rows.forEach(row => row.querySelectorAll('input').forEach(el => { el.value = ''; })); TreePick.refresh(); }
        offerTwo(); showParents('aParentsAre');
      });
      part.insertBefore(box, rows[0] || null);
    });
    offerTwo(); showParents('aParentsAre');

    const addRow = (listId, prefix, id, detail, ...extra) => {
      addDynRow(listId, prefix, `${prefix}Name`, `${prefix}DOB`);
      const row = $(listId).lastElementChild;
      row.dataset.known = '1';
      fillDynRow(row, { name: plainName(byId[id]), pet: !!byId[id].pet, petKind: byId[id].pet_kind, ...detail });
      if (byId[id].pet) { row.dataset.pet = '1'; row.querySelector('.dyn-ticks').hidden = true; }
      const born = yearOf(byId[id].dob || byId[id].birth_year), died = row.querySelector('.pet-died');
      if (died && born) died.querySelector('input').min = born;
      if (died && byId[id].pet && byId[id].dod) died.remove();     // said on the card, and corrected on its own form
      row.dataset.before = row.querySelector('select').value;
      row.querySelectorAll('.field-group:not(.dyn-more), .btn-remove-rel').forEach(el => { el.hidden = true; });
      const box = card(byId[id], ...extra);
      if (may) removable(box, listId === 'addSpouseList' ? 'spouse' : 'child', byId[id], gone => {
        row.toggleAttribute('data-removed', gone);
        refreshOtherParents();
        // Bringing a wife or husband back brings back whose children they are
        document.querySelectorAll('#addChildList .dyn-row[data-known]').forEach(r => {
          const sel = r.querySelector('select');
          if (!sel.value && [...sel.options].some(o => o.value === r.dataset.before)) sel.value = r.dataset.before;
        });
      });
      row.prepend(box);
    };
    spouses.forEach(id => addRow('addSpouseList', 'addSpouse', id, {}, isPrevious(kin, node.id, id) && ['previous marriage', 'પહેલાંનું લગ્ન']));
    children.forEach(id => {
      const other = spouses.find(s => kin.parents.get(id)?.has(s));
      addRow('addChildList', 'addChild', id, { parent: other && plainName(byId[other]) }, byId[id].pet && ['pet', 'પાલતુ']);
    });

    // Not offered again under parents, spouses, children or brothers and sisters
    window.notRelatives = () => [node.id, ...parents, ...spouses, ...children, ...siblings];
    siblings.forEach(id => $('siblingCards').append(card(byId[id], areHalfSiblings(kin, node.id, id) && ['half', 'સાવકા'])));
    const steps = people(stepSiblingsOf(kin, node.id).keys());
    steps.forEach(id => $('siblingCards').append(card(byId[id], ['step', 'સાવકા'])));
    $('siblingHint').hidden = !siblings.size;
    $('adoptedHint').hidden = !children.some(id => !byId[id].pet);
    if (!may) L('removeHint', 'If someone is linked by mistake, open their form and remove the link there.', 'કોઈ ભૂલથી જોડાયું હોય તો તેમનું ફોર્મ ખોલીને ત્યાં જોડાણ કાઢો.');
    $('familyHint').hidden = !(parents.length || spouses.length || children.length || siblings.size || steps.length);
  }

  function fill(k) { fillPerson(k.node); fillFamily(k); refreshLivesIn(); showPetForm(); }

  return { load, fill, news, value, removed: () => [...removing.values()] };
})();

// The address of someone's update form. Only names go in it: links can end up
// in the browser's history, and the form looks up the rest itself.
function formLink(n) {
  return 'add.html?' + new URLSearchParams({
    node: n.id || n.node_id || '',
    name: [n.first_name, n.last_name].filter(Boolean).join(' ') || n.display_name || '',   // no middle name, even when unlocked
    show: PersonName.en(n),
    stub: n.is_stub ? '1' : '0',
    ...(n.unnamed ? { unnamed: '1' } : {}),
  });
}
