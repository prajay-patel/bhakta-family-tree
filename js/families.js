/**
 * families.js — sorts the tree into families. Used by viewer.html for the
 * printed charts. Nothing here touches the page.
 *
 *   familyIndex(ids, kin, { sort }) → { units, unitOf, families, parents, kids, partners }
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
    here.forEach(p => here.forEach(q => { if (p !== q) partners.get(p).add(q); }));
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
  return { units, unitOf, families, parents, kids, partners };
}

if (typeof module !== 'undefined') module.exports = { familyIndex };
