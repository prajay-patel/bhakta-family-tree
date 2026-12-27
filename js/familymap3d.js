/**
 * familymap3d.js — the map of families in 3D, for viewer.html: a family is a
 * name in space and every marriage between two families is a line. Turning it
 * pulls apart lines that cross in the flat map.
 *
 * It is drawn on a plain canvas, with no 3D library: a map has some tens of
 * families, and names stay sharp. Nothing is drawn while nothing moves.
 *
 *   placeFamilies(sizes, ties) → [[x, y, z]…], within about 1 of the middle
 *       sizes = people in each family; ties = [[a, b, marriages]…] by position
 *   projector({ yaw, pitch, zoom, pivot, box }) → ([x, y, z]) → { x, y, s }
 *       box = the part of the screen to fill: { left, top, width, height }
 *       s = how large something is drawn there: 1 in the middle, more in front
 *   FamilyMap3D(host, { words, onOpen, clear }) → { show(data), hide(), zoomBy(f), reset() }
 *       clear() = the height of the buttons over the top of the map
 *       data = { families: [{ key, name, note, hue }], sizes,
 *                ties: [{ a, b, couples: [{ text, family, person }] }], current }
 */
const MAP3D_EYE = 3.4;       // how far away the eye is, in radii of the map
const MAP3D_DOT = 5;

function placeFamilies(sizes, ties) {
  const n = sizes.length;
  const joined = new Set(ties.flatMap(([a, b]) => [a, b]));
  // Evenly over a ball to begin with, so the same tree always gives the same map
  const at = sizes.map((_, i) => {
    const y = 1 - 2 * (i + .5) / n, r = Math.sqrt(1 - y * y), turn = i * Math.PI * (3 - Math.sqrt(5));
    return [Math.cos(turn) * r, y, Math.sin(turn) * r];
  });
  const STEPS = 400, apart = 1.5 / Math.cbrt(Math.max(1, n));
  for (let step = 0; step < STEPS; step++) {
    const push = at.map(() => [0, 0, 0]), most = .12 * (1 - step / STEPS) + .002;
    for (let i = 0; i < n; i++) for (let j = 0; j < i; j++) {
      const d = [0, 1, 2].map(k => at[i][k] - at[j][k]), far2 = d[0] * d[0] + d[1] * d[1] + d[2] * d[2] + 1e-6;
      const f = apart * apart * apart / far2;
      for (let k = 0; k < 3; k++) { const v = d[k] / Math.sqrt(far2) * f; push[i][k] += v; push[j][k] -= v; }
    }
    ties.forEach(([a, b, count]) => {
      const d = [0, 1, 2].map(k => at[b][k] - at[a][k]), far = Math.hypot(...d);
      const f = far * far / apart * (.12 + .04 * Math.min(4, count));
      for (let k = 0; k < 3; k++) { const v = d[k] / (far || 1) * f; push[a][k] += v; push[b][k] -= v; }
    });
    at.forEach((p, i) => {
      const hold = joined.has(i) ? .25 : .5;
      for (let k = 0; k < 3; k++) push[i][k] -= p[k] * hold;
      const len = Math.hypot(...push[i]) || 1;
      for (let k = 0; k < 3; k++) p[k] += push[i][k] / len * Math.min(len * .1, most);
    });
  }
  const mid = [0, 1, 2].map(k => at.reduce((sum, p) => sum + p[k], 0) / (n || 1));
  if (n < 2) return at.map(() => [0, 0, 0]);
  // Spread through the whole ball: one family far out would leave the rest in a heap
  const out = at.map(p => p.map((v, k) => v - mid[k])), far = out.map(p => Math.hypot(...p) || 1e-6);
  const rank = far.map((_, i) => i).sort((a, b) => far[a] - far[b]);
  rank.forEach((i, at) => { const to = .35 * far[i] / far[rank[n - 1]] + .65 * Math.cbrt((at + 1) / n); out[i] = out[i].map(v => v / far[i] * to); });
  return out;
}

