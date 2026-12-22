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
// Year fields: allow up to this year (they were capped at 2025)
window.addEventListener('DOMContentLoaded', () => document.querySelectorAll('input[type=number][max="2025"]').forEach(el => { el.max = String(new Date().getFullYear()); }));

// ── Session state ─────────────────────────────────────────────
const session = {
  submitterName:  '',
  submitterEmail: '',
  mode:           'self',
  anchor:         { firstName: '', lastName: '', nodeHint: null },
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
let shiftSelectedIdx = null;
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
  PhotoField.attach('sPhotoField', 's');
  PhotoField.attach('pPhotoField', 'p');
  NameGuField.attach('sNameGuField', 's', ['sFirst', 'sMiddle', 'sLast']);
  NameGuField.attach('pNameGuField', 'p', ['pFirst', 'pMiddle', 'pLast']);
});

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
  if (!first) { err('anchorFirstErr','Required'); document.getElementById('anchorFirst').classList.add('invalid'); ok=false; }
  if (!last)  { err('anchorLastErr','Required');  document.getElementById('anchorLast').classList.add('invalid');  ok=false; }
  if (first) { clearErr('anchorFirstErr'); document.getElementById('anchorFirst').classList.remove('invalid'); }
  if (last)  { clearErr('anchorLastErr');  document.getElementById('anchorLast').classList.remove('invalid'); }
  // Filling in for someone else: we need to know who, or every relationship
  // would silently be recorded against the submitter instead.
  const pf = document.getElementById('proxyFirst');
  if (session.mode === 'proxy' && !v('proxyFirst')) {
    err('proxyFirstErr', SiteLang.t('Tell us who you are filling this in for', 'તમે કોના માટે ભરો છો તે જણાવો'));
    pf.classList.add('invalid'); ok = false;
  } else { clearErr('proxyFirstErr'); pf?.classList.remove('invalid'); }
  if (!ok) return;

  // Same person with an unfinished form on this device: carry on with it
  if (Draft.resumeFor(`${first} ${last}`)) return;

  session.sent = false;
  session.submitterName  = `${first} ${last}`.trim();
  session.submitterEmail = v('anchorEmail');

  const prevSubject = { ...session.subject };
  if (session.mode === 'proxy') {
    session.anchor.firstName = v('proxyFirst');
    session.anchor.lastName  = v('proxyLast');
  } else {
    session.anchor.firstName = first;
    session.anchor.lastName  = last;
  }
  session.subject = { firstName: session.anchor.firstName, lastName: session.anchor.lastName };

  // Pre-fill the Step 1 name with the subject's name (and keep it in step if
  // the user goes back and changes who they're filling in for).
  const sf = document.getElementById('sFirst');
  const sl = document.getElementById('sLast');
  if (sf && (!sf.value || sf.value === prevSubject.firstName)) sf.value = session.subject.firstName;
  if (sl && (!sl.value || sl.value === prevSubject.lastName))  sl.value = session.subject.lastName;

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
  L('selfSub3Hint',  me ? 'Your parents, spouse(s) and children. Add what you know — you can add more relatives with full details on the next step.'
                        : `${nP} parents, spouse(s) and children (not yours). Add what you know — you can add more relatives with full details on the next step.`,
                     me ? 'તમારા માતા-પિતા, જીવનસાથી અને બાળકો. જે ખ્યાલ હોય તે ઉમેરો.'
                        : `${n} ના માતા-પિતા, જીવનસાથી અને બાળકો (તમારા નહીં). જે ખ્યાલ હોય તે ઉમેરો.`);
  L('skipSelfBtn',   me ? 'Skip my details — go straight to adding relatives'
                        : `Skip ${nP} details — go straight to adding relatives`,
                     me ? 'મારી વિગત છોડો — સીધા સ્વજન ઉમેરો'
                        : `${n} ની વિગત છોડો — સીધા સ્વજન ઉમેરો`);
  const g = document.querySelector('#sGender option[value=""]');
  if (g) g.textContent = me ? '— prefer not to say —' : '— unknown —';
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

function nextSelfSub(n) { showSelfSub(n + 1); }
function prevSelfSub(n) { showSelfSub(n - 1); }

function addSelfSpouse() {
  selfSpouseCount++;
  appendDynRow('selfSpouseList', `ssp-${selfSpouseCount}`, 'Spouse name', 'selfSpouseName', 'selfSpouseDOB');
}

