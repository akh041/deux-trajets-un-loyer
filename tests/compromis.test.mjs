// Front de Pareto, propositions et prix de la minute, comparés à la force brute sur de petits cas puis sur les vraies données.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { lire } from '../public/src/reseau.mjs'
import { lireLieux, lireAcces } from '../public/src/lieux.mjs'
import { lirePortes } from '../public/src/rues.mjs'
import { Recherche } from '../public/src/recherche.mjs'
import { GOUTS, PAS_LOYER, choisir, cout, front, loyer, prixMinute } from '../public/src/compromis.mjs'

const brut = f => readFileSync(new URL('../public/donnees/' + f, import.meta.url))
const ouvrir = f => { const b = gunzipSync(brut(f)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length) }
let graine = 20270112
const hasard = n => { graine = Math.imul(graine ^ graine >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0; return (graine >>> 0) % n }

/** Triplets non dominés, chaque lieu comparé à tous les autres. */
const naif = (a, b, l, I) => new Set(I.filter(i => !I.some(j => a[j] <= a[i] && b[j] <= b[i] && l[j] <= l[i] && (a[j] < a[i] || b[j] < b[i] || l[j] < l[i]))))
const lieuxDe = F => new Set(F.flatMap(p => p.egaux))

test('front : 0 écart avec la force brute sur 2 000 petits cas, valeurs égales comprises', () => {
  for (let k = 0; k < 2000; k++) {
    const n = 1 + hasard(60), m = 2 + hasard(20), t = () => Array.from({ length: n }, () => hasard(m)), a = t(), b = t(), l = t(), I = [...a.keys()]
    assert.deepEqual(lieuxDe(front(a, b, l, t(), I)), naif(a, b, l, I))
  }
})

test('exemple calculé à la main', () => {
  //          0    1    2    3    4 (battu par 1)  5 (égal à 1, plus de locataires)
  const a = [60, 30, 30, 10, 35, 30], b = [60, 40, 20, 50, 40, 40], l = [600, 800, 1000, 1200, 800, 800]
  const F = front(a, b, l, [1, 1, 1, 1, 1, 9], [0, 1, 2, 3, 4, 5])
  assert.deepEqual(F.map(p => [p.i, p.egaux]), [[0, [0]], [5, [5, 1]], [2, [2]], [3, [3]]])
  const prix = (k, qui) => { const r = prixMinute(F, F[k], qui); return r && [r.prix, r.minutes, r.euros, r.vers.i] }
  assert.deepEqual(prix(0, 'a'), [200 / 30, 30, 200, 5]) // 30 min pour 200 €, contre 50 min pour 600 €
  assert.deepEqual(prix(0, 'b'), [10, 40, 400, 2]) // même prix que 200 € pour 20 min : le plus grand gain l'emporte
  assert.equal(prix(1, 'a'), null) // gagner 20 min coûterait 10 min à l'autre
  assert.deepEqual(prix(1, 'total'), [10, 20, 200, 2])
  assert.equal(prix(3, 'total'), null)
})

test('loyer : passe par les deux estimations de l’ANIL et croît avec la surface', () => {
  const L = lireLieux(ouvrir('lieux.bin.gz'))
  for (const c of L.communes) {
    assert.ok(Math.abs(loyer(c, 37).m2 - c.petit.m2) < 1e-9 && Math.abs(loyer(c, 72).m2 - c.grand.m2) < 1e-9)
    for (let s = 20, avant = 0; s <= 100; s++) { const x = loyer(c, s); assert.ok(x.mois > avant && x.bas < x.mois && x.mois < x.haut, `${c.nom} ${s}`); avant = x.mois }
  }
})

test('sur les vraies données : front exact, propositions non dominées, perte annoncée juste', async t => {
  const R = new Recherche({
    reseau: lire(ouvrir('reseau.bin.gz'), new Uint16Array(ouvrir('marche.bin.gz'))), lieux: lireLieux(ouvrir('lieux.bin.gz')), acces: lireAcces(ouvrir('acces.bin.gz')),
    rues: { index: JSON.parse(brut('rues/index.json')), portes: lirePortes(ouvrir('portes.bin.gz')), ouvrir: async n => ouvrir(`rues/${n}.bin.gz`) }
  })
  const adresses = [[48.8919, 2.2385], [48.8433, 2.5837], [48.7105, 2.1657], [48.8713, 2.3325], [49.0036, 2.5709]].map(([la, lo]) => ({ la, lo }))
  const T = await Promise.all(adresses.map(p => R.trajets(p, 9 * 3600)))
  for (const [x, y, surface, plafonds] of [[0, 1, 45, {}], [2, 3, 60, { maxA: 60, maxB: 50 }], [3, 0, 30, { budget: 900 }], [4, 2, 70, {}]]) {
    const { mois } = R.loyers(surface), r = R.comparer(T[x], T[y], mois, plafonds), { maxA = 1e9, maxB = 1e9, budget = 1e9 } = plafonds
    const I = R.louables.filter(i => T[x][i] < 1e9 && T[y][i] < 1e9), vrai = naif(T[x], T[y], mois, I)
    // un plafond retire des lieux mais ne fait entrer personne dans le front
    assert.deepEqual(lieuxDe(r.front), new Set([...vrai].filter(i => T[x][i] <= maxA && T[y][i] <= maxB && mois[i] <= budget)))
    assert.ok(r.propositions.length > 3 && r.propositions.length <= 15)
    for (const p of r.propositions) {
      assert.ok(vrai.has(p.i))
      for (const m of [p.minuteA, p.minuteB]) if (m) assert.ok(m.prix > 0 && m.vers.l > p.l)
    }
    // les étiquettes de la page (« le moins cher », etc.) valent pour tous les lieux possibles, pas seulement pour les propositions
    const permis = I.filter(i => T[x][i] <= maxA && T[y][i] <= maxB && mois[i] <= budget), P = r.propositions
    for (const [nom, f, g] of [['loyer', i => mois[i], p => p.l], ['total', i => T[x][i] + T[y][i], p => p.a + p.b], ['plus long', i => Math.max(T[x][i], T[y][i]), p => Math.max(p.a, p.b)]])
      assert.equal(Math.min(...P.map(g)), permis.reduce((m, i) => Math.min(m, f(i)), Infinity), nom)
    const perte = Math.max(...GOUTS.map(g => Math.min(...r.propositions.map(p => cout(p, g))) - Math.min(...r.front.map(p => cout(p, g)))))
    assert.ok(Math.abs(perte - r.regret) < 1e-9 && perte <= PAS_LOYER)
    t.diagnostic(`${r.possibles} lieux, front de ${r.front.length}, ${r.propositions.length} propositions, perte ${perte.toFixed(1)} €/mois au plus`)
  }
})

test('aucun lieu possible : rien, sans erreur', () => assert.deepEqual(choisir(front([], [], [], [], []), () => 0), { choix: [], regret: 0 }))
