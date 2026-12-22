/**
 * photo.js — optional photo for a person on the form (index.html, add.html).
 * ─────────────────────────────────────────────────────────────
 * The person crops the photo IN THE BROWSER (js/cropper.js, preset
 * "person": a 1200×1200 square, under 600 KB) before it is sent, so every
 * photo arrives the same shape and size. Files over 15 MB are refused. It is sent with the
 * submission to the curator's Apps Script, which saves it to a "Pending"
 * folder in the curator's Google Drive. Approved photos go into the
 * curator's private family archive; they are not published on the site.
 *
 *   PhotoField.attach('pPhotoField', 'p')   // build the field in a container
 *   PhotoField.get('p')     → { data: <base64 jpeg>, w, h, consent } | null
 *   PhotoField.check('p')   → '' or an error message (consent missing)
 *   PhotoField.set('p', photo) / PhotoField.clear('p')
 */
const PhotoField = (() => {
  const PRESET = Object.assign({ maxInputMB: 15 }, THUMBNAIL_PRESETS.person);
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
          <span class="photo-acts">
            <button type="button" class="photo-remove" id="${prefix}PhotoRecrop" hidden>${t('Adjust crop', 'ફરી ગોઠવો')}</button>
            <button type="button" class="photo-remove" id="${prefix}PhotoRemove" hidden>${t('Remove', 'દૂર કરો')}</button>
          </span>
          <label class="photo-consent" id="${prefix}PhotoConsentRow" hidden>
            <input type="checkbox" id="${prefix}PhotoConsent"/>
            ${t('This is a photo of this person, and I have permission to share it with the family.', 'આ આ વ્યક્તિનો ફોટો છે અને મને પરિવાર સાથે શેર કરવાની પરવાનગી છે.')}
          </label>
          <span class="field-hint">${t(`A clear photo of their face works best. You'll crop it to a square (${PRESET.width}×${PRESET.height} px); files up to ${PRESET.maxInputMB} MB.`, `ચહેરો સ્પષ્ટ દેખાય તેવો ફોટો. ચોરસમાં કાપશો; ${PRESET.maxInputMB} MB સુધી.`)}</span>
          <span class="field-hint">${t('Photos are kept in a private family archive and are not shown on this website. The curator approves each one first.', 'ફોટા ખાનગી પારિવારિક સંગ્રહમાં રાખવામાં આવે છે અને આ વેબસાઇટ પર બતાવવામાં આવતા નથી.')}</span>
          <span class="field-error" id="${prefix}PhotoErr"></span>
        </div>
      </div>`;
    fields[prefix] = { photo: null, file: null };
    const input = box.querySelector(`#${prefix}PhotoInput`);
    input.addEventListener('change', () => {
      const file = input.files && input.files[0];
      input.value = '';
      if (file) crop(prefix, file);
    });
    box.querySelector(`#${prefix}PhotoRecrop`).addEventListener('click', () => { if (fields[prefix].file) crop(prefix, fields[prefix].file); });
    box.querySelector(`#${prefix}PhotoRemove`).addEventListener('click', () => clear(prefix));
  }

  // Open the cropper; keep the original so the crop can be adjusted later
  async function crop(prefix, file) {
    const err = document.getElementById(prefix + 'PhotoErr');
    err.textContent = '';
    if (!/^image\//.test(file.type) && !/\.(jpe?g|png|webp|gif|heic|heif)$/i.test(file.name)) { err.textContent = 'Please choose an image file.'; return; }
    try {
      const out = await ImageCropper.open(file, Object.assign({}, PRESET, {
        title: 'Crop the photo',
        hint: 'Drag to move, use the slider (or pinch) to zoom. Centre the face in the circle.' }));
      if (!out) return;                                   // cancelled: keep whatever was there
      const consent = !!(fields[prefix].photo && document.getElementById(prefix + 'PhotoConsent').checked && fields[prefix].file === file);
      set(prefix, Object.assign(out, { consent, _file: file }));   // _file: original, for "Adjust crop" (never sent)
    } catch (e) {
      err.textContent = e.message === 'too-large'
        ? `That file is too large — please choose one under ${PRESET.maxInputMB} MB.`
        : 'This photo couldn’t be read. Try a JPEG or PNG (on iPhone, “Most Compatible” format).';
    }
  }

  function set(prefix, photo) {
    const f = fields[prefix]; if (!f) return;
    f.photo = photo || null;
    f.file = (photo && photo._file) || null;
    const q = id => document.getElementById(prefix + id);
    const prev = q('PhotoPreview');
    prev.innerHTML = photo ? `<img alt="" src="data:image/jpeg;base64,${photo.data}"/>` : '📷';
    q('PhotoRemove').hidden = !photo;
    q('PhotoRecrop').hidden = !(photo && f.file);
    q('PhotoConsentRow').hidden = !photo;
    q('PhotoConsent').checked = !!(photo && photo.consent);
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
