/* fieldhints.js: checks dates and numbers on both forms (index.html, add.html).
 *
 * Every number field (day, year, age) is checked against its min and max when
 * someone leaves it, with a note under the field. checkFields(id) runs when they
 * press Continue: it also checks each date as a whole, and says false until what
 * is wrong is corrected or emptied. An empty field is always fine.
 */

// Leaving a field by pressing a button: a hint that appears between the press
// and the release moves the button away from the pointer, and the click is
// lost. Run fn once the button has been let go.
const afterPress = (() => {
  let down = false;
  const set = v => () => { down = v; };
  document.addEventListener('pointerdown', set(true), true);
  for (const up of ['pointerup', 'pointercancel']) window.addEventListener(up, set(false), true);
  return fn => {
    if (!down) return fn();
    const later = () => { for (const up of ['pointerup', 'pointercancel']) window.removeEventListener(up, later); setTimeout(fn); };
    for (const up of ['pointerup', 'pointercancel']) window.addEventListener(up, later);
  };
})();

// Years go up to this year, whatever year the page was written in. A parent's
// birth year stops 15 years earlier.
const thisYear = new Date().getFullYear();
document.querySelectorAll('input[type=number][min="1800"]').forEach(el => { el.max = +el.max >= 2025 ? thisYear : thisYear - 15; });

// Put a note under a field, or take it away (no text). One note a field.
function hintUnder(el, en, gu) {
  let hint = el.parentNode.querySelector('.number-hint');
  el.classList.toggle('invalid', !!en);
  if (!en) { hint?.remove(); el.removeAttribute('aria-invalid'); el.removeAttribute('aria-describedby'); return; }
  if (!hint) {
    hint = document.createElement('span');
    hint.className = 'field-error number-hint';
    hint.id = `hint-${el.id || Math.random().toString(36).slice(2)}`;
    hint.setAttribute('role', 'status');
    el.after(hint);
  }
  el.setAttribute('aria-invalid', 'true');
  el.setAttribute('aria-describedby', hint.id);
  L(hint, en, gu);
}

function checkNumber(el) {
  const wrong = el.validity.badInput || (el.value !== '' && (+el.value < +el.min || +el.value > +el.max));
  hintUnder(el, wrong && `Please check: ${el.min} to ${el.max}, or leave it empty`,
    `કૃપા કરી તપાસો: ${Translit.digits(el.min)} થી ${Translit.digits(el.max)}, અથવા ખાલી રાખો`);
  return !wrong;
}

// A date typed in part would be saved without the rest, so say what is missing
function checkDate(prefix) {
  const [day, month, year] = ['Day', 'Month', 'Year'].map(part => document.getElementById(prefix + part));
  if (day.value && !month.value) { hintUnder(day, 'Choose the month too, or clear the day', 'મહિનો પણ પસંદ કરો, અથવા દિવસ ભૂંસી નાખો'); return day; }
  if (month.value && !year.value) { hintUnder(year, 'Add the year too, or clear the month', 'વર્ષ પણ લખો, અથવા મહિનો કાઢી નાખો'); return year; }
  if (day.value && +day.value > new Date(+year.value, +month.value, 0).getDate()) {
    hintUnder(day, 'That month is shorter', 'આ મહિનામાં આટલા દિવસ નથી'); return day;
  }
  return null;
}

function checkFields(id) {
  const part = document.getElementById(id), shown = el => el && el.offsetParent !== null;
  let wrong = [...part.querySelectorAll('input[type=number][min][max]')].filter(el => shown(el) && !checkNumber(el));
  if (!wrong.length) {
    const dates = [...part.querySelectorAll('input[id$="Day"]')].filter(shown).map(el => el.id.slice(0, -3));
    wrong = dates.map(checkDate).filter(Boolean);
    const [born, died] = ['obYear', 'odYear'].map(end => part.querySelector(`input[id$="${end}"]`));
    if (!wrong.length && shown(born) && shown(died) && born.value && died.value && +died.value < +born.value) {
      hintUnder(died, 'This is before the birth year', 'આ જન્મના વર્ષ પહેલાંનું છે');
      wrong = [died];
    }
  }
  if (!wrong.length) return true;
  wrong[0].focus();
  wrong[0].scrollIntoView({ block: 'center' });
  return false;
}

