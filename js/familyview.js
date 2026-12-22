/**
 * familyview.js — the tree shown one family at a time, or around one person.
 * Used by viewer.html, with the families from js/families.js. Nothing here
 * touches the page.
 *
 *   familyPage(index, family, opts)   → one family: a column for each child of
 *                                       the oldest couple, everyone else indented
 *   familyMap(index, opts)            → a circle for each family, joined by marriages
 *   personPage(ids, kin, id, opts)    → one person: ancestors above, descendants below
 *   drawingShapes(drawing, opts)      → any of these as SVG, for the page or a download
 *
 * A couple whose parents are both on the tree is in two families. Their children
 * are listed once, in the larger family, and the other family has a link to it.
 *
 * index = familyIndex() and kin = buildKinGraph() from js/kinship.js. A drawing is
 *   { nodes: Map(id → { x, y, look }), again: [{ id, x, y, look }], lines, links,
 *     notes, frames, circles, w, h }
 * where x, y is the middle of a box, and `again` holds people shown a second time.
 */
const CARD_W = 184, CARD_H = 28;
const CARD_STEP = 35, MATE_STEP = 31, LINK_H = 19, INDENT = 18, COLUMN_GAP = 26;

// Everyone below a unit, themselves not counted
function countBelow(index, unit) {
  let n = 0;
  const todo = unit.kids.slice();
  while (todo.length) { const u = index.unitOf.get(todo.pop()); n += u.members.length; todo.push(...u.kids); }
  return n;
}

function newDrawing() {
  return { nodes: new Map(), again: [], lines: [], links: [], notes: [], frames: [], circles: [], w: 0, h: 0 };
}

// Put a person's box on the drawing. The first time counts as their place,
// unless they have a better one: (own = false).
function putCard(d, id, left, top, look, own = true) {
  const at = { id, x: left + CARD_W / 2, y: top + CARD_H / 2, look };
  if (own && !d.nodes.has(id)) d.nodes.set(id, at); else d.again.push(at);
}

/**
 * One family. opts:
 *   unit   = start from this couple instead of the oldest one
 *   levels = how many generations to list below the top couple
 *   x, y   = where the top left corner goes
 *   alone  = don't link back to the rest of the family above
 *   say    = words, from the viewer: { family(f), child(n, f), childUnder(id),
 *            from(f), alsoUnder(id), more(n), partOf(f), withParent(ids),
 *            onlyParent(ids), oneParent(id) }
 * Adds to `d` if given.
 */
