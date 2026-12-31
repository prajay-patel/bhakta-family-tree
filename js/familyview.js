/**
 * familyview.js — the tree shown one family at a time, or around one person, as
 * branches that grow outward and get thinner. Used by viewer.html, with the
 * families from js/families.js and the order of branches from js/untangle.js. Nothing here touches the page.
 *
 *   familyBranches(index, family, opts) → one family, growing from the oldest couple
 *   personBranches(ids, kin, id, opts)  → one person: ancestors above, descendants below
 *   familyMap(index, opts)              → how one family connects to all the others
 *   drawingShapes(drawing, opts)        → any of these as SVG, for the page or a download
 *
 * A couple share one rounded box. A couple whose parents are both on the tree is
 * in two families. Their children are listed once, in the larger family, and the
 * other family has a link to it. A download has them in both.
 *
 * index = familyIndex() and kin = buildKinGraph() from js/kinship.js. A drawing is
 *   { boxes, limbs, ties, links, nodes, left, top, w, h }
 *   boxes = [{ x, y, w, h, rows: [{ id, y, h, size, lead, own }], hue, depth }], x, y the middle
 *   ties  = [{ d, points, ids }], the lines between places that are connected again
 *   trail, on a box, limb or link = the children whose branches lead there from the
 *           middle, itself last
 *   nodes = Map(id → { x, y, w, trail }), each person's own place, and the
 *           children whose branches lead there from the middle
 */
const LINK_H = 17;
const FEW_TIES = 6;     // more than this and only the selected person's are drawn
const MANY_TIES = 12;   // more than this on the map of families and they are straight
const NAME_SIZE = [17, 15, 12.5, 11.5, 11];   // by distance from the middle

const newDrawing = () => ({ boxes: [], limbs: [], ties: [], links: [], nodes: new Map() });

/**
 * One family. opts:
 *   say     = words, from the viewer: { from(f), child(n, f), childUnder(id), alsoUnder(id), children(n), earlier() }
 *   text    = { name(id), width(text, size, bold), and partner(id, ids) =
 *               words after a partner's name, where ids are everyone in the box }
 *   between = [start, end] angles to grow into, in radians; all round if left out
 *   fixed(ids) = whether someone chose the order of these brothers and sisters.
 *             Others are put in the order that keeps connecting lines short,
 *             with the oldest first where born(id) = birth year is known
 *   hues    = Map(child of the oldest couple → colour), kept from one drawing to the next
 *   text    also has mark(a, b) = the words after b's name when b is a's half- or step-brother or sister, or '',
 *             and step = the words for a step-brother or step-sister
 *   isHalf(a, b) = whether two people are half-brothers or half-sisters; pets = Set of the pets
 *   stepsOf(id) = someone's step-brothers and step-sisters: ids. They get a box beside the children,
 *             with a link if their own place is in another family
 *   near    = Set of the people to show, if not everyone: it then grows from the
 *             couple they all come from, with a link where a branch is left out
 *   paper   = for a download: no links or ties, and the children who are listed in
 *             another family are here too, with everyone below them
 */
