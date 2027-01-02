import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cle, ecrire, lire, neuve } from '../public/src/lien.mjs'
import { cartes } from '../public/src/classement.mjs'
import { choix } from '../public/src/lieu.mjs'
import { echelle, entiers, morceaux, pas } from '../public/src/trace.mjs'

test('un ancien lien complet s’ouvre ; seuls les réglages abandonnés en sortent', () => {
  const ancien = 'a=48.8919%2C2.2385%2CLa+D%C3%A9fense&b=48.8443%2C2.3743%2CGare+de+Lyon%2C+Paris&s=60&loc=meuble&aj=-4&l=3600&ta=60&tb=125&h=30600&r=66600&d=souvent&velo=a&v=1234&va=12&sb=3.5&n=45&ici=48.85%2C2.35%2C12+Rue+du+Midi&prix=1300&m2=45&etat=vue'
  const E = lire(ancien)
  assert.deepEqual([E.a.nom, E.b.nom, E.surface, E.budget, E.maxB, E.heure, E.soir, E.i, E.annonces.length], ['La Défense', 'Gare de Lyon, Paris', 60, 3600, 125, 30600, 66600, 1234, 1])
  assert.deepEqual(lire(ecrire(E)), E)
  const sans = (t, L) => Object.fromEntries([...new URLSearchParams(t)].filter(([c]) => !L.includes(c)))
  assert.deepEqual(sans(ecrire(E), ['n']), sans(ancien, ['n', 'aj', 'd', 'velo', 'va', 'sb']))
})
test('un lien abîmé garde ce qui se lit', () => {
  const E = lire('a=52.5,13.4,Berlin&b=48.8,2.3&s=47&l=abc&h=33000&v=x&tri=zzz&e=zzz')
  assert.deepEqual([E.a, E.refus, E.b.nom, E.surface, E.budget, E.heure, E.i, E.tri, E.ecran], [null, ['a'], 'Point sur la carte', 45, 3000, 32400, null, 'equilibre', null])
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
  assert.deepEqual(cartes(P, 'equilibre').map(p => p.mot), ['Loyer et trajets au mieux', null, 'Le plus près']) // y n'est pas le moins cher : x l'est, à 800 €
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

const somme = L => L.reduce((s, x) => s + (x.change ?? 0) + (x.minutes ?? 0) + (x.pied ?? 0) + (x.avance ?? 0), 0)
test('étapes d’un trajet : leur somme est la durée annoncée, un changement sur place tient dans sa gare', () => {
  const t = { depart: 0, arrivee: 1980, minutes: 36, marches: [240, 300], etapes: [{ ligne: 'B', type: 2, de: 'X', a: 'Y', dep: 270, arr: 900 }, { ligne: 'A', type: 2, de: 'Y', a: 'Z', dep: 1080, arr: 1500 }] }, L = pas(t)
  assert.deepEqual(L.map(x => x.nom), ['Chez vous', 'X', 'Y', 'Z', 'Au travail']); assert.equal(somme(L), 36)
  assert.equal(L[2].change, 3); assert.equal(L[3].pied, 5); assert.equal(L[3].avance, 6)
})
test('étapes : une marche entre deux gares différentes est une étape, un trajet à pied aussi', () => {
  const t = { depart: 0, minutes: 30, marches: [120, 120], etapes: [{ ligne: '1', type: 1, de: 'X', a: 'Y', dep: 120, arr: 600 }, { ligne: '2', type: 1, de: 'W', a: 'Z', dep: 1000, arr: 1600 }] }, L = pas(t)
  assert.deepEqual(L.map(x => x.nom), ['Chez vous', 'X', 'Y', 'W', 'Z', 'Au travail']); assert.equal(somme(L), 30); assert.ok(L[2].pied > 0)
  const pied = pas({ depart: 0, minutes: 12, marches: [720, 0], etapes: [] }); assert.deepEqual(pied.map(x => x.nom), ['Chez vous', 'Au travail']); assert.equal(somme(pied), 12)
})
test('le choix de logements se dit en mots, à la bonne cadence', () => {
  const o = { surface: 45, location: 'tous', budget: 1300, commune: 'Pussay' }, dire = (v, c = {}) => choix(v, { ...o, ...c }).map(s => s.replaceAll('\u00a0', ' ').replaceAll('\u202f', ' '))
  assert.deepEqual(dire(.4), ['Très peu de choix', 'Moins d’un logement de 45 m² ou plus se libère chaque mois à votre prix.'])
  assert.deepEqual(dire(13, { location: 'meuble', commune: 'Paris 12e' }), ['Du choix', 'Environ 13 logements meublés de 45 m² ou plus se libèrent chaque mois à votre prix dans tout l’arrondissement.'])
  assert.deepEqual(dire(60, { budget: Infinity }), ['Beaucoup de choix', 'Environ 60 logements de 45 m² ou plus se libèrent chaque mois.'])
})