function familyPage(index, family, { unit = family.unit, levels = Infinity, x: left = 0, y: top = 0, say, alone }, d = newDrawing()) {
  const { unitOf, parents } = index;
  const hue = family.index;
  let right = left, bottom = top;
  const reach = (x, y) => { right = Math.max(right, x); bottom = Math.max(bottom, y); };

  // Someone who has a place of their own on this page is only repeated here
  const hasPlace = new Set();
  const visit = (u, level) => { u.members.forEach(id => hasPlace.add(id)); if (level < levels) u.kids.forEach(k => visit(unitOf.get(k), level + 1)); };
  visit(unit, 0);
  const elsewhere = id => hasPlace.has(id);

  // A partner from another unit, and the link that says where they belong
  const partnerLink = (u, id) => {
    const o = unitOf.get(id);
    const shared = o.kids.filter(k => parents.get(k).includes(id) && parents.get(k).some(p => u.members.includes(p)));
    const same = o.family === family;
    const text = shared.length ? (same ? say.childUnder(o.main) : say.child(shared.length, o.family))
      : same || !o.home ? say.alsoUnder(o.home && o.home.main || o.main) : say.from(o.family);
    return { text, hue: o.family.index, from: !shared.length && !same && o.home, go: { family: o.family.key, person: id } };
  };

  // Children by who their parents are, so that a second marriage or a parent
  // who isn't recorded is plain to see
  const groupsOf = u => {
    const groups = new Map();
    u.kids.forEach(k => {
      const ps = parents.get(k).slice().sort(), key = ps.join('+');
      if (!groups.has(key)) groups.set(key, { ps, kids: [] });
      groups.get(key).kids.push(k);
    });
    const out = [...groups.values()];
    const couple = u.members.length + u.others.length > 1;
    out.forEach(g => {
      if (!u.main || (out.length === 1 && (g.ps.length > 1 || !couple))) return;
      const other = g.ps.filter(p => p !== u.main);
      g.note = !g.ps.includes(u.main) ? say.onlyParent(g.ps) : other.length ? say.withParent(other) : say.oneParent(u.main);
    });
    return out;
  };

  const rows = (id, x, y, level) => {
    const u = unitOf.get(id);
    putCard(d, id, x, y, { hue, level });
    reach(x + CARD_W, y + CARD_H);
    y += CARD_STEP;
    [...u.members.filter(m => m !== id), ...u.others].forEach(m => {
      const own = unitOf.get(m) === u;
      putCard(d, m, x, y - 3, { hue: own ? null : unitOf.get(m).family.index, mate: true }, own || !elsewhere(m));
      d.lines.push({ d: `M${x + 13},${y - 11}V${y}`, kind: 'spouse', ids: [id, m] });
      y += MATE_STEP;
      if (!own) {
        d.links.push({ x, y: y - 6, w: CARD_W, ids: [id, m], ...partnerLink(u, m) });
        y += LINK_H + 1;
      }
    });
    reach(x + CARD_W, y - (CARD_STEP - CARD_H));
    const from = y - CARD_STEP + CARD_H;   // under the last box
    if (level >= levels && u.kids.length) {
      const n = countBelow(index, u);
      d.lines.push({ d: `M${x + 7},${from}V${y + LINK_H / 2 - 3}H${x + INDENT}`, kind: 'parent', hue, ids: [id], child: id });
      d.links.push({ x: x + INDENT, y: y - 3, w: CARD_W - INDENT, ids: [id], text: say.more(n), hue, quiet: true, go: { family: family.key, unit: u.key, person: id } });
      reach(x + CARD_W, y + LINK_H);
      return y + LINK_H + 5;
    }
    groupsOf(u).forEach(g => {
      if (g.note) {
        d.notes.push({ x: x + INDENT + 2, y: y + 4, text: g.note, ids: g.ps });
        y += 14;
      }
      g.kids.forEach(k => {
        if (level === 1) y += 6;
        d.lines.push({ d: `M${x + 7},${from}V${y + CARD_H / 2}H${x + INDENT}`, kind: 'parent', hue, ids: g.ps.concat(k), child: k });
        y = rows(k, x + INDENT, y, level + 1);
      });
    });
    return y;
  };

  // The oldest couple, side by side
  const heads = [...unit.members, ...unit.others];
  const step = CARD_W + 14;
  const linked = unit.others.length > 0;
  if (unit.home && !alone) {
    d.links.push({ x: left, y: top, w: CARD_W + 60, ids: [], text: say.partOf(family), hue, quiet: true, go: { family: family.key, person: unit.main } });
    top += LINK_H + 14;
  }
  const columnsTop = heads.length ? top + CARD_H + (linked ? LINK_H + 4 : 0) + 46 : top + 24;
  const columns = [];
  let x = left;
  if (levels > 0) groupsOf(unit).forEach(g => {
    if (g.note) d.notes.push({ x, y: columnsTop - 9, text: g.note, ids: g.ps, back: true });
    g.kids.forEach(k => {
      const start = right;
      right = x;
      const end = rows(k, x, columnsTop, 1);
      d.frames.push({ x: x - 8, y: columnsTop - 8, w: right - x + 16, h: end - columnsTop + 9, hue });
      columns.push({ id: k, x: x + CARD_W / 2, ps: g.ps });
      x = right + COLUMN_GAP;
      right = Math.max(start, right);
    });
  });
  const headsW = heads.length * step - 14;
  const middle = columns.length ? (left + right) / 2 : left + headsW / 2;
  // A row of heads wider than the columns pushes everything to the right
  const headLeft = Math.max(left, middle - headsW / 2);
  heads.forEach((id, i) => {
    const own = unitOf.get(id) === unit;
    putCard(d, id, headLeft + i * step, top, own ? { hue, level: 0 } : { hue: unitOf.get(id).family.index, mate: true }, own || !elsewhere(id));
    if (i) d.lines.push({ d: `M${headLeft + i * step - 14},${top + CARD_H / 2}h14`, kind: 'spouse', ids: [heads[0], id] });
    if (!own) d.links.push({ x: headLeft + i * step, y: top + CARD_H + 3, w: CARD_W, ids: [id], ...partnerLink(unit, id) });
  });
  if (heads.length) reach(headLeft + headsW, top + CARD_H + (linked ? LINK_H + 3 : 0));
  if (columns.length) {
    const bar = columnsTop - 22;
    const start = heads.length > 1 ? headLeft + step - 7 : heads.length ? headLeft + CARD_W / 2 : null;
    const y0 = heads.length > 1 ? top + CARD_H / 2 : top + CARD_H;
    columns.forEach(c => d.lines.push({ kind: 'parent', hue, ids: c.ps.concat(c.id), child: c.id,
      d: (start === null ? `M${columns[0].x},${bar}` : `M${start},${y0}V${bar}`) + `H${c.x}V${columnsTop}` }));
  }
  d.w = Math.max(d.w, right);
  d.h = Math.max(d.h, bottom);
  return Object.assign(d, { box: { left, right, bottom, headLeft, headsW } });
}

