/**
 * photo.js — optional photo for a person on the form (index.html, add.html).
 * ─────────────────────────────────────────────────────────────
 * The photo is shrunk IN THE BROWSER (longest side 1024 px, JPEG) before it
 * is sent, so a 5 MB phone photo goes up as ~150–300 KB. It is sent with the
 * submission to the curator's Apps Script, which saves it to a "Pending"
 * folder in the curator's Google Drive. Nothing is published until the
 * curator approves it, and on the site photos are only visible with the
 * family passphrase.
 *
 *   PhotoField.attach('pPhotoField', 'p')   // build the field in a container
 *   PhotoField.get('p')     → { data: <base64 jpeg>, w, h } | null
 *   PhotoField.check('p')   → '' or an error message (consent missing)
 *   PhotoField.set('p', photo) / PhotoField.clear('p')
 */
const PhotoField = (() => {
  const MAX_SIDE = 1024, QUALITY = 0.85, MAX_INPUT_MB = 25;
  const fields = {};

  function t(en, gu) { return `<span data-en="${en}" data-gu="${gu}">${en}</span>`; }

  function attach(containerId, prefix) {
    const box = document.getElementById(containerId);
    if (!box) return;
    box.classList.add('photo-field');
    box.innerHTML = `
      <label>${t('Photo (optional)', 'ફોટો (વૈકલ્પિક)')}</label>
      <div class="photo-row">
        <div class="photo-preview" id="${prefix}PhotoPreview" aria-hidden="true">📷</div>
        <div class="photo-ctl">
          <label class="btn-ghost photo-pick">
            <input type="file" id="${prefix}PhotoInput" accept="image/*" hidden/>
            <span id="${prefix}PhotoPickText">${t('Choose a photo', 'ફોટો પસંદ કરો')}</span>
          </label>
          <button type="button" class="photo-remove" id="${prefix}PhotoRemove" hidden>${t('Remove', 'દૂર કરો')}</button>
          <label class="photo-consent" id="${prefix}PhotoConsentRow" hidden>
            <input type="checkbox" id="${prefix}PhotoConsent"/>
            ${t('This is a photo of this person, and I have permission to share it with the family.', 'આ આ વ્યક્તિનો ફોટો છે અને મને પરિવાર સાથે શેર કરવાની પરવાનગી છે.')}
          </label>
          <span class="field-hint">${t('Only family members with the family passphrase can see photos. The curator approves each one first.', 'ફોટા ફક્ત પરિવારના પાસફ્રેઝ ધરાવનાર જ જોઈ શકે છે.')}</span>
          <span class="field-error" id="${prefix}PhotoErr"></span>
        </div>
      </div>`;
    fields[prefix] = { photo: null };
    const input = box.querySelector(`#${prefix}PhotoInput`);
    input.addEventListener('change', async () => {
      const file = input.files && input.files[0];
      input.value = '';
      if (!file) return;
      const err = box.querySelector(`#${prefix}PhotoErr`);
      err.textContent = '';
      if (!/^image\//.test(file.type) && !/\.(jpe?g|png|webp|gif|heic|heif)$/i.test(file.name)) { err.textContent = 'Please choose an image file.'; return; }
      if (file.size > MAX_INPUT_MB * 1024 * 1024) { err.textContent = `That file is very large — please choose one under ${MAX_INPUT_MB} MB.`; return; }
      try { set(prefix, await shrink(file)); }
      catch (e) { err.textContent = 'This photo couldn’t be read. Try a JPEG or PNG (on iPhone, “Most Compatible” format).'; }
    });
    box.querySelector(`#${prefix}PhotoRemove`).addEventListener('click', () => clear(prefix));
  }

  // Resize in a canvas → JPEG base64 (no data: prefix)
  async function shrink(file) {
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise((ok, bad) => { const i = new Image(); i.onload = () => ok(i); i.onerror = bad; i.src = url; });
      const s = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
      const w = Math.max(1, Math.round(img.naturalWidth * s)), h = Math.max(1, Math.round(img.naturalHeight * s));
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h);     // transparent PNGs → white, not black
      ctx.drawImage(img, 0, 0, w, h);
      const dataUrl = c.toDataURL('image/jpeg', QUALITY);
      return { data: dataUrl.split(',')[1], w, h };
    } finally { URL.revokeObjectURL(url); }
  }

  function set(prefix, photo) {
    const f = fields[prefix]; if (!f) return;
    f.photo = photo || null;
    const q = id => document.getElementById(prefix + id);
    const prev = q('PhotoPreview');
    prev.innerHTML = photo ? `<img alt="" src="data:image/jpeg;base64,${photo.data}"/>` : '📷';
    q('PhotoRemove').hidden = !photo;
    q('PhotoConsentRow').hidden = !photo;
    if (!photo) q('PhotoConsent').checked = false;
    if (photo && photo.consent) q('PhotoConsent').checked = true;
    q('PhotoPickText').innerHTML = photo ? t('Choose a different photo', 'બીજો ફોટો પસંદ કરો') : t('Choose a photo', 'ફોટો પસંદ કરો');
    q('PhotoErr').textContent = '';
  }
  function clear(prefix) { set(prefix, null); }

  function get(prefix) {
    const f = fields[prefix];
    if (!f || !f.photo) return null;
    return Object.assign({}, f.photo, { consent: !!document.getElementById(prefix + 'PhotoConsent').checked });
  }

  // '' when OK to save; otherwise a message (and it's shown under the field)
  function check(prefix) {
    const p = get(prefix);
    const msg = p && !p.consent ? 'Please tick the box to confirm you have permission to share this photo — or remove it.' : '';
    const err = document.getElementById(prefix + 'PhotoErr');
    if (err) err.textContent = msg;
    return msg;
  }

  return { attach, get, set, clear, check };
})();
