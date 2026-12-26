import { test } from 'node:test'
import assert from 'node:assert/strict'
import { arbitrer, departager } from '../public/src/compromis.mjs'

let graine = 11
const tirer = n => (graine = graine * 48271 % 2147483647) % n
// peu de valeurs différentes, pour que les égalités soient fréquentes
const liste = () => Array.from({ length: 1 + tirer(12) }, () => ({ a: 10 + tirer(12), b: 10 + tirer(12), l: 600 + 10 * tirer(20), m2: 30 + 5 * tirer(4) }))
// une fois sur deux des valeurs rondes, qui font des égalités
const avis = () => { const rond = tirer(2); return { minute: tirer(8) ? rond ? 5 * tirer(5) : tirer(300) / 10 : null, m2: tirer(3) ? rond ? tirer(5) : tirer(200) / 10 : null } }
const pire = (p, q) => q.a <= p.a && q.b <= p.b && q.l <= p.l && q.m2 >= p.m2 && (q.a < p.a || q.b < p.b || q.l < p.l || q.m2 > p.m2)

test('le choix de A, de B et des deux est celui d’un examen de tous les logements, en nombres entiers', () => {
  let desaccords = 0, egalites = 0, tiers = 0, sans = 0
  for (let cas = 0; cas < 8000; cas++) {
    const L = liste(), V = { a: avis(), b: avis() }, R = departager(L, V)
    // vingtièmes d'euro : tout est entier, donc les comparaisons sont exactes
    const cout = { a: p => 10 * p.l + Math.round(20 * V.a.minute) * p.a - Math.round(20 * (V.a.m2 ?? 0)) * p.m2, b: p => 10 * p.l + Math.round(20 * V.b.minute) * p.b - Math.round(20 * (V.b.m2 ?? 0)) * p.m2 }
    cout.commun = p => 20 * p.l + Math.round(20 * V.a.minute) * p.a + Math.round(20 * V.b.minute) * p.b - Math.round(20 * (V.a.m2 ?? 0) + 20 * (V.b.m2 ?? 0)) * p.m2
    const dit = { a: V.a.minute !== null, b: V.b.minute !== null }; dit.commun = dit.a && dit.b
    for (const vue of ['a', 'b', 'commun']) {
      if (!dit[vue]) { assert.equal(R[vue], null); sans++; continue }
      const C = L.map(cout[vue]), min = Math.min(...C), { choix, suivant, ecarts } = R[vue]
      assert.equal(C[choix], min, JSON.stringify({ L, V, vue }))
      assert.ok(!L.some(q => pire(L[choix], q)), 'jamais un logement qu’un autre bat')
      C.forEach((c, i) => assert.ok(Math.abs(ecarts[i] - (c - min) / 20) < 1e-6))
      if (L.length < 2) assert.equal(suivant, null)
      else { assert.notEqual(suivant, choix); assert.equal(C[suivant], Math.min(...C.filter((_, i) => i !== choix))) }
      if (C.filter(c => c === min).length > 1) egalites++
    }
    if (!dit.commun) continue
    const { a, b, commun } = R, z = commun.choix
    // un logement en tête pour les deux est le choix commun ; sinon, ce que chacun perd au choix commun ne dépasse pas ce qu'ils perdraient ailleurs
    if (L.some((_, i) => a.ecarts[i] < 1e-6 && b.ecarts[i] < 1e-6)) assert.ok(a.choix === z && b.choix === z)
    else { desaccords++; if (z !== a.choix && z !== b.choix) tiers++ }
    L.forEach((_, i) => assert.ok(a.ecarts[z] + b.ecarts[z] <= a.ecarts[i] + b.ecarts[i] + 1e-6))
  }
  console.log({ desaccords, egalites, tiers, sans })
  assert.ok(desaccords > 1000 && egalites > 300 && tiers > 100 && sans > 500)
})

test('même valeur de la minute pour les deux, surface non comptée : même réponse que le tableau', () => {
  for (let cas = 0; cas < 2000; cas++) {
    const L = liste(), v = .05 + tirer(400) / 10, T = arbitrer(L), { choix } = departager(L, { a: { minute: v, m2: null }, b: { minute: v, m2: null } }).commun
    assert.ok(T[choix].de !== null && T[choix].de <= v + 1e-9 && v <= T[choix].a + 1e-9, JSON.stringify({ L, v }))
  }
})
