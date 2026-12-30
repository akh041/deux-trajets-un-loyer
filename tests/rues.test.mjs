import { test } from 'node:test'
import assert from 'node:assert/strict'
import { gunzipSync } from 'node:zlib'
import { tampon } from '../outils/periode.mjs'
import { lieux, periode, publie, rues } from '../outils/publie.mjs'
import { Marcheur, relier } from '../public/src/marche.mjs'
import { assembler, lirePortes, ruesAutour } from '../public/src/rues.mjs'
import { decouper } from '../outils/rues.mjs'

const reseau = rues(lirePortes(publie('portes.bin.gz')))

test('temps de marche calculé à la main : rue, virage, feu, escalier', () => {
  // 100 m vers l'est, angle droit au feu, puis 20 m d'escalier vers le nord
  const g = { x: Float32Array.of(0, 100, 100), y: Float32Array.of(0, 0, 20), feu: Uint8Array.of(0, 1, 0), ...relier(3, [0, 1, 80, 0, 1, 2, 20 / 1.25 * 3, 0]) }
  const M = new Marcheur(g)
  M.explorer([{ n: 0, t: 0, p: 0 }], 1000)
  assert.ok(Math.abs(M.cout[2] - (80 + 3.6 + 15 + 48)) < .01, String(M.cout[2]))
})

test('découper puis assembler rend les mêmes rues, de part et d’autre des limites de tuiles', () => {
  // quadrillage de 30 x 30 carrefours tous les 50 m, un escalier sur 7, une voie privée sur 11, un souterrain sur 5, à cheval sur 4 tuiles
  const X = [], Y = [], E = [], n = 30
  for (let i = 0; i < n * n; i++) { X.push((i % n) * 250 - 3700 + i % 3); Y.push(Math.floor(i / n) * 250 - 3700 + i % 5) }
  for (let i = 0; i < n * n; i++) { if (i % n < n - 1) E.push(i, i + 1, i % 7 ? 0 : 1); if (i < n * (n - 1)) E.push(i, i + n, (i % 11 ? 0 : 2) + (i % 5 ? 0 : 4)) }
  const s = { X, Y, E, feu: X.map((_, i) => i % 13 ? 0 : 1), quantum: .2 }, tuiles = decouper(s, 1000)
  assert.equal(tuiles.size, 4)
  const g = assembler([...tuiles].map(([nom, t]) => [nom, tampon(gunzipSync(t.gz))]))
  assert.equal(g.x.length, n * n)
  const cle = (x, y, f) => [Math.round(x * 5), Math.round(y * 5), f].join(), arc = (a, b, p, sous, t) => [a, b].sort().join('|') + '|' + p + '|' + sous + '|' + t.toFixed(2)
  const lus = [], voulus = []
  for (let a = 0; a < n * n; a++) for (let j = g.tete[a]; j < g.tete[a + 1]; j++) if (a < g.vers[j]) lus.push(arc(cle(g.x[a], g.y[a], g.feu[a]), cle(g.x[g.vers[j]], g.y[g.vers[j]], g.feu[g.vers[j]]), g.prive[j], g.sous[j], g.t[j]))
  for (let i = 0; i < E.length; i += 3) { const [a, b, ty] = E.slice(i, i + 3); voulus.push(arc(cle(X[a] / 5, Y[a] / 5, s.feu[a]), cle(X[b] / 5, Y[b] / 5, s.feu[b]), ty >> 1 & 1, ty >> 2, Math.hypot(X[a] - X[b], Y[a] - Y[b]) / 5 / 1.25 * (ty & 1 ? 3 : 1))) }
  assert.deepEqual(lus.sort(), voulus.sort())
})

test('charger moins de tuiles ne change aucune durée', async () => {
  for (const [la, lo] of [[48.8586, 2.347], [48.892, 2.238], [48.7256, 2.2586], [48.96, 2.88]]) {
    const pres = await ruesAutour(la, lo, 900, reseau), loin = await ruesAutour(la, lo, 1800, reseau)
    assert.ok(pres.noms.length < loin.noms.length)
    for (const sens of [0, 1]) {
      const A = new Map(pres.arrets(sens)), B = new Map(loin.arrets(sens).filter(([, t]) => t <= 895))
      assert.ok(B.size > 5)
      for (const [s, t] of B) assert.ok(Math.abs(A.get(s) - t) <= 5, `${la},${lo} arrêt ${s} : ${A.get(s)} et ${t}`)
    }
  }
})

test('une sortie de gare ne se rattache pas au quai qui passe dessous', () => {
  // un quai sous terre à 1 m, un trottoir à 5 m
  const g = { x: Float32Array.of(0, 100, 0, 100), y: Float32Array.of(0, 0, 6, 6), feu: new Uint8Array(4), ...relier(4, [0, 1, 80, 2, 2, 3, 80, 0]) }
  assert.deepEqual(new Marcheur(g).accrocher(50, 1).map(d => d.n), [2, 3])
})

test('de la place de l’Opéra, la gare d’Auber est à moins de 5 minutes', async () => {
  const { reseau: R } = periode(lieux()), auber = new Set([...R.meta.noms.keys()].filter(s => R.meta.noms[s] === 'Auber'))
  assert.ok(auber.size)
  assert.ok((await ruesAutour(48.8708, 2.3316, 1800, reseau)).acces(auber) < 300)
})
