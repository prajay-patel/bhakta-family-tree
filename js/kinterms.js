/**
 * kinterms.js — the family's relationship titles, in one place.
 * ─────────────────────────────────────────────────────────────
 * Each title has the common Gujarati term and, where this family says it
 * differently, the family's own term. The site shows the family's term first
 * with the common one in brackets: "Nana (Kaka)". Change KIN_STYLE to
 * 'family' (family terms only) or 'common' (common terms only).
 *
 * Used by the tree viewer (js/kinship.js) and the add-a-person form
 * (js/relations.js).
 */
const KIN_STYLE = 'both';

const KIN_TERMS = {
  // key:      common [Latin, Gujarati]          family [Latin, Gujarati] (only where it differs)
  dada:      { common: ['Dada', 'દાદા'] },
  dadi:      { common: ['Dadi', 'દાદી'] },
  nana:      { common: ['Nana', 'નાના'],          family: ['Dada', 'દાદા'] },   // mother's father
  nani:      { common: ['Nani', 'નાની'],          family: ['Ma', 'મા'] },       // mother's mother
  kaka:      { common: ['Kaka', 'કાકા'],          family: ['Nana', 'નાના'] },   // father's brother
  kaki:      { common: ['Kaki', 'કાકી'],          family: ['Nani', 'નાની'] },   // his wife
  foi:       { common: ['Foi', 'ફોઈ'] },
  fuva:      { common: ['Fuva', 'ફુવા'] },
  mama:      { common: ['Mama', 'મામા'] },
  mami:      { common: ['Mami', 'મામી'] },
  masi:      { common: ['Masi', 'માસી'] },
  masa:      { common: ['Masa', 'માસા'] },
  bhai:      { common: ['Bhai', 'ભાઈ'] },
  bhen:      { common: ['Bhen', 'બહેન'] },
  bhabhi:    { common: ['Bhabhi', 'ભાભી'] },                                    // (cousin) brother's wife
  banevi:    { common: ['Banevi', 'બનેવી'],      family: ['Das', 'દાસ'] },     // (cousin) sister's husband
};

// The term to show: { en: 'Nana (Kaka)', gu: 'નાના (કાકા)', short: 'Nana', guShort: 'નાના' }
function kinTerm(key, style) {
  const t = KIN_TERMS[key];
  if (!t) return null;
  style = style || KIN_STYLE;
  const [cEn, cGu] = t.common, fam = t.family;
  if (!fam || style === 'common') return { en: cEn, gu: cGu, short: cEn, guShort: cGu };
  const [fEn, fGu] = fam;
  if (style === 'family') return { en: fEn, gu: fGu, short: fEn, guShort: fGu };
  return { en: `${fEn} (${cEn})`, gu: `${fGu} (${cGu})`, short: fEn, guShort: fGu };
}

if (typeof module !== 'undefined') module.exports = { KIN_TERMS, KIN_STYLE, kinTerm };
