/**
 * untangle.js — keeps the lines in Family view apart. Used by js/familyview.js.
 * Nothing here touches the page.
 *
 *   orderBranches(root, ties, fixed, born) → puts branches that connect again side by side
 *   tieRouter(boxes)                 → draws a line between two boxes around the others
 *
 * A box is as in js/familyview.js: { x, y, w, h, half, under, kids, parent, path }.
 */

/**
 * Brothers and sisters keep their order unless moving one brings together two
 * places joined by a tie. ties = [{ a, b }], boxes; fixed(kids) = whether someone
 * chose the order of these boxes. A box's `place` is whose child it is, where
 * there was more than one marriage: those children stay side by side. born(box) =
 * birth year, if known: of those, the oldest stays first.
 */
function orderBranches(root, ties, fixed = () => false, born = () => null) {
  if (!ties.length) return;
  const PER_SWAP = .004;   // how much nearer (1 = all the way round) is worth passing one sibling
  const size = new Map(), start = new Map();   // start = where a branch begins within its parents' share
  const measure = b => {
    b.kids.forEach(measure);
    size.set(b, Math.max(1, b.kids.reduce((n, k) => n + size.get(k), 0)));
  };
  measure(root);
  const lay = p => { let at = 0; p.kids.forEach(k => { start.set(k, at); at += size.get(k); }); };
  const layAll = b => { lay(b); b.kids.forEach(layAll); };
  layAll(root);
  const middle = b => { let at = size.get(b) / 2; for (; b.parent; b = b.parent) at += start.get(b); return at; };
  const whole = size.get(root);
  const apart = () => ties.reduce((n, { a, b }) => {
    const far = Math.abs(middle(a) - middle(b)) / whole;
    return n + Math.min(far, 1 - far);
  }, 0);

  // Only the branches that lead to a tie are worth moving
  const movers = new Map();
  ties.forEach(t => [t.a, t.b].forEach(b => {
    for (; b.parent; b = b.parent) movers.set(b.parent, (movers.get(b.parent) || new Set()).add(b));
  }));
  const lists = [...movers.keys()].filter(p => p.kids.length > 1 && !fixed(p.kids));
  const first = new Map(lists.map(p => [p, new Map(p.kids.map((k, i) => [k, i]))]));
  const disorder = p => {
    const was = p.kids.map(k => first.get(p).get(k));
    return was.reduce((n, v, i) => n + was.slice(i + 1).filter(w => w < v).length, 0) * PER_SWAP;
  };
  const allowed = kids => kids.every((k, i) => !i || (k.place || 0) >= (kids[i - 1].place || 0))
    && kids.filter(born).every((k, i, dated) => !i || (k.place || 0) > (dated[i - 1].place || 0) || born(k) >= born(dated[i - 1]));

  for (let pass = 0, better = true; better && pass < 5; pass++) {
    better = false;
    lists.forEach(p => {
      let best = p.kids, least = apart() + disorder(p);
      const consider = kids => {
        if (!allowed(kids)) return;
        p.kids = kids;
        lay(p);
        const cost = apart() + disorder(p);
        if (cost < least - 1e-9) { least = cost; best = kids; better = true; }
      };
      const now = p.kids;
      consider(now.slice().reverse());
      movers.get(p).forEach(k => {
        const rest = now.filter(x => x !== k);
        for (let i = 0; i <= rest.length; i++) consider([...rest.slice(0, i), k, ...rest.slice(i)]);
      });
      p.kids = best;
      lay(p);
    });
  }
}

/**
 * Finds the way for a line from box to box: never over another box, over a branch
 * only if there is no other way, and otherwise short. Returns (a, b) → points.
 */
