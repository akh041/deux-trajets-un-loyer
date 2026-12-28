import { test } from 'node:test'
import assert from 'node:assert/strict'
import { recherche } from '../outils/publie.mjs'
import { MOIS, offres } from '../public/src/compromis.mjs'

const R = recherche(false), { communes, commune } = R.lieux
const roissy = { la: 49.0040, lo: 2.5710 }, cergy = { la: 49.0360, lo: 2.0780 }, bat = (q, p) => q.a <= p.a && q.b <= p.b && q.l <= p.l && (q.a < p.a || q.b < p.b || q.l < p.l)

test('rareté : la taille cherchée choisit le nombre d’annonces, moins d’une par mois est rare', () => {
  const c = { petit: { annonces: MOIS }, grand: { annonces: MOIS - 1 } }
  assert.deepEqual(offres(c, 45), { annonces: MOIS, parMois: 1, rare: false })
  assert.equal(offres(c, 60).rare, true)
})

test('un lieu où presque rien ne se loue ne bat aucun autre lieu, et passe à part', async () => {
  const A = await R.trajets(roissy, 32400), B = await R.trajets(cergy, 32400), { detail, mois, rares } = R.loyers(70), limites = { maxA: 90, maxB: 90, budget: 1500 }
  const avant = R.comparer(A, B, mois, limites), r = R.comparer(A, B, mois, limites, undefined, rares), rare = i => communes[commune[i]].grand.annonces < MOIS, P = i => ({ a: A[i], b: B[i], l: mois[i] })
  assert.ok(avant.front.some(p => rare(p.i)), 'cas choisi pour cela')
  assert.ok(!r.lieux.some(rare) && !r.propositions.some(p => rare(p.i)))
  assert.equal(r.lieux.length + r.ecartes, avant.lieux.length)
  // front et lieux à part : examen de tous les lieux deux à deux
  const courants = avant.lieux.filter(i => !rare(i)), peu = avant.lieux.filter(rare), valeurs = L => [...new Set(L.map(p => `${p.a} ${p.b} ${p.l}`))].sort()
  assert.deepEqual(valeurs(r.front), valeurs(courants.map(P).filter(p => !courants.some(j => bat(P(j), p)))))
  assert.deepEqual(valeurs(r.aussi), valeurs(peu.map(P).filter(p => !avant.lieux.some(j => bat(P(j), p)))))
  assert.ok(r.aussi.length > 0)
  // la même recherche à une autre surface garde la règle
  const cas = R.aSurface({ a: roissy, b: cergy, A, B, detail, mois, limites, pire: { a: A, b: B }, surface: 70, location: 'tous' }, 30)
  assert.ok(!cas.lieux.some(i => communes[commune[i]].petit.annonces < MOIS))
})

test('s’il n’y a que des lieux rares, ils sont montrés ; débloquer mène d’abord aux autres', async () => {
  const A = await R.trajets(roissy, 32400), B = await R.trajets(cergy, 32400), { mois, rares } = R.loyers(70), i = R.louables.find(i => rares[i] && A[i] < 120 && B[i] < 120)
  const tous = Uint8Array.from(rares, () => 1), r = R.comparer(A, B, mois, { maxA: A[i], maxB: B[i], budget: mois[i] }, undefined, tous)
  assert.ok(r.possibles > 0 && r.ecartes === 0 && r.aussi.length === 0)
  const serre = { maxA: 90, maxB: 90, budget: 700 }, d = R.debloquer(A, B, mois, serre, rares)
  assert.ok(R.louables.some(i => !rares[i] && mois[i] === d.budget && A[i] <= 90 && B[i] <= 90))
  assert.ok(R.debloquer(A, B, mois, serre, tous).ensemble, 'faute de mieux, un lieu rare')
})
