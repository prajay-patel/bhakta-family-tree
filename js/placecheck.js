/**
 * placecheck.js: when a place is typed without its country, offers the country in
 * one tap, or asks for it, because the map can't be sure which place is meant.
 * For the boxes marked data-place. Nothing typed is changed unless they tap.
 *
 * Needs placefind.js, fieldhints.js, translit.js and L() from the page.
 */
(() => {
  // Every city with this name that the site knows, as "Leicester, United Kingdom"
  function cities(text) {
    const name = norm(text);
    return Object.entries(CITY_POINTS).filter(([key]) => key.split('|')[0] === name)
      .map(([, [city, cc]]) => [city, COUNTRY_POINTS[cc][0]]);
  }
  const done = text => !text || !!countryIn(text).cc || !!findVillage(text.split(',')[0]);

  function check(el) {
    el.parentNode.querySelector('.place-check')?.remove();
    const text = el.value.trim();
    if (el.disabled || done(text)) return;
    const box = document.createElement('div'), hint = document.createElement('span');
    box.className = 'place-check';
    hint.className = 'field-hint';
    hint.setAttribute('role', 'status');
    box.append(hint);
    const found = cities(text);
    if (found.length) L(hint, 'Which country? Tap if this is right, or type it.', 'કયો દેશ? આ સાચું હોય તો ટૅપ કરો, અથવા લખો.');
    else L(hint, 'Please add the country too, so that the map can show it.', 'નકશા પર બતાવી શકાય તે માટે દેશ પણ લખો.');
    found.forEach(([city, country]) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'through-name';
      L(b, `${city}, ${country}`, `${Translit.toGu(city)}, ${Translit.country(country)}`);
      b.addEventListener('click', () => {
        el.value = `${city}, ${country}`;
        box.remove();
        for (const type of ['input', 'change']) el.dispatchEvent(new Event(type, { bubbles: true }));
        el.focus();
      });
      box.append(b);
    });
    el.after(box);
  }
  document.querySelectorAll('input[data-place]').forEach(el => {
    el.addEventListener('blur', () => afterPress(() => check(el)));
    el.addEventListener('input', () => { if (done(el.value.trim())) el.parentNode.querySelector('.place-check')?.remove(); });
  });
})();
