/**
 * kinship.js — "Are we related?" for the tree viewer.
 * ─────────────────────────────────────────────────────────────
 * Given the tree's people and links, works out how person B is related to
 * person A:
 *   1. by blood   — closest common ancestor → "first cousin once removed",
 *                   with the Gujarati term where genders and side are known
 *   2. by marriage — spouse, spouse of a blood relative (Kaki, Mami, Bhabhi, Das…),
 *                   or a blood relative of a spouse (Sasra, Nanand, Salo…)
 *      or step-family: a parent's husband or wife, and their children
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
  const unnamed = new Set(nodes.filter(n => n.unnamed).map(n => n.id));     // "Asha's mother": could be anyone
  const pets = new Set(nodes.filter(n => n.pet).map(n => n.id));             // linked below their owners, like children
  const halves = new Map(), steps = new Map(), previous = new Map();
  edges.forEach(e => {
    const s = e.source || e.from, t = e.target || e.to, type = e.type || '';
    if (!ids.has(s) || !ids.has(t) || s === t) return;
    if (type.includes('parent_of')) { add(parents, t, s); add(children, s, t); }
    else if (type.includes('child_of')) { add(parents, s, t); add(children, t, s); }
    else if (type.includes('spouse')) { add(spouses, s, t); add(spouses, t, s); if (e.previous) { add(previous, s, t); add(previous, t, s); } }
    else if (type === 'half_of') { add(halves, s, t); add(halves, t, s); }
    else if (type === 'step_of') { add(steps, s, t); add(steps, t, s); }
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
  return { parents, children, spouses, siblings, halves, steps, previous, unnamed, pets };
}
// A marriage that has ended, when one of them has married again or they divorced
const isPrevious = (kg, a, b) => (kg.previous.get(a) || new Set()).has(b);

// Half-brothers and half-sisters: they share a parent, and each has another
// parent the other doesn't. While one of those isn't known, they count as full
// brothers and sisters unless the form said otherwise.
function areHalfSiblings(kg, a, b) {
  if (kg.pets.has(a) || kg.pets.has(b)) return false;
  if ((kg.halves.get(a) || new Set()).has(b)) return true;
  const pa = [...(kg.parents.get(a) || [])], pb = [...(kg.parents.get(b) || [])];
  const shared = pa.filter(p => pb.includes(p));
  if (!shared.length || shared.some(isVirtual)) return false;
  const others = ps => ps.filter(p => !shared.includes(p) && !isVirtual(p) && !kg.unnamed.has(p));
  return others(pa).length > 0 && others(pb).length > 0;
}
// Someone's parent besides `known` isn't `not`: they have another one, or the form
// said they are only a half-brother or half-sister of a child those two have
function hasOtherParent(kg, id, known, not) {
  const of = x => kg.parents.get(x) || new Set();
  return [...of(id)].some(p => p !== known && p !== not && !isVirtual(p) && !kg.unnamed.has(p))
    || !of(id).has(not) && [...(kg.halves.get(id) || [])].some(h => of(h).has(known) && of(h).has(not));
}
// Step-brothers and step-sisters: a parent of each is married to the other's, and
// they share none. Unless the form said so, each has to have another parent.
// person → [id, parent, the parent's husband or wife, person]
function stepSiblingsOf(kg, id) {
  const of = x => [...(kg.parents.get(x) || [])], out = new Map();
  of(id).forEach(p => (kg.spouses.get(p) || []).forEach(s => (kg.children.get(s) || []).forEach(c => {
    if (c === id || out.has(c) || of(c).some(q => of(id).includes(q))) return;
    const said = (kg.steps.get(id) || new Set()).has(c);
    if (said || !isPrevious(kg, p, s) && hasOtherParent(kg, id, p, s) && hasOtherParent(kg, c, s, p)) out.set(c, [id, p, s, c]);
  })));
  return out;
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
           half: best.dA > 0 && best.dB > 0 && areHalfSiblings(kg, up[up.length - 2], down[1]),
           chain: up.concat(down.slice(1)) };      // a … ca … b
}

// ── Naming ────────────────────────────────────────────────────
const G_ = g => (g === 'male' || g === 'm') ? 'm' : (g === 'female' || g === 'f') ? 'f' : null;
const pick = (g, m, f, x) => g === 'm' ? m : g === 'f' ? f : x;
const ordinal = n => ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth'][n] || `${n}th`;
const greats = n => n <= 0 ? '' : n === 1 ? 'great-' : `${n}× great-`;
const times = n => n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`;

// Family titles from js/kinterms.js (loaded first in the browser)
const KT = (typeof kinTerm !== 'undefined') ? kinTerm : require('./kinterms.js').kinTerm;
// A title as { gu: 'Nana (નાના), also called Kaka (કાકા)', guShort: 'નાના (કાકા)', key }
function title(key) {
  const t = KT(key), c = KT(key, 'common'), f = KT(key, 'family');
  const gu = (t.short !== c.short && t.short === f.short && t.en !== f.en)        // family term with common in brackets
    ? `${f.en} (${f.gu}), also called ${c.en} (${c.gu})` : `${t.short} (${t.guShort})`;
  return { gu, guShort: t.gu, short: t.short, call: t.en, key };
}
// Either of two titles when B's gender isn't known: "Kaka or Foi (કાકા કે ફોઈ)"
function titleOr(k1, k2) {
  const a = KT(k1), b = KT(k2);
  return { gu: `${a.en} or ${b.en} (${a.gu} કે ${b.gu})`, guShort: `${a.gu} કે ${b.gu}`, short: `${a.short} or ${b.short}`, call: `${a.en} or ${b.en}` };
}
const plain = (latin, gu, key) => ({ gu: `${latin} (${gu})`, guShort: gu, short: latin, call: latin, key });

/**
 * English and Gujarati name for B's relationship to A.
 * ctx genders: side = A's parent on the path (paternal/maternal),
 *              link = A's child or sibling on the path, bParent = B's parent on the path.
 * Gujarati titles follow js/kinterms.js, so the family's own words are used
 * ("Nana (Kaka)" for father's brother).
 */