function familyBranches(index, family, { say, text, between, fixed, born, hues = new Map(), near, paper, stepsOf = () => [], isHalf = () => false, pets = new Set() }) {
  const { unitOf, parents } = index;
  const { top, kept } = nearUnits(index, family, near);
  const seen = new Set(), visitors = new Set();
  const meet = new Map();   // family, or person in two places → the boxes that connect to it
  const connects = (key, b, ids) => meet.set(key, [...(meet.get(key) || []), { b, ids }]);
  const grow = (u, depth) => {
    seen.add(u);
    const lead = u.main || u.members[0];
    const mates = [...u.members.filter(m => m !== lead), ...u.others];
    const b = { ids: lead ? [lead, ...mates] : [], own: id => unitOf.get(id) === u, depth, hue: 0, kids: [], links: [], keep: false };
    // A partner with a place elsewhere gets a link to it
    u.others.forEach(id => {
      const o = unitOf.get(id);
      const shared = o.kids.filter(k => parents.get(k).includes(id) && parents.get(k).some(p => u.members.includes(p)));
      const same = o.family === family;
      if (!shared.length && !same && !o.home) return;
      if (same) connects([u, o].map(v => v.index).sort().join('+'), b, [id, lead]);
      else connects(o.family, b, [id, lead]);
      b.links.push({ hue: o.family.index, go: { family: o.family.key, person: id },
        text: shared.length ? (same ? say.childUnder(o.main) : say.child(shared.length, o.family))
          : same ? say.alsoUnder(o.home && o.home.main || o.main) : say.from(o.family) });
    });
    const elsewhere = paper ? u.others.filter(id => unitOf.get(id).family !== family || u.family !== family)
      .flatMap(id => unitOf.get(id).kids.filter(k => parents.get(k).includes(id) && parents.get(k).some(p => u.members.includes(p)))) : [];
    const all = [...new Set([...u.kids, ...elsewhere])];
    const wanted = v => kept.has(v) || (v.family !== family && v.members.some(id => near.has(id)));
    // Children of the same partner side by side, on the side of that partner
    const place = k => Math.max(0, ...parents.get(k).map(p => mates.indexOf(p)));
    const shown = kept ? all.filter(k => wanted(unitOf.get(k))) : all;
    const kids = mates.length > 1 ? shown.slice().sort((p, q) => place(p) - place(q)) : shown;
    const more = (words, person) => b.links.push({ quiet: true, text: words, go: { family: family.key, person, around: true } });
    if (lead && u === top && u.home) more(say.earlier(), lead);
    if (lead && shown.length < all.length) more(say.children(all.length - shown.length), lead);
    // Step-brothers and step-sisters of the children: a partner's children from another marriage
    const steps = new Set(kids.filter(k => parents.get(k).includes(lead)).flatMap(stepsOf).filter(k => unitOf.has(k) && !parents.get(k).includes(lead) && (!near || near.has(k))));
    const mark = markFrom(kids.filter(k => parents.get(k).includes(lead) && !pets.has(k)), steps, isHalf, text);
    const visiting = [...steps].filter(k => !kids.includes(k) && unitOf.get(k).family !== family && !visitors.has(k) && visitors.add(k));
    const visitor = k => ({ ids: [k], own: () => false, depth: depth + 1, hue: 0, kids: [], keep: false, child: k,
      links: paper ? [] : [{ hue: unitOf.get(k).family.index, go: { family: unitOf.get(k).family.key, person: k }, text: say.from(unitOf.get(k).family) }] });
    [...kids, ...visiting].sort((p, q) => (mates.length > 1 ? place(p) - place(q) : 0)).forEach(k => {
      if (seen.has(unitOf.get(k))) return;
      const kid = visiting.includes(k) ? visitor(k) : grow(unitOf.get(k), depth + 1);
      kid.mark = mark(k);
      kid.place = mates.length > 1 ? place(k) : 0;
      kid.parent = b;
      b.kids.push(kid);
    });
    b.child = lead;
    if (paper) b.links = [];
    return b;
  };
  const root = grow(top, 0);
  // Two marriages into the same family are a second way round, and so are cousins
  // who married each other: a line joins the places
  const ties = [];
  meet.forEach(at => { for (let i = 1; i < at.length; i++) ties.push({ a: at[i - 1].b, b: at[i].b, ids: at.flatMap(p => p.ids) }); });
  orderBranches(root, ties, fixed && (kids => fixed(kids.map(k => k.child))), born && (k => born(k.child)));
  // Colours go round in order, and stay with a branch that is moved
  root.kids.forEach((k, i) => {
    if (!hues.has(k.child)) hues.set(k.child, i === 9 && root.kids.length === 10 ? 5 : i + 1);
    const paint = b => { b.hue = hues.get(k.child); b.kids.forEach(paint); };
    paint(k);
  });
  // The larger the family, the more room its branches need to pass each other
  const loose = 1 + .45 * Math.min(1, Math.max(0, (seen.size - 110) / 140));
  return settle(root, { text, between, ties: paper ? [] : ties, loose });
}

// Among one person's children, which are a half- or step-brother or sister. It
// takes some of them to compare with: the most who have the same two parents, or
// the first of them if there are as many of another marriage. Those have no words.
// steps = the step-children among them, who are always marked as that.
function markFrom(children, steps, isHalf, text) {
  const groups = [];
  children.forEach(k => {
    const g = groups.find(g => !isHalf(g[0], k));
    if (g) g.push(k); else groups.push([k]);
  });
  const [most] = groups.sort((a, b) => b.length - a.length);
  return k => (steps.has(k) ? text.step : most && !most.includes(k) ? text.mark(most[0], k) : '');
}

// The part of a family that has these people in it: the couple they all come
// from, and the units from there down to them
function nearUnits(index, family, near) {
  const paths = [];
  if (near) index.units.forEach(u => {
    if (u.family !== family || !u.members.some(id => near.has(id))) return;
    const path = [];
    for (let v = u; v; v = v.home) path.unshift(v);
    paths.push(path);
  });
  if (!paths.length) return { top: family.unit, kept: null };
  let at = 0;
  while (paths.every(p => p[at + 1] && p[at + 1] === paths[0][at + 1])) at++;
  return { top: paths[0][at], kept: new Set(paths.flatMap(p => p.slice(at))) };
}

/**
 * One person in the middle. Above, the father is on the left and the mother on the
 * right, side by side on a line. Each one's own parents are above them, and so
 * on. Their other children are out to the side. opts as above, and:
 *   up, down = generations to show; hueOf(id) = colour of the family they're from
 *   above    = partners whose ancestors to show as well (for the in-laws' side)
 *   near     = Set of the people to show, instead of only the direct line: brothers
 *              and sisters at every level then have their own branches, so that
 *              aunts, uncles and cousins are there too
 *   stepsOf(id) = Map(step-brother or step-sister → the parent of id they come through)
 *   sort     = puts brothers and sisters in order; isFather(id) = 1 for men
 * In the middle the person chosen is named first, unless only their husband or
 * wife's family is above.
 */