function addSelfChild() {
  selfChildCount++;
  appendDynRow('selfChildList', `sch-${selfChildCount}`, "Child's name", 'selfChildName', 'selfChildDOB');
}

function collectSelfRecord() {
  const spouses = Array.from(document.querySelectorAll('[name="selfSpouseName[]"]'))
    .map((el, i) => ({
      name: el.value.trim() || null,
      dob:  document.querySelectorAll('[name="selfSpouseDOB[]"]')[i]?.value.trim() || null,
    })).filter(s => s.name || s.dob);

  const children = Array.from(document.querySelectorAll('[name="selfChildName[]"]'))
    .map((el, i) => ({
      name: el.value.trim() || null,
      dob:  document.querySelectorAll('[name="selfChildDOB[]"]')[i]?.value.trim() || null,
    })).filter(c => c.name || c.dob);

  return {
    firstName:        v('sFirst')          || session.subject.firstName || null,
    alias:            v('sAlias')          || null,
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
    photo:            PhotoField.get('s'),
    dod:              document.getElementById('sDodUnknown')?.checked
                        ? null
                        : buildDate(v('sDodDay'), v('sDodMonth'), v('sDodYear')) || null,
    dodUnknown:       document.getElementById('sDodUnknown')?.checked || false,
    father: {
      firstName: v('sFatherFirst')  || null,
      lastName:  v('sFatherLast')   || null,
      dob:       v('sFatherDOB')    || null,
      village:   v('sFatherVillage')|| null,
    },
    mother: {
      firstName:  v('sMotherFirst')  || null,
      lastName:   v('sMotherLast')   || null,
      maidenName: v('sMotherMaiden') || null,
      dob:        v('sMotherDOB')    || null,
      village:    v('sMotherVillage') || null,
    },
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
  if (PhotoField.check('s')) { showSelfSub(1); return; }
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
      nameEl.textContent = displayName(p) || (p.isStub ? '[Stub]' : '(unnamed)');

      const relEl = document.createElement('span');
      relEl.className = 'chip-rel';
      relEl.textContent = chipRelLabel(p);

      const editBtn = document.createElement('button');
      editBtn.className = 'chip-edit';
      editBtn.title = 'Edit';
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

// Relationship labels always say whose relative someone is, since the
// reference person can change mid-session ("Switch person").
function chipRelLabel(p) {
  if (p.isSelf) return subjectIsMe() ? 'you' : 'starting person';
  const term = (p.relationKey && RELATION_MAP[p.relationKey]) ? RELATION_MAP[p.relationKey].terms[0]
             : (p.customRelation || (p.isStub ? 'placeholder' : 'relative'));
  const relTo = { firstName: p.anchorFirstName, lastName: p.anchorLastName };
  const mine  = session.mode === 'self' && sameName(relTo, submitterParts());
  const label = mine ? `your ${term}` : `${possessive(p.anchorFirstName)} ${term}`;
  return p.isStub ? `${label} · placeholder` : label;
}

function displayName(p) {
  return [p.firstName, p.lastName].filter(Boolean).join(' ');
}

// Stub quick-add
function populateStubRelSelect() {
  const sel = document.getElementById('stubRelKey');
  if (!sel) return;
  RELATION_GROUPS.forEach(g => {
    const og = document.createElement('optgroup');
    og.label = g.group;
    g.relations.forEach(r => {
      const opt = document.createElement('option');
      opt.value = r.key;
      opt.textContent = r.heading ? `${r.heading} (${r.label})` : `${r.terms[0]} — ${r.label}`;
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
    dob: null, dod: null, spouses: [], children: [], father: {}, mother: {},
    submitterName: session.submitterName, submitterEmail: session.submitterEmail,
    submittedAt: new Date().toISOString(),
  });
  document.getElementById('stubName').value = '';
  document.getElementById('stubRelKey').value = '';
  refreshSessionUI();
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
  attachVillageHint('villageOrigin');  // re-attach in case form was cleared
  showSubSection(1);
  showPhase('phase-person');
}

// Whose relative the open person is. Someone being edited keeps the reference
// person they were added with, even after “Switch person”.
function personAnchor() {
  const p = session.currentPerson;
  return p && p._editIndex !== null && p.anchorFirstName ? { firstName: p.anchorFirstName, lastName: p.anchorLastName } : session.anchor;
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
  document.getElementById('personTitle').textContent = 'About this person';
}

function editPerson(i) { openPersonForm(i); }
function cancelPersonForm() { session.currentPerson = null; refreshSessionUI(); showPhase('phase-session'); }

function clearPersonForm() {
  ['pFirst','pAlias','pMiddle','pLast','pMaiden','pGotra','pGender',
   'fatherFirst','fatherLast','fatherDOB','fatherVillage',
   'motherFirst','motherLast','motherMaiden','motherDOB','motherVillage',
   'dobDay','dobMonth','dobYear','approxAge','birthPlace','villageOrigin',
   'countryEmigrated','currentLocation','dodDay','dodMonth','dodYear','pNotes','customRelation'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = '';
  });
  ['dobUnknown','dodUnknown'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.checked = false;
  });
  toggleHide('dobFields', false);
  toggleHide('dodFields', false);
  document.getElementById('pFirstErr').textContent = '';
  document.getElementById('inferredBox').hidden = true;
  document.querySelectorAll('.rel-card').forEach(c => c.classList.remove('selected'));
  document.getElementById('spouseList').innerHTML = '';
  document.getElementById('childList').innerHTML  = '';
  ['villageOrigin', 'fatherVillage', 'motherVillage'].forEach(id => {
    const vh = document.getElementById(id + '-hint');
    if (vh) vh.hidden = true;
  });
  PhotoField.clear('p');
  NameGuField.clear('p');
}

function showSubSection(n) {
  document.querySelectorAll('#personForm .sub').forEach(s => s.classList.remove('active'));
  document.getElementById(`sub-${n}`).classList.add('active');
  document.getElementById('progressFill').style.width = `${(n / SUB_TOTAL) * 100}%`;
  if (n === 4) {
    // Make it explicit these are the relative's own parents/spouse/children.
    const f = v('pFirst');
    L('personFamLabel', f ? `${possessive(f)} immediate family` : 'Their immediate family',
                        f ? `${f} નું તાત્કાલિક કુટુંબ` : 'તેઓનું કુટુંબ');
    L('personFamHint',
      `${f ? possessive(f) : 'This person’s'} own parents, spouse(s) and children — not ${anchorIsMe() ? 'yours' : possessive(session.anchor.firstName)}. Add what you know; it helps connect branches.`,
      `${f || 'આ વ્યક્તિ'} ના પોતાના માતા-પિતા, જીવનસાથી અને બાળકો. ખ્યાલ હોય તે ઉમેરો.`);
  }
  if (n === SUB_TOTAL) buildPersonSummary();
  FormSteps.changed();
}

function nextSub(n) {
  if (n === 2 && !validateIdentity()) return;
  showSubSection(n + 1);
}
function prevSub(n) { showSubSection(n - 1); }

function validateIdentity() {
  const el = document.getElementById('pFirst');
  if (!el.value.trim()) {
    el.classList.add('invalid');
    document.getElementById('pFirstErr').textContent = 'First name is required';
    return false;
  }
  el.classList.remove('invalid');
  document.getElementById('pFirstErr').textContent = '';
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
  const who = anchorIsMe() || !session.anchor.firstName ? 'Your' : possessive(session.anchor.firstName);
  const PARENT_CARDS = [
    { key: 'baap', terms: ['Baap / Father'], gujaratiTerm: 'બાપ', label: `${who} father`, gender: 'm', branch: 'direct', generation: -1 },
    { key: 'maa',  terms: ['Maa / Mother'],  gujaratiTerm: 'માં',  label: `${who} mother`, gender: 'f', branch: 'direct', generation: -1 },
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
  const DOT = { maternal:'dot-m', paternal:'dot-p', inlaw:'dot-i', direct:'dot-d' };
  RELATION_GROUPS.forEach(group => {
    const wrap = document.createElement('div');
    const head = document.createElement('div');
    head.className = 'rel-group-head';
    head.innerHTML = group.group + (group.subtitle ? `<span class="rel-group-sub">${group.subtitle}</span>` : '');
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
  const card = document.createElement('div');
  card.className = 'rel-card' + (rel.key === selectedRelKey ? ' selected' : '');
  card.dataset.key = rel.key;
  card.innerHTML = `
    <div class="rc-term"><span class="branch-dot ${DOT[rel.branch]||'dot-d'}"></span>${rel.heading || rel.terms[0]}</div>
    ${rel.gujaratiTerm ? `<div class="rc-gu">${rel.gujaratiTerm}</div>` : ''}
    <div class="rc-gloss">${rel.label}</div>`;
  card.addEventListener('click', () => selectRelation(rel.key));
  return card;
}

function selectRelation(key) {
  if (selectedRelKey === key) {
    selectedRelKey = null;
    document.querySelectorAll('.rel-card').forEach(c => c.classList.remove('selected'));
    document.getElementById('inferredBox').hidden = true;
    return;
  }
  selectedRelKey = key;
  document.querySelectorAll('.rel-card').forEach(c =>
    c.classList.toggle('selected', c.dataset.key === key));
  const rel = RELATION_MAP[key];
  if (rel) {
    const g   = rel.gender === 'f' ? 'Female' : rel.gender === 'm' ? 'Male' : 'Unknown gender';
    const b   = { maternal:'maternal side', paternal:'paternal side', inlaw:'in-law side', direct:'direct family' }[rel.branch] || '';
    const gen = { '-2':'grandparent','-1':'parent generation','0':'same generation','1':'child generation','2':'grandchild generation' }[String(rel.generation)] || '';
    document.getElementById('inferredText').textContent = `Inferred: ${g} · ${b} · ${gen}`;
    document.getElementById('inferredBox').hidden = false;
    const gEl = document.getElementById('pGender');
    if (!gEl.value && rel.gender) gEl.value = rel.gender === 'f' ? 'female' : 'male';
  }
  document.getElementById('customRelation').value = '';
}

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
      document.querySelectorAll('.rel-card').forEach(c => c.classList.remove('selected'));
      document.getElementById('inferredBox').hidden = true;
    }
  });
});

