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
    // The same for a pet in the list of children
    if (!wrong.length) wrong = [...part.querySelectorAll('.pet-died input')].filter(el => {
      const from = +el.closest('.dyn-row').querySelectorAll('input')[1].value;
      if (!shown(el) || !el.value || !from || +el.value >= from) return false;
      hintUnder(el, 'This is before the birth year', 'આ જન્મના વર્ષ પહેલાંનું છે');
      return true;
    });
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
// the other parent is. A pet is listed with the children and ticked as one. A child can be ticked as adopted, and so can a father or
// mother (adoptedBox), with a note on who sees it. A list of children knows its list of spouses by this:
const SPOUSES_OF = { selfChildList: 'selfSpouseList', childList: 'spouseList', addChildList: 'addSpouseList' };
// Brothers and sisters: the row asks whether they share both parents, one or none
const SIBLING_LISTS = ['selfSiblingList', 'siblingList', 'addSiblingList'];
// Keep in step with SHARES in the private repo's python/matching.py
const SAME_PARENTS = [
  ['', 'Yes, the same parents', 'હા, માતા-પિતા બંને એક'],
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

// ── Two mothers or two fathers ──
// A small link above the boxes for a father and mother:
//   <div data-parents="parentsAre" data-first="father" data-second="mother"></div>
// It opens a choice, and the headings then say Mother twice, or Father twice. Both boxes
// are still sent as father and mother, with parentsAre 'mothers' or 'fathers' beside them
// (PARENTS_ARE in the private repo's python/matching.py). On a pet's form they are its owners.
const PARENT_CHOICES = [['', 'Mother and father', 'માતા અને પિતા'], ['mothers', 'Two mothers', 'બે માતા'], ['fathers', 'Two fathers', 'બે પિતા']];
const PARENT_WORDS = { m: ['Father', 'પિતા', 'Adoptive father', 'દત્તક લેનાર પિતા'], f: ['Mother', 'માતા', 'Adoptive mother', 'દત્તક લેનાર માતા'], '': ['Owner', 'માલિક', '', ''] };
document.querySelectorAll('[data-parents]').forEach(el => {
  const id = el.dataset.parents, $ = x => document.getElementById(x);
  el.className = 'parents-choice';
  el.innerHTML = `<button type="button" class="parents-link" data-en="Two moms or two dads?" data-gu="બે માતા કે બે પિતા?">Two moms or two dads?</button>
    <select id="${id}" hidden data-en-label="Parents" data-gu-label="માતા-પિતા" aria-label="Parents">${PARENT_CHOICES.map(([v, en, gu]) => `<option value="${v}" data-en="${en}" data-gu="${gu}">${en}</option>`).join('')}</select>`;
  // Asked only of a second mother: a father's surname is the one he was born with
  $(`${el.dataset.first}Last`).closest('.field-row').insertAdjacentHTML('afterend', `<div class="field-row" id="${el.dataset.first}MaidenRow" hidden>
    <div class="field-group"><label for="${el.dataset.first}Maiden" data-en="Maiden name" data-gu="જન્મ અટક">Maiden name</label><input type="text" id="${el.dataset.first}Maiden" autocomplete="off"/></div></div>`);
  el.querySelector('button').addEventListener('click', () => { $(id).hidden = false; showParents(id); $(id).focus(); });
  $(id).addEventListener('change', () => showParents(id));
});
const isPetForm = () => !!document.querySelector('form.is-pet');
// 'm' or 'f': whom one of the two boxes is about. '' for a pet's owner
const parentSex = (id, usual) => isPetForm() && id !== 'sParentsAre' ? '' : { mothers: 'f', fathers: 'm' }[document.getElementById(id)?.value] || usual;
function showParents(id) {
  const el = document.querySelector(`[data-parents="${id}"]`), sel = document.getElementById(id), $ = x => document.getElementById(x), t = SiteLang.t;
  if (sel.value) sel.hidden = false;
  el.querySelector('button').hidden = !sel.hidden;
  [[el.dataset.first, 'm'], [el.dataset.second, 'f']].forEach(([who, usual]) => {
    const g = parentSex(id, usual), [en, gu, adoptEn, adoptGu] = PARENT_WORDS[g], part = $(`${who}First`).closest('fieldset');
    L(part.querySelector('legend'), en, gu);
    L($(`${who}Adopted`).nextElementSibling, adoptEn || en, adoptGu || gu);
    $(`${who}Adopted`).closest('[data-adopted-by]').hidden = !g;
    ($(`${who}MaidenRow`) || $(`${who}Maiden`).closest('.field-group')).hidden = g !== 'f' || $(`${who}First`).closest('.field-row').hidden;
    L(part.querySelector(`label[for="${who}Last"]`), g === 'f' ? 'Last name (married)' : 'Last name', g === 'f' ? 'અટક (લગ્ન પછી)' : 'અટક');
    L(part.querySelector(`label[for="${who}Village"]`), g === 'f' ? 'Village of origin (her parents\' village)' : 'Village of origin', g === 'f' ? 'મૂળ ગામ (પિયરનું ગામ)' : 'મૂળ ગામ');
  });
}
function setParentsAre(id, value) {
  const sel = document.getElementById(id);
  sel.value = value || '';
  sel.hidden = !sel.value;
  showParents(id);
}
// What goes with the two boxes: a maiden name only where there is a mother
const parentsAre = id => document.getElementById(id).value || null;
const maidenOf = (id, who, usual) => parentSex(id, usual) === 'f' && document.getElementById(`${who}Maiden`).value.trim() || null;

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
    <div class="field-group dyn-more dyn-ticks"><label class="unknown-check pet-check"><input type="checkbox" id="${rowId}-pet"/><span data-en="Pet" data-gu="પાલતુ">Pet</span></label><select data-pet-kind hidden></select>
      ${adoptedBox(`${rowId}-adopted`, 'Adopted', 'દત્તક')}</div>
    <div class="field-group dyn-more pet-died" hidden><label for="${rowId}-died" data-en="Year they died" data-gu="અવસાનનું વર્ષ">Year they died</label>
      <input type="number" id="${rowId}-died" min="1800" max="${thisYear}" data-en-ph="Leave blank if living" data-gu-ph="જીવિત હોય તો ખાલી રાખો"/></div>`)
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
  row.querySelectorAll('[data-pet-kind]').forEach(petKinds);
  row.querySelector('.pet-check input')?.addEventListener('change', () => { showPetRow(row); refreshOtherParents(); });
  refreshOtherParents();
  SiteLang.apply(row);
  // Someone already on the tree can be chosen instead of typed (js/treepick.js)
  const [first, year] = row.querySelectorAll('input');
  TreePick.attach({ first, year, id: row.querySelector('.dyn-pick'), after: row.lastElementChild, without: () => notOffered(listId),
    onChange: () => { const n = TreePick.person(TreePick.read(row.querySelector('.dyn-pick').value).id); if (n && row.querySelector('.pet-check')) setPetRow(row, !!n.pet, n.pet_kind); } });
  return row;
}

// ── Pets ──
// Listed with the children: a pet is linked below its owners in the same way
// Which paw print the tree shows (js/pets.js): <select data-pet-kind>
const PET_KINDS = [['', 'Dog, cat or other?', 'કૂતરો, બિલાડી કે બીજું?'], ['dog', 'Dog', 'કૂતરો'], ['cat', 'Cat', 'બિલાડી'], ['other', 'Other pet', 'બીજું પાલતુ']];
function petKinds(sel) {
  sel.innerHTML = PET_KINDS.map(([v, en, gu]) => `<option value="${v}" data-en="${en}" data-gu="${gu}">${en}</option>`).join('');
  sel.setAttribute('aria-label', 'Dog, cat or other?');
}
document.querySelectorAll('[data-pet-kind]').forEach(petKinds);
const petKindOf = sel => ['dog', 'cat'].includes(sel?.value) ? sel.value : null, petKind = id => petKindOf(document.getElementById(id));
const petName = kind => kind === 'dog' ? SiteLang.t('dog', 'કૂતરો') : kind === 'cat' ? SiteLang.t('cat', 'બિલાડી') : SiteLang.t('pet', 'પાલતુ');
const petDied = row => isPet(row) && row.querySelector('.pet-died input').value.trim() || null;
const isPet = row => !!row.querySelector('.pet-check input')?.checked;
function showPetRow(row) {
  const pet = isPet(row), adopted = row.querySelector('.adopted-check'), name = row.querySelector('input');
  if (pet) { adopted.querySelector('input').checked = false; showAdoptedHint(adopted.querySelector('input')); }
  adopted.hidden = pet;
  row.querySelector('[data-pet-kind]').hidden = row.querySelector('.pet-died').hidden = !pet;
  const [en, gu] = pet ? ['Pet’s name', 'પાલતુનું નામ'] : ['Child’s name', 'બાળકનું નામ'];
  name.dataset.enPh = en; name.dataset.guPh = gu; name.placeholder = SiteLang.t(en, gu);
  L(row.querySelector(`label[for="${name.id}"]`), ...(pet ? ['Pet’s name', 'પાલતુનું નામ'] : ['Full name', 'પૂરું નામ']));
}
function setPetRow(row, on, kind) {
  if (kind !== undefined || !on) row.querySelector('[data-pet-kind]').value = kind || '';
  row.querySelector('.pet-check input').checked = !!on;
  showPetRow(row);
  refreshOtherParents();
}
// "+ Add pet": a row in the list of children, ticked already
function tickPet(listId) {
  const row = document.getElementById(listId).lastElementChild;
  setPetRow(row, true);
  row.querySelector('input').focus();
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
      sel.parentNode.hidden = names.length < 2 || isPet(row);
    });
  });
}

// { name, dob } with id (chosen from the tree) or not (a new person, and not these on the tree), status (spouses), shares (brothers and
// sisters: 'father', 'mother', 'step_father' or 'step_mother'), or parent, adopted and pet (children), when given
const isAdopted = row => !!row.querySelector('.adopted-check input')?.checked;
function collectDynRows(listId, wanted = () => true) {
  const detail = SPOUSES_OF[listId] ? 'parent' : SIBLING_LISTS.includes(listId) ? 'shares' : 'status';
  return [...document.querySelectorAll(`#${listId} .dyn-row`)].filter(wanted).map(row => {
    const [name, year] = [...row.querySelectorAll('input')].map(el => el.value.trim()), more = row.querySelector('select').value, { id, not } = TreePick.read(row.querySelector('.dyn-pick').value);
    return { name: name || null, dob: year || null, ...(id ? { id } : {}), ...(not ? { not } : {}), ...(more && !isPet(row) ? { [detail]: more } : {}), ...(isPet(row) ? { pet: true, ...(petKindOf(row.querySelector('[data-pet-kind]')) ? { petKind: petKindOf(row.querySelector('[data-pet-kind]')) } : {}), ...(petDied(row) ? { dod: petDied(row) } : {}) } : {}), ...(isAdopted(row) ? { adopted: true } : {}) };
  }).filter(x => x.name || x.dob);
}

function fillDynRow(row, { name, dob, id, not, status, shares, parent, adopted, pet, petKind, dod }) {
  const [nameEl, yearEl] = row.querySelectorAll('input'), sel = row.querySelector('select');
  nameEl.value = row.dataset.was = name || '';
  yearEl.value = dob || '';
  refreshOtherParents();
  sel.value = status || shares || parent || '';
  if (sel.selectedIndex < 0) sel.value = '';
  const box = row.querySelector('.adopted-check input');
  if (box) { row.querySelector('.pet-died input').value = dod || ''; box.checked = !!adopted; showAdoptedHint(box); setPetRow(row, pet, petKind || ''); }
  else if (row.querySelector('.field-hint')) showTogetherHint(row);
  row.querySelector('.dyn-pick').value = TreePick.value({ id, not });
  TreePick.refresh();
}