function personBranches(ids, kin, id, { up, down, above = [], near, hueOf, sort, say, text, isFather, stepsOf = () => new Map(), isHalf = () => false }) {
  const real = set => [...(set || [])].filter(x => ids.has(x));
  const isNear = x => !near || near.has(x);
  const parentsOf = x => real(kin.parents.get(x));
  const seen = new Set();
  const box = (people, depth, more) => ({ ids: people, own: () => true, depth, hue: people.length ? hueOf(people[0]) : 0, kids: [], links: [], child: people[0], ...more });

  const below = (x, depth, left) => {
    seen.add(x);
    const children = real(kin.children.get(x));
    const mates = [...new Set([...real(kin.spouses.get(x)), ...children.filter(k => !kin.pets?.has(k)).flatMap(k => real(kin.parents.get(k)))])].filter(m => m !== x);
    // A husband or wife's other partner, likewise
    if (near) mates.push(...new Set(mates.flatMap(m => real(kin.spouses.get(m))).filter(m => m !== x && near.has(m) && !mates.includes(m))));
    const b = box([x, ...mates], depth);
    const place = k => Math.max(0, ...real(kin.parents.get(k)).map(p => mates.indexOf(p)));
    // Step-children, when they're among the people to show
    const step = near ? mates.flatMap(m => real(kin.children.get(m))).filter(k => near.has(k) && !children.includes(k)) : [];
    const kids = sort([...new Set([...children, ...step])]).filter(k => !seen.has(k)).sort((p, q) => place(p) - place(q));
    const shown = left > 0 ? kids.filter(isNear) : [];
    if (shown.length < kids.length) b.links.push({ quiet: true, text: say.children(kids.length - shown.length), go: { person: x } });
    const steps = new Set(children.flatMap(k => [...stepsOf(k).keys()]).filter(k => ids.has(k) && !children.includes(k)));
    const mark = markFrom(sort(children.filter(k => !kin.pets?.has(k))), steps, isHalf, text);
    shown.forEach(k => { if (!seen.has(k)) b.kids.push(Object.assign(below(k, depth + 1, left - 1), { mark: mark(k) })); });
    if (!near && left > 0) sort([...steps]).forEach(k => { if (!seen.has(k)) b.kids.push(beside(k, depth + 1, { mark: mark(k) })); });
    return b;
  };
  // Someone beside the direct line: just them, with a link to their children
  const beside = (k, depth, more) => {
    seen.add(k);
    const s = box([k], depth, more), n = real(kin.children.get(k)).length;
    if (n) s.links.push({ quiet: true, text: say.children(n), go: { person: k } });
    return s;
  };
  const sharesParent = (a, b) => [...(kin.parents.get(a) || [])].some(p => (kin.parents.get(b) || new Set()).has(p));
  // Someone adopted can have two couples as parents
  const couples = ps => {
    const rest = ps.slice().sort((a, b) => isFather(b) - isFather(a)), out = [];
    while (rest.length) {
      const p = rest.shift(), at = ps.length === 2 ? 0 : rest.findIndex(q => (kin.spouses.get(p) || new Set()).has(q));
      out.push(rest[at] ? [p, ...rest.splice(at, 1)] : [p]);
    }
    return out;
  };
  // The parents of x side by side, joined by a line. Each has branches of their own,
  // and their other children come from the line between them.
  const beyond = (x, depth, left, path) => {
    const all = parentsOf(x).filter(p => !path.includes(p) && isNear(p));
    const brothers = sort([...new Set(all.flatMap(p => real(kin.children.get(p))))].filter(k => k !== x && !seen.has(k) && isNear(k)));
    return couples(all).map(ps => {
      const sibling = k => {
        if (seen.has(k)) return null;   // shown already, below another brother or sister
        if (near) return Object.assign(below(k, depth + 1, down), { near: true });
        return beside(k, depth + 1, { near: true });
      };
      const boxes = ps.map(p => {
        // Without a limit it's only the direct line, so a parent's other partners aren't there
        const others = near ? real(kin.spouses.get(p)).filter(q => !all.includes(q) && !path.includes(q) && isNear(q)) : [];
        return box([p, ...others], depth, { above: true });
      });
      // A half-brother or half-sister goes with the parent they share
      const half = k => ps.length > 1 && !ps.every(p => kin.parents.get(k).has(p)) && kin.parents.get(k).size > 1;
      const theirs = brothers.filter(k => ps.some(p => kin.parents.get(k).has(p)));
      const both = theirs.filter(k => !half(k)).map(sibling).filter(Boolean);
      boxes.forEach((b, i) => {
        const p = ps[i];
        const mine = theirs.filter(k => half(k) && kin.parents.get(k).has(p)).map(sibling).filter(Boolean);
        // A step-brother or step-sister goes with the parent who married theirs
        const steps = sort([...stepsOf(x)].filter(([k, by]) => by === p && ids.has(k) && isNear(k)).map(([k]) => k)).map(sibling).filter(Boolean);
        const sides = [...(ps.length > 1 ? mine : both), ...steps];
        [...mine, ...both, ...steps].forEach(s => { s.mark = text.mark(x, s.child); });
        const further = left > 1 ? beyond(p, depth + 1, left - 1, path.concat(all)) : [];
        if (parentsOf(p).length && !further.length) b.links.push({ quiet: true, text: say.earlier(), go: { person: p } });
        const mid = Math.ceil(sides.length / 2);
        b.kids = [...sides.slice(0, mid), ...further, ...sides.slice(mid)];
        b.kids.forEach(k => { k.from = b; });
      });
      if (boxes.length < 2) return Object.assign(boxes[0], { of: x });
      const [a, b] = boxes;
      return box([], depth, { above: true, of: x, pair: boxes, hue: hueOf(x), child: `parents ${x} ${ps[0]}`, kids: [...a.kids, ...both, ...b.kids] });
    });
  };

  const root = below(id, 0, down);
  const elders = up > 0 ? [id, ...above].flatMap(x => beyond(x, 1, up, [id])) : [];
  // Brothers and sisters with no parent on the tree
  const loose = [id, ...above].filter(x => (near || !elders.length) && !parentsOf(x).length)
    .flatMap(x => sort([...new Set([...(kin.parents.get(x) || [])].flatMap(p => real(kin.children.get(p))))].filter(k => k !== x && !seen.has(k) && isNear(k))))
    .filter(k => !seen.has(k)).map(k => (near ? below(k, 1, down) : box([k], 1)));
  root.up = elders.concat(loose);
  const joins = [id, ...above].find(x => root.up.some(b => b.of === x || (!b.above && sharesParent(b.child, x))));
  if (joins && joins !== id) root.ids = [joins, ...root.ids.filter(x => x !== joins)];
  root.solid = true;
  return settle(root, { text, loose: .85 });
}

