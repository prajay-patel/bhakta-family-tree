/**
 * treelayout.js — who goes on which row, and where along it. Used by
 * viewer.html, and by map.html to tell older generations apart; needs dagre.
 * Nothing here touches the page.
 *
 *   familyLinks(edges)               → links, from the tree data's edges
 *   treeGenerations(ids, links)      → { id: row }  one row per generation
 *   spreadRow(items, gap)            → sets item.x so nothing on a row overlaps
 *   placeFromSaved(groups, saved, …) → sets group.x from an arrangement saved
 *                                      earlier, fitting in people it doesn't know
 *   stackToFitPage(groups, …)        → for a wide tree: sets group.x and group.row
 *                                      so that brothers and sisters fill several
 *                                      rows and the tree fits a page
 *
 * links = { parents: [[parent, child]…], spouses: [[a, b]…], siblings: [[a, b]…] }
 */

// [from, to] pairs by kind
function familyLinks(edges) {
  const links = { parents: [], spouses: [], siblings: [] };
  edges.forEach(e => {
    const type = e.type || 'parent_of', a = e.source || e.from, b = e.target || e.to;
    if (type.includes('spouse')) links.spouses.push([a, b]);
    else if (type.includes('sibling')) links.siblings.push([a, b]);
    else if (type.includes('parent_of')) links.parents.push([a, b]);
    else if (type.includes('child_of')) links.parents.push([b, a]);
  });
  return links;
}

// Spouses, brothers and sisters, and two parents of the same child belong on
// one row; children go below their parents. Where entries contradict each
// other (someone recorded as having a child with their own niece, say), the
// earlier rule in that list wins and the line to the child just gets longer.
function treeGenerations(ids, links) {
  const root = {};
  ids.forEach(id => { root[id] = id; });
  const find = x => { while (root[x] !== x) x = root[x] = root[root[x]]; return x; };
  const known = ([a, b]) => root[a] !== undefined && root[b] !== undefined && a !== b;
  const parents = links.parents.filter(known);

  // Rows joined so far, as row → rows of their children
  const below = {};
  ids.forEach(id => { below[id] = new Set(); });
  parents.forEach(([p, c]) => below[p].add(c));
  const reaches = (from, to) => {
    const seen = new Set(), todo = [...below[from]].map(find);
    while (todo.length) {
      const x = todo.pop();
      if (x === to) return true;
      if (seen.has(x)) continue;
      seen.add(x);
      below[x].forEach(c => todo.push(find(c)));
    }
    return false;
  };
  const join = (a, b) => {
    a = find(a); b = find(b);
    if (a === b || reaches(a, b) || reaches(b, a)) return;
    root[b] = a;
    below[b].forEach(c => below[a].add(c));
  };
  const chain = lists => Object.values(lists).forEach(l => l.slice(1).forEach(x => join(l[0], x)));

  const kidsOf = {}, parentsOf = {};
  parents.forEach(([p, c]) => {
    (kidsOf[p] = kidsOf[p] || []).push(c);
    (parentsOf[c] = parentsOf[c] || []).push(p);
  });
  links.spouses.filter(known).forEach(([a, b]) => join(a, b));
  links.siblings.filter(known).forEach(([a, b]) => join(a, b));
  chain(kidsOf);
  chain(parentsOf);

  // Dagre picks the rows that keep parent–child lines shortest overall, so
  // an in-law's family lines up with the family they married into.
  const H = 10, SEP = 90;
  const g = new dagre.graphlib.Graph();
  g.setGraph({ rankdir: 'TB', ranksep: SEP });
  g.setDefaultEdgeLabel(() => ({}));
  ids.forEach(id => g.setNode(find(id), { width: 10, height: H }));
  parents.forEach(([p, c]) => {
    const a = find(p), b = find(c);
    if (a === b) return;
    const e = g.edge(a, b);
    if (e) e.weight += 1; else g.setEdge(a, b, { weight: 1, minlen: 1 });
  });
  dagre.layout(g);
  const row = {};
  ids.forEach(id => { row[id] = Math.round((g.node(find(id)).y - H / 2) / (H + SEP)); });
  return row;
}

