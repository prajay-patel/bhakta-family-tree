/**
 * treelayout.js — who goes on which row, and where along it. Used by
 * viewer.html; needs dagre. Nothing here touches the page.
 *
 *   treeGenerations(ids, links)      → { id: row }  one row per generation
 *   spreadRow(items, gap)            → sets item.x so nothing on a row overlaps
 *   placeFromSaved(groups, saved, …) → sets group.x from an arrangement saved
 *                                      earlier, fitting in people it doesn't know
 *
 * links = { parents: [[parent, child]…], spouses: [[a, b]…], siblings: [[a, b]…] }
 */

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

if (typeof module !== 'undefined') module.exports = { treeGenerations, spreadRow, placeFromSaved, spreadRows };