function bloodLabel(dA, dB, gB, ctx) {
  const side = ctx.side, link = ctx.link, bp = ctx.bParent;
  let en, t = null;
  if (dA === 0) {                                     // B descends from A
    if (dB === 1) { en = pick(gB, 'son', 'daughter', 'child'); t = pick(gB, plain('Dikro', 'દીકરો', 'son'), plain('Dikri', 'દીકરી', 'daughter')); }
    else {
      en = greats(dB - 2) + 'grand' + pick(gB, 'son', 'daughter', 'child');
      if (dB === 2 && link) t = link === 'm' ? pick(gB, plain('Pautra', 'પૌત્ર'), plain('Pautri', 'પૌત્રી')) : pick(gB, plain('Dohitra', 'દોહિત્ર'), plain('Dohitri', 'દોહિત્રી'));
    }
  } else if (dB === 0) {                              // B is A's ancestor
    if (dA === 1) { en = pick(gB, 'father', 'mother', 'parent'); t = pick(gB, plain('Pita', 'પિતા', 'father'), plain('Mata', 'માતા', 'mother')); }
    else {
      en = greats(dA - 2) + 'grand' + pick(gB, 'father', 'mother', 'parent');
      if (dA === 2 && side) t = side === 'm' ? pick(gB, title('dada'), title('dadi'), titleOr('dada', 'dadi')) : pick(gB, title('nana'), title('nani'), titleOr('nana', 'nani'));
      if (dA === 3 && side) t = side === 'm' ? pick(gB, plain('Pardada', 'પરદાદા'), plain('Pardadi', 'પરદાદી')) : pick(gB, plain('Parnana', 'પરનાના'), plain('Parnani', 'પરનાની'));
    }
  } else if (dA === 1 && dB === 1) {
    en = pick(gB, 'brother', 'sister', 'sibling'); t = pick(gB, title('bhai'), title('bhen'));
  } else if (dA === 1) {                              // B descends from A's sibling
    en = greats(dB - 2) + pick(gB, 'nephew', 'niece', 'niece or nephew');
    if (dB === 2 && link) t = link === 'm' ? pick(gB, plain('Bhatrijo', 'ભત્રીજો', 'nephew'), plain('Bhatriji', 'ભત્રીજી', 'niece')) : pick(gB, plain('Bhanej', 'ભાણેજ', 'nephew'), plain('Bhani', 'ભાણી', 'niece'));
  } else if (dB === 1) {                              // B is a sibling of A's ancestor
    en = greats(dA - 2) + pick(gB, 'uncle', 'aunt', 'aunt or uncle');
    if (dA === 2 && side) t = side === 'm' ? pick(gB, title('kaka'), title('foi'), titleOr('kaka', 'foi')) : pick(gB, title('mama'), title('masi'), titleOr('mama', 'masi'));
  } else {
    const degree = Math.min(dA, dB) - 1, removed = Math.abs(dA - dB);
    en = `${ordinal(degree)} cousin${removed ? ' ' + times(removed) + ' removed' : ''}`;
    if (dA === 2 && dB === 2 && side) t = cousinTitle(side, bp, gB);
    // A first cousin's child is called nephew/niece, as for a sibling's child
    if (dA === 2 && dB === 3 && bp) t = bp === 'm' ? pick(gB, plain('Bhatrijo', 'ભત્રીજો', 'nephew'), plain('Bhatriji', 'ભત્રીજી', 'niece')) : pick(gB, plain('Bhanej', 'ભાણેજ', 'nephew'), plain('Bhani', 'ભાણી', 'niece'));
  }
  // No title for this exact relation: go by generation and side, the way
  // relatives are addressed. Any woman of the father's generation on his side
  // is Foi, a cousin of the same generation is Bhai or Bhen, and so on.
  let extended = dA === 2 && dB === 3 && !!t;     // a cousin's child is Bhatrijo by generation too
  if (!t && dA >= 1 && dB >= 1) { t = byGeneration(dA - dB, side, bp, gB); extended = !!t; }
  return { en, gu: t ? t.gu : null, guShort: t ? t.guShort : null, call: t ? t.call : null, key: t ? t.key : null, extended };
}