// Give each item ({ want, w } — wanted centre and width) an x as close as
// possible to where it wants to be, keeping left-to-right order and at least
// `gap` between neighbours. Items that already fit don't move.
function spreadRow(items, gap) {
  const list = items.slice().sort((a, b) => a.want - b.want);
  const blocks = [];
  let packed = 0;
  list.forEach((it, i) => {
    if (i) packed += (list[i - 1].w + it.w) / 2 + gap;
    it.packed = packed;
    let b = { sum: it.want - packed, n: 1, items: [it] };
    while (blocks.length && blocks[blocks.length - 1].sum / blocks[blocks.length - 1].n > b.sum / b.n) {
      const a = blocks.pop();
      b = { sum: a.sum + b.sum, n: a.n + b.n, items: a.items.concat(b.items) };
    }
    blocks.push(b);
  });
  blocks.forEach(b => b.items.forEach(it => { it.x = b.sum / b.n + it.packed; delete it.packed; }));
}

// Position every group (a couple or a single person: { key, members, row, w,
// autoX }) from saved positions, { personId: x }. People are looked up one by
// one, so a couple stays put when one partner's entry is merged or gets a new
// id. Anyone without a saved position goes next to their brothers and sisters,
// else under their parents, else above their children, and neighbours make
// room. slot(group, id) = a member's distance from the group's centre;
// parentKeys = { groupKey: [keys of groups holding a member's parents] }.
function placeFromSaved(groups, saved, slot, parentKeys, gap) {
  const byKey = {}, kidKeys = {};
  groups.forEach(grp => { byKey[grp.key] = grp; grp.want = null; });
  Object.entries(parentKeys).forEach(([k, ps]) => ps.forEach(p => (kidKeys[p] = kidKeys[p] || []).push(k)));
  const mean = l => l.reduce((a, b) => a + b, 0) / l.length;
  const placed = keys => (keys || []).map(k => byKey[k]).filter(x => x.want !== null);

  groups.forEach(grp => {
    const at = grp.members.filter(id => Number.isFinite(saved[id])).map(id => saved[id] - slot(grp, id));
    if (at.length) grp.want = mean(at);
  });

  const beside = (grp, other) => { grp.want = other.want + (other.w + grp.w) / 2 + gap - 1; };
  let waiting = groups.filter(grp => grp.want === null).sort((a, b) => a.autoX - b.autoX);
  const step = () => {
    for (const grp of waiting) {
      const sibs = (parentKeys[grp.key] || []).flatMap(p => placed(kidKeys[p])).filter(s => s.row === grp.row);
      const ps = placed(parentKeys[grp.key]);
      // A couple joining two families sits between them
      if (sibs.length && ps.length > 1) { grp.want = mean(ps.map(p => p.want)); return true; }
      if (sibs.length) { beside(grp, sibs.reduce((a, b) => (b.want > a.want ? b : a))); return true; }
    }
    for (const grp of waiting) {
      const p = placed(parentKeys[grp.key])[0];
      if (!p) continue;
      // First children on record for this family: centre them as a set
      const set = waiting.filter(w => (parentKeys[w.key] || []).includes(p.key));
      let x = p.want - (set.reduce((s, w) => s + w.w, 0) + gap * (set.length - 1)) / 2;
      set.forEach(w => { w.want = x + w.w / 2; x += w.w + gap; });
      return true;
    }
    for (const grp of waiting) {
      const kids = placed(kidKeys[grp.key]);
      if (!kids.length) continue;
      // The other parent of these children, if already placed, else above them
      const other = kids.flatMap(k => placed(parentKeys[k.key])).find(o => o.row === grp.row);
      if (other) beside(grp, other); else grp.want = mean(kids.map(k => k.want));
      return true;
    }
    return false;
  };
  while (waiting.length && step()) waiting = waiting.filter(grp => grp.want === null);

  // Families with no link to anyone placed: to the right of everyone else
  if (waiting.length) {
    const done = groups.filter(grp => grp.want !== null);
    const right = done.length ? Math.max(...done.map(d => d.want + d.w / 2)) + 3 * gap : 0;
    const left = Math.min(...waiting.map(w => w.autoX - w.w / 2));
    waiting.forEach(w => { w.want = w.autoX - left + right; });
  }
  spreadRows(groups, parentKeys, gap);
}

