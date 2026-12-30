// Les endroits qu'on ne veut plus voir, sur cet appareil, chacun avec sa raison. « Trop cher » ou « Trop loin » ne valent que pour les mêmes lieux de travail ; un coin qui ne plaît pas ne plaira pas plus à une autre recherche.
import { h } from './dom.mjs'
import { ranger } from './favoris.mjs'

export const RAISONS = [null, 'Trop cher', 'Trop loin', 'Le coin ne me plaît pas'], COIN = 3, ECARTES_MAX = 300
/** Ce qui reconnaît les lieux de travail d'une recherche, quel que soit leur ordre. */
export function travail({ a, b }) {
  let n = 2166136261
  for (const c of [a, b].filter(Boolean).map(l => `${l.la},${l.lo}`).sort().join()) n = Math.imul(n ^ c.charCodeAt(0), 16777619)
  return (n >>> 0).toString(36)
}
/** « 93027.1.k3f9x2 » : la commune, la raison (rang dans RAISONS, 0 si elle n'est pas dite) et les lieux de travail ; ce qui est illisible est laissé. */
export const lireEcartes = t => (t ?? '').split('-').map(m => m.match(/^(\d{5})\.([0-3])\.([0-9a-z]{1,7})$/)).filter(Boolean).map(([, code, raison, pour]) => ({ code, raison: +raison, pour }))
export const ecrireEcartes = L => L.map(x => `${x.code}.${x.raison}.${x.pour}`).join('-')

export function corbeille(coffre) {
  const { tous, ecrire } = ranger(coffre, 'deux-trajets-un-loyer:ecartes', { lire: lireEcartes, ecrire: ecrireEcartes })
  const vaut = (x, E) => x.raison === COIN || x.pour === travail(E), sans = (E, code) => tous().filter(x => x.code !== code || !vaut(x, E))
  return {
    /** Ceux qui comptent pour la recherche `E`, du plus ancien au plus récent, un par commune. */
    pour(E) { const M = new Map(); for (const x of tous()) if (vaut(x, E) && !M.has(x.code)) M.set(x.code, x); return [...M.values()] },
    /** Écarte une commune, ou change sa raison. */
    mettre(E, code, raison = 0) { ecrire([...sans(E, code), { code, raison, pour: travail(E) }].slice(-ECARTES_MAX)) },
    reprendre(E, code) { ecrire(sans(E, code)) }
  }
}
/** Le réglage qu'une raison propose de resserrer juste sous l'endroit `p` : { budget } ou { maxA } ou { maxB } ; null s'il n'y a rien à en tirer. */
export function resserrer(p, raison) {
  if (raison === 1) { const v = Math.ceil(p.loyer / 50) * 50 - 50; return v >= 400 ? { budget: v } : null }
  if (raison !== 2) return null
  const [a, b] = p.jours ? [Math.max(...p.jours.a), Math.max(...p.jours.b)] : [p.a, p.b], v = Math.ceil(Math.max(a, b) / 5) * 5 - 5 // la limite porte sur le plus long de l'aller et du retour
  return v >= 10 && v < Infinity ? { [a >= b ? 'maxA' : 'maxB']: v } : null
}

export const croix = (p, clic) => h('button', { type: 'button', class: 'croix', 'aria-label': `Écarter ${p.commune}`, onclick: () => clic(p) })
/** Ce qui remplace un endroit écarté. `piste` : [texte, action], le réglage à resserrer ; `suite` : montre la liste sans lui, là où il y en a une. */
export function adieu(p, raison, { noter, annuler, piste, suite }) {
  const geste = (texte, onclick) => h('button', { type: 'button', class: 'lien', onclick }, texte)
  return h('div', { class: 'adieu', tabindex: -1 }, h('p', { class: 'grand' }, `${p.commune} ne reviendra plus dans votre liste.${raison ? '' : ' Pourquoi\u00a0?'}`),
    h('div', { class: 'raisons', role: 'group', 'aria-label': 'Pourquoi ?' }, RAISONS.slice(1).map((t, k) => h('button', { type: 'button', 'aria-pressed': `${raison === k + 1}`, onclick: () => noter(raison === k + 1 ? 0 : k + 1) }, t))),
    h('p', { class: 'gestes' }, piste && geste(...piste), suite && geste('Actualiser la liste', suite), geste(suite ? 'Annuler' : 'Reprendre cet endroit', annuler)))
}
/** Sous la liste, les endroits écartés : `L` : [{ code, commune, raison }]. */
export const liste = (L, reprendre) => L.length > 0 && h('details', { class: 'plus ecartes' }, h('summary', {}, L.length > 1 ? `${L.length} endroits écartés` : '1 endroit écarté'),
  h('ul', {}, L.map(x => h('li', {}, h('b', {}, x.commune), h('span', {}, RAISONS[x.raison] ?? ''), h('button', { type: 'button', class: 'lien', 'aria-label': `Reprendre ${x.commune}`, onclick: () => reprendre(x) }, 'Reprendre')))))
