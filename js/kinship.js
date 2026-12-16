/**
 * kinship.js — "Are we related?" for the tree viewer.
 * ─────────────────────────────────────────────────────────────
 * Given the tree's people and links, works out how person B is related to
 * person A:
 *   1. by blood   — closest common ancestor → "first cousin once removed",
 *                   with the Gujarati term where genders and side are known
 *   2. by marriage — spouse, spouse of a blood relative (Kaki, Mama, Bhabhi…),
 *                   or a blood relative of a spouse (Sasra, Nanand, Salo…)
 *   3. otherwise  — any chain of family links between them
 *   4. or not at all (separate branches of the tree)
 *
 * Pure functions, no DOM: viewer.html builds the UI around findRelationship().
 */

// ── Graph ─────────────────────────────────────────────────────
function buildKinGraph(nodes, edges) {
  const parents = new Map(), children = new Map(), spouses = new Map(), siblings = new Map();
  const add = (m, a, b) => { if (!m.has(a)) m.set(a, new Set()); m.get(a).add(b); };
  const ids = new Set(nodes.map(n => n.id));
  edges.forEach(e => {
    const s = e.source || e.from, t = e.target || e.to, type = e.type || '';
    if (!ids.has(s) || !ids.has(t) || s === t) return;
    if (type.includes('parent_of')) { add(parents, t, s); add(children, s, t); }
    else if (type.includes('child_of')) { add(parents, s, t); add(children, t, s); }
    else if (type.includes('spouse')) { add(spouses, s, t); add(spouses, t, s); }
    else if (type.includes('sibling')) { add(siblings, s, t); add(siblings, t, s); }
  });
  // Siblings recorded only as "sibling_of" (no shared parent in the tree) get
  // a shared stand-in parent, so the usual common-ancestor logic covers them.
  const seen = new Set();
  siblings.forEach((_, start) => {
    if (seen.has(start)) return;
    const group = [], stack = [start];
    while (stack.length) {
      const x = stack.pop();
      if (seen.has(x)) continue;
      seen.add(x); group.push(x);
      (siblings.get(x) || []).forEach(y => stack.push(y));
    }
    const shared = group.every(x => [...(parents.get(x) || [])].some(p => group.every(y => (parents.get(y) || new Set()).has(p))));
    if (shared) return;
    const v = `~sib~${start}`;
    group.forEach(x => { add(parents, x, v); add(children, v, x); });
  });
  return { parents, children, spouses, siblings };
}
const isVirtual = id => typeof id === 'string' && id.startsWith('~sib~');

// Every ancestor of `id` with its generation distance and the child it was reached through
function ancestorsOf(kg, id) {
  const out = new Map([[id, { depth: 0, via: null }]]);
  const queue = [id];
  while (queue.length) {
    const x = queue.shift(), d = out.get(x).depth;
    (kg.parents.get(x) || []).forEach(p => {
      if (!out.has(p)) { out.set(p, { depth: d + 1, via: x }); queue.push(p); }
    });
  }
  return out;
}
const upPath = (anc, ca) => { const p = []; for (let x = ca; x !== null; x = anc.get(x).via) p.unshift(x); return p; };   // [start … ca]

// ── Blood relationship ───────────────────────────────────────
function bloodRelation(kg, a, b) {
  if (a === b) return null;
  const A = ancestorsOf(kg, a), B = ancestorsOf(kg, b);
  let best = null;
  A.forEach((ia, id) => {
    const ib = B.get(id);
    if (!ib) return;
    const score = [ia.depth + ib.depth, Math.max(ia.depth, ib.depth)];
    if (!best || score[0] < best.score[0] || (score[0] === best.score[0] && score[1] < best.score[1])) best = { id, dA: ia.depth, dB: ib.depth, score };
  });
  if (!best) return null;
  // Everyone at the same distance is a common ancestor too (e.g. both grandparents)
  const cas = [];
  A.forEach((ia, id) => { const ib = B.get(id); if (ib && ia.depth === best.dA && ib.depth === best.dB) cas.push(id); });
  const up = upPath(A, best.id);                 // a … ca
  const down = upPath(B, best.id).reverse();      // ca … b
  return { dA: best.dA, dB: best.dB, ca: best.id, commonAncestors: cas.filter(x => !isVirtual(x)),
           chain: up.concat(down.slice(1)) };      // a … ca … b
}

