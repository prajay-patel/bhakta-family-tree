/**
 * session.js v5
 * Redesigned flow: anchor → YOUR details → add relatives
 * Mother/Father are first-class relation cards.
 * Draft saving fully fixed.
 */

// ── Language ──────────────────────────────────────────────────
// Language: shared with the tree page via js/lang.js (remembered on this device)
let currentLang = SiteLang.get();
function toggleLang() {
  SiteLang.toggle();
  currentLang = SiteLang.get();
}
window.addEventListener('DOMContentLoaded', () => SiteLang.init(document.getElementById('langToggle')));   // remembered language + toggle
// Labels put together from what was typed: write them again in the new language
SiteLang.onChange(() => {
  if (!session.submitterName) return;
  refreshSessionUI();
  if (selectedRelKey) { describeRelation(); describeSteps(); }
  if (document.getElementById('sub-5').classList.contains('active')) buildPersonSummary();
});

// ── Session state ─────────────────────────────────────────────
const session = {
  submitterName:  '',
  submitterEmail: '',
  mode:           'self',
  // Whose relatives are being added. key: their own entry on this form ('self' or
  // the _key of someone in people). id: them on the tree, when they were chosen there
  anchor:         { firstName: '', lastName: '', key: null, id: null },
  subject:        { firstName: '', lastName: '' },  // whose details the Step 1 form holds (you, or the person you're filling in for)
  selfRecord:     null,   // the submitter's own person record (may be null if skipped)
  people:         [],     // relatives added after self
  currentPerson:  null,
  sent:           false,  // everything has been received
};

let selectedRelKey  = null;
let spouseCount     = 0;
let childCount      = 0;
let selfSpouseCount = 0;
let selfChildCount  = 0;
let siblingCount    = 0;
let shiftSelected   = null;   // who was tapped under “Switch person”: { key, firstName, lastName }
let relGridVisible   = false;