// ── Placing the boxes ──
// Every box starts on a ring around the middle, in a slice as wide as the number
// of people beyond it. Then the boxes push each other apart and are pulled back
// towards their own branch, which gives the uneven spacing of something grown.
// In Person view the parents above have fixed places, and the rest move around them.
const PAIR_GAP = 26;   // between a father and mother side by side
const WIDER = 1.4;   // a screen is wider than it is tall

// ties = lines between boxes that connect again; loose = how much more room to give
function settle(root, { text, between, ties = [], loose = 1 }) {
  const all = [];
  const measure = b => {
    const base = Math.max(NAME_SIZE[Math.min(b.depth, 4)], b.above ? 13 : 0);
    let y = 7, w = 40;
    b.rows = (b.lines || b.ids).map((id, i) => {
      const size = i ? base * .87 : base, label = b.lines ? id : (i ? '& ' : '') + text.name(id) + (i ? text.partner(id, b.ids) : b.mark || ''), h = size * 1.28;
      w = Math.max(w, text.width(label, size, !i) + 24);
      const row = { id, label, size, lead: !i, own: !b.lines && b.own(id), top: y, h };
      y += h;
      return row;
    });
    b.w = b.rows.length ? w : 14;
    b.h = b.rows.length ? y + 7 : 14;
    b.links.forEach(k => { k.w = text.width(k.text, 10.5, true) + 18; });
    // What it needs around it, links included
    b.half = Math.max(b.w, ...b.links.map(k => k.w)) / 2;
    b.under = b.links.length * (LINK_H + 2);
  };
  // Where the branch to b starts: from one of a couple, or from the middle
  const start = b => ({ x: b.parent.x + (b.from && b.parent.pair ? b.from.off : 0), y: b.parent.y });
  const visit = (b, parent) => {
    b.parent = parent;
    all.push(b);
    // In Person view parents stand out from the brothers and sisters beside them
    b.aside = !b.above && !!parent && (!!parent.above || !!parent.aside);
    if (b.pair) {
      b.pair.forEach(measure);
      const [p, q] = b.pair, wide = c => c.half * 2;
      b.rows = [];
      b.w = wide(p) + PAIR_GAP + wide(q);
      b.h = Math.max(p.h, q.h);
      b.half = b.w / 2;
      b.under = Math.max(...b.pair.map(c => c.under + (c.h - b.h) / 2));
      p.off = p.half - b.half;
      q.off = b.half - q.half;
    } else measure(b);
    [...(b.up || []), ...b.kids].forEach(k => visit(k, b));
  };
  visit(root, null);

  const tall = b => b.h + b.under;   // the box with its links
  // Rings far enough out for everyone on them
  const share = between ? Math.abs(between[1] - between[0]) / (2 * Math.PI) : root.up && root.up.length ? .5 : 1;
  const rings = [0];
  const deepest = Math.max(...all.map(b => b.depth));
  for (let d = 1; d <= deepest; d++) {
    const on = all.filter(b => b.depth === d && !b.aside && !b.above);
    const need = on.reduce((n, b) => n + b.half * .9 + (b.h + b.under) * .6 + 10, 0) / (2 * Math.PI * share * 1.2);
    rings[d] = Math.max(rings[d - 1] + (d === 1 ? 165 : d === 2 ? 135 : 105) * loose, need * loose);
  }

  const weight = b => (b.weight = b.weight || Math.max(1, b.kids.reduce((n, k) => n + weight(k), 0) + (b.kids.length ? .15 : 0)));
  const spread = (kids, from, to) => {
    const total = kids.reduce((n, k) => n + weight(k), 0);
    let a = from;
    kids.forEach(k => {
      const next = a + (to - from) * weight(k) / total, angle = (a + next) / 2;
      const out = rings[k.depth] * (k.near ? .86 : 1) * (1 + ((all.indexOf(k) % 3) - 1) * .05);
      k.x = k.wantX = Math.cos(angle) * out * WIDER;
      k.y = k.wantY = Math.sin(angle) * out;
      spread(k.kids, a, next);
      a = next;
    });
  };
  root.x = root.y = 0;
  const PI = Math.PI;
  // Person view: every couple stays right above their child, in line, and their
  // other children are out to the side, about level with that child.
  const parentsAbove = b => b.kids.filter(k => k.above), others = b => b.kids.filter(k => !k.above);
  const rise = b => 100 + Math.min(150, 12 * others(b).length) + b.under;
  // How far a couple and everyone above them reach to the left and right of them
  const reach = b => {
    const ups = parentsAbove(b).map(k => ({ k, r: reach(k) }));
    const room = others(b).length ? 70 : 0;
    line(b, ups);
    b.reach = ups.reduce((n, { k, r }) => [Math.min(n[0], k.shift + r[0]), Math.max(n[1], k.shift + r[1])], [-b.half, b.half]);
    return [b.reach[0] - room, b.reach[1] + room];
  };
  const line = (b, ups) => {
    ups.forEach(({ k }) => { k.shift = b.pair && k.from ? k.from.off : 0; });
    for (let i = 1; i < ups.length; i++) {
      const over = ups[i - 1].k.shift + ups[i - 1].r[1] + 24 - (ups[i].k.shift + ups[i].r[0]);
      if (over > 0) ups.forEach(({ k }, j) => { k.shift += j < i ? -over / 2 : over / 2; });
    }
  };
  function climb(b, ups, left, right) {
    if (b === root) line(b, ups.map(k => ({ k, r: reach(k) })));
    ups.forEach((k, i) => {
      k.x = k.wantX = b.x + k.shift;
      k.y = k.wantY = b.y - rise(k) - (b === root ? 10 : 0) - (b.h + k.h) / 4;
      const l = left && i === 0, r = right && i === ups.length - 1;
      climb(k, parentsAbove(k), l, r);
      beside(k, others(k), l || !r, r || !l);
    });
  }
  function beside(b, kids, left, right) {
    const lefts = [], rights = [];
    const sum = list => list.reduce((n, k) => n + weight(k), 0);
    kids.forEach(k => {
      const at = b.pair && k.from ? (k.from.off < 0 ? left : !right) : left && (!right || sum(lefts) <= sum(rights));
      (at ? lefts : rights).push(k);
    });
    const fan = (list, side) => {
      if (!list.length) return;
      const total = sum(list), wide = Math.min(1.5, .3 + total * .03);
      const levels = [];
      const see = k => { const d = k.depth - b.depth; (levels[d] = levels[d] || []).push(k); k.kids.forEach(see); };
      list.forEach(see);
      const far = [0];
      for (let d = 1; d < levels.length; d++) {
        const need = levels[d].reduce((n, k) => n + k.half * .9 + tall(k) * .6 + 10, 0) / (wide * 1.2);
        far[d] = Math.max(far[d - 1] + (d === 1 ? b.half * .75 + 22 : 105 * loose), Math.min(need, far[d - 1] + 400) * loose);
      }
      const lay = (kids, from, to) => {
        let a = from;
        const all = sum(kids);
        kids.forEach(k => {
          const next = a + (to - from) * weight(k) / all, angle = (a + next) / 2, out = far[k.depth - b.depth];
          k.x = k.wantX = b.x + side * Math.cos(angle) * out * WIDER;
          k.y = k.wantY = b.y + Math.sin(angle) * out;
          lay(k.kids, a, next);
          a = next;
        });
      };
      // From just below the couple's line, and further up if there are many
      lay(list, .75, .75 - wide);
    };
    fan(lefts, -1);
    fan(rights, 1);
  }
  if (between) spread(root.kids, ...between);
  else if (root.up && root.up.length) {
    climb(root, root.up.filter(b => b.above), true, true);
    beside(root, root.up.filter(b => !b.above), true, true);
    const some = weight(root) < 4 ? .3 : .02;
    spread(root.kids, PI - some, some);
  } else if (root.kids.length < 3 && all.length < 14) spread(root.kids, PI * .95, PI * .05);
  else spread(root.kids, -PI / 2, PI * 1.5);

  const GAP = 9;
  const mid = b => b.y + b.under / 2;
  const rounds = all.length > 260 ? 260 : 600;
  const joined = all.filter(b => b.parent), still = b => !b.parent || b.above, loosened = joined.filter(b => !still(b));
  for (let i = 0; i < rounds; i++) {
    const cool = 1 - i / rounds;
    loosened.forEach(b => {
      const p = b.parent, s = start(b), dx = s.x - b.x, dy = s.y - b.y, far = Math.hypot(dx, dy) || 1;
      const want = b.depth === 1 && !b.aside && root.x === p.x ? Math.max(150 * Math.min(1, loose), rings[1] * .95) : 78 * loose + b.w * .4 + p.w * .2, pull = (far - want) / far * .03 * cool;
      b.x += dx * pull + (b.wantX - b.x) * .02 * cool;
      b.y += dy * pull + (b.wantY - b.y) * .02 * cool;
    });
    // Out of the way of other people's branches
    if (i % 3 === 0 && i < rounds * .92) joined.forEach(t => {
      const o = t.parent, p = start(t), dx = t.x - p.x, dy = t.y - p.y, len2 = dx * dx + dy * dy || 1, len = Math.sqrt(len2);
      const cx = (t.x + p.x) / 2, cy = (t.y + p.y) / 2, wide = Math.abs(dx) / 2 + 5, high = Math.abs(dy) / 2 + 5;
      all.forEach(b => {
        if (Math.abs(b.x - cx) > wide + b.half || Math.abs(b.y - cy) > high + tall(b) || b === t || b === o || (still(b) && still(t))) return;
        const s = ((b.x - p.x) * dx + (b.y - p.y) * dy) / len2;
        if (s < .05 || s > .95) return;
        const off = ((b.x - p.x) * dy - (b.y - p.y) * dx) / len;   // which side, and how far
        const room = Math.abs(dy) / len * b.half + Math.abs(dx) / len * tall(b) / 2 + 5;
        if (Math.abs(off) >= room) return;
        const push = (room - Math.abs(off)) * .22 * (off < 0 ? -1 : 1);
        if (!still(b)) { b.x += dy / len * push; b.y -= dx / len * push; }
        if (!still(t)) { t.x -= dy / len * push * .5; t.y += dx / len * push * .5; }
      });
    });
    apart(3);
  }
  for (let i = 0; i < 400 && apart(1); i++);   // until nobody touches

  function apart(times) {
    let moved = 0;
    for (; times > 0; times--) {
      const row = all.slice().sort((p, q) => (p.x - p.half) - (q.x - q.half));
      row.forEach((p, i) => {
        for (let j = i + 1; j < row.length; j++) {
          const q = row[j];
          if (q.x - q.half > p.x + p.half + GAP + 40) break;
          const ox = p.half + q.half + GAP - Math.abs(p.x - q.x), oy = (tall(p) + tall(q)) / 2 + GAP - Math.abs(mid(p) - mid(q));
          if (ox <= .5 || oy <= .5) continue;
          if (still(p) && still(q)) continue;
          moved++;
          const a = still(p) ? 0 : still(q) ? 1 : .5;   // the middle stays put, and so do the couples above
          if (ox * .6 < oy) { const s = p.x < q.x ? -ox : ox; p.x += s * a; q.x -= s * (1 - a); }
          else { const s = mid(p) < mid(q) ? -oy : oy; p.y += s * a; q.y -= s * (1 - a); }
        }
      });
    }
    return moved;
  }

  // Turn it into a drawing
  const d = newDrawing();
  const people = b => (b.people = b.people || (b.lines ? 6 : b.pair ? b.pair.reduce((n, c) => n + c.ids.length, 0) : b.ids.length) + b.kids.reduce((n, k) => n + people(k), 0));
  const thick = b => 1.6 + Math.sqrt(Math.max(people(b), b.above ? 4 : 0)) * 1.5;
  all.forEach(b => { b.trail = b.parent ? [...b.parent.trail, b.child] : []; });
  joined.forEach(b => { if (!b.loose) d.limbs.push({ d: limb(b, start(b), thick, all), trail: b.trail, hue: b.hue, depth: b.depth, child: b.child }); });
  // Worked out when first drawn: with many ties only the selected person's are
  let route = null;
  const way = (a, b) => {
    if (ties.length > MANY_TIES && b.lines) return [[a.x, a.y], [b.x, b.y]];
    route = route || tieRouter(all);
    return route(a, b);
  };
  ties.forEach(({ a, b, ids }) => {
    let points = null;
    d.ties.push({ ids, get points() { return points = points || way(a, b); }, get d() { return roundedPath(this.points); } });
  });
  all.filter(b => b.pair).forEach(b => b.pair.forEach(c => {
    Object.assign(c, { x: b.x + c.off, y: b.y, trail: b.trail });
    const [x0, x1] = [b.x, c.x].map(v => Math.round(v * 10) / 10), y0 = Math.round((b.y - 2.5) * 10) / 10;
    d.limbs.push({ d: `M${x0},${y0}H${x1}V${y0 + 5}H${x0}Z`, trail: b.trail, hue: c.hue, depth: b.depth, child: b.child });
  }));
  all.flatMap(b => b.pair || [b]).forEach(b => {
    const top = b.y - b.h / 2;
    b.rows.forEach(r => {
      r.y = top + r.top;
      if (b.lines) return;
      const at = { x: b.x, y: r.y + r.h / 2, w: b.w, trail: b.trail };
      if (!d.nodes.has(r.id)) d.nodes.set(r.id, at);
      else if (r.own) { d.boxes.forEach(o => o.rows.forEach(q => { if (q.id === r.id) q.own = false; })); d.nodes.set(r.id, at); }
      else return;
      r.own = true;
    });
    if (b.rows.length) d.boxes.push({ go: b.go, x: b.x, y: b.y, w: b.w, h: b.h, rows: b.rows, hue: b.hue, solid: b.solid || (!root.solid && b.depth < 2), depth: b.depth, tint: b.above ? 28 : b.aside || b.depth > 2 ? 7 : 17, trail: b.trail, place: b.place });
    b.links.forEach((k, i) => d.links.push({ ...k, hue: k.hue === undefined ? b.hue : k.hue, x: b.x - k.w / 2, y: b.y + b.h / 2 + 2 + i * (LINK_H + 2), centre: true, ids: b.ids, trail: b.trail }));
  });
  return d;
}

