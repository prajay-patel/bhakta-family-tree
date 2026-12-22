/**
 * names.js — how a person's name is shown on the tree and the map.
 * ─────────────────────────────────────────────────────────────
 * Shown as "First Last", without middle names. The home name (alias) takes the
 * first name's place for people who chose that on the form (show_as is
 * "nickname"), and for everyone who has one while Tools → Show all nicknames is
 * on. That switch is off to begin with and remembered on this device; the map
 * follows it. The public data has no middle or maiden
 * names (they are common security answers); family details add them.
 *
 *   PersonName.en(n) / .gu(n)    → name to show, in English letters / Gujarati
 *   PersonName.nicknames()       → true while everyone's home name is shown
 *   PersonName.setNicknames(on)  → switch them; call index() again afterwards
 *   PersonName.other(n)          → the first name or home name that isn't shown, or ''
 *   PersonName.searchable(n)     → every form of the name a search may match
 *   PersonName.index(nodes, edges)  call once after loading the tree, so that…
 *   PersonName.tag(n)            → …people shown under the same name get a
 *                                  short note, e.g. "b. 1979" or "child of
 *                                  Sunita Bhakta"; '' for everyone else
 *
 * Needs js/translit.js and js/lang.js.
 */
const PersonName = (() => {
  const words = s => String(s || '').trim().split(/\s+/).filter(Boolean);
  const latin = s => Translit.hasGu(s) ? Translit.toLatin(s) : String(s || '');
  const same = (a, b) => latin(a).toLowerCase() === latin(b).toLowerCase();
  const NOT_A_NAME = /^(none|no|nil|null|n\/?a|same|unknown|-+|\?+)$/i;

  const KEY = 'bft-nicknames';
  let allHome = false;
  try { allHome = localStorage.getItem(KEY) === 'on'; } catch (e) { /* storage blocked */ }
  function setNicknames(on) {
    allHome = !!on;
    try { localStorage.setItem(KEY, allHome ? 'on' : 'off'); } catch (e) { /* ignore */ }
  }

  // The home name, or ''. The form's box can hold several ("Kantu,
  // Bobby": the first is used) or a whole name ("Muks Patel": the surname and
  // any middle name are taken off, as they are added or left out separately).
  function homeName(n) {
    const first = String(n.alias || '').replace(/\([^)]*\)/g, ' ').replace(/["“”]/g, '')
      .split(/[,;/]|\s(?:or|aka)\s/i).map(s => s.trim()).find(Boolean) || '';
    if (NOT_A_NAME.test(first) || NOT_A_NAME.test(String(n.alias).trim())) return '';
    const noSurname = words(first).filter(w => !words(n.last_name).some(l => same(l, w)));
    const noMiddle = noSurname.filter(w => !words(n.middle_name).some(m => same(m, w)));
    return (noMiddle.length ? noMiddle : noSurname).join(' ');   // the middle name can itself be the home name
  }

  const join = (...parts) => parts.filter(Boolean).join(' ');
  // The home name when it takes the first name's place: chosen for this person,
  // switched on for everyone, or the only name known
  const homeShown = n => (allHome || n.show_as === 'nickname' || !n.first_name) ? homeName(n) : '';
  const shown = n => join(homeShown(n) || n.first_name, n.last_name) || n.display_name || '';
  function other(n) {
    const home = homeName(n);
    if (!home || !n.first_name || same(home, n.first_name)) return '';
    return homeShown(n) ? n.first_name : home;
  }
  const en = n => latin(shown(n));

  // Someone nobody has named yet, known by their place: "Asha's mother"
  const ROLE_GU = { father: 'ના પિતા', mother: 'ની માતા', husband: 'ના પતિ', wife: 'ની પત્ની', spouse: 'ના જીવનસાથી', parent: 'ના માતા/પિતા' };
  function placeGu(n) {
    const m = String(n.display_name || '').match(/^(.*?)['’]s? (\w+)$/);
    return m && ROLE_GU[m[2]] ? `${Translit.toGu(m[1])} ${ROLE_GU[m[2]]}` : Translit.toGu(n.display_name);
  }

  // A Gujarati spelling given on the form (name_gu) wins over a guess. It is
  // one box for the whole name, so the middle is whatever is left between as
  // many first and last words as the English name has.
  function gu(n) {
    if (n.unnamed) return placeGu(n);
    const given = words(n.name_gu), home = homeShown(n);
    if (!given.length) return Translit.toGu(shown(n));
    if (home) return join(Translit.toGu(home), n.last_name && given.slice(-words(n.last_name).length).join(' '));
    const f = words(n.first_name).length || 1, l = words(n.last_name).length || 1;
    return (given.length > f + l ? [...given.slice(0, f), ...given.slice(-l)] : given).join(' ');
  }

  // Everything the person may be looked up by, middle name included
  function searchable(n) {
    const forms = [en(n), latin(n.display_name), latin(join(n.first_name, n.last_name)), latin(join(homeName(n), n.last_name)), latin(n.alias), latin(n.maiden_name),
                   gu(n), n.name_gu, Translit.toGu(n.display_name), Translit.toGu(join(n.first_name, n.last_name)), Translit.toGu(join(homeName(n), n.last_name)),
                   Translit.toGu(n.alias), Translit.toGu(n.maiden_name)];
    return [...new Set(forms.filter(Boolean).map(s => s.toLowerCase()))];
  }

  // ── Telling apart people shown under the same name ───────────
  let twins = new Map();      // id → everyone shown under that name (only when 2+)
  let relatives = new Map();  // id → { parent, spouse, child }: one named relative of each kind

  function index(nodes, edges) {
    const byName = new Map(), byId = new Map(nodes.map(n => [n.id, n]));
    nodes.forEach(n => { const k = en(n).toLowerCase(); byName.set(k, [...(byName.get(k) || []), n]); });
    twins = new Map();
    byName.forEach(g => { if (g.length > 1) g.forEach(n => twins.set(n.id, g)); });
    relatives = new Map();
    const add = (id, kind, other) => {
      if (!twins.has(id) || !byId.has(other)) return;
      const r = relatives.get(id) || {};
      r[kind] = r[kind] || byId.get(other);
      relatives.set(id, r);
    };
    edges.forEach(e => {
      const s = e.source || e.from, t = e.target || e.to;
      if (e.type === 'child_of')  { add(s, 'parent', t); add(t, 'child', s); }
      if (e.type === 'parent_of') { add(s, 'child', t);  add(t, 'parent', s); }
      if (e.type === 'spouse_of') { add(s, 'spouse', t); add(t, 'spouse', s); }
    });
  }

  const year = n => n.dob_unknown ? '' : (String(n.dob || n.birth_year || '').match(/\b(1[6-9]\d{2}|20\d{2})\b/) || [''])[0];
  function notes(n, withRelatives) {
    const g = SiteLang.get() === 'gu', r = (withRelatives && relatives.get(n.id)) || {}, by = year(n);
    const village = String(n.village_origin || '').split(',')[0];
    return [
      by && (g ? `જન્મ ${Translit.digits(by)}` : `b. ${by}`),
      village && (g ? Translit.toGu(village) : village),
      r.parent && (g ? `${gu(r.parent)}નું સંતાન` : `child of ${en(r.parent)}`),
      r.spouse && (g ? `${gu(r.spouse)}ના જીવનસાથી` : `married to ${en(r.spouse)}`),
      r.child  && (g ? `${gu(r.child)}ના માતા/પિતા` : `parent of ${en(r.child)}`),
    ];
  }
  // The first of: birth year, village, parent, spouse, child that nobody else
  // under this name shares; failing that, all that is known.
  // { relatives: false } leaves family names out (the map never names the living).
  function tag(n, { relatives: withRelatives = true } = {}) {
    const group = twins.get(n.id);
    if (!group) return '';
    const mine = notes(n, withRelatives);
    const others = group.filter(o => o !== n).map(o => notes(o, withRelatives));
    return mine.find((t, i) => t && others.every(o => o[i] !== t)) || mine.filter(Boolean).join(', ');
  }

  return { en, gu, nicknames: () => allHome, setNicknames, other, searchable, index, tag };
})();
if (typeof module !== 'undefined') module.exports = PersonName;