// Spread every row, top to bottom. When a couple had to make room, their
// children start from the same shift, so families stay under their parents.
function spreadRows(groups, parentKeys, gap) {
  const byKey = {}, rows = {};
  groups.forEach(grp => { byKey[grp.key] = grp; (rows[grp.row] = rows[grp.row] || []).push(grp); });
  Object.keys(rows).map(Number).sort((a, b) => a - b).forEach(r => {
    rows[r].forEach(grp => {
      const ps = (parentKeys[grp.key] || []).map(k => byKey[k]).filter(p => p.row < r);
      grp.shift = ps.length ? ps.reduce((s, p) => s + p.moved, 0) / ps.length : 0;
    });
    const items = rows[r].map(grp => ({ grp, want: grp.want + grp.shift, w: grp.w }));
    spreadRow(items, gap);
    items.forEach(it => { it.grp.x = it.x; it.grp.moved = it.x - it.grp.want; });
  });
}

// ── Wide trees: families stacked in several rows ──────────────
// With one row per generation, a big family is many times wider than it is
// tall and can't be printed. Here each couple's children, with everyone below
// them, are packed side by side until the row is full, and the next brothers
// and sisters start a new row underneath, joined by a line down the side.
//
// Everything is built from blocks: { rows: row → { list: [{ l, r, grp }…] } }, with
// rows and x relative to the block's own top person. Blocks are pushed together
// row by row, so nothing in them can overlap.

// Each row also keeps how far it reaches, `l` to `r`, because that is asked for
// far more often than anything is added.
const newBlock = () => ({ rows: new Map(), trunks: [] });
function addToRow(b, r, list, left, right) {
  const row = b.rows.get(r);
  if (!row) { b.rows.set(r, { list, l: left, r: right }); return; }
  row.list = row.list.concat(list);
  row.l = Math.min(row.l, left);
  row.r = Math.max(row.r, right);
}
function blockOf(grp) {
  const l = -grp.w / 2, r = grp.w / 2, b = newBlock();
  addToRow(b, 0, [{ l, r, grp }], l, r);
  return b;
}
function shiftBlock(b, dRow, dx) {
  const out = newBlock();
  b.rows.forEach((row, r) => out.rows.set(r + dRow,
    { list: row.list.map(s => ({ l: s.l + dx, r: s.r + dx, grp: s.grp })), l: row.l + dx, r: row.r + dx }));
  out.trunks = b.trunks.map(t => ({ ...t, x: t.x + dx }));
  return out;
}
function addBlock(a, b) {
  b.rows.forEach((row, r) => addToRow(a, r, row.list, row.l, row.r));
  a.trunks = a.trunks.concat(b.trunks);
  return a;
}
const rowsOf = b => [...b.rows.keys()];
function blockLeft(b)  { let x = Infinity;  b.rows.forEach(row => { if (row.l < x) x = row.l; }); return x; }
function blockRight(b) { let x = -Infinity; b.rows.forEach(row => { if (row.r > x) x = row.r; }); return x; }

// How far right b has to move to sit clear of a in every row they share
function clearance(a, b, gap) {
  let most = -Infinity;
  b.rows.forEach((row, r) => {
    const beside = a.rows.get(r);
    if (beside) most = Math.max(most, beside.r + gap - row.l);
  });
  return most > -Infinity ? most : blockRight(a) + gap - blockLeft(b);
}