// ── Dynamic rows ──────────────────────────────────────────────
function addSpouse() { spouseCount++; appendDynRow('spouseList', `sp-${spouseCount}`, 'Spouse name', 'spouseName', 'spouseDOB'); }
function addChild()  { childCount++;  appendDynRow('childList',  `ch-${childCount}`,  "Child's name", 'childName', 'childDOB'); }

function appendDynRow(listId, rowId, placeholder, nameField, dobField) {
  const row = document.createElement('div');
  row.className = 'dyn-row'; row.id = rowId;
  row.innerHTML = `
    <div class="field-group"><label>Full name</label>
      <input type="text" name="${nameField}[]" placeholder="${placeholder}"/></div>
    <div class="field-group"><label>Birth year</label>
      <input type="number" name="${dobField}[]" min="1800" max="${new Date().getFullYear()}" placeholder="YYYY"/></div>
    <button type="button" class="btn-remove-rel"
      onclick="document.getElementById('${rowId}').remove()" aria-label="Remove">✕</button>`;
  document.getElementById(listId).appendChild(row);
}

// ── Person summary ────────────────────────────────────────────
function buildPersonSummary() {
  const lines = [];
  const fn = v('pFirst'), ln = v('pLast');
  const name = [fn, ln].filter(Boolean).join(' ');
  if (name)                 lines.push(`<strong>Name:</strong> ${name}`);
  if (v('pAlias'))          lines.push(`<strong>Also known as:</strong> ${v('pAlias')}`);
  const rel = selectedRelKey ? (RELATION_MAP[selectedRelKey]?.terms[0] || selectedRelKey) : v('customRelation');
  if (rel)                  lines.push(`<strong>Relationship:</strong> ${rel}`);
  const dob = buildDate(v('dobDay'), v('dobMonth'), v('dobYear'));
  if (document.getElementById('dobUnknown')?.checked) lines.push(`<strong>Born:</strong> unknown`);
  else if (dob)             lines.push(`<strong>Born:</strong> ${dob}`);
  else if (v('approxAge'))  lines.push(`<strong>Approx age:</strong> ${v('approxAge')}`);
  if (v('villageOrigin'))   lines.push(`<strong>Village:</strong> ${v('villageOrigin')}`);
  if (v('countryEmigrated'))lines.push(`<strong>Emigrated to:</strong> ${v('countryEmigrated')}`);
  if (v('currentLocation')) lines.push(`<strong>Lives in:</strong> ${v('currentLocation')}`);
  if (PhotoField.get('p'))  lines.push(`<strong>Photo:</strong> attached${PhotoField.get('p').consent ? '' : ' (tick the permission box)'}`);
  if (v('pGotra'))          lines.push(`<strong>Gotra:</strong> ${v('pGotra')}`);
  if (document.getElementById('dodUnknown')?.checked) lines.push(`<strong>Deceased:</strong> date unknown`);
  const fName = [v('fatherFirst'), v('fatherLast')].filter(Boolean).join(' ');
  const mName = [v('motherFirst'), v('motherLast')].filter(Boolean).join(' ');
  if (fName) lines.push(`<strong>Father:</strong> ${fName}${v('fatherDOB') ? ' (b. '+v('fatherDOB')+')' : ''}${v('fatherVillage') ? ', from '+v('fatherVillage') : ''}`);
  if (mName) lines.push(`<strong>Mother:</strong> ${mName}${v('motherMaiden') ? ' née '+v('motherMaiden') : ''}${v('motherDOB') ? ' (b. '+v('motherDOB')+')' : ''}${v('motherVillage') ? ', from '+v('motherVillage') : ''}`);
  const spouseNames = Array.from(document.querySelectorAll('[name="spouseName[]"]')).map(el => el.value.trim()).filter(Boolean);
  if (spouseNames.length)   lines.push(`<strong>Spouse(s):</strong> ${spouseNames.join(', ')}`);
  const childNames  = Array.from(document.querySelectorAll('[name="childName[]"]')).map(el => el.value.trim()).filter(Boolean);
  if (childNames.length)    lines.push(`<strong>Children:</strong> ${childNames.join(', ')}`);
  document.getElementById('personSummary').innerHTML = lines.join('<br>');
}