// ── Phase management ──────────────────────────────────────────
function showPhase(id) {
  document.querySelectorAll('.phase').forEach(p => {
    p.hidden = true;
    p.classList.remove('active');
  });
  const el = document.getElementById(id);
  el.hidden = false;
  el.classList.add('active');
  refreshWhoBar(id);
  FormSteps.changed();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// ── Who's who: wording that depends on whose details are being entered ──
// Set text in both languages so the EN/ગુ toggle keeps working on JS-built copy.
function L(elOrId, en, gu) {
  const el = typeof elOrId === 'string' ? document.getElementById(elOrId) : elOrId;
  if (!el) return;
  el.setAttribute('data-en', en);
  el.setAttribute('data-gu', gu || en);
  el.textContent = SiteLang.t(en, gu);
}
function fullName(o)   { return [o.firstName, o.lastName].filter(Boolean).join(' '); }
function possessive(n) { return n ? (/s$/i.test(n) ? `${n}'` : `${n}'s`) : 'their'; }
function sameName(a, b) {
  return (a.firstName || '').trim().toLowerCase() === (b.firstName || '').trim().toLowerCase()
      && (a.lastName  || '').trim().toLowerCase() === (b.lastName  || '').trim().toLowerCase();
}
function submitterParts() {
  return { firstName: v('anchorFirst'), lastName: v('anchorLast') };
}
// Is the person relatives are currently added to the submitter themself?
function anchorIsMe() {
  return session.mode === 'self' && sameName(session.anchor, submitterParts());
}
function subjectIsMe() { return session.mode === 'self'; }

function refreshWhoBar(phaseId) {
  const bar = document.getElementById('whoBar');
  if (!bar) return;
  const show = ['phase-self', 'phase-session', 'phase-person', 'phase-shift'].includes(phaseId) && session.submitterName;
  bar.hidden = !show;
  if (!show) return;
  document.getElementById('whoSubmitter').textContent = session.submitterName;
  const anchorFull = fullName(session.anchor);
  L('whoAnchor', anchorIsMe() ? `${anchorFull} (you)` : anchorFull,
                 anchorIsMe() ? `${anchorFull} (તમે)` : anchorFull);
}

// ── Init ──────────────────────────────────────────────────────
window.addEventListener('DOMContentLoaded', () => {
  buildRelPickers();
  populateStubRelSelect();
  // Every village field (input[data-village]) gets the village picker
  if (typeof attachAllVillagePickers === 'function') attachAllVillagePickers();
  NameGuField.attach('sNameGuField', 's', ['sFirst', 'sMiddle', 'sLast']);
  NameGuField.attach('pNameGuField', 'p', ['pFirst', 'pMiddle', 'pLast']);
  attachPicks();
});

// Anyone already on the tree can be chosen instead of typed (js/treepick.js)
function attachPicks() {
  const $ = id => document.getElementById(id);
  const name = (prefix, more) => TreePick.attach({ first: $(`${prefix}First`), last: $(`${prefix}Last`), id: $(`${prefix}Pick`), ...more });
  name('anchor'); name('proxy'); name('shift');
  name('s', { gender: $('sGender'), about: true, after: $('sNameGuField') });
  name('p', { gender: $('pGender'), about: true, after: $('pNameGuField'), onChange: showQuickSave });
  for (const who of ['sFather', 'father']) TreePick.attachPart(who, 'm');
  for (const who of ['sMother', 'mother']) TreePick.attachPart(who, 'f');
  TreePick.attach({ first: $('pThrough'), id: $('pThroughPick') });
  $('pThrough').addEventListener('input', drawSteps);
}

function attachVillageHint(inputId) {
  const el = document.getElementById(inputId);
  if (!el || typeof attachVillageAutocomplete !== 'function') return;
  attachVillageAutocomplete(el);
}

// ── Phase 0: Anchor ───────────────────────────────────────────
function setMode(mode) {
  session.mode = mode;
  const ps = document.getElementById('pill-self'), pp = document.getElementById('pill-proxy');
  ps.classList.toggle('active',  mode === 'self');  ps.setAttribute('aria-pressed', mode === 'self');
  pp.classList.toggle('active', mode === 'proxy'); pp.setAttribute('aria-pressed', mode === 'proxy');
  document.getElementById('proxy-panel').hidden = mode !== 'proxy';
  if (mode === 'proxy') document.getElementById('proxyFirst')?.focus();
}

function startSession() {
  const first = v('anchorFirst'), last = v('anchorLast');
  let ok = true;
  if (!first) { err('anchorFirstErr', 'Required', 'જરૂરી છે'); document.getElementById('anchorFirst').classList.add('invalid'); ok=false; }
  if (!last)  { err('anchorLastErr', 'Required', 'જરૂરી છે');  document.getElementById('anchorLast').classList.add('invalid');  ok=false; }
  if (first) { clearErr('anchorFirstErr'); document.getElementById('anchorFirst').classList.remove('invalid'); }
  if (last)  { clearErr('anchorLastErr');  document.getElementById('anchorLast').classList.remove('invalid'); }
  // Filling in for someone else: we need to know who, or every relationship
  // would silently be recorded against the submitter instead.
  const pf = document.getElementById('proxyFirst');
  if (session.mode === 'proxy' && !v('proxyFirst')) {
    err('proxyFirstErr', 'Tell us who you are filling this in for', 'તમે કોના માટે ભરો છો તે જણાવો');
    pf.classList.add('invalid'); ok = false;
  } else { clearErr('proxyFirstErr'); pf?.classList.remove('invalid'); }
  if (!ok) return;

  // Same person with an unfinished form on this device: carry on with it
  if (Draft.resumeFor(`${first} ${last}`)) return;

  session.sent = false;
  session.submitterName  = `${first} ${last}`.trim();
  session.submitterEmail = v('anchorEmail');

  const prevSubject = { ...session.subject }, pick = v(session.mode === 'proxy' ? 'proxyPick' : 'anchorPick');
  if (session.mode === 'proxy') {
    session.anchor.firstName = v('proxyFirst');
    session.anchor.lastName  = v('proxyLast');
  } else {
    session.anchor.firstName = first;
    session.anchor.lastName  = last;
  }
  Object.assign(session.anchor, { key: 'self', id: pick || null });
  session.subject = { firstName: session.anchor.firstName, lastName: session.anchor.lastName };

  // Pre-fill the Step 1 name with the subject's name (and keep it in step if
  // the user goes back and changes who they're filling in for).
  const sf = document.getElementById('sFirst');
  const sl = document.getElementById('sLast');
  if (sf && (!sf.value || sf.value === prevSubject.firstName)) sf.value = session.subject.firstName;
  if (sl && (!sl.value || sl.value === prevSubject.lastName))  sl.value = session.subject.lastName;
  if (sameName({ firstName: sf.value, lastName: sl.value }, session.subject)) {
    document.getElementById('sPick').value = pick;
    const g = pick && G_((TreePick.person(pick) || {}).gender);
    if (g && !v('sGender')) document.getElementById('sGender').value = g === 'f' ? 'female' : 'male';
  }
  TreePick.refresh();

  applySelfCopy();
  showSelfSub(1);
  showPhase('phase-self');
}

// ── Phase 1: Self form ────────────────────────────────────────
const SELF_SUBS = 3;

// Step 1 is "your own details" or "<Name>'s details" depending on the mode.
function applySelfCopy() {
  const n  = session.subject.firstName;
  const nP = possessive(n);
  const me = subjectIsMe();
  L('selfTitle',     me ? 'Your own details' : `${nP} details`,
                     me ? 'તમારી વિગત'        : `${n} ની વિગત`);
  L('selfDesc',      me ? 'Fill in what you know about yourself. Everything is optional.'
                        : `Fill in what you know about ${n} — not about yourself. Everything is optional.`,
                     me ? 'તમારા વિશે જે ખ્યાલ હોય તે ભરો. બધું વૈકલ્પિક છે.'
                        : `${n} વિશે જે ખ્યાલ હોય તે ભરો — તમારા વિશે નહીં. બધું વૈકલ્પિક છે.`);
  L('selfSub1Label', me ? 'Your name & identity' : `${nP} name & identity`,
                     me ? 'નામ અને ઓળખ'           : `${n} નું નામ અને ઓળખ`);
  L('selfSub3Label', me ? 'Your immediate family' : `${nP} immediate family`,
                     me ? 'તમારું તાત્કાલિક કુટુંબ' : `${n} નું તાત્કાલિક કુટુંબ`);
  L('selfSub3Hint',  me ? 'Your parents, brothers and sisters, spouse(s) and children. Add what you know — you can add more relatives with full details on the next step.'
                        : `${nP} parents, brothers and sisters, spouse(s) and children (not yours). Add what you know — you can add more relatives with full details on the next step.`,
                     me ? 'તમારા માતા-પિતા, ભાઈ-બહેન, જીવનસાથી અને બાળકો. જે ખ્યાલ હોય તે ઉમેરો.'
                        : `${n} ના માતા-પિતા, ભાઈ-બહેન, જીવનસાથી અને બાળકો (તમારા નહીં). જે ખ્યાલ હોય તે ઉમેરો.`);
  L('skipSelfBtn',   me ? 'Skip my details — go straight to adding relatives'
                        : `Skip ${nP} details — go straight to adding relatives`,
                     me ? 'મારી વિગત છોડો — સીધા સ્વજન ઉમેરો'
                        : `${n} ની વિગત છોડો — સીધા સ્વજન ઉમેરો`);
  L(document.querySelector('#sGender option[value=""]'), me ? '— prefer not to say —' : '— unknown —', me ? '— કહેવું નથી —' : '— ખબર નથી —');
}

function showSelfSub(n) {
  document.querySelectorAll('#selfForm .sub').forEach(s => s.classList.remove('active'));
  const el = document.getElementById(`self-sub-${n}`);
  if (el) el.classList.add('active');
  const pct = (n / SELF_SUBS) * 100;
  const bar = document.getElementById('selfProgressFill');
  if (bar) bar.style.width = pct + '%';
  FormSteps.changed();
}

function nextSelfSub(n) { if (checkFields(`self-sub-${n}`)) showSelfSub(n + 1); }
function prevSelfSub(n) { showSelfSub(n - 1); }

function addSelfSpouse() {
  selfSpouseCount++;
  appendDynRow('selfSpouseList', `ssp-${selfSpouseCount}`, 'selfSpouseName', 'selfSpouseDOB');
}

function addSelfChild() {
  selfChildCount++;
  appendDynRow('selfChildList', `sch-${selfChildCount}`, 'selfChildName', 'selfChildDOB');
}

function addSelfSibling() {
  siblingCount++;
  appendDynRow('selfSiblingList', `ssb-${siblingCount}`, 'selfSiblingName', 'selfSiblingDOB');
}

function collectSelfRecord() {
  const spouses = collectDynRows('selfSpouseList'), children = collectDynRows('selfChildList');

  return {
    merge_target_node_id: v('sPick')       || null,   // already on the tree: this adds to their entry
    firstName:        v('sFirst')          || session.subject.firstName || null,
    alias:            v('sAlias')          || null,
    showAs:           !v('sAlias') ? null : document.getElementById('sShowAlias').checked ? 'nickname' : 'first name',   // the name on the tree
    middleName:       v('sMiddle')         || null,
    lastName:         v('sLast')           || session.subject.lastName  || null,
    maidenName:       v('sMaiden')         || null,
    nameGu:           NameGuField.get('s'),
    gotra:            v('sGotra')          || null,
    gender:           v('sGender')         || null,
    relationKey:      'self',
    customRelation:   'Self',
    relationBranch:   'direct',
    relationGeneration: 0,
    isSelf:           true,
    anchorFirstName:  session.subject.firstName,   // not session.anchor: “Switch person” may have moved it
    anchorLastName:   session.subject.lastName,
    dob:              document.getElementById('sDobUnknown')?.checked
                        ? null
                        : buildDate(v('sDobDay'), v('sDobMonth'), v('sDobYear')) || null,
    dobUnknown:       document.getElementById('sDobUnknown')?.checked || false,
    approxAge:        v('sApproxAge')      || null,
    birthPlace:       v('sBirthPlace')     || null,
    villageOrigin:    v('sVillageOrigin')  || null,
    countryEmigrated: v('sCountryEmigrated') || null,
    currentLocation:  v('sCurrentLocation') || null,
    dod:              document.getElementById('sDodUnknown')?.checked
                        ? null
                        : buildDate(v('sDodDay'), v('sDodMonth'), v('sDodYear')) || null,
    dodUnknown:       document.getElementById('sDodUnknown')?.checked || false,
    father: {
      id:        v('sFatherPick')   || null,   // chosen from the tree
      firstName: v('sFatherFirst')  || null,
      lastName:  v('sFatherLast')   || null,
      dob:       v('sFatherDOB')    || null,
      village:   v('sFatherVillage')|| null,
      adopted:   document.getElementById('sFatherAdopted').checked || null,
    },
    mother: {
      id:         v('sMotherPick')   || null,
      firstName:  v('sMotherFirst')  || null,
      lastName:   v('sMotherLast')   || null,
      maidenName: v('sMotherMaiden') || null,
      dob:        v('sMotherDOB')    || null,
      village:    v('sMotherVillage') || null,
      adopted:   document.getElementById('sMotherAdopted').checked || null,
    },
    siblings:        collectDynRows('selfSiblingList'),
    spouses,
    children,
    notes:           v('sNotes') || null,
    submitterName:   session.submitterName,
    submitterEmail:  session.submitterEmail,
    submittedAt:     new Date().toISOString(),
    isStub:          false,
  };
}

function saveSelfAndContinue() {
  if (!checkFields('self-sub-3')) return;
  session.selfRecord = collectSelfRecord();
  refreshSessionUI();
  showPhase('phase-session');
}

function skipSelfAndContinue() {
  session.selfRecord = null;
  refreshSessionUI();
  showPhase('phase-session');
}

// ── Phase 2: Session dashboard ────────────────────────────────
function refreshSessionUI() {
  const anchorFull = fullName(session.anchor);
  const a  = session.anchor.firstName;
  const me = anchorIsMe();
  L('sessionTitle', me ? 'Add your relatives' : `Adding relatives of ${anchorFull}`,
                    me ? 'તમારા સ્વજન ઉમેરો'   : `${anchorFull} ના સ્વજન ઉમેરો`);
  L('sessionDesc',
    me ? 'Each person you add is described by how they’re related to you. To add, say, your father’s siblings, use “Switch person”.'
       : `Each person you add is described by how they’re related to ${a} — not to you. To add relatives of someone else, use “Switch person”.`,
    me ? 'દરેક સ્વજન તમારી સાથેના સંબંધથી ઉમેરાય છે. બીજા કોઈના સ્વજન માટે “વ્યક્તિ બદલો” વાપરો.'
       : `દરેક સ્વજન ${a} સાથેના સંબંધથી ઉમેરાય છે — તમારી સાથે નહીં. બીજા કોઈના સ્વજન માટે “વ્યક્તિ બદલો” વાપરો.`);
  L('addPromptText',
    session.people.length === 0
      ? (me ? 'Who would you like to add first?' : `Who is a relative of ${a}?`)
      : (me ? 'Add another of your relatives'    : `Add another relative of ${a}`),
    session.people.length === 0
      ? (me ? 'પહેલા કોને ઉમેરશો?' : `${a} ના કયા સ્વજન?`)
      : (me ? 'બીજા સ્વજન ઉમેરો'   : `${a} ના બીજા સ્વજન ઉમેરો`));
  const stubA = document.getElementById('stubAnchorName');
  if (stubA) L(stubA, me ? 'you' : a, me ? 'તમે' : a);
  const sN = session.subject.firstName;
  L('editSelfBtn', subjectIsMe() ? '← Edit my details' : `← Edit ${possessive(sN)} details`,
                   subjectIsMe() ? '← મારી વિગત સુધારો' : `← ${sN} ની વિગત સુધારો`);

  const list = document.getElementById('addedList');
  list.innerHTML = '';

  // Build full list: selfRecord first, then people
  const allEntries = [];
  if (session.selfRecord) allEntries.push({ p: session.selfRecord, idx: 'self' });
  session.people.forEach((p, i) => allEntries.push({ p, idx: i }));

  if (allEntries.length > 0) {
    document.getElementById('addedTray').hidden = false;
    allEntries.forEach(({ p, idx }) => {
      const chip = document.createElement('div');
      chip.className = 'person-chip' + (p.isStub ? ' is-stub' : '');

      const nameEl = document.createElement('span');
      nameEl.className = 'chip-name';
      nameEl.textContent = displayName(p) || SiteLang.t('(name not known)', '(નામ ખબર નથી)');

      const relEl = document.createElement('span');
      relEl.className = 'chip-rel';
      relEl.textContent = chipRelLabel(p);

      const editBtn = document.createElement('button');
      editBtn.className = 'chip-edit';
      editBtn.type = 'button';
      editBtn.title = SiteLang.t('Edit', 'સુધારો');
      editBtn.setAttribute('aria-label', `${editBtn.title}: ${nameEl.textContent}`);
      editBtn.innerHTML = '✎';
      editBtn.onclick = () => {
        if (idx === 'self') { showSelfSub(1); showPhase('phase-self'); }
        else editPerson(idx);
      };

      chip.appendChild(nameEl);
      chip.appendChild(relEl);
      chip.appendChild(editBtn);
      list.appendChild(chip);
    });
  } else {
    document.getElementById('addedTray').hidden = true;
  }

  const total = (session.selfRecord ? 1 : 0) + session.people.length;
  const finBtn = document.getElementById('finishBtn');
  finBtn.disabled = total === 0;
  document.getElementById('submitCount').textContent = total > 0 ? `(${total})` : '';
  document.getElementById('sendError').hidden = true;
  Draft.save();
}

// The word for a relation in the language on screen
function relTerm(rel) { return SiteLang.t(rel.terms[0], rel.gujaratiTerm); }

// Relationship labels always say whose relative someone is, since the
// reference person can change mid-session ("Switch person").
function chipRelLabel(p) {
  const t = SiteLang.t;
  if (p.isSelf) return (subjectIsMe() ? t('you', 'તમે') : t('starting person', 'મૂળ વ્યક્તિ')) + (p.merge_target_node_id ? ` · ${t('already on the tree', 'વૃક્ષ પર છે')}` : '');
  const term = (p.relationKey && RELATION_MAP[p.relationKey]) ? relTerm(RELATION_MAP[p.relationKey])
             : (p.customRelation || t('relative', 'સ્વજન'));
  const relTo = { firstName: p.anchorFirstName, lastName: p.anchorLastName };
  const mine  = session.mode === 'self' && sameName(relTo, submitterParts());
  const label = mine ? t(`your ${term}`, `તમારા ${term}`) : t(`${possessive(p.anchorFirstName)} ${term}`, `${p.anchorFirstName} ના ${term}`);
  return p.isStub ? `${label} · ${t('details to come', 'વિગત બાકી')}` : p.merge_target_node_id ? `${label} · ${t('already on the tree', 'વૃક્ષ પર છે')}` : label;
}

// Some relatives are only known by a home name
function callName(p) { return p.firstName || p.alias || ''; }

function displayName(p) {
  return [callName(p), p.lastName].filter(Boolean).join(' ');
}

// Stub quick-add
function populateStubRelSelect() {
  const sel = document.getElementById('stubRelKey');
  if (!sel) return;
  RELATION_GROUPS.forEach(g => {
    const og = document.createElement('optgroup');
    og.dataset.enLabel = g.group;
    og.dataset.guLabel = g.groupGu;
    og.label = SiteLang.t(g.group, g.groupGu);
    g.relations.forEach(r => {
      const opt = document.createElement('option');
      opt.value = r.key;
      L(opt, r.heading ? `${r.heading} (${r.label})` : `${r.terms[0]} — ${r.label}`, `${r.gujaratiTerm} — ${r.labelGu}`);
      og.appendChild(opt);
    });
    sel.appendChild(og);
  });
}

function addStubPerson() {
  const name   = v('stubName');
  const relKey = document.getElementById('stubRelKey').value;
  const rel    = RELATION_MAP[relKey];
  session.people.push({
    firstName: name || null, lastName: null, isStub: true, isSelf: false,
    relationKey: relKey || null, customRelation: null,
    relationBranch: rel?.branch || null, relationGeneration: rel?.generation ?? null,
    gender: rel?.gender || null,
    anchorFirstName: session.anchor.firstName, anchorLastName: session.anchor.lastName,
    _key: newKey(), _anchor: { key: session.anchor.key, id: session.anchor.id },
    dob: null, dod: null, spouses: [], children: [], father: {}, mother: {},
    submitterName: session.submitterName, submitterEmail: session.submitterEmail,
    submittedAt: new Date().toISOString(),
  });
  document.getElementById('stubName').value = '';
  document.getElementById('stubRelKey').value = '';
  refreshSessionUI();
}

// Each relative's entry on this form, to tell which one another is related to.
// Names can't: two people on one form can share one
const newKey = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const entryOf = key => key === 'self' ? session.selfRecord : session.people.find(p => p._key && p._key === key) || null;

// What is sent about who a relative belongs to: someone on the tree, or another entry
function anchorSent({ key, id } = {}) {
  const entry = entryOf(key);
  if (entry && !entry.merge_target_node_id) return { anchorEntry: entry.submittedAt };
  return { anchorId: (entry && entry.merge_target_node_id) || id || null };
}

// ── Phase 3: Person form (relatives) ─────────────────────────
const SUB_TOTAL = 5;

function openPersonForm(editIndex = null) {
  selectedRelKey = null; spouseCount = 0; childCount = 0;
  clearPersonForm();
  session.currentPerson = editIndex !== null
    ? { ...session.people[editIndex], _editIndex: editIndex }
    : { _editIndex: null };
  if (editIndex !== null) prefillPersonForm(session.currentPerson);

  describePersonForm();

  buildRelPickers();
  if (selectedRelKey) { describeRelation(); describeSteps(); }
  attachVillageHint('villageOrigin');  // re-attach in case form was cleared
  showSubSection(1);
  showPhase('phase-person');
}

// Whose relative the open person is. Someone being edited keeps the reference
// person they were added with, even after “Switch person”.
function personAnchor() {
  const p = session.currentPerson;
  return p && p._editIndex !== null && p.anchorFirstName ? { firstName: p.anchorFirstName, lastName: p.anchorLastName, ...p._anchor } : session.anchor;
}

function describePersonForm() {
  const editing = session.currentPerson._editIndex !== null;
  const ref = personAnchor();
  const anchorFull = fullName(ref);
  const a  = ref.firstName;
  const me = session.mode === 'self' && sameName(ref, submitterParts());
  L('relAnchorName', me ? 'you' : anchorFull, me ? 'તમે' : anchorFull);
  L('relHint',
    me ? 'Pick what you call them.'
       : `Pick what ${a} would call them — e.g. ${possessive(a)} mother’s brother is “Mama”.`,
    me ? 'તમે તેમને શું કહો છો તે પસંદ કરો.'
       : `${a} તેમને શું કહે તે પસંદ કરો — દા.ત. ${a} ની માતાના ભાઈ “મામા”.`);
  L('personEyebrow',
    editing ? `Editing — ${displayName(session.currentPerson) || 'relative'}`
                       : (me ? 'New relative of yours' : `New relative of ${a}`),
    editing ? `સુધારો — ${displayName(session.currentPerson) || 'સ્વજન'}`
                       : (me ? 'તમારા નવા સ્વજન' : `${a} ના નવા સ્વજન`));
}

function editPerson(i) { openPersonForm(i); }
function cancelPersonForm() { session.currentPerson = null; refreshSessionUI(); showPhase('phase-session'); }

function clearPersonForm() {
  ['pPick','fatherPick','motherPick','pThrough','pThroughPick','pThroughAs','pFirst','pAlias','pMiddle','pLast','pMaiden','pGotra','pGender',
   'fatherFirst','fatherLast','fatherDOB','fatherVillage',
   'motherFirst','motherLast','motherMaiden','motherDOB','motherVillage',
   'dobDay','dobMonth','dobYear','approxAge','birthPlace','villageOrigin',
   'countryEmigrated','currentLocation','dodDay','dodMonth','dodYear','pNotes','customRelation'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = '';
  });
  ['dobUnknown','dodUnknown','pShowAlias'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.checked = false;
  });
  ['fatherAdopted', 'motherAdopted'].forEach(id => setAdopted(id, false));
  toggleHide('dobFields', false);
  toggleHide('dodFields', false);
  clearErr('pFirstErr');
  document.getElementById('inferredBox').hidden = true;
  document.getElementById('throughBox').hidden = true;
  markSelected(null);
  document.getElementById('siblingList').innerHTML = '';
  document.getElementById('spouseList').innerHTML = '';
  document.getElementById('childList').innerHTML  = '';
  ['villageOrigin', 'fatherVillage', 'motherVillage'].forEach(id => {
    const vh = document.getElementById(id + '-hint');
    if (vh) vh.hidden = true;
  });
  NameGuField.clear('p');
  refreshLivesIn();
  TreePick.refresh();
  showQuickSave();
}

