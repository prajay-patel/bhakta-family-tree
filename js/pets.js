/**
 * pets.js: the paw print beside a family pet (viewer.html, js/familyview.js).
 * ─────────────────────────────────────────────────────────────
 * A pet is on the tree like a child of its owners, with pet: true. The mark is
 * drawn rather than typed, so it looks the same everywhere, also in a picture or
 * a design file.
 *
 *   pawMark(x, y, size, fill)          → SVG text, with the middle of the paw at x,y
 *   pawBadge(x, y, r, { fill, on })    → the same on a round badge
 *   addPaw(path, x, y, size)           → adds it to a canvas path (js/tree3d.js)
 */
const PAW = [[0, 4.2, 5.2, 4.3, 0], [-7, -.8, 2, 2.8, -25], [-2.7, -5, 2.1, 3, -8], [2.7, -5, 2.1, 3, 8], [7, -.8, 2, 2.8, 25]];   // pad and toes: x, y, width, height, turn
const pawParts = (x, y, size) => PAW.map(([dx, dy, rx, ry, turn]) => [...[x + dx * size / 20, y + dy * size / 20, rx * size / 20, ry * size / 20].map(v => Math.round(v * 100) / 100), turn]);

function pawMark(x, y, size, fill) {
  return `<g style="fill:${fill}">${pawParts(x, y, size).map(([cx, cy, rx, ry, turn]) =>
    `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}"${turn ? ` transform="rotate(${turn} ${cx} ${cy})"` : ''}/>`).join('')}</g>`;
}
const pawBadge = (x, y, r, { fill, on }) => `<g class="paw-badge"><circle cx="${x}" cy="${y}" r="${r}" style="fill:${fill}"/>${pawMark(x, y, r * 1.3, on)}</g>`;

function addPaw(path, x, y, size) {
  pawParts(x, y, size).forEach(([cx, cy, rx, ry, turn]) => {
    const a = turn * Math.PI / 180;
    path.moveTo(cx + rx * Math.cos(a), cy + rx * Math.sin(a));
    path.ellipse(cx, cy, rx, ry, a, 0, 7);
  });
}
