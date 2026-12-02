/**
 * namefield.js — optional "Name in Gujarati" box on the form.
 * ─────────────────────────────────────────────────────────────
 * Names can be typed in English letters or in Gujarati. This adds one box
 * under a person's name:
 *   - name typed in English  → "Name in Gujarati (optional)", with a
 *                              suggested spelling (js/translit.js) to use or fix
 *   - name typed in Gujarati → no box; a note shows how it will appear in
 *                              English (the curator's pipeline does the same)
 *
 *   NameGuField.attach('pNameGuField', 'p', ['pFirst', 'pMiddle', 'pLast'])
 *   NameGuField.get('p') → Gujarati spelling or null
 *   NameGuField.set('p', value) / NameGuField.clear('p')
 */
const NameGuField = (() => {
  const reg = {};
  const t = (en, gu) => `<span data-en="${en}" data-gu="${gu}">${(typeof SiteLang !== 'undefined' && SiteLang.get() === 'gu') ? gu : en}</span>`;

  function attach(containerId, prefix, nameIds) {
    const box = document.getElementById(containerId);
    if (!box) return;
    box.classList.add('field-group', 'namegu-field');
    box.innerHTML = `
      <label for="${prefix}NameGu">${t('Name in Gujarati (optional)', 'ગુજરાતીમાં નામ (વૈકલ્પિક)')}</label>
      <input type="text" id="${prefix}NameGu" lang="gu" autocomplete="off"/>
      <span class="field-hint namegu-hint" id="${prefix}NameGuHint"></span>`;
    reg[prefix] = { ids: nameIds, touched: false };
    const input = document.getElementById(prefix + 'NameGu');
    input.addEventListener('input', () => { reg[prefix].touched = !!input.value.trim(); refresh(prefix); });
    nameIds.forEach(id => { const el = document.getElementById(id); if (el) el.addEventListener('input', () => refresh(prefix)); });
    refresh(prefix);
  }

  const typedName = prefix => reg[prefix].ids.map(id => (document.getElementById(id) || {}).value || '').map(s => s.trim()).filter(Boolean).join(' ');

  function refresh(prefix) {
    const r = reg[prefix]; if (!r) return;
    const name = typedName(prefix);
    const input = document.getElementById(prefix + 'NameGu'), hint = document.getElementById(prefix + 'NameGuHint');
    const label = input.previousElementSibling;
    hint.innerHTML = '';
    if (Translit.hasGu(name)) {
      // Typed in Gujarati: no box needed — show the English spelling
      input.hidden = true; label.hidden = true;
      hint.innerHTML = `${t('In English this will appear as:', 'અંગ્રેજીમાં આ રીતે દેખાશે:')} <b>${esc(Translit.toLatin(name))}</b>`;
      return;
    }
    input.hidden = false; label.hidden = false;
    const guess = Translit.toGu(name);
    input.placeholder = guess || 'દા.ત. મુકેશ પટેલ';
    if (guess && !r.touched) {
      hint.innerHTML = `${t('Suggested:', 'સૂચન:')} <b lang="gu">${esc(guess)}</b> — <button type="button" class="namegu-use">${t('use this', 'આ વાપરો')}</button> ${t('or type the correct spelling.', 'અથવા સાચી જોડણી લખો.')}`;
      hint.querySelector('.namegu-use').addEventListener('click', () => { input.value = guess; r.touched = true; refresh(prefix); });
    }
  }

  function esc(s) { return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

  function get(prefix) {
    if (!reg[prefix]) return null;
    if (Translit.hasGu(typedName(prefix))) return null;       // the typed name already is Gujarati
    const v = (document.getElementById(prefix + 'NameGu').value || '').trim();
    return v || null;
  }
  function set(prefix, value) {
    if (!reg[prefix]) return;
    document.getElementById(prefix + 'NameGu').value = value || '';
    reg[prefix].touched = !!value;
    refresh(prefix);
  }
  const clear = prefix => set(prefix, '');

  // Re-render hints when the language changes
  if (typeof SiteLang !== 'undefined') SiteLang.onChange(() => Object.keys(reg).forEach(refresh));

  return { attach, get, set, clear, refresh };
})();
