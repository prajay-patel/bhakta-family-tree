/* ─────────────────────────────────────────────────────────────
   treezoom.js — How much of the whole tree is shown at each zoom,
   and where the tree opens. Used by viewer.html.

   Close up, everyone has a box with their name and dates. Further out only
   first names fit, so they are written large. Further out still, everyone is
   a dot, and names are written next to as many dots as have room for one.
   ───────────────────────────────────────────────────────────── */

const ZOOM_FULL = 0.72;    // from here in, whole boxes can be read
const ZOOM_NAMES = 0.42;   // from here in, first names; further out, dots

const zoomLevel = k => (k >= ZOOM_FULL ? 'full' : k >= ZOOM_NAMES ? 'names' : 'dots');

// Dots stay about the same size on the screen, but never touch each other
const dotRadius = k => Math.max(20, Math.min(40, 5.5 / k));

/**
 * Places the tree can open at: couples who join two families, busiest first.
 * A tree with few of those also opens at its best-connected people, as long
 * as they aren't at the very top. Returns [[id…]…].
 *   ids = everyone; kin = { parents, spouses, children, previous }
 *   degree(id) = how many people someone is connected to
 */
function openingSpots(ids, kin, degree, { most = 5, enough = 3 } = {}) {
  const inside = new Set(ids);
  const has = (map, id) => [...(map.get(id) || [])].some(x => inside.has(x));
  const couples = [], seen = new Set();
  ids.forEach(a => (kin.spouses.get(a) || new Set()).forEach(b => {
    const key = [a, b].sort().join('+');
    if (!inside.has(b) || seen.has(key)) return;
    seen.add(key);
    if ((kin.previous && kin.previous.get(a) || new Set()).has(b)) return;
    if (has(kin.parents, a) && has(kin.parents, b)) couples.push([a, b]);
  }));
  const busy = spot => spot.reduce((sum, id) => sum + degree(id), 0);
  const spots = couples.sort((a, b) => busy(b) - busy(a)).slice(0, most);
  if (spots.length < enough) {
    ids.filter(id => has(kin.parents, id) && has(kin.children, id) && !spots.some(s => s.includes(id)))
      .sort((a, b) => degree(b) - degree(a))
      .slice(0, enough - spots.length)
      .forEach(id => spots.push([id]));
  }
  return spots;
}

/**
 * The oldest couple of each family and their children, who head its branches:
 * the names to show when there's only room for a few. Someone who married in
 * doesn't start a family, even if their own parents aren't recorded.
 * Returns Map(id → how many descendants they have).
 */
function branchHeads(ids, kin) {
  const inside = new Set(ids);
  const near = (map, id) => [...(map.get(id) || [])].filter(x => inside.has(x));
  const below = id => {
    const seen = new Set(), todo = [id];
    while (todo.length) near(kin.children, todo.pop()).forEach(c => { if (!seen.has(c)) { seen.add(c); todo.push(c); } });
    return seen.size;
  };
  const heads = new Map();
  ids.filter(id => near(kin.children, id).length && ![id, ...near(kin.spouses, id)].some(p => near(kin.parents, p).length))
    .forEach(id => [id, ...near(kin.children, id)].forEach(h => { if (!heads.has(h)) heads.set(h, below(h)); }));
  return heads;
}

/**
 * Names beside the dots, most important first, leaving out any that would
 * cover a dot or another name.
 *   people = [{ id, x, y, text, rank }], in the tree's own measure
 *   k = zoom; size = height of the text on the screen; width(text, size)
 *   named(person) = whether to look for room for their name at all
 *   right = the tree's right edge; names stay between it and 0
 *   above = keep names away from the people below, where a lone name could be taken for theirs
 * Returns Map(id → { x, y, anchor }).
 */
function dotLabels(people, k, size, width, { named = () => true, right = Infinity, above = false } = {}) {
  const r = dotRadius(k), high = size * 1.05 / k, gap = 3 / k, cell = 200;
  const taken = new Map();
  const cells = b => {
    const out = [];
    for (let i = Math.floor(b.l / cell); i <= Math.floor(b.r / cell); i++)
      for (let j = Math.floor(b.t / cell); j <= Math.floor(b.b / cell); j++) out.push(`${i},${j}`);
    return out;
  };
  const take = b => cells(b).forEach(c => { if (!taken.has(c)) taken.set(c, []); taken.get(c).push(b); });
  const free = b => cells(b).every(c => (taken.get(c) || []).every(o => o.l >= b.r || o.r <= b.l || o.t >= b.b || o.b <= b.t));
  people.forEach(p => take({ l: p.x - r, r: p.x + r, t: p.y - r, b: p.y + r }));
  const placed = new Map();
  people.filter(named).sort((a, b) => b.rank - a.rank).forEach(p => {
    const w = width(p.text, size) / k, up = p.y - r - gap - high / 2, down = p.y + r + gap + high / 2;
    const tries = [
      { x: p.x, y: down, anchor: 'middle', l: p.x - w / 2 },
      { x: p.x, y: up, anchor: 'middle', l: p.x - w / 2 },
      { x: p.x + r + gap, y: p.y, anchor: 'start', l: p.x + r + gap },
      { x: p.x - r - gap, y: p.y, anchor: 'end', l: p.x - r - gap - w },
      { x: p.x - r, y: up, anchor: 'start', l: p.x - r },
      { x: p.x + r, y: up, anchor: 'end', l: p.x + r - w },
    ];
    if (above) tries.push(tries.shift());
    for (const { l, ...at } of tries) {
      const box = { l, r: l + w, t: at.y - high / 2, b: at.y + high / 2 };
      if (box.l < -12 / k || box.r > right + 12 / k || !free(box)) continue;
      take(box);
      placed.set(p.id, at);
      return;
    }
  });
  return placed;
}

if (typeof module !== 'undefined') module.exports = { zoomLevel, dotRadius, openingSpots, branchHeads, dotLabels, ZOOM_FULL, ZOOM_NAMES };
