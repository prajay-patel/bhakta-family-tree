/**
 * cropper.js — reusable image cropper for thumbnails.
 * ─────────────────────────────────────────────────────────────
 * Opens a dialog where the person drags the picture into a fixed frame,
 * zooms (slider, mouse wheel or pinch) and can rotate it 90°. Returns a
 * JPEG of an exact size, kept under a byte limit by lowering quality.
 *
 *   const out = await ImageCropper.open(file, {
 *     width: 600, height: 600,      // output size in px (also sets the frame's shape)
 *     maxBytes: 200 * 1024,         // output limit; quality is lowered to fit
 *     maxInputMB: 15,               // larger files are refused before opening
 *     guide: 'circle',              // 'circle' (face guide) | 'none'
 *     title: 'Crop the photo', hint: 'Drag to centre the face…',
 *   });
 *   // → { data: <base64 JPEG>, w, h, bytes }   or null if cancelled
 *   // throws Error('too-large' | 'not-image' | 'unreadable')
 *
 * Use THUMBNAIL_PRESETS for consistent sizes across the site.
 */
const THUMBNAIL_PRESETS = {
  person:  { width: 1200, height: 1200, maxBytes: 600 * 1024, guide: 'circle' },  // person photo (form → private archive)
  avatar:  { width: 160, height: 160, maxBytes: 24 * 1024,  guide: 'circle' },   // small round icon, e.g. tree nodes
  banner:  { width: 1200, height: 400, maxBytes: 300 * 1024, guide: 'none' },    // wide images, e.g. a village or family photo
};

