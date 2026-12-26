import test from 'node:test'
import assert from 'node:assert/strict'
import { a_, de_, jours } from '../public/src/mots.mjs'

test('articles, élisions et accords', () => {
  for (const [nom, a, de] of [['Chelles', 'à Chelles', 'de Chelles'], ['Anvers', 'à Anvers', 'd’Anvers'], ['Épinay-sur-Seine', 'à Épinay-sur-Seine', 'd’Épinay-sur-Seine'], ['Le Raincy', 'au Raincy', 'du Raincy'], ['Les Lilas', 'aux Lilas', 'des Lilas'],
    ['La Défense', 'à La Défense', 'de La Défense'], ['Herblay-sur-Seine', 'à Herblay-sur-Seine', 'd’Herblay-sur-Seine'], ['Hôtel de Ville', 'à Hôtel de Ville', 'd’Hôtel de Ville'], ['Houilles', 'à Houilles', 'de Houilles'], ['Hoche', 'à Hoche', 'de Hoche'], ['Yerres', 'à Yerres', 'd’Yerres'], ['Gare d’Ablon', 'à Gare d’Ablon', 'de la gare d’Ablon']])
    assert.deepEqual([a_(nom), de_(nom)], [a, de])
  assert.deepEqual([jours(0), jours(1), jours(12), jours(15, 'soir')], ['0 jour', '1 jour', '12 jours', '15 soirs'])
})