// The free place in a row nearest to `want` for something `w` wide
function freeSlot(b, row, want, w, gap) {
  const taken = (b.rows.has(row) ? b.rows.get(row).list : []).slice().sort((x, y) => x.l - y.l);
  const fits = x => taken.every(s => x + w / 2 + gap <= s.l + .01 || x - w / 2 - gap >= s.r - .01);
  return [want, ...taken.flatMap(s => [s.l - gap - w / 2, s.r + gap + w / 2])]
    .filter(fits).sort((x, y) => Math.abs(x - want) - Math.abs(y - want))[0];
}

// Put those with a birth year in order, oldest first, in the places that they
// already have between them. The others, and children of another marriage
// (another `partOf`), stay where they are.
function oldestFirst(list, born, partOf = () => 0) {
  const out = list.slice();
  new Set(list.map(partOf)).forEach(part => {
    const at = list.map((_, i) => i).filter(i => partOf(list[i]) === part && born(list[i]));
    const sorted = at.map(i => list[i]).sort((a, b) => born(a) - born(b));
    at.forEach((i, n) => { out[i] = sorted[n]; });
  });
  return out;
}

/**
 * Lay the groups out no wider than about `maxW`. Sets grp.x, grp.row, grp.home
 * (key of the parents it is drawn under), and grp.trunkX where the children
 * take more than one row.
 *   parentKeys = { groupKey: [keys of groups holding a member's parents] }
 *   inOrder(groups) = the same brothers and sisters, left to right; with
 *     .keepOrder set on the list when that order is more than a guess, and
 *     .byAge = puts any order of them back to oldest first, where that's wanted
 *   sideOf(group, parents) = which partner's parents: < 0 the left one's, > 0 the right one's
 *   known = kept between calls for the same people, so that sizes are counted once
 * Also sets grp.besideOf, on the oldest of a family placed beside the couple who link it.
 */