function showSubSection(n) {
  document.querySelectorAll('#personForm .sub').forEach(s => s.classList.remove('active'));
  document.getElementById(`sub-${n}`).classList.add('active');
  document.getElementById('progressFill').style.width = `${(n / SUB_TOTAL) * 100}%`;
  if (n === 4) {
    // Make it explicit these are the relative's own parents/spouse/children.
    const f = v('pFirst') || v('pAlias');
    L('personFamLabel', f ? `${possessive(f)} immediate family` : 'Their immediate family',
                        f ? `${f} નું તાત્કાલિક કુટુંબ` : 'તેઓનું કુટુંબ');
    L('personFamHint',
      `${f ? possessive(f) : 'This person’s'} own parents, brothers and sisters, spouse(s) and children — not ${anchorIsMe() ? 'yours' : possessive(session.anchor.firstName)}. Add what you know; it helps connect branches. Home names are fine too.`,
      `${f || 'આ વ્યક્તિ'} ના પોતાના માતા-પિતા, ભાઈ-બહેન, જીવનસાથી અને બાળકો. ખ્યાલ હોય તે ઉમેરો. ઘરનું નામ પણ ચાલે.`);
  }
  if (n === SUB_TOTAL) buildPersonSummary();
  FormSteps.changed();
}

function nextSub(n) {
  if (!checkFields(`sub-${n}`)) return;
  if (n === 2 && !validateIdentity()) return;
  showSubSection(n + 1);
}
function prevSub(n) { showSubSection(n - 1); }