document.addEventListener('focusout', e => {
  if (e.target.matches?.('input[type=number][min][max]')) afterPress(() => checkNumber(e.target));
});
document.addEventListener('input', e => {
  if (!e.target.matches?.('input[type=number][min][max], select[id$="Month"]')) return;
  // Any change to a date can put the rest of it right
  const row = e.target.closest('.field-row') || e.target.parentNode;
  row.querySelectorAll('input.invalid').forEach(checkNumber);
});

// ── Where someone lives now ──
// Not asked for once a death is filled in: the box is grayed out and emptied.
// What was typed comes back if the death is taken away again. Call this after
// filling in or clearing a form from code, which forgets what was typed.
const LIVES_IN = { currentLocation: 'dod', sCurrentLocation: 'sDod', aCurrentLocation: 'aDod' };
function refreshLivesIn(typing = false) {
  Object.entries(LIVES_IN).forEach(([id, prefix]) => {
    const el = document.getElementById(id);
    if (!el) return;
    if (!typing) delete el.dataset.typed;
    const died = document.getElementById(prefix + 'Unknown').checked
      || ['Day', 'Month', 'Year'].some(part => document.getElementById(prefix + part).value);
    const group = el.closest('.field-group');
    if (died && el.value) { el.dataset.typed = el.value; el.value = ''; }
    if (!died && el.dataset.typed) { el.value = el.dataset.typed; delete el.dataset.typed; }
    el.disabled = died;
    group.classList.toggle('not-asked', died);
    let hint = group.querySelector('.not-asked-hint');
    if (died && !hint) {
      hint = document.createElement('span');
      hint.className = 'field-hint not-asked-hint';
      hint.id = id + '-not-asked';
      L(hint, 'Not needed, because a death is filled in below', 'જરૂર નથી, કારણ કે નીચે અવસાન ભરેલું છે');
      el.after(hint);
      el.setAttribute('aria-describedby', hint.id);
    } else if (!died && hint) { hint.remove(); el.removeAttribute('aria-describedby'); }
  });
}
document.addEventListener('input', e => { if (/^[as]?dod/i.test(e.target.id || '')) refreshLivesIn(true); });

// ── Shared by both forms ──
function buildDate(day, month, year) {
  if (!year) return '';
  if (month && day) return `${String(day).padStart(2, '0')}/${month}/${year}`;
  if (month) return `${month}/${year}`;
  return year;
}

// ── Spouses and children ──
// A row for each: name and birth year. A spouse's row also asks whether they
// are still together, and once there are two spouses each child's row asks who
// the other parent is. A child can be ticked as adopted, and so can a father or
// mother (adoptedBox), with a note on who sees it. A list of children knows its list of spouses by this:
const SPOUSES_OF = { selfChildList: 'selfSpouseList', childList: 'spouseList', addChildList: 'addSpouseList' };
// Brothers and sisters: the row asks whether they share both parents, one or none
const SIBLING_LISTS = ['selfSiblingList', 'siblingList', 'addSiblingList'];
// Keep in step with SHARES in the private repo's python/matching.py
const SAME_PARENTS = [
  ['', 'Yes, the same father and mother', 'હા, માતા અને પિતા બંને એક'],
  ['father', 'Only the same father', 'ફક્ત પિતા એક'],
  ['mother', 'Only the same mother', 'ફક્ત માતા એક'],
  ['step_father', 'No, step-sibling: child of the father’s wife', 'ના, સાવકાં: પિતાની પત્નીનું બાળક'],
  ['step_mother', 'No, step-sibling: child of the mother’s husband', 'ના, સાવકાં: માતાના પતિનું બાળક'],
];
// Keep in step with MARRIAGE in the private repo's python/matching.py
const TOGETHER = [
  ['', 'Choose, if you know', 'ખબર હોય તો પસંદ કરો'],
  ['married', 'Yes, married or together', 'હા, પરિણીત કે સાથે છે'],
  ['widowed', 'Until one of them died', 'એકના અવસાન સુધી સાથે હતા'],
  ['divorced', 'No, divorced or separated', 'ના, છૂટાછેડા થયા કે અલગ રહે છે'],
  ['unmarried', 'No, and they never married', 'ના, અને લગ્ન થયાં નહોતાં'],
];

