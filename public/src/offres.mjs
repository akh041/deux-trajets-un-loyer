// Liens vers de vraies offres : une recherche déjà remplie chez Bien’ici et leboncoin, l'accueil ailleurs. Rien n'est lu sur ces sites, et rien ne leur parvient avant le clic.
import { simple } from './adresse.mjs'

/** Sites dont le format de recherche n'a pas pu être vérifié, ou exige un numéro interne pour chaque commune : leur accueil seulement. */
export const ACCUEILS = [['SeLoger', 'https://www.seloger.com/'], ['PAP', 'https://www.pap.fr/']]
// Nom inconnu de Bien’ici, qui ouvrirait une autre commune du même code postal : une des deux communes d'avant la fusion.
const ANCIENS = { 'notre-dame-de-la-mer': 'jeufosse' }
/** Un lien ouvert avec vingt communes les a toutes gardées, le 2 janvier 2027 ; c'est aussi le nombre de favoris au plus. */
export const VILLES_MAX = 20
const PROPOSEES = 5
/** Les villes où chercher : les favoris s'il y en a, sinon les premières de la `liste`. */
export const ouChercher = (favoris, liste) => favoris.length ? favoris.slice(0, VILLES_MAX) : liste.slice(0, PROPOSEES)
const nommer = ({ commune, postal }) => { const nom = commune.startsWith('Paris ') ? 'paris' : simple(commune).replace(/[^a-z0-9]+/g, '-'); return `${ANCIENS[nom] ?? nom}-${postal}` }
/** Recherche Bien’ici dans des `villes` { commune, postal } (`postal` : un de ses codes postaux), de `surface` m² ou plus, à `budget` € par mois au plus s'il y a une limite. Le site ne sait pas écarter les meublés. */
export function bienici(villes, { surface, budget = Infinity, location = 'tous' }) {
  const q = new URLSearchParams({ ...budget < Infinity && { 'prix-max': Math.floor(budget) }, 'surface-min': surface, ...location === 'meuble' && { meuble: 'oui' } })
  return `https://www.bienici.com/recherche/location/${villes.map(nommer).join(',')}?${q}`
}
/** La même recherche chez leboncoin. Format donné par l'utilisateur et jamais ouvert par un robot, que ce site refuse. Rien pour les meublés : ce filtre n'a pas été vérifié. */
export function leboncoin({ commune, postal }, { surface, budget = Infinity }) {
  const ville = commune.startsWith('Paris ') ? 'Paris' : commune.replaceAll('’', "'")
  return `https://www.leboncoin.fr/recherche?${new URLSearchParams({ category: 10, locations: `${ville}_${postal}`, ...budget < Infinity && { price: `min-${Math.floor(budget)}` }, square: `${surface}-max` })}`
}
