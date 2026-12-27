/**
 * draft.js — keeps an unfinished main form on this device, and makes the
 * browser's (or phone's) Back button go back one step instead of leaving.
 * ─────────────────────────────────────────────────────────────
 * The draft stays in this browser only and is removed once everything has
 * been sent, when "Start again" is chosen, or after two weeks. Loaded after
 * session.js, which calls:
 *
 *   FormSteps.changed()   after showing another step
 *   Draft.save()          after changing the session
 *   Draft.clear()         when it has all been sent
 *   Draft.resumeFor(name) true if that person's draft was opened instead
 */
const Draft = (() => {
  const KEY = 'bft-form-draft', KEEP_DAYS = 14;
  const LISTS = { selfSiblingList: () => addSelfSibling(), siblingList: () => addSibling(), selfSpouseList: () => addSelfSpouse(), selfChildList: () => addSelfChild(),
                  spouseList: () => addSpouse(), childList: () => addChild() };
  let timer = null;

  const controls = () => document.querySelectorAll('main input[id], main select[id], main textarea[id]');

  function read() {
    try {
      const d = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (d && d.v === 1 && Date.now() - d.at < KEEP_DAYS * 864e5) return d;
      localStorage.removeItem(KEY);
    } catch (e) { /* storage blocked, or not ours */ }
    return null;
  }

  function saveNow() {
    clearTimeout(timer); timer = null;
    const step = FormSteps.current();
    // Nothing worth keeping yet on the first page; finished once it's sent
    if (!session.submitterName || ['phase-anchor', 'phase-success'].includes(step.phase)) return;
    const fields = {}, lists = {};
    controls().forEach(el => { const v = el.type === 'checkbox' ? el.checked : el.value; if (v) fields[el.id] = v; });
    Object.keys(LISTS).forEach(id => {
      lists[id] = collectDynRows(id);
    });
    const draft = { v: 1, at: Date.now(), step, session, relKey: selectedRelKey, fields, lists };
    try {
      localStorage.setItem(KEY, JSON.stringify(draft));
    } catch (e) {
      // Photos (~0.5 MB each) can fill the browser's ~5 MB storage: keep the
      // draft without them rather than not at all. Storage blocked: the form still works.
      try { localStorage.setItem(KEY, JSON.stringify(draft, (k, v) => (k === 'photo' ? null : v))); } catch (e2) { /* ignore */ }
    }
  }
  function save() { clearTimeout(timer); timer = setTimeout(saveNow, 300); }
  function clear() {
    clearTimeout(timer); timer = null;
    try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ }
    hideOffer();
  }

  function restore(d) {
    clearAllForms();
    Object.assign(session, d.session);
    setMode(session.mode);
    controls().forEach(el => { if (el.id in d.fields) { if (el.type === 'checkbox') el.checked = true; else el.value = d.fields[el.id]; } });
    [['sDobUnknown', 'sDobFields'], ['sDodUnknown', 'sDodFields'], ['dobUnknown', 'dobFields'], ['dodUnknown', 'dodFields']]
      .forEach(([box, part]) => toggleHide(part, document.getElementById(box).checked));
    refreshLivesIn();
    document.querySelectorAll('main .adopted-check input').forEach(showAdoptedHint);
    Object.entries(LISTS).forEach(([id, add]) => (d.lists[id] || []).forEach(saved => {
      add();
      const row = document.getElementById(id).lastElementChild;
      if (!Array.isArray(saved)) { fillDynRow(row, saved); return; }
      // A draft from before people could be chosen from the tree
      const [name, dob, ...rest] = saved, more = rest.find(x => typeof x === 'string'), adopted = rest.includes(true);
      fillDynRow(row, { name, dob, status: more, adopted });
    }));
    ['s', 'p'].forEach(prefix => NameGuField.set(prefix, d.fields[prefix + 'NameGu'] || ''));
    selectedRelKey = d.relKey;
    buildRelPickers();
    if (session.currentPerson) describePersonForm();
    if (selectedRelKey) describeSteps();
    LivedIn.refresh();
    TreePick.refresh();
    showQuickSave();
    applySelfCopy();
    refreshSessionUI();
    hideOffer();
    FormSteps.show(d.step.phase === 'phase-submitting' ? { phase: 'phase-session' } : d.step);
  }

  // ── "Carry on where you left off" on the first page ──
  function hideOffer() { document.getElementById('draftOffer').hidden = true; }
  function offer() {
    const d = read();
    if (!d) return;
    const n = d.session.people.length + (d.session.selfRecord ? 1 : 0), who = d.session.submitterName;
    L('draftOfferText',
      `${who} has an unfinished form on this device${n ? ` with ${n} ${n === 1 ? 'person' : 'people'} added` : ''}. It hasn’t been sent yet.`,
      `આ ડિવાઇસ પર ${who} નું અધૂરું ફોર્મ છે${n ? ` (${Translit.digits(n)} વ્યક્તિ ઉમેરેલી)` : ''}. તે હજુ મોકલ્યું નથી.`);
    document.getElementById('draftOffer').hidden = false;
    document.getElementById('draftResume').onclick = () => restore(d);
    document.getElementById('draftDiscard').onclick = clear;
  }
  function resumeFor(name) {
    const d = !document.getElementById('draftOffer').hidden && read();
    if (!d || d.session.submitterName.trim().toLowerCase() !== name.trim().toLowerCase()) return false;
    restore(d);
    return true;
  }

  window.addEventListener('DOMContentLoaded', () => {
    offer();
    document.querySelector('main').addEventListener('input', save);
    document.querySelector('main').addEventListener('change', save);
  });
  // Phones may close a page in the background without further warning
  window.addEventListener('pagehide', () => { if (timer) saveNow(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && timer) saveNow(); });

  return { save, clear, resumeFor };
})();