// ── Naming ────────────────────────────────────────────────────
const G_ = g => (g === 'male' || g === 'm') ? 'm' : (g === 'female' || g === 'f') ? 'f' : null;
const pick = (g, m, f, x) => g === 'm' ? m : g === 'f' ? f : x;
const ordinal = n => ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth'][n] || `${n}th`;
const greats = n => n <= 0 ? '' : n === 1 ? 'great-' : `${n}× great-`;
const times = n => n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`;

/**
 * English (and, where possible, Gujarati) name for B's relationship to A.
 * ctx genders: side = A's parent on the path (paternal/maternal),
 *              link = A's child or sibling on the path, bParent = B's parent on the path.
 */
function bloodLabel(dA, dB, gB, ctx) {
  const side = ctx.side, link = ctx.link, bp = ctx.bParent;
  let en, gu = null;
  if (dA === 0) {                                     // B descends from A
    if (dB === 1) { en = pick(gB, 'son', 'daughter', 'child'); gu = pick(gB, 'Dikro (દીકરો)', 'Dikri (દીકરી)'); }
    else {
      en = greats(dB - 2) + 'grand' + pick(gB, 'son', 'daughter', 'child');
      if (dB === 2 && link) gu = link === 'm' ? pick(gB, 'Pautra (પૌત્ર)', 'Pautri (પૌત્રી)') : pick(gB, 'Dohitra (દોહિત્ર)', 'Dohitri (દોહિત્રી)');
    }
  } else if (dB === 0) {                              // B is A's ancestor
    if (dA === 1) { en = pick(gB, 'father', 'mother', 'parent'); gu = pick(gB, 'Pita (પિતા)', 'Mata (માતા)'); }
    else {
      en = greats(dA - 2) + 'grand' + pick(gB, 'father', 'mother', 'parent');
      if (dA === 2 && side) gu = side === 'm' ? pick(gB, 'Dada (દાદા)', 'Dadi (દાદી)', 'Dada or Dadi (દાદા કે દાદી)') : pick(gB, 'Nana (નાના)', 'Nani (નાની)', 'Nana or Nani (નાના કે નાની)');
      if (dA === 3 && side) gu = side === 'm' ? pick(gB, 'Pardada (પરદાદા)', 'Pardadi (પરદાદી)') : pick(gB, 'Parnana (પરનાના)', 'Parnani (પરનાની)');
    }
  } else if (dA === 1 && dB === 1) {
    en = pick(gB, 'brother', 'sister', 'sibling'); gu = pick(gB, 'Bhai (ભાઈ)', 'Bhen (બહેન)');
  } else if (dA === 1) {                              // B descends from A's sibling
    en = greats(dB - 2) + pick(gB, 'nephew', 'niece', 'niece or nephew');
    if (dB === 2 && link) gu = link === 'm' ? pick(gB, 'Bhatrijo (ભત્રીજો)', 'Bhatriji (ભત્રીજી)') : pick(gB, 'Bhanej (ભાણેજ)', 'Bhani (ભાણી)');
  } else if (dB === 1) {                              // B is a sibling of A's ancestor
    en = greats(dA - 2) + pick(gB, 'uncle', 'aunt', 'aunt or uncle');
    if (dA === 2 && side) gu = side === 'm' ? pick(gB, 'Kaka (કાકા)', 'Foi (ફોઈ)', 'Kaka or Foi (કાકા કે ફોઈ)') : pick(gB, 'Mama (મામા)', 'Masi (માસી)', 'Mama or Masi (મામા કે માસી)');
  } else {
    const degree = Math.min(dA, dB) - 1, removed = Math.abs(dA - dB);
    en = `${ordinal(degree)} cousin${removed ? ' ' + times(removed) + ' removed' : ''}`;
    if (dA === 2 && dB === 2 && side && !bp) gu = side === 'm' ? "Kaka's or Foi's child (કાકા કે ફોઈનું સંતાન)" : "Mama's or Masi's child (મામા કે માસીનું સંતાન)";
    if (dA === 2 && dB === 2 && side && bp) {
      const bh = pick(gB, 'bhai', 'bhen', 'bhai/bhen');
      gu = side === 'm'
        ? (bp === 'm' ? `Pitrai ${bh} (પિતરાઈ) — Kaka's child` : `Foiferal ${bh} (ફોઈ-ફેરલ) — Foi's child`)
        : (bp === 'm' ? `Mama's ${pick(gB, 'son', 'daughter', 'child')} (મામાના ${pick(gB, 'દીકરો', 'દીકરી', 'સંતાન')})`
                      : `${pick(gB, 'Masera bhai (માસેરા)', 'Maseri bhen (માસેરી)', 'Masi\'s child (માસીનું સંતાન)')} — Masi's child`);
    }
  }
  return { en, gu };
}