function buildDate(day, month, year) {
  if (!year) return '';
  if (month && day) return `${String(day).padStart(2,'0')}/${month}/${year}`;
  if (month) return `${month}/${year}`;
  return year;
}

// ── Collect & save relative ───────────────────────────────────
function collectPerson() {
  const spouses  = Array.from(document.querySelectorAll('[name="spouseName[]"]'))
    .map((el, i) => ({ name: el.value.trim()||null, dob: document.querySelectorAll('[name="spouseDOB[]"]')[i]?.value.trim()||null }))
    .filter(s => s.name || s.dob);
  const children = Array.from(document.querySelectorAll('[name="childName[]"]'))
    .map((el, i) => ({ name: el.value.trim()||null, dob: document.querySelectorAll('[name="childDOB[]"]')[i]?.value.trim()||null }))
    .filter(c => c.name || c.dob);
  const rel = RELATION_MAP[selectedRelKey];
  return {
    firstName:        v('pFirst')||null,  alias: v('pAlias')||null,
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
    photo:            PhotoField.get('p'),
    dod:              document.getElementById('dodUnknown')?.checked ? null : buildDate(v('dodDay'),v('dodMonth'),v('dodYear'))||null,
    dodUnknown:       document.getElementById('dodUnknown')?.checked||false,
    father: { firstName: v('fatherFirst')||null, lastName: v('fatherLast')||null, dob: v('fatherDOB')||null, village: v('fatherVillage')||null },
    mother: { firstName: v('motherFirst')||null, lastName: v('motherLast')||null, maidenName: v('motherMaiden')||null, dob: v('motherDOB')||null, village: v('motherVillage')||null },
    spouses, children, notes: v('pNotes')||null,
    submitterName:    session.submitterName, submitterEmail: session.submitterEmail,
    submittedAt:      new Date().toISOString(), isStub: false,
  };
}