function tieRouter(boxes) {
  const MARGIN = 48, CLOSED = 255, CROSSING = 60, NEAR = 3;
  let l = Infinity, t = Infinity, r = -Infinity, bottom = -Infinity;
  const frame = b => [b.x - b.half, b.y - b.h / 2, b.x + b.half, b.y + b.h / 2 + b.under];
  boxes.forEach(b => { const f = frame(b); l = Math.min(l, f[0]); t = Math.min(t, f[1]); r = Math.max(r, f[2]); bottom = Math.max(bottom, f[3]); });
  l -= MARGIN; t -= MARGIN; r += MARGIN; bottom += MARGIN;
  const cell = Math.max(7, Math.sqrt((r - l) * (bottom - t) / 60000));
  const W = Math.ceil((r - l) / cell), H = Math.ceil((bottom - t) / cell);
  const col = x => Math.max(0, Math.min(W - 1, Math.floor((x - l) / cell))), row = y => Math.max(0, Math.min(H - 1, Math.floor((y - t) / cell)));
  const cost = new Uint8Array(W * H).fill(1);
  const cells = (b, pad, fn) => {
    const f = frame(b);
    for (let y = row(f[1] - pad); y <= row(f[3] + pad); y++) for (let x = col(f[0] - pad); x <= col(f[2] + pad); x++) fn(y * W + x);
  };
  const raise = (i, v) => { if (cost[i] < v) cost[i] = v; };
  boxes.forEach(b => cells(b, cell * 1.5, i => raise(i, NEAR)));
  // Two cells wide, so that a line can't slip through diagonally
  boxes.forEach(b => (b.path || []).forEach((q, i, all) => {
    if (!i) return;
    const p = all[i - 1], n = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / cell * 3) || 1;
    for (let k = 0; k <= n; k++) {
      const x = col(p[0] + (q[0] - p[0]) * k / n), y = row(p[1] + (q[1] - p[1]) * k / n);
      raise(y * W + x, CROSSING);
      if (x + 1 < W) raise(y * W + x + 1, CROSSING);
    }
  }));
  boxes.forEach(b => cells(b, 2, i => { cost[i] = CLOSED; }));

  return (a, b) => {
    const from = new Set(), to = new Set();
    cells(a, cell, i => from.add(i));
    cells(b, cell, i => to.add(i));
    // A box right beside this one still counts as in the way
    boxes.forEach(o => { if (o !== a && o !== b) cells(o, 2, i => { from.delete(i); to.delete(i); }); });
    const bx = col(b.x), by = row(b.y), rx = Math.ceil(b.half / cell) + 2, ry = Math.ceil((b.h / 2 + b.under) / cell) + 2;
    const ahead = i => Math.hypot(Math.max(0, Math.abs(i % W - bx) - rx), Math.max(0, Math.abs(Math.floor(i / W) - by) - ry));
    const far = new Float32Array(W * H).fill(Infinity), back = new Int32Array(W * H).fill(-1);
    const heap = [];   // [estimate, cell], smallest first
    const push = (v, i) => {
      let at = heap.push([v, i]) - 1;
      while (at) { const up = (at - 1) >> 1; if (heap[up][0] <= heap[at][0]) break; [heap[up], heap[at]] = [heap[at], heap[up]]; at = up; }
    };
    const pop = () => {
      const top = heap[0], last = heap.pop();
      if (heap.length) {
        heap[0] = last;
        for (let at = 0; ;) {
          let low = at;
          for (const kid of [2 * at + 1, 2 * at + 2]) if (kid < heap.length && heap[kid][0] < heap[low][0]) low = kid;
          if (low === at) break;
          [heap[low], heap[at]] = [heap[at], heap[low]];
          at = low;
        }
      }
      return top;
    };
    from.forEach(i => { far[i] = 0; push(ahead(i), i); });
    let end = -1;
    while (heap.length) {
      const [guess, i] = pop();
      if (guess > far[i] + ahead(i) + 1e-3) continue;
      if (to.has(i)) { end = i; break; }
      const x = i % W, y = (i - x) / W;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy || x + dx < 0 || x + dx >= W || y + dy < 0 || y + dy >= H) continue;
        const j = i + dy * W + dx, c = to.has(j) || from.has(j) ? 1 : cost[j];
        if (c === CLOSED) continue;
        const v = far[i] + c * (dx && dy ? Math.SQRT2 : 1);
        if (v < far[j] - 1e-4) { far[j] = v; back[j] = i; push(v + ahead(j), j); }
      }
    }
    if (end < 0) return [[a.x, a.y], [b.x, b.y]];
    const way = [];
    for (let i = end; i >= 0; i = back[i]) way.unshift(i);
    const spot = i => [l + (i % W + .5) * cell, t + (Math.floor(i / W) + .5) * cell];
    // Straighten it wherever that costs nothing
    const total = [0];
    way.forEach((i, k) => { if (k) total.push(far[i]); });
    const straight = (p, q) => {
      const [x0, y0] = spot(way[p]), [x1, y1] = spot(way[q]), n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / cell * 2);
      let worst = 0;
      for (let k = 0; k <= n; k++) {
        const i = row(y0 + (y1 - y0) * k / n) * W + col(x0 + (x1 - x0) * k / n);
        worst = Math.max(worst, to.has(i) || from.has(i) ? 1 : cost[i]);
      }
      return worst <= NEAR;
    };
    const points = [spot(way[0])];
    for (let p = 0; p < way.length - 1;) {
      let q = p + 1;
      for (let k = Math.min(way.length - 1, p + 40); k > p + 1; k--) if (straight(p, k)) { q = k; break; }
      points.push(spot(way[q]));
      p = q;
    }
    way.forEach(i => { if (cost[i] < NEAR) cost[i] = NEAR; });   // the next line keeps a little apart
    // From the edges of the boxes; the boxes themselves cover the ends
    const into = (box, p) => [Math.max(box.x - box.w / 2 + 8, Math.min(box.x + box.w / 2 - 8, p[0])), Math.max(box.y - box.h / 2 + 6, Math.min(box.y + box.h / 2 - 6, p[1]))];
    return [into(a, points[0]), ...points, into(b, points[points.length - 1])];
  };
}

// Points as a path with rounded corners
function roundedPath(points) {
  const f = p => p.map(v => Math.round(v * 10) / 10).join(',');
  const toward = (p, q) => { const n = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, s = Math.min(.5, 26 / n); return [p[0] + (q[0] - p[0]) * s, p[1] + (q[1] - p[1]) * s]; };
  let d = `M${f(points[0])}`;
  for (let i = 1; i < points.length - 1; i++) d += `L${f(toward(points[i], points[i - 1]))}Q${f(points[i])} ${f(toward(points[i], points[i + 1]))}`;
  return `${d}L${f(points[points.length - 1])}`;
}

if (typeof module !== 'undefined') module.exports = { orderBranches, tieRouter, roundedPath };
