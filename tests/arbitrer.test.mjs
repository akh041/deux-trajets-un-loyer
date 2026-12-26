import { test } from 'node:test'
import assert from 'node:assert/strict'
import { arbitrer } from '../public/src/compromis.mjs'

test('l’annonce désignée pour chaque valeur de la minute est celle d’un examen de toutes les valeurs', () => {
  let graine = 7
  const tirer = n => (graine = graine * 48271 % 2147483647) % n
  let battus = 0, tetes = 0, jamais = 0
  for (let cas = 0; cas < 3000; cas++) {
    // peu de valeurs différentes, pour que les égalités et les alignements soient fréquents
    const L = Array.from({ length: 1 + tirer(12) }, () => ({ a: 10 + tirer(12), b: 10 + tirer(12), l: 600 + 10 * tirer(20), m2: 30 + 5 * tirer(3) })), V = arbitrer(L)
    const t = L.map(p => p.a + p.b), pire = (p, q) => q.a <= p.a && q.b <= p.b && q.l <= p.l && q.m2 >= p.m2 && JSON.stringify(q) !== JSON.stringify(p)
    // les gagnants ne changent qu'aux croisements : il suffit d'essayer un point entre deux croisements voisins
    const bornes = [0, ...L.flatMap((p, i) => L.map((q, j) => (p.l - q.l) / (t[j] - t[i]))).filter(v => v > 0 && Number.isFinite(v)), 1e6].sort((x, y) => x - y).filter((v, k, T) => !k || v - T[k - 1] > 1e-9)
    const enTete = L.map(() => 0)
    for (let k = 1; k < bornes.length; k++) {
      const v = (bornes[k - 1] + bornes[k]) / 2, cout = L.map((p, i) => p.l + v * t[i]), min = Math.min(...cout)
      L.forEach((p, i) => {
        const gagne = cout[i] - min < 1e-6 * (1 + v) / 1e3 && V[i].battu === null
        if (gagne) enTete[i]++
        assert.equal(V[i].de !== null && V[i].de < v && v < V[i].a, gagne, JSON.stringify({ L, V, v, i }))
      })
    }
    L.forEach((p, i) => {
      assert.equal(V[i].battu !== null, L.some(q => pire(p, q)))
      if (V[i].battu !== null) { battus++; assert.ok(pire(p, L[V[i].battu])); assert.equal(V[V[i].battu].battu, null, 'le rival cité n’est pas battu lui-même') }
      else enTete[i] ? tetes++ : jamais++
    })
  }
  console.log({ battus, tetes, jamais })
  assert.ok(battus > 1000 && tetes > 1000 && jamais > 300)
})

test('deux annonces : le seuil est le supplément de loyer par minute gagnée', () => {
  assert.deepEqual(arbitrer([{ a: 40, b: 30, l: 1000, m2: 45 }, { a: 30, b: 30, l: 1150, m2: 45 }]), [{ battu: null, de: 0, a: 15 }, { battu: null, de: 15, a: Infinity }])
})