// Marriages between families: [{ a, b, couples: [[id, id]…] }], a and b families
function familyMarriages(index) {
  const pairs = new Map(), seen = new Set();
  index.units.forEach(u => u.members.forEach(id => index.partners.get(id).forEach(p => {
    const a = u.family, b = index.unitOf.get(p).family, couple = [id, p].sort().join('+');
    if (a === b || seen.has(couple)) return;
    seen.add(couple);
    const [f, g] = a.index < b.index ? [a, b] : [b, a];
    const key = `${f.index}-${g.index}`;
    if (!pairs.has(key)) pairs.set(key, { a: f, b: g, couples: [] });
    pairs.get(key).couples.push([id, p]);
  })));
  return [...pairs.values()];
}

/**
 * How the families connect. Marriages are named while there are few, then only
 * those of the family `current`; the others show how many there are.
 */
function familyMap(index, { d3, say, current }) {
  const marriages = familyMarriages(index);
  const joined = new Set(marriages.flatMap(m => [m.a, m.b]));
  const shown = index.families.filter(f => f.size > 1 || joined.has(f));
  const spots = new Map(shown.map(f => [f, { f, r: Math.max(Math.sqrt(f.size) * 7 + 42, say.circle(f)[0].length * 3.7 + 10) }]));
  const links = marriages.map(m => ({ source: spots.get(m.a), target: spots.get(m.b), m }));
  const sim = d3.forceSimulation([...spots.values()])
    .force('link', d3.forceLink(links).distance(l => l.source.r + l.target.r + 130).strength(1))
    .force('apart', d3.forceManyBody().strength(-2600))
    .force('x', d3.forceX().strength(.05)).force('y', d3.forceY().strength(.14))
    .force('clear', d3.forceCollide(s => s.r + 45)).stop();
  for (let i = 0; i < 400; i++) sim.tick();

  const d = newDrawing(), all = [...spots.values()];
  if (!all.length) return d;
  const x0 = Math.min(...all.map(s => s.x - s.r)) - 70, y0 = Math.min(...all.map(s => s.y - s.r)) - 10;
  const named = marriages.reduce((n, m) => n + m.couples.length, 0) <= 12;
  links.forEach(({ source: a, target: b, m }) => {
    const [ax, ay, bx, by] = [a.x - x0, a.y - y0, b.x - x0, b.y - y0];
    const far = Math.hypot(bx - ax, by - ay) || 1, t = (a.r + (far - a.r - b.r) / 2) / far;
    const mx = ax + (bx - ax) * t, my = ay + (by - ay) * t;
    d.lines.push({ d: `M${ax},${ay}L${bx},${by}`, kind: 'marriage', wide: Math.min(4, m.couples.length), ids: [] });
    const full = named || m.a === current || m.b === current;
    const texts = full ? m.couples.map(c => ({ text: say.couple(c), person: c[0] })) : [{ text: say.marriages(m.couples.length), person: m.couples[0][0] }];
    texts.forEach((c, i) => {
      const w = c.text.length * 6.4 + 22;
      d.links.push({ x: mx - w / 2, y: my - LINK_H / 2 + (i - (texts.length - 1) / 2) * (LINK_H + 4), w, text: c.text, ids: [], quiet: true, gold: true, centre: true,
        go: { family: index.unitOf.get(c.person).family.key, person: c.person } });
    });
  });
  all.forEach(s => d.circles.push({ x: s.x - x0, y: s.y - y0, r: s.r, hue: s.f.index, family: s.f.key, lines: say.circle(s.f), current: s.f === current }));
  d.w = Math.max(...all.map(s => s.x - x0 + s.r)) + 70;
  d.h = Math.max(...all.map(s => s.y - y0 + s.r)) + 10;
  return d;
}

