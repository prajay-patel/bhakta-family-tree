/**
 * names.js — how a person's name is shown on the tree and the map.
 * ─────────────────────────────────────────────────────────────
 * Shown as "First Last", without middle names. The home name (alias) takes the
 * first name's place for people who chose that on the form (show_as is
 * "nickname"), and for everyone who has one while View → Show all nicknames is
 * on. That switch is off to begin with and remembered on this device; the map
 * follows it. The public data has no middle or maiden
 * names (they are common security answers); family details add them.
 *
 * In older generations the first name gets bhai or ben, from the gender on
 * record: "Rambhai Bhakta". That is only how the name is shown. The recorded
 * name stays as it is, so nothing changes for matching or on the forms.
 *
 *   PersonName.en(n) / .gu(n)    → name to show, in English letters / Gujarati
 *   PersonName.nicknames()       → true while everyone's home name is shown
 *   PersonName.setNicknames(on)  → switch them; call index() again afterwards
 *   PersonName.other(n)          → the first name or home name that isn't shown, or ''
 *   PersonName.searchable(n)     → every form of the name a search may match
 *   PersonName.index(nodes, edges, rows)  call once after loading the tree, so
 *                                  that older generations get bhai/ben (rows
 *                                  comes from treeGenerations, treelayout.js) and…
 *   PersonName.tag(n)            → …people shown under the same name get a
 *                                  short note, e.g. "b. 1979" or "child of
 *                                  Sunita Bhakta"; '' for everyone else
 *
 *   PersonName.family(n)         → …and whose child they are: "child of Sunita
 *                                  and Anil Bhakta"; who they married or whose
 *                                  parent they are when that isn't recorded or
 *                                  isn't enough; "no parents recorded" when
 *                                  none of it is; '' for everyone else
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
  const shown = n => join(homeShown(n) || respectful(n, n.first_name), n.last_name) || n.display_name || '';
  function other(n) {
    const home = homeName(n);
    if (!home || !n.first_name || same(home, n.first_name)) return '';
    return homeShown(n) ? n.first_name : home;
  }
  const en = n => latin(shown(n));

  // ── Bhai / ben for older generations ─────────────────────────
  const PLAIN_GENERATIONS = 3;   // the latest generations of a family, shown without bhai/ben
  let older = new Set();         // ids of everyone in the generations before those

  // Names that already end respectfully, or aren't used with bhai/ben:
  // Odhavbhai, Shantaben, Kashiba, Jamnabai, Mohanlal, Ashokkumar. (Amba is a name.)
  const COMPLETE = /.(bhai|ben|bhen|behn|bahen|bahn|bai|lal|kumar|kaka|kaki|bapu|ba)$/;
  // Western names, for people who married in
  const WESTERN = new Set(`aaron adam alan albert alex alexander alice alison allison amanda amber amy andrea andrew angela ann anne
    anthony arthur ashley barbara ben benjamin beth betty beverly bill bob bobby bonnie brad bradley brandon brenda brian bruce bryan
    carl carol caroline carolyn catherine charles charlotte cheryl chris christian christina christine christopher cindy claire craig
    crystal cynthia dan daniel danielle dave david dawn deborah debra denise dennis diana diane don donald donna dorothy doug douglas
    ed edward eileen elizabeth ellen emily emma eric erica erin eugene evelyn frances frank fred gary george gerald gloria grace greg
    gregory hannah harold heather heidi helen henry holly howard jack jackie jacob jacqueline james jamie jane janet janice jason jean
    jeff jeffrey jennifer jeremy jerry jesse jessica jill jim jimmy joan joe john johnny jon jonathan jordan jose joseph josh joshua
    joyce juan judith judy julia julie justin karen katherine kathleen kathryn kathy katie keith kelli kelly ken kenneth kevin kim
    kimberly kristen kyle larry laura lauren lawrence leah lee linda lisa lori louis louise lynn margaret maria marie marilyn mark
    martha martin mary matt matthew megan melissa michael michele michelle mike monica nancy nathan nicholas nick nicole pam pamela
    pat patricia patrick paul peter philip phillip rachel ralph randy raymond rebecca richard rick rob robert robin roger ronald rose
    roy russell ruth ryan samantha samuel sandra sara sarah scott sean sharon shirley stephanie stephen steve steven sue susan tammy
    ted teresa terry theresa thomas tiffany tim timothy todd tom tony tracy tyler victoria virginia walter wayne wendy william zachary`.split(/\s+/));
  // Surnames that go with bhai/ben. Someone with any other surname
  // (Huddleston, Patrick) keeps a plain name. Add any that are missing.
  const SURNAMES = new Set(`patel bhakta bhagat desai amin naik nayak mistry shah mehta rana kanbi gandhi modi prajapati thakor thakkar
    solanki chauhan parmar rathod joshi trivedi pandya dave bhatt vyas parikh panchal lad ahir tandel kapadia parekh choksi soni darji
    suthar pancholi dalal contractor merchant zaveri jhaveri patidar vashi gajjar makwana vaghela raval rawal acharya upadhyay
    shukla jani barot chaudhari chaudhary gohil jadeja kothari sheth seth doshi sanghvi vora kachhia khatri dhimmar halpati mahyavanshi`.split(/\s+/));

  const SUFFIX = { m: ['bhai', 'ભાઈ'], male: ['bhai', 'ભાઈ'], f: ['ben', 'બેન'], female: ['ben', 'બેન'] };
  // The first name with bhai/ben added where it belongs, otherwise as it is.
  // Any other gender, or none on record, is shown plain.
  function respectful(n, first) {
    const suffix = SUFFIX[String(n.gender || '').trim().toLowerCase()];
    if (!first || !suffix || n.unnamed || n.pet || !older.has(n.id)) return first;
    const name = String(first).trim(), last = latin(words(name).pop()).toLowerCase();
    if (!/^\p{L}[\p{L}\p{M}]+$/u.test(words(name).pop())) return first;   // an initial, "(Raman)", …
    if ((COMPLETE.test(last) && last !== 'amba') || WESTERN.has(latin(words(name)[0]).toLowerCase())) return first;
    const surname = latin(words(n.last_name).pop() || '').toLowerCase();
    if (surname && !SURNAMES.has(surname)) return first;
    return name + suffix[Translit.hasGu(name) ? 1 : 0];
  }

  // Everyone above the latest generations of their own family. Families that
  // aren't linked to each other are counted separately, so a young family on
  // its own isn't taken for an old one.
  function olderPeople(nodes, edges, rows) {
    const pets = new Set(nodes.filter(n => n.pet).map(n => n.id));
    const next = new Map(nodes.map(n => [n.id, []])), seen = new Set(), out = new Set();
    edges.forEach(e => {
      const s = e.source || e.from, t = e.target || e.to;
      if (next.has(s) && next.has(t)) { next.get(s).push(t); next.get(t).push(s); }
    });
    nodes.forEach(({ id }) => {
      if (seen.has(id)) return;
      const family = [id];
      seen.add(id);
      for (let i = 0; i < family.length; i++)
        next.get(family[i]).forEach(x => { if (!seen.has(x)) { seen.add(x); family.push(x); } });
      const latest = family.reduce((m, x) => pets.has(x) ? m : Math.max(m, rows[x]), 0);      // a pet isn't another generation
      family.forEach(x => { if (rows[x] <= latest - PLAIN_GENERATIONS) out.add(x); });
    });
    return out;
  }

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
    const parts = given.length > f + l ? [...given.slice(0, f), ...given.slice(-l)] : given;
    // bhai/ben goes on the first name here too, if the English name gets it
    const at = Math.min(f, parts.length) - 1;
    if (respectful(n, n.first_name) !== n.first_name) parts[at] = respectful(n, parts[at]);
    return parts.join(' ');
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
  let relatives = new Map();  // id → { parent: [], spouse: [], child: [] }

  function index(nodes, edges, rows) {
    older = rows ? olderPeople(nodes, edges, rows) : new Set();
    const byName = new Map(), byId = new Map(nodes.map(n => [n.id, n]));
    nodes.forEach(n => { const k = en(n).toLowerCase(); byName.set(k, [...(byName.get(k) || []), n]); });
    twins = new Map();
    byName.forEach(g => { if (g.length > 1) g.forEach(n => twins.set(n.id, g)); });
    relatives = new Map();
    const add = (id, kind, other) => {
      if (!twins.has(id) || !byId.has(other)) return;
      if (kind === 'child' && byId.get(other).pet) return;
      const r = relatives.get(id) || { parent: [], spouse: [], child: [] };
      if (!r[kind].includes(byId.get(other))) r[kind].push(byId.get(other));   // a link can be there both ways
      relatives.set(id, r);
    };
    edges.forEach(e => {
      const s = e.source || e.from, t = e.target || e.to;
      if (e.type === 'child_of')  { add(s, 'parent', t); add(t, 'child', s); }
      if (e.type === 'parent_of') { add(s, 'child', t);  add(t, 'parent', s); }
      if (e.type === 'spouse_of' && !e.previous) { add(s, 'spouse', t); add(t, 'spouse', s); }
    });
  }

  const year = n => n.dob_unknown ? '' : (String(n.dob || n.birth_year || '').match(/\b(1[6-9]\d{2}|20\d{2})\b/) || [''])[0];
  const petOf = who => SiteLang.t(`pet of ${who}`, `${who}નું પાલતુ`);
  const ofRelative = {
    parent: who => SiteLang.t(`child of ${who}`, `${who}નું સંતાન`),
    spouse: who => SiteLang.t(`married to ${who}`, `${who}ના જીવનસાથી`),
    child:  who => SiteLang.t(`parent of ${who}`, `${who}ના માતા/પિતા`),
  };
  const nameNow = n => SiteLang.t(en(n), gu(n));
  function notes(n, withRelatives) {
    const g = SiteLang.get() === 'gu', r = withRelatives && relatives.get(n.id), by = year(n);
    const village = String(n.village_origin || '').split(',')[0];
    return [
      by && (g ? `જન્મ ${Translit.digits(by)}` : `b. ${by}`),
      village && (g ? Translit.toGu(village) : village),
      ...['parent', 'spouse', 'child'].map(kind => r && r[kind].length && (n.pet ? petOf : ofRelative[kind])(nameNow(r[kind][0]))),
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

  // Parents first, then spouses, then children, as far as it takes to differ
  // from everyone else under this name
  function family(n) {
    const group = twins.get(n.id);
    if (!group) return '';
    const parts = p => ['parent', 'spouse', 'child'].map(kind => {
      const names = (relatives.get(p.id)?.[kind] || []).map(nameNow);
      return names.length ? (p.pet ? petOf : ofRelative[kind])(names.sort().join(SiteLang.t(' and ', ' અને '))) : '';
    });
    const mine = parts(n), others = group.filter(o => o !== n).map(parts), said = [];
    for (let i = 0; i < mine.length; i++) {
      if (mine[i]) said.push(mine[i]);
      if (said.length && others.every(o => o.slice(0, i + 1).filter(Boolean).join() !== said.join())) break;
    }
    return said.join(', ') || SiteLang.t('no parents recorded', 'માતા-પિતા નોંધાયેલાં નથી');
  }

  return { en, gu, nicknames: () => allHome, setNicknames, other, searchable, index, tag, family };
})();
if (typeof module !== 'undefined') module.exports = PersonName;