// A title by generation alone, for a relative who isn't an ancestor or
// descendant: up = how many generations above A that B is. side = A's parent
// on the path, bp = B's parent on the path.
function byGeneration(up, side, bp, gB) {
  if (up === 2 && side) return side === 'm' ? pick(gB, title('dada'), title('dadi'), titleOr('dada', 'dadi')) : pick(gB, title('nana'), title('nani'), titleOr('nana', 'nani'));
  if (up === 1 && side) return side === 'm' ? pick(gB, title('kaka'), title('foi'), titleOr('kaka', 'foi')) : pick(gB, title('mama'), title('masi'), titleOr('mama', 'masi'));
  if (up === 0) {
    const t = pick(gB, title('bhai'), title('bhen'));
    return t && Object.assign({}, t, { key: gB === 'm' ? 'cousin-m' : 'cousin-f' });
  }
  if (up === -1 && bp) return bp === 'm' ? pick(gB, plain('Bhatrijo', 'ભત્રીજો', 'nephew'), plain('Bhatriji', 'ભત્રીજી', 'niece')) : pick(gB, plain('Bhanej', 'ભાણેજ', 'nephew'), plain('Bhani', 'ભાણી', 'niece'));
  return null;
}

// First cousins are bhai / bhen too, so the title also says whose child they
// are, which tells them apart from real brothers and sisters:
// "Pitrai bhai (પિતરાઈ ભાઈ), Nana's son (નાનાનો દીકરો)".
function cousinTitle(side, bp, gB) {
  const bh = pick(gB, ['bhai', 'ભાઈ'], ['bhen', 'બહેન'], ['bhai/bhen', 'ભાઈ/બહેન']);
  const kid = pick(gB, ['son', 'નો દીકરો'], ['daughter', 'ની દીકરી'], ['child', 'નું સંતાન']);
  const whose = key => { const p = KT(key); return { en: `${p.short}'s ${kid[0]}`, gu: `${p.guShort}${kid[1]}` }; };
  const both = (k1, k2) => { const a = KT(k1), b = KT(k2); return { en: `${a.short}'s or ${b.short}'s ${kid[0]}`, gu: `${a.guShort} કે ${b.guShort}${kid[1]}` }; };
  let name = null, w;
  if (side === 'm') {
    if (bp === 'm') { name = ['Pitrai ' + bh[0], 'પિતરાઈ ' + bh[1]]; w = whose('kaka'); }
    else if (bp === 'f') w = whose('foi');
    else w = both('kaka', 'foi');
  } else {
    if (bp === 'f') { name = ['Masiyai ' + bh[0], 'માસિયાઈ ' + bh[1]]; w = whose('masi'); }
    else if (bp === 'm') w = whose('mama');
    else w = both('mama', 'masi');
  }
  const key = gB === 'm' ? 'cousin-m' : gB === 'f' ? 'cousin-f' : 'cousin';
  if (!name) name = ['Cousin', `${bh[1]}`];
  return { gu: `${name[0]} (${name[1]}), ${w.en} (${w.gu})`, guShort: `${name[1]} (${w.gu})`, short: name[0], call: name[0] === 'Cousin' ? bh[0][0].toUpperCase() + bh[0].slice(1) : name[0], key };
}

