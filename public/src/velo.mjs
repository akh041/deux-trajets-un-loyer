// À vélo jusqu'à la gare, puis en train : la même gare matin et soir, puisque le vélo y reste. Chargé seulement si la case est cochée.
import { desserrer, modeleAcces } from './serre.mjs'
import { plan } from './marche.mjs'
import { minutes, quitter } from './trajets.mjs'
import { moyenne } from './recherche.mjs'

export const VELO = { max: 900, garage: 180 } // secondes à vélo au plus ; attacher ou reprendre le vélo et rejoindre l'entrée
const VOISINS = { nombre: 3, rayon: 600, vitesse: 3 } // carrés voisins consultés, mètres, mètres par seconde à vol d'oiseau

/** Lit velo.serre (outils/velo.mjs) : { gares, temps } ; gares[k] : ses arrêts dans `reseau` ; temps.get(lieu) : [[k, secondes à vélo]]. La gare k est la même le matin et le soir. */
export function lireVelo(ab, lieux, reseau) {
  const { meta, s } = desserrer(ab, modeleAcces(lieux, reseau)), gare = new Map(meta.gares.map((a, k) => [a[0], k])), temps = new Map()
  let j = 0
  s.nombre.forEach((n, i) => { if (!n) return; const l = []; for (const fin = j + n; j < fin; j++) l.push([gare.get(s.arret[j]), s.marche[j] * meta.pas]); temps.set(i, l) })
  return { gares: meta.gares, temps, position: k => plan(reseau.la[meta.gares[k][0]] / 1e5, reseau.lo[meta.gares[k][0]] / 1e5) }
}

/** Carrés proposables les plus proches d'une adresse : [[mètres, lieu]] ; vide si l'on ne loue presque rien à 600 m. */
export function voisins({ la, lo }, { louables, plan: points }) {
  const [x, y] = plan(la, lo), r = []
  for (const i of louables) { const d = Math.hypot(points[i][0] - x, points[i][1] - y); if (d < VOISINS.rayon) r.push([d, i]) }
  return r.sort((p, q) => p[0] - q[0]).slice(0, VOISINS.nombre)
}
/**
 * Secondes à vélo entre une adresse et les gares proches (Map gare -> secondes), d'après les carrés voisins `V` :
 * le temps de chacun, corrigé de ce que l'adresse est plus près ou plus loin de la gare, compte d'autant plus qu'il est proche.
 */
export function estimer({ la, lo }, V, { temps, position }, points) {
  const [x, y] = plan(la, lo), r = new Map()
  for (const [d, i] of V) for (const [k, t] of temps.get(i) ?? []) {
    const [u, v] = position(k), poids = 1 / (d + 30), e = r.get(k) ?? [0, 0]
    e[0] += poids * (t + (Math.hypot(x - u, y - v) - Math.hypot(points[i][0] - u, points[i][1] - v)) / VOISINS.vitesse); e[1] += poids; r.set(k, e)
  }
  for (const [k, [s, p]] of r) { const t = Math.max(0, Math.round(s / p)); if (t <= VELO.max) r.set(k, t); else r.delete(k) }
  return r
}

/**
 * Le meilleur trajet à vélo puis en train entre l'adresse `ici` et le travail `but` : { duree, jours: [aller, retour], gare, velo: [aller, retour] (secondes, garage non compris), trajets },
 * ou { duree: Infinity, connu } si aucune gare ne convient (`connu` : on loue assez près d'ici pour connaître les temps à vélo).
 * `duree` se compare aux durées à pied : moyenne avec un retour, selon `critere` s'il y en a un ; à égalité, le moins de vélo. `V`, `VS` : tables du matin et du soir.
 */
export async function aVelo(R, V, VS, { heure, retour, critere }, but, ici) {
  const pres = voisins(ici, R), sens = [[R, V, heure], ...retour ? [[R.soir, VS, retour]] : []].map(([T, table, h]) => ({ T, table, h, temps: estimer(ici, pres, table, R.plan) }))
  let r = { duree: Infinity, connu: pres.length > 0 }
  for (const k of sens[0].temps.keys()) {
    if (!sens.every(s => s.temps.has(k))) continue
    const velo = sens.map(s => s.temps.get(k)), chez = sens.map((s, j) => ({ la: ici.la, lo: ici.lo, velo: true, arrets: s.table.gares[k].map(a => [a, velo[j] + VELO.garage]) })), jours = []
    for (const [j, { T, h }] of sens.entries()) jours.push(critere ? T.selonHeure(await T.plage(but, h), chez[j])[critere] : minutes(h * T.signe - quitter((await T.but(but, h)).montee, chez[j])))
    const duree = retour ? moyenne(...jours) : jours[0], effort = velo.reduce((a, b) => a + b)
    if (duree < r.duree || duree === r.duree && duree < Infinity && effort < r.effort) r = { duree, effort, jours, velo, chez, k }
  }
  if (r.duree === Infinity) return r
  const { chez, k, ...reste } = r
  return { ...reste, gare: R.reseau.meta.noms[V.gares[k][0]], trajets: await Promise.all(sens.map(({ T, h }, j) => T.itineraire(but, h, chez[j]))) }
}