function projector({ yaw, pitch, zoom, pivot, box }) {
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
  // A phone's map is stretched upwards and a computer's sideways
  const across = Math.max(90, box.width / 2 - 85), down = Math.max(90, box.height / 2 - 35), least = Math.min(across, down);
  const rx = Math.min(across, least * 1.7) * zoom * .95, ry = Math.min(down, least * 1.7) * zoom * .95;
  return ([px, py, pz]) => {
    const x = px - pivot[0], y = py - pivot[1], z = pz - pivot[2];
    const x1 = x * cy + z * sy, z1 = z * cy - x * sy;
    const y2 = y * cp - z1 * sp, z2 = z1 * cp + y * sp;
    const s = MAP3D_EYE / Math.max(.6, MAP3D_EYE - z2);
    return { x: box.left + box.width / 2 + x1 * s * rx, y: box.top + box.height / 2 + y2 * s * ry, s };
  };
}

// Which names have room, taking the families in order: Set of positions in `spots`.
// spots = [{ x, y, w, h }]; a name may cover a little of another's edge.
function namesWithRoom(spots, order) {
  const kept = [];
  order.forEach(i => {
    const a = spots[i];
    if (!kept.some(j => { const b = spots[j]; return Math.abs(a.x - b.x) < (a.w + b.w) / 2 - 4 && Math.abs(a.y - b.y) < (a.h + b.h) / 2 - 2; })) kept.push(i);
  });
  return new Set(kept);
}

