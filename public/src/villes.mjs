// Les boutons qui ouvrent de vraies annonces : en tête de liste dans plusieurs villes à la fois, sur chaque carte et sur la page d'un lieu dans une seule.
import { h, remplir } from './dom.mjs'
import { a_ } from './mots.mjs'
import { bienici } from './offres.mjs'

const sans = new Set() // les villes retirées, tant que la page reste ouverte
const euros = v => `${new Intl.NumberFormat('fr-FR').format(v).replace(/\s/g, '\u00a0')}\u00a0€`
const jusque = ({ budget = Infinity } = {}) => budget < Infinity ? `jusqu’à ${euros(budget)}` : '', des = ({ surface } = {}) => surface ? `dès ${surface}\u00a0m²` : ''
/** Ce que dit le bouton d'une seule ville, en deux morceaux : le loyer, puis où. */
export const dire = (v, filtres) => [`Voir les annonces ${jusque(filtres)}`.trim(), `${[des(filtres), a_(v.commune)].filter(Boolean).join(' ')}${filtres?.favoris ? ', votre favori' : ''}, sur Bien’ici`]
/** Combien d'endroits, parmi ceux de `L` ; `favoris` : ce sont tous les favoris. */
export const combien = (L, favoris) => { const mot = favoris ? 'favori' : L.some(v => v.commune.startsWith('Paris ')) ? 'endroit' : 'ville'; return `${L.length}\u00a0${mot}${L.length > 1 ? 's' : ''}` }
let rappel = null
const rappeler = () => rappel ??= h('p', { class: 'rappel' }, 'Pas encore la bonne\u00a0? Créez une alerte sur Bien’ici pour recevoir les nouvelles annonces.')
/** Un lien vers Bien’ici. Au retour de la personne, le rappel de l'alerte l'attend sous l'élément que rend `ou`. */
const ouvrir = (ou, attributs, ...suite) => h('a', { target: '_blank', rel: 'noopener noreferrer', onclick: e => { if (e.currentTarget.hasAttribute('href')) ou(e.currentTarget)?.after(rappeler()) }, ...attributs }, ...suite)
/** Sur la carte de l'endroit `p` : ses annonces, sans passer par sa page. */
export const raccourci = (p, filtres) => ouvrir(e => e.closest('.carte'), { class: 'annonces', href: bienici([p], filtres), 'aria-label': `Annonces ${a_(p.commune)}, sur Bien’ici` }, 'Annonces')
/** Sur la page de l'endroit `p` : le bouton principal. */
export const principal = (p, filtres) => { const [loyer, ou] = dire(p, filtres); return ouvrir(e => e, { class: 'bouton', href: bienici([p], filtres) }, h('span', {}, loyer), ' ', h('span', {}, ou)) }
let ouvertes = false // les villes où chercher, dépliées ou non
/** Remplit `place` avec le bouton et, repliées à côté, les `villes` { code, commune, postal } que l'on peut retirer ; sans ville, elle reste vide. `filtres` : { favoris, surface, budget, location }. */
export function proposer(place, villes, filtres) {
  const quoi = JSON.stringify([villes.map(v => v.code), filtres]); if (place.dataset.quoi === quoi) return // rien de neuf : le clavier et le défilement restent où ils sont
  place.dataset.quoi = quoi; if (!villes.length) return remplir(place)
  const bouton = ouvrir(() => place.lastElementChild, { class: 'bouton' }), ecrire = (loyer, ou) => remplir(bouton, h('span', {}, loyer), ' ', h('span', {}, ou))
  if (villes.length === 1) { sans.delete(villes[0].code); bouton.href = bienici(villes, filtres); ecrire(...dire(villes[0], filtres)); return remplir(place, h('div', { class: 'chercher' }, bouton)) }
  const choix = h('button', { type: 'button', class: 'deplie', 'aria-controls': 'ou-chercher', onclick: () => montrer(!ouvertes) })
  const suivre = () => {
    const L = villes.filter(v => !sans.has(v.code)); choix.textContent = combien(L, filtres.favoris)
    if (L.length) { bouton.href = bienici(L, filtres); ecrire('Voir les annonces', [jusque(filtres), des(filtres), 'sur\u00a0Bien’ici'].filter(Boolean).join(', ')) } else { bouton.removeAttribute('href'); ecrire('Aucune ville choisie', 'Touchez-en une pour la remettre') }
  }
  const basculer = ({ currentTarget: e }, { code }) => { sans.delete(code) || sans.add(code); e.setAttribute('aria-pressed', !sans.has(code)); suivre() }
  const liste = h('ul', { id: 'ou-chercher', 'aria-label': 'Villes où chercher' }, villes.map(v => h('li', {}, h('button', { type: 'button', 'aria-pressed': `${!sans.has(v.code)}`, onclick: e => basculer(e, v) }, v.commune))))
  const montrer = oui => { ouvertes = oui; liste.hidden = !oui; choix.setAttribute('aria-expanded', oui) }
  remplir(place, h('div', { class: 'chercher' }, bouton, choix), liste); montrer(ouvertes); suivre()
}
