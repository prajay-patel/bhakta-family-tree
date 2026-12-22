/**
 * sendfile.js — send.html: a PDF or GEDCOM file, emailed to the curator by the
 * Apps Script that also receives the form (v8 or later). Needs lang.js, storage.js.
 */
const MAX_FILE_MB = 10;
const $ = id => document.getElementById(id);
const t = (en, gu) => SiteLang.t(en, gu);
let busy = false, picked = 0, info = null;

// An older script would file this away as an empty form entry and still say "ok"
const ready = fetch(SHEET_ENDPOINT).then(r => r.text())
  .then(text => Number((/endpoint v(\d+)/.exec(text) || [])[1]) >= 8).catch(() => false);
ready.then(ok => { $('byEmail').hidden = ok; $('fileForm').hidden = !ok; });

/** What a file is, going by what's inside: 'pdf', 'ged' or null, and for a GEDCOM file how many people. */
function inspect(bytes) {
  const start = String.fromCharCode(...bytes.slice(0, 64).filter(b => b));
  if (start.includes('%PDF')) return { kind: 'pdf' };
  if (!/0\s+HEAD/.test(start)) return { kind: null };
  const wide = bytes.slice(0, 64).includes(0);
  const enc = !wide ? 'utf-8' : bytes[0] === 0xFE || bytes[0] === 0 ? 'utf-16be' : 'utf-16le';
  return { kind: 'ged', people: (new TextDecoder(enc).decode(bytes).match(/^\s*0\s+@[^@]+@\s+INDI/gm) || []).length };
}

function toBase64(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode(...bytes.subarray(i, i + 32768));
  return btoa(s);
}

function fileProblem() {
  const f = $('treeFile').files[0];
  if (!f) return t('Choose a file.', 'ફાઇલ પસંદ કરો.');
  if (f.size > MAX_FILE_MB * 1048576) return t('This file is over 10 MB. Please email it to the curator instead.', 'આ ફાઇલ 10 MB થી મોટી છે. કૃપા કરી સંચાલકને ઈ-મેઈલ કરો.');
  if (info && !info.kind) return t('This isn’t a PDF or GEDCOM file.', 'આ PDF કે GEDCOM ફાઇલ નથી.');
  return '';
}

function render() {
  $('sendBtn').textContent = busy ? t('Sending…', 'મોકલાય છે…') : t('Send to the curator', 'સંચાલકને મોકલો');
  $('sendBtn').disabled = busy;
  $('fileInfo').textContent = info && info.kind === 'ged'
    ? t(`Family tree file with ${info.people} ${info.people === 1 ? 'person' : 'people'}`, `વંશવૃક્ષની ફાઇલ, ${info.people} લોકો`) : '';
}

$('treeFile').addEventListener('change', async () => {
  const mine = ++picked, f = $('treeFile').files[0];
  info = null;
  if (f && f.size <= MAX_FILE_MB * 1048576) {
    const found = await f.arrayBuffer().then(b => inspect(new Uint8Array(b)), () => ({ kind: null }));
    if (mine !== picked) return;            // another file was chosen meanwhile
    info = found;
  }
  $('treeFileErr').textContent = f ? fileProblem() : '';
  render();
});

['senderName', 'senderEmail'].forEach(id => $(id).addEventListener('input', () => { $(id + 'Err').textContent = ''; }));

$('fileForm').addEventListener('submit', async e => {
  e.preventDefault();
  if (busy) return;
  const problems = [
    ['treeFile', fileProblem()],
    ['senderName', $('senderName').value.trim() ? '' : t('Enter your name.', 'તમારું નામ લખો.')],
    ['senderEmail', /^\S+@\S+\.\S+$/.test($('senderEmail').value.trim()) ? '' : t('Enter your email, so the curator can ask you questions.', 'ઈ-મેઈલ લખો, જેથી સંચાલક પ્રશ્નો પૂછી શકે.')],
  ];
  problems.forEach(([id, text]) => { $(id + 'Err').textContent = text; });
  const bad = problems.find(p => p[1]);
  if (bad) { $(bad[0]).focus(); return; }

  busy = true; $('sendErr').textContent = ''; render();
  const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 180000);
  try {
    const f = $('treeFile').files[0], bytes = new Uint8Array(await f.arrayBuffer());
    const { kind } = inspect(bytes);
    const body = new URLSearchParams({
      action: 'file', file_name: f.name.replace(/\.[^.]*$/, '') + '.' + kind, data: toBase64(bytes),
      submitter_name: $('senderName').value.trim(), submitter_email: $('senderEmail').value.trim(), notes: $('fileNotes').value.trim(),
    });
    const reply = JSON.parse(await (await fetch(SHEET_ENDPOINT, { method: 'POST', body, signal: stop.signal })).text());
    if (reply.status !== 'ok' || !reply.file) throw new Error(reply.msg || 'not received');
    $('sendForm').hidden = true; $('sendForm').classList.remove('active');
    $('sendDone').hidden = false; $('sendDone').classList.add('active');
    $('doneTitle').focus();
  } catch (err) {
    console.warn('File not sent:', err.message);
    $('sendErr').textContent = t('We couldn’t confirm that your file was received. Check your internet connection and try again, or email it to bhakta.family.tree@gmail.com.',
      'ફાઇલ મળી કે નહીં તેની ખાતરી થઈ નથી. ઇન્ટરનેટ તપાસીને ફરી પ્રયત્ન કરો, અથવા bhakta.family.tree@gmail.com પર ઈ-મેઈલ કરો.');
  } finally { clearTimeout(timer); busy = false; render(); }
});

SiteLang.init($('langToggle'));
SiteLang.onChange(() => { document.querySelectorAll('.field-error').forEach(el => { el.textContent = ''; }); render(); });
render();
