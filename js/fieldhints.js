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

// ── Shared by both forms ──
function buildDate(day, month, year) {
  if (!year) return '';
  if (month && day) return `${String(day).padStart(2, '0')}/${month}/${year}`;
  if (month) return `${month}/${year}`;
  return year;
}

// One more spouse or child: a name and a birth year
function appendDynRow(listId, rowId, nameField, dobField) {
  const spouse = /spouse/i.test(nameField);
  const row = document.createElement('div');
  row.className = 'dyn-row'; row.id = rowId;
  row.innerHTML = `
    <div class="field-group"><label for="${rowId}-name" data-en="Full name" data-gu="પૂરું નામ">Full name</label>
      <input type="text" id="${rowId}-name" name="${nameField}[]" data-en-ph="${spouse ? 'Spouse name' : 'Child’s name'}" data-gu-ph="${spouse ? 'જીવનસાથીનું નામ' : 'બાળકનું નામ'}"/></div>
    <div class="field-group"><label for="${rowId}-year" data-en="Birth year" data-gu="જન્મ વર્ષ">Birth year</label>
      <input type="number" id="${rowId}-year" name="${dobField}[]" min="1800" max="${thisYear}" data-en-ph="YYYY" data-gu-ph="વર્ષ"/></div>
    <button type="button" class="btn-remove-rel" data-en-title="Remove" data-gu-title="કાઢી નાખો">✕</button>`;
  row.querySelector('button').addEventListener('click', () => { row.remove(); document.getElementById(listId).dispatchEvent(new Event('input', { bubbles: true })); });
  SiteLang.apply(row);
  document.getElementById(listId).appendChild(row);
}