function validateIdentity() {
  const el = document.getElementById('pFirst');
  if (!v('pFirst') && !v('pAlias')) {
    el.classList.add('invalid');
    err('pFirstErr', 'Give a first name or a home name', 'નામ અથવા ઘરનું નામ લખો');
    el.focus();
    return false;
  }
  el.classList.remove('invalid');
  clearErr('pFirstErr');
  return true;
}

function toggleHide(containerId, hide) {
  const el = document.getElementById(containerId);
  if (el) el.hidden = hide;
}

// ── Relation picker ───────────────────────────────────────────
// Mother and Father added as top-level fast-path cards
const FAST_PATH_KEYS = ['baap','maa','dada','dadi','mama','masi','bhai','bhen'];

function buildRelPickers() {
  buildFastPath();
  buildFullGrid();
}

function buildFastPath() {
  const fp = document.getElementById('relFastPath');
  if (!fp) return;
  fp.innerHTML = '';

  // Mother and Father are special — not in RELATION_MAP, handled separately
  const mine = anchorIsMe() || !session.anchor.firstName;
  const who = mine ? 'Your' : possessive(session.anchor.firstName), whoGu = mine ? 'તમારા' : `${session.anchor.firstName} ના`;
  const PARENT_CARDS = [
    { key: 'baap', terms: ['Baap / Father'], gujaratiTerm: 'બાપ', label: `${who} father`, labelGu: `${whoGu} પિતા`, gender: 'm', branch: 'direct', generation: -1 },
    { key: 'maa',  terms: ['Maa / Mother'],  gujaratiTerm: 'માં',  label: `${who} mother`, labelGu: `${whoGu} માતા`, gender: 'f', branch: 'direct', generation: -1 },
  ];

  // Register parent cards in RELATION_MAP (refreshed each time: the label names the current person)
  PARENT_CARDS.forEach(r => { RELATION_MAP[r.key] = r; });

  [...PARENT_CARDS, ...FAST_PATH_KEYS
    .filter(k => !['baap','maa'].includes(k))
    .map(k => RELATION_MAP[k])
    .filter(Boolean)
  ].forEach(rel => fp.appendChild(makeRelCard(rel)));
}

