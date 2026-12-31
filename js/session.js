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
  if (selectedRelKey) describeSteps();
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
let shiftSelected   = null;   // who was tapped under “Add someone else’s relatives”: { key, firstName, lastName }
let relGridVisible   = false;
let relAsked        = false;  // “choose a relationship” was said once; pressing Continue again goes on without
let personHead      = ['', ''];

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
  name('p', { gender: $('pGender'), about: true, after: $('pNameGuField'), onChange: () => { const n = TreePick.person(picked('pPick').id); if (n?.pet) setPet(true, n.pet_kind); showQuickSave(); } });
  for (const [who, g, both] of [['sFather', 'm', 'sParentsAre'], ['sMother', 'f', 'sParentsAre'], ['father', 'm', 'parentsAre'], ['mother', 'f', 'parentsAre']])
    TreePick.attachPart(who, () => parentSex(both, g));
  $('pPet').addEventListener('change', () => setPet($('pPet').checked));
  TreePick.attach({ first: $('pThrough'), id: $('pThroughPick') });
  TreePick.attach({ first: $('stubName'), id: $('stubPick') });
  $('pThrough').addEventListener('input', drawSteps);
  $('pLast').addEventListener('input', offerLast);
  $('villageOrigin').addEventListener('input', offerVillage);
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

  const prevSubject = { ...session.subject }, pick = v(session.mode === 'proxy' ? 'proxyPick' : 'anchorPick'), chosen = picked(session.mode === 'proxy' ? 'proxyPick' : 'anchorPick').id;
  if (session.mode === 'proxy') {
    session.anchor.firstName = v('proxyFirst');
    session.anchor.lastName  = v('proxyLast');
  } else {
    session.anchor.firstName = first;
    session.anchor.lastName  = last;
  }
  Object.assign(session.anchor, { key: 'self', id: chosen || null });
  session.subject = { firstName: session.anchor.firstName, lastName: session.anchor.lastName };

  // Pre-fill the Step 1 name with the subject's name (and keep it in step if
  // the user goes back and changes who they're filling in for).
  const sf = document.getElementById('sFirst');
  const sl = document.getElementById('sLast');
  if (sf && (!sf.value || sf.value === prevSubject.firstName)) sf.value = session.subject.firstName;
  if (sl && (!sl.value || sl.value === prevSubject.lastName))  sl.value = session.subject.lastName;
  if (sameName({ firstName: sf.value, lastName: sl.value }, session.subject)) {
    document.getElementById('sPick').value = pick;
    const g = chosen && G_((TreePick.person(chosen) || {}).gender);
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
                        : `Fill in what you know about ${n}, not about yourself. Everything is optional.`,
                     me ? 'તમારા વિશે જે ખ્યાલ હોય તે ભરો. બધું વૈકલ્પિક છે.'
                        : `${n} વિશે જે ખ્યાલ હોય તે ભરો, તમારા વિશે નહીં. બધું વૈકલ્પિક છે.`);
  L('selfSub1Label', me ? 'Your name' : `${nP} name`,
                     me ? 'તમારું નામ'  : `${n} નું નામ`);
  L('selfSub3Label', me ? 'Your immediate family' : `${nP} immediate family`,
                     me ? 'તમારું તાત્કાલિક કુટુંબ' : `${n} નું તાત્કાલિક કુટુંબ`);
  L('selfSub3Hint',  me ? 'Add your parents, brothers and sisters, husband or wife, and children. Names are enough for now.'
                        : `Add ${nP} parents, brothers and sisters, husband or wife, and children, not your own. Names are enough for now.`,
                     me ? 'તમારા માતા-પિતા, ભાઈ-બહેન, પતિ કે પત્ની અને બાળકો ઉમેરો. હમણાં ફક્ત નામ પૂરતાં છે.'
                        : `${n} ના માતા-પિતા, ભાઈ-બહેન, પતિ કે પત્ની અને બાળકો ઉમેરો, તમારા નહીં. હમણાં ફક્ત નામ પૂરતાં છે.`);
  L('skipSelfBtn',   me ? 'Skip my details and only add relatives' : `Skip ${nP} details and only add relatives`,
                     me ? 'મારી વિગત છોડો, ફક્ત સ્વજન ઉમેરો' : `${n} ની વિગત છોડો, ફક્ત સ્વજન ઉમેરો`);
  L(document.querySelector('#sShowAlias + span'), me ? 'Show me by this name on the tree' : 'Show them by this name on the tree',
                     me ? 'વૃક્ષ પર મને આ નામથી બતાવો' : 'વૃક્ષ પર તેમને આ નામથી બતાવો');
  L(document.querySelector('label[for=sCountryEmigrated]'), me ? 'First country you moved to' : 'First country they moved to', 'પહેલો સ્થળાંતર દેશ');
  L('sCountryEmigrated-hint', me ? 'The first country after leaving India, or after the country you were born in.'
                                 : 'The first country after leaving India, or after the country they were born in.', 'ભારત છોડ્યા પછીનો, અથવા જન્મના દેશ પછીનો, પહેલો દેશ.');
  L(document.querySelector('label[for=sCurrentLocation]'),  me ? 'Where you live now' : 'Where they live now', 'હાલ ક્યાં રહે છે');
  // Nobody fills in their own death
  document.getElementById('sDeath').hidden = me;
  document.getElementById('sApproxAge-hint').hidden = me;
  if (me) {
    ['sDodDay', 'sDodMonth', 'sDodYear'].forEach(id => { document.getElementById(id).value = ''; });
    document.getElementById('sDodUnknown').checked = false;
    toggleHide('sDodFields', false);
    refreshLivesIn(true);
  }
  L(document.querySelector('#sGender option[value=""]'), me ? '— prefer not to say —' : '— unknown —', me ? '— કહેવું નથી —' : '— ખબર નથી —');
}

