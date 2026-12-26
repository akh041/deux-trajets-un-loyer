// Les données publiées, lues comme le fait le navigateur (public/src/ouvrier.mjs).
import { readFileSync } from 'node:fs'
import { ici, ouvrir } from './periode.mjs'
import { lire } from '../public/src/reseau.mjs'
import { lireAcces, lireLieux } from '../public/src/lieux.mjs'
import { lirePortes } from '../public/src/rues.mjs'
import { Recherche } from '../public/src/recherche.mjs'

const PUBLIQUES = ici('public/donnees/')
/** Contenu d'un fichier publié, décompressé (ArrayBuffer). */
export const publie = f => ouvrir(PUBLIQUES + f)
export const lieux = () => lireLieux(publie('lieux.bin.gz'))
export const rues = portes => ({ index: JSON.parse(readFileSync(PUBLIQUES + 'rues/index.json')), portes, ouvrir: async n => publie(`rues/${n}.bin.gz`) })
/** Horaires, tables de marche et portes du matin (`soir` : '') ou du retour ('soir/'). */
export function periode(lieux, soir = '', dossier = PUBLIQUES) {
  const lu = f => ouvrir(dossier + soir + f), reseau = lire(lu('reseau.serre'), new Uint16Array(lu('marche.bin.gz')))
  return { reseau, lieux, acces: lireAcces(lu('acces.serre'), lieux, reseau), portes: lirePortes(lu('portes.bin.gz')) }
}
/** Une `Recherche` prête, avec le retour sauf avis contraire. */
export function recherche(retour = true, dossier = PUBLIQUES) {
  const L = lieux(), { portes, ...matin } = periode(L, '', dossier), R = new Recherche({ ...matin, rues: rues(portes) })
  if (retour) R.ajouterSoir(periode(L, 'soir/', dossier))
  return R
}
