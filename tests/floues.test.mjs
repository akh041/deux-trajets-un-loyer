import { test } from 'node:test'
import assert from 'node:assert/strict'
import { recherche } from '../outils/publie.mjs'
import { situer } from '../public/src/floues.mjs'
import { reunis } from '../public/src/compromis.mjs'
import { jugerQuartier, quartier } from '../public/src/quartier.mjs'

let graine = 5
const tirer = n => (graine = graine * 48271 % 2147483647) % n
const mieux = (q, m, p, n) => q.a <= p.a && q.b <= p.b && q.l <= p.l && m >= n && (q.a < p.a || q.b < p.b || q.l < p.l || m > n)
/** Toutes les façons de placer les annonces de `L`, un endroit chacune. */
const placements = L => L.reduce((T, x) => T.flatMap(t => x.points.map(p => [...t, p])), [[]])

/** Compare `situer` à un examen de tous les placements ; rend le compte des places. */
function verifier(L, cout, T, dit) {
  const S = situer(L, cout), vus = {}
  L.forEach((x, i) => {
    const s = S[i], J = T.filter(t => !t[i].hors), c = (t, k) => t[k].hors ? Infinity : cout(t[k], L[k].m2), tete = t => L.every((_, k) => k === i || c(t, i) < c(t, k) - 1e-6)
    const derriere = t => L.some((_, k) => k !== i && c(t, k) < c(t, i) - 1e-6)
    assert.equal(s.place, J.every(tete) ? 'toujours' : J.every(derriere) ? 'jamais' : 'selon', dit)
    const bat = L.map((_, k) => k !== i && J.every(t => !t[k].hors && mieux(t[k], L[k].m2, t[i], x.m2)))
    assert.equal(s.battu === null, !bat.includes(true), dit); if (s.battu !== null) assert.ok(bat[s.battu])
    const ici = p => T.filter(t => t[i] === p)
    const sur = x.points.map(p => !p.hors && ici(p).every(tete)), jamais = x.points.map(p => p.hors || ici(p).every(derriere))
    assert.ok(Math.abs(s.chance - T.filter(t => !t[i].hors && tete(t)).length / T.length) < 1e-9, dit); assert.equal(s.tient, x.points.filter(p => !p.hors).length)
    // l'adresse d'une autre compte si la déplacer seule, d'un placement où l'on est en tête, fait perdre la tête
    const compte = L.map((y, k) => k !== i && T.some(t => !t[i].hors && tete(t) && y.points.some(p => !tete(t.with(k, p))))); assert.deepEqual(new Set(s.avec), new Set(compte.flatMap((v, k) => v ? [k] : [])), dit)
    if (s.place !== 'selon') { const sens = s.place === 'jamais' ? 1 : -1, min = Math.min(...J.map(t => sens * (c(t, i) - c(t, s.rival)))); assert.ok(min > 0 && Math.abs(min - s.ecart) < 1e-6, dit) }
    if (s.marche) {
      const { gare, sur: m, jamais: n } = s.marche; let regles = 0
      x.points.forEach((p, k) => { if (m !== null && p.pied[gare] < 60 * m) { assert.ok(sur[k], dit); regles++ } if (n !== null && p.pied[gare] > 60 * n) { assert.ok(jamais[k], dit); regles++ } })
      assert.ok(2 * regles >= x.points.length)
    }
    const cle = s.battu !== null ? 'battu' : s.place; vus[cle] = (vus[cle] ?? 0) + 1; if (s.marche) vus.marche = (vus.marche ?? 0) + 1
  })
  return vus
}
const ajouter = (V, W) => { for (const k in W) V[k] = (V[k] ?? 0) + W[k] }

test('place de chaque annonce, endroits sûrs et marche égaux à un examen de tous les placements possibles', () => {
  const V = {}
  for (let cas = 0; cas < 6000; cas++) {
    const large = 1 + tirer(12), v = { a: tirer(5) * 5, b: tirer(5) * 5 }, parM2 = tirer(3)
    const L = Array.from({ length: 2 + tirer(3) }, () => {
      const l = 600 + 10 * tirer(20), a = 10 + tirer(12), b = 10 + tirer(12), fixe = tirer(3)
      const points = Array.from({ length: tirer(3) ? 1 + tirer(5) : 1 }, () => { const pied = 30 * tirer(24); return { a: a + tirer(large), b: b + (tirer(2) ? Math.round(pied / 120) : tirer(large)), l: fixe ? l : l + 10 * tirer(5), hors: !tirer(9), pied: { X: pied, Y: 30 * tirer(24) } } })
      points[0].hors = false
      return { m2: 30 + 5 * tirer(4), points }
    })
    ajouter(V, verifier(L, (p, m2) => reunis(p, v) - parM2 * m2, placements(L), JSON.stringify({ L, v, parM2 })))
  }
  console.log(V); for (const k of ['battu', 'toujours', 'jamais', 'selon', 'marche']) assert.ok(V[k] > 300, k)
  assert.deepEqual(situer([{ m2: 30, points: [{ a: 1, b: 1, l: 1 }] }], () => 0), [null])
})

test('vrais quartiers, deux à deux et face à un logement situé : même réponse que tous les couples de carrés', async () => {
  const R = recherche(false), A = await R.trajets({ la: 48.8919, lo: 2.2385 }, 32400), B = await R.trajets({ la: 48.8433, lo: 2.5837 }, 32400), { detail, mois } = R.loyers(45), limites = { maxA: 60, maxB: 60, budget: 1300 }
  const { lieux: possibles, front } = R.comparer(A, B, mois, limites), cas = { A, B, detail, mois, limites, pire: { a: A, b: B }, lieux: possibles, front }, Z = [], V = {}
  for (const [q, prix, m2] of [[{ gares: ['Nation'] }, 1190, 40], [{ gares: ['Vincennes'], commune: '94080' }, 1190, 40], [{ gares: ['Voltaire'] }, 1290, 35], [{ commune: '93048' }, 900, 45], [{ commune: '94080' }, undefined, 45], [{ gares: ['Bourg-la-Reine'] }, 1000, 45], [{ gares: ['Val de Fontenay'] }, 1050, 45]]) {
    const { lieux, pieds } = await quartier(R, q), { points, hors } = jugerQuartier(R, cas, lieux, prix, pieds); assert.equal(points.length, lieux.length)
    points.forEach((p, k) => { const i = lieux[k]; assert.deepEqual([p.a, p.b, p.l, p.hors], [A[i], B[i], prix ?? mois[i], A[i] > 60 || B[i] > 60 || (prix ?? mois[i]) > 1300]); assert.deepEqual(Object.keys(p.pied), q.gares ?? []) })
    if (hors.tout < lieux.length) Z.push({ m2, points })
  }
  for (const i of front.filter((_, k) => k % 3 === 0).slice(0, 12)) Z.push({ m2: 45, points: [{ a: i.a, b: i.b, l: i.l, hors: false }] })
  for (const [i, x] of Z.entries()) for (const y of Z.slice(i + 1)) for (const v of [{ a: 10, b: 10 }, { a: 25, b: 5 }]) ajouter(V, verifier([x, y], p => reunis(p, v), placements([x, y]), ''))
  console.log(Z.length, V); assert.ok(Z.length > 8 && V.jamais && V.toujours && V.selon && V.marche)
})