function adoptedBox(id, en, gu) {
  return `<label class="unknown-check adopted-check"><input type="checkbox" id="${id}"/><span data-en="${en}" data-gu="${gu}">${en}</span></label>
    <span class="field-hint" hidden data-en="Only family with the passphrase sees this. For anyone else, the tree looks the same as for any other parent and child." data-gu="આ ફક્ત પાસફ્રેઝ ધરાવતા કુટુંબીજનો જોઈ શકે છે. બીજા બધાને વૃક્ષ બીજા કોઈ પણ માતા-પિતા અને બાળક જેવું જ દેખાય છે."></span>`;
}
const showAdoptedHint = box => { box.closest('.adopted-check').nextElementSibling.hidden = !box.checked; };
document.addEventListener('change', e => { if (e.target.matches?.('.adopted-check input')) showAdoptedHint(e.target); });
// The boxes for a father and mother: <div data-adopted-by="fatherAdopted">
document.querySelectorAll('[data-adopted-by]').forEach(el => {
  const id = el.dataset.adoptedBy;
  el.innerHTML = /mother/i.test(id) ? adoptedBox(id, 'Adoptive mother', 'દત્તક લેનાર માતા') : adoptedBox(id, 'Adoptive father', 'દત્તક લેનાર પિતા');
});
function setAdopted(id, on) {
  const box = document.getElementById(id);
  box.checked = !!on;
  showAdoptedHint(box);
}

function appendDynRow(listId, rowId, nameField, dobField) {
  const sibling = SIBLING_LISTS.includes(listId), spouse = !sibling && !SPOUSES_OF[listId], list = document.getElementById(listId);
  const row = document.createElement('div');
  row.className = 'dyn-row'; row.id = rowId;
  row.innerHTML = `
    <div class="field-group"><label for="${rowId}-name" data-en="Full name" data-gu="પૂરું નામ">Full name</label>
      <input type="text" id="${rowId}-name" name="${nameField}[]" data-en-ph="${spouse ? 'Husband’s, wife’s or partner’s name' : sibling ? 'Brother’s or sister’s name' : 'Child’s name'}" data-gu-ph="${spouse ? 'જીવનસાથીનું નામ' : sibling ? 'ભાઈ કે બહેનનું નામ' : 'બાળકનું નામ'}"/></div>
    <div class="field-group"><label for="${rowId}-year" data-en="Birth year" data-gu="જન્મ વર્ષ">Birth year</label>
      <input type="number" id="${rowId}-year" name="${dobField}[]" min="1800" max="${thisYear}" data-en-ph="YYYY" data-gu-ph="વર્ષ"/></div>
    <button type="button" class="btn-remove-rel" data-en-title="Remove" data-gu-title="કાઢી નાખો">✕</button>`
    + (sibling ? `
    <div class="field-group dyn-more"><label for="${rowId}-shares" data-en="Do they have the same parents?" data-gu="માતા-પિતા એક જ છે?">Do they have the same parents?</label>
      <select id="${rowId}-shares">${SAME_PARENTS.map(([v, en, gu]) => `<option value="${v}" data-en="${en}" data-gu="${gu}">${en}</option>`).join('')}</select></div>` : spouse ? `
    <div class="field-group dyn-more"><label for="${rowId}-together" data-en="Are they still together?" data-gu="હજુ સાથે છે?">Are they still together?</label>
      <select id="${rowId}-together">${TOGETHER.map(([v, en, gu]) => `<option value="${v}" data-en="${en}" data-gu="${gu}">${en}</option>`).join('')}</select>
      <span class="field-hint" hidden data-en="If they divorced or either married again, anyone viewing the tree sees “previous marriage”. Only family with the passphrase sees why it ended." data-gu="છૂટાછેડા થયા હોય કે બેમાંથી કોઈએ ફરી લગ્ન કર્યાં હોય, તો વૃક્ષ જોનારને ફક્ત “પહેલાંનું લગ્ન” દેખાય છે. કારણ ફક્ત પાસફ્રેઝ ધરાવતા કુટુંબીજનો જોઈ શકે છે."></span></div>` : `
    <div class="field-group dyn-more" hidden><label for="${rowId}-other" data-en="Their other parent" data-gu="બાળકના બીજા માતા/પિતા">Their other parent</label>
      <select id="${rowId}-other"></select></div>
    <div class="field-group dyn-more">${adoptedBox(`${rowId}-adopted`, 'Adopted', 'દત્તક')}</div>`)
    + '<input type="hidden" class="dyn-pick"/>';
  row.querySelector('button').addEventListener('click', () => { row.remove(); refreshOtherParents(); list.dispatchEvent(new Event('input', { bubbles: true })); });
  if (spouse) {
    const [name] = row.querySelectorAll('input'), together = row.querySelector('select');
    name.addEventListener('input', () => {
      // A corrected spelling is still the same person
      const was = row.dataset.was, now = name.value.trim();
      row.dataset.was = now;
      refreshOtherParents(was && now ? { [was]: now } : {});
    });
    together.addEventListener('change', () => showTogetherHint(row));
  }
  list.appendChild(row);
  refreshOtherParents();
  SiteLang.apply(row);
  // Someone already on the tree can be chosen instead of typed (js/treepick.js)
  const [first, year] = row.querySelectorAll('input');
  TreePick.attach({ first, year, id: row.querySelector('.dyn-pick'), after: row.lastElementChild, without: () => notOffered(listId) });
  return row;
}

