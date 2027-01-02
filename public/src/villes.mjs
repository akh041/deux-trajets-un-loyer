// En tête de liste : chercher de vraies annonces dans plusieurs villes à la fois. Chaque ville se retire d'un toucher, et se remet de même.
import { h, remplir } from './dom.mjs'
import { a_ } from './mots.mjs'
import { bienici } from './offres.mjs'

const sans = new Set() // les villes retirées, tant que la page reste ouverte
const euros = v => `${new Intl.NumberFormat('fr-FR').format(v).replace(/\s/g, '\u00a0')}\u00a0€`
/** Ce que dit le bouton, en deux morceaux : le loyer, puis les villes `L`. `favoris` : ce sont tous les favoris. */
export function dire(L, { budget = Infinity, favoris = false } = {}) {
  const n = L.length, ou = n === 1 ? a_(L[0].commune) : favoris ? `dans vos ${n} favoris` : `dans ces ${n} ${L.some(v => v.commune.startsWith('Paris ')) ? 'endroits' : 'villes'}`
  return [`Voir les annonces${budget < Infinity ? ` jusqu’à ${euros(budget)}` : ''}`, `${ou}, sur Bien’ici`]
}
/** Remplit `place` avec le bouton et les `villes` { code, commune, postal } ; sans ville, elle reste vide. `filtres` : { favoris, surface, budget, location }. */
export function proposer(place, villes, filtres) {
  const quoi = JSON.stringify([villes.map(v => v.code), filtres]); if (place.dataset.quoi === quoi) return // rien de neuf : le clavier et le défilement restent où ils sont
  place.dataset.quoi = quoi; if (!villes.length) return remplir(place)
  const bouton = h('a', { class: 'bouton', target: '_blank', rel: 'noopener noreferrer' })
  const suivre = () => {
    const L = villes.filter(v => !sans.has(v.code)), [loyer, ou] = L.length ? dire(L, { ...filtres, favoris: filtres.favoris && L.length === villes.length }) : ['Aucune ville choisie', 'Touchez-en une pour la remettre']
    L.length ? bouton.href = bienici(L, filtres) : bouton.removeAttribute('href'); remplir(bouton, h('span', {}, loyer), ' ', h('span', {}, ou))
  }
  const basculer = ({ currentTarget: e }, { code }) => { sans.delete(code) || sans.add(code); e.setAttribute('aria-pressed', !sans.has(code)); suivre() }
  remplir(place, bouton, villes.length > 1 && h('ul', { 'aria-label': 'Villes où chercher' }, villes.map(v => h('li', {}, h('button', { type: 'button', 'aria-pressed': `${!sans.has(v.code)}`, onclick: e => basculer(e, v) }, v.commune)))))
  if (villes.length === 1) sans.delete(villes[0].code)
  suivre()
}
