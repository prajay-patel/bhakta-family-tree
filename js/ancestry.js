/**
 * ancestry.js: what a person's place in the family says about where they come from.
 * ─────────────────────────────────────────────────────────────
 * Everything here is worked out from the tree each time. Nothing is added to
 * anyone's record.
 *
 *   const a = Ancestry(nodeMap, parentsOf)   parentsOf(id) lists the ids of someone's parents
 *   a.birthRange(id)   [earliest, latest] year they can have been born, going by their descendants
 *   a.villages(id)     [{ parent, village }]: the family village on each parent's side
 *   a.path(id)         ['IN', 'GB', 'US']: the countries their family lived in, oldest first
 */
function Ancestry(nodeMap, parentsOf) {
  const YOUNGEST_PARENT = 15, OLDEST_PARENT = 70;
  const real = id => (parentsOf(id) || []).filter(p => nodeMap[p]);
  const children = {};
  Object.keys(nodeMap).forEach(id => real(id).forEach(p => (children[p] = children[p] || []).push(id)));
  const yearOf = n => {
    const m = String(n.birth_year || n.dob || '').match(/\b(1[6-9]\d{2}|20\d{2})\b/);
    return m && !n.dob_unknown ? +m[1] : null;
  };
  // Each lookup remembers its answers, and gives up on anyone it is already
  // working on, so that a mistake in the links can't send it round in circles
  const remember = fn => {
    const known = {}, busy = new Set();
    return id => {
      if (id in known) return known[id];
      if (busy.has(id)) return null;
      busy.add(id);
      const v = fn(id);
      busy.delete(id);
      return (known[id] = v);
    };
  };

  const birthRange = remember(id => {
    const y = yearOf(nodeMap[id]);
    if (y) return [y, y];
    const kids = (children[id] || []).map(c => birthRange(c)).filter(Boolean);
    if (!kids.length) return null;
    const lo = Math.max(...kids.map(k => k[0])) - OLDEST_PARENT, hi = Math.min(...kids.map(k => k[1])) - YOUNGEST_PARENT;
    return lo <= hi ? [lo, hi] : null;
  });

  // A married woman is often recorded under her husband's village, so her
  // father's is used where it is known
  const ownVillage = n => {
    const v = String(n.village_origin || n.village_of_origin || '').split(',')[0].trim();
    return (v && findVillage(v)?.name) || v;   // one spelling (js/villages.js)
  };
  const homeVillage = remember(id => {
    const n = nodeMap[id], own = ownVillage(n);
    const father = real(id).find(p => nodeMap[p].gender === 'male');
    const fathers = father ? homeVillage(father) : null;
    return (n.gender === 'female' ? fathers || own : own || fathers) || null;
  });
  function villages(id) {
    const rows = real(id).map(p => ({ parent: p, village: homeVillage(p) })).filter(r => r.village);
    if (rows.length === 2 && rows[0].village === rows[1].village) {
      // Perhaps only the husband's village: say it once, for him
      return [rows.find(r => nodeMap[r.parent].gender === 'male') || rows[0]];
    }
    return rows.sort((a, b) => (nodeMap[a.parent].gender === 'female') - (nodeMap[b.parent].gender === 'female'));
  }

  // Countries come from `places` on each person: { from, born, moved, lived: [], home }, as
  // country codes. `totals` in the private repo's python/family_paths.py follows the same rules
  const path = remember(id => {
    const p = nodeMap[id].places || {};
    const own = [p.born, p.moved, ...(p.lived || []), p.home].filter(Boolean);
    const before = real(id).map(x => path(x)).filter(x => x && x.length);
    // Of two parents, the one whose path leads to where this person was; else the longer one
    const start = before.find(x => x[x.length - 1] === own[0])
      || before.sort((a, b) => b.length - a.length)[0] || (p.from ? [p.from] : []);
    return [...start, ...own].filter((cc, i, all) => cc !== all[i - 1]);
  });

  return { birthRange, villages, path };
}
