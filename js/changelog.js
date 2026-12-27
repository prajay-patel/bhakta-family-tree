/**
 * changelog.js — shows CHANGELOG.md on the What's new page.
 * ─────────────────────────────────────────────────────────
 * Reads only the Markdown that file uses: ## headings, paragraphs, "- " lists
 * and **bold**, one line each. A heading such as "## 1.9.075: The tree in 3D"
 * gets its version number on a line of its own. If the file can't be loaded,
 * the link to GitHub already on the page stays.
 */
(function () {
  'use strict';

  SiteLang.init(document.getElementById('langToggle'));

  function el(tag, text) {
    const e = document.createElement(tag);
    // Odd pieces are what was between ** and **
    text.split('**').forEach((piece, i) => {
      if (!piece) return;
      if (i % 2) e.appendChild(document.createElement('strong')).textContent = piece;
      else e.append(piece);
    });
    return e;
  }

  function heading(text) {
    const m = text.match(/^(\d+\.\d+\.\d+): (.+)$/);
    const h = el('h2', m ? m[2] : text);
    if (m) {
      const v = document.createElement('span');
      v.className = 'ver';
      v.textContent = 'Version ' + m[1];
      h.prepend(v);
      h.id = 'v' + m[1];
    }
    return h;
  }

  function render(md) {
    const out = document.createDocumentFragment();
    let list = null;
    md.split(/\r?\n/).forEach(line => {
      if (line.startsWith('- ')) {
        list = list || out.appendChild(document.createElement('ul'));
        list.append(el('li', line.slice(2)));
        return;
      }
      if (!line.trim()) return;
      list = null;
      if (line.startsWith('# ')) return;   // the page has its own title
      out.append(line.startsWith('## ') ? heading(line.slice(3)) : el('p', line));
    });
    return out;
  }

  fetch('CHANGELOG.md', { cache: 'no-cache' })
    .then(r => { if (!r.ok) throw new Error(r.status); return r.text(); })
    .then(md => {
      if (!md.startsWith('# Changelog')) throw new Error('not the changelog');
      document.getElementById('changes').replaceChildren(render(md));
      const target = location.hash && document.getElementById(location.hash.slice(1));
      if (target) target.scrollIntoView();
    })
    .catch(e => console.warn('Changelog not loaded:', e));
})();
