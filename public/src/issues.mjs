// Quand rien ne convient, ou presque : ce qu'il suffirait d'accepter, et combien d'endroits on y gagne.
import { ECHELLES } from './lien.mjs'

export const ASSEZ = 5 // endroits à partir desquels on ne demande pas un effort de plus
/** La valeur qui veut dire « sans limite » n'est pas un cran : on prend le suivant. */
const plus = (c, v, x) => v === Infinity ? v : v + x + (v + x === ECHELLES[c].sans ? ECHELLES[c].pas : 0)
/** Le premier effort qui ouvre assez d'endroits ; à défaut, celui qui en ouvre le plus, s'il en ouvre plus que les `deja` possibles. */
const choisir = (L, deja) => { let m = null; for (const essai of L) { const x = essai(); if (x.n >= ASSEZ) return x; if (x.n > (m?.n ?? deja)) m = x } return m }
const crans = (pas, max) => Array.from({ length: Math.max(0, Math.floor(max / pas)) }, (_, k) => (k + 1) * pas)
/** Jusqu'où l'on peut demander, du raisonnable au très loin : on ne s'éloigne que s'il reste moins de deux issues. Les crans s'espacent d'autant. */
const PORTEES = [{ minutes: [5, 30], euros: [50, .3], metres: [5, .34] }, { minutes: [10, 60], euros: [100, .8], metres: [5, .5] }, { minutes: [15, 90], euros: [200, 6], metres: [5, .5] }, { minutes: [30, 240], euros: [200, 6], metres: [5, .5] }]

/**
 * `lieux` : les numéros des lieux à compter ; `code(i)` : la commune, `a`, `b` : les durées, `loyers(surface)` : { mois, rares } ; `limites` : { maxA, maxB, budget }, Infinity sans limite ; `deja` : le nombre de communes où un lieu convient sans effort, moins de `ASSEZ`.
 * Rend [{ minutes, euros, metres, change, n }] : l'effort (zéro partout où l'on ne demande rien), les réglages à changer, et le nombre de communes où un lieu convient alors, comme les compte la liste.
 */
export function issues({ lieux, code, a, b, loyers, surface, limites: { maxA = Infinity, maxB = Infinity, budget = Infinity }, deja = 0 }) {
  const essayer = communs => {
    const essai = ({ minutes = 0, euros = 0, metres = 0 }) => {
      const { mois, rares } = loyers(surface - metres), ma = plus('maxA', maxA, minutes), mb = plus('maxB', maxB, minutes), l = plus('budget', budget, euros), C = new Set()
      for (const i of lieux) if (mois[i] <= l && a[i] <= ma && b[i] <= mb && a[i] < Infinity && b[i] < Infinity && !(communs && rares?.[i])) C.add(code(i))
      return { minutes, euros, metres, n: C.size, change: { ...minutes && maxA < Infinity && { maxA: ma }, ...minutes && maxB < Infinity && { maxB: mb }, ...euros && { budget: l }, ...metres && { surface: surface - metres } } }
    }
    const long = Math.min(maxA, maxB) < Infinity, cher = budget < Infinity, L = []
    for (const { minutes: [pm, mm], euros: [pe, me], metres: [ps, ms] } of PORTEES) {
      // une fois une issue trouvée, trois heures de trajet n'en sont pas une seconde
      const efforts = { minutes: long && !(L.length && pm > 10) ? crans(pm, mm) : [], euros: cher ? crans(pe, Math.min(me * budget, 6000 - budget)) : [], metres: cher ? crans(ps, Math.min(ms * surface, surface - ECHELLES.surface.min)) : [] }, poids = { minutes: 30, euros: .3 * budget, metres: .3 * surface }
      const seuls = Object.keys(efforts).flatMap(q => { const x = choisir(efforts[q].map(v => () => essai({ [q]: v })), deja); return x ? [{ ...x, q }] : [] })
      // un peu de deux choses à la fois, du plus petit effort au plus grand, seulement si aucune des deux ne suffit
      const deux = [['minutes', 'euros'], ['minutes', 'metres'], ['euros', 'metres']].flatMap(([p, q]) => {
        const S = seuls.filter(x => x.q === p || x.q === q), M = efforts[p].flatMap(u => efforts[q].map(v => ({ [p]: u, [q]: v }))), effort = x => x[p] / poids[p] + x[q] / poids[q]
        if (S.some(x => x.n >= ASSEZ)) return []
        const x = choisir(M.sort((x, y) => effort(x) - effort(y)).map(x => () => essai(x)), deja); return x && S.every(s => x.n > s.n) ? [x] : []
      })
      // une issue trouvée plus loin n'est gardée que si elle demande moins sur un point, ou ouvre plus d'endroits
      for (const { q, ...x } of [...seuls, ...deux]) if (L.length < 3 && !L.some(y => y.n >= x.n && ['minutes', 'euros', 'metres'].every(c => y[c] <= x[c]))) L.push(x)
      if (L.length > 1) break
    }
    return L
  }
  const L = essayer(true); return L.length || deja ? L : essayer(false) // là où presque rien ne se loue, seulement faute de mieux
}
