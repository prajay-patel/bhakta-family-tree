/**
 * unlock.js — the "Unlock family details" button and passphrase dialog,
 * shared by viewer.html and map.html. Needs js/treedata.js.
 *
 *   FamilyUnlock.init(buttonEl, data => { ...merge and redraw... })
 *
 * The button stays hidden when the site has no private file. Once unlocked,
 * it becomes "Lock" (forgets the key in this tab and reloads).
 */
const FamilyUnlock = (() => {
  let dlg, onUnlock, btn, unlocked = false;

  function el(tag, attrs, html) {
    const e = document.createElement(tag);
    Object.entries(attrs || {}).forEach(([k, v]) => e.setAttribute(k, v));
    if (html != null) e.innerHTML = html;
    return e;
  }

  function buildDialog() {
    const style = el('style', {}, `
      .fu-back{position:fixed;inset:0;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;z-index:2000;padding:16px}
      .fu-back[hidden]{display:none}
      .fu-box{background:var(--surface,#fff);color:var(--ink,#1c1a14);border-radius:12px;max-width:380px;width:100%;padding:1.2rem 1.3rem;box-shadow:0 10px 40px rgba(0,0,0,.25);font-family:'Inter',sans-serif}
      .fu-box h2{font-family:'Playfair Display',serif;font-size:1.15rem;margin:0 0 .4rem}
      .fu-box p{font-size:.82rem;line-height:1.5;color:var(--ink-soft,#4a4438);margin:0 0 .8rem}
      .fu-box input{width:100%;box-sizing:border-box;font:inherit;font-size:.9rem;padding:.5rem .6rem;border:1px solid var(--parchment-d,#e8dfc8);border-radius:6px;background:var(--parchment,#f5efe0);color:var(--ink,#1c1a14);outline:none}
      .fu-box input:focus{border-color:var(--forest,#2d4a3e)}
      .fu-err{font-size:.78rem;color:var(--rust,#8b3a2a);min-height:1.1em;margin:.35rem 0 .2rem}
      .fu-row{display:flex;gap:.5rem;justify-content:flex-end;margin-top:.5rem}
      .fu-row button{font:inherit;font-size:.82rem;padding:.42rem .9rem;border-radius:6px;cursor:pointer;border:1px solid var(--forest,#2d4a3e);background:var(--surface,#fff);color:var(--forest,#2d4a3e)}
      .fu-row .go{background:var(--forest-bg,#2d4a3e);color:var(--on-primary,#f5efe0)}
      .fu-row button[disabled]{opacity:.6;cursor:wait}
      .fu-show{display:flex;align-items:center;gap:.4rem;font-size:.76rem;color:var(--ink-soft,#4a4438);margin-top:.4rem}`);
    document.head.appendChild(style);
    dlg = el('div', { class: 'fu-back', hidden: '', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'fuTitle' }, `
      <form class="fu-box" autocomplete="off">
        <h2 id="fuTitle">🔒 Unlock family details</h2>
        <p>Photos, full dates, middle and maiden names, birthplaces, where people live now and notes are only shown to family members with the passphrase. Ask the tree curator if you need it. It stays unlocked in this browser tab until you close it.</p>
        <input type="password" id="fuPass" placeholder="Family passphrase" aria-label="Family passphrase" autocomplete="current-password"/>
        <label class="fu-show"><input type="checkbox" id="fuShow" style="width:auto"/> Show passphrase</label>
        <div class="fu-err" id="fuErr" role="alert"></div>
        <div class="fu-row"><button type="button" id="fuCancel">Cancel</button><button type="submit" class="go" id="fuGo">Unlock</button></div>
      </form>`);
    document.body.appendChild(dlg);
    const pass = dlg.querySelector('#fuPass');
    dlg.querySelector('#fuShow').addEventListener('change', e => { pass.type = e.target.checked ? 'text' : 'password'; });
    dlg.querySelector('#fuCancel').addEventListener('click', close);
    dlg.addEventListener('click', e => { if (e.target === dlg) close(); });
    dlg.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
    dlg.querySelector('form').addEventListener('submit', async e => {
      e.preventDefault();
      const go = dlg.querySelector('#fuGo'), err = dlg.querySelector('#fuErr');
      if (!pass.value) { err.textContent = 'Type the family passphrase.'; return; }
      go.disabled = true; go.textContent = 'Unlocking…'; err.textContent = '';
      try {
        const data = await unlockWithPassphrase(pass.value);
        pass.value = '';
        close();
        done(data);
      } catch (ex) {
        err.textContent = ex.message === 'wrong-passphrase' ? 'That passphrase didn’t work — check it and try again.' : 'Couldn’t load the family details file.';
      } finally { go.disabled = false; go.textContent = 'Unlock'; }
    });
  }

  function open() { dlg.hidden = false; setTimeout(() => dlg.querySelector('#fuPass').focus(), 30); }
  function close() { dlg.hidden = true; dlg.querySelector('#fuErr').textContent = ''; btn && btn.focus(); }

  async function done(data) {
    await setPhotoKey(data);
    unlocked = true;
    btn.textContent = btn.textContent.includes('Family') ? '🔓 Lock details' : '🔓 Lock';
    btn.title = 'Hide family details again in this tab';
    btn.classList.add('active');
    onUnlock(data);
  }

  async function init(button, cb) {
    btn = button; onUnlock = cb;
    btn.hidden = true;
    if (!(await fetchPrivateEnvelope())) return;          // no private file on this site
    if (!(window.crypto && crypto.subtle)) return;         // very old browser
    buildDialog();
    btn.hidden = false;
    btn.addEventListener('click', () => {
      if (unlocked) { lockSession(); location.reload(); }
      else open();
    });
    const data = await unlockFromSession();
    if (data) done(data);
  }

  return { init, isUnlocked: () => unlocked };
})();
