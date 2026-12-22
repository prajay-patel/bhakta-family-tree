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
// Everything is built from blocks: { rows: { row: [{ l, r, grp }…] } }, with
// rows and x relative to the block's own top person. Blocks are pushed together
// row by row, so nothing in them can overlap.

function blockOf(grp) {
  return { rows: { 0: [{ l: -grp.w / 2, r: grp.w / 2, grp }] }, trunks: [] };
}
function shiftBlock(b, dRow, dx) {
  const rows = {};
  Object.entries(b.rows).forEach(([r, list]) => {
    rows[+r + dRow] = list.map(s => ({ ...s, l: s.l + dx, r: s.r + dx }));
  });
  return { rows, trunks: b.trunks.map(t => ({ ...t, x: t.x + dx })) };
}
function addBlock(a, b) {
  Object.entries(b.rows).forEach(([r, list]) => { a.rows[r] = (a.rows[r] || []).concat(list); });
  a.trunks = a.trunks.concat(b.trunks);
  return a;
}
const rowLeft  = (b, r) => Math.min(...b.rows[r].map(s => s.l));
const rowRight = (b, r) => Math.max(...b.rows[r].map(s => s.r));
const rowsOf   = b => Object.keys(b.rows).map(Number);
const blockLeft  = b => Math.min(...rowsOf(b).map(r => rowLeft(b, r)));
const blockRight = b => Math.max(...rowsOf(b).map(r => rowRight(b, r)));

// How far right b has to move to sit clear of a in every row they share
function clearance(a, b, gap) {
  const shared = rowsOf(b).filter(r => a.rows[r]);
  return shared.length ? Math.max(...shared.map(r => rowRight(a, r) + gap - rowLeft(b, r)))
                       : blockRight(a) + gap - blockLeft(b);
}

// The free place in a row nearest to `want` for something `w` wide
function freeSlot(b, row, want, w, gap) {
  const taken = (b.rows[row] || []).slice().sort((x, y) => x.l - y.l);
  const fits = x => taken.every(s => x + w / 2 + gap <= s.l + .01 || x - w / 2 - gap >= s.r - .01);
  return [want, ...taken.flatMap(s => [s.l - gap - w / 2, s.r + gap + w / 2])]
    .filter(fits).sort((x, y) => Math.abs(x - want) - Math.abs(y - want))[0];
}

/**
 * Lay the groups out no wider than about `maxW`. Sets grp.x, grp.row, grp.home
 * (key of the parents it is drawn under), and grp.trunkX where the children
 * take more than one row.
 *   parentKeys = { groupKey: [keys of groups holding a member's parents] }
 *   inOrder(groups) = the same brothers and sisters, left to right; with
 *     .keepOrder set on the list when that order is more than a guess
 *   sideOf(group, parents) = which partner's parents: < 0 the left one's, > 0 the right one's
 */
function stackFamilies(groups, parentKeys, inOrder, sideOf, gap, maxW) {
  const byKey = {}, kids = {};
  groups.forEach(g => { byKey[g.key] = g; kids[g.key] = []; g.trunkX = undefined; });
  const parentsOf = g => (parentKeys[g.key] || []).map(k => byKey[k]);
  groups.forEach(g => parentsOf(g).forEach(p => kids[p.key].push(g)));

  // A couple belongs under one set of parents: the bigger family. The other
  // set of parents is put beside them, a row up.
  const reach = {};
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
  const home = {};   // group → the parents it is drawn under
  groups.forEach(g => {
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
  groups.forEach(g => { if (home[g.key] && topOf(g) === g) delete home[g.key]; });

  groups.forEach(g => { g.home = home[g.key] && home[g.key].key; });

  const done = new Set();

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
    done.add(grp.key);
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
        const x = Math.min(...rowsOf(below).filter(r => r >= 1 && r <= last).map(r => rowLeft(below, r))) - gap;
        for (let r = 1; r < last; r++) (below.rows[r] = below.rows[r] || []).push({ l: x - 4, r: x + 4 });
        below.trunks.push({ grp, x });
      }
      const first = below.rows[1].filter(s => s.grp && mine.includes(s.grp)).map(s => (s.l + s.r) / 2);
      const x = freeSlot(below, 0, (Math.min(...first) + Math.max(...first)) / 2, grp.w, gap);
      block = addBlock(shiftBlock(block, 0, x), below);
      block = shiftBlock(block, 0, -x);
    }
    // The other parent of these children, with no family of their own on the tree
    kids[grp.key].flatMap(parentsOf).forEach(o => {
      if (done.has(o.key) || home[o.key] || !kids[o.key].every(k => home[k.key] === grp)) return;
      done.add(o.key);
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
      if (done.has(top.key)) return;    // already on the tree: just a longer line
      let family = withInLaws(top);
      const at = rowsOf(family).find(r => family.rows[r].some(s => s.grp === p));
      if (at === undefined) return;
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
    Object.entries(block.rows).forEach(([r, list]) => list.forEach(s => {
      if (s.grp) { s.grp.x = (s.l + s.r) / 2; s.grp.row = +r; }
    }));
    block.trunks.forEach(t => { t.grp.trunkX = t.x; });
  });
  const top = Math.min(...groups.map(g => g.row));
  groups.forEach(g => { g.row -= top; });
}

// Try several widths and keep the one that comes out largest on a landscape page
function stackToFitPage(groups, parentKeys, inOrder, sideOf, gap, rowH, aspect) {
  const widest = Math.max(...groups.map(g => g.w));
  const total = groups.reduce((s, g) => s + g.w + gap, 0);
  let best = null;
  for (let w = Math.max(widest, Math.sqrt(total * rowH * aspect) * .7); ; w *= 1.12) {
    stackFamilies(groups, parentKeys, inOrder, sideOf, gap, w);
    const left = Math.min(...groups.map(g => g.x - g.w / 2)), right = Math.max(...groups.map(g => g.x + g.w / 2));
    const size = Math.max(right - left, (Math.max(...groups.map(g => g.row)) + 1) * rowH * aspect);
    if (!best || size < best.size * .98) best = { size, at: groups.map(g => [g.x, g.row, g.trunkX]) };
    if (w > total) break;
  }
  groups.forEach((g, i) => { [g.x, g.row, g.trunkX] = best.at[i]; });
}

if (typeof module !== 'undefined') module.exports = { familyLinks, treeGenerations, spreadRow, placeFromSaved, spreadRows, stackFamilies, stackToFitPage };