/**
 * One person in the middle: parents, grandparents and so on above, brothers and
 * sisters beside them, children and everyone below in columns.
 *   up, down = generations to show; hueOf(id) = colour of the family they're from
 *   familyOf(id) = the family someone is from, in the whole tree
 *   above    = also show the ancestors of this partner (for the in-laws' side)
 */
function personPage(ids, kin, id, { up = 4, down = 3, above, hueOf, familyOf, sort, say, isFather }) {
  const GAP = 24, ROW = 96;
  const real = set => [...(set || [])].filter(x => ids.has(x));
  // Down: a family page made of this person, their partners and descendants
  const part = new Set([id]);
  const seen = new Set([id]);
  let line = [id];
  real(kin.spouses.get(id)).forEach(s => part.add(s));
  while (line.length) {
    line = line.flatMap(x => real(kin.children.get(x))).filter(k => !seen.has(k) && seen.add(k));
    line.forEach(k => part.add(k));
  }
  [...seen].forEach(x => {
    real(kin.spouses.get(x)).forEach(s => part.add(s));
    if (x !== id) return;
    real(kin.children.get(x)).forEach(k => real(kin.parents.get(k)).forEach(p => part.add(p)));
  });
  const index = familyIndex(new Set([id, ...part]), kin, { sort });
  const unit = index.unitOf.get(id);
  unit.members.sort((a, b) => (b === id) - (a === id));
  unit.main = id;

  // Up: each pair of parents side by side, over their child
  const parentsOf = x => real(kin.parents.get(x)).slice(0, 2).sort((a, b) => isFather(b) - isFather(a));
  const tree = (x, depth, path) => {
    const ps = depth > 0 ? parentsOf(x).filter(p => !path.includes(p)).map(p => tree(p, depth - 1, path.concat(x))) : [];
    return { id: x, ps, w: Math.max(CARD_W, ps.reduce((n, p) => n + p.w + GAP, -GAP)), deep: ps.length ? 1 + Math.max(...ps.map(p => p.deep)) : 0,
             more: !ps.length && depth === 0 && parentsOf(x).length > 0 };
  };
  const mine = tree(id, up, []);
  const theirs = above && unit.members.concat(unit.others).includes(above) ? tree(above, up, []) : null;
  const deep = Math.max(mine.deep, theirs ? theirs.deep : 0);
  const top = deep * ROW + (mine.more || deep === up ? 20 : 0);

  const sibs = sort([...new Set([...(kin.parents.get(id) || [])].flatMap(p => real(kin.children.get(p))))].filter(x => x !== id));
  const d = familyPage(index, unit.family, { unit, levels: down, say, alone: true, x: 0, y: top });
  const { headLeft, headsW } = d.box;
  // This page's families are cut down to a few people, so name the real ones
  d.links.filter(k => k.from).forEach(k => { k.text = say.from(familyOf(k.go.person)); k.hue = familyOf(k.go.person).index; });
  d.nodes.forEach((at, x) => { if (!at.look.mate) at.look = { ...at.look, hue: hueOf(x) }; else at.look.hue = hueOf(x); });
  [...d.nodes.values(), ...d.again].forEach(at => { if (at.look.level === 1) at.look = { ...at.look, level: 2 }; });   // only the middle one is solid
  d.nodes.get(id).look = { hue: hueOf(id), level: 0, middle: true };
  unit.members.concat(unit.others).forEach(x => { if (x !== id && d.nodes.has(x)) d.nodes.get(x).look = { hue: hueOf(x), mate: true }; });

  // Brothers and sisters, half on each side
  const near = CARD_W + GAP;
  const left = sibs.slice(0, Math.ceil(sibs.length / 2)), rightSibs = sibs.slice(left.length);
  const y = top;
  const spotX = d.nodes.get(id).x;
  const places = left.map((s, i) => ({ s, x: headLeft - (left.length - i) * near }))
    .concat(rightSibs.map((s, i) => ({ s, x: headLeft + headsW + GAP + i * near })));
  const bar = y - 26;
  places.forEach(({ s, x }) => {
    putCard(d, s, x, y, { hue: hueOf(s), level: 2 });
    d.lines.push({ d: `M${spotX},${bar}H${x + CARD_W / 2}V${y}`, kind: 'parent', ids: [s], child: s });
  });
  if (places.length && !mine.ps.length) d.lines.push({ d: `M${spotX},${bar}V${y}`, kind: 'parent', ids: [id], child: id });

  const place = (t, x, yy) => {   // x = middle of t's own box, yy = its top
    let l = x - t.ps.reduce((n, p) => n + p.w + GAP, -GAP) / 2;
    const spots = t.ps.map(p => { const at = l + p.w / 2; l += p.w + GAP; return at; });
    // Parents of someone with only one recorded sit straight above them
    t.ps.forEach((p, i) => {
      const py = yy - ROW;
      const others = new Set([...(kin.parents.get(p.id) || [])].flatMap(q => real(kin.children.get(q))));
      others.delete(p.id);
      putCard(d, p.id, spots[i] - CARD_W / 2, py, { hue: hueOf(p.id), level: 2 });
      d.lines.push({ d: `M${spots[i]},${py + CARD_H}V${yy - 26}H${x}V${yy}`, kind: 'parent', ids: [p.id, t.id], child: t.id });
      if (others.size) d.links.push({ x: spots[i] - 88, y: py + CARD_H + 5, w: 176, text: say.siblings(others.size), ids: [p.id], hue: hueOf(p.id), quiet: true, centre: true, go: { person: p.id } });
      if (p.more) d.links.push({ x: spots[i] - 78, y: py - LINK_H - 4, w: 156, text: say.earlier(), ids: [p.id], hue: hueOf(p.id), quiet: true, centre: true, go: { person: p.id } });
      place(p, spots[i], py);
    });
  };
  // Two sets of ancestors mustn't run into each other: push the partner's to the right
  place(mine, spotX, y);
  if (theirs && theirs.ps.length && d.nodes.has(above)) {
    const at = d.nodes.get(above).x;
    const mineRight = mine.ps.length ? spotX + mine.w / 2 : -Infinity;
    const shift = Math.max(0, mineRight + 2 * GAP - (at - theirs.w / 2));
    if (shift) {
      d.lines.push({ d: `M${at},${y}V${y - 14}H${at + shift}V${y - 26}`, kind: 'parent', ids: [above], child: above });
      const before = d.lines.length;
      place({ ...theirs }, at + shift, y - 0);
      d.lines.slice(before).forEach(l => { if (l.child === above) l.d = l.d.replace(new RegExp(`V${y}$`), `V${y - 26}`); });
    } else place(theirs, at, y);
  }
  return d;
}