// A branch from the parents to a child: it leaves the way the parents' own branch
// was going and narrows on the way. It bends less if someone is in the way.
function limb(b, start, thick, all) {
  const o = b.parent, p = { ...o, ...start }, dx = b.x - p.x, dy = b.y - p.y, far = Math.hypot(dx, dy) || 1;
  let ux = dx / far, uy = dy / far;
  if (p.parent) {
    const gx = p.x - p.parent.x, gy = p.y - p.parent.y, g = Math.hypot(gx, gy) || 1;
    // Not backwards, when a child had to go another way
    if ((gx * dx + gy * dy) / (g * far) > .1) { ux = gx / g; uy = gy / g; }
  }
  const STEPS = 14;
  // Points along the middle of the branch, with its direction there
  const curve = bend => {
    const c1 = [p.x + (ux * bend + dx / far * (1 - bend)) * far * .4, p.y + (uy * bend + dy / far * (1 - bend)) * far * .4], c2 = [b.x - dx * .35, b.y - dy * .35];
    return bezier(c1, c2);
  };
  const bezier = (c1, c2) => Array.from({ length: STEPS + 1 }, (_, i) => {
    const t = i / STEPS, v = 1 - t;
    const at = k => v * v * v * [p.x, p.y][k] + 3 * v * v * t * c1[k] + 3 * v * t * t * c2[k] + t * t * t * [b.x, b.y][k];
    const go = k => v * v * (c1[k] - [p.x, p.y][k]) + 2 * v * t * (c2[k] - c1[k]) + t * t * ([b.x, b.y][k] - c2[k]);
    return [at(0), at(1), go(0), go(1)];
  });
  // Up to a couple it's a gentle S, and from a couple it leaves downwards or upwards
  const upright = () => {
    const down = b.above ? -1 : Math.sign(dy) || 1, c1 = [p.x, p.y + down * Math.max(Math.abs(dy) * .5, 24)];
    const c2 = b.above ? [b.x, b.y + Math.abs(dy) * .5] : [b.x - dx * .45, b.y - dy * .1];
    return bezier(c1, c2);
  };
  const near = all.filter(c => c !== b && c !== o && Math.abs(c.x - (b.x + p.x) / 2) < far && Math.abs(c.y - (b.y + p.y) / 2) < far);
  const hidden = c => near.filter(o => c.some(q => Math.abs(q[0] - o.x) < o.w / 2 + 2 && Math.abs(q[1] - o.y) < o.h / 2 + 2)).length;
  let best = null, least = Infinity;
  for (const bend of b.above || o.above ? ['up', 0] : [1, .5, 0, -.6, -1.2]) {
    const c = bend === 'up' ? upright() : curve(bend), n = hidden(c);
    if (n < least) { best = c; least = n; }
    if (!n || b.above) break;
  }
  b.path = best.map(([x, y]) => [x, y]);
  const w0 = Math.min(thick(b) * 1.2, p.parent ? thick(o) : 99) / 2, w1 = Math.max(1, thick(b) * .62) / 2;
  const one = [], two = [];
  best.forEach(([x, y, gx, gy], i) => {
    const l = Math.hypot(gx, gy) || 1, w = w0 + (w1 - w0) * i / STEPS, nx = -gy / l * w, ny = gx / l * w;
    one.push([x + nx, y + ny]);
    two.unshift([x - nx, y - ny]);
  });
  return 'M' + one.concat(two).map(q => q.map(v => Math.round(v * 10) / 10).join(',')).join('L') + 'Z';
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
 * How the families connect, seen from the family `current`: the families it has
 * married into grow out of it, theirs out of those, and so on. Under each family
 * are the couples who connect it to the one before. Any other marriage between two
 * families is a thin line; it is named once one of the two is in the middle.
 */
function familyMap(index, { say, text, current }) {
  const marriages = familyMarriages(index);
  const NAMED = 4;
  const box = (f, depth, more) => ({ lines: say.circle(f), ids: [], own: () => false, depth, hue: f.index, go: { family: f.key }, kids: [], links: [], child: f.key, ...more });
  const boxes = new Map([[current, box(current, 0)]]), used = new Set();
  const queue = [current];
  const reach = () => {
    while (queue.length) {
      const f = queue.shift(), from = boxes.get(f);
      marriages.filter(m => m.a === f || m.b === f).sort((p, q) => q.couples.length - p.couples.length).forEach(m => {
        const g = m.a === f ? m.b : m.a;
        if (boxes.has(g)) return;
        const b = box(g, from.depth + 1);
        const named = m.couples.length > NAMED ? m.couples.slice(0, NAMED - 1) : m.couples;
        named.forEach(c => b.links.push({ gold: true, text: say.couple(c), go: { family: index.unitOf.get(c[0]).family.key, person: c[0] } }));
        if (named.length < m.couples.length) b.links.push({ gold: true, text: say.more(m.couples.length - named.length), go: { family: g.key } });
        boxes.set(g, b);
        from.kids.push(b);
        used.add(m);
        queue.push(g);
      });
    }
  };
  reach();
  // Families with no way there yet, around the edge
  const joined = new Set(marriages.flatMap(m => [m.a, m.b]));
  index.families.filter(f => f.size > 1 || joined.has(f)).forEach(f => {
    if (boxes.has(f)) return;
    const b = box(f, 1, { loose: true });
    boxes.set(f, b);
    boxes.get(current).kids.push(b);
    queue.push(f);
    reach();
  });
  const ties = marriages.filter(m => !used.has(m)).map(m => ({ a: boxes.get(m.a), b: boxes.get(m.b), ids: [] }));
  return settle(boxes.get(current), { text, ties, loose: 1.45 });
}

// Record where a drawing starts and its size
function frameDrawing(d) {
  let l = Infinity, t = Infinity, r = -Infinity, b = -Infinity;
  const see = (x0, y0, x1, y1) => { l = Math.min(l, x0); t = Math.min(t, y0); r = Math.max(r, x1); b = Math.max(b, y1); };
  d.boxes.forEach(c => see(c.x - c.w / 2, c.y - c.h / 2, c.x + c.w / 2, c.y + c.h / 2));
  d.links.forEach(k => see(k.x, k.y, k.x + k.w, k.y + LINK_H));
  if (d.ties.length <= FEW_TIES) d.ties.forEach(k => k.points.forEach(([x, y]) => see(x - 3, y - 3, x + 3, y + 3)));
  if (l === Infinity) l = t = r = b = 0;
  return Object.assign(d, { left: l, top: t, w: r - l, h: b - t });
}

/**
 * The drawing as SVG text, moved so that it starts at 0,0. opts:
 *   card(id) → { full, years, stub, pet }: the whole name, for the tooltip. `pet` is 'dog', 'cat' or 'pet' (js/pets.js)
 *   C        = colours: { ink, inkSoft, primary, onPrimary, branches: [{ c, on }], gold, page, box }
 *   mix(a, b, share) → that share of a, mixed into b
 *   esc      = makes text safe
 *   live     = also what the page needs: classes, data-id and data-link to click, and
 *              data-branch (whose branch a shape is part of) to drag
 *   nodeAttrs(id) = more attributes for a person, on the page
 *   trace    = Set of children whose branch stands out; focus = the selected person
 *   faint(id) = whether to fade someone
 */
function drawingShapes(d, { card, C, mix, esc, live, nodeAttrs, trace = new Set(), focus, faint }) {
  const out = [];
  const n = v => Math.round(v * 100) / 100;
  const raw = hue => (hue ? C.branches[(hue - 1) % C.branches.length].c : C.primary);
  const onRaw = hue => (hue ? C.branches[(hue - 1) % C.branches.length].on : C.onPrimary);
  const strong = hue => (hue ? raw(hue) : mix(C.primary, C.ink, 72));
  out.push(`<g transform="translate(${n(-d.left)},${n(-d.top)})">`);
  const limbs = d.limbs.slice().sort((a, b) => trace.has(a.child) - trace.has(b.child) || a.depth - b.depth);
  // What a branch is made of, so that the page can move it
  const part = b => (live && b.trail && b.trail.length ? ` data-branch="${esc(b.trail[b.trail.length - 1])}"` : '');
  limbs.forEach(l => out.push(`<path${part(l)} d="${l.d}" style="fill:${mix(strong(l.hue), C.page, trace.has(l.child) ? 100 : trace.size ? 38 : 62)}"/>`));
  // All of them while there are few, then only the selected person's
  d.ties.forEach(t => {
    const theirs = t.ids.includes(focus);
    if (t.ids.length && d.ties.length > FEW_TIES && !theirs) return;
    out.push(`<path${live ? ' class="tie"' : ''} d="${t.d}" style="fill:none;stroke:${C.gold};stroke-width:${theirs ? 3 : 1.6};stroke-dasharray:1 5;stroke-linecap:round"/>`);
  });

  d.boxes.forEach(b => {
    const round = Math.min(b.h / 2, 17), x = b.x - b.w / 2;
    const stub = !b.go && card(b.rows[0].id).stub;
    if (b.go) out.push(live ? `<g class="fam-link" role="button" tabindex="0" data-link="${esc(JSON.stringify(b.go))}" aria-label="${esc(b.rows.map(r => r.label).join(', '))}">` : '<g>');
    else if (live) out.push(`<g class="box-g"${part(b)}>`);
    out.push(`<rect x="${n(x)}" y="${n(b.y - b.h / 2)}" width="${n(b.w)}" height="${n(b.h)}" rx="${n(round)}" style="fill:${b.solid ? raw(b.hue) : mix(raw(b.hue), C.box, b.tint)};stroke:${strong(b.hue)};stroke-width:1${stub ? ';stroke-dasharray:4 3' : ''}"/>`);
    const words = (r, colour) => `<text x="${n(b.x)}" y="${n(r.y + r.h / 2 + .5)}" text-anchor="middle" dominant-baseline="central" style="font-size:${n(r.size)}px;font-weight:${r.lead ? 600 : 400};fill:${colour}">${esc(r.label)}</text>`;
    if (b.go) { b.rows.forEach(r => out.push(words(r, b.solid ? onRaw(b.hue) : r.lead ? C.ink : C.inkSoft))); out.push('</g>'); return; }
    b.rows.forEach((r, i) => {
      const { full, years, pet } = card(r.id);
      // The whole of the box is theirs to click, shared out between the names
      const top = i ? r.y : b.y - b.h / 2, bottom = i < b.rows.length - 1 ? r.y + r.h : b.y + b.h / 2;
      const chosen = focus === r.id;
      out.push(`<g${live ? ` class="card-g${faint && faint(r.id) ? ' faint' : ''}" ${r.own ? '' : 'data-again="1" '}${nodeAttrs(r.id, r.own)}` : ''}>`
        + (live ? `<title>${esc([full, years].filter(Boolean).join(', '))}</title>` : '')
        + `<rect x="${n(x + 1.5)}" y="${n(top + 1.5)}" width="${n(b.w - 3)}" height="${n(bottom - top - 3)}" rx="${n(Math.min(round, (bottom - top) / 2) - 1)}" style="fill:${chosen ? mix(C.gold, C.box, 45) : 'transparent'};stroke:${chosen ? C.gold : 'none'};stroke-width:2.5"/>`
        + words(r, chosen ? C.ink : b.solid ? onRaw(b.hue) : r.lead ? C.ink : C.inkSoft)
        + (pet ? pawBadge(n(x - 4), n(r.y + r.h / 2), 10.5, { fill: C.primary, on: C.onPrimary, kind: pet }) : '') + '</g>');
    });
    if (live) out.push('</g>');
  });

  d.links.forEach(k => {
    const fill = k.gold ? mix(C.gold, C.page, 30) : k.quiet ? mix(C.page, C.page, 100) : mix(C.gold, C.page, 34);
    const attrs = live ? `${part(k)} class="fam-link" role="button" tabindex="0" data-link="${esc(JSON.stringify(k.go))}" aria-label="${esc(k.text)}"` : '';
    out.push(`<g${attrs}><rect x="${n(k.x)}" y="${n(k.y)}" width="${n(k.w)}" height="${LINK_H}" rx="8.5" style="fill:${fill}"/>`
      + `<text x="${n(k.x + k.w / 2)}" y="${n(k.y + LINK_H / 2 + .5)}" text-anchor="middle" dominant-baseline="central" style="font-size:10.5px;font-weight:600;fill:${k.quiet && !k.gold ? strong(k.hue) : C.ink}">${esc(k.text)}</text></g>`);
  });
  out.push('</g>');
  return out.join('\n');
}

if (typeof module !== 'undefined') module.exports = { familyBranches, personBranches, familyMarriages, familyMap, frameDrawing, drawingShapes, LINK_H };