// B is married to A's blood relative R (whose relationship to A is relR)
function spouseOfLabel(relR, gB) {
  const map = {
    'uncle': pick(gB, 'uncle by marriage', 'aunt by marriage', 'aunt or uncle by marriage'),
    'aunt': pick(gB, 'uncle by marriage', 'aunt by marriage', 'aunt or uncle by marriage'),
    'brother': pick(gB, 'brother-in-law', 'sister-in-law', 'sibling-in-law'),
    'sister': pick(gB, 'brother-in-law', 'sister-in-law', 'sibling-in-law'),
    'son': pick(gB, 'son-in-law', 'daughter-in-law', 'child-in-law'),
    'daughter': pick(gB, 'son-in-law', 'daughter-in-law', 'child-in-law'),
    'father': pick(gB, 'step-father', 'step-mother', 'step-parent'),
    'mother': pick(gB, 'step-father', 'step-mother', 'step-parent'),
  };
  const gu = { 'Kaka': 'Kaki (કાકી)', 'Mama': 'Mami (મામી)', 'Masi': 'Masa (માસા)', 'Foi': 'Fuva (ફુવા)',
               'Bhai': 'Bhabhi (ભાભી)', 'Bhen': 'Banevi / Jija (બનેવી)', 'Dikro': 'Vahu (વહુ)', 'Dikri': 'Jamai (જમાઈ)' };
  const g = relR.gu && gu[relR.gu.split(' ')[0]];
  return { en: map[relR.en] || `${relR.en}'s ${pick(gB, 'husband', 'wife', 'spouse')}`, gu: g || null };
}

// B is a blood relative (relB) of A's spouse S
function spousesRelLabel(relB, gB, gS) {
  const inlaw = { 'father': 'father-in-law', 'mother': 'mother-in-law', 'parent': 'parent-in-law',
                  'brother': 'brother-in-law', 'sister': 'sister-in-law', 'sibling': 'sibling-in-law' };
  let gu = null;
  if (relB.en === 'father') gu = 'Sasra (સસરા)';
  else if (relB.en === 'mother') gu = 'Sasu (સાસુ)';
  else if (relB.en === 'brother') gu = gS === 'm' ? 'Diyar / Jeth (દિયર / જેઠ)' : gS === 'f' ? 'Salo (સાળો)' : null;
  else if (relB.en === 'sister') gu = gS === 'm' ? 'Nanand (નણંદ)' : gS === 'f' ? 'Sali (સાળી)' : null;
  const spouse = pick(gS, 'husband', 'wife', 'spouse');
  return { en: inlaw[relB.en] || `${spouse}'s ${relB.en}`, gu };
}

// ── Main entry ────────────────────────────────────────────────
/**
 * findRelationship(kg, nodeMap, a, b) →
 *   { kind: 'same'|'blood'|'marriage'|'chain'|'none', en, gu, chain:[ids], steps:[{from,to,rel}],
 *     commonAncestors:[ids] }
 * `en`/`gu` describe what B is to A ("B is A's <en>").
 */