// Move a drawing so that it starts at 0,0, and record its size
function frameDrawing(d) {
  let l = Infinity, t = Infinity, r = -Infinity, b = -Infinity;
  const see = (x0, y0, x1, y1) => { l = Math.min(l, x0); t = Math.min(t, y0); r = Math.max(r, x1); b = Math.max(b, y1); };
  [...d.nodes.values(), ...d.again].forEach(c => see(c.x - CARD_W / 2, c.y - CARD_H / 2, c.x + CARD_W / 2, c.y + CARD_H / 2));
  d.links.forEach(k => see(k.x, k.y, k.x + k.w, k.y + LINK_H));
  d.frames.forEach(f => see(f.x, f.y, f.x + f.w, f.y + f.h));
  d.circles.forEach(c => see(c.x - c.r, c.y - c.r, c.x + c.r, c.y + c.r));
  d.notes.forEach(n => see(n.x, n.y - 9, n.x + n.text.length * (n.title ? 8 : 5), n.y + 9));
  if (l === Infinity) l = t = r = b = 0;
  return Object.assign(d, { left: l, top: t, w: r - l, h: b - t });
}

// Colours for the families: the site's own green first, the rest from here.
// They are mixed with the text colour, which keeps them readable on a dark page.
const FAMILY_HUES = ['#B4532A', '#2E5FA8', '#8A3A6E', '#1F7A7A', '#7A6A1F', '#6A4FA3', '#A33B4A', '#3F7D3A'];