function showSelfSub(n) {
  document.querySelectorAll('#selfForm .sub').forEach(s => s.classList.remove('active'));
  const el = document.getElementById(`self-sub-${n}`);
  if (el) el.classList.add('active');
  const pct = (n / SELF_SUBS) * 100;
  const bar = document.getElementById('selfProgressFill');
  if (bar) bar.style.width = pct + '%';
  L('selfEyebrow', `Part 1 of 2 · Page ${n} of ${SELF_SUBS}`, `ભાગ ૧ / ૨ · પાનું ${Translit.digits(n)} / ${Translit.digits(SELF_SUBS)}`);
  // Skipping throws away what this form holds, so only before anything is in it
  document.getElementById('skipSelfBtn').hidden = n > 1 || !!session.selfRecord;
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
    merge_target_node_id: picked('sPick').id || null,   // already on the tree: this adds to their entry
    notIds:           picked('sPick').not || null,  // a new person, and not these with the same name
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
    anchorFirstName:  session.subject.firstName,   // not session.anchor: “Add someone else’s relatives” may have moved it
    anchorLastName:   session.subject.lastName,
    dob:              document.getElementById('sDobUnknown')?.checked
                        ? null
                        : buildDate(v('sDobDay'), v('sDobMonth'), v('sDobYear')) || null,
    dobUnknown:       document.getElementById('sDobUnknown')?.checked || false,
    approxAge:        v('sApproxAge')      || null,
    birthPlace:       v('sBirthPlace')     || null,
    villageOrigin:    v('sVillageOrigin')  || null,
    countryEmigrated: v('sCountryEmigrated') || null,
    livedIn:          LivedIn.get('sLivedIn'),
    currentLocation:  v('sCurrentLocation') || null,
    dod:              document.getElementById('sDodUnknown')?.checked
                        ? null
                        : buildDate(v('sDodDay'), v('sDodMonth'), v('sDodYear')) || null,
    dodUnknown:       document.getElementById('sDodUnknown')?.checked || false,
    parentsAre:       parentsAre('sParentsAre'),   // 'mothers' or 'fathers': the two below are both one
    father: {
      ...picked('sFatherPick'),   // id: chosen from the tree. not: a new person
      firstName: v('sFatherFirst')  || null,
      lastName:  v('sFatherLast')   || null,
      maidenName: maidenOf('sParentsAre', 'sFather', 'm'),
      dob:       v('sFatherDOB')    || null,
      village:   v('sFatherVillage')|| null,
      adopted:   document.getElementById('sFatherAdopted').checked || null,
    },
    mother: {
      ...picked('sMotherPick'),
      firstName:  v('sMotherFirst')  || null,
      lastName:   v('sMotherLast')   || null,
      maidenName: maidenOf('sParentsAre', 'sMother', 'f'),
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
    me ? 'For each person, you say how they are related to you. To add, say, your wife’s family, use “Add someone else’s relatives”.'
       : `For each person, you say how they are related to ${a}, not to you. For another person’s family, use “Add someone else’s relatives”.`,
    me ? 'દરેક સ્વજન તમારી સાથેના સંબંધથી ઉમેરાય છે. બીજા કોઈના સ્વજન માટે “બીજા કોઈના સ્વજન ઉમેરો” વાપરો.'
       : `દરેક સ્વજન ${a} સાથેના સંબંધથી ઉમેરાય છે, તમારી સાથે નહીં. બીજા કોઈના સ્વજન માટે “બીજા કોઈના સ્વજન ઉમેરો” વાપરો.`);
  L('addPromptText',
    session.people.length === 0
      ? (me ? 'Who would you like to add first?' : `Which of ${possessive(a)} relatives would you like to add first?`)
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

  drawNamed();

  const total = (session.selfRecord ? 1 : 0) + session.people.length;
  const finBtn = document.getElementById('finishBtn');
  finBtn.disabled = total === 0;
  document.getElementById('submitCount').textContent = total > 0 ? `(${total})` : '';
  document.getElementById('sendError').hidden = true;
  Draft.save();
}

// ── Named, with no details yet ────────────────────────────────
// Someone's parents, brothers, sisters, spouses and children who are only a name
// so far. One tap opens a form for them with the name and relationship filled in.
const SIBLING_KEYS = { '': ['bhai', 'bhen'], father: ['savko_bhai_baap', 'savki_bhen_baap'], mother: ['savko_bhai_maa', 'savki_bhen_maa'],
  step_father: ['step_bhai_baap', 'step_bhen_baap'], step_mother: ['step_bhai_maa', 'step_bhen_maa'] };
function namedOnly() {
  const entries = [['self', session.selfRecord], ...session.people.map(p => [p._key, p])].filter(([key, p]) => key && p);
  const plain = name => (name || '').trim().toLowerCase().replace(/\s+/g, ' ');
  const seen = new Set(entries.map(([, p]) => plain(displayName(p)))), found = [];
  const has = (key, among, first) => session.people.some(p => p._anchor && p._anchor.key === key && among.includes(p.relationKey) && plain(callName(p)).split(' ')[0] === plain(first).split(' ')[0]);
  entries.forEach(([key, owner]) => {
    const add = (among, word, person) => {
      const name = displayName(person);
      if (!name || person.id || seen.has(plain(name)) || has(key, among, person.firstName)) return;
      seen.add(plain(name));
      found.push({ key, owner, among, word, person, name });
    };
    const full = x => ({ ...x, ...nameParts(x.name) });
    for (const [who, usual] of [['father', 'm'], ['mother', 'f']]) {
      if (owner.pet || !owner[who]?.firstName) continue;
      const g = { mothers: 'f', fathers: 'm' }[owner.parentsAre] || usual;
      add([g === 'm' ? 'baap' : 'maa'], g === 'm' ? ['father', 'પિતા'] : ['mother', 'માતા'], owner[who]);
    }
    (owner.siblings || []).forEach(x => add(SIBLING_KEYS[x.shares || ''] || SIBLING_KEYS[''], ['brother or sister', 'ભાઈ કે બહેન'], full(x)));
    (owner.spouses  || []).forEach(x => add(['husband', 'wife'], ['husband or wife', 'પતિ કે પત્ની'], full(x)));
    (owner.children || []).forEach(x => add(x.pet ? ['pet'] : x.adopted ? ['adopted_son', 'adopted_daughter'] : ['beta', 'beti'], x.pet ? ['pet', 'પાલતુ'] : ['son or daughter', 'દીકરો કે દીકરી'], full(x)));
  });
  return found;
}

function drawNamed() {
  const found = namedOnly(), t = SiteLang.t;
  document.getElementById('namedTray').hidden = !found.length;
  document.getElementById('namedList').replaceChildren(...found.map(x => {
    const b = document.createElement('button'), mine = x.key === 'self' && subjectIsMe(), who = callName(x.owner);
    b.type = 'button'; b.className = 'named-add';
    const name = document.createElement('span'), rel = document.createElement('span');
    name.className = 'n'; name.textContent = `+ ${x.name}`;
    rel.className = 'm'; rel.textContent = mine ? t(`your ${x.word[0]}`, `તમારા ${x.word[1]}`) : t(`${possessive(who)} ${x.word[0]}`, `${who} ના ${x.word[1]}`);
    b.append(name, rel);
    b.addEventListener('click', () => addNamed(x));
    return b;
  }));
}

function addNamed({ key, owner, among, person }) {
  const only = among.length === 1 ? among[0] : null;
  openPersonForm(null, {
    firstName: person.firstName, middleName: person.middleName || null, lastName: person.lastName || null, maidenName: person.maidenName || null,
    villageOrigin: person.village || null, dob: person.dob || null, notIds: person.not || null, relationKey: only, pet: only === 'pet', petKind: person.petKind || null, dod: person.dod || null, gender: { baap: 'male', maa: 'female' }[only] || null,
    // Relatives are said by the name on the owner's own entry
    anchorFirstName: key === 'self' ? session.subject.firstName : callName(owner), anchorLastName: key === 'self' ? session.subject.lastName : owner.lastName,
    _anchor: { key, id: null }, _among: only ? null : among,
  });
  if (only) showSubSection(2);
}

// The word for a relation in the language on screen
function relTerm(rel) { return SiteLang.t(rel.terms[0], rel.gujaratiTerm); }

// Relationship labels always say whose relative someone is, since the
// reference person can change mid-session (“Add someone else’s relatives”).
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
  const closest = { group: 'Closest family', groupGu: 'સૌથી નજીકનું કુટુંબ', relations: CLOSEST };
  [closest, ...RELATION_GROUPS].forEach(g => {
    const og = document.createElement('optgroup');
    og.dataset.enLabel = g.group;
    og.dataset.guLabel = g.groupGu;
    og.label = SiteLang.t(g.group, g.groupGu);
    g.relations.forEach(r => {
      const opt = document.createElement('option');
      opt.value = r.key;
      if (g === closest) L(opt, r.heading, r.gujaratiTerm);
      else L(opt, r.heading ? `${r.heading} (${r.label})` : `${r.terms[0]} — ${r.label}`, `${r.gujaratiTerm} — ${r.labelGu}`);
      og.appendChild(opt);
    });
    sel.appendChild(og);
  });
}