function buildFullGrid() {
  const grid = document.getElementById('relGridFull');
  if (!grid) return;
  grid.innerHTML = '';
  RELATION_GROUPS.forEach(group => {
    const wrap = document.createElement('div');
    const head = document.createElement('div');
    head.className = 'rel-group-head';
    const title = document.createElement('span');
    L(title, group.group, group.groupGu);
    head.append(title);
    if (group.subtitle) {
      const sub = document.createElement('span');
      sub.className = 'rel-group-sub';
      if (group.subtitleGu) L(sub, group.subtitle, group.subtitleGu); else sub.textContent = group.subtitle;
      head.append(sub);
    }
    wrap.appendChild(head);
    const cards = document.createElement('div');
    cards.className = 'rel-group-cards';
    group.relations.forEach(rel => cards.appendChild(makeRelCard(rel)));
    wrap.appendChild(cards);
    grid.appendChild(wrap);
  });
}

function makeRelCard(rel) {
  const DOT = { maternal:'dot-m', paternal:'dot-p', inlaw:'dot-i', direct:'dot-d' };
  const card = document.createElement('button');
  card.type = 'button';
  card.className = 'rel-card' + (rel.key === selectedRelKey ? ' selected' : '');
  card.setAttribute('aria-pressed', rel.key === selectedRelKey);
  card.dataset.key = rel.key;
  card.innerHTML = `
    <span class="rc-term"><span class="branch-dot ${DOT[rel.branch]||'dot-d'}"></span><span class="rc-word"></span></span>
    <span class="rc-gu" lang="gu"></span>
    <span class="rc-gloss"></span>`;
  L(card.querySelector('.rc-word'), rel.heading || rel.terms[0], rel.gujaratiTerm);
  card.querySelector('.rc-gu').textContent = rel.gujaratiTerm;      // hidden in Gujarati, where it is the title
  L(card.querySelector('.rc-gloss'), rel.label, rel.labelGu);
  card.addEventListener('click', () => selectRelation(rel.key));
  return card;
}

function markSelected(key) {
  document.querySelectorAll('.rel-card').forEach(c => {
    c.classList.toggle('selected', c.dataset.key === key);
    c.setAttribute('aria-pressed', c.dataset.key === key);
  });
}

function describeRelation() {
  const rel = RELATION_MAP[selectedRelKey], t = SiteLang.t;
  const g   = rel.gender === 'f' ? t('Female', 'સ્ત્રી') : rel.gender === 'm' ? t('Male', 'પુરુષ') : t('Unknown gender', 'જાતિ ખબર નથી');
  const b   = { maternal: t('maternal side', 'માતાનો પક્ષ'), paternal: t('paternal side', 'પિતાનો પક્ષ'),
                inlaw: t('in-law side', 'સાસરી પક્ષ'), direct: t('direct family', 'નજીકનું કુટુંબ') }[rel.branch] || '';
  const gen = { '-2': t('grandparent', 'દાદા-દાદીની પેઢી'), '-1': t('parent generation', 'માતા-પિતાની પેઢી'), '0': t('same generation', 'સરખી પેઢી'),
                '1': t('child generation', 'બાળકોની પેઢી'), '2': t('grandchild generation', 'પૌત્રોની પેઢી') }[String(rel.generation)] || '';
  document.getElementById('inferredText').textContent = `${t('Inferred:', 'આનો અર્થ:')} ${g} · ${b} · ${gen}`;
  document.getElementById('inferredBox').hidden = false;
}

function selectRelation(key) {
  if (selectedRelKey === key) {
    selectedRelKey = null;
    markSelected(null);
    document.getElementById('inferredBox').hidden = true;
    describeSteps();
    return;
  }
  selectedRelKey = key;
  markSelected(key);
  const rel = RELATION_MAP[key];
  if (rel) {
    describeRelation();
    describeSteps(true);
    const gEl = document.getElementById('pGender');
    if (!gEl.value && rel.gender) gEl.value = rel.gender === 'f' ? 'female' : 'male';
  }
  document.getElementById('customRelation').value = '';
}

// ── The steps in between ──────────────────────────────────────
// "Asha → mother (Lata) → sister": what the tree will link. When it isn't known
// who the first step is, ask. Left empty, an unnamed box holds the place.
const inBetween = () => (RELATION_STEPS[selectedRelKey] || []).length > 1 && selectedRelKey !== 'bhai' && selectedRelKey !== 'bhen' ? RELATION_STEPS[selectedRelKey][0] : null;

// Everyone already known in that place: on this form, or on the tree
function knownBetween(step) {
  const ref = personAnchor(), entry = entryOf(ref.key), id = ref.id || (entry && entry.merge_target_node_id), found = [];
  const add = (name, pick) => { if (name && !found.some(x => x.name.toLowerCase() === name.toLowerCase() || pick && x.id === pick)) found.push({ name, id: pick || null }); };
  const said = keys => session.people.forEach(p => { if (keys.includes(p.relationKey) && ref.key && p._anchor && p._anchor.key === ref.key) add(displayName(p), p.merge_target_node_id); });
  const listed = items => (items || []).forEach(x => add(x.name, x.id));
  const onTree = (kind, g) => TreePick.relatives(id, kind).filter(n => !g || !G_(n.gender) || G_(n.gender) === g).forEach(n => add(TreePick.plainName(n), n.id));
  if (step === 'father' || step === 'mother') {
    const parent = entry && entry[step], g = step === 'father' ? 'm' : 'f';
    if (parent && parent.firstName) add(fullName(parent), parent.id);
    said([step === 'father' ? 'baap' : 'maa']);
    if (!found.length) onTree('parents', g);
    return found.slice(0, 1);
  }
  if (step === 'husband' || step === 'spouse') {
    listed(((entry && entry.spouses) || []).filter(s => !['divorced', 'unmarried'].includes(s.status)));
    onTree('spouses');
  } else if (step === 'child') {
    listed(entry && entry.children); said(['beta', 'beti', 'adopted_son', 'adopted_daughter']); onTree('children');
  } else {
    const g = step === 'sisterOrCousin' ? 'f' : 'm';
    listed(entry && entry.siblings); said([g === 'f' ? 'bhen' : 'bhai']); onTree('siblings', g);
  }
  return found;
}