const ImageCropper = (() => {
  let css = false;
  function injectCss() {
    if (css) return; css = true;
    const s = document.createElement('style');
    s.textContent = `
      .crp-back{position:fixed;inset:0;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center;z-index:3000;padding:12px}
      .crp-box{background:var(--surface,#fff);color:var(--ink,#1c1a14);border-radius:12px;width:min(420px,100%);padding:1rem 1.1rem;box-shadow:0 10px 40px rgba(0,0,0,.3);font-family:'Inter',sans-serif}
      .crp-box h2{font-family:'Playfair Display',serif;font-size:1.05rem;margin:0 0 .25rem}
      .crp-hint{font-size:.78rem;color:var(--ink-soft,#4a4438);margin:0 0 .7rem;line-height:1.45}
      .crp-stage{position:relative;width:100%;overflow:hidden;border-radius:8px;background:#222;touch-action:none;cursor:grab;user-select:none}
      .crp-stage.drag{cursor:grabbing}
      .crp-stage canvas{display:block;width:100%;height:100%}
      .crp-guide{position:absolute;inset:0;pointer-events:none}
      .crp-row{display:flex;align-items:center;gap:.6rem;margin-top:.7rem;font-size:.78rem;color:var(--ink-soft,#4a4438)}
      .crp-row input[type=range]{flex:1;accent-color:var(--gold,#c8973a)}
      .crp-btn{font:inherit;font-size:.82rem;padding:.42rem .85rem;border-radius:6px;cursor:pointer;border:1px solid var(--forest,#2d4a3e);background:var(--surface,#fff);color:var(--forest,#2d4a3e)}
      .crp-btn.go{background:var(--forest-bg,#2d4a3e);color:var(--on-primary,#f5efe0)}
      .crp-foot{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;margin-top:.8rem;gap:.5rem}
      .crp-foot>span:last-child{display:flex;gap:.5rem;margin-left:auto}
      .crp-size{font-size:.7rem;color:var(--mist,#a8b8a0)}`;
    document.head.appendChild(s);
  }

  function loadImage(file) {
    return new Promise((ok, bad) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => ok({ img, url });
      img.onerror = () => { URL.revokeObjectURL(url); bad(new Error('unreadable')); };
      img.src = url;
    });
  }

  // Encode a canvas as JPEG under maxBytes (lowering quality step by step)
  function encode(canvas, maxBytes) {
    let q = 0.9, data, bytes;
    do {
      data = canvas.toDataURL('image/jpeg', q).split(',')[1];
      bytes = Math.floor(data.length * 3 / 4);
      q -= 0.08;
    } while (bytes > maxBytes && q > 0.35);
    return { data, bytes };
  }

  async function open(file, options) {
    const o = Object.assign({ width: 600, height: 600, maxBytes: 200 * 1024, maxInputMB: 15, guide: 'circle',
      title: 'Crop the photo', hint: 'Drag to move, use the slider (or pinch) to zoom. Centre the face in the circle.' }, options || {});
    if (!file) return null;
    if (file.size > o.maxInputMB * 1024 * 1024) throw new Error('too-large');
    if (file.type && !/^image\//.test(file.type)) throw new Error('not-image');
    injectCss();
    const { img, url } = await loadImage(file);

    return new Promise(resolve => {
      const back = document.createElement('div');
      back.className = 'crp-back';
      back.setAttribute('role', 'dialog'); back.setAttribute('aria-modal', 'true'); back.setAttribute('aria-label', o.title);
      back.innerHTML = `
        <div class="crp-box">
          <h2>${o.title}</h2>
          <p class="crp-hint">${o.hint}</p>
          <div class="crp-stage" style="aspect-ratio:${o.width}/${o.height}"><canvas></canvas><svg class="crp-guide" viewBox="0 0 100 ${100 * o.height / o.width}" preserveAspectRatio="none"></svg></div>
          <div class="crp-row">
            <span aria-hidden="true">−</span><input type="range" min="1" max="4" step="0.01" value="1" aria-label="Zoom"/><span aria-hidden="true">+</span>
            <button type="button" class="crp-btn" data-act="rotate" title="Rotate 90°" aria-label="Rotate 90 degrees">⟳</button>
          </div>
          <div class="crp-foot">
            <span class="crp-size">Saved as ${o.width}×${o.height} px, under ${Math.round(o.maxBytes / 1024)} KB</span>
            <span><button type="button" class="crp-btn" data-act="cancel">Cancel</button>
            <button type="button" class="crp-btn go" data-act="use">Use photo</button></span>
          </div>
        </div>`;
      document.body.appendChild(back);
      const stage = back.querySelector('.crp-stage'), canvas = back.querySelector('canvas'), zoomEl = back.querySelector('input');
      const guide = back.querySelector('.crp-guide');
      const gh = 100 * o.height / o.width;
      guide.innerHTML = o.guide === 'circle'
        ? `<defs><mask id="crpm"><rect width="100" height="${gh}" fill="white"/><ellipse cx="50" cy="${gh / 2}" rx="${Math.min(50, gh / 2) * 0.92}" ry="${Math.min(50, gh / 2) * 0.92}" fill="black"/></mask></defs>
           <rect width="100" height="${gh}" fill="rgba(0,0,0,.35)" mask="url(#crpm)"/>
           <ellipse cx="50" cy="${gh / 2}" rx="${Math.min(50, gh / 2) * 0.92}" ry="${Math.min(50, gh / 2) * 0.92}" fill="none" stroke="white" stroke-width=".5" stroke-dasharray="2 1.5"/>`
        : `<rect x=".3" y=".3" width="99.4" height="${gh - 0.6}" fill="none" stroke="white" stroke-width=".5" stroke-dasharray="2 1.5"/>`;

      // View state: image centre offset (in output px) and zoom, plus rotation
      let rot = 0, zoom = 1, cx = 0, cy = 0;
      const W = o.width, H = o.height;
      const dims = () => (rot % 180 === 0) ? [img.naturalWidth, img.naturalHeight] : [img.naturalHeight, img.naturalWidth];
      const baseScale = () => { const [iw, ih] = dims(); return Math.max(W / iw, H / ih); };   // "cover" at zoom 1
      function clamp() {
        const [iw, ih] = dims(), s = baseScale() * zoom;
        const mx = Math.max(0, (iw * s - W) / 2), my = Math.max(0, (ih * s - H) / 2);
        cx = Math.min(mx, Math.max(-mx, cx)); cy = Math.min(my, Math.max(-my, cy));
      }
      function paint(target, w, h) {
        const ctx = target.getContext('2d');
        ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h);
        const k = w / W, s = baseScale() * zoom * k;
        ctx.save();
        ctx.translate(w / 2 + cx * k, h / 2 + cy * k);
        ctx.rotate(rot * Math.PI / 180);
        ctx.drawImage(img, -img.naturalWidth * s / 2, -img.naturalHeight * s / 2, img.naturalWidth * s, img.naturalHeight * s);
        ctx.restore();
      }
      function draw() {
        const r = stage.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
        canvas.width = Math.round(r.width * dpr); canvas.height = Math.round(r.height * dpr);
        paint(canvas, canvas.width, canvas.height);
      }
      clamp(); requestAnimationFrame(draw);

      // Drag (mouse / touch / pen) and pinch
      const pts = new Map();
      let pinch0 = null;
      const toOut = () => W / stage.getBoundingClientRect().width;   // screen px → output px
      stage.addEventListener('pointerdown', e => { stage.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); stage.classList.add('drag');
        if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch0 = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), z: zoom }; } });
      stage.addEventListener('pointermove', e => {
        if (!pts.has(e.pointerId)) return;
        const [px, py] = pts.get(e.pointerId);
        pts.set(e.pointerId, [e.clientX, e.clientY]);
        if (pts.size === 2 && pinch0) {
          const [a, b] = [...pts.values()];
          setZoom(pinch0.z * Math.hypot(a[0] - b[0], a[1] - b[1]) / pinch0.d);
        } else if (pts.size === 1) {
          const k = toOut(); cx += (e.clientX - px) * k; cy += (e.clientY - py) * k; clamp(); draw();
        }
      });
      const up = e => { pts.delete(e.pointerId); if (pts.size < 2) pinch0 = null; if (!pts.size) stage.classList.remove('drag'); };
      stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up);
      stage.addEventListener('wheel', e => { e.preventDefault(); setZoom(zoom * (e.deltaY < 0 ? 1.08 : 1 / 1.08)); }, { passive: false });
      function setZoom(z) { zoom = Math.min(4, Math.max(1, z)); zoomEl.value = zoom; clamp(); draw(); }
      zoomEl.addEventListener('input', () => setZoom(+zoomEl.value));
      window.addEventListener('resize', draw);

      // Keyboard: arrows move, +/- zoom, Esc cancels, Enter uses
      back.addEventListener('keydown', e => {
        const step = 10;
        if (e.key === 'Escape') finish(null);
        else if (e.key === 'Enter' && e.target.tagName !== 'BUTTON') finish(true);
        else if (e.key.startsWith('Arrow') && e.target === stage) {
          e.preventDefault();
          if (e.key === 'ArrowLeft') cx += step; if (e.key === 'ArrowRight') cx -= step;
          if (e.key === 'ArrowUp') cy += step; if (e.key === 'ArrowDown') cy -= step;
          clamp(); draw();
        } else if (e.key === '+' || e.key === '=') setZoom(zoom * 1.1);
        else if (e.key === '-') setZoom(zoom / 1.1);
      });
      stage.tabIndex = 0; stage.setAttribute('aria-label', 'Photo position — drag, or use the arrow keys');

      back.addEventListener('click', e => {
        const act = e.target.closest('[data-act]')?.dataset.act;
        if (act === 'rotate') { rot = (rot + 90) % 360; cx = cy = 0; clamp(); draw(); }
        else if (act === 'cancel') finish(null);
        else if (act === 'use') finish(true);
      });

      function finish(use) {
        let out = null;
        if (use) {
          const c = document.createElement('canvas'); c.width = W; c.height = H;
          paint(c, W, H);
          const enc = encode(c, o.maxBytes);
          out = { data: enc.data, w: W, h: H, bytes: enc.bytes };
        }
        window.removeEventListener('resize', draw);
        URL.revokeObjectURL(url);
        back.remove();
        resolve(out);
      }
      setTimeout(() => back.querySelector('[data-act="use"]').focus(), 30);
    });
  }

  return { open, presets: THUMBNAIL_PRESETS };
})();