// "Kanti Ranchhod Bhakta", typed in one box
function nameParts(name) {
  const w = (name || '').trim().split(/\s+/);
  return { firstName: w[0] || null, middleName: w.slice(1, -1).join(' ') || null, lastName: w.length > 1 ? w[w.length - 1] : null };
}

function addStubPerson() {
  const name   = v('stubName');
  const relKey = document.getElementById('stubRelKey').value;
  const rel    = RELATION_MAP[relKey];
  if (!name && !relKey) { document.getElementById('stubName').focus(); return; }
  session.people.push({
    ...nameParts(name), isStub: !picked('stubPick').id, isSelf: false,
    merge_target_node_id: picked('stubPick').id || null, notIds: picked('stubPick').not || null,
    relationKey: relKey || null, customRelation: null,
    relationBranch: rel?.branch || null, relationGeneration: rel?.generation ?? null,
    gender: { m: 'male', f: 'female' }[rel?.gender] || null, pet: relKey === 'pet',
    anchorFirstName: session.anchor.firstName, anchorLastName: session.anchor.lastName,
    _key: newKey(), _anchor: { key: session.anchor.key, id: session.anchor.id },
    dob: null, dod: null, spouses: [], children: [], father: {}, mother: {},
    submitterName: session.submitterName, submitterEmail: session.submitterEmail,
    submittedAt: new Date().toISOString(),
  });
  document.getElementById('stubName').value = '';
  document.getElementById('stubPick').value = '';
  TreePick.refresh();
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
// A pet has no page of its own family (page 4): its owner is known, and nobody else is asked for
const SUB_TOTAL = 5;
const isPetOpen = () => document.getElementById('pPet').checked;
function setPet(on, kind) {
  document.getElementById('pPet').checked = !!on;
  if (kind !== undefined || !on) document.getElementById('pPetKind').value = kind || '';
  document.getElementById('pPetHint').hidden = document.getElementById('pPetKind').hidden = !on;
  document.getElementById('personForm').classList.toggle('is-pet', !!on);
  showParents('parentsAre');
  if (document.querySelector('#sub-2.active, #sub-3.active')) drawPersonHead();
}

// `start`: what is already known about someone new (addNamed)
function openPersonForm(editIndex = null, start = null) {
  selectedRelKey = null; spouseCount = 0; childCount = 0;
  clearPersonForm();
  session.currentPerson = editIndex !== null
    ? { ...session.people[editIndex], _editIndex: editIndex }
    : { ...start, _editIndex: null };
  if (editIndex !== null || start) prefillPersonForm(session.currentPerson);
  if (relGridVisible) toggleRelGrid();
  relAsked = false; clearErr('relErr');

  describePersonForm();

  buildRelPickers();
  if (selectedRelKey) describeSteps();
  attachVillageHint('villageOrigin');  // re-attach in case form was cleared
  showSubSection(1);
  showPhase('phase-person');
}

// Whose relative the open person is. Someone being edited keeps the reference
// person they were added with, even after “Add someone else’s relatives”.
function personAnchor() {
  const p = session.currentPerson;
  return p && p.anchorFirstName ? { firstName: p.anchorFirstName, lastName: p.anchorLastName, ...p._anchor } : session.anchor;
}

function describePersonForm() {
  const editing = session.currentPerson._editIndex !== null;
  const ref = personAnchor();
  const anchorFull = fullName(ref);
  const a  = ref.firstName;
  const me = session.mode === 'self' && sameName(ref, submitterParts());
  L('relAnchorName', me ? 'you' : anchorFull, me ? 'તમે' : anchorFull);
  L('relHint',
    me ? 'Choose what you call them.'
       : `Choose what ${a} would call them. For example, ${possessive(a)} mother’s brother is “Mama”.`,
    me ? 'તમે તેમને શું કહો છો તે પસંદ કરો.'
       : `${a} તેમને શું કહે તે પસંદ કરો, દા.ત. ${a} ની માતાના ભાઈ “મામા”.`);
  const who = displayName(session.currentPerson);
  personHead = editing ? [`Changing ${who || 'a relative'}`, `સુધારો: ${who || 'સ્વજન'}`]
             : me      ? ['New relative of yours', 'તમારા નવા સ્વજન'] : [`New relative of ${a}`, `${a} ના નવા સ્વજન`];
}

function editPerson(i) { openPersonForm(i); }
function cancelPersonForm() { session.currentPerson = null; refreshSessionUI(); showPhase('phase-session'); }

function clearPersonForm() {
  ['pPick','fatherPick','motherPick','pThrough','pThroughPick','pThroughAs','pFirst','pAlias','pMiddle','pLast','pMaiden','pGotra','pGender',
   'fatherFirst','fatherLast','fatherMaiden','fatherDOB','fatherVillage',
   'motherFirst','motherLast','motherMaiden','motherDOB','motherVillage',
   'dobDay','dobMonth','dobYear','approxAge','birthPlace','villageOrigin',
   'countryEmigrated','livedIn','currentLocation','dodDay','dodMonth','dodYear','pNotes','customRelation'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = '';
  });
  ['dobUnknown','dodUnknown','pShowAlias'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.checked = false;
  });
  ['fatherAdopted', 'motherAdopted'].forEach(id => setAdopted(id, false));
  setParentsAre('parentsAre', '');
  setPet(false);
  toggleHide('dobFields', false);
  toggleHide('dodFields', false);
  clearErr('pFirstErr');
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
  LivedIn.refresh();
  TreePick.refresh();
  showQuickSave();
}