/**
 * The drawing as SVG text, moved so that it starts at 0,0. opts:
 *   card(id) → { name, under, stub }
 *   C        = colours: { ink, inkSoft, green, onGreen, gold, mate, page, box, line }
 *   mix(a, b, share) → that share of a, mixed into b
 *   esc      = makes text safe
 *   live     = also what the page needs: classes, data-id and data-link to click
 *   nodeAttrs(id) = more attributes for a person's box, on the page
 *   trace    = Set of children whose line to their parents stands out
 */
function drawingShapes(d, { card, C, mix, esc, live, nodeAttrs, trace = new Set(), focus, faint }) {
  const out = [];
  const raw = hue => (hue === 0 || hue === null || hue === undefined ? C.green : FAMILY_HUES[(hue - 1) % FAMILY_HUES.length]);
  const strong = hue => mix(raw(hue), C.ink, hue ? 82 : 72);
  const n = v => Math.round(v * 100) / 100;
  out.push(`<g transform="translate(${n(-d.left)},${n(-d.top)})">`);
  d.frames.forEach(f => out.push(`<rect x="${n(f.x)}" y="${n(f.y)}" width="${n(f.w)}" height="${n(f.h)}" rx="10" style="fill:${mix(raw(f.hue), C.page, 6)}"/>`));
  const drawLine = l => {
    const on = l.child && trace.has(l.child);
    const colour = l.kind === 'parent' ? (l.hue === undefined ? C.line : strong(l.hue)) : C.gold;
    const width = on ? 3 : l.kind === 'marriage' ? 1.5 + l.wide : l.kind === 'spouse' ? 2 : 1.3;
    return `<path d="${l.d}" style="fill:none;stroke:${colour};stroke-width:${width};stroke-linejoin:round"${trace.size && !on && l.kind === 'parent' ? ' opacity=".55"' : ''}/>`;
  };
  d.lines.filter(l => !trace.has(l.child)).forEach(l => out.push(drawLine(l)));
  d.lines.filter(l => trace.has(l.child)).forEach(l => out.push(drawLine(l)));

  d.circles.forEach(c => {
    const attrs = live ? ` class="fam-link" role="button" tabindex="0" data-link="${esc(JSON.stringify({ family: c.family }))}" aria-label="${esc(c.lines.join(', '))}"` : '';
    out.push(`<g${attrs}><circle cx="${n(c.x)}" cy="${n(c.y)}" r="${n(c.r)}" style="fill:${mix(raw(c.hue), C.page, 16)};stroke:${strong(c.hue)};stroke-width:${c.current ? 4 : 1.6}"/>`);
    c.lines.forEach((t, i) => out.push(`<text x="${n(c.x)}" y="${n(c.y + (i - (c.lines.length - 1) / 2) * 16)}" text-anchor="middle" dominant-baseline="central" style="font-size:${i ? 11 : 12.5}px;font-weight:${i ? 400 : 600};fill:${C.ink}">${esc(t)}</text>`));
    out.push('</g>');
  });

  d.notes.forEach(t => out.push(`<text x="${n(t.x)}" y="${n(t.y)}" dominant-baseline="central" style="font-size:10px;font-style:italic;fill:${C.inkSoft};paint-order:stroke;stroke:${C.page};stroke-width:4px">${esc(t.text)}</text>`));

  const box = (at, own) => {
    const { id, look } = at, { name, under, stub } = card(id);
    const head = look.middle || look.level === 0 || look.level === 1;
    const own2 = look.level === 2;
    const hue = look.hue;
    const family = hue !== null && hue !== undefined;
    const fill = head ? raw(hue) : !family ? C.mate : own2 ? mix(raw(hue), C.box, 18) : mix(raw(hue), C.box, 7);
    const line = family ? strong(hue) : C.gold;
    const chosen = focus === id;
    const text = head ? C.onGreen : C.ink;
    const room = CARD_W - 18 - (under ? [...under].length * 5.6 + 8 : 0);
    const size = Math.max(8.5, Math.min(12, room / (Math.max(1, [...name].length) * .56)));
    const fits = Math.floor(room / (size * .56)), shown = [...name].length > fits + 1 ? [...name].slice(0, fits).join('').trimEnd() + '…' : name;
    out.push(`<g transform="translate(${n(at.x - CARD_W / 2)},${n(at.y - CARD_H / 2)})"${live ? ` class="card-g${faint && faint(id) ? ' faint' : ''}" ${own ? '' : 'data-again="1" '}${nodeAttrs(id, own)}` : ''}>`
      + `<rect width="${CARD_W}" height="${CARD_H}" rx="6" style="fill:${stub && !head ? C.page : fill};stroke:${chosen ? C.gold : line};stroke-width:${chosen ? 3 : 1}${stub ? ';stroke-dasharray:5 3' : ''}"/>`
      + `<text x="9" y="${CARD_H / 2 + .5}" dominant-baseline="central" style="font-size:${n(size)}px;font-weight:${head || own2 ? 600 : 500};fill:${text}">${esc(shown)}</text>`
      + (under ? `<text x="${CARD_W - 8}" y="${CARD_H / 2 + .5}" text-anchor="end" dominant-baseline="central" style="font-size:9.5px;fill:${head ? C.onGreen : C.inkSoft}">${esc(under)}</text>` : '') + '</g>');
  };
  d.again.forEach(at => box(at, false));
  d.nodes.forEach(at => box(at, true));

  d.links.forEach(k => {
    const colour = k.gold ? C.ink : strong(k.hue);
    const fill = k.gold ? mix(C.gold, C.page, 30) : k.quiet ? C.page : raw(k.hue);
    const attrs = live ? ` class="fam-link" role="button" tabindex="0" data-link="${esc(JSON.stringify(k.go))}" aria-label="${esc(k.text)}"` : '';
    const most = Math.floor((k.w - 14) / 5.7), text = [...k.text].length > most ? [...k.text].slice(0, most - 3).join('').trimEnd() + '… ›' : k.text;
    out.push(`<g${attrs}><rect x="${n(k.x)}" y="${n(k.y)}" width="${n(k.w)}" height="${LINK_H}" rx="9.5" style="fill:${fill}"/>`
      + `<text x="${n(k.centre ? k.x + k.w / 2 : k.x + 10)}" y="${n(k.y + LINK_H / 2 + .5)}" text-anchor="${k.centre ? 'middle' : 'start'}" dominant-baseline="central" style="font-size:10.5px;font-weight:600;fill:${k.quiet ? colour : '#FFFFFF'}">${esc(text)}</text></g>`);
  });
  out.push('</g>');
  return out.join('\n');
}

if (typeof module !== 'undefined') module.exports = { familyPage, familyMarriages, familyMap, personPage, frameDrawing, drawingShapes, countBelow, CARD_W, CARD_H, LINK_H };
