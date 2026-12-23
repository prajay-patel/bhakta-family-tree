/**
 * printcharts.js — the traditional chart for printing: parents on top, a row
 * for each generation, straight lines down. Used by viewer.html; the families
 * come from js/families.js. Nothing here touches the page.
 *
 *   planPages(index, paper)  → the pages: a branch on each, small enough families together
 *   pageShapes(page, paper)  → what to draw on one of them
 *   PAPERS                   → sizes in points, landscape
 *
 * A family that would be too small to read on one page is cut at a generation,
 * and each branch below it goes on a page of its own.
 */
const PAPERS = {
  letter:  { w: 792,  h: 612,  css: '11in 8.5in' },
  tabloid: { w: 1224, h: 792,  css: '17in 11in' },
  a4:      { w: 842,  h: 595,  css: '297mm 210mm' },
  a3:      { w: 1191, h: 842,  css: '420mm 297mm' },
  p24:     { w: 1728, h: 1296, css: '24in 18in' },
  p36:     { w: 2592, h: 1728, css: '36in 24in' },
  a2:      { w: 1684, h: 1191, css: '594mm 420mm' },
  a1:      { w: 2384, h: 1684, css: '841mm 594mm' },
};
const CELL_W = 84, CELL_H = 34, CELL_GAP = 8, SIB_GAP = 10, COUSIN_GAP = 18, NAME_PT = 11.5;
const PAGE_MARGIN = 36, PAGE_HEAD = 34, PAGE_FOOT = 20;
const READABLE = 7.5;   // smallest names, in points
const LARGEST = 13;

/**
 * A chart of `unit` and `depth` generations below it. side = partners beside
 * each other; otherwise one above the other, which takes less width. gap =
 * height between rows. Returns { w, h, cells, lines, cut, side }:
 *   cells = [{ id, x, y, mate, unit }], x, y the top left corner
 *   lines = paths
 *   cut   = [{ unit, x, y }] — couples whose children are on another page
 */