function prefillPersonForm(p) {
  const set = (id, val) => { const el = document.getElementById(id); if (el && val != null) el.value = val; };
  set('pFirst', p.firstName); set('pAlias',  p.alias);   set('pMiddle', p.middleName);
  set('pLast',  p.lastName);  set('pMaiden', p.maidenName); set('pGotra', p.gotra);
  NameGuField.set('p', p.nameGu || '');
  set('pGender', p.gender);   set('approxAge', p.approxAge);
  set('birthPlace', p.birthPlace); set('villageOrigin', p.villageOrigin);
  set('countryEmigrated', p.countryEmigrated); set('currentLocation', p.currentLocation); set('pNotes', p.notes);
  PhotoField.set('p', p.photo || null);
  set('customRelation', p.customRelation);
  set('fatherFirst',  p.father?.firstName); set('fatherLast',  p.father?.lastName);
  set('fatherDOB',    p.father?.dob);       set('fatherVillage', p.father?.village);
  set('motherFirst',  p.mother?.firstName); set('motherLast',  p.mother?.lastName);
  set('motherMaiden', p.mother?.maidenName); set('motherDOB', p.mother?.dob);
  set('motherVillage', p.mother?.village);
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
  if (p.relationKey) selectedRelKey = p.relationKey;
  p.spouses?.forEach(s => { spouseCount++; const id=`sp-${spouseCount}`; appendDynRow('spouseList',id,'Spouse name','spouseName','spouseDOB'); const r=document.getElementById(id); if(r){r.querySelector('[name="spouseName[]"]').value=s.name||'';r.querySelector('[name="spouseDOB[]"]').value=s.dob||'';} });
  p.children?.forEach(c => { childCount++;  const id=`ch-${childCount}`;  appendDynRow('childList', id,"Child's name",'childName','childDOB');   const r=document.getElementById(id); if(r){r.querySelector('[name="childName[]"]').value=c.name||'';r.querySelector('[name="childDOB[]"]').value=c.dob||'';} });
}

