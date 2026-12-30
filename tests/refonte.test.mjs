import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cle, ecrire, lire, neuve } from '../public/src/lien.mjs'
import { cartes } from '../public/src/classement.mjs'
import { echelle, entiers, morceaux } from '../public/src/trace.mjs'

test('un ancien lien complet se relit et se réécrit à l’identique', () => {
  const ancien = 'a=48.8919%2C2.2385%2CLa+D%C3%A9fense&b=48.8443%2C2.3743%2CGare+de+Lyon%2C+Paris&s=60&loc=meuble&aj=-4&l=3600&ta=60&tb=125&h=30600&r=66600&d=souvent&velo=a&v=1234&va=12&sb=3.5&n=45&ici=48.85%2C2.35%2C12+Rue+du+Midi&prix=1300&m2=45&etat=vue'
  const E = lire(ancien)
  assert.deepEqual([E.a.nom, E.b.nom, E.surface, E.budget, E.maxB, E.heure, E.soir, E.i, E.annonces.length, E.valeurs.a.minute], ['La Défense', 'Gare de Lyon, Paris', 60, 3600, 125, 30600, 66600, 1234, 1, 12])
  assert.deepEqual(lire(ecrire(E)), E)
  assert.deepEqual(Object.fromEntries([...new URLSearchParams(ecrire(E))].filter(([c]) => c !== 'n')), Object.fromEntries([...new URLSearchParams(ancien)].filter(([c]) => c !== 'n')))
})
test('un lien abîmé garde ce qui se lit', () => {
  const E = lire('a=52.5,13.4,Berlin&b=48.8,2.3&s=47&l=abc&h=33000&v=x&tri=zzz&e=zzz')
  assert.deepEqual([E.a, E.refus, E.b.nom, E.surface, E.budget, E.heure, E.i, E.tri, E.ecran], [null, ['a'], '48.8, 2.3', 45, 3000, 32400, null, 'equilibre', null])
})
test('la clé du calcul ignore ce qui ne change que l’affichage', () => {
  const E = { ...neuve(), a: { la: 48.8, lo: 2.3, nom: 'x' }, b: { la: 48.9, lo: 2.2, nom: 'y' } }
  assert.equal(cle(E), cle({ ...E, tri: 'pres', i: 3, ecran: 'budget' })); assert.notEqual(cle(E), cle({ ...E, budget: 1600 }))
})

const P = [{ i: 1, code: 'x', a: 40, b: 50, loyer: 800 }, { i: 2, code: 'x', a: 30, b: 35, loyer: 850 }, { i: 3, code: 'y', a: 30, b: 45, loyer: 830 }, { i: 4, code: 'z', a: 10, b: 20, loyer: 1500 }]
test('liste : une carte par commune, le meilleur lieu selon le tri', () => {
  assert.deepEqual(cartes(P, 'moins').map(p => p.i), [1, 3, 4])
  assert.deepEqual(cartes(P, 'equilibre').map(p => p.i), [2, 3, 4]) // 1 500, 1 580, 1 800
  assert.deepEqual(cartes(P, 'pres').map(p => p.i), [4, 2, 3])
})
test('étiquettes : vraies de tous les lieux, une par carte au plus', () => {
  assert.deepEqual(cartes(P, 'moins').map(p => p.mot), ['Le moins cher', null, 'Le plus près'])
  assert.deepEqual(cartes(P, 'equilibre').map(p => p.mot), ['Le plus équilibré', null, 'Le plus près']) // y n'est pas le moins cher : x l'est, à 800 €
  assert.deepEqual(cartes([P[0]], 'pres').map(p => p.mot), ['Le plus près'])
})

test('tracé : les morceaux font toujours la durée annoncée', () => {
  const t = (depart, minutes, ...E) => ({ depart, minutes, etapes: E.map(([dep, arr]) => ({ ligne: 'A', type: 2, dep, arr })) })
  for (const x of [t(28900, 59, [29010, 30660], [30900, 31080], [31300, 31889]), t(30000, 12), t(30000, 20, [30100, 31230])]) {
    const M = morceaux(x), n = entiers(M, x.minutes)
    assert.ok(Math.abs(M.reduce((s, y) => s + y.m, 0) - x.minutes) < 1e-9); assert.ok(M.every(y => y.m >= 0))
    assert.equal(n.reduce((s, y) => s + y, 0), x.minutes)
  }
  assert.deepEqual([echelle([20, 60]), echelle([61]), echelle([])], [60, 75, 60])
})