function branchChart(index, unit, { side = true, depth = Infinity, gap = 44 } = {}) {
  const { unitOf, parents, partners, ended } = index;
  const cells = [], lines = [], cut = [], heights = [];
  const boxes = new Map();

  const box = u => {
    if (boxes.has(u)) return boxes.get(u);
    let who = [...u.members.filter(id => id !== u.main), ...u.others];
    if (u.main) who = [u.main, ...who];
    if (who.length > 2) who = besidePartners(who, who.flatMap(a => [...partners.get(a)].map(b => [a, b])));
    const groups = new Map();
    u.kids.forEach(k => {
      const ps = parents.get(k).filter(p => who.includes(p)).sort((a, b) => who.indexOf(a) - who.indexOf(b));
      const key = ps.join('+');
      if (!groups.has(key)) groups.set(key, { ps, kids: [] });
      groups.get(key).kids.push(k);
    });
    // One above the other can't show that a child is only one partner's
    const beside = side || who.length > 2 || u.others.length > 0 || (who.length === 2 && ended(who[0], who[1])) || [...groups.values()].some(g => g.ps.length < who.length);
    const w = who.length ? (beside ? who.length * (CELL_W + CELL_GAP) - CELL_GAP : CELL_W) : 1;
    const left = i => (beside ? i * (CELL_W + CELL_GAP) : 0) - w / 2;
    groups.forEach(g => {
      const at = g.ps.map(p => who.indexOf(p));
      const near = at.length > 1 && at[1] === at[0] + 1;
      g.x = !beside || !at.length ? 0 : near ? left(at[1]) - CELL_GAP / 2 : left(who.indexOf(g.ps.reduce((a, b) => (partners.get(b).size <= partners.get(a).size ? b : a)))) + CELL_W / 2;   // under the one with no other marriage
      g.mid = beside && near;   // from the line between the two
    });
    // The line from the parents above goes to the one whose parents they are
    const top = who.length > 2 ? left(who.indexOf(u.main)) + CELL_W / 2 : 0;
    const b = { who, beside, w, left, top, groups: [...groups.values()].sort((p, q) => p.x - q.x), h: who.length ? (beside ? 1 : who.length) * CELL_H : 0 };
    boxes.set(u, b);
    return b;
  };

  const measure = (u, level) => {
    heights[level] = Math.max(heights[level] || 0, box(u).h);
    if (level < depth) u.kids.forEach(k => measure(unitOf.get(k), level + 1));
  };
  measure(unit, 0);
  const rowY = [0];
  heights.forEach((h, i) => { rowY[i + 1] = rowY[i] + h + (h ? gap : gap / 2); });

  // Brothers and sisters are pushed together as far as the families below them
  // allow. edge = the outline of a family, [{ l, r }] for each row from its top.
  const shift = new Map();
  const outline = (u, level) => {
    const me = { l: -box(u).w / 2, r: box(u).w / 2 };
    const kids = level < depth ? box(u).groups.flatMap(g => g.kids) : [];
    if (!kids.length) return [me];
    let all = null;
    const at = kids.map(k => {
      const edge = outline(unitOf.get(k), level + 1);
      if (!all) { all = edge.map(e => ({ ...e })); return 0; }
      const x = Math.max(...edge.map((e, i) => (all[i] ? all[i].r + (i ? COUSIN_GAP : SIB_GAP) - e.l : -Infinity)));
      edge.forEach((e, i) => { all[i] = all[i] ? { l: Math.min(all[i].l, e.l + x), r: e.r + x } : { l: e.l + x, r: e.r + x }; });
      return x;
    });
    const mid = (at[0] + at[at.length - 1]) / 2;
    kids.forEach((k, i) => shift.set(k, at[i] - mid));
    return [me, ...all.map(e => ({ l: e.l - mid, r: e.r - mid }))];
  };
  const edges = outline(unit, 0);
  const left = Math.min(...edges.map(e => e.l)), right = Math.max(...edges.map(e => e.r));

  const place = (u, x, level) => {
    const b = box(u), y = rowY[level];
    b.who.forEach((id, i) => {
      const cx = x + b.left(i), cy = b.beside ? y : y + i * CELL_H;
      cells.push({ id, x: cx, y: cy, mate: id !== u.main && level + (u === unit ? 0 : 1) > 0, unit: u, away: unitOf.get(id) !== u });
    });
    // A double line for a marriage, with a stroke through it once it has ended.
    // Past someone standing in between, it goes over the top.
    let over = 0;
    if (b.beside) b.who.forEach((id, i) => b.who.slice(0, i).forEach((mate, j) => {
      if (!partners.get(id).has(mate)) return;
      const from = x + b.left(j), to = x + b.left(i), mid = y + CELL_H / 2;
      const stroke = (sx, sy) => { if (ended(id, mate)) lines.push(`M${sx - 2.5},${sy + 6}l5,-12`); };
      if (j === i - 1) { lines.push(`M${to - CELL_GAP},${mid - 1.5}h${CELL_GAP}m${-CELL_GAP},3h${CELL_GAP}`); stroke(to - CELL_GAP / 2, mid); return; }
      const hub = partners.get(mate).size > partners.get(id).size;     // who had more marriages: `mate`, on the left?
      const h = 6 + 7 * over++, a = from + CELL_W * (hub ? .75 : .5), z = to + CELL_W * (hub ? .5 : .25);
      lines.push(`M${a},${y}v${-h}H${z}v${h}M${a - 3},${y}v${-h - 3}H${z + 3}v${h + 3}`);
      stroke((a + z) / 2, y - h - 1.5);
    }));
    if (!u.kids.length) return;
    if (level >= depth) { cut.push({ unit: u, x, y: y + b.h }); return; }
    const next = rowY[level + 1], room = next - (y + b.h);
    const spans = b.groups.map(g => {
      const kids = g.kids.map(k => x + shift.get(k) + box(unitOf.get(k)).top), all = b.who.length ? [...kids, x + g.x] : kids;
      return { left: Math.min(...all), right: Math.max(...all), from: b.who.length ? x + g.x : null, kids };
    });
    const n = Math.max(...barLanes(spans).map(s => s.lane)) + 1;
    b.groups.forEach((g, i) => {
      const { lane, kids: tops } = spans[i];
      const xs = g.kids.map(k => x + shift.get(k));
      const from = x + g.x;
      const bar = b.who.length ? next - Math.min(room * .45, 26) - (n - 1 - lane) * 7 : next - 14;
      const start = g.mid ? y + CELL_H / 2 + 1.5 : y + b.h;
      const ends = b.who.length ? tops.concat(from) : tops;
      if (b.who.length) lines.push(`M${from},${start}V${bar}`);
      lines.push(`M${Math.min(...ends)},${bar}H${Math.max(...ends)}`);
      g.kids.forEach((k, j) => {
        lines.push(`M${tops[j]},${bar}V${next}`);
        place(unitOf.get(k), x + shift.get(k), level + 1);
      });
    });
  };
  place(unit, -left, 0);
  const last = heights.length - 1;
  return { w: right - left, h: rowY[last] + heights[last], cells, lines, cut, side, unit };
}

