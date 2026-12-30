// Première réponse sur un réseau lent : un réseau réduit aux lignes, arrêts et accès dont les meilleurs trajets se servent (outils/ebauche.mjs), et les rues les plus proches.
// Ses trajets existent tous ; il arrive qu'un meilleur manque. La réponse complète la remplace dès qu'elle est prête (ouvrier.mjs).
import { lire } from './reseau.mjs'
import { lireAcces } from './lieux.mjs'
import { lireBloc, tuilesAutour, tuilesDe } from './rues.mjs'
import { PAS, plan } from './marche.mjs'
import { Recherche } from './recherche.mjs'

export const PRES = 1200 // secondes à pied au plus autour de l'adresse, au lieu de `MARCHE_MAX`
export const COTE = 1000, BLOC = 8 // mètres par tuile de rues ; tuiles par côté d'un bloc de portes
export const bloc = tuile => tuile.split('_').map(v => Math.floor(v / BLOC)).join('_')
/** Les blocs de portes à lire autour d'une adresse. */
const blocsDe = ({ la, lo }) => tuilesAutour(...plan(la, lo), PRES * PAS.vitesse, COTE).map(bloc)

/** Une `Recherche` qui répond autour de `points` seulement. `charger(nom)` et `ouvrir(tuile)` rendent un fichier décompressé ; `lieux` : promesse de `lireLieux(…)` ; `suivre` : appelé sur chaque chargement. */
export async function ouvrirEbauche({ charger, ouvrir, lieux, points, suivre = p => p }) {
  const portes = new Map(), index = { cote: COTE, tuiles: [] }
  const rues = (async () => {
    // un bloc absent est un endroit sans rue connue : l'adresse sera dite hors de la zone par la recherche complète
    for (const r of await Promise.allSettled([...new Set(points.flatMap(blocsDe))].map(b => charger(`ebauche/${b}.bin.gz`)))) if (r.status === 'fulfilled') { const { tuiles, parTuile } = lireBloc(r.value); index.tuiles.push(...tuiles); for (const [n, l] of parTuile) portes.set(n, l) }
    await Promise.all([...new Set(points.flatMap(({ la, lo }) => tuilesDe(la, lo, PRES, index)))].map(ouvrir))
  })()
  const [L, reseau, acces] = await Promise.all([lieux, suivre(charger('ebauche/reseau.serre').then(f => lire(f))), suivre(charger('ebauche/acces.serre')), suivre(rues)])
  return new Recherche({ reseau, lieux: L, acces: lireAcces(acces, L, reseau), rues: { index, portes, ouvrir, max: PRES } })
}