function showSubSection(n) {
  document.querySelectorAll('#personForm .sub').forEach(s => s.classList.remove('active'));
  document.getElementById(`sub-${n}`).classList.add('active');
  const f = v('pFirst') || v('pAlias');
  drawPersonHead();
  if (n === 4) {
    // Make it explicit these are the relative's own parents/spouse/children.
    const ref = personAnchor(), me = session.mode === 'self' && sameName(ref, submitterParts());
    L('personFamLabel', f ? `${possessive(f)} immediate family` : 'Their immediate family',
                        f ? `${f} નું તાત્કાલિક કુટુંબ` : 'તેઓનું કુટુંબ');
    L('personFamHint',
      `${f ? possessive(f) : 'This person’s'} own parents, brothers and sisters, husband or wife, and children, not ${me ? 'yours' : possessive(ref.firstName)}. Names are enough, and home names are fine too.`,
      `${f || 'આ વ્યક્તિ'} ના પોતાના માતા-પિતા, ભાઈ-બહેન, પતિ કે પત્ની અને બાળકો. ફક્ત નામ પૂરતાં છે. ઘરનું નામ પણ ચાલે.`);
    famNote(f || SiteLang.t('This person', 'આ વ્યક્તિ'), me ? null : ref.firstName);
  }
  if (n === 2) offerLast();
  if (n === 3) offerVillage();
  if (n === SUB_TOTAL) buildPersonSummary();
  FormSteps.changed();
}