function unitDepth(index, u) {
  return u.kids.length ? 1 + Math.max(...u.kids.map(k => unitDepth(index, index.unitOf.get(k)))) : 0;
}

/**
 * Returns [{ charts: [{ chart, x, y, k }], family, unit, up }], k = scale and
 * x, y = place on the paper in points, up = the unit this branch hangs from.
 */
function planPages(index, paper) {
  const W = paper.w - 2 * PAGE_MARGIN, H = paper.h - 2 * PAGE_MARGIN - PAGE_HEAD - PAGE_FOOT;
  const NOTE = 26;   // room below for "page 4", on two lines when they are close together
  const scale = c => Math.min(W / c.w, H / (c.h + NOTE), LARGEST / NAME_PT);
  const fits = c => scale(c) * NAME_PT >= READABLE;

  // Spread the rows out to use the height of the page
  const roomy = (u, opts) => {
    let best = branchChart(index, u, opts);
    [56, 70, 84].forEach(gap => { const c = branchChart(index, u, { ...opts, gap }); if (scale(c) >= scale(best) * .999 && c.h / c.w < .75 * H / W) best = c; });
    return best;
  };
  const centred = c => { const k = scale(c); return { chart: c, k, x: PAGE_MARGIN + (W - c.w * k) / 2, y: PAGE_MARGIN + PAGE_HEAD + (H - (c.h + NOTE) * k) / 3 }; };

  const pages = [], small = [];
  const add = (family, u, up) => {
    const whole = [true, false].map(side => ({ side })).find(o => fits(branchChart(index, u, o)));
    if (whole) { pages.push({ family, unit: u, up, charts: [centred(roomy(u, whole))] }); return; }
    let opts = { side: false, depth: 1 };
    const deep = unitDepth(index, u);
    search: for (let depth = deep - 1; depth >= 1; depth--)
      for (const side of [true, false])
        if (fits(branchChart(index, u, { side, depth }))) { opts = { side, depth }; break search; }
    const c = roomy(u, opts);
    pages.push({ family, unit: u, up, charts: [centred(c)] });
    c.cut.forEach(({ unit }) => add(family, unit, u));
  };

  // Families of a few people share pages, all at one size
  const K = Math.min(1, LARGEST / NAME_PT);
  index.families.forEach(f => {
    const c = branchChart(index, f.unit, { side: true });
    if (f !== index.families[0] && f.size <= 8 && c.w * K <= W * .6 && c.h * K <= H * .5) small.push({ f, c }); else add(f, f.unit, null);
  });
  const GAP = 34, title = 18;
  let page = null, x = 0, y = 0, rowH = 0;
  small.sort((a, b) => b.c.h - a.c.h || b.c.w - a.c.w).forEach(({ f, c }) => {
    const w = Math.max(c.w * K, 120), h = c.h * K + title + NOTE;
    if (page && x + w > W) { x = 0; y += rowH + 12; rowH = 0; }
    if (!page || y + h > H) { page = { shared: true, charts: [] }; pages.push(page); x = y = rowH = 0; }
    page.charts.push({ chart: c, k: K, x: PAGE_MARGIN + x, y: PAGE_MARGIN + PAGE_HEAD + y + title, family: f });
    x += w + GAP;
    rowH = Math.max(rowH, h);
  });

  // A small family with a page to itself is centred on it like the others
  pages.filter(p => p.shared && p.charts.length === 1).forEach(p => {
    const { family } = p.charts[0];
    Object.assign(p, { shared: false, family, unit: family.unit, up: null, charts: [centred(roomy(family.unit, { side: true }))] });
  });

  // Which page someone's own place is on, and which page lists their children
  const personOn = new Map(), kidsOn = new Map();
  pages.forEach((p, i) => p.charts.forEach(({ chart }) => {
    const cutHere = new Set(chart.cut.map(c => c.unit));
    chart.cells.forEach(c => {
      if (!c.away && (!personOn.has(c.id) || c.unit !== chart.unit)) personOn.set(c.id, i + 1);
      if (!cutHere.has(c.unit)) kidsOn.set(c.unit, i + 1);
    });
  }));
  pages.forEach((p, i) => {
    p.number = i + 1;
    if (p.up) p.upPage = personOn.get(p.unit.main);
    p.charts.forEach(({ chart }) => {
      chart.notes = chart.cut.map(c => ({ x: c.x, y: c.y, kind: 'more', page: kidsOn.get(c.unit) }));
      chart.cells.filter(c => c.away).forEach(c => {
        const own = index.unitOf.get(c.id);
        const theirs = own.kids.some(k => index.parents.get(k).some(q => c.unit.members.includes(q)));
        const page = theirs ? kidsOn.get(own) : personOn.get(c.id);
        if (page && page !== i + 1) chart.notes.push({ x: c.x + CELL_W / 2, y: c.y + CELL_H, kind: theirs ? 'children' : 'parents', page });
      });
      // Two that would run into each other: the second goes a line lower
      const ends = new Map();   // height → where each line's last note ends
      chart.notes.sort((a, b) => a.y - b.y || a.x - b.x).forEach(n => {
        const half = n.kind === 'more' ? 26 : 46;
        const lanes = ends.get(n.y) || ends.set(n.y, [-Infinity, -Infinity]).get(n.y);
        n.line = n.x - half >= lanes[0] || lanes[1] > lanes[0] ? 0 : 1;
        lanes[n.line] = n.x + half;
      });
    });
  });
  return pages;
}

