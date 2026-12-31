/**
 * families.js — sorts the tree into families. Used by viewer.html for the
 * printed charts. Nothing here touches the page.
 *
 *   familyIndex(ids, kin, { sort }) → { units, unitOf, families, parents, kids, partners, ended }
 *
 * A family is an oldest couple and everyone below them. Everyone has one place
 * of their own: under their parents, or with the partner whose parents are
 * known. A couple whose parents are both on the tree is in two families; their
 * children go with the larger one, so that nobody is listed twice.
 *
 *   ids    = the people to include (a Set)
 *   kin    = buildKinGraph() from js/kinship.js
 *   sort   = puts brothers and sisters in order: ids → ids
 *   unit   = { key, main, members, others, kids, home, family }
 *              main    = the person whose parents are known (or one of an oldest couple)
 *              members = main and the partners who have no place of their own
 *              others  = partners who do
 *              kids    = ids of the children listed here; home = the unit above
 *            main is null for brothers and sisters whose parents aren't included
 *   unitOf = Map(id → unit)
 *   ended(a, b) = that marriage is a previous one
 *   family = { key, unit, size, index }, largest first
 */
function familyIndex(ids, kin, { sort = x => x } = {}) {
  const inside = id => ids.has(id);
  const list = [...ids];
  const parents = new Map(), kids = new Map(), partners = new Map(), unseen = new Map();
  list.forEach(id => { parents.set(id, []); kids.set(id, []); partners.set(id, new Set()); });
  list.forEach(id => {
    const all = [...(kin.parents.get(id) || [])];
    const here = all.filter(inside);
    here.forEach(p => { parents.get(id).push(p); kids.get(p).push(id); });
    // Someone adopted can have their birth parents here too: then only a marriage makes two of them a couple
    // …and sharing a pet doesn't
    if (here.length <= 2 && !kin.pets?.has(id)) here.forEach(p => here.forEach(q => { if (p !== q) partners.get(p).add(q); }));
    (kin.spouses.get(id) || []).forEach(s => { if (inside(s) && s !== id) partners.get(id).add(s); });
    // Brothers and sisters whose parents aren't shown still belong together
    if (all.length && !here.length) {
      const group = [...unseen.values()].find(g => all.some(p => g.parents.has(p))) || { parents: new Set(), kids: [] };
      all.forEach(p => group.parents.add(p));
      group.kids.push(id);
      unseen.set(group.kids[0], group);
    }
  });
  const under = new Map();   // child → key of the parents who aren't shown
  unseen.forEach((g, first) => { if (g.kids.length > 1) g.kids.forEach(k => under.set(k, `~unseen~${first}`)); });
  const hasParents = id => parents.get(id).length > 0 || under.has(id);

  // How large a family each person comes from
  const large = new Map(list.map(id => [id, 0]));
  const below = starts => {
    const seen = new Set(starts), todo = [...starts];
    while (todo.length) kids.get(todo.pop()).forEach(k => { if (!seen.has(k)) { seen.add(k); todo.push(k); } });
    return seen;
  };
  const measure = starts => { const all = below(starts); all.forEach(id => large.set(id, Math.max(large.get(id), all.size))); };
  list.filter(id => !hasParents(id)).forEach(id => measure([id]));
  unseen.forEach(g => measure(g.kids));

  // Partners with no parents here go with the partner who has them
  const units = new Map(), unitOf = new Map();
  const addUnit = (key, members) => {
    const u = { key, main: members[0], members, kids: [], home: null, family: null };
    units.set(key, u);
    members.forEach(id => unitOf.set(id, u));
    return u;
  };
  const blood = list.filter(hasParents).sort((a, b) => large.get(b) - large.get(a));
  blood.forEach(id => addUnit(id, [id]));
  let ring = blood;
  while (ring.length) {
    const next = [];
    ring.forEach(id => partners.get(id).forEach(p => {
      if (unitOf.has(p)) return;
      unitOf.set(p, unitOf.get(id));
      unitOf.get(id).members.push(p);
      next.push(p);
    }));
    ring = next;
  }
  const tops = [];
  list.forEach(id => {
    if (unitOf.has(id)) return;
    const members = [id];
    const u = addUnit(id, members);
    for (let i = 0; i < members.length; i++) partners.get(members[i]).forEach(p => {
      if (!unitOf.has(p)) { unitOf.set(p, u); members.push(p); }
    });
    tops.push(u);
  });
  new Map([...under].map(([k, key]) => [key, k])).forEach((_, key) => {
    const u = { key, main: null, members: [], kids: [], home: null, family: null };
    units.set(key, u);
    tops.push(u);
  });

  // Children go with one of their parents' units: the larger family
  blood.forEach(id => {
    const own = unitOf.get(id);
    const options = [...new Set(parents.get(id).map(p => unitOf.get(p)))].filter(u => u !== own);
    if (under.has(id)) options.push(units.get(under.get(id)));
    if (!options.length) return;
    const weight = u => (u.main ? large.get(u.main) : 0);
    own.home = options.reduce((a, b) => (weight(b) > weight(a) ? b : a));
    own.home.kids.push(id);
  });

  const families = [];
  const claim = top => {
    const family = { key: top.key, unit: top, size: 0 };
    const todo = [top];
    top.family = family;
    while (todo.length) {
      const u = todo.pop();
      family.size += u.members.length;
      u.kids = u.kids.filter(k => !unitOf.get(k).family);   // entries that go round in a circle
      u.kids.forEach(k => { unitOf.get(k).family = family; todo.push(unitOf.get(k)); });
    }
    families.push(family);
  };
  tops.forEach(claim);
  units.forEach(u => {
    if (u.family) return;
    if (u.home) u.home.kids = u.home.kids.filter(k => unitOf.get(k) !== u);
    u.home = null;
    claim(u);
  });
  families.sort((a, b) => b.size - a.size);
  families.forEach((f, i) => { f.index = i; });
  units.forEach(u => {
    u.kids = sort(u.kids);
    // Partners who have a place of their own elsewhere
    u.others = [...new Set(u.members.flatMap(id => [...partners.get(id)]))].filter(id => unitOf.get(id) !== u);
  });
  const ended = (a, b) => !!kin.previous && (kin.previous.get(a) || new Set()).has(b);
  return { units, unitOf, families, parents, kids, partners, ended };
}