// B is married to A's blood relative R (whose relationship to A is relR)
// ended = that marriage is over; step = R is A's parent and B isn't A's other parent
function spouseOfLabel(relR, gB, ended, step) {
  const word = pick(gB, 'husband', 'wife', 'spouse');
  if (ended) return { en: `${relR.en}'s previous ${word}`, gu: null, guShort: null };
  if (/^(father|mother|parent)$/.test(relR.base)) {
    if (!step) return { en: `${relR.en}'s ${word}`, gu: null, guShort: null };
    const t = pick(gB, plain('Savka pita', 'સાવકા પિતા'), plain('Savki maa', 'સાવકી મા'));
    return { en: pick(gB, 'step-father', 'step-mother', 'step-parent'), gu: t ? t.gu : null, guShort: t ? t.guShort : null };
  }
  const map = {
    'uncle': pick(gB, 'uncle by marriage', 'aunt by marriage', 'aunt or uncle by marriage'),
    'aunt': pick(gB, 'uncle by marriage', 'aunt by marriage', 'aunt or uncle by marriage'),
    'brother': pick(gB, 'brother-in-law', 'sister-in-law', 'sibling-in-law'),
    'sister': pick(gB, 'brother-in-law', 'sister-in-law', 'sibling-in-law'),
    'son': pick(gB, 'son-in-law', 'daughter-in-law', 'child-in-law'),
    'daughter': pick(gB, 'son-in-law', 'daughter-in-law', 'child-in-law'),
  };
  // Title of R's spouse, by R's title. A cousin brother's wife is Bhabhi and a
  // cousin sister's husband is Das, just as for a real brother or sister.
  const spouseTitle = { kaka: 'kaki', mama: 'mami', masi: 'masa', foi: 'fuva', bhai: 'bhabhi', bhen: 'banevi',
                        'cousin-m': 'bhabhi', 'cousin-f': 'banevi', dada: 'dadi', dadi: 'dada', nana: 'nani', nani: 'nana' };
  let t = null;
  // Kaki, Fuva and the rest say whether it is a man or a woman, so they don't fit everyone
  const forMan = { kaki: 0, mami: 0, bhabhi: 0, dadi: 0, nani: 0, masa: 1, fuva: 1, banevi: 1, dada: 1, nana: 1 }[spouseTitle[relR.key]];
  const fits = forMan === undefined || !gB || (gB === 'm') === !!forMan;
  if (spouseTitle[relR.key]) t = fits ? title(spouseTitle[relR.key]) : null;
  else if (gB === 'm' && /^(son|nephew)$/.test(relR.key) || gB === 'f' && /^(daughter|niece)$/.test(relR.key)) t = null;      // Vahu is a wife, Jamai a husband
  else if (relR.key === 'son') t = plain('Vahu', 'વહુ');
  else if (relR.key === 'daughter' || relR.key === 'niece') t = plain('Jamai', 'જમાઈ');
  else if (relR.key === 'nephew') t = plain('Vahu', 'વહુ');
  let en = map[relR.base];
  if (!en && /^cousin/.test(relR.key || '')) en = pick(gB, "cousin's husband", "cousin's wife", "cousin's spouse");
  return { en: en || `${relR.en}'s ${pick(gB, 'husband', 'wife', 'spouse')}`, gu: t ? t.gu : null, guShort: t ? t.guShort : null, call: t ? t.call : null,
           extended: !!(t && relR.extended) };
}

