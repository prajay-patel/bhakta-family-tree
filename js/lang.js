/**
 * lang.js — English / Gujarati switch shared by the site's pages.
 * ─────────────────────────────────────────────────────────────
 * Mark up text with   data-en="…" data-gu="…"           (text)
 *                     data-en-ph="…" data-gu-ph="…"     (placeholder)
 *                     data-en-title="…" data-gu-title="…" (tooltip)
 *                     data-en-label="…" data-gu-label="…" (drop-down group, or a name for screen readers)
 * The choice is remembered on this device, so it carries between pages.
 *
 *   SiteLang.init(buttonEl)      wire a toggle button (shows "ગુ / EN" / "EN / ગુ")
 *   SiteLang.t('Hello', 'નમસ્તે')  string in the current language (for JS-built text)
 *   SiteLang.onChange(fn)        re-render JS-built text when the language changes
 */
const SiteLang = (() => {
  const KEY = 'bft-lang';
  let lang = 'en';
  try { if (localStorage.getItem(KEY) === 'gu') lang = 'gu'; } catch (e) { /* storage blocked */ }
  const listeners = [];
  let btn = null;

  function apply(root) {
    (root || document).querySelectorAll('[data-en]').forEach(el => {
      const v = el.getAttribute('data-' + lang); if (v != null) el.textContent = v;
    });
    (root || document).querySelectorAll('[data-en-ph]').forEach(el => {
      const v = el.getAttribute(`data-${lang}-ph`); if (v != null) el.setAttribute('placeholder', v);
    });
    (root || document).querySelectorAll('[data-en-title]').forEach(el => {
      const v = el.getAttribute(`data-${lang}-title`); if (v != null) { el.setAttribute('title', v); el.setAttribute('aria-label', v); }
    });
    (root || document).querySelectorAll('[data-en-label]').forEach(el => {
      const v = el.getAttribute(`data-${lang}-label`); if (v != null) el.setAttribute(el.tagName === 'OPTGROUP' ? 'label' : 'aria-label', v);
    });
    document.documentElement.lang = lang === 'gu' ? 'gu' : 'en';
    if (btn) {
      btn.textContent = lang === 'en' ? 'ગુ / EN' : 'EN / ગુ';
      btn.title = lang === 'en' ? 'ગુજરાતીમાં જુઓ' : 'Show in English';
    }
  }

  function set(l) {
    lang = l === 'gu' ? 'gu' : 'en';
    try { localStorage.setItem(KEY, lang); } catch (e) { /* ignore */ }
    apply();
    listeners.forEach(fn => { try { fn(lang); } catch (e) { console.warn(e); } });
  }

  return {
    get: () => lang,
    set,
    toggle: () => set(lang === 'en' ? 'gu' : 'en'),
    t: (en, gu) => (lang === 'gu' && gu) ? gu : en,
    apply,
    onChange: fn => listeners.push(fn),
    init(button) {
      btn = button || null;
      if (btn) btn.addEventListener('click', () => this.toggle());
      apply();
    },
  };
})();
