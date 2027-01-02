import { test } from 'node:test'
import assert from 'node:assert/strict'
import { recherche } from '../outils/publie.mjs'

const R = recherche(false), H = 32400, { communes, commune } = R.lieux
const LIEUX = { defense: [48.8919, 2.2385], champs: [48.8433, 2.5837], lyon: [48.8443, 2.3743], saclay: [48.7136, 2.2036], roissy: [49.0097, 2.5479], dourdan: [48.5325, 2.0118] }
const T = {}; for (const [nom, [la, lo]] of Object.entries(LIEUX)) T[nom] = await R.trajets({ la, lo }, H)
const rien = T.defense.map(() => 0)
/** Communes où un lieu convient, comptées par la recherche elle-même. */
const compter = (a, b, surface, limites) => { const { mois, rares } = R.loyers(surface); return new Set(R.comparer(a, b, mois, limites, { a, b }, rares).lieux.map(i => communes[commune[i]].code)).size }

test('dans une impasse, chaque issue proposée ouvre exactement le nombre d’endroits annoncé', async t => {
  const cas = [['defense', 'champs', 45, 30, 25, 800], ['defense', 'lyon', 45, 60, 60, 600], ['saclay', 'roissy', 45, 45, 45, 1200], ['saclay', 'roissy', 65, 60, Infinity, 700], ['defense', null, 30, 15, Infinity, 500], ['lyon', null, 20, 20, Infinity, 450], ['dourdan', 'roissy', 80, 30, 30, 500], ['defense', 'lyon', 100, Infinity, Infinity, 400], ['champs', 'roissy', 45, 20, 20, Infinity]]
  let uniques = 0
  for (const [x, y, surface, maxA, maxB, budget] of cas) {
    const a = T[x], b = y ? T[y] : rien, limites = { maxA, maxB, budget }, nom = [x, y, surface, maxA, maxB, budget].join()
    assert.equal(compter(a, b, surface, limites), 0, `${nom} devait être une impasse`)
    const debut = performance.now(), L = await R.issues({ a, b }, surface, 'tous', 1, limites), ms = performance.now() - debut
    assert.ok(L.length, nom); if (L.length < 2) uniques++
    for (const { n, change, minutes, euros, metres } of L) {
      assert.ok(n > 0); assert.equal(compter(a, b, change.surface ?? surface, { ...limites, ...change }), n, nom + JSON.stringify(change))
      assert.equal(change.maxB === undefined, !minutes || maxB === Infinity); assert.ok(minutes || euros || metres)
      for (const [c, sans] of [['maxA', 125], ['maxB', 125], ['budget', 3000]]) assert.notEqual(change[c], sans, 'cette valeur voudrait dire « sans limite »')
    }
    t.diagnostic(`${nom} : ${L.map(x => `${x.minutes} min ${x.euros} € ${x.metres} m² → ${x.n}`).join(' | ')} (${ms.toFixed(0)} ms)`)
  }
  assert.ok(uniques <= 1, `${uniques} impasses à une seule issue`)
})

test('une commune écartée ne compte pas dans les issues', async () => {
  const pire = { a: T.defense, b: T.champs }, limites = { maxA: 30, maxB: 25, budget: 800 }, compte = async sauf => (await R.issues(pire, 45, 'tous', 1, { ...limites, sauf }))[0]
  const { change } = await compte([]), ouverts = new Set(R.comparer(T.defense, T.champs, R.loyers(45).mois, { ...limites, ...change }).lieux.map(i => communes[commune[i]].code))
  const L = await R.issues(pire, 45, 'tous', 1, { ...limites, sauf: [...ouverts] }); assert.ok(!L.some(x => JSON.stringify(x.change) === JSON.stringify(change)))
})

test('presque rien : sous cinq endroits, chaque issue en ouvre davantage, comme annoncé', async t => {
  const velizy = await R.trajets({ la: 48.78491, lo: 2.21999 }, H), limites = { maxA: 60, maxB: Infinity, budget: 750 }, n = compter(velizy, rien, 30, limites); assert.ok(n > 0 && n < 5, `${n}`)
  const L = await R.issues({ a: velizy, b: rien }, 30, 'tous', 1, limites, n); assert.ok(L.some(x => x.metres))
  for (const { n: m, change } of L) { assert.ok(m > n); assert.equal(compter(velizy, rien, change.surface ?? 30, { ...limites, ...change }), m) }
  t.diagnostic(`${n} endroits, puis ${L.map(x => `${x.minutes} min ${x.euros} € ${x.metres} m² → ${x.n}`).join(' | ')}`)
})
