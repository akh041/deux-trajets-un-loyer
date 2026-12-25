import { test } from 'node:test'
import assert from 'node:assert/strict'
import { trier } from '../public/src/adresse.mjs'

test('résultats d’adresse : ni lieu sans rapport avec le texte, ni doublon d’une gare', () => {
  const lieu = (nom, la, lo) => ({ nom, la, lo, genre: 'lieu' }), rue = { nom: 'Rue de la Gare, 77167 Bagneaux-sur-Loing', la: 48.23, lo: 2.7, genre: 'adresse' }
  const pont = lieu('Pont, 78280 Guyancourt', 48.76, 2.09), ville = lieu('Guyancourt, 78280', 48.77, 2.07)
  assert.deepEqual(trier([pont, ville], [], 'Guyancourt technocentre'), [ville])
  const gare = lieu('Gare de Lyon, 75012 Paris', 48.8442, 2.3747), autre = lieu('Gare de Lyon, 75012 Paris', 48.8457, 2.373)
  assert.deepEqual(trier([gare, autre, rue], [], 'gare de lyon'), [gare, rue])
  assert.deepEqual(trier([gare, autre, rue], [{ nom: 'Gare de Lyon', la: 48.845, lo: 2.374 }], 'gare de lyon'), [rue])
})