function drawPersonHead() {
  const n = +document.querySelector('#personForm .sub.active').id.slice(4), pet = isPetOpen(), pages = pet ? SUB_TOTAL - 1 : SUB_TOTAL, page = Math.min(n, pages);
  const f = v('pFirst') || v('pAlias');
  document.getElementById('progressFill').style.width = `${(page / pages) * 100}%`;
  L('personEyebrow', `${personHead[0]} · Page ${page} of ${pages}`, `${personHead[1]} · પાનું ${Translit.digits(page)} / ${Translit.digits(pages)}`);
  L('personTitle', f ? `About ${f}` : n === 1 ? 'Who are you adding?' : pet ? 'About this pet' : 'About this person',
    f ? `${f} વિશે` : n === 1 ? 'કોને ઉમેરો છો?' : pet ? 'આ પાલતુ વિશે' : 'આ વ્યક્તિ વિશે');
}

// ── The same village, in one tap ─────────────────────────────
// Brothers and sisters have the same village of origin, and children have their
// father's. Offered and never filled in, because it isn't always so.
const SAME_VILLAGE = { sibling: ['bhai', 'bhen', 'savko_bhai_baap', 'savki_bhen_baap'], child: ['beta', 'beti', 'adopted_son', 'adopted_daughter'] };
function familyVillage() {
  const ref = personAnchor(), entry = entryOf(ref.key), onTree = TreePick.person(ref.id || (entry && entry.merge_target_node_id));
  const child = SAME_VILLAGE.child.includes(selectedRelKey);
  if (!child && !SAME_VILLAGE.sibling.includes(selectedRelKey)) return null;
  const me = session.mode === 'self' && sameName(ref, submitterParts());
  if (!child || G_((entry && entry.gender) || (onTree && onTree.gender)) !== 'f')
    return { name: me ? null : ref.firstName, village: (entry && entry.villageOrigin) || (onTree && onTree.village_origin) };
  // A mother's own village is her parents'. Her children have her husband's, when there is only one he could be
  const said = session.people.filter(p => p.relationKey === 'husband' && ref.key && p._anchor && p._anchor.key === ref.key);
  const known = onTree ? TreePick.relatives(onTree.id, 'spouses') : [], listed = ((entry && entry.spouses) || []).filter(s => s.name);
  if (listed.length > 1 || said.length > 1 || known.length > 1) return null;
  const him = TreePick.person((said[0] && said[0].merge_target_node_id) || (listed[0] && listed[0].id)) || known[0];
  if (said[0] && said[0].villageOrigin) return { name: callName(said[0]), village: said[0].villageOrigin };
  return him ? { name: him.first_name || TreePick.plainName(him), village: him.village_origin } : null;
}
function offerVillage() {
  const from = familyVillage(), box = document.getElementById('sameVillage'), chosen = TreePick.person(picked('pPick').id);
  box.hidden = !(from && from.village) || !!v('villageOrigin') || !!(chosen && chosen.village_origin);
  if (box.hidden) return;
  box.dataset.village = from.village;
  L(box, `Same as ${from.name || 'you'}: ${from.village}`, `${from.name ? `${from.name} ની` : 'તમારી'} જેમ: ${Translit.toGu(from.village)}`);
}
function useSameVillage() {
  const el = document.getElementById('villageOrigin');
  el.value = document.getElementById('sameVillage').dataset.village;
  for (const type of ['input', 'change']) el.dispatchEvent(new Event(type, { bubbles: true }));
  el.dispatchEvent(new Event('blur'));      // its district
  offerVillage();
}

// ── The same last name, in one tap ───────────────────────────
// A married woman's parents, brothers and sisters have her maiden name.
const SAME_LAST = { birth: ['baap', 'maa', 'bhai', 'bhen', 'savko_bhai_baap', 'savki_bhen_baap'], own: ['husband', 'wife', 'beta', 'beti', 'adopted_son', 'adopted_daughter', 'pet'] };
function offerLast() {
  const ref = personAnchor(), entry = entryOf(ref.key), onTree = TreePick.person(ref.id || (entry && entry.merge_target_node_id));
  const birth = SAME_LAST.birth.includes(selectedRelKey), box = document.getElementById('sameLast');
  const last = (birth && entry && entry.maidenName) || ref.lastName || (onTree && onTree.last_name);
  box.hidden = !(birth || SAME_LAST.own.includes(selectedRelKey)) || !last || !!v('pLast') || !!picked('pPick').id;
  if (box.hidden) return;
  box.dataset.last = last;
  L(box, `Same last name: ${last}`, `એ જ અટક: ${Translit.toGu(last)}`);
}
function useSameLast() {
  const el = document.getElementById('pLast');
  el.value = document.getElementById('sameLast').dataset.last;
  for (const type of ['input', 'change']) el.dispatchEvent(new Event(type, { bubbles: true }));
  el.focus();
}

