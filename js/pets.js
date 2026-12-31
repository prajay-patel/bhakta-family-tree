/**
 * pets.js: the paw print beside a family pet (viewer.html, js/familyview.js).
 * ─────────────────────────────────────────────────────────────
 * A pet is on the tree like a child of its owners, with pet: true, and
 * pet_kind 'dog' or 'cat' when known. A dog's print has claws and long toes, a cat's is
 * round without claws, and any other pet has a plain one. The mark is
 * drawn rather than typed, so it looks the same everywhere, also in a picture or
 * a design file.
 *
 *   pawMark(x, y, size, fill, kind)          → SVG text, with the middle of the paw at x,y
 *   pawBadge(x, y, r, { fill, on, kind })    → the same on a round badge
 *   addPaw(path, x, y, size, kind)           → adds it to a canvas path (js/tree3d.js)
 */
// Pad, toes and claws: x, y, half the width, half the height, turn
const PAWS = {
  dog: [[0, 3.7, 4.2, 3.5, 0], [-2.7, 5.9, 2.9, 2.3, -15], [2.7, 5.9, 2.9, 2.3, 15], [-7.1, -.4, 2.1, 3, -22], [-2.7, -4.6, 2.1, 3.2, -5], [2.7, -4.6, 2.1, 3.2, 5], [7.1, -.4, 2.1, 3, 22],
        [-8.6, -4.1, .8, 1.3, -22], [-3.1, -8.6, .8, 1.3, -5], [3.1, -8.6, .8, 1.3, 5], [8.6, -4.1, .8, 1.3, 22]],
  cat: [[0, 3.4, 4.9, 3.2, 0], [-3.7, 5.7, 2.4, 2.2, 0], [0, 6.3, 2.4, 2.2, 0], [3.7, 5.7, 2.4, 2.2, 0], [-7.2, -1.3, 2.4, 2.5, 0], [-2.8, -5.3, 2.4, 2.6, 0], [2.8, -5.3, 2.4, 2.6, 0], [7.2, -1.3, 2.4, 2.5, 0]],
  pet: [[0, 4.2, 5.2, 4.3, 0], [-7, -.8, 2, 2.8, -25], [-2.7, -5, 2.1, 3, -8], [2.7, -5, 2.1, 3, 8], [7, -.8, 2, 2.8, 25]],
};
const pawParts = (x, y, size, kind) => (PAWS[kind] || PAWS.pet).map(([dx, dy, rx, ry, turn]) => [...[x + dx * size / 20, y + dy * size / 20, rx * size / 20, ry * size / 20].map(v => Math.round(v * 100) / 100), turn]);

function pawMark(x, y, size, fill, kind) {
  return `<g style="fill:${fill}">${pawParts(x, y, size, kind).map(([cx, cy, rx, ry, turn]) =>
    `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}"${turn ? ` transform="rotate(${turn} ${cx} ${cy})"` : ''}/>`).join('')}</g>`;
}
const pawBadge = (x, y, r, { fill, on, kind }) => `<g class="paw-badge"><circle cx="${x}" cy="${y}" r="${r}" style="fill:${fill}"/>${pawMark(x, y, r * 1.36, on, kind)}</g>`;

function addPaw(path, x, y, size, kind) {
  pawParts(x, y, size, kind).forEach(([cx, cy, rx, ry, turn]) => {
    const a = turn * Math.PI / 180;
    path.moveTo(cx + rx * Math.cos(a), cy + rx * Math.sin(a));
    path.ellipse(cx, cy, rx, ry, a, 0, 7);
  });
}
