import { test } from 'node:test'
import assert from 'node:assert/strict'
import { chercherGares, proche, trier } from '../public/src/adresse.mjs'

test('résultats d’adresse : ni lieu sans rapport avec le texte, ni doublon d’une gare', () => {
  const lieu = (nom, la, lo) => ({ nom, la, lo, genre: 'lieu' }), rue = { nom: 'Rue de la Gare, 77167 Bagneaux-sur-Loing', la: 48.23, lo: 2.7, genre: 'adresse' }
  const pont = lieu('Pont, 78280 Guyancourt', 48.76, 2.09), ville = lieu('Guyancourt, 78280', 48.77, 2.07)
  assert.deepEqual(trier([pont, ville], [], 'Guyancourt technocentre'), [ville])
  const gare = lieu('Gare de Lyon, 75012 Paris', 48.8442, 2.3747), autre = lieu('Gare de Lyon, 75012 Paris', 48.8457, 2.373)
  assert.deepEqual(trier([gare, autre, rue], [], 'gare de lyon'), [gare, rue])
  assert.deepEqual(trier([gare, autre, rue], [{ nom: 'Gare de Lyon', la: 48.845, lo: 2.374 }], 'gare de lyon'), [rue])
})

test('un à-peu-près n’est pas choisi d’office', () => {
  assert.ok(!proche('Villa Marcelle, 94100 Saint-Maur-des-Fossés', 'Marseille') && !proche('Allée de Chartres, 93190 Livry-Gargan', 'Chartres gare'))
  assert.ok(proche('10 Rue de Rivoli, 75004 Paris', '10 rue de rivoli par') && proche('Avenue de l’Opéra, 75001 Paris', 'av opera'))
})

test('« gare de Saint-Denis » trouve la gare de train avant l’arrêt de tram', () => {
  const g = (nom, ...lignes) => ({ nom, lignes }), tram = g('Gare de Saint-Denis', ['T1', 0]), train = g('Saint-Denis', ['D', 2], ['H', 2]), lyon = g('Gare de Lyon', ['A', 2], ['1', 1])
  assert.deepEqual(chercherGares([tram, lyon, train], 'gare de saint-denis'), [train, tram])
  assert.deepEqual(chercherGares([tram, lyon, train], 'gare de lyon'), [lyon])
  assert.deepEqual(chercherGares([tram, lyon, train], 'lyon'), [lyon])
})