// B is a blood relative (relB) of A's spouse S
// ended = that marriage is over; step = B is S's child, with another parent who isn't A
function spousesRelLabel(relB, gB, gS, ended, step) {
  if (ended) return { en: `previous ${pick(gS, 'husband', 'wife', 'spouse')}'s ${relB.en}`, gu: null, guShort: null };
  if (step) {
    const t = pick(gB, plain('Savko dikro', 'સાવકો દીકરો'), plain('Savki dikri', 'સાવકી દીકરી'));
    return { en: pick(gB, 'step-son', 'step-daughter', 'step-child'), gu: t ? t.gu : null, guShort: t ? t.guShort : null };
  }
  const inlaw = { 'father': 'father-in-law', 'mother': 'mother-in-law', 'parent': 'parent-in-law',
                  'brother': 'brother-in-law', 'sister': 'sister-in-law', 'sibling': 'sibling-in-law' };
  let gu = null;
  if (relB.base === 'father') gu = 'Sasra (સસરા)';
  else if (relB.base === 'mother') gu = 'Sasu (સાસુ)';
  else if (relB.base === 'brother') gu = gS === 'm' ? 'Diyar / Jeth (દિયર / જેઠ)' : gS === 'f' ? 'Salo (સાળો)' : null;
  else if (relB.base === 'sister') gu = gS === 'm' ? 'Nanand (નણંદ)' : gS === 'f' ? 'Sali (સાળી)' : null;
  const spouse = pick(gS, 'husband', 'wife', 'spouse');
  if (gu) { const m = gu.match(/\(([^)]*)\)/); return { en: inlaw[relB.base] || `${spouse}'s ${relB.en}`, gu, guShort: m ? m[1] : null }; }
  // Anyone else in the spouse's family: their title for the spouse, with
  // sasra / sasu for the elders ("Kaka sasra"), the sibling-in-law words for
  // cousins, and the same title for the younger ones.
  const t = inlawTitle(relB, gB, gS);
  return { en: `${spouse}'s ${relB.en}`, gu: t ? t.gu : null, guShort: t ? t.guShort : null, call: t ? t.call : null,
           extended: !!(t && (t.extended || relB.extended)) };
}

