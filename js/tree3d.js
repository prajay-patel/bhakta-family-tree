/**
 * tree3d.js — the whole tree in 3D, for viewer.html: everyone is a dot, lines
 * are as thin as they can be, and each family grows outwards from its oldest
 * couple. There are hardly any names until someone is chosen or searched for;
 * then the view moves in on them. It shares its controls and colours with the
 * map of families (js/familymap3d.js).
 *
 *   placePeople(index) → { ids, at, lines, hues, tops, byBranch }
 *       index = familyIndex() from js/families.js
 *       at    = Float32Array of x, y, z for each of ids, most within 1 of the middle
 *       lines = [[from, to, married]…], by position in ids. from can be -1 - k,
 *               a place in `joints` for parents who aren't recorded
 *       hues  = a colour for each person; tops = [{ i, size, hue }], the oldest of each family
 *   Tree3D(host, { nameOf, petKind, picked, clear, onChoose }) → { show, hide, zoomBy, reset, redraw }
 */
const TREE3D_NEAR = 1.7;     // couples closer than this push each other away; parent to child is about 1

function placePeople(index) {
  const units = [...index.units.values()], n = units.length, spot = new Map(units.map((u, i) => [u, i]));
  const at = new Float32Array(n * 3), depth = new Int16Array(n), up = new Int32Array(n).fill(-1), weight = new Float32Array(n).fill(1);
  units.forEach((u, i) => u.kids.forEach(k => { up[spot.get(index.unitOf.get(k))] = i; }));

  // Each family on its own first: children fan out from their parents, away from the grandparents
  const members = index.families.map(f => {
    const list = [spot.get(f.unit)];
    for (let i = 0; i < list.length; i++) units[list[i]].kids.forEach(k => { const j = spot.get(index.unitOf.get(k)); depth[j] = depth[list[i]] + 1; list.push(j); });
    for (let i = list.length - 1; i > 0; i--) weight[up[list[i]]] += weight[list[i]];
    return list;
  });
  const GOLDEN = Math.PI * (3 - Math.sqrt(5));
  members.forEach(list => list.forEach(p => {
    const kids = units[p].kids.map(k => spot.get(index.unitOf.get(k)));
    const g = up[p], out = g < 0 ? [0, 1, 0] : [0, 1, 2].map(k => at[p * 3 + k] - at[g * 3 + k]), l = Math.hypot(...out) || 1;
    out.forEach((v, k) => { out[k] = v / l; });
    const side = Math.abs(out[1]) < .9 ? [out[2], 0, -out[0]] : [0, -out[2], out[1]], sl = Math.hypot(...side) || 1;
    side.forEach((v, k) => { side[k] = v / sl; });
    const third = [out[1] * side[2] - out[2] * side[1], out[2] * side[0] - out[0] * side[2], out[0] * side[1] - out[1] * side[0]];
    // The oldest couple's children go all the way round, everyone else's up to 70° to the side
    const least = g < 0 ? -1 : Math.cos(Math.min(1.22, .35 + kids.length * .16));
    kids.forEach((c, i) => {
      const y = kids.length === 1 ? (g < 0 ? 1 : .97) : 1 - (1 - least) * (i + .5) / kids.length, r = Math.sqrt(Math.max(0, 1 - y * y)), turn = i * GOLDEN + p;
      const far = .8 + .32 * Math.sqrt(weight[c]) * (g < 0 ? .5 : .25);
      for (let k = 0; k < 3; k++) at[c * 3 + k] = at[p * 3 + k] + far * (out[k] * y + (side[k] * Math.cos(turn) + third[k] * Math.sin(turn)) * r);
    });
  }));

  // Then everyone makes room for the others, held to their parents
  const settle = (list, rounds, ties = []) => {
    const R = TREE3D_NEAR, push = new Float32Array(n * 3);
    for (let round = 0; round < rounds; round++) {
      const cells = new Map(), cell = i => [0, 1, 2].map(k => Math.floor(at[i * 3 + k] / R)), key = (x, y, z) => (x + 512) * 1048576 + (y + 512) * 1024 + z + 512;
      list.forEach(i => { const c = key(...cell(i)), there = cells.get(c); if (there) there.push(i); else cells.set(c, [i]); });
      list.forEach(i => {
        const [cx, cy, cz] = cell(i);
        for (let x = cx - 1; x <= cx + 1; x++) for (let y = cy - 1; y <= cy + 1; y++) for (let z = cz - 1; z <= cz + 1; z++) (cells.get(key(x, y, z)) || []).forEach(j => {
          if (j >= i) return;
          const dx = at[i * 3] - at[j * 3], dy = at[i * 3 + 1] - at[j * 3 + 1], dz = at[i * 3 + 2] - at[j * 3 + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) || .01;
          if (d >= R) return;
          const f = (R - d) / d * .22;
          push[i * 3] += dx * f; push[i * 3 + 1] += dy * f; push[i * 3 + 2] += dz * f;
          push[j * 3] -= dx * f; push[j * 3 + 1] -= dy * f; push[j * 3 + 2] -= dz * f;
        });
        const p = up[i];
        if (p < 0) return;
        const d = Math.hypot(at[i * 3] - at[p * 3], at[i * 3 + 1] - at[p * 3 + 1], at[i * 3 + 2] - at[p * 3 + 2]) || .01, f = (d - 1.1) / d * .2;
        for (let k = 0; k < 3; k++) { const v = (at[i * 3 + k] - at[p * 3 + k]) * f; push[i * 3 + k] -= v; push[p * 3 + k] += v * .3; }
      });
      ties.forEach(([a, b]) => {
        const d = Math.hypot(at[a * 3] - at[b * 3], at[a * 3 + 1] - at[b * 3 + 1], at[a * 3 + 2] - at[b * 3 + 2]) || .01, f = Math.min(.06, d * .01) / d;
        for (let k = 0; k < 3; k++) { const v = (at[a * 3 + k] - at[b * 3 + k]) * f; push[a * 3 + k] -= v; push[b * 3 + k] += v; }
      });
      list.forEach(i => { for (let k = 0; k < 3; k++) { at[i * 3 + k] += Math.max(-.4, Math.min(.4, push[i * 3 + k])); push[i * 3 + k] = 0; } });
    }
  };
  members.forEach(list => settle(list, 40));

  // Marriages between two places on the tree
  const married = [], seen = new Set();
  units.forEach(u => u.members.forEach(id => index.partners.get(id).forEach(o => {
    const key = id < o ? `${id}+${o}` : `${o}+${id}`;
    if (index.unitOf.get(o) === u || seen.has(key)) return;
    seen.add(key);
    married.push([id, o]);
  })));
  const ties = married.map(([a, b]) => [spot.get(index.unitOf.get(a)), spot.get(index.unitOf.get(b))]);

  // Whole families next to the ones they married into, without running into each other
  const count = members.length, round = members.map(list => {
    const mid = [0, 1, 2].map(k => list.reduce((sum, i) => sum + at[i * 3 + k], 0) / list.length);
    const far = list.map(i => { for (let k = 0; k < 3; k++) at[i * 3 + k] -= mid[k]; return Math.hypot(at[i * 3], at[i * 3 + 1], at[i * 3 + 2]); }).sort((a, b) => a - b);
    return far[Math.floor(far.length * .9)] + .8;
  });
  const own = new Map();
  members.forEach((list, f) => list.forEach(i => own.set(i, f)));
  const between = new Map();
  ties.forEach(([a, b]) => { const f = own.get(a), g = own.get(b); if (f !== g) { const key = f < g ? f * 1e5 + g : g * 1e5 + f; between.set(key, (between.get(key) || 0) + 1); } });
  let sofar = 0;
  const middle = round.map((r, f) => {
    if (!f) { sofar = r; return [0, 0, 0]; }
    const y = 1 - 2 * ((f * .618) % 1), s = Math.sqrt(1 - y * y), out = sofar * .8 + r;
    sofar += r * .25;
    return [Math.cos(f * GOLDEN) * s * out, y * out, Math.sin(f * GOLDEN) * s * out];
  });
  for (let step = 0; step < 300 && count > 1; step++) {
    const calm = 1 - step / 300;
    between.forEach((c, key) => {
      const f = Math.floor(key / 1e5), g = key % 1e5, d = [0, 1, 2].map(k => middle[g][k] - middle[f][k]), l = Math.hypot(...d) || 1;
      const pull = Math.max(0, l - round[f] - round[g]) / l * .05 * Math.min(3, c) * calm;
      d.forEach((v, k) => { middle[f][k] += v * pull; middle[g][k] -= v * pull; });
    });
    for (let f = 0; f < count; f++) {
      middle[f].forEach((v, k) => { middle[f][k] = v * (1 - .02 * calm); });
      for (let g = 0; g < f; g++) {
        const d = [0, 1, 2].map(k => middle[g][k] - middle[f][k]), l = Math.hypot(...d) || .01, over = (round[f] + round[g]) * .95 - l;
        if (over > 0) d.forEach((v, k) => { const by = v / l * over * .5; middle[f][k] -= by; middle[g][k] += by; });
      }
    }
  }
  members.forEach((list, f) => list.forEach(i => { for (let k = 0; k < 3; k++) at[i * 3 + k] += middle[f][k]; }));
  settle(units.map((_, i) => i), 25, ties);

  // Everyone gets a dot: whoever heads a couple in its place, their partners close beside
  const ids = [], where = new Map(), spots = [], hues = [], lines = [], joints = [], tops = [];
  const large = index.families.filter(f => f.size > 5).length, byBranch = large <= 4;
  let next = 1;
  const branch = new Int16Array(n);
  members.forEach((list, f) => {
    // A family's branches start where it first divides: one child with nearly everyone below them isn't a branch
    const trunk = new Set([list[0]]);
    for (let i = list[0], on = true; on;) {
      const heir = units[i].kids.map(k => spot.get(index.unitOf.get(k))).find(c => weight[c] > weight[list[0]] * .6);
      if (on = heir !== undefined) trunk.add(i = heir);
    }
    const start = byBranch && f ? next++ : byBranch ? 0 : f;
    list.forEach((i, at) => { branch[i] = !byBranch || !at || trunk.has(i) ? start : trunk.has(up[i]) ? next++ : branch[up[i]]; });
  });
  units.forEach((u, i) => {
    if (!u.members.length) joints.push(i);
    u.members.forEach((id, m) => {
      where.set(id, ids.length);
      ids.push(id);
      hues.push(branch[i]);
      const turn = i * GOLDEN + m * 2.1, y = ((i * .37) % 1.4) - .7, s = m ? .36 * Math.sqrt(1 - y * y) : 0;
      spots.push(at[i * 3] + Math.cos(turn) * s, at[i * 3 + 1] + (m ? y * .36 : 0), at[i * 3 + 2] + Math.sin(turn) * s);
      if (m) lines.push([where.get(u.members[0]), where.get(id), false]);
    });
  });
  units.forEach((u, i) => {
    if (up[i] >= 0) lines.push([units[up[i]].members.length ? where.get(units[up[i]].members[0]) : -1 - joints.indexOf(up[i]), where.get(u.members[0]), false]);
  });
  married.forEach(([a, b]) => lines.push([where.get(a), where.get(b), true]));
  index.families.forEach((f, i) => { if (f.unit.members.length && f.size > 2) tops.push({ i: where.get(f.unit.members[0]), size: f.size, hue: branch[members[i][0]] }); });
  joints.forEach(i => spots.push(at[i * 3], at[i * 3 + 1], at[i * 3 + 2]));

  // The middle of it all, and a size that nearly everyone is within
  const all = spots.length / 3, mid = [0, 1, 2].map(k => { let sum = 0; for (let i = 0; i < all; i++) sum += spots[i * 3 + k]; return sum / (all || 1); });
  const far = Array.from({ length: all }, (_, i) => Math.hypot(spots[i * 3] - mid[0], spots[i * 3 + 1] - mid[1], spots[i * 3 + 2] - mid[2])).sort((a, b) => a - b);
  const reach = (far[Math.floor(all * .97)] || 1) * 1.04;
  return { ids, at: Float32Array.from(spots, (v, i) => (v - mid[i % 3]) / reach), lines, hues, tops, byBranch, step: 1.1 / reach };
}

