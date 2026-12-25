import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { Marcheur, relier } from '../public/src/marche.mjs'
import { assembler, lirePortes, ruesAutour } from '../public/src/rues.mjs'
import { decouper } from '../outils/rues.mjs'

const lire = f => readFileSync(new URL('../public/donnees/' + f, import.meta.url))
const degonfler = z => { const b = gunzipSync(z); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) }
const reseau = { index: JSON.parse(lire('rues/index.json')), portes: lirePortes(degonfler(lire('portes.bin.gz'))), ouvrir: async n => degonfler(lire(`rues/${n}.bin.gz`)) }

test('temps de marche calculé à la main : rue, virage, feu, escalier', () => {
  // 100 m vers l'est, angle droit au feu, puis 20 m d'escalier vers le nord
  const g = { x: Float32Array.of(0, 100, 100), y: Float32Array.of(0, 0, 20), feu: Uint8Array.of(0, 1, 0), ...relier(3, [0, 1, 80, 0, 1, 2, 20 / 1.25 * 3, 0]) }
  const M = new Marcheur(g)
  M.explorer([{ n: 0, t: 0, p: 0 }], 1000)
  assert.ok(Math.abs(M.cout[2] - (80 + 3.6 + 15 + 48)) < .01, String(M.cout[2]))
})

test('découper puis assembler rend les mêmes rues, de part et d’autre des limites de tuiles', () => {
  // quadrillage de 30 x 30 carrefours tous les 50 m, un escalier sur 7, une voie privée sur 11, à cheval sur 4 tuiles
  const X = [], Y = [], E = [], n = 30
  for (let i = 0; i < n * n; i++) { X.push((i % n) * 250 - 3700 + i % 3); Y.push(Math.floor(i / n) * 250 - 3700 + i % 5) }
  for (let i = 0; i < n * n; i++) { if (i % n < n - 1) E.push(i, i + 1, i % 7 ? 0 : 1); if (i < n * (n - 1)) E.push(i, i + n, i % 11 ? 0 : 2) }
  const s = { X, Y, E, feu: X.map((_, i) => i % 13 ? 0 : 1), quantum: .2 }, tuiles = decouper(s, 1000)
  assert.equal(tuiles.size, 4)
  const g = assembler([...tuiles].map(([nom, t]) => [nom, degonfler(t.gz)]))
  assert.equal(g.x.length, n * n)
  const cle = (x, y, f) => [Math.round(x * 5), Math.round(y * 5), f].join(), arc = (a, b, p, t) => [a, b].sort().join('|') + '|' + p + '|' + t.toFixed(2)
  const lus = [], voulus = []
  for (let a = 0; a < n * n; a++) for (let j = g.tete[a]; j < g.tete[a + 1]; j++) if (a < g.vers[j]) lus.push(arc(cle(g.x[a], g.y[a], g.feu[a]), cle(g.x[g.vers[j]], g.y[g.vers[j]], g.feu[g.vers[j]]), g.prive[j], g.t[j]))
  for (let i = 0; i < E.length; i += 3) { const [a, b, ty] = E.slice(i, i + 3); voulus.push(arc(cle(X[a] / 5, Y[a] / 5, s.feu[a]), cle(X[b] / 5, Y[b] / 5, s.feu[b]), ty >> 1, Math.hypot(X[a] - X[b], Y[a] - Y[b]) / 5 / 1.25 * (ty & 1 ? 3 : 1))) }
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