/**
 * SVG for one page. text = {
 *   cell(id) → { name, under, stub }, title(page), chartTitle(family),
 *   note(kind, page), up(page), foot(page, pages) }
 */
function pageSVG(page, pages, paper, text) {
  const { w, h } = paper;
  const out = [`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}pt" height="${h}pt">`,
    `<rect width="${w}" height="${h}" fill="#fff"/>`,
    printText(PAGE_MARGIN, PAGE_MARGIN + 6, text.title(page), { size: 17, bold: true, colour: PRINT.green, anchor: 'start' })];
  page.charts.forEach(({ chart, x, y, k, family }) => {
    if (family) out.push(printText(x, y - 11, text.chartTitle(family), { size: 10, bold: true, colour: PRINT.green, anchor: 'start' }));
    out.push(`<g transform="translate(${round(x)},${round(y)}) scale(${round(k)})">`);
    out.push(`<path d="${chart.lines.join('')}" fill="none" stroke="${PRINT.line}" stroke-width="1.2"/>`);
    chart.cells.forEach(c => out.push(printCell(c.x, c.y, CELL_W, CELL_H, text.cell(c.id), c.mate)));
    chart.notes.forEach(n => out.push(printText(n.x, n.y + 10 + n.line * 11, text.note(n.kind, n.page), { size: 9, bold: true, colour: PRINT.green })));
    out.push('</g>');
  });
  const footY = h - PAGE_MARGIN + 4;
  if (page.upPage) out.push(printText(PAGE_MARGIN, footY, text.up(page.upPage), { size: 10, bold: true, colour: PRINT.green, anchor: 'start' }));
  out.push(printText(w - PAGE_MARGIN, footY, text.foot(page.number, pages.length), { size: 9, colour: PRINT.soft, anchor: 'end' }), '</svg>');
  return out.join('\n');
}

const PRINT = { ink: '#1C1A14', soft: '#5A5446', line: '#4A4438', green: '#2D4A3E', mate: '#FFFBF0' };
const round = v => Math.round(v * 1000) / 1000;
const printSafe = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function printText(x, y, s, { size, bold, colour = PRINT.ink, anchor = 'middle' }) {
  return `<text x="${round(x)}" y="${round(y)}" font-size="${round(size)}"${bold ? ' font-weight="600"' : ''} fill="${colour}" text-anchor="${anchor}" dominant-baseline="central">${printSafe(s)}</text>`;
}

// Name on top; surname and years under it. Long names are set smaller.
function printCell(x, y, w, h, { name, under, stub }, mate) {
  const size = (s, most) => Math.min(most, (w - 6) / (Math.max(1, [...s].length) * .56));
  return `<rect x="${round(x)}" y="${round(y)}" width="${w}" height="${h}" fill="${mate ? PRINT.mate : '#fff'}" stroke="${PRINT.green}" stroke-width=".9"${stub ? ' stroke-dasharray="4,2.5"' : ''}/>`
    + printText(x + w / 2, y + h * (under ? .34 : .5), name, { size: size(name, NAME_PT), bold: true })
    + (under ? printText(x + w / 2, y + h * .74, under, { size: size(under, 9.2), colour: PRINT.soft }) : '');
}

if (typeof module !== 'undefined' && typeof besidePartners === 'undefined') Object.assign(globalThis, require('./families.js'));
if (typeof module !== 'undefined') module.exports = { PAPERS, branchChart, planPages, pageSVG, printCell, printText, NAME_PT };
