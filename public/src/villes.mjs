// Les boutons qui ouvrent de vraies annonces : en tête de liste dans plusieurs villes à la fois, sur chaque carte et sur la page d'un lieu dans une seule.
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
let rappel = null
const rappeler = () => rappel ??= h('p', { class: 'rappel' }, 'Pas encore la bonne\u00a0? Créez une alerte sur Bien’ici pour recevoir les nouvelles annonces.')
/** Un lien vers Bien’ici. Au retour de la personne, le rappel de l'alerte l'attend sous l'élément que rend `ou`. */
const ouvrir = (ou, attributs, ...suite) => h('a', { target: '_blank', rel: 'noopener noreferrer', onclick: e => { if (e.currentTarget.hasAttribute('href')) ou(e.currentTarget)?.after(rappeler()) }, ...attributs }, ...suite)
/** Sur la carte de l'endroit `p` : ses annonces, sans passer par sa page. */
export const raccourci = (p, filtres) => ouvrir(e => e.closest('.carte'), { class: 'annonces', href: bienici([p], filtres), 'aria-label': `Annonces ${a_(p.commune)}, sur Bien’ici` }, 'Annonces')
/** Sur la page de l'endroit `p` : le bouton principal. */
export const principal = (p, filtres) => { const [loyer, ou] = dire([p], filtres); return ouvrir(e => e, { class: 'bouton', href: bienici([p], filtres) }, h('span', {}, loyer), ' ', h('span', {}, ou)) }
/** Remplit `place` avec le bouton et les `villes` { code, commune, postal } ; sans ville, elle reste vide. `filtres` : { favoris, surface, budget, location }. */
export function proposer(place, villes, filtres) {
  const quoi = JSON.stringify([villes.map(v => v.code), filtres]); if (place.dataset.quoi === quoi) return // rien de neuf : le clavier et le défilement restent où ils sont
  place.dataset.quoi = quoi; if (!villes.length) return remplir(place)
  const bouton = ouvrir(() => place.lastElementChild, { class: 'bouton' })
  const suivre = () => {
    const L = villes.filter(v => !sans.has(v.code)), [loyer, ou] = L.length ? dire(L, { ...filtres, favoris: filtres.favoris && L.length === villes.length }) : ['Aucune ville choisie', 'Touchez-en une pour la remettre']
    L.length ? bouton.href = bienici(L, filtres) : bouton.removeAttribute('href'); remplir(bouton, h('span', {}, loyer), ' ', h('span', {}, ou))
  }
  const basculer = ({ currentTarget: e }, { code }) => { sans.delete(code) || sans.add(code); e.setAttribute('aria-pressed', !sans.has(code)); suivre() }
  remplir(place, bouton, villes.length > 1 && h('ul', { 'aria-label': 'Villes où chercher' }, villes.map(v => h('li', {}, h('button', { type: 'button', 'aria-pressed': `${!sans.has(v.code)}`, onclick: e => basculer(e, v) }, v.commune)))))
  if (villes.length === 1) sans.delete(villes[0].code)
  suivre()
}