function inlawTitle(relB, gB, gS) {
  const k = relB.key;
  const elder = { kaka: 1, kaki: 1, mama: 1, mami: 1, masi: 1, masa: 1, foi: 1, fuva: 1, dada: 1, dadi: 1, nana: 1, nani: 1 };
  if (elder[k] || (relB.call && /^(kaka|kaki|mama|mami|masi|masa|foi|fuva)$/.test(k))) {
    const t = KT(k), c = KT(k, 'common');
    const sx = pick(gB, ['sasra', 'સસરા'], ['sasu', 'સાસુ'], ['sasra/sasu', 'સસરા/સાસુ']);
    const call = `${t.short} ${sx[0]}` + (t.short !== c.short && t.en !== t.short ? ` (${c.short} ${sx[0]})` : '');
    const guShort = `${t.guShort} ${sx[1]}`;
    return { gu: `${call} (${guShort})`, guShort, call };
  }
  if (/^cousin/.test(k || '') || k === 'bhai' || k === 'bhen') {
    // A spouse's cousins are called what their brothers and sisters are
    const t = gB === 'm' ? (gS === 'm' ? plain('Diyar / Jeth', 'દિયર / જેઠ') : gS === 'f' ? plain('Salo', 'સાળો') : null)
            : gB === 'f' ? (gS === 'm' ? plain('Nanand', 'નણંદ') : gS === 'f' ? plain('Sali', 'સાળી') : null) : null;
    return t && Object.assign(t, { extended: true });
  }
  if (k === 'nephew' || k === 'niece') return { gu: relB.gu, guShort: relB.guShort, call: relB.call };
  return null;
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
  if (kg.pets.has(a) || kg.pets.has(b)) return petRelationship(kg, nodeMap, a, b);

  const blood = (x, y) => {
    const r = bloodRelation(kg, x, y);
    if (!r) return null;
    const c = r.chain.filter(id => !isVirtual(id));
    const ctx = { side: r.dA >= 1 ? g(r.chain[1]) : null,
                  link: r.dA === 0 ? g(r.chain[1]) : r.dA === 1 ? g(r.chain[2]) : null,
                  bParent: r.dB >= 1 ? g(r.chain[r.chain.length - 2]) : null };
    if (isVirtual(r.chain[1])) ctx.side = null;
    const l = bloodLabel(r.dA, r.dB, g(y), ctx);
    l.base = l.en;       // 'brother', also for a half-brother: his wife is a sister-in-law all the same
    if (r.half) {
      l.en = `half${/cousin/.test(l.en) ? ' ' : '-'}${l.en}`;
      if (r.dA === 1 && r.dB === 1) {
        const t = pick(g(y), plain('Savko bhai', 'સાવકો ભાઈ'), plain('Savki bhen', 'સાવકી બહેન'));
        if (t) { l.gu = t.gu; l.guShort = t.guShort; l.call = t.call; }
      }
    }
    return Object.assign(r, l, { chain: c });
  };
  // A husband or wife who has died is still Kaka or Kaki. After a divorce, or when nobody said, they aren't.
  const over = (x, y) => isPrevious(kg, x, y) && ((nodeMap[x].partners || {})[y] !== undefined
    ? nodeMap[x].partners[y] !== 'widowed' : [x, y].every(id => nodeMap[id].is_living !== false));

  const direct = blood(a, b);
  if (direct) return { kind: 'blood', en: direct.en, gu: direct.gu, guShort: direct.guShort, call: direct.call, extended: direct.extended, chain: direct.chain,
                       commonAncestors: direct.commonAncestors, steps: describe(kg, nodeMap, direct.chain) };

  // By marriage
  if ((kg.spouses.get(a) || new Set()).has(b)) {
    const gB = g(b);
    if (isPrevious(kg, a, b)) return { kind: 'marriage', en: pick(gB, 'previous husband', 'previous wife', 'previous spouse'),
             gu: pick(gB, 'Pahela na pati (પહેલાંના પતિ)', 'Pahela ni patni (પહેલાંની પત્ની)'), guShort: pick(gB, 'પહેલાંના પતિ', 'પહેલાંની પત્ની'),
             chain: [a, b], steps: describe(kg, nodeMap, [a, b]) };
    return { kind: 'marriage', en: pick(gB, 'husband', 'wife', 'spouse'), gu: pick(gB, 'Pati (પતિ)', 'Patni (પત્ની)'), guShort: pick(gB, 'પતિ', 'પત્ની'),
             chain: [a, b], steps: describe(kg, nodeMap, [a, b]) };
  }
  const options = [];
  (kg.spouses.get(b) || []).forEach(s => {           // B married into A's family
    const r = blood(a, s);
    const parent = r && r.dA === 1 && r.dB === 0;
    if (r) { const l = spouseOfLabel(r, g(b), parent ? isPrevious(kg, s, b) : over(s, b), parent && hasOtherParent(kg, a, s, b)); options.push({ cost: r.dA + r.dB + (isPrevious(kg, s, b) ? 1.5 : 1), en: l.en, gu: l.gu, guShort: l.guShort, call: l.call, extended: l.extended, chain: r.chain.concat(b) }); }
  });
  (kg.spouses.get(a) || []).forEach(s => {           // B is in A's spouse's family
    const r = blood(s, b);
    const child = r && r.dA === 0 && r.dB === 1;
    if (r) { const l = spousesRelLabel(r, g(b), g(s), child ? isPrevious(kg, a, s) : over(a, s), child && hasOtherParent(kg, b, s, a)); options.push({ cost: r.dA + r.dB + (isPrevious(kg, a, s) ? 1.5 : 1), en: l.en, gu: l.gu, guShort: l.guShort, call: l.call, extended: l.extended, chain: [a].concat(r.chain) }); }
  });
  const step = stepSiblingsOf(kg, a).get(b);         // their parents are married to each other
  if (step) {
    const t = pick(g(b), plain('Savko bhai', 'સાવકો ભાઈ'), plain('Savki bhen', 'સાવકી બહેન'));
    options.push({ cost: 3, en: pick(g(b), 'step-brother', 'step-sister', 'step-sibling'), gu: t ? t.gu : null, guShort: t ? t.guShort : null, chain: step });
  }
  if (options.length) {
    const o = options.sort((x, y) => x.cost - y.cost)[0];
    return { kind: 'marriage', en: o.en, gu: o.gu, guShort: o.guShort, call: o.call || callOf(o.gu), extended: !!o.extended, chain: o.chain, steps: describe(kg, nodeMap, o.chain) };
  }

  // Any chain of links (shortest), else not connected
  const chain = shortestChain(kg, a, b);
  if (chain) return { kind: 'chain', chain, steps: describe(kg, nodeMap, chain) };
  return { kind: 'none', chain: [], steps: [] };
}