// Someone married twice stands between their two husbands or wives, so that
// each marriage has its own line and its own children under it. With a third
// marriage, or more, the others go on the outside. `ids` come left to right.
function besidePartners(ids, couples) {
  if (ids.length < 3) return ids;
  const mates = id => ids.filter(x => couples.some(([a, b]) => (a === id && b === x) || (b === id && a === x)));
  let line = [];
  const walk = path => {
    if (path.length > line.length) line = path;
    mates(path[path.length - 1]).forEach(x => { if (!path.includes(x)) walk([...path, x]); });
  };
  ids.forEach(id => walk([id]));
  if (ids.indexOf(line[0]) > ids.indexOf(line[line.length - 1])) line = line.slice().reverse();
  let rest = ids.filter(id => !line.includes(id));
  while (rest.length) {
    const id = rest.find(x => mates(x).some(m => line.includes(m))) || rest[0];
    const at = line.findIndex(x => mates(id).includes(x));
    if (at >= 0 && at < (line.length - 1) / 2) line = [id, ...line]; else line = [...line, id];
    rest = rest.filter(x => x !== id);
  }
  return line;
}

/**
 * Lines from parents to their children cross over in a bar, and bars that would
 * run into each other need lanes, 0 at the top. Sets .lane on each of
 * bars = [{ left, right, from, kids }]: from = where the line from the parents
 * comes down (null if it doesn't), kids = where the lines to the children start.
 *
 * Two parents right above another family's child get the higher lane, or their
 * line would seem to run on down to that child.
 */
function barLanes(bars) {
  const NEAR = 10, GAP = 6;
  const below = b => bars.filter(o => o !== b && b.from !== null && o.kids.some(x => Math.abs(x - b.from) < NEAR));
  const least = new Map(bars.map(b => [b, 0]));
  const push = (b, path) => below(b).forEach(o => {
    if (path.includes(o) || least.get(o) > least.get(b)) return;     // two that each want to be higher: leave it
    least.set(o, least.get(b) + 1);
    push(o, [...path, o]);
  });
  bars.forEach(b => push(b, [b]));
  const lanes = [];
  bars.slice().sort((a, b) => least.get(a) - least.get(b) || a.left - b.left).forEach(b => {
    b.lane = least.get(b);
    while ((lanes[b.lane] || []).some(o => b.left - GAP <= o.right && o.left - GAP <= b.right)) b.lane++;
    (lanes[b.lane] = lanes[b.lane] || []).push(b);
  });
  return bars;
}

if (typeof module !== 'undefined') module.exports = { familyIndex, besidePartners, barLanes };
