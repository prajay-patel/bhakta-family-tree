/**
 * basemap.js: the background of the family map, drawn from files on this site.
 * ─────────────────────────────────────────────────────────────
 * Land, lakes, borders, country names and larger cities, all from Natural
 * Earth (public domain). No outside map service is used, so nobody else sees
 * which part of the world a visitor looks at.
 *
 *   const base = BaseMap(map);
 *   base.draw({ countries, lakes })      once their shapes have loaded
 *   base.states(features)                thin outlines, for when zoomed in
 *   base.label(names, circles)           write names where there is room
 *       names:   [{ text, lat, lng, r, kind }], most important first. They sit on
 *                their point, or beside it when r (a circle's radius) is given
 *       circles: [{ lat, lng, r }] that no name may cover
 *
 * Colours are the .land, .lake, .state-line and .map-name rules in map.html.
 */
function BaseMap(map) {
  const pane = (name, z) => { const p = map.createPane(name); p.style.zIndex = z; p.style.pointerEvents = 'none'; };
  pane('land', 210);      // under the shaded areas (350)
  pane('water', 360);     // lakes stay blue in a shaded country
  pane('names', 610);     // over routes and circles, under the pop-up tips
  const states = L.layerGroup().addTo(map), names = L.layerGroup().addTo(map);

  // Every shape as one path, with a copy on each side so that a wide screen has no empty edges
  const shapes = (features, className, inPane, copies) => copies.map(by => L.polygon(
    features.flatMap(f => f.polys.map(rings => rings.map(r => r.map(([x, y]) => [y, x + by])))),
    { pane: inPane, className, interactive: false, fillRule: 'evenodd', stroke: true, weight: 0.7, color: null, fillColor: null, fillOpacity: 1 }));

  const ruler = document.createElement('canvas').getContext('2d');
  const FONT = { country: 11, city: 10.5, place: 11 };
  function sizeOf(n) {
    ruler.font = `600 ${FONT[n.kind]}px Inter, "Noto Sans Gujarati", sans-serif`;
    return [ruler.measureText(n.text).width + (n.kind === 'country' ? n.text.length * 0.5 : 0) + 6, FONT[n.kind] + 5];
  }

  return {
    draw({ countries, lakes }) {
      shapes(countries, 'land', 'land', [-360, 0, 360]).forEach(p => p.addTo(map));
      shapes(lakes, 'lake', 'water', [-360, 0, 360]).forEach(p => p.addTo(map));
    },
    states(features) {
      states.clearLayers();
      if (features.length) shapes(features, 'state-line', 'water', [0]).forEach(p => p.addTo(states));
    },
    label(list, circles) {
      names.clearLayers();
      const { x: W, y: H } = map.getSize();
      const taken = [[0, 0, 48, 78]].concat(circles.map(c => { const p = map.latLngToContainerPoint([c.lat, c.lng]); return [p.x - c.r, p.y - c.r, p.x + c.r, p.y + c.r]; }));      // the zoom buttons come first
      const free = b => !taken.some(t => b[0] < t[2] && b[2] > t[0] && b[1] < t[3] && b[3] > t[1]);
      list.forEach(n => {
        const at = map.latLngToContainerPoint([n.lat, n.lng]);
        if (at.x < 0 || at.y < 0 || at.x > W || at.y > H) return;
        const [w, h] = sizeOf(n), r = n.r || 0, gap = n.kind === 'city' ? 5 : r + 2;
        const beside = [[gap + w / 2, 0], [-gap - w / 2, 0]], over = [[0, gap + h / 2], [0, -gap - h / 2]];
        const spots = n.kind === 'country' ? [[0, 0], [0, 16], [0, -16], [0, 28], [0, -28]] : n.kind === 'city' ? beside : beside.concat(over);
        // A country partly off the screen keeps its whole name on it
        if (n.kind === 'country') { const by = Math.max(0, w / 2 - at.x) - Math.max(0, at.x + w / 2 - W); spots.forEach(s => { s[0] += by; }); }
        const spot = spots.find(([x, y]) => free([at.x + x - w / 2, at.y + y - h / 2, at.x + x + w / 2, at.y + y + h / 2])
          && (n.kind !== 'city' || free([at.x - 2, at.y - 2, at.x + 2, at.y + 2])));
        if (!spot) return;
        const [x, y] = spot;
        taken.push([at.x + x - w / 2, at.y + y - h / 2, at.x + x + w / 2, at.y + y + h / 2]);
        const el = document.createElement('span');
        el.textContent = n.text;
        L.marker([n.lat, n.lng], { pane: 'names', interactive: false, keyboard: false,
          icon: L.divIcon({ className: `map-name ${n.kind}`, html: el, iconSize: [w, h], iconAnchor: [w / 2 - x, h / 2 - y] }) }).addTo(names);
        if (n.kind === 'city') L.marker([n.lat, n.lng], { pane: 'names', interactive: false, keyboard: false,
          icon: L.divIcon({ className: 'city-dot', html: '', iconSize: [4, 4] }) }).addTo(names);
      });
    },
  };
}
