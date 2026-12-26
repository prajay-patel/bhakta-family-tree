/**
 * livedin.js: the countries someone lived in between their first move and their
 * home now, chosen one after another. Used on both forms.
 * ─────────────────────────────────────────────────────────────
 *   <input type="hidden" id="livedIn" data-lived-in="countryEmigrated"/>
 *
 * The box is drawn after the hidden input, which keeps the countries in order:
 * "United Kingdom, Canada". It appears once the first country is chosen, and
 * offers the same countries as that list.
 *
 *   LivedIn.get(id)     what to send, or null
 *   LivedIn.text(id)    the same, in the language on screen
 *   LivedIn.refresh()   draw again after a form is filled in or cleared by code
 *
 * Needs lang.js and L() from the page.
 */
const LivedIn = (() => {
  const $ = id => document.getElementById(id);
  const inputs = () => [...document.querySelectorAll('input[data-lived-in]')];
  const listOf = input => input.value.split(',').map(c => c.trim()).filter(Boolean);
  const first = input => $(input.dataset.livedIn);

  function make(tag, className, en, gu) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (en) L(el, en, gu);
    return el;
  }

  // India is "never moved away" as a first country, but here it is a country to go back to
  function nameOf(input, country) {
    if (country === 'India') return ['India', 'ભારત'];
    const o = [...first(input).options].find(x => x.value === country);
    return o ? [o.dataset.en || o.text, o.dataset.gu || o.text] : [country, country];
  }

  function change(input, countries) {
    input.value = countries.join(', ');
    draw(input);
    input.dispatchEvent(new Event('change', { bubbles: true }));   // the draft on this device
  }

  function build(input) {
    const box = make('div', 'lived-in'), label = make('label', '', 'Lived anywhere else after that?', 'ત્યાર પછી બીજા કોઈ દેશમાં રહ્યા?');
    const select = document.createElement('select');
    select.id = `${input.id}-add`;
    label.htmlFor = select.id;
    select.append(make('option', '', 'Add a country', 'દેશ ઉમેરો'));
    select.options[0].value = '';
    [...first(input).options].filter(o => o.value && o.value !== 'Other').forEach(o => {
      const option = make('option', '', ...nameOf(input, o.value));
      option.value = o.value;
      select.append(option);
    });
    select.addEventListener('change', e => {
      e.stopPropagation();
      const now = listOf(input), country = select.value;
      select.value = '';
      if (country && country !== now[now.length - 1]) change(input, [...now, country]);
    });
    box.append(label, make('div', 'lived-in-list'), select,
      make('span', 'field-hint', 'Optional. Add the countries in between, in order, but not the current home.', 'વૈકલ્પિક. વચ્ચેના દેશો ક્રમમાં ઉમેરો, હાલનું ઘર નહીં.'));
    input.after(box);
    first(input).addEventListener('change', () => draw(input));
    return box;
  }

  function draw(input) {
    const box = input.nextElementSibling?.classList.contains('lived-in') ? input.nextElementSibling : build(input);
    const countries = listOf(input), from = first(input).value;
    box.hidden = from === 'India' || (!from && !countries.length);
    box.querySelector('.lived-in-list').replaceChildren(...countries.map((country, i) => {
      const [en, gu] = nameOf(input, country), b = make('button', 'through-name', `${en} ×`, `${gu} ×`);
      b.type = 'button';
      b.setAttribute('data-en-label', `Remove ${en}`);
      b.setAttribute('data-gu-label', `${gu} કાઢી નાખો`);
      b.setAttribute('aria-label', SiteLang.t(`Remove ${en}`, `${gu} કાઢી નાખો`));
      b.addEventListener('click', () => { change(input, countries.filter((_, j) => j !== i)); box.querySelector('select').focus(); });
      return b;
    }));
  }

  const get = id => first($(id)).value === 'India' ? null : listOf($(id)).join(', ') || null;
  const text = id => get(id) && listOf($(id)).map(c => SiteLang.t(...nameOf($(id), c))).join(', ');
  const refresh = () => inputs().forEach(draw);
  window.addEventListener('DOMContentLoaded', refresh);

  return { get, text, refresh };
})();