// Turning and zooming a 3D view with the mouse, fingers and keys: the map of
// families, and the whole tree in js/tree3d.js.
//   view = { yaw, pitch, zoom }, changed here; under(x, y) = what is there, -1 for nothing
//   touched() = someone took over; move() = draw again; held(n) = fingers down
function turnByHand(canvas, { view, zoomTo, touched, move, under, onTap, onDouble, onEscape, onHover, held }) {
  const fingers = new Map();
  let moved = 0, spread = 0;
  const inside = e => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const gap = () => { const [a, b] = [...fingers.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
  const tilt = by => { view.pitch = Math.max(-1.4, Math.min(1.4, view.pitch + by)); };
  canvas.addEventListener('pointerdown', e => {
    canvas.setPointerCapture(e.pointerId);
    if (!fingers.size) moved = 0;
    fingers.set(e.pointerId, inside(e));
    held(fingers.size);
    if (fingers.size === 2) { spread = gap(); moved = 99; }
    touched();
  });
  canvas.addEventListener('pointermove', e => {
    if (!fingers.has(e.pointerId)) {
      const there = under(...inside(e));
      canvas.style.cursor = there >= 0 ? 'pointer' : 'grab';
      if (onHover) onHover(there);
      return;
    }
    const [x, y] = inside(e), [x0, y0] = fingers.get(e.pointerId);
    fingers.set(e.pointerId, [x, y]);
    if (fingers.size === 1) {
      moved += Math.hypot(x - x0, y - y0);
      if (moved < 5) return;
      view.yaw += (x - x0) * .007;
      tilt((y0 - y) * .007);
    } else if (fingers.size === 2) { const now = gap(); zoomTo(view.zoom * now / (spread || now)); spread = now; }
    move();
  });
  const lift = e => {
    if (!fingers.delete(e.pointerId)) return;
    held(fingers.size);
    if (e.type === 'pointerup' && moved < 5) onTap(under(...inside(e)));
  };
  canvas.addEventListener('pointerup', lift);
  canvas.addEventListener('pointercancel', lift);
  canvas.addEventListener('pointerleave', () => { if (onHover) onHover(-1); });
  canvas.addEventListener('dblclick', e => { if (onDouble) onDouble(under(...inside(e))); });
  canvas.addEventListener('wheel', e => { e.preventDefault(); touched(); zoomTo(view.zoom * Math.exp(-e.deltaY * .0015)); move(); }, { passive: false });
  // The page pinches the flat tree on these
  ['touchstart', 'touchmove'].forEach(t => canvas.addEventListener(t, e => e.stopPropagation(), { passive: true }));
  canvas.addEventListener('keydown', e => {
    const turn = { ArrowLeft: [-.12, 0], ArrowRight: [.12, 0], ArrowUp: [0, .1], ArrowDown: [0, -.1] }[e.key];
    if (turn) { view.yaw += turn[0]; tilt(turn[1]); }
    else if (e.key === '+' || e.key === '=') zoomTo(view.zoom * 1.2);
    else if (e.key === '-') zoomTo(view.zoom / 1.2);
    else if (e.key === 'Escape') { onEscape(); return; }
    else return;
    e.preventDefault(); touched(); move();
  });
}

// The visitor's palette (js/theme.js), and how to mix two of its colours
function colours3d() {
  const css = getComputedStyle(document.documentElement), get = name => css.getPropertyValue(`--${name}`).trim();
  const branches = Array.from({ length: 9 }, (_, i) => ({ c: get(`branch-${i + 1}`), on: get(`on-branch-${i + 1}`) }));
  const primary = get('forest-bg'), onPrimary = get('on-primary');
  return { page: get('parchment'), ink: get('ink'), soft: get('ink-soft'), gold: get('gold'), box: get('surface'), line: get('parchment-d'), strong: get('forest'),
           fill: hue => (hue ? branches[(hue - 1) % 9].c : primary), on: hue => (hue ? branches[(hue - 1) % 9].on : onPrimary) };
}
const rgb3d = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const mix3d = (a, b, share) => { const p = rgb3d(a), q = rgb3d(b); return `rgb(${p.map((v, i) => Math.round(v * share + q[i] * (1 - share))).join(',')})`; };

function FamilyMap3D(host, { words, onOpen, clear }) {
  const canvas = host.querySelector('canvas'), pen = canvas.getContext('2d');
  const card = host.querySelector('.map3d-card'), hint = host.querySelector('.map3d-hint'), list = host.querySelector('.map3d-list');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  let data = null, places = [], beside = [], chosen = -1, colours = null, frame = 0, last = 0, drawnFor = '';
  let W = 0, H = 0, spots = [], shownNames = [];
  const view = { yaw: 0, pitch: -.25, zoom: 1, pivot: [0, 0, 0] };
  let wanted = null;          // where the middle of the view is going, and how close
  let closer = 1;
  let facing = null;          // the way round it is turning to
  let turning = 0;            // how much of the slow turn at the start is left
  let fingers = 0;            // how many are on the map

  const mix = mix3d, readColours = () => { colours = colours3d(); };
  const fill = hue => colours.fill(hue), onFill = hue => colours.on(hue);
  document.addEventListener('bft-theme-change', () => { if (data) { readColours(); draw(); } });

  // ── Drawing ──
  const font = (weight, size) => `${weight} ${size}px Inter, "Noto Sans Gujarati", sans-serif`;
  const measure = () => {
    data.families.forEach(f => {
      pen.font = font(600, 14);
      const name = pen.measureText(f.name).width;
      pen.font = font(400, 11.5);
      f.w = Math.max(name, pen.measureText(f.note).width) + 24;
      f.h = 42;
    });
  };
  const resize = () => {
    const w = host.clientWidth, h = host.clientHeight, dots = Math.min(2, devicePixelRatio || 1);
    if (!w || !h) return;
    W = w; H = h;
    canvas.width = Math.round(W * dots); canvas.height = Math.round(H * dots);
    pen.setTransform(dots, 0, 0, dots, 0, 0);
    draw();
  };
  new ResizeObserver(resize).observe(host);

  const lit = i => chosen < 0 || i === chosen || beside[chosen].has(i);
  // What the buttons at the top and the card leave free
  const place = turn => {
    const top = clear(), phone = W < 700, open = !card.hidden;
    return projector({ ...view, ...turn, box: { left: 0, top, width: W - (open && !phone ? card.offsetWidth + 12 : 0), height: H - top - (open && phone ? card.offsetHeight : phone ? 60 : 10) } });
  };
  const nameSize = s => Math.max(.78, Math.min(1.15, s)) * (W < 700 ? .85 : 1);
  const spotsFor = to => places.map((p, i) => { const q = to(p), k = nameSize(q.s), f = data.families[i]; return { ...q, k, w: f.w * k, h: f.h * k }; });
  const nearestFirst = at => at.map((_, i) => i).sort((a, b) => (b === chosen) - (a === chosen) || lit(b) - lit(a) || at[b].s - at[a].s);

  function draw() {
    if (!data || !W) return;
    if (!colours) readColours();
    spots = spotsFor(place());
    const order = nearestFirst(spots), names = namesWithRoom(spots, chosen < 0 ? order : order.filter(lit));
    pen.clearRect(0, 0, W, H);
    pen.lineCap = 'round';
    // Lines from back to front, each with an edge in the page's colour, so one passes over another
    const fade = s => Math.max(.3, Math.min(1, .3 + (s - .78) * 1.3));
    data.ties.map(t => ({ ...t, s: (spots[t.a].s + spots[t.b].s) / 2, on: chosen >= 0 && (t.a === chosen || t.b === chosen) }))
      .sort((p, q) => p.on - q.on || p.s - q.s).forEach(t => {
        const a = spots[t.a], b = spots[t.b], wide = (1.3 + Math.min(5, t.couples.length) * .7) * t.s * (t.on ? 1.5 : 1);
        const path = new Path2D();
        path.moveTo(a.x, a.y); path.lineTo(b.x, b.y);
        pen.strokeStyle = colours.page; pen.lineWidth = wide + 4; pen.stroke(path);
        pen.strokeStyle = t.on ? fill(data.families[t.a === chosen ? t.b : t.a].hue) : mix(colours.gold, colours.page, chosen >= 0 ? .22 : fade(t.s) * .85);
        pen.lineWidth = wide; pen.stroke(path);
      });
    shownNames = [];
    order.reverse().sort((a, b) => names.has(a) - names.has(b)).forEach(i => {   // dots under names
      const p = spots[i], f = data.families[i];
      if (!names.has(i)) {
        pen.beginPath(); pen.arc(p.x, p.y, MAP3D_DOT * p.s, 0, 7);
        pen.fillStyle = mix(fill(f.hue), colours.page, chosen >= 0 && !lit(i) ? .45 : .8); pen.fill();
        return;
      }
      const share = i === chosen ? 1 : Math.max(.62, Math.min(1, .62 + (p.s - .8) * .9));
      pen.save();
      pen.translate(p.x, p.y); pen.scale(p.k, p.k);
      pen.beginPath(); pen.roundRect(-f.w / 2, -f.h / 2, f.w, f.h, 14);
      pen.fillStyle = share > .8 ? fill(f.hue) : mix(fill(f.hue), colours.page, .22); pen.fill();
      pen.strokeStyle = i === chosen ? colours.gold : share > .8 ? colours.page : fill(f.hue); pen.lineWidth = i === chosen ? 3 : 1.5; pen.stroke();
      pen.fillStyle = share > .8 ? onFill(f.hue) : colours.ink;
      pen.textAlign = 'center'; pen.textBaseline = 'middle';
      pen.font = font(600, 14); pen.fillText(f.name, 0, -7);
      pen.font = font(400, 11.5); pen.fillText(f.note, 0, 10);
      pen.restore();
      shownNames.push(i);
    });
  }

  // ── Moving. It stops when nothing changes, to spare the battery ──
  function tick(now) {
    frame = 0;
    if (!data) return;
    const dt = Math.min(50, now - (last || now));
    last = now;
    let more = false;
    if (turning > 0 && !fingers) { const by = Math.min(turning, dt * .00026); view.yaw += by; turning -= by; more = turning > 0; }
    if (facing) {
      const step = still.matches ? 1 : 1 - Math.exp(-dt / 140), by = turned(facing.yaw), up = facing.pitch - view.pitch;
      view.yaw += by * step; view.pitch += up * step;
      if (Math.abs(by) + Math.abs(up) < .004) facing = null; else more = true;
    }
    if (wanted) {
      const step = still.matches ? 1 : 1 - Math.exp(-dt / 110);
      let far = 0;
      view.pivot = view.pivot.map((v, k) => { const d = wanted[k] - v; far = Math.max(far, Math.abs(d)); return v + d * step; });
      view.zoom += (closer - view.zoom) * step;
      if (far < .002 && Math.abs(closer - view.zoom) < .004) { view.pivot = wanted; wanted = null; } else more = true;
    }
    draw();
    if (more) move(); else last = 0;
  }
  function move() { if (!frame && data && !host.hidden) frame = requestAnimationFrame(tick); }
  const touched = () => { turning = 0; facing = null; hint.hidden = true; };

  // The shortest turn from here to there
  const turned = yaw => Math.atan2(Math.sin(yaw - view.yaw), Math.cos(yaw - view.yaw));

  // The way round that leaves the most names in the clear, or the most of the chosen family's
  function bestSide() {
    let best = view, most = -Infinity;
    for (const pitch of [-.25, .1, -.55]) for (let i = 0; i < 24; i++) {
      const turn = { yaw: i * Math.PI / 12, pitch }, at = spotsFor(place(turn)), order = nearestFirst(at).filter(lit);
      const n = namesWithRoom(at, order).size - Math.abs(turned(turn.yaw)) * .3;
      if (n > most) { most = n; best = turn; }
    }
    return best;
  }

  // ── Choosing a family ──
  function choose(i) {
    chosen = i;
    touched();
    // Close enough to fill the screen with the family and the ones it married into
    const all = places.filter((_, j) => i >= 0 && lit(j)), mid = [0, 1, 2].map(k => all.reduce((sum, p) => sum + p[k], 0) / (all.length || 1));
    wanted = i < 0 ? [0, 0, 0] : mid;
    closer = i < 0 ? 1 : Math.max(1, Math.min(2.4, .95 / Math.max(.1, ...all.map(p => Math.hypot(...p.map((v, k) => v - mid[k]))))));
    card.hidden = i < 0;
    if (i < 0) { move(); return; }
    fillCard(i);
    const from = { ...view };
    Object.assign(view, { pivot: wanted, zoom: closer });
    facing = bestSide();
    Object.assign(view, from);
    move();
  }
  function fillCard(i) {
    const f = data.families[i], add = (parent, tag, text, cls) => { const el = document.createElement(tag); el.textContent = text; if (cls) el.className = cls; parent.append(el); return el; };
    card.replaceChildren();
    const top = add(card, 'div', '', 'map3d-top');
    add(top, 'strong', f.name);
    const shut = add(top, 'button', '✕', 'map3d-shut');
    shut.type = 'button';
    shut.setAttribute('aria-label', words.close());
    shut.onclick = () => { choose(-1); canvas.focus({ preventScroll: true }); };
    add(card, 'div', f.note, 'map3d-note');
    const open = add(card, 'button', words.open(), 'map3d-open');
    open.type = 'button';
    open.onclick = () => onOpen(f.key);
    const theirs = data.ties.filter(t => t.a === i || t.b === i).sort((p, q) => q.couples.length - p.couples.length);
    add(card, 'div', theirs.length ? words.connected(theirs.length) : words.alone(), 'map3d-note');
    theirs.forEach(t => {
      const j = t.a === i ? t.b : t.a, row = add(card, 'div', '', 'map3d-row');
      const go = add(row, 'button', data.families[j].name, 'map3d-go');
      go.type = 'button';
      go.style.borderColor = fill(data.families[j].hue);
      go.onclick = () => choose(j);
      const FEW = 4, couple = c => { const b = add(row, 'button', c.text, 'map3d-couple'); b.type = 'button'; b.onclick = () => onOpen(c.family, c.person); };
      const first = t.couples.length > FEW + 1 ? t.couples.slice(0, FEW) : t.couples;
      first.forEach(couple);
      if (first.length < t.couples.length) {
        const rest = add(row, 'button', words.more(t.couples.length - first.length), 'map3d-couple');
        rest.type = 'button';
        rest.onclick = () => { rest.remove(); t.couples.slice(first.length).forEach(couple); };
      }
    });
    card.scrollTop = 0;
  }
  const familyAt = (x, y) => {
    const named = shownNames.slice().reverse().find(i => Math.abs(x - spots[i].x) < spots[i].w / 2 + 3 && Math.abs(y - spots[i].y) < spots[i].h / 2 + 3);
    if (named !== undefined) return named;
    let best = -1, least = 16;
    spots.forEach((p, i) => { const far = Math.hypot(p.x - x, p.y - y); if (far < least) { least = far; best = i; } });
    return best;
  };

  const zoomTo = z => { closer = view.zoom = Math.max(.5, Math.min(5, z)); };
  turnByHand(canvas, {
    view, zoomTo, touched, move, under: familyAt,
    onTap: i => { if (i >= 0 || chosen >= 0) choose(i); },
    onDouble: i => { if (i >= 0) onOpen(data.families[i].key); },
    onEscape: () => { if (chosen >= 0) choose(-1); },
    held: n => { fingers = n; },
  });

  // Every family is also a button for keyboards and screen readers
  function fillList() {
    list.replaceChildren(...data.families.map((f, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = `${f.name}, ${f.note}`;
      b.onfocus = () => choose(i);
      b.onclick = () => onOpen(f.key);
      return b;
    }));
  }

  if (document.fonts) document.fonts.ready.then(() => { if (data) { measure(); draw(); } });

  return {
    show(next) {
      host.hidden = false;
      const same = JSON.stringify([next.sizes, next.ties.map(t => [t.a, t.b, t.couples.length]), next.families.map(f => f.key)]);
      const kept = chosen >= 0 && data ? data.families[chosen].key : null;
      data = next;
      readColours();
      measure();
      beside = data.families.map(() => new Set());
      data.ties.forEach(t => { beside[t.a].add(t.b); beside[t.b].add(t.a); });
      fillList();
      if (same === drawnFor) {                       // back again, or in the other language
        if (kept !== null) fillCard(chosen);
        resize();
        move();
        return;
      }
      drawnFor = same;
      places = placeFamilies(data.sizes, data.ties.map(t => [t.a, t.b, t.couples.length]));
      chosen = -1; card.hidden = true; hint.hidden = false;
      Object.assign(view, { zoom: 1, pivot: [0, 0, 0] });
      wanted = null;
      resize();
      Object.assign(view, bestSide());
      turning = still.matches ? 0 : 2 * Math.PI;
      last = 0;
      draw();
      move();
    },
    hide() { host.hidden = true; cancelAnimationFrame(frame); frame = last = 0; },
    zoomBy(f) { touched(); zoomTo(view.zoom * f); move(); },
    reset() { touched(); choose(-1); Object.assign(view, { zoom: 1, pivot: [0, 0, 0] }); facing = bestSide(); },
    // For measuring: one frame, seen from this way round
    look(yaw, pitch) { turning = 0; Object.assign(view, { yaw, pitch }); draw(); return { spots, named: shownNames.length }; },
    choose,
  };
}

if (typeof module !== 'undefined') module.exports = { placeFamilies, projector, namesWithRoom, turnByHand };
