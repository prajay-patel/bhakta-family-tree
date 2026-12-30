/**
 * treepick.js: choose someone who is already on the tree, on both forms
 * (index.html, add.html).
 * ─────────────────────────────────────────────────────────────
 * While a name is typed, people on the tree with that name are offered under
 * the box. Choosing one fills in the name and keeps their id in a hidden input,
 * so the sync links that very person instead of looking for the name. Typing
 * another name afterwards lets go of them. The last choice is "a new person",
 * which keeps the sync from taking them for a namesake: the hidden input then
 * holds "new:" and the ids of those namesakes. When a name is typed in full and
 * neither is chosen, a card asks. Nobody has to answer, and if the tree can't be
 * loaded the boxes are plain ones.
 *
 *   TreePick.attach({ first, last, id, … })  offer people under a name box
 *     first, last   the boxes; without `last`, `first` holds the full name
 *     id            the hidden input for the id
 *     year          a birth-year box to fill in, if it is empty
 *     gender        a select to fill in, if it is empty
 *     only          'm' or 'f', or () → one of them: leave out people known to be the other, and pets
 *     after         the card about who was chosen goes after this element
 *     about         true when the entry is about this person, so that the card
 *                   also says what is on file and what is missing
 *     without       () → ids not to offer
 *     onChange      () called when someone was chosen or let go
 *   TreePick.attachPart('father', 'father', 'm')  the boxes for a father or mother
 *   TreePick.read(value)   what a hidden input says: { id } or { not: [ids] } or {}
 *   TreePick.value({ id, not })  the other way round
 *   TreePick.refresh()     draw the cards again after filling in or clearing a
 *                          form from code, or a change of language
 *   TreePick.load()        → { nodes, edges, byId, kin }, loaded once
 *   TreePick.person(id)    → someone on the tree, once it is loaded
 *   TreePick.relatives(id, 'parents' | 'spouses' | 'children' | 'siblings') → people
 *   TreePick.onFile(n, field) → 'yes', 'no', or 'maybe' for a tree file made
 *                          before it said so. Never what the detail is.
 *
 * Needs treedata.js, kinship.js, names.js, translit.js, lang.js and L() from the page.
 */
