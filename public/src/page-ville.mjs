// La page d'une ville, écrite d'avance par outils/pages-villes.mjs : fait passer ses photos, et ouvre ses trajets vers un ou deux lieux de travail cochés.
import { h, remplir } from './dom.mjs'
import { ecrire, neuve } from './lien.mjs'
import { boutons } from './photos.mjs'
import { duree } from './trace.mjs'

/** La recherche vers les lieux `L` ({ la, lo, nom, minutes }), un ou deux, ouverte sur l'endroit `i` : les limites habituelles, élargies s'il le faut pour qu'il en soit. `loyers` : pour 30, 45 et 65 m². */
export function vers(L, i, loyers) {
  const seul = L.length < 2, E = neuve(seul), loyer = loyers[seul ? 0 : 1], cinq = m => Math.max(60, Math.ceil(m / 5) * 5), [a, b = null] = L.map(({ la, lo, nom }) => ({ la, lo, nom }))
  return ecrire({ ...E, a, b, i, budget: Math.max(E.budget, Math.ceil(loyer / 50) * 50), maxA: cinq(L[0].minutes), ...!seul && { maxB: cinq(L[1].minutes) } })
}

/** Les lieux de travail où l'on compare les quartiers, tant qu'on n'en coche pas : l'ouest, le centre, l'est. */
export const REPERES = ['La Défense', 'Opéra Saint-Lazare', 'Gare de Lyon']
/** Parmi les durées `T` des quartiers, celle du rang `k` est-elle la plus courte ? Rien à dire s'ils font tous pareil. */
export const gagne = (T, k) => T[k] === Math.min(...T) && T.some(t => t > T[k])

const F = globalThis.document?.querySelector('.poles')
if (F) {
  const e = document.querySelector('.bande'), { nom, loyers } = F.dataset, bouton = F.querySelector('.bouton'), dehors = bouton.innerHTML; let choisis = [] // noms des lieux de travail cochés
  if (e.children.length > 1) e.after(boutons(e, nom))
  const depart = () => F.querySelector(`.d${document.querySelector('[name=gare]:checked')?.value ?? 0}`)
  /** Les quartiers, comparés sur les lieux cochés d'abord. */
  const comparer = () => {
    const noms = [...new Set([...choisis, ...REPERES])].slice(0, REPERES.length), G = [...document.querySelectorAll('.gare')], T = G.map((_, k) => noms.map(n => +F.querySelector(`.d${k} [data-nom="${n}"]`).dataset.minutes))
    G.forEach((g, k) => remplir(g.querySelector('.temps'), noms.map((n, j) => h('span', { class: gagne(T.map(t => t[j]), k) ? 'mieux' : null }, h('b', {}, duree(T[k][j])), ' ', n))))
  }
  const suivre = () => {
    comparer(); F.classList.toggle('plein', choisis.length > 1)
    for (const c of F.querySelectorAll('[type=checkbox]')) { c.checked = choisis.includes(c.dataset.nom); c.disabled = choisis.length > 1 && !c.checked } // les mêmes dans chaque quartier, deux au plus
    if (!choisis.length) { bouton.href = './'; bouton.innerHTML = dehors; return }
    const d = depart(), L = choisis.map(n => { const c = d.querySelector(`[data-nom="${n}"]`), [la, lo] = c.value.split(',').map(Number); return { la, lo, nom: n, minutes: +c.dataset.minutes } })
    bouton.href = './#' + vers(L, +d.dataset.i, loyers.split(',').map(Number))
    remplir(bouton, h('span', {}, L.length > 1 ? `Voir ${nom} pour vous deux` : 'Voir ce trajet'), ' ', h('span', {}, choisis.join(' et ')))
  }
  document.querySelector('.quartiers').addEventListener('change', suivre)
  for (const p of document.querySelectorAll('.quartiers [data-gare]')) p.addEventListener('click', () => document.querySelector(`[name=gare][value="${p.dataset.gare}"]`)?.click())
  F.addEventListener('change', ({ target: c }) => { if (c.type === 'checkbox') choisis = c.checked ? [...choisis, c.dataset.nom] : choisis.filter(n => n !== c.dataset.nom); suivre() })
  addEventListener('pageshow', () => { choisis = [...depart().querySelectorAll('[type=checkbox]:checked')].slice(0, 2).map(c => c.dataset.nom); suivre() }) // au retour, le navigateur recoche les cases après ce script
}