function stackFamilies(groups, parentKeys, inOrder, sideOf, gap, maxW, known = {}) {
  const byKey = {}, kids = {};
  groups.forEach(g => { byKey[g.key] = g; kids[g.key] = []; g.trunkX = g.besideOf = undefined; });
  const parentsOf = g => (parentKeys[g.key] || []).map(k => byKey[k]);
  groups.forEach(g => parentsOf(g).forEach(p => kids[p.key].push(g)));

  // A couple belongs under one set of parents: the bigger family. The other
  // set of parents is put beside them, a row up.
  const reach = known.reach = known.reach || {};
  const everyoneBelow = g => {
    if (reach[g.key]) return reach[g.key];
    const seen = new Set(), todo = [g];
    while (todo.length) { const x = todo.pop(); if (!seen.has(x.key)) { seen.add(x.key); todo.push(...kids[x.key]); } }
    return (reach[g.key] = seen.size);
  };
  const familySize = g => {
    let most = 0;
    const seen = new Set(), todo = [g];
    while (todo.length) {
      const x = todo.pop();
      if (seen.has(x.key)) continue;
      seen.add(x.key);
      most = Math.max(most, everyoneBelow(x));
      todo.push(...parentsOf(x));
    }
    return most;
  };
  const home = known.home || {};   // group → the parents it is drawn under
  if (!known.home) groups.forEach(g => {
    const ps = parentsOf(g);
    if (ps.length) home[g.key] = ps.map(p => ({ p, n: familySize(p), own: everyoneBelow(p) }))
      .reduce((a, b) => (b.n > a.n || (b.n === a.n && b.own > a.own) ? b : a)).p;
  });
  // Entries that contradict each other can make someone their own ancestor
  const topOf = g => {
    const seen = new Set();
    while (home[g.key] && !seen.has(g.key)) { seen.add(g.key); g = home[g.key]; }
    return g;
  };
  if (!known.home) groups.forEach(g => { if (home[g.key] && topOf(g) === g) delete home[g.key]; });
  known.home = home;

  groups.forEach(g => { g.home = home[g.key] && home[g.key].key; });

  const done = new Set(), placedSoFar = [];
  const place = g => { done.add(g.key); placedSoFar.push(g.key); };
  const apart = new Set();   // oldest couples whose families are too wide to go beside the couple who link them

  // Side by side while there's room, then a new row. The first line's row is
  // the row `at`; each block's own top person stands on its line's row.
  // Unless their order matters, a small family can fill a gap further up.
  const pack = (blocks, at, keepOrder) => {
    const lines = [];
    blocks.forEach(b => {
      for (const line of keepOrder ? lines.slice(-1) : lines) {
        const placed = shiftBlock(b, 0, clearance(line, b, gap));
        const l = Math.min(blockLeft(line), blockLeft(placed)), r = Math.max(blockRight(line), blockRight(placed));
        if (r - l <= maxW) { addBlock(line, placed); return; }
      }
      lines.push(shiftBlock(b, 0, 0));
    });
    let next = at;
    return lines.map((line, i) => {
      const above = i ? -Math.min(...rowsOf(line)) : 0;   // in-laws' parents need room above
      const row = next + above;
      const placed = shiftBlock(line, row, i ? -blockLeft(line) : 0);
      next = Math.max(...rowsOf(placed)) + 1;
      return { row, block: placed };
    });
  };

  const build = grp => {
    place(grp);
    const mine = inOrder(kids[grp.key].filter(k => home[k.key] === grp && !done.has(k.key)));
    let block = blockOf(grp);
    if (mine.length) {
      const lines = pack(mine.map(withInLaws), 1, mine.keepOrder);
      const below = lines[0].block;
      const left = blockLeft(below);
      lines.slice(1).forEach(({ block: b }) => addBlock(below, shiftBlock(b, 0, left)));
      if (lines.length > 1) {
        // Keep a clear strip down the side for the line to the lower rows
        const last = lines[lines.length - 1].row;
        const x = Math.min(...rowsOf(below).filter(r => r >= 1 && r <= last).map(r => below.rows.get(r).l)) - gap;
        for (let r = 1; r < last; r++) addToRow(below, r, [{ l: x - 4, r: x + 4 }], x - 4, x + 4);
        below.trunks.push({ grp, x });
      }
      const first = below.rows.get(1).list.filter(s => s.grp && mine.includes(s.grp)).map(s => (s.l + s.r) / 2);
      const x = freeSlot(below, 0, (Math.min(...first) + Math.max(...first)) / 2, grp.w, gap);
      block = addBlock(shiftBlock(block, 0, x), below);
      block = shiftBlock(block, 0, -x);
    }
    // The other parent of these children, with no family of their own on the tree
    kids[grp.key].flatMap(parentsOf).forEach(o => {
      if (done.has(o.key) || home[o.key] || !kids[o.key].every(k => home[k.key] === grp)) return;
      place(o);
      const x = freeSlot(block, 0, (grp.w + o.w) / 2 + gap, o.w, gap);
      addBlock(block, shiftBlock(blockOf(o), 0, x));
    });
    return block;
  };

  // A couple with everyone below them, and beside them the other parents' family
  const withInLaws = grp => {
    let block = build(grp);
    parentsOf(grp).filter(p => p !== home[grp.key]).forEach(p => {
      const top = topOf(p);
      if (done.has(top.key) || apart.has(top.key)) return;    // elsewhere on the tree: just a longer line
      const before = placedSoFar.length;
      let family = withInLaws(top);
      const at = rowsOf(family).find(r => family.rows.get(r).list.some(s => s.grp === p));
      if (at === undefined) return;
      // Families linked in a chain would make one very wide row of a large tree
      if (groups.length > LARGE && blockRight(family) - blockLeft(family) + blockRight(block) - blockLeft(block) > maxW * 1.1) {
        placedSoFar.splice(before).forEach(key => done.delete(key));
        apart.add(top.key);
        return;
      }
      top.besideOf = grp.key;
      family = shiftBlock(family, -1 - at, 0);
      const toRight = clearance(block, family, gap);
      const toLeft  = clearance(family, block, gap);
      const placed = sideOf(grp, p) > 0 ? shiftBlock(family, 0, toRight) : shiftBlock(family, 0, -toLeft);
      block = addBlock(block, placed);
    });
    return block;
  };

  const tops = groups.filter(g => !home[g.key])
    .sort((a, b) => everyoneBelow(b) - everyoneBelow(a) || a.autoX - b.autoX);
  const blocks = [];
  tops.forEach(g => { if (!done.has(g.key)) blocks.push(withInLaws(g)); });
  groups.forEach(g => { if (!done.has(g.key)) blocks.push(withInLaws(g)); });

  pack(blocks, 0).forEach(({ block }) => {
    block.rows.forEach(({ list }, r) => list.forEach(s => {
      if (s.grp) { s.grp.x = (s.l + s.r) / 2; s.grp.row = r; }
    }));
    block.trunks.forEach(t => { t.grp.trunkX = t.x; });
  });
  const top = Math.min(...groups.map(g => g.row));
  groups.forEach(g => { g.row -= top; });
}