function findRelationship(kg, nodeMap, a, b) {
  const g = id => G_((nodeMap[id] || {}).gender);
  if (a === b) return { kind: 'same', chain: [a], steps: [] };

  const blood = (x, y) => {
    const r = bloodRelation(kg, x, y);
    if (!r) return null;
    const c = r.chain.filter(id => !isVirtual(id));
    const ctx = { side: r.dA >= 1 ? g(r.chain[1]) : null,
                  link: r.dA === 0 ? g(r.chain[1]) : r.dA === 1 ? g(r.chain[2]) : null,
                  bParent: r.dB >= 1 ? g(r.chain[r.chain.length - 2]) : null };
    if (isVirtual(r.chain[1])) ctx.side = null;
    return Object.assign(r, bloodLabel(r.dA, r.dB, g(y), ctx), { chain: c });
  };

  const direct = blood(a, b);
  if (direct) return { kind: 'blood', en: direct.en, gu: direct.gu, chain: direct.chain,
                       commonAncestors: direct.commonAncestors, steps: describe(kg, nodeMap, direct.chain) };

  // By marriage
  if ((kg.spouses.get(a) || new Set()).has(b)) {
    const gB = g(b);
    return { kind: 'marriage', en: pick(gB, 'husband', 'wife', 'spouse'), gu: pick(gB, 'Pati (પતિ)', 'Patni (પત્ની)'),
             chain: [a, b], steps: describe(kg, nodeMap, [a, b]) };
  }
  const options = [];
  (kg.spouses.get(b) || []).forEach(s => {           // B married into A's family
    const r = blood(a, s);
    if (r) { const l = spouseOfLabel(r, g(b)); options.push({ cost: r.dA + r.dB + 1, en: l.en, gu: l.gu, chain: r.chain.concat(b) }); }
  });
  (kg.spouses.get(a) || []).forEach(s => {           // B is in A's spouse's family
    const r = blood(s, b);
    if (r) { const l = spousesRelLabel(r, g(b), g(s)); options.push({ cost: r.dA + r.dB + 1, en: l.en, gu: l.gu, chain: [a].concat(r.chain) }); }
  });
  if (options.length) {
    const o = options.sort((x, y) => x.cost - y.cost)[0];
    return { kind: 'marriage', en: o.en, gu: o.gu, chain: o.chain, steps: describe(kg, nodeMap, o.chain) };
  }

  // Any chain of links (shortest), else not connected
  const chain = shortestChain(kg, a, b);
  if (chain) return { kind: 'chain', chain, steps: describe(kg, nodeMap, chain) };
  return { kind: 'none', chain: [], steps: [] };
}

function shortestChain(kg, a, b) {
  const prev = new Map([[a, null]]), queue = [a];
  const nbrs = x => [...(kg.parents.get(x) || []), ...(kg.children.get(x) || []), ...(kg.spouses.get(x) || []), ...(kg.siblings.get(x) || [])]
    .filter(y => !isVirtual(y));
  while (queue.length) {
    const x = queue.shift();
    if (x === b) break;
    nbrs(x).forEach(y => { if (!prev.has(y)) { prev.set(y, x); queue.push(y); } });
  }
  if (!prev.has(b)) return null;
  const out = [];
  for (let x = b; x !== null; x = prev.get(x)) out.unshift(x);
  return out;
}

// Each step of a chain in words: "Bhanumati is Prajay's mother"
function describe(kg, nodeMap, chain) {
  const g = id => G_((nodeMap[id] || {}).gender);
  const has = (m, x, y) => (m.get(x) || new Set()).has(y);
  const steps = [];
  for (let i = 1; i < chain.length; i++) {
    const x = chain[i - 1], y = chain[i], gy = g(y);
    let rel;
    if (has(kg.parents, x, y)) rel = pick(gy, 'father', 'mother', 'parent');
    else if (has(kg.children, x, y)) rel = pick(gy, 'son', 'daughter', 'child');
    else if (has(kg.spouses, x, y)) rel = pick(gy, 'husband', 'wife', 'spouse');
    else rel = pick(gy, 'brother', 'sister', 'sibling');   // via a shared or stand-in parent
    steps.push({ from: x, to: y, rel });
  }
  return steps;
}