// `fresh`: another relation was chosen, so who was typed for the last one doesn't count
function describeSteps(fresh = false) {
  const step = inBetween(), $ = id => document.getElementById(id);
  if (fresh) { ['pThrough', 'pThroughPick', 'pThroughAs'].forEach(id => { $(id).value = ''; }); TreePick.refresh(); }
  $('throughBox').hidden = !RELATION_STEPS[selectedRelKey];
  if ($('throughBox').hidden) return;
  const known = step ? knownBetween(step) : [], partner = /OrCousin$/.test(step || '');
  // One father, one mother, one husband: nothing to ask. Which child or which sister is always a question
  const sure = known.length === 1 && !partner && step !== 'child' && !v('pThrough');
  $('throughAsk').hidden = !step || sure;
  $('throughAsBox').hidden = !partner;
  if (!$('throughAsk').hidden) {
    const ref = personAnchor(), me = session.mode === 'self' && sameName(ref, submitterParts()), a = ref.firstName;
    const [en, gu] = STEP_WORDS[step], whose = me ? 'your' : possessive(a), whoseGu = me ? 'તમારા' : `${a} ના`;
    L('throughLabel', step === 'child' ? `Through which of ${whose} children?` : partner ? `Which ${en} of ${me ? 'yours' : whose} are they married to?` : `Who is ${whose} ${en}?`,
      step === 'child' ? `${whoseGu} કયા બાળક દ્વારા?` : partner ? `${whoseGu} કયા ${gu} સાથે લગ્ન થયાં છે?` : `${whoseGu} ${gu} કોણ છે?`);
    L('throughHint', partner ? 'Without a name they can’t be connected yet.' : 'Leave it empty if you don’t know. An unnamed box will hold the place on the tree.',
      partner ? 'નામ વગર હજુ જોડી શકાશે નહીં.' : 'ખબર ન હોય તો ખાલી રાખો. વૃક્ષ પર નામ વગરનું ખાનું તેમની જગ્યા રાખશે.');
    L('throughAsLabel', `How are they related to ${me ? 'you' : a}?`, `${me ? 'તમારી' : `${a} ની`} સાથે શું સંબંધ છે?`);
    $('throughKnown').replaceChildren(...known.map(x => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'through-name'; b.textContent = x.name;
      b.addEventListener('click', () => {
        $('pThrough').value = x.name; $('pThroughPick').value = x.id || '';
        if (partner) $('pThroughAs').value = 'sibling';
        TreePick.refresh(); drawSteps(); Draft.save();
      });
      return b;
    }));
  }
  drawSteps();
  if (!TreePick.person(personAnchor().id)) TreePick.load().then(({ nodes }) => { if (nodes.length && personAnchor().id && selectedRelKey) describeSteps(); });
}

function drawSteps() {
  const steps = RELATION_STEPS[selectedRelKey], t = SiteLang.t;
  if (!steps) return;
  const ref = personAnchor(), me = session.mode === 'self' && sameName(ref, submitterParts()), step = inBetween();
  const asked = !document.getElementById('throughAsk').hidden, name = asked ? v('pThrough') : step && (knownBetween(step)[0] || {}).name;
  const chain = [me ? t('You', 'તમે') : ref.firstName, ...steps.map((s, i) => t(...STEP_WORDS[s]) + (i === 0 && step && name ? ` (${name})` : ''))];
  document.getElementById('relSteps').textContent = `${t('On the tree:', 'વૃક્ષ પર:')} ${chain.join(' → ')}`;
}

function throughSent() {
  if (!inBetween() || document.getElementById('throughAsk').hidden || !v('pThrough')) return null;
  return { name: v('pThrough'), id: v('pThroughPick') || null, as: v('pThroughAs') || null };
}

// Someone chosen from the tree needs nothing more than the relationship
function showQuickSave() { document.getElementById('quickSave').hidden = !v('pPick'); }

function toggleRelGrid() {
  relGridVisible = !relGridVisible;
  document.getElementById('relGridFull').hidden = !relGridVisible;
  document.getElementById('showMoreBtn').setAttribute('aria-expanded', relGridVisible);
  if (relGridVisible) L('showMoreLabel', 'Show fewer ▴', 'ઓછા સંબંધ ▴');
  else                L('showMoreLabel', 'Show all relationships ▾', 'બધા સંબંધ ▾');
}

document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('customRelation')?.addEventListener('input', function() {
    if (this.value.trim()) {
      selectedRelKey = null;
      markSelected(null);
      document.getElementById('inferredBox').hidden = true;
      describeSteps();
    }
  });
});

// ── Dynamic rows ──────────────────────────────────────────────
function addSpouse() { spouseCount++; appendDynRow('spouseList', `sp-${spouseCount}`, 'spouseName', 'spouseDOB'); }
function addChild()  { childCount++;  appendDynRow('childList',  `ch-${childCount}`,  'childName', 'childDOB'); }

function addSibling() { siblingCount++; appendDynRow('siblingList', `sb-${siblingCount}`, 'siblingName', 'siblingDOB'); }

