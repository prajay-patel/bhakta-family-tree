/* fieldhints.js: hints that appear under a field once someone leaves it.
 *
 * Checks every number field (day, year, age) against its min and max. It only
 * says so and never stops anyone: a wrong year is saved as typed and shows up
 * under "Likely errors" in the review tool.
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

// Years go up to this year, whatever year the page was written in
const thisYear = new Date().getFullYear();
document.querySelectorAll('input[type=number][min="1800"]').forEach(el => { if (+el.max >= 2025) el.max = thisYear; });

function checkNumber(el) {
  const wrong = el.validity.badInput || (el.value !== '' && (+el.value < +el.min || +el.value > +el.max));
  let hint = el.parentNode.querySelector('.number-hint');
  el.classList.toggle('invalid', wrong);
  if (!wrong) { hint?.remove(); return; }
  if (!hint) {
    hint = document.createElement('span');
    hint.className = 'field-error number-hint';
    hint.setAttribute('role', 'status');
    el.after(hint);
  }
  hint.textContent = SiteLang.t(`Please check: ${el.min} to ${el.max}`, `કૃપા કરી તપાસો: ${el.min} થી ${el.max}`);
}
document.addEventListener('focusout', e => {
  if (e.target.matches?.('input[type=number][min][max]')) afterPress(() => checkNumber(e.target));
});
document.addEventListener('input', e => {
  if (e.target.classList?.contains('invalid') && e.target.matches('input[type=number][min][max]')) checkNumber(e.target);
});
