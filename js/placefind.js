/**
 * placefind.js: finds a typed place ("Leicester, UK", "Edison NJ", a village)
 * without looking anything up online. Used by the map and by both forms.
 * The rules are those of the private repo's python/geocode.py, which knows many more cities.
 *
 * Needs places.js and villages.js.
 */
const norm = s => String(s || '').toLowerCase().replace(/[^a-z]/g, '');

function pt(label, lat, lng, precision, cc, extra) {
  return Object.assign({ label, lat, lng, precision, cc }, extra || {});
}
function countryPoint(cc) {
  const c = COUNTRY_POINTS[cc];
  return c ? pt(c[0], c[1], c[2], 'country', cc) : null;
}
function countryCode(text) {
  const k = norm(text);
  return COUNTRY_ALIASES[k] || null;
}
function resolveVillage(text) {
  if (!text) return null;
  const v = findVillage(String(text).split(',')[0]);
  if (!v) return resolvePlace(text, true);
  const exact = (typeof VILLAGE_EXTRA_POINTS !== 'undefined' && VILLAGE_EXTRA_POINTS[v.name]) || VILLAGE_POINTS[v.name];   // map.html has the extra ones
  if (exact) return pt(v.name, exact[0], exact[1], 'village', 'IN');
  const d = DISTRICT_POINTS[VILLAGE_DISTRICT[v.name] || v.district];
  return d ? pt(v.name, d[0], d[1], 'district', 'IN', { district: VILLAGE_DISTRICT[v.name] || v.district }) : null;
}
// The country a place names, and the rest of it: "Edison NJ" is Edison, in the US
function countryIn(text) {
  let parts = String(text).split(/[,/;]|\s+-\s+/).map(s => s.trim()).filter(Boolean);
  let cc = null;
  for (let i = parts.length - 1; i >= 0 && !cc; i--) cc = countryCode(parts[i]);
  if (!cc && parts.length === 1 && parts[0].includes(' ')) {
    const i = parts[0].lastIndexOf(' ');
    const tail = countryCode(parts[0].slice(i + 1));
    if (tail) { cc = tail; parts = [parts[0].slice(0, i)]; }
  }
  return { cc, parts };
}
function resolvePlace(text, skipVillage) {
  if (!text || !String(text).trim()) return null;
  const { cc, parts } = countryIn(text);
  if (!skipVillage && (!cc || cc === 'IN') && findVillage(parts[0])) return resolveVillage(parts[0]);
  for (const p of parts) {
    const k = norm(p);
    const hit = cc ? CITY_POINTS[`${k}|${cc}`]
                   : Object.entries(CITY_POINTS).find(([key]) => key.startsWith(k + '|'))?.[1];
    if (hit) return pt(hit[0], hit[2], hit[3], 'city', hit[1]);
  }
  return cc ? countryPoint(cc) : null;
}
