// Plafond légal du loyer (loyer de référence majoré, hors charges) à Paris, Plaine Commune et Est Ensemble. Données : donnees/plafonds.json, écrit par outils/plafonds.py.
// Ce qu'on ignore d'un logement (époque, pièces, meublé, appartement ou maison, secteur près d'une limite) n'est jamais supposé : toutes les valeurs possibles comptent.

const DEGRE = 111320 // mètres par degré de latitude
/** Des points sur le disque de `rayon` mètres autour de (la, lo). */
export function disque(la, lo, rayon) {
  const L = [[la, lo]]
  for (const r of [rayon / 2, rayon]) for (let k = 0; k < 16; k++) { const t = k * Math.PI / 8; L.push([la + r * Math.sin(t) / DEGRE, lo + r * Math.cos(t) / DEGRE / Math.cos(la * Math.PI / 180)]) }
  return L
}
/** Des points tous les 50 m dans un carré, d'après ses quatre coins [lo, la, lo, la…] dans l'ordre du tour. */
export function carre(c) {
  const L = [], entre = (k, u, v) => (1 - v) * ((1 - u) * c[k] + u * c[2 + k]) + v * ((1 - u) * c[6 + k] + u * c[4 + k])
  for (let i = 0; i <= 4; i++) for (let j = 0; j <= 4; j++) L.push([entre(1, i / 4, j / 4), entre(0, i / 4, j / 4)])
  return L
}
function dedans(anneaux, la, lo) {
  let r = false
  for (const A of anneaux) for (let i = 0, j = A.length - 1; i < A.length; j = i++) { const [x, y] = A[i], [u, v] = A[j]; if (y > la !== v > la && lo < (u - x) * (la - y) / (v - y) + x) r = !r }
  return r
}
/** Les secteurs où tombent des `points` [la, lo] ; `dehors` : l'un d'eux au moins n'est dans aucun. */
export function secteursDe({ secteurs }, points) {
  const vus = new Set(); let dehors = false
  for (const s of secteurs) s.cadre ??= s.anneaux.flat().reduce(([a, b, c, d], [lo, la]) => [Math.min(a, la), Math.max(b, la), Math.min(c, lo), Math.max(d, lo)], [90, -90, 180, -180])
  for (const [la, lo] of points) {
    const s = secteurs.find(({ cadre: [a, b, c, d], anneaux }) => la >= a && la <= b && lo >= c && lo <= d && dedans(anneaux, la, lo))
    if (s) vus.add(s); else dehors = true
  }
  return { secteurs: [...vus], dehors }
}
/** Le plus bas et le plus haut plafond, en €/m², de tous les cas possibles. `pieces` : nombres de pièces possibles ; `location` : 'vide', 'meuble', ou autre chose si on l'ignore ; `appart` : vrai si c'est sûrement un appartement ; `epoque` : 1 à 4 (voir EPOQUES), rien si on l'ignore. */
export function bornes({ tables }, secteurs, { pieces = [1, 2, 3, 4], location, appart, epoque }) {
  const V = secteurs.flatMap(s => appart ? tables[s.table].slice(0, 1) : tables[s.table]).flatMap(t => location === 'vide' ? [t[0]] : location === 'meuble' ? [t[1]] : t).flatMap(t => pieces.flatMap(n => t[Math.min(n, 4) - 1])).filter((_, k) => !epoque || k % 4 === epoque - 1)
  return { min: Math.min(...V), max: Math.max(...V) }
}
/** Les plafonds changent chaque année : après cette date, ceux du fichier ne valent plus rien pour ces secteurs. */
export const perime = ({ revoir }, secteurs, jour) => secteurs.some(s => jour > revoir[s.table.split(' ')[0]])
/**
 * Un loyer `prix`, hors charges si on les connaît, sinon charges comprises, face au plafond, hors charges : { bas, haut } en € par mois, et `cas` :
 * 'dessus' s'il dépasse, de `ecart` € au moins, le plafond le plus haut possible (`haut` vaut alors `prix` - `ecart`) ; 'dessous' s'il tient sous le plus bas ; null si cela dépend, ou si `sur` est faux (surface ou lieu incertains).
 * La surface est arrondie au m² : le vrai logement peut avoir un demi-mètre carré de plus ou de moins, et `bas` et `haut` en tiennent compte dans tous les cas.
 */
export function juger({ min, max }, prix, m2, sur = true) {
  const cent = x => Math.round(x * 100) / 100, r = { bas: cent(min * (m2 - .5)), haut: cent(max * (m2 + .5)), cas: null, ecart: 0 }
  if (!prix || !sur) return r
  const ecart = Math.floor(prix - r.haut)
  return ecart >= 1 ? { ...r, haut: prix - ecart, cas: 'dessus', ecart } : prix <= r.bas ? { ...r, cas: 'dessous' } : r
}