// ── Families joined by a marriage ──
// Someone whose parents are drawn elsewhere has a long line to them. These are
// the lines that make a tree hard to follow, so the layout is chosen by its size
// on the page and by how far they run and how many people they run through.
const LINE_COST = .3;       // a line as long as the tree is wide, against making the tree that much bigger
const CROSSED_COST = .02;   // each person a line runs through
const LARGE = 150;          // couples and single people from which a tree counts as large
const ORDER_COST = .03;     // brothers and sisters in the opposite order from before
const AGE_COST = .1;       // someone to the left of an older brother or sister in the same row

function marriageLines(groups, parentKeys, home) {
  const byKey = {};
  groups.forEach(g => { byKey[g.key] = g; });
  return groups.flatMap(g => (parentKeys[g.key] || []).map(k => byKey[k])
    .filter(p => p !== home[g.key]).map(p => ({ from: p, to: g })));
}

// Try several widths and keep the one that comes out largest on a landscape
// page. Brothers and sisters, and partners, may change places where that brings
// two linked families together, unless someone arranged them by hand (.fixed on
// the list from inOrder). Those with birth years stay oldest first (.byAge).
// Sets grp.turned where partners should change places.
//   older  = [[older, younger]…], keys of brothers and sisters who may be drawn
//            under different couples: the older one goes on the left if it can
//   oneRow = never start a second row of brothers and sisters
function stackToFitPage(groups, parentKeys, inOrder, sideOf, gap, rowH, aspect, { older = [], oneRow = false } = {}) {
  const widest = Math.max(...groups.map(g => g.w));
  const total = groups.reduce((s, g) => s + g.w + gap, 0);
  const known = {}, byKey = {};
  groups.forEach(g => { byKey[g.key] = g; });
  let plan = { order: {}, turned: {} }, lists = {}, lines = null, unit = 0;

  // The usual order depends only on who is asked about, and the same families
  // come up in every plan
  const usual = new Map();
  const usualOrder = list => {
    const name = list.map(g => g.key).join('|');
    if (!usual.has(name)) usual.set(name, inOrder(list));
    return usual.get(name);
  };
  const ordered = list => {
    const base = usualOrder(list), at = base.length && base[0].home, mine = plan.order[at];
    if (at && (!lists[at] || lists[at].length < base.length)) lists[at] = base;
    // Children of someone who married more than once stay with their own marriage
    if (at && byKey[at].members.length > 2) base.fixed = true;
    if (!mine || base.fixed) return base;
    const planned = base.slice().sort((a, b) => mine.indexOf(a.key) - mine.indexOf(b.key));
    return Object.assign(base.byAge ? base.byAge(planned) : planned, { keepOrder: true });
  };
  const side = (g, p) => sideOf(g, p) * (plan.turned[g.key] ? -1 : 1);

  const lineCost = () => {
    if (!lines.length) return 0;
    // In a large tree the many lines together shouldn't outweigh its size on the page
    const share = groups.length > LARGE ? Math.min(1, 12 / lines.length) : 1;
    const rows = {};
    groups.forEach(g => (rows[g.row] = rows[g.row] || []).push(g));
    return lines.reduce((sum, { from, to }) => {
      const x = to.x + side(to, from) * (to.w + gap) / to.members.length;
      let through = 0;
      for (let r = from.row + 1; r < to.row; r++) through += (rows[r] || []).some(g => Math.abs(g.x - x) < g.w / 2) ? 1 : 0;
      return sum + share * (LINE_COST * (Math.abs(from.x - x) + Math.abs(to.row - from.row) * rowH) / unit + CROSSED_COST * through);
    }, 0);
  };

  const ageCost = () => AGE_COST * older.filter(([a, b]) => byKey[a].row === byKey[b].row && byKey[a].x > byKey[b].x).length;

  const widths = oneRow ? [Infinity] : [];
  if (!oneRow) for (let w = Math.max(widest, Math.sqrt(total * rowH * aspect) * .7); !widths.length || widths[widths.length - 1] <= total; w *= 1.12) widths.push(w);

  // How much of the usual order a plan gives up, so that of two equally good ones
  // the tree changes least
  const orderCost = () => Object.entries(plan.order).reduce((sum, [at, mine]) => {
    const was = lists[at].map(g => g.key).filter(k => mine.includes(k));
    let swapped = 0;
    was.forEach((k, i) => was.slice(i + 1).forEach(l => { if (mine.indexOf(l) < mine.indexOf(k)) swapped++; }));
    return sum + ORDER_COST * swapped / Math.max(1, was.length * (was.length - 1) / 2);
  }, 0);

  const fit = tryWidths => {
    let best = null;
    const moved = orderCost();
    for (const w of tryWidths) {
      stackFamilies(groups, parentKeys, ordered, side, gap, w, known);
      const left = Math.min(...groups.map(g => g.x - g.w / 2)), right = Math.max(...groups.map(g => g.x + g.w / 2));
      const size = Math.max(right - left, (Math.max(...groups.map(g => g.row)) + 1) * rowH * aspect);
      lines = lines || marriageLines(groups, parentKeys, known.home);
      unit = unit || size;
      const cost = size / unit + lineCost() + ageCost() + moved;
      if (!best || cost < best.cost * .98) best = { cost, plan, w, at: groups.map(g => [g.x, g.row, g.trunkX, g.besideOf]) };
    }
    return best;
  };
  const use = found => {
    plan = found.plan;
    groups.forEach((g, i) => { [g.x, g.row, g.trunkX, g.besideOf] = found.at[i]; });
  };

  // From someone up to the oldest of their family, and on through the couple
  // that family stands beside
  const upFrom = g => {
    const path = [], seen = new Set();
    while (g && !seen.has(g)) { seen.add(g); path.push(g); g = known.home[g.key] || byKey[g.besideOf]; }
    return path;
  };
  const moved = (order, at, key, to) => {   // to = first, last, or [neighbour, 0 before or 1 after]
    if (!lists[at] || lists[at].fixed) return;
    const l = (order[at] || lists[at].map(g => g.key)).filter(k => k !== key);
    l.splice(to === 'first' ? 0 : to === 'last' ? l.length : l.indexOf(to[0]) + to[1], 0, key);
    order[at] = lists[at].byAge ? lists[at].byAge(l.map(k => byKey[k])).map(g => g.key) : l;
  };
  const turnTo = (turned, g, p, want) => {   // want = the side of the couple that p's family should be on
    if (g.members.length < 3 && sideOf(g, p) * (turned[g.key] ? -1 : 1) * want < 0) turned[g.key] = !turned[g.key];
  };

  // Plans that bring the two ends of a line together: the branches they are in
  // side by side, and inside each branch the way to the person at the near edge
  const plansFor = ({ from, to }) => {
    const a = upFrom(from), b = upFrom(to);
    const meet = a.find(g => b.includes(g));
    const ia = meet ? a.indexOf(meet) : a.length, ib = meet ? b.indexOf(meet) : b.length;
    const out = [];
    [1, -1].forEach(dir => [0, 1, 2].forEach(how => [true, false].forEach(edges => {
      const next = { order: { ...plan.order }, turned: { ...plan.turned } };
      const a0 = a[ia - 1], b0 = b[ib - 1];
      if (how < 2 && meet && a0 && b0 && known.home[a0.key] === meet && known.home[b0.key] === meet) {
        if (how) moved(next.order, meet.key, a0.key, [b0.key, dir > 0 ? 0 : 1]);
        else moved(next.order, meet.key, b0.key, [a0.key, dir > 0 ? 1 : 0]);
      } else if (how === 1) return;
      const towards = (path, end, d) => path.slice(0, end).forEach((g, i) => {
        const up = path[i + 1];
        if (!up) return;
        if (known.home[g.key] === up) { if (edges && i + 1 < end) moved(next.order, up.key, g.key, d > 0 ? 'last' : 'first'); }
        else {
          const link = path.slice(0, i + 1).concat(groups).find(p => (parentKeys[up.key] || []).includes(p.key) && p !== known.home[up.key]);
          if (link) turnTo(next.turned, up, link, d);
        }
      });
      towards(a, ia, dir);
      towards(b, ib, -dir);
      turnTo(next.turned, to, from, -dir);
      out.push(next);
    })));
    // Or either branch anywhere among its brothers and sisters, with the couple
    // turned or not: birth order can rule out the places above. Not in a large
    // tree, where there are too many to try.
    if (groups.length > LARGE) return out;
    const turns = to.members.length < 3 ? [plan.turned, { ...plan.turned, [to.key]: !plan.turned[to.key] }] : [plan.turned];
    [a[ia - 1], b[ib - 1]].filter(g => g && meet && known.home[g.key] === meet).forEach(g => {
      lists[meet.key].filter(s => s !== g).forEach(s => [0, 1].forEach(after => turns.forEach(turned => {
        const order = { ...plan.order };
        moved(order, meet.key, g.key, [s.key, after]);
        out.push({ order, turned: { ...turned } });
      })));
    });
    turns.slice(1).forEach(turned => out.push({ order: { ...plan.order }, turned }));
    return out;
  };

  let best = fit(widths);
  if (lines.length) {
    use(best);
    let left = Math.max(12, Math.round(16000 / groups.length));   // so that a big tree still opens quickly
    const tried = new Set();
    for (let better = true; better && left > 0;) {
      better = false;
      const byLength = lines.map(l => ({ ...l, n: Math.abs(l.from.x - l.to.x) + Math.abs(l.from.row - l.to.row) * rowH })).sort((p, q) => q.n - p.n);
      for (const line of byLength) {
        for (const next of plansFor(line)) {
          const name = JSON.stringify([Object.entries(next.order).sort(), Object.keys(next.turned).filter(k => next.turned[k]).sort()]);
          if (tried.has(name)) continue;
          tried.add(name);
          if (left-- <= 0) break;
          plan = next;
          const at = widths.indexOf(best.w);
          const found = fit([at - 2, at, at + 2].filter(i => widths[i]).map(i => widths[i]));
          if (found.cost < best.cost * .99) { best = found; better = true; }
        }
        use(best);
      }
    }
    best = [fit(widths), best].reduce((p, q) => (q.cost < p.cost ? q : p));
  }
  use(best);
  groups.forEach(g => { g.turned = !!plan.turned[g.key]; });
  return best.cost;
}

if (typeof module !== 'undefined') module.exports = { familyLinks, treeGenerations, spreadRow, placeFromSaved, spreadRows, oldestFirst, stackFamilies, stackToFitPage };