const FormSteps = (() => {
  // history.state = { trail: [step, …] }; the last one is the step on screen
  let trail = [], queued = false, ignorePop = false;
  const same = (a, b) => a.phase === b.phase && a.sub === b.sub;

  function current() {
    const phase = document.querySelector('.phase.active').id;
    const sub = document.querySelector(`#${phase} .sub.active`);
    return sub ? { phase, sub: +sub.id.split('-').pop() } : { phase };
  }

  function show(step) {
    if (step.sub && step.phase === 'phase-self') showSelfSub(step.sub);
    if (step.sub && step.phase === 'phase-person') showSubSection(step.sub);
    showPhase(step.phase);
  }

  // The button that was pressed is gone, so a keyboard or a screen reader
  // would start again from the top of the page. Carry on at the step's heading.
  function startAtTop() {
    const at = document.activeElement;
    if (at && at !== document.body && at.offsetParent) return;
    const phase = document.querySelector('.phase.active');
    const heading = phase.querySelector('.sub.active .sub-label') || phase.querySelector('.phase-title, h2, p');
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
  }

  // Several steps can change in one click, so look once they have settled
  function changed() {
    if (queued) return;
    queued = true;
    setTimeout(() => { queued = false; record(); }, 0);
  }

  function record() {
    if (ignorePop) { setTimeout(changed, 30); return; }
    const step = current();
    Draft.save();
    if (trail.length && !same(step, trail[trail.length - 1])) startAtTop();
    if (step.phase === 'phase-submitting' || same(step, trail[trail.length - 1])) return;
    // Returning to a step already behind us rewinds to it, so Back never
    // walks through the same pages twice.
    const back = trail.findLastIndex ? trail.findLastIndex(s => same(s, step)) : trail.map(s => same(s, step)).lastIndexOf(true);
    if (back >= 0) {
      const n = back - (trail.length - 1);
      trail = trail.slice(0, back + 1);
      ignorePop = true;
      history.go(n);
    } else {
      trail = [...trail, step];
      history.pushState({ trail }, '');
    }
  }

  window.addEventListener('popstate', e => {
    if (ignorePop) { ignorePop = false; return; }
    trail = (e.state && e.state.trail) || [{ phase: 'phase-anchor' }];
    let step = trail[trail.length - 1];
    const now = current().phase;
    if (now === 'phase-submitting') return;                                    // let it finish
    if (session.sent) step = { phase: 'phase-success' };                       // nothing left to go back to
    else if (step.phase !== 'phase-anchor' && !session.submitterName) step = { phase: 'phase-anchor' };
    else if (step.phase === 'phase-success' || (step.phase === 'phase-person' && !session.currentPerson)) step = { phase: 'phase-session' };
    if (now === 'phase-self' && step.phase === 'phase-session' && session.selfRecord) { session.selfRecord = collectSelfRecord(); refreshSessionUI(); }
    trail = [...trail.slice(0, -1), step];
    history.replaceState({ trail }, '');
    show(step);
  });

  window.addEventListener('DOMContentLoaded', () => {
    trail = [current()];
    history.replaceState({ trail }, '');
    history.scrollRestoration = 'manual';   // each step opens at its top, and so does a reload (the draft offer is there)
  });

  return { current, show, changed };
})();