// A pet is said through whoever owns it: "Bruno is Asha's cousin's pet". An owner is
// the one who is closest to the other person.
function petRelationship(kg, nodeMap, a, b) {
  const owners = id => [...(kg.parents.get(id) || [])].filter(p => nodeMap[p] && !isVirtual(p));
  const said = (chain, en, guShort) => ({ kind: 'pet', en, gu: null, guShort, chain, steps: describe(kg, nodeMap, chain) });
  const nearest = (from, x) => from.map(o => [o, findRelationship(kg, nodeMap, ...x(o))]).filter(([, r]) => r.kind !== 'none').sort((p, q) => p[1].chain.length - q[1].chain.length)[0];
  if (kg.pets.has(a)) {
    if (owners(a).includes(b)) return said([a, b], 'owner', 'માલિક');
    const shared = kg.pets.has(b) && owners(a).find(o => owners(b).includes(o));
    if (shared) return said([a, shared, b], 'owner’s other pet', 'માલિકનું બીજું પાલતુ');
    const [, r] = nearest(owners(a), o => [o, b]) || [];
    return !r ? { kind: 'none', chain: [], steps: [] } : r.en ? said([a, ...r.chain], `owner’s ${r.en}`, `માલિકના ${r.guShort || r.en}`) : { ...r, chain: [a, ...r.chain], steps: describe(kg, nodeMap, [a, ...r.chain]) };
  }
  if (owners(b).includes(a)) return said([a, b], 'pet', 'પાલતુ');
  const [, r] = nearest(owners(b), o => [a, o]) || [];
  return !r ? { kind: 'none', chain: [], steps: [] } : r.en ? said([...r.chain, b], `${r.en}’s pet`, `${r.guShort || r.en}નું પાલતુ`) : { ...r, chain: [...r.chain, b], steps: describe(kg, nodeMap, [...r.chain, b]) };
}