function savePerson() {
  const p = collectPerson();
  const idx = session.currentPerson?._editIndex;
  if (idx !== null && idx !== undefined) session.people[idx] = p;
  else session.people.push(p);
  session.currentPerson = null;
}

function saveAndReturn() {
  if (!validateIdentity() || PhotoField.check('p')) { showSubSection(2); return; }
  savePerson(); refreshSessionUI(); showPhase('phase-session');
}

function saveAndAnother() {
  if (!validateIdentity() || PhotoField.check('p')) { showSubSection(2); return; }
  savePerson(); refreshSessionUI(); openPersonForm();
}

// ── Phase 4: Shift anchor ─────────────────────────────────────
function shiftAnchor() {
  shiftSelectedIdx = null;
  const list = document.getElementById('shiftList');
  list.innerHTML = '';
  const all = [];
  if (session.selfRecord) all.push({ p: session.selfRecord, idx: 'self' });
  session.people.forEach((p, i) => all.push({ p, idx: i }));
  all.forEach(({ p }) => {
    const name = displayName(p); if (!name) return;
    const card = document.createElement('div');
    card.className = 'shift-card';
    card.innerHTML = `<span class="shift-card-name">${name}</span><span class="shift-card-meta">${chipRelLabel(p)}</span>`;
    card.addEventListener('click', () => {
      document.querySelectorAll('.shift-card').forEach(c => c.classList.remove('selected'));
      card.classList.add('selected');
      document.getElementById('shiftFirst').value = p.firstName || '';
      document.getElementById('shiftLast').value  = p.lastName  || '';
    });
    list.appendChild(card);
  });
  document.getElementById('shiftFirst').value = '';
  document.getElementById('shiftLast').value  = '';
  const cur = anchorIsMe() ? 'you' : session.anchor.firstName;
  L('shiftDesc',
    `So far, relatives are being added in relation to ${cur}. Pick someone below (or type a name) and the next relatives you add will be described by how they’re related to that person — e.g. pick a father to add his brothers as “Bhai”.`,
    `અત્યાર સુધી સ્વજન ${cur === 'you' ? 'તમારા' : cur + ' ના'} સંબંધમાં ઉમેરાય છે. નીચેથી કોઈને પસંદ કરો — પછીના સ્વજન તેમના સંબંધમાં ઉમેરાશે.`);
  showPhase('phase-shift');
}

function confirmShift() {
  const first = v('shiftFirst'), last = v('shiftLast');
  if (!first) return;
  session.anchor.firstName = first;
  session.anchor.lastName  = last;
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
  document.getElementById('submittingMsg').textContent =
    `Sending ${waiting.length} ${waiting.length === 1 ? 'entry' : 'entries'}…`;
  showPhase('phase-submitting');

  try {
    for (const person of waiting) {
      await submitToSheets(person);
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
  document.getElementById('successMsg').textContent =
    `${allPeople.length} ${allPeople.length === 1 ? 'entry' : 'entries'} recorded. Thank you!`;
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
  document.querySelectorAll('main .field-error').forEach(el => { el.textContent = ''; });
  ['selfSpouseList', 'selfChildList'].forEach(id => { document.getElementById(id).innerHTML = ''; });
  ['sDobFields', 'sDodFields'].forEach(id => toggleHide(id, false));
  selectedRelKey = null;
  clearPersonForm();
  NameGuField.clear('s');
}

function startOver() {
  Draft.clear();
  clearAllForms();
  Object.assign(session, {
    submitterName: '', submitterEmail: '', selfRecord: null, people: [], currentPerson: null, sent: false,
    anchor: { firstName: '', lastName: '', nodeHint: null }, subject: { firstName: '', lastName: '' },
  });
  setMode('self');
  showSelfSub(1);
  showPhase('phase-anchor');
}

// ── Helpers ───────────────────────────────────────────────────
function v(id)           { return (document.getElementById(id)?.value || '').trim(); }
function err(id, msg)    { const el = document.getElementById(id); if (el) el.textContent = msg; }
function clearErr(id)    { err(id, ''); }
