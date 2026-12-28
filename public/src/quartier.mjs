// Une annonce sans adresse : tous les carrés habités où elle peut se trouver, la fourchette de leurs trajets, et le verdict seulement s'il est le même partout.
import { auNiveau, battants, meilleurs } from './compromis.mjs'
import { marcheDepuisGare } from './rues.mjs'
import { plan } from './marche.mjs'
import { rayon } from './pied.mjs'

/** Secondes de marche au plus entre les accès de la gare et le centre d'un carré : 10 min, et 2 min de la pointe d'un carré de 200 m à son centre, pour garder ceux dont une partie seulement est à 10 min. */
const COIN = 120
export const A_PIED = 600 + COIN

/** Carrés proposables dont une partie peut être à 10 min à pied d'une gare de `R.gares()`, avec leurs secondes de marche (Map). */
async function autourDe(R, { s, la, lo }) {
  const vers = await marcheDepuisGare(la, lo, new Set(R.quais(s)), A_PIED, R.rues), [x, y] = plan(la, lo)
  return new Map(R.louables.filter(i => Math.hypot(R.plan[i][0] - x, R.plan[i][1] - y) < 1500).map(i => [i, vers(R.lieux.la[i], R.lieux.lo[i])]).filter(([, t]) => t < Infinity))
}

/**
 * Carrés où peut se trouver un logement à pied de toutes les `gares` (noms) et dans la `commune` (code), l'un des deux pouvant manquer : { lieux, probleme, elargi, pieds }.
 * `pieds` : secondes de marche de chaque carré jusqu'à chaque gare, { nom: Map }.
 * `pied` : la marche que dit l'annonce pour certaines de ces gares, { nom: { min } ou { m } } ; la zone s'y resserre (voir `rayon`), sauf si rien n'y reste : `elargi` est alors vrai.
 * `probleme`, si `lieux` est vide : 'inconnue' (gare absente du réseau), 'ambigue' (deux gares de ce nom, et rien pour choisir), 'aucun' (aucun carré n'a à la fois tout cela), 'rien' (ni gare ni commune).
 */
export async function quartier(R, { gares = [], commune = null, pied = {} }) {
  const rien = probleme => ({ lieux: [], probleme }), pieds = {}, { communes, commune: secteur } = R.lieux
  if (!gares.length && !commune) return rien('rien')
  let lieux = commune ? R.louables.filter(i => communes[secteur[i]].code === commune) : R.louables, pres = () => true
  for (const nom of gares) {
    const meme = R.gares().filter(g => g.nom === nom); if (!meme.length) return rien('inconnue')
    const zones = []
    for (const g of meme) { const ici = await autourDe(R, g), z = lieux.filter(i => ici.has(i)); if (z.length) zones.push({ z, ici }) }
    if (zones.length > 1 || meme.length > 1 && !commune && gares.length === 1) return rien('ambigue') // même si l'autre gare n'a aucun carré proposable alentour
    lieux = zones[0]?.z ?? []; if (zones[0]) pieds[nom] = zones[0].ici
    if (zones[0] && Object.hasOwn(pied, nom)) { const { ici } = zones[0], max = 60 * rayon(pied[nom]) + COIN, avant = pres; pres = i => avant(i) && ici.get(i) <= max }
  }
  const serres = lieux.filter(pres)
  return lieux.length ? { lieux: serres.length ? serres : lieux, probleme: null, elargi: !serres.length, pieds } : rien('aucun')
}

/** Bornes d'une valeur sur les carrés, et `courant` : ce qui reste sans le dixième des ménages locataires le mieux placé ni le dixième le moins bien placé. */
function fourchette(lieux, poids, valeur) {
  const v = lieux.map(i => [valeur(i), poids[i]]).sort((p, q) => p[0] < q[0] ? -1 : p[0] > q[0] ? 1 : 0), total = v.reduce((s, x) => s + x[1], 0)
  const rang = part => { let s = 0; return v.find(x => (s += x[1]) >= part * total)[0] }
  return { min: v[0][0], max: v.at(-1)[0], courant: [rang(.1), rang(.9)] }
}

/**
 * Juge une annonce dont on ne connaît que les `lieux` possibles (non vides), face à une recherche (voir `Recherche.evaluer`, avec `limites` et `pire`). `prix` : loyer demandé ; sans lui, le loyer estimé de chaque carré.
 * { carres, a, b, l, estime (fourchettes ; `estime` : loyer estimé), hors: { a, b, budget, tout } (carrés qui dépassent chaque limite, ou l'une d'elles), classes: { libre, serre, battu }, verdict, partout }
 * libre : aucun lieu ne fait mieux ; serre : de trop peu pour en être sûr ; battu : nettement. `verdict` : la classe commune à tous les carrés, null si elle dépend de l'endroit ou si aucun lieu ne tient dans les limites.
 * `points` : chaque carré, { a, b, l, hors (dépasse une limite), pied (secondes jusqu'aux gares de `pieds`, { nom: s }) }, pour le comparer à d'autres annonces (voir floues.mjs).
 * `partout` : trois lieux au plus qui font mieux que l'annonce où qu'elle soit.
 */
export function jugerQuartier(R, { A, B, mois, lieux: possibles, front, limites, pire }, lieux, prix, pieds = {}) {
  const { maxA = Infinity, maxB = Infinity, budget = Infinity } = limites, loyer = i => prix ?? mois[i], compter = f => lieux.filter(f).length
  const hors = { a: i => pire.a[i] > maxA, b: i => pire.b[i] > maxB, budget: i => loyer(i) > budget }, classes = { libre: 0, serre: 0, battu: 0 }
  for (const i of lieux) { const p = { a: A[i], b: B[i], l: loyer(i) }, mieux = meilleurs(battants(front, p)); classes[!mieux.length ? 'libre' : auNiveau(p, mieux) ? 'serre' : 'battu']++ }
  const depasse = i => hors.a(i) || hors.b(i) || hors.budget(i), points = lieux.map(i => ({ a: A[i], b: B[i], l: loyer(i), hors: depasse(i), pied: Object.fromEntries(Object.entries(pieds).map(([nom, t]) => [nom, t.get(i)])) }))
  const [a, b, l, estime] = [i => A[i], i => B[i], loyer, i => mois[i]].map(f => fourchette(lieux, R.lieux.locataires, f))
  return {
    carres: lieux.length, a, b, l, estime, classes, hors: { a: compter(hors.a), b: compter(hors.b), budget: compter(hors.budget), tout: compter(depasse) }, points,
    verdict: possibles.length ? Object.keys(classes).find(c => classes[c] === lieux.length) ?? null : null, partout: meilleurs(battants(front, { a: a.min, b: b.min, l: l.min }))
  }
}