// What the relationship has said already, so that nobody types it again
function famNote(f, a) {
  const said = {
    parents: [`${f} will be connected to the same parents as ${a || 'you'}. Fill in the parents here only if something is missing.`,
              `${f} આપોઆપ ${a ? `${a} ના` : 'તમારાં'} જ માતા-પિતા સાથે જોડાશે. કંઈ ખૂટતું હોય તો જ માતા-પિતા અહીં ભરો.`],
    child:   [`${a ? `${a} is` : 'You are'} already connected as a parent. Add only the other parent.`, `${a || 'તમે'} માતા કે પિતા તરીકે પહેલેથી જોડાયેલા છો. ફક્ત બીજા માતા કે પિતા ઉમેરો.`],
    parent:  [`${a ? `${a} is` : 'You are'} already connected as ${f === 'This person' ? 'their' : possessive(f)} child. Add only the others.`, `${a || 'તમે'} સંતાન તરીકે પહેલેથી જોડાયેલા છો. ફક્ત બીજાં ઉમેરો.`],
    spouse:  [`${a ? `${a} is` : 'You are'} already connected as ${f === 'This person' ? 'their' : possessive(f)} husband or wife. Add only a previous marriage.`, `${a || 'તમે'} પતિ કે પત્ની તરીકે પહેલેથી જોડાયેલા છો. ફક્ત પહેલાંનાં લગ્ન ઉમેરો.`],
    stepF:   [`Add the mother of ${f === 'This person' ? 'this person' : f} here. She is the wife of ${a ? possessive(a) : 'your'} father.`, `${f} ની માતા અહીં ઉમેરો. તે ${a ? `${a} ના` : 'તમારા'} પિતાની પત્ની છે.`],
    stepM:   [`Add the father of ${f === 'This person' ? 'this person' : f} here. He is the husband of ${a ? possessive(a) : 'your'} mother.`, `${f} ના પિતા અહીં ઉમેરો. તે ${a ? `${a} ની` : 'તમારી'} માતાના પતિ છે.`],
  }[{ bhai: 'parents', bhen: 'parents', beta: 'child', beti: 'child', adopted_son: 'child', adopted_daughter: 'child', baap: 'parent', maa: 'parent', husband: 'spouse', wife: 'spouse',
       step_bhai_baap: 'stepF', step_bhen_baap: 'stepF', step_bhai_maa: 'stepM', step_bhen_maa: 'stepM' }[selectedRelKey]];
  document.getElementById('famNote').hidden = !said;
  if (said) L('famNote', ...said);
}

function nextSub(n) {
  if (!checkFields(`sub-${n}`)) return;
  // Without a relationship nothing connects them, so ask, but only once
  if (n === 1 && !selectedRelKey && !v('customRelation') && !relAsked) {
    relAsked = true;
    err('relErr', 'Choose how they are related, so that we can connect them. If you don’t know, press Continue again.',
      'જોડી શકાય તે માટે સંબંધ પસંદ કરો. ખબર ન હોય તો ફરી “આગળ” દબાવો.');
    return;
  }
  if (n === 2 && !validateIdentity()) return;
  showSubSection(n + (n === 3 && isPetOpen() ? 2 : 1));
}
function prevSub(n) { showSubSection(n - (n === 5 && isPetOpen() ? 2 : 1)); }
// Done with someone before the last page
function saveHere(n) { if (checkFields(`sub-${n}`)) saveAndReturn(); }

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
// The closest family isn't in RELATION_GROUPS: these four have no word of their own
// that changes with the side of the family. The sync knows a husband and wife by the word.
const closest = (key, heading, gu, gender, generation, branch) => ({ key, heading, terms: [heading.split(' / ')[1].toLowerCase()], gujaratiTerm: gu, label: '', labelGu: '', gender, branch, generation });
const CLOSEST = [closest('baap', 'Baap / Father', 'બાપ', 'm', -1, 'direct'), closest('maa', 'Maa / Mother', 'માં', 'f', -1, 'direct'),
                 closest('husband', 'Pati / Husband', 'પતિ', 'm', 0, null), closest('wife', 'Patni / Wife', 'પત્ની', 'f', 0, null)];
CLOSEST.forEach(r => { RELATION_MAP[r.key] = r; });
const FAST_PATH_KEYS = ['baap', 'maa', 'bhai', 'bhen', 'husband', 'wife', 'beta', 'beti', 'dada', 'dadi', 'mama', 'masi', 'pet'];

function buildRelPickers() {
  buildFastPath();
  buildFullGrid();
}