// Nobody is offered twice in one list, and the page can leave out others (add.html)
const notOffered = listId => [...[...document.querySelectorAll(`#${listId} .dyn-pick`)].map(el => TreePick.read(el.value).id).filter(Boolean), ...(window.notRelatives ? window.notRelatives() : [])];

function showTogetherHint(row) {
  row.querySelector('.field-hint').hidden = ['', 'married'].includes(row.querySelector('select').value);
}

// The spouses typed so far are the choices for each child's other parent
function refreshOtherParents(renamed = {}) {
  Object.entries(SPOUSES_OF).forEach(([kids, spouses]) => {
    const rows = document.querySelectorAll(`#${kids} .dyn-row`);
    if (!rows.length) return;
    const names = [...new Set([...document.querySelectorAll(`#${spouses} .dyn-row:not([data-removed]) input[type=text]`)].map(el => el.value.trim()).filter(Boolean))];
    rows.forEach(row => {
      const sel = row.querySelector('select'), chosen = renamed[sel.value] || sel.value;
      const none = document.createElement('option');
      none.value = '';
      L(none, 'Choose, if you know', 'ખબર હોય તો પસંદ કરો');
      sel.replaceChildren(none, ...names.map(n => new Option(n, n)));
      sel.value = names.includes(chosen) ? chosen : '';
      sel.parentNode.hidden = names.length < 2;
    });
  });
}

// { name, dob } with id (chosen from the tree) or not (a new person, and not these on the tree), status (spouses), shares (brothers and
// sisters: 'father', 'mother', 'step_father' or 'step_mother'), or parent and adopted (children), when given
const isAdopted = row => !!row.querySelector('.adopted-check input')?.checked;
function collectDynRows(listId, wanted = () => true) {
  const detail = SPOUSES_OF[listId] ? 'parent' : SIBLING_LISTS.includes(listId) ? 'shares' : 'status';
  return [...document.querySelectorAll(`#${listId} .dyn-row`)].filter(wanted).map(row => {
    const [name, year] = [...row.querySelectorAll('input')].map(el => el.value.trim()), more = row.querySelector('select').value, { id, not } = TreePick.read(row.querySelector('.dyn-pick').value);
    return { name: name || null, dob: year || null, ...(id ? { id } : {}), ...(not ? { not } : {}), ...(more ? { [detail]: more } : {}), ...(isAdopted(row) ? { adopted: true } : {}) };
  }).filter(x => x.name || x.dob);
}

function fillDynRow(row, { name, dob, id, not, status, shares, parent, adopted }) {
  const [nameEl, yearEl] = row.querySelectorAll('input'), sel = row.querySelector('select');
  nameEl.value = row.dataset.was = name || '';
  yearEl.value = dob || '';
  refreshOtherParents();
  sel.value = status || shares || parent || '';
  if (sel.selectedIndex < 0) sel.value = '';
  const box = row.querySelector('.adopted-check input');
  if (box) { box.checked = !!adopted; showAdoptedHint(box); }
  else if (row.querySelector('.field-hint')) showTogetherHint(row);
  row.querySelector('.dyn-pick').value = TreePick.value({ id, not });
  TreePick.refresh();
}
