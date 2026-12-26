// Durée habituelle et mauvaise : la plage d'une heure, comparée à treize recherches complètes et indépendantes.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { recherche } from '../outils/publie.mjs'
import { resumer } from '../public/src/trajets.mjs'

const R = recherche()

test('résumé d’une plage : médiane et neuvième décile', () => {
  assert.deepEqual(resumer([13, 1, 12, 2, 11, 3, 10, 4, 9, 5, 8, 6, 7]), { souvent: 7, parfois: 12 })
  assert.deepEqual(resumer([5, Infinity, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5]), { souvent: 5, parfois: 5 })
  assert.deepEqual(resumer([5, Infinity, 5, Infinity, 5]), { souvent: 5, parfois: Infinity })
})

test('durées selon l’heure : égales à une recherche complète à chaque heure, matin et soir', async t => {
  const recherche = { a: { la: 48.8919, lo: 2.2385 }, b: { la: 48.7247, lo: 2.2590 }, heure: 28800, retour: 70200 }
  const lieux = R.louables.filter((_, k) => k % 97 === 0), H = new Map()
  for (const i of lieux) H.set(i, await R.horaires(recherche, R.lieu(i), R.soir.lieu(i)))
  let vus = 0, change = 0
  for (const q of ['a', 'b']) for (const [n, T, h0] of [[0, R, 28800 - 3600], [1, R.soir, 70200]]) for (let k = 0; k < 13; k++) {
    const attendu = await T.trajets(recherche[q], h0 + 300 * k)
    for (const i of lieux) { const x = H.get(i)[q][n]; assert.equal(x.heures[k], h0 + 300 * k); assert.equal(x.valeurs[k], attendu[i], `${q} ${n} lieu ${i}, heure ${k}`); vus++ }
  }
  for (const h of H.values()) if (h.a[0].parfois > h.a[0].souvent) change++
  assert.ok(change > lieux.length / 2, 'la durée dépend de l’heure')
  t.diagnostic(`${vus} durées comparées, ${lieux.length} lieux`)
  const seul = await R.horaires({ ...recherche, retour: null }, R.lieu(lieux[0]), null)
  assert.equal(seul.a.length, 1); assert.deepEqual(seul.a[0], H.get(lieux[0]).a[0])
})