// ── Person summary ────────────────────────────────────────────
function buildPersonSummary() {
  const box = document.getElementById('personSummary'), t = SiteLang.t;
  box.innerHTML = '';
  const add = (en, gu, value) => {
    if (!value) return;
    const line = document.createElement('div'), label = document.createElement('strong');
    label.textContent = `${t(en, gu)}: `;
    line.append(label, value);
    box.append(line);
  };
  const listed = listId => collectDynRows(listId).filter(x => x.name).map(x => {
    const [, en, gu] = TOGETHER.find(([v]) => v && v !== 'married' && v === x.status) || [];
    const more = en ? { widowed: t('until one of them died', gu), divorced: t('divorced or separated', 'છૂટાછેડા કે અલગ'), unmarried: t('never married', 'લગ્ન નહોતાં થયાં') }[x.status]
      : x.shares === 'father' ? t('same father', 'પિતા એક') : x.shares === 'mother' ? t('same mother', 'માતા એક') : x.parent && t(`with ${x.parent}`, `${x.parent} સાથે`);
    const said = [x.adopted && t('adopted', 'દત્તક'), more].filter(Boolean).join(', ');
    return x.name + (said ? ` (${said})` : '');
  }).join(', ');
  const checked = id => document.getElementById(id).checked;
  const parent = (who, maiden) => {
    const name = [v(`${who}First`), v(`${who}Last`)].filter(Boolean).join(' ');
    if (!name) return '';
    return name + (maiden ? ` ${t('née', 'જન્મ અટક')} ${maiden}` : '') + (v(`${who}DOB`) ? ` (${t('b.', 'જન્મ')} ${v(`${who}DOB`)})` : '')
      + (v(`${who}Village`) ? `, ${t('from', 'ગામ')} ${v(`${who}Village`)}` : '')
      + (checked(`${who}Adopted`) ? t(', adoptive parent', ', દત્તક લેનાર') : '');
  };
  const born = buildDate(v('dobDay'), v('dobMonth'), v('dobYear'));

  add('Name', 'નામ', [v('pFirst') || v('pAlias'), v('pMiddle'), v('pLast')].filter(Boolean).join(' '));
  add('Also known as', 'ઘરનું નામ', v('pFirst') && v('pAlias') && v('pAlias') + (checked('pShowAlias') ? t(' (shown on the tree)', ' (વૃક્ષ પર દેખાશે)') : ''));
  add('Maiden name', 'જન્મ અટક', v('pMaiden'));
  add('Relationship', 'સંબંધ', selectedRelKey ? relTerm(RELATION_MAP[selectedRelKey]) : v('customRelation'));
  add('Through', 'કોના દ્વારા', throughSent()?.name);
  if (checked('dobUnknown')) add('Born', 'જન્મ', t('unknown', 'ખબર નથી'));
  else if (born) add('Born', 'જન્મ', born);
  else add('Approx age', 'આશરે ઉંમર', v('approxAge'));
  add('Died', 'અવસાન', checked('dodUnknown') ? t('date unknown', 'તારીખ ખબર નથી') : buildDate(v('dodDay'), v('dodMonth'), v('dodYear')));
  add('Village', 'ગામ', v('villageOrigin'));
  add('Emigrated to', 'સ્થળાંતર', document.getElementById('countryEmigrated').value && document.getElementById('countryEmigrated').selectedOptions[0].textContent);
  add('Lives in', 'હાલ રહે છે', v('currentLocation'));
  add('Gotra', 'ગોત્ર', v('pGotra'));
  add('Father', 'પિતા', parent('father'));
  add('Mother', 'માતા', parent('mother', v('motherMaiden')));
  add('Brothers and sisters', 'ભાઈ-બહેન', listed('siblingList'));
  add('Spouse(s)', 'જીવનસાથી', listed('spouseList'));
  add('Children', 'બાળકો', listed('childList'));
}

// ── Collect & save relative ───────────────────────────────────
function collectPerson() {
  const spouses = collectDynRows('spouseList'), children = collectDynRows('childList');
  const rel = RELATION_MAP[selectedRelKey], { key, id } = personAnchor(), was = session.currentPerson;
  return {
    _key: (was && was._key) || newKey(), _anchor: { key: key || null, id: id || null },
    merge_target_node_id: v('pPick')||null,   // already on the tree: this adds to their entry
    through:          throughSent(),          // who is in between: "Asha's mother is Lata"
    firstName:        v('pFirst')||null,  alias: v('pAlias')||null,
    showAs:           v('pAlias') && document.getElementById('pShowAlias').checked ? 'nickname' : null,   // the name on the tree
    middleName:       v('pMiddle')||null, lastName: v('pLast')||null,
    maidenName:       v('pMaiden')||null, gotra: v('pGotra')||null,
    nameGu:           NameGuField.get('p'),
    gender:           v('pGender')||null,
    relationKey:      selectedRelKey||null, customRelation: v('customRelation')||null,
    relationBranch:   rel?.branch||null,   relationGeneration: rel?.generation??null,
    isSelf:           false,
    anchorFirstName:  personAnchor().firstName, anchorLastName: personAnchor().lastName,
    dob:              document.getElementById('dobUnknown')?.checked ? null : buildDate(v('dobDay'),v('dobMonth'),v('dobYear'))||null,
    dobUnknown:       document.getElementById('dobUnknown')?.checked||false,
    approxAge:        v('approxAge')||null, birthPlace: v('birthPlace')||null,
    villageOrigin:    v('villageOrigin')||null, countryEmigrated: v('countryEmigrated')||null,
    currentLocation:  v('currentLocation')||null,
    dod:              document.getElementById('dodUnknown')?.checked ? null : buildDate(v('dodDay'),v('dodMonth'),v('dodYear'))||null,
    dodUnknown:       document.getElementById('dodUnknown')?.checked||false,
    father: { id: v('fatherPick')||null, firstName: v('fatherFirst')||null, lastName: v('fatherLast')||null, dob: v('fatherDOB')||null, village: v('fatherVillage')||null, adopted: document.getElementById('fatherAdopted').checked||null },
    mother: { id: v('motherPick')||null, firstName: v('motherFirst')||null, lastName: v('motherLast')||null, maidenName: v('motherMaiden')||null, dob: v('motherDOB')||null, village: v('motherVillage')||null, adopted: document.getElementById('motherAdopted').checked||null },
    siblings: collectDynRows('siblingList'), spouses, children, notes: v('pNotes')||null,
    submitterName:    session.submitterName, submitterEmail: session.submitterEmail,
    submittedAt:      new Date().toISOString(), isStub: false,
  };
}

function prefillPersonForm(p) {
  const set = (id, val) => { const el = document.getElementById(id); if (el && val != null) el.value = val; };
  set('pFirst', p.firstName); set('pAlias',  p.alias);   set('pMiddle', p.middleName);
  set('pLast',  p.lastName);  set('pMaiden', p.maidenName); set('pGotra', p.gotra);
  document.getElementById('pShowAlias').checked = p.showAs === 'nickname';
  NameGuField.set('p', p.nameGu || '');
  set('pGender', p.gender);   set('approxAge', p.approxAge);
  set('birthPlace', p.birthPlace); set('villageOrigin', p.villageOrigin);
  set('countryEmigrated', p.countryEmigrated); set('currentLocation', p.currentLocation); set('pNotes', p.notes);
  set('customRelation', p.customRelation);
  set('pPick', p.merge_target_node_id); set('fatherPick', p.father?.id); set('motherPick', p.mother?.id);
  set('pThrough', p.through?.name); set('pThroughPick', p.through?.id); set('pThroughAs', p.through?.as);
  set('fatherFirst',  p.father?.firstName); set('fatherLast',  p.father?.lastName);
  set('fatherDOB',    p.father?.dob);       set('fatherVillage', p.father?.village);
  set('motherFirst',  p.mother?.firstName); set('motherLast',  p.mother?.lastName);
  set('motherMaiden', p.mother?.maidenName); set('motherDOB', p.mother?.dob);
  set('motherVillage', p.mother?.village);
  setAdopted('fatherAdopted', p.father?.adopted); setAdopted('motherAdopted', p.mother?.adopted);
  if (p.dobUnknown) { document.getElementById('dobUnknown').checked = true; toggleHide('dobFields', true); }
  else if (p.dob) {
    const pts = p.dob.split('/');
    if (pts.length === 3) { set('dobDay', pts[0]); set('dobMonth', pts[1]); set('dobYear', pts[2]); }
    else if (pts.length === 2) { set('dobMonth', pts[0]); set('dobYear', pts[1]); }
    else set('dobYear', pts[0]);
  }
  if (p.dodUnknown) { document.getElementById('dodUnknown').checked = true; toggleHide('dodFields', true); }
  else if (p.dod) {
    const pts = p.dod.split('/');   // DD/MM/YYYY, MM/YYYY or YYYY
    set('dodYear', pts.pop()); set('dodMonth', pts.pop()); set('dodDay', pts.pop());
  }
  refreshLivesIn();
  if (p.relationKey) selectedRelKey = p.relationKey;
  p.siblings?.forEach(s => { addSibling(); fillDynRow(document.getElementById('siblingList').lastElementChild, s); });
  p.spouses?.forEach(s => { addSpouse(); fillDynRow(document.getElementById('spouseList').lastElementChild, s); });
  p.children?.forEach(c => { addChild(); fillDynRow(document.getElementById('childList').lastElementChild, c); });
  TreePick.refresh();
  showQuickSave();
}