function buildFastPath() {
  const fp = document.getElementById('relFastPath');
  if (!fp) return;
  const ref = personAnchor(), mine = !ref.firstName || session.mode === 'self' && sameName(ref, submitterParts());
  const who = mine ? 'Your' : possessive(ref.firstName), whoGu = mine ? 'તમારા' : `${ref.firstName} ના`;
  // The label names whose father it is, which changes with the person
  const words = { baap: ['father', 'પિતા'], maa: ['mother', 'માતા'], husband: ['husband', 'પતિ'], wife: ['wife', 'પત્ની'] };
  CLOSEST.forEach(r => { r.label = `${who} ${words[r.key][0]}`; r.labelGu = `${whoGu} ${words[r.key][1]}`; });

  // Someone named as a brother or sister is one of the two, so only those are asked
  const keys = [...((session.currentPerson && session.currentPerson._among) || FAST_PATH_KEYS)];
  if (selectedRelKey && !keys.includes(selectedRelKey)) keys.push(selectedRelKey);     // chosen from the full list
  fp.replaceChildren(...keys.map(k => RELATION_MAP[k]).filter(Boolean).map(makeRelCard));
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

function selectRelation(key) {
  if (key === 'pet' || selectedRelKey === 'pet') setPet(key === 'pet' && selectedRelKey !== 'pet');
  if (selectedRelKey === key) {
    selectedRelKey = null;
    markSelected(null);
    describeSteps();
    return;
  }
  selectedRelKey = key;
  clearErr('relErr');
  if (relGridVisible) {                       // the long list closes, and the choice stays in view
    toggleRelGrid(); buildFastPath();
    document.getElementById('relFastPath').scrollIntoView({ block: 'nearest' });
    document.querySelector('#relFastPath .selected').focus({ preventScroll: true });
  }
  markSelected(key);
  const rel = RELATION_MAP[key];
  if (rel) {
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
    // With two mothers there are two, and the form asks which one
    const g = step === 'father' ? 'm' : 'f', both = { mothers: 'f', fathers: 'm' }[entry && entry.parentsAre];
    [entry && (!both || both === g) && entry[step], entry && both === g && entry[step === 'father' ? 'mother' : 'father']].forEach(p => { if (p && p.firstName) add(fullName(p), p.id); });
    said([step === 'father' ? 'baap' : 'maa']);
    if (!found.length) onTree('parents', g);
    const two = both === g || TreePick.relatives(id, 'parents').filter(n => G_(n.gender) === g).length > 1;
    return found.slice(0, two ? 2 : 1);
  }
  if (step === 'husband' || step === 'spouse') {
    listed(((entry && entry.spouses) || []).filter(s => !['divorced', 'unmarried'].includes(s.status)));
    said(['husband', 'wife']); onTree('spouses');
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
  return { name: v('pThrough'), ...picked('pThroughPick'), as: v('pThroughAs') || null };
}

// Someone chosen from the tree needs nothing more than the relationship
function showQuickSave() { document.getElementById('quickSave').hidden = !picked('pPick').id; }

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
      clearErr('relErr');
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
      : x.shares === 'father' ? t('same father', 'પિતા એક') : x.shares === 'mother' ? t('same mother', 'માતા એક') : /^step_/.test(x.shares) ? t('step-sibling', 'સાવકાં') : x.parent && t(`with ${x.parent}`, `${x.parent} સાથે`);
    const said = [x.pet && petName(x.petKind), x.dod && t(`died ${x.dod}`, `અવસાન ${x.dod}`), x.adopted && t('adopted', 'દત્તક'), more].filter(Boolean).join(', ');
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
  add('Pet', 'પાલતુ', checked('pPet') && (petKind('pPetKind') ? petName(petKind('pPetKind')) : t('yes', 'હા')));
  add('Also known as', 'ઘરનું નામ', v('pFirst') && v('pAlias') && v('pAlias') + (checked('pShowAlias') ? t(' (shown on the tree)', ' (વૃક્ષ પર દેખાશે)') : ''));
  add('Maiden name', 'જન્મ અટક', v('pMaiden'));
  add('Relationship', 'સંબંધ', selectedRelKey ? relTerm(RELATION_MAP[selectedRelKey]) : v('customRelation'));
  add('Through', 'કોના દ્વારા', throughSent()?.name);
  if (checked('dobUnknown')) add('Born', 'જન્મ', t('unknown', 'ખબર નથી'));
  else if (born) add('Born', 'જન્મ', born);
  else add('Approx age', 'આશરે ઉંમર', v('approxAge'));
  add('Died', 'અવસાન', checked('dodUnknown') ? t('date unknown', 'તારીખ ખબર નથી') : buildDate(v('dodDay'), v('dodMonth'), v('dodYear')));
  if (checked('pPet')) return;
  add('Village', 'ગામ', v('villageOrigin'));
  add('First moved to', 'પહેલો સ્થળાંતર દેશ', document.getElementById('countryEmigrated').value && document.getElementById('countryEmigrated').selectedOptions[0].textContent);
  add('Then lived in', 'પછી રહ્યા', LivedIn.text('livedIn'));
  add('Lives in', 'હાલ રહે છે', v('currentLocation'));
  add('Gotra', 'ગોત્ર', v('pGotra'));
  for (const [who, usual] of [['father', 'm'], ['mother', 'f']]) add(...PARENT_WORDS[parentSex('parentsAre', usual)].slice(0, 2), parent(who, maidenOf('parentsAre', who, usual)));
  add('Brothers and sisters', 'ભાઈ-બહેન', listed('siblingList'));
  add('Spouse(s)', 'જીવનસાથી', listed('spouseList'));
  add('Children and pets', 'બાળકો અને પાલતુ', listed('childList'));
}

// ── Collect & save relative ───────────────────────────────────
function collectPerson() {
  const spouses = collectDynRows('spouseList'), children = collectDynRows('childList');
  const rel = RELATION_MAP[selectedRelKey], { key, id } = personAnchor(), was = session.currentPerson;
  const entry = {
    _key: (was && was._key) || newKey(), _anchor: { key: key || null, id: id || null },
    merge_target_node_id: picked('pPick').id||null,   // already on the tree: this adds to their entry
    notIds:           picked('pPick').not||null,   // a new person, and not these with the same name
    through:          throughSent(),          // who is in between: "Asha's mother is Lata"
    firstName:        v('pFirst')||null,  alias: v('pAlias')||null,
    showAs:           v('pAlias') && document.getElementById('pShowAlias').checked ? 'nickname' : null,   // the name on the tree
    middleName:       v('pMiddle')||null, lastName: v('pLast')||null,
    maidenName:       v('pMaiden')||null, gotra: v('pGotra')||null,
    nameGu:           NameGuField.get('p'),
    gender:           v('pGender')||null,
    pet:              isPetOpen(),
    petKind:          isPetOpen() ? petKind('pPetKind') : null,
    relationKey:      selectedRelKey||null, customRelation: v('customRelation')||null,
    relationBranch:   rel?.branch||null,   relationGeneration: rel?.generation??null,
    isSelf:           false,
    anchorFirstName:  personAnchor().firstName, anchorLastName: personAnchor().lastName,
    dob:              document.getElementById('dobUnknown')?.checked ? null : buildDate(v('dobDay'),v('dobMonth'),v('dobYear'))||null,
    dobUnknown:       document.getElementById('dobUnknown')?.checked||false,
    approxAge:        v('approxAge')||null, birthPlace: v('birthPlace')||null,
    villageOrigin:    v('villageOrigin')||null, countryEmigrated: v('countryEmigrated')||null,
    livedIn:          LivedIn.get('livedIn'),
    currentLocation:  v('currentLocation')||null,
    dod:              document.getElementById('dodUnknown')?.checked ? null : buildDate(v('dodDay'),v('dodMonth'),v('dodYear'))||null,
    dodUnknown:       document.getElementById('dodUnknown')?.checked||false,
    parentsAre: parentsAre('parentsAre'),
    father: { ...picked('fatherPick'), firstName: v('fatherFirst')||null, lastName: v('fatherLast')||null, maidenName: maidenOf('parentsAre', 'father', 'm'), dob: v('fatherDOB')||null, village: v('fatherVillage')||null, adopted: document.getElementById('fatherAdopted').checked||null },
    mother: { ...picked('motherPick'), firstName: v('motherFirst')||null, lastName: v('motherLast')||null, maidenName: maidenOf('parentsAre', 'mother', 'f'), dob: v('motherDOB')||null, village: v('motherVillage')||null, adopted: document.getElementById('motherAdopted').checked||null },
    siblings: collectDynRows('siblingList'), spouses, children, notes: v('pNotes')||null,
    submitterName:    session.submitterName, submitterEmail: session.submitterEmail,
    submittedAt:      new Date().toISOString(), isStub: false,
  };
  // Boxes that aren't there for a pet can hold something from before it was ticked
  if (entry.pet) Object.assign(entry, { middleName: null, maidenName: null, gotra: null, villageOrigin: null, countryEmigrated: null, livedIn: null, currentLocation: null,
    parentsAre: null, father: {}, mother: {}, siblings: [], spouses: [], children: [] });
  return entry;
}

function prefillPersonForm(p) {
  const set = (id, val) => { const el = document.getElementById(id); if (el && val != null) el.value = val; };
  set('pFirst', p.firstName); set('pAlias',  p.alias);   set('pMiddle', p.middleName);
  set('pLast',  p.lastName);  set('pMaiden', p.maidenName); set('pGotra', p.gotra);
  document.getElementById('pShowAlias').checked = p.showAs === 'nickname';
  NameGuField.set('p', p.nameGu || '');
  set('pGender', p.gender);   set('approxAge', p.approxAge);
  set('birthPlace', p.birthPlace); set('villageOrigin', p.villageOrigin);
  set('countryEmigrated', p.countryEmigrated); set('livedIn', p.livedIn); set('currentLocation', p.currentLocation); set('pNotes', p.notes);
  set('customRelation', p.customRelation);
  set('pPick', TreePick.value({ id: p.merge_target_node_id, not: p.notIds })); set('fatherPick', TreePick.value(p.father || {})); set('motherPick', TreePick.value(p.mother || {}));
  set('pThrough', p.through?.name); set('pThroughPick', TreePick.value(p.through || {})); set('pThroughAs', p.through?.as);
  set('fatherFirst',  p.father?.firstName); set('fatherLast',  p.father?.lastName);
  set('fatherDOB',    p.father?.dob);       set('fatherVillage', p.father?.village);
  set('motherFirst',  p.mother?.firstName); set('motherLast',  p.mother?.lastName);
  set('motherMaiden', p.mother?.maidenName); set('motherDOB', p.mother?.dob);
  set('motherVillage', p.mother?.village);
  set('fatherMaiden', p.father?.maidenName);
  setParentsAre('parentsAre', p.parentsAre); setPet(p.pet, p.petKind || '');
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
  LivedIn.refresh();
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
  const a = anchorIsMe() ? null : session.anchor.firstName;
  L('shiftDesc',
    `So far you have been adding ${a ? `relatives of ${a}` : 'your own relatives'}. Choose whose relatives come next. For example, choose a father to add his brothers as “Bhai”.`,
    `અત્યાર સુધી ${a ? `${a} ના` : 'તમારા'} સ્વજન ઉમેરાયા. હવે કોના સ્વજન ઉમેરવા છે તે પસંદ કરો. દા.ત. પિતાના ભાઈઓને “ભાઈ” તરીકે ઉમેરવા પિતાને પસંદ કરો.`);
  showPhase('phase-shift');
}

function confirmShift() {
  const first = v('shiftFirst'), last = v('shiftLast');
  if (!first) { document.getElementById('shiftFirst').focus(); return; }
  const id = picked('shiftPick').id || null;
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
  setParentsAre('sParentsAre', '');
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
const picked = id => TreePick.read(v(id));   // who a name box means (js/treepick.js)
function v(id)           { return (document.getElementById(id)?.value || '').trim(); }
function err(id, en, gu) { L(id, en, gu); }
function clearErr(id)    { err(id, '', ''); }
