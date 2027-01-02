// Le tracé : la maison au milieu, un trajet de chaque côté, à la même échelle partout ; pour une seule personne, la maison à gauche et un seul trajet.
import { h, remplir } from './dom.mjs'

// Couleurs officielles des lignes (Île-de-France Mobilités) ; les bus, trop nombreux, restent gris.
const LIGNES = { 1: 'FFBE00', 2: '0055C8', 3: '6E6E00', '3B': '82C8E6', 4: 'A0006E', 5: 'FF5A00', 6: '82DC73', 7: 'FF82B4', '7B': '82DC73', 8: 'D282BE', 9: 'D2D200', 10: 'DC9600', 11: '6E491E', 12: '00643C', 13: '82C8E6', 14: '640082', A: 'FF1400', B: '3C91DC', C: 'FFBE00', D: '00643C', E: 'A0006E', H: '6E491E', J: 'D2D200', K: '6E6E00', L: 'D282BE', N: '00A092', P: 'FF5A00', R: 'FF82B4', U: 'A50034', V: '6E6E00', T1: '0055C8', T2: 'A0006E', T3a: 'FF5A00', T3b: '00643C', T4: 'DC9600', T5: '640082', T6: 'FF1400', T7: '6E491E', T8: '6E6E00', T9: '3C91DC', T10: '6E6E00', T11: 'FF5A00', T12: 'A50034', T13: '6E491E', T14: '00A092', TER: 'AAAAAA', 'CDG VAL': '5CC5ED', ORLYVAL: '3C91DC', FUN: 'D282BE' }
const BUS = 3
export const couleur = ({ ligne, type }) => `#${type !== BUS && LIGNES[ligne] || '8A9490'}`

/** Morceaux d'un trajet, depuis chez soi : { m (minutes) } à pied ou à attendre, { m, ligne, type, de, a } en transport. Leur somme est toujours `t.minutes`. */
export function morceaux(t) {
  const r = []; let h = t.depart
  for (const e of t.etapes) { r.push({ m: (e.dep - h) / 60 }, { ...e, m: (e.arr - e.dep) / 60 }); h = e.arr }
  r.push({ m: t.minutes - r.reduce((s, x) => s + x.m, 0) })
  if (r.at(-1).m < 0) { let trop = -r.pop().m; for (const x of r) if (!x.ligne) { const pris = Math.min(x.m, trop); x.m -= pris; trop -= pris } }
  return r.filter(x => x.ligne || x.m > 0)
}
/** Minutes entières des morceaux `M`, dont la somme est la durée annoncée (plus grands restes). */
export function entiers(M, total) {
  const r = M.map(x => Math.floor(x.m)), o = M.map((x, k) => [x.m - r[k], k]).sort((x, y) => y[0] - x[0])
  for (let k = 0, reste = total - r.reduce((s, x) => s + x, 0); k < reste; k++) r[o[k % o.length][1]]++
  return r
}
/**
 * Un trajet station par station : [{ nom, change, pied, avance, ligne, type, minutes }], de « Chez vous » à « Au travail ». `change` : minutes sur place avant de monter ;
 * `ligne` et `minutes` : ce qu'on y prend ; `pied` : ce qu'on marche ensuite, attente comprise ; `avance` : minutes gagnées sur l'heure voulue. Le tout fait la durée annoncée.
 */
export function pas(t) {
  const M = morceaux(t), n = entiers(M, t.minutes), L = []; let ici = { nom: 'Chez vous' }
  M.forEach((x, k) => {
    const s = M[k + 1]
    if (x.ligne) { L.push({ ...ici, ligne: x.ligne, type: x.type, minutes: n[k] }); ici = { nom: x.a } }
    else if (s?.de === ici.nom) ici.change = n[k]
    else { const avance = s || !t.etapes.length ? 0 : Math.max(0, n[k] - Math.ceil(t.marches[1] / 60)); L.push({ ...ici, pied: n[k] - avance, avance }); ici = { nom: s?.de ?? '' } }
  })
  return [...L, { nom: 'Au travail' }]
}
/** Échelle commune à des durées : une heure par côté, ou plus par quarts d'heure s'il le faut, pour qu'aucun trait ne sorte. */
export const echelle = durees => Math.max(60, Math.ceil(Math.max(0, ...durees) / 15) * 15)

const SVG = 'http://www.w3.org/2000/svg'
export const MAISON = 'M12 2 1.5 11.500H5V22h5v-6h4v6h5V11.500h3.500z'
export function maison() {
  const s = document.createElementNS(SVG, 'svg'), p = document.createElementNS(SVG, 'path')
  for (const [k, v] of [['viewBox', '0 0 24 24'], ['width', 17], ['height', 17], ['fill', 'currentColor']]) s.setAttribute(k, v)
  p.setAttribute('d', MAISON); s.append(p); return s
}
/** Dessine le trajet `t` dans le bras `e` ; `duree` est celle qu'on affiche (une moyenne si le retour compte), et la longueur du trait. */
export function dessiner(e, t, duree, max) {
  if (!t?.minutes || !(duree < Infinity)) return
  remplir(e, h('span', { style: `width:${100 * duree / max}%` }, morceaux(t).map(x => h('i', { class: !x.ligne && 'w', style: `flex-grow:${x.m.toFixed(2)}${x.ligne ? `;background:${couleur(x)}` : ''}` }))))
}
/** « 48 min », « 1 h 05 ». */
export const duree = m => m === Infinity ? 'Aucun trajet' : m < 60 ? `${m}\u00a0min` : `${Math.floor(m / 60)}\u00a0h${m % 60 ? `\u00a0${String(m % 60).padStart(2, '0')}` : ''}`
/** Le tracé vide d'un lieu : durées et noms écrits tout de suite, traits à `dessiner` ensuite, sans que rien ne bouge. */
export const tracer = ({ a, b }, noms) => h('div', { class: noms.length > 1 ? 'trace' : 'trace seule' },
  noms.length > 1 && h('div', { class: 'bras g', 'aria-hidden': 'true' }), h('div', { class: 'bras', 'aria-hidden': 'true' }), h('span', { class: 'chez', 'aria-hidden': 'true' }, maison()),
  noms.map((nom, k) => h('p', {}, h('b', {}, duree(k ? b : a)), ' ', nom)))