function savePerson() {
  const p = collectPerson();
  const idx = session.currentPerson?._editIndex;
  if (idx !== null && idx !== undefined) session.people[idx] = p;
  else session.people.push(p);
  session.currentPerson = null;
}

function saveAndReturn() {
  if (!validateIdentity()) { showSubSection(2); return; }
  savePerson(); refreshSessionUI(); showPhase('phase-session');
}

function saveAndAnother() {
  if (!validateIdentity()) { showSubSection(2); return; }
  savePerson(); refreshSessionUI(); openPersonForm();
}

// ── Phase 4: Shift anchor ─────────────────────────────────────
function shiftAnchor() {
  shiftSelected = null;
  const list = document.getElementById('shiftList');
  list.innerHTML = '';
  const all = [];
  if (session.selfRecord) all.push({ p: session.selfRecord, idx: 'self' });
  session.people.forEach((p, i) => all.push({ p, idx: i }));
  all.forEach(({ p, idx }) => {
    const name = displayName(p); if (!name) return;
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'shift-card';
    card.innerHTML = '<span class="shift-card-name"></span><span class="shift-card-meta"></span>';
    card.firstChild.textContent = name;
    card.lastChild.textContent = chipRelLabel(p);
    card.addEventListener('click', () => {
      document.querySelectorAll('.shift-card').forEach(c => c.classList.remove('selected'));
      card.classList.add('selected');
      document.getElementById('shiftFirst').value = callName(p);
      document.getElementById('shiftLast').value  = p.lastName  || '';
      document.getElementById('shiftPick').value  = '';
      TreePick.refresh();
      shiftSelected = { key: idx === 'self' ? 'self' : p._key || null, firstName: callName(p), lastName: p.lastName || '' };
    });
    list.appendChild(card);
  });
  document.getElementById('shiftFirst').value = '';
  document.getElementById('shiftLast').value  = '';
  document.getElementById('shiftPick').value  = '';
  TreePick.refresh();
  const cur = anchorIsMe() ? 'you' : session.anchor.firstName;
  L('shiftDesc',
    `So far, relatives are being added in relation to ${cur}. Pick someone below (or type a name) and the next relatives you add will be described by how they’re related to that person — e.g. pick a father to add his brothers as “Bhai”.`,
    `અત્યાર સુધી સ્વજન ${cur === 'you' ? 'તમારા' : cur + ' ના'} સંબંધમાં ઉમેરાય છે. નીચેથી કોઈને પસંદ કરો — પછીના સ્વજન તેમના સંબંધમાં ઉમેરાશે.`);
  showPhase('phase-shift');
}

function confirmShift() {
  const first = v('shiftFirst'), last = v('shiftLast');
  if (!first) { document.getElementById('shiftFirst').focus(); return; }
  const id = v('shiftPick') || null;
  // Another name typed after tapping someone is somebody else
  const key = !id && shiftSelected && sameName(shiftSelected, { firstName: first, lastName: last }) ? shiftSelected.key : null;
  session.anchor = { firstName: first, lastName: last, key, id };
  refreshSessionUI();
  showPhase('phase-session');
}

// ── Submit ────────────────────────────────────────────────────
async function finishSession() {
  const allPeople = [];
  if (session.selfRecord) allPeople.push(session.selfRecord);
  allPeople.push(...session.people);
  if (!allPeople.length) return;

  // Anyone confirmed in an earlier try isn't sent again
  const waiting = allPeople.filter(p => !p._sent);
  L('submittingMsg', `Sending ${waiting.length} ${waiting.length === 1 ? 'entry' : 'entries'}…`, `${Translit.digits(waiting.length)} નોંધ મોકલી રહ્યા છીએ…`);
  showPhase('phase-submitting');

  try {
    for (const person of waiting) {
      const { _key, _anchor, _sent, ...entry } = person;
      await submitToSheets({ ...entry, ...(person.isSelf ? {} : anchorSent(_anchor)) });
      person._sent = true;
    }
  } catch (e) {
    console.warn('Not confirmed:', e.message);
    refreshSessionUI();
    showSendError(allPeople.filter(p => p._sent).length, allPeople.length);
    showPhase('phase-session');
    return;
  }
  session.sent = true;
  Draft.clear();
  L('successMsg', `${allPeople.length} ${allPeople.length === 1 ? 'entry' : 'entries'} recorded. Thank you! These changes will be applied after the next update.`, `${Translit.digits(allPeople.length)} નોંધ મળી ગઈ. આભાર! આ ફેરફારો આગામી અપડેટ પછી લાગુ થશે.`);
  showPhase('phase-success');
}

function showSendError(done, total) {
  const d = Translit.digits;
  L('sendError',
    `${done ? `${done} of ${total} entries were received, but we couldn’t confirm the rest.` : 'We couldn’t confirm that your entries were received.'} `
      + 'Nothing is lost: they are kept on this device. Check your internet connection and press “Submit all” again. Sending twice does no harm.',
    `${done ? `${d(total)} માંથી ${d(done)} નોંધ મળી ગઈ, પણ બાકીની મળી કે નહીં તેની ખાતરી થઈ નથી.` : 'તમારી નોંધ મળી કે નહીં તેની ખાતરી થઈ નથી.'} `
      + 'કંઈ ગુમાયું નથી: બધું આ ડિવાઇસ પર સચવાયેલું છે. ઇન્ટરનેટ તપાસો અને ફરી “સબમિટ” દબાવો. બે વાર મોકલવાથી વાંધો નથી.');
  document.getElementById('sendError').hidden = false;
}

// Empty every box, so the next person on this device starts from nothing
function clearAllForms() {
  document.querySelectorAll('main form').forEach(f => f.reset());
  document.querySelectorAll('main input[id], main textarea[id]').forEach(el => { if (el.type === 'checkbox') el.checked = false; else el.value = ''; });
  document.querySelectorAll('main .village-hint').forEach(el => { el.hidden = true; });
  document.querySelectorAll('main .invalid').forEach(el => el.classList.remove('invalid'));
  document.querySelectorAll('main .field-error').forEach(el => L(el, '', ''));
  ['selfSiblingList', 'selfSpouseList', 'selfChildList'].forEach(id => { document.getElementById(id).innerHTML = ''; });
  ['sDobFields', 'sDodFields'].forEach(id => toggleHide(id, false));
  ['sFatherAdopted', 'sMotherAdopted'].forEach(id => setAdopted(id, false));
  selectedRelKey = null;
  clearPersonForm();
  NameGuField.clear('s');
}

function startOver() {
  Draft.clear();
  clearAllForms();
  Object.assign(session, {
    submitterName: '', submitterEmail: '', selfRecord: null, people: [], currentPerson: null, sent: false,
    anchor: { firstName: '', lastName: '', key: null, id: null }, subject: { firstName: '', lastName: '' },
  });
  setMode('self');
  showSelfSub(1);
  showPhase('phase-anchor');
}

// ── Helpers ───────────────────────────────────────────────────
function v(id)           { return (document.getElementById(id)?.value || '').trim(); }
function err(id, en, gu) { L(id, en, gu); }
function clearErr(id)    { err(id, '', ''); }