// ── Sides of the family, measured from one person ─────────────
// Which side of `rootId`'s family each person is on. Measuring from one
// fixed person keeps "paternal" and "maternal" meaning the same thing for
// everyone, whoever added each relative.
//   own      — the person, their parents, siblings, spouses, children and
//              grandchildren (and those descendants' spouses)
//   paternal — the father, his ancestors, everyone descended from them
//              (uncles, aunts, cousins) and their spouses
//   maternal — the same through the mother
//   inlaw    — each spouse's parents, ancestors, their descendants and spouses
// A person can be on more than one side (e.g. cousins who married).
// People with no family link to rootId are on no side.
function familySides(kg, nodeMap, rootId) {
  const sides = new Map();
  const mark = (id, side) => {
    if (isVirtual(id) || !nodeMap[id]) return;
    if (!sides.has(id)) sides.set(id, new Set());
    sides.get(id).add(side);
  };
  const real = s => [...(s || [])].filter(x => !isVirtual(x));
  if (!rootId || !nodeMap[rootId]) return sides;

  const descendants = id => {
    const out = new Set([id]), stack = [id];
    while (stack.length) (kg.children.get(stack.pop()) || []).forEach(c => { if (!out.has(c)) { out.add(c); stack.push(c); } });
    return out;
  };
  // A blood family: `start`, all their ancestors, everyone descended from
  // those ancestors, plus the spouses of all of them.
  const bloodFamily = start => {
    const blood = new Set();
    ancestorsOf(kg, start).forEach((_, a) => descendants(a).forEach(x => blood.add(x)));
    const out = new Set(blood);
    blood.forEach(x => real(kg.spouses.get(x)).forEach(sp => out.add(sp)));
    return out;
  };

  // Own household line
  const own = new Set([rootId]);
  const parents = [...(kg.parents.get(rootId) || [])];
  parents.forEach(p => { own.add(p); (kg.children.get(p) || []).forEach(c => own.add(c)); });
  real(kg.spouses.get(rootId)).forEach(sp => own.add(sp));
  descendants(rootId).forEach(d => { own.add(d); real(kg.spouses.get(d)).forEach(sp => own.add(sp)); });
  own.forEach(id => mark(id, 'own'));

  // Father's and mother's sides. Gender decides which parent is which; with
  // two parents and only one gender known, the other parent is the other side.
  const real2 = parents.filter(p => !isVirtual(p));
  // Gender as recorded; else from a Gujarati name ending (…ben / …bhai);
  // else the opposite of a spouse whose gender is known.
  const own_g = id => {
    const n = nodeMap[id] || {};
    if (n.gender === 'male' || n.gender === 'female') return n.gender;
    const first = String(n.first_name || n.display_name || '').split(' ')[0].toLowerCase();
    if (/ben$/.test(first)) return 'female';
    if (/bhai$/.test(first)) return 'male';
    return '';
  };
  const g = id => own_g(id) || (() => {
    const sg = real(kg.spouses.get(id)).map(own_g).find(Boolean);
    return sg === 'male' ? 'female' : sg === 'female' ? 'male' : '';
  })();
  let father = real2.find(p => g(p) === 'male'), mother = real2.find(p => g(p) === 'female');
  if (real2.length === 2) {
    if (father && !mother) mother = real2.find(p => p !== father);
    if (mother && !father) father = real2.find(p => p !== mother);
  }
  // A parent whose gender isn't known can't be put on either side.
  sides.parentUnknown = real2.some(p => p !== father && p !== mother);

  // The person's own household is shown with every side, so it isn't
  // counted again; each parent is counted on their own side only.
  [[father, 'paternal'], [mother, 'maternal']].forEach(([par, side]) => {
    if (!par) return;
    bloodFamily(par).forEach(id => { if (id === par || !own.has(id)) mark(id, side); });
  });

  // In-laws: each spouse's family
  real(kg.spouses.get(rootId)).forEach(sp => {
    bloodFamily(sp).forEach(id => { if (id === sp || !own.has(id)) mark(id, 'inlaw'); });
  });
  return sides;
}

if (typeof module !== 'undefined') module.exports = { buildKinGraph, findRelationship, bloodLabel, familySides };
