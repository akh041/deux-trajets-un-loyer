// Liens vers de vraies offres : une recherche déjà remplie chez Bien’ici, l'accueil ailleurs. Rien n'est lu sur ces sites, et rien ne leur parvient avant le clic.
import { simple } from './adresse.mjs'

/** Sites dont le format de recherche n'a pas pu être vérifié, ou exige un numéro interne pour chaque commune : leur accueil seulement. */
export const ACCUEILS = [['leboncoin', 'https://www.leboncoin.fr/'], ['SeLoger', 'https://www.seloger.com/'], ['PAP', 'https://www.pap.fr/']]
// Nom inconnu de Bien’ici, qui ouvrirait une autre commune du même code postal : une des deux communes d'avant la fusion.
const ANCIENS = { 'notre-dame-de-la-mer': 'jeufosse' }
/** Recherche Bien’ici dans une commune (`postal` : un de ses codes postaux), de `surface` m² ou plus, à `budget` € par mois au plus s'il y a une limite. Le site ne sait pas écarter les meublés. */
export function bienici({ commune, postal }, { surface, budget = Infinity, location = 'tous' }) {
  const nom = commune.startsWith('Paris ') ? 'paris' : simple(commune).replace(/[^a-z0-9]+/g, '-')
  const q = new URLSearchParams({ ...budget < Infinity && { 'prix-max': Math.floor(budget) }, 'surface-min': surface, ...location === 'meuble' && { meuble: 'oui' } })
  return `https://www.bienici.com/recherche/location/${ANCIENS[nom] ?? nom}-${postal}?${q}`
}