const TreePick = (() => {
  const MOST = 8;
  const fields = [];
  const t = (en, gu) => SiteLang.t(en, gu);
  let tree = null, loading = null, seq = 0;

  function load() {
    loading = loading || loadTreeData().then(({ nodes, edges }) => {
      const got = { nodes, edges, byId: Object.fromEntries(nodes.map(n => [n.id, n])), kin: buildKinGraph(nodes, edges) };
      if (nodes.length) tree = got; else loading = null;      // no connection: try again next time
      return got;
    });
    return loading;
  }
  // ── What was chosen: someone on the tree, or a new person ───
  const NEW = 'new:';
  const isNew = value => String(value || '').startsWith(NEW);
  const read = value => !value ? {} : isNew(value) ? { not: value.slice(NEW.length).split(',').filter(Boolean) } : { id: value };
  const value = ({ id, not } = {}) => id || (not && not.length ? NEW + not.join(',') : '');

  const person = id => (id && tree && tree.byId[id]) || null;

  // ── What is known about someone ─────────────────────────────
  const plainName = n => [n.first_name, n.last_name].filter(Boolean).join(' ') || n.alias || '';
  const yearOf = v => (String(v || '').match(/\b(1[6-9]\d{2}|20\d{2})\b/) || [''])[0];
  const born = n => yearOf(n.dob || n.birth_year);
  const dead = n => !!(n.dod || n.dod_unknown || n.is_living === false);

  function relatives(id, kind) {
    if (!person(id)) return [];
    const out = new Set(tree.kin[kind].get(id) || []);
    if (kind === 'siblings' && !tree.byId[id].pet) (tree.kin.parents.get(id) || []).forEach(p => (tree.kin.children.get(p) || []).forEach(c => out.add(c)));
    out.delete(id);
    return [...out].map(person).filter(n => n && !(kind === 'siblings' && n.pet) && !n.unnamed && plainName(n));
  }

  // For the boxes of a father or mother: not a pet, and nobody known to be the other one
  const canBe = (f, n) => { const g = typeof f.only === 'function' ? f.only() : f.only; return f.only === undefined || !n.pet && !(g && G_(n.gender) && G_(n.gender) !== g); };

  // "b. 1950 · Vyara · child of Lata and Omkar Bhakta": enough to know which Raman it is
  function facts(n) {
    const names = people => people.map(p => t(PersonName.en(p), PersonName.gu(p))).join(t(' and ', ' અને '));
    const parents = relatives(n.id, 'parents'), spouses = relatives(n.id, 'spouses'), children = relatives(n.id, 'children').filter(c => !c.pet).slice(0, 2);
    const village = String(n.village_origin || '').split(',')[0];
    return [
      born(n) && t(`b. ${born(n)}`, `જન્મ ${Translit.digits(born(n))}`),
      dead(n) && t('deceased', 'સ્વર્ગસ્થ'),
      village && t(village, Translit.toGu(village)),
      n.pet && !parents.length && t('pet', 'પાલતુ'),
      parents.length && n.pet && t(`pet of ${names(parents)}`, `${names(parents)}નું પાલતુ`),
      parents.length && !n.pet && t(`child of ${names(parents)}`, `${names(parents)}નું સંતાન`),
      spouses.length && t(`married to ${names(spouses)}`, `${names(spouses)}ના જીવનસાથી`),
      !parents.length && !spouses.length && children.length && t(`parent of ${names(children)}`, `${names(children)}ના માતા/પિતા`),
    ].filter(Boolean).join(' · ');
  }

  const onFile = (n, field) => !Array.isArray(n.on_file) ? 'maybe' : n.on_file.includes(field) ? 'yes' : 'no';

  // What the tree has about someone and what it doesn't, in words
  function status(n) {
    const has = [], missing = [], put = (known, en, gu) => { if (known !== 'maybe') (known === true || known === 'yes' ? has : missing).push(t(en, gu)); };
    if (n.dob_full) put(true, 'full birthday', 'પૂરી જન્મ તારીખ');
    else if (born(n)) { put(true, 'birth year', 'જન્મ વર્ષ'); if (n.dob_full === false) put(false, 'day and month of birth', 'જન્મનો દિવસ અને મહિનો'); }
    else put(false, 'birthday', 'જન્મ તારીખ');
    put(onFile(n, 'birth_place'), 'birthplace', 'જન્મ સ્થળ');
    if (n.pet) return { has, missing: missing.slice(0, 1) };      // nothing else is asked about a pet
    put(!!n.village_origin, 'village', 'ગામ');
    put(onFile(n, 'middle_name'), 'middle name', 'મધ્ય નામ');
    if (G_(n.gender) !== 'm') put(onFile(n, 'maiden_name'), 'maiden name', 'જન્મ અટક');
    put(!!n.country_emigrated, 'first country they moved to', 'પહેલો સ્થળાંતર દેશ');
    if (onFile(n, 'lived_in') === 'yes') put(true, 'countries lived in after that', 'ત્યાર પછી રહ્યા તે દેશો');   // most people have none, so it is never missing
    if (!dead(n)) put(onFile(n, 'current_location'), 'where they live', 'રહેઠાણ');
    else if (onFile(n, 'dod') === 'yes') put(true, 'full date of death', 'અવસાનની પૂરી તારીખ');
    else if (n.dod) { put(true, 'year of death', 'અવસાનનું વર્ષ'); put(onFile(n, 'dod'), 'day and month of death', 'અવસાનનો દિવસ અને મહિનો'); }
    else put(false, 'date of death', 'અવસાનની તારીખ');
    return { has, missing };
  }

  // ── Finding people ──────────────────────────────────────────
  function suggest(q, f) {
    const toks = q.toLowerCase().split(/\s+/).filter(Boolean), leave = new Set(f.without ? f.without() : []), found = [];
    tree.nodes.forEach(n => {
      if (n.unnamed || !plainName(n) || leave.has(n.id) || !canBe(f, n)) return;
      const forms = PersonName.searchable(n), words = forms.flatMap(x => x.split(/\s+/));
      const score = forms.some(x => x.startsWith(toks.join(' '))) ? 0 : toks.every(k => words.some(w => w.startsWith(k))) ? 1 : null;
      if (score !== null) found.push({ n, score: score + (n.is_stub ? .5 : 0), name: plainName(n).toLowerCase() });
    });
    found.sort((a, b) => a.score - b.score || a.name.localeCompare(b.name) || born(a.n).localeCompare(born(b.n)));
    // Nobody is left out while someone with the same name is on the list
    const top = new Set(found.slice(0, MOST).map(x => x.name));
    return found.filter((x, i) => i < MOST || top.has(x.name)).map(x => x.n);
  }

  // Everyone who goes by the first name in the box; with `whole`, by the whole name that is typed
  function namesakes(f, whole) {
    const typed = [f.first.value, f.last && f.last.value].filter(Boolean).join(' ').trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (!tree || !typed.length) return [];
    return tree.nodes.filter(n => !n.unnamed && plainName(n) && PersonName.searchable(n).some(x => {
      const words = x.toLowerCase().split(/\s+/);
      return words[0] === typed[0] && (!whole || typed.length === 1 || words[words.length - 1] === typed[typed.length - 1]);
    }));
  }

  // ── The list under a box ────────────────────────────────────
  function make(tag, className, text) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text) el.textContent = text;
    return el;
  }

  function offerUnder(input, f) {
    const list = make('ul', 'tp-list'), holder = input.parentElement;
    let people = [], at = -1;
    list.id = `tp-${++seq}`; list.hidden = true;
    list.setAttribute('role', 'listbox');
    holder.classList.add('tp-holder');
    holder.append(list);
    for (const [k, v] of [['role', 'combobox'], ['aria-autocomplete', 'list'], ['aria-controls', list.id], ['aria-expanded', 'false'], ['autocomplete', 'off']]) input.setAttribute(k, v);

    const close = () => { list.hidden = true; at = -1; input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant'); };
    const mark = i => {
      at = i;
      [...list.querySelectorAll('[role=option]')].forEach((li, j) => {
        li.classList.toggle('active', j === i); li.setAttribute('aria-selected', j === i);
        if (j === i) { input.setAttribute('aria-activedescendant', li.id); li.scrollIntoView({ block: 'nearest' }); }
      });
    };
    const take = i => { const n = people[i]; close(); if (n) choose(f, n); else if (i === people.length) chooseNew(f); };

    function newPerson() {
      const li = make('li', 'tp-item tp-new'), i = people.length;
      li.id = `${list.id}-${i}`; li.setAttribute('role', 'option'); li.setAttribute('aria-selected', 'false');
      li.append(make('div', 'n', t('+ None of these: a new person', '+ આમાંથી કોઈ નહીં: નવી વ્યક્તિ')));
      li.addEventListener('mousedown', e => e.preventDefault());
      li.addEventListener('click', () => take(i));
      return li;
    }

    async function offer() {
      const q = [f.first.value.trim(), f.last && f.last.value.trim()].filter(Boolean).join(' ');
      if (!input.value.trim() || q.length < 2) { close(); return; }
      if (!tree) { await load(); if (document.activeElement !== input) return; }
      if (!tree || f.id.value) { close(); return; }
      people = suggest([f.first.value.trim(), f.last && f.last.value.trim()].filter(Boolean).join(' '), f);
      if (!people.length) { close(); return; }
      const head = make('li', 'tp-head', t('Already on the tree? Choose them:', 'પહેલેથી વૃક્ષ પર છે? પસંદ કરો:'));
      head.setAttribute('role', 'presentation');
      list.replaceChildren(head, ...people.map((n, i) => {
        const li = make('li', 'tp-item');
        li.id = `${list.id}-${i}`; li.setAttribute('role', 'option'); li.setAttribute('aria-selected', 'false');
        li.append(make('div', 'n', t(plainName(n), PersonName.gu(n))), make('div', 'm', facts(n) || t('only their name is known so far', 'હજુ ફક્ત નામ ખબર છે')));
        li.addEventListener('mousedown', e => e.preventDefault());      // the box keeps the focus until the click
        li.addEventListener('click', () => take(i));
        return li;
      }), newPerson());
      list.style.top = `${input.offsetTop + input.offsetHeight + 3}px`;
      list.hidden = false;
      input.setAttribute('aria-expanded', 'true');
      at = -1;                                 // nobody is chosen unless asked for: Enter alone keeps the typed name
    }

    input.addEventListener('input', () => {
      if (f.filling) return;
      if (isNew(f.id.value)) { markNew(f); draw(f); return; }      // still new, with the name being finished
      const n = person(f.id.value);
      if (f.id.value && !(n && typedIs(f, n))) letGo(f);
      offer();
    });
    input.addEventListener('focus', load);
    input.addEventListener('blur', () => { close(); afterPress(() => { if (input.isConnected) draw(f); }); });
    input.addEventListener('keydown', e => {
      if (list.hidden) return;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); const all = people.length + 1; mark((at + (e.key === 'ArrowDown' ? 1 : all + (at < 0 ? 1 : 0) - 1)) % all); }
      else if (e.key === 'Enter' && at >= 0) { e.preventDefault(); take(at); }
      else if (e.key === 'Escape') { e.stopPropagation(); close(); }
    });
  }

  // ── Choosing, and letting go ────────────────────────────────
  // The boxes hold what the tree calls them. A surname box is left empty when none is recorded
  const parts = (f, n) => f.last ? [n.first_name || n.alias || '', n.last_name || ''] : [plainName(n), ''];
  const typedIs = (f, n) => { const [a, b] = parts(f, n); return f.first.value.trim() === a && (!f.last || f.last.value.trim() === b); };

  function choose(f, n) {
    f.filling = true;
    [f.first.value, (f.last || {}).value] = parts(f, n);
    f.id.value = n.id;
    if (f.year && !f.year.value && born(n)) { f.year.value = born(n); f.id.dataset.year = born(n); }
    const g = { m: 'male', f: 'female' }[G_(n.gender)];
    if (f.gender && g) f.gender.value = g;
    [f.first, f.last, f.year].forEach(el => el && el.dispatchEvent(new Event('input', { bubbles: true })));
    f.filling = false;
    draw(f);
    if (f.onChange) f.onChange();
  }

  // The namesakes go along, so that a sister called Mina isn't taken for the Mina on the tree
  function markNew(f) {
    const ids = [...new Set([...namesakes(f), ...(tree ? suggest(f.first.value.trim() || '-', {}) : [])].map(n => n.id))];
    f.id.value = f.first.value.trim() ? NEW + ids.join(',') : '';
  }
  function chooseNew(f) {
    markNew(f);
    draw(f);
    f.first.dispatchEvent(new Event('change', { bubbles: true }));     // so that the draft is saved
    if (f.onChange) f.onChange();
  }

  // "Raman Bhakta is already on the tree. The same person?" Asked once the name is typed and the box is left
  const ASK = 3;
  function ask(f) {
    const same = namesakes(f, true), leave = new Set(f.without ? f.without() : []);
    const could = same.filter(n => !leave.has(n.id) && canBe(f, n));
    if (!could.length || f.first.closest('[data-known]') || [f.first, f.last].includes(document.activeElement)) return;
    const card = f.card = make('div', 'tp-card tp-ask'), text = make('div', 'tp-text'), one = could.length === 1;
    text.append(make('div', 'n', one ? t(`${plainName(could[0])} is already on the tree. Is this the same person?`, `${PersonName.gu(could[0])} વૃક્ષ પર પહેલેથી છે. આ એ જ વ્યક્તિ છે?`)
      : t(`${could.length} people with this name are already on the tree. Is this one of them?`, `આ નામની ${Translit.digits(could.length)} વ્યક્તિ વૃક્ષ પર પહેલેથી છે. આ તેમાંથી કોઈ છે?`)));
    const answers = make('div', 'tp-answers'), button = (className, words, more, fn) => {
      const b = make('button', className, words);
      b.type = 'button';
      if (more) b.append(make('span', 'm', more));
      b.addEventListener('click', fn);
      answers.append(b);
    };
    could.slice(0, ASK).forEach(n => button('tp-yes', one ? t('Yes, the same person', 'હા, એ જ વ્યક્તિ') : plainName(n), facts(n) || t('only their name is known so far', 'હજુ ફક્ત નામ ખબર છે'), () => choose(f, n)));
    if (could.length > ASK) button('tp-yes', t('See the others', 'બાકીના જુઓ'), '', () => { f.first.focus(); f.first.dispatchEvent(new Event('input', { bubbles: true })); });
    button('tp-no', t('No, a new person', 'ના, નવી વ્યક્તિ'), '', () => chooseNew(f));
    text.append(answers);
    card.append(text);
    card.setAttribute('role', 'status');
    f.after.after(card);
  }

  function letGo(f) {
    f.id.value = '';
    if (f.year && f.year.value && f.year.value === f.id.dataset.year) f.year.value = '';
    delete f.id.dataset.year;
    draw(f);
    if (f.onChange) f.onChange();
  }

  function draw(f) {
    if (f.card) { f.card.remove(); f.card = null; }
    if (!f.id.value) { ask(f); return; }
    if (isNew(f.id.value)) {
      const card = f.card = make('div', 'tp-card'), undo = make('button', 'tp-other', t('Undo', 'પાછું લો')), name = [f.first.value, f.last && f.last.value].filter(Boolean).join(' ').trim();
      card.append(make('div', 'tp-text n', t(`+ ${name} will be added as a new person`, `+ ${name} નવી વ્યક્તિ તરીકે ઉમેરાશે`)), undo);
      undo.type = 'button';
      undo.addEventListener('click', () => { letGo(f); f.first.dispatchEvent(new Event('change', { bubbles: true })); });
      card.setAttribute('role', 'status');
      f.after.after(card);
      return;
    }
    const n = person(f.id.value);
    if (!n) {                                  // chosen earlier, and the tree isn't here yet
      if (!tree && !f.waiting) { f.waiting = true; load().then(() => { f.waiting = false; if (tree) draw(f); }); }
      return;
    }
    const card = f.card = make('div', 'tp-card'), text = make('div', 'tp-text'), other = make('button', 'tp-other', t('Not them', 'આ નથી'));
    text.append(make('div', 'n', t(`✓ ${plainName(n)}, already on the tree`, `✓ ${PersonName.gu(n)}, વૃક્ષ પર છે`)));
    if (facts(n)) text.append(make('div', 'm', facts(n)));
    if (f.about) {
      const { has, missing } = status(n);
      if (has.length) text.append(make('div', 'm', t(`On file: ${has.join(', ')}`, `નોંધાયેલું: ${has.join(', ')}`)));
      if (missing.length) text.append(make('div', 'm missing', t(`Still missing: ${missing.join(', ')}`, `હજુ ખૂટે છે: ${missing.join(', ')}`)));
      text.append(make('div', 'm', t('They won’t be added twice. Fill in only what is missing or wrong.', 'તે બીજી વાર ઉમેરાશે નહીં. ફક્ત જે ખૂટતું કે ખોટું હોય તે ભરો.')));
    }
    other.type = 'button';
    other.setAttribute('aria-label', t(`Not ${plainName(n)}`, `${PersonName.gu(n)} નથી`));
    other.addEventListener('click', () => {
      letGo(f);
      f.first.focus();
      f.first.dispatchEvent(new Event('change', { bubbles: true }));     // so that the draft is saved
    });
    card.append(text, other);
    card.setAttribute('role', 'status');
    f.after.after(card);
  }

  function attach(f) {
    f.after = f.after || f.first.closest('.field-row') || f.first.closest('.field-group');
    fields.push(f);
    [f.first, f.last].forEach(el => el && offerUnder(el, f));
    draw(f);
    return f;
  }

  // <prefix>First, <prefix>Last and <prefix>DOB, with a hidden <prefix>Pick
  function attachPart(prefix, only) {
    const $ = id => document.getElementById(id), id = make('input');
    id.type = 'hidden'; id.id = `${prefix}Pick`;
    $(`${prefix}First`).closest('fieldset').append(id);
    return attach({ first: $(`${prefix}First`), last: $(`${prefix}Last`), year: $(`${prefix}DOB`), id, only });
  }

  function refresh() {
    for (let i = fields.length; i--;) if (!fields[i].first.isConnected) fields.splice(i, 1);       // rows that were taken away
    fields.forEach(draw);
  }
  SiteLang.onChange(refresh);

  return { attach, attachPart, refresh, load, read, value, person, relatives, onFile, plainName };
})();