function Tree3D(host, { nameOf, petKind, picked, clear, onChoose }) {
  const canvas = host.querySelector('canvas'), pen = canvas.getContext('2d'), hint = host.querySelector('.map3d-hint');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const view = { yaw: .5, pitch: -.3, zoom: 1 }, pivot = [0, 0, 0];
  let tree = null, index = null, where = new Map(), show = null, seenAs = '';
  let colours = null, W = 0, H = 0, frame = 0, last = 0, fingers = 0, over = -1, turning = 0;
  let goal = null;            // { pivot, zoom } the view is moving to
  let xy = null;              // x, y and size on the screen, three numbers each
  const LEAST = .6, MOST = 60, DEPTHS = 4;

  document.addEventListener('bft-theme-change', () => { if (tree) { colours = colours3d(); draw(); } });
  const resize = () => {
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    W = w; H = h;
    sharpness(false);
    draw();
  };
  // On a computer that can't keep up, a large tree is drawn more coarsely while it moves
  let slow = 0, dotsNow = 0;
  function sharpness(moving) {
    const dots = moving && slow > 28 ? 1 : Math.min(2, devicePixelRatio || 1), wide = Math.round(W * dots), high = Math.round(H * dots);
    if (dots === dotsNow && canvas.width === wide && canvas.height === high) return;
    dotsNow = dots;
    canvas.width = wide; canvas.height = high;
    pen.setTransform(dots, 0, 0, dots, 0, 0);
  }
  new ResizeObserver(resize).observe(host);

  const box = () => { const c = clear(); return { left: 0, top: c.top, width: c.W, height: c.H - c.top - 44 }; };
  const scale = b => Math.max(90, Math.min(b.width, b.height) / 2 - 12);
  function project() {
    const b = box(), k = scale(b) * view.zoom, n = tree.at.length / 3, at = tree.at;
    const cy = Math.cos(view.yaw), sy = Math.sin(view.yaw), cp = Math.cos(view.pitch), sp = Math.sin(view.pitch);
    const mx = b.left + b.width / 2, my = b.top + b.height / 2;
    if (!xy || xy.length !== n * 3) xy = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const x = at[i * 3] - pivot[0], y = at[i * 3 + 1] - pivot[1], z = at[i * 3 + 2] - pivot[2];
      const x1 = x * cy + z * sy, z1 = z * cy - x * sy, y2 = y * cp - z1 * sp, z2 = z1 * cp + y * sp;
      const s = MAP3D_EYE / Math.max(.8, MAP3D_EYE - z2);
      xy[i * 3] = mx + x1 * s * k; xy[i * 3 + 1] = my + y2 * s * k; xy[i * 3 + 2] = s;
    }
  }
  // How large a dot is: whoever comes first in a family stands out a little, and all grow as you come closer
  const sizeOf = i => Math.max(1.1, Math.min(9, tree.step * scale(box()) * view.zoom * .1)) * xy[i * 3 + 2];
  const onScreen = i => xy[i * 3] > -40 && xy[i * 3] < W + 40 && xy[i * 3 + 1] > -40 && xy[i * 3 + 1] < H + 40;

  function draw() {
    if (!tree || !W || host.hidden) return;
    colours = colours || colours3d();
    project();
    pen.clearRect(0, 0, W, H);
    pen.lineCap = 'round';
    const { lit } = show, base = sizeOf(0) / xy[2], people = tree.ids.length;
    const tone = i => (tree.hues[i] ? (tree.hues[i] - 1) % 9 + 1 : 0);   // there are nine colours
    const depth = i => Math.max(0, Math.min(DEPTHS - 1, Math.floor((xy[i * 3 + 2] - .74) / .62 * DEPTHS)));
    // Lines and dots of one colour and depth are drawn in one go
    const groups = new Map(), group = key => { let p = groups.get(key); if (!p) groups.set(key, p = new Path2D()); return p; };
    tree.lines.forEach(([a, b, married]) => {
      const i = a < 0 ? people - 1 - a : a, on = lit && lit.has(a) && lit.has(b);
      if (!onScreen(i) && !onScreen(b) && view.zoom > 3 && Math.sign(xy[i * 3] - W / 2) === Math.sign(xy[b * 3] - W / 2)) return;
      const p = group(on ? `9 ${married ? 'g' : tone(b)}` : lit ? `0 ${married ? 'g' : 'f'}` : `${1 + Math.min(depth(i), depth(b))} ${married ? 'g' : tone(b)}`);
      p.moveTo(xy[i * 3], xy[i * 3 + 1]); p.lineTo(xy[b * 3], xy[b * 3 + 1]);
    });
    [...groups.entries()].sort((a, b) => a[0][0] - b[0][0]).forEach(([key, path]) => {
      const [d, hue] = key.split(' '), on = d === '9', shade = on ? 1 : d === '0' ? .2 : .28 + .14 * d;
      pen.lineWidth = on ? 1.8 : .75;
      pen.strokeStyle = mix3d(hue === 'g' ? colours.gold : hue === 'f' ? colours.soft : hueOf(+hue), colours.page, hue === 'g' && !on ? shade * .75 : shade);
      pen.stroke(path);
    });
    // Lines go to one of the parents; a path goes from each person on it to the next
    if (show.path.length) {
      pen.beginPath();
      show.path.forEach((i, k) => { if (k) pen.lineTo(xy[i * 3], xy[i * 3 + 1]); else pen.moveTo(xy[i * 3], xy[i * 3 + 1]); });
      pen.strokeStyle = colours.gold; pen.lineWidth = 2.5; pen.stroke();
    }
    groups.clear();
    for (let i = 0; i < people; i++) {
      if (!onScreen(i)) continue;
      const on = lit && lit.has(i), p = group(on ? `9 ${tone(i)}` : lit ? '0 f' : `${1 + depth(i)} ${tone(i)}`);
      const r = base * xy[i * 3 + 2] * (on ? 1.5 : 1);
      const pet = petKind(tree.ids[i]);
      if (pet && r > 2) { addPaw(p, xy[i * 3], xy[i * 3 + 1], r * 3, pet); continue; }      // a paw print instead of a dot (js/pets.js)
      p.moveTo(xy[i * 3] + r, xy[i * 3 + 1]); p.arc(xy[i * 3], xy[i * 3 + 1], r, 0, 7);
    }
    [...groups.entries()].sort((a, b) => a[0][0] - b[0][0]).forEach(([key, path]) => {
      const [d, hue] = key.split(' ');
      pen.fillStyle = mix3d(hue === 'f' ? colours.soft : hueOf(+hue), colours.page, d === '9' ? 1 : d === '0' ? .3 : .45 + .14 * d);
      pen.fill(path);
    });
    tree.ids.forEach((id, i) => { if (picked(id) && onScreen(i)) ring(i, base * 1.5 + 3); });
    if (show.focus >= 0) ring(show.focus, base * xy[show.focus * 3 + 2] * 1.5 + 4);
    drawNames(base);
  }
  // The largest family's own colour is the header's, which can be too dark for thin lines on a dark page
  const hueOf = hue => (hue ? colours.fill(hue) : colours.strong);
  function ring(i, r) {
    pen.beginPath(); pen.arc(xy[i * 3], xy[i * 3 + 1], r, 0, 7);
    pen.strokeStyle = colours.gold; pen.lineWidth = 2.5; pen.stroke();
  }

  // Names only where they help: the oldest of the largest families from far out,
  // whoever was asked for, and people near the middle when close up
  function drawNames(base) {
    const wanted = [], add = (i, size, strong) => { if (onScreen(i) && !wanted.some(w => w.i === i)) wanted.push({ i, size, strong }); };
    if (over >= 0) add(over, 13, true);
    if (show.focus >= 0) add(show.focus, 15, true);
    if (show.lit) { if (show.lit.size <= 60 || view.zoom > 4) show.named.forEach(i => add(i, 12.5, true)); }
    else if (tree.step * scale(box()) * view.zoom > 42) {
      const from = i => Math.hypot(xy[i * 3] - W / 2, xy[i * 3 + 1] - H / 2);
      tree.ids.map((_, i) => i).filter(i => xy[i * 3 + 2] > .9 && onScreen(i)).sort((a, b) => from(a) - from(b)).slice(0, 40).forEach(i => add(i, 12, false));
    } else tree.tops.slice(0, 6).forEach(t => add(t.i, 12, false));
    const spots = [];
    wanted.forEach(({ i, size, strong }) => {
      const text = nameOf(tree.ids[i]);
      pen.font = `${strong ? 600 : 500} ${size}px Inter, "Noto Sans Gujarati", sans-serif`;
      const w = pen.measureText(text).width, r = base * xy[i * 3 + 2] * 1.5 + 6, x = xy[i * 3], y = xy[i * 3 + 1];
      const places = [[x + r, y - size / 2], [x - r - w, y - size / 2], [x - w / 2, y - r - size], [x - w / 2, y + r]];
      const free = places.find(([l, t]) => l > 4 && l + w < W - 4 && !spots.some(o => l < o.x + o.w + 4 && o.x < l + w + 4 && t < o.y + o.h + 1 && o.y < t + size + 1));
      const [l, t] = free || (i === over || i === show.focus ? places[0] : []);
      if (l === undefined) return;
      spots.push({ x: l, y: t, w, h: size });
      pen.textAlign = 'left'; pen.textBaseline = 'middle'; pen.lineJoin = 'round';
      pen.strokeStyle = colours.page; pen.lineWidth = 4; pen.strokeText(text, l, t + size / 2);
      pen.fillStyle = strong ? colours.ink : colours.soft; pen.fillText(text, l, t + size / 2);
    });
  }

  // ── Moving. It stops when nothing changes ──
  function tick(now) {
    frame = 0;
    if (!tree || host.hidden) return;
    const dt = Math.min(50, now - (last || now));
    if (last) slow = slow * .85 + dt * .15;
    last = now;
    let more = false;
    if (turning > 0 && !fingers) { const by = Math.min(turning, dt * .0002); view.yaw += by; turning -= by; more = turning > 0; }
    if (goal) {
      const step = still.matches ? 1 : 1 - Math.exp(-dt / 170);
      let far = 0;
      goal.pivot.forEach((v, k) => { far = Math.max(far, Math.abs(v - pivot[k]) * view.zoom); pivot[k] += (v - pivot[k]) * step; });
      view.zoom *= Math.exp(Math.log(goal.zoom / view.zoom) * step);
      if (far < .004 && Math.abs(Math.log(goal.zoom / view.zoom)) < .004) { goal.pivot.forEach((v, k) => { pivot[k] = v; }); view.zoom = goal.zoom; goal = null; }
      else more = true;
    }
    sharpness(more || fingers > 0);
    draw();
    if (more) move(); else last = 0;
  }
  function move() { if (!frame && tree && !host.hidden) frame = requestAnimationFrame(tick); }
  const touched = () => { turning = 0; goal = null; hint.hidden = true; };
  const zoomTo = z => { view.zoom = Math.max(LEAST, Math.min(MOST, z)); };

  // Close enough to fill the screen with these people, around `centre` if there is one
  function goTo(list, centre = -1) {
    const spot = i => [0, 1, 2].map(k => tree.at[i * 3 + k]);
    if (!list.length) { goal = { pivot: [0, 0, 0], zoom: 1 }; return; }
    const mid = centre >= 0 ? spot(centre) : [0, 1, 2].map(k => list.reduce((sum, i) => sum + tree.at[i * 3 + k], 0) / list.length);
    const far = list.map(i => Math.hypot(...spot(i).map((v, k) => v - mid[k]))).sort((a, b) => a - b);
    // One relative by marriage far across the tree shouldn't keep everyone else small
    const most = far[Math.floor((far.length - 1) * (centre >= 0 ? .75 : .95))];
    goal = { pivot: mid, zoom: Math.max(1, Math.min(MOST, .78 / Math.max(most, tree.step * 1.6))) };
  }

  const personAt = (x, y) => {
    let best = -1, least = 14 * 14;
    for (let i = 0; i < tree.ids.length; i++) {
      const dx = xy[i * 3] - x, dy = xy[i * 3 + 1] - y, far = dx * dx + dy * dy - (show.lit && show.lit.has(i) ? 60 : 0);
      if (far < least) { least = far; best = i; }
    }
    return best;
  };
  turnByHand(canvas, {
    view, zoomTo, touched, move, under: (x, y) => (tree && xy ? personAt(x, y) : -1),
    onTap: i => onChoose(i >= 0 ? tree.ids[i] : null),
    onEscape: () => onChoose(null),
    onHover: i => { if (i !== over) { over = i; move(); } },
    held: n => { fingers = n; if (!n) move(); },
  });
  if (document.fonts) document.fonts.ready.then(() => draw());

  return {
    // now = { index, lit, named, focus, path }: lit = ids to show in colour with the rest
    // faded (null for everyone), named = the ones to name, focus = the selected person,
    // path = people to join up in order
    show(now) {
      host.hidden = false;
      const first = index !== now.index;
      if (first) {
        index = now.index;
        tree = placePeople(index);
        where = new Map(tree.ids.map((id, i) => [id, i]));
        Object.assign(view, { yaw: .5, pitch: -.3, zoom: 1 });
        pivot.fill(0);
        xy = null; over = -1; seenAs = '';
        turning = still.matches ? 0 : 2 * Math.PI;
        hint.hidden = false;
      }
      colours = colours3d();
      const at = id => (where.has(id) ? where.get(id) : -1), all = ids => [...ids].map(at).filter(i => i >= 0);
      show = { lit: now.lit && new Set(all(now.lit)), named: all(now.named || []), focus: now.focus ? at(now.focus) : -1, path: all(now.path || []) };
      const same = JSON.stringify([show.focus, show.lit && [...show.lit].sort()]);
      if (same !== seenAs) {
        if (seenAs || show.lit) { turning = 0; goTo(show.lit ? [...show.lit] : [], show.focus); if (show.lit) hint.hidden = true; }
        seenAs = same;
      }
      resize();
      move();
      return tree.byBranch;
    },
    hide() { host.hidden = true; cancelAnimationFrame(frame); frame = last = 0; },
    zoomBy(f) { touched(); goal = { pivot: pivot.slice(), zoom: Math.max(LEAST, Math.min(MOST, view.zoom * f)) }; move(); },
    reset() { turning = 0; goTo(show.lit ? [...show.lit] : [], show.focus); move(); },
    redraw: () => move(),
    view,
  };
}

if (typeof module !== 'undefined') module.exports = { placePeople };