// The Latin title out of a Gujarati label: "Sasra (સસરા)" → "Sasra"
const callOf = gu => gu ? gu.replace(/\s*\([^)]*\)/g, '').trim() : null;

function shortestChain(kg, a, b) {
  const prev = new Map([[a, null]]), queue = [a];
  const nbrs = x => [...(kg.parents.get(x) || []), ...(kg.children.get(x) || []), ...(kg.spouses.get(x) || []), ...(kg.siblings.get(x) || [])]
    .filter(y => !isVirtual(y) && !(kg.pets.has(y) && y !== b));      // sharing a pet doesn't connect two people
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
    if (kg.pets.has(x) && has(kg.parents, x, y)) rel = 'owner';
    else if (kg.pets.has(y) && has(kg.children, x, y)) rel = 'pet';
    else if (has(kg.parents, x, y)) rel = pick(gy, 'father', 'mother', 'parent');
    else if (has(kg.children, x, y)) rel = pick(gy, 'son', 'daughter', 'child');
    else if (has(kg.spouses, x, y)) rel = (isPrevious(kg, x, y) ? 'previous ' : '') + pick(gy, 'husband', 'wife', 'spouse');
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
  // With two mothers or two fathers, each has a side of their own, called by their name
  if (real2.length === 2 && own_g(real2[0]) && own_g(real2[0]) === own_g(real2[1])) { [father, mother] = real2; sides.named = { paternal: father, maternal: mother }; }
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

/**
 * generationsAround(kg, rootId, n) → Set of the people within n generations of
 * someone, counted as real generations: brothers, sisters and cousins are 0,
 * parents, aunts and uncles 1 up, children, nieces, nephews and cousins'
 * children 1 down. Step-brothers and step-sisters are 0 too.
 *
 * Goes up n + 1 generations and follows every line down from there, so ±1
 * reaches first cousins (through the grandparents), ±2 second cousins, and so
 * on. The ancestors in that last generation are included only where they connect
 * brothers and sisters: at ±1 the grandparents show if a parent has a brother or
 * sister, but nobody else of the grandparents' generation. The person's
 * spouse's family counts the same way, and everyone's spouse comes too.
 */
function generationsAround(kg, rootId, n) {
  const out = new Set([rootId]);
  const partners = id => [...(kg.spouses.get(id) || [])];
  [rootId, ...partners(rootId)].forEach(start => {
    ancestorsOf(kg, start).forEach(({ depth }, ancestor) => {
      if (depth > n + 1) return;
      const connects = (kg.children.get(ancestor) || new Set()).size > 1;
      if (depth === n + 1 && connects && !isVirtual(ancestor)) out.add(ancestor);
      const seen = new Set([ancestor]);
      let line = [ancestor];
      for (let gen = -depth; gen <= n && line.length; gen++) {
        if (gen >= -n) line.forEach(id => { if (!isVirtual(id)) out.add(id); });
        line = line.flatMap(id => [...(kg.children.get(id) || [])]).filter(c => !seen.has(c) && seen.add(c));
      }
    });
  });
  stepSiblingsOf(kg, rootId).forEach((_, id) => out.add(id));
  [...out].forEach(id => partners(id).forEach(sp => out.add(sp)));
  return out;
}

if (typeof module !== 'undefined') module.exports = { buildKinGraph, areHalfSiblings, stepSiblingsOf, isPrevious, findRelationship, bloodLabel, familySides, generationsAround };
