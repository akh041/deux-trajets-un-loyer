import test from 'node:test'
import assert from 'node:assert/strict'
import { glisse, ranger } from '../public/src/etiquettes.mjs'

const COTES = ['haut', 'bas', 'droite', 'gauche'], nom = (x, y, l = 180) => ({ x, y, l, t: 30, reste: true, cotes: COTES }), prix = (x, y) => ({ x, y, l: 160, t: 28, cotes: COTES })

test('un nom se pose au-dessus de son point quand la place est libre', () => assert.deepEqual(ranger([nom(200, 200)], { l: 400, t: 400 }), ['haut']))
test('un nom au bord de la carte glisse vers l’intérieur, sans quitter son point', () => {
  const C = { l: 400, t: 400 }
  assert.deepEqual(ranger([nom(385, 200)], C), ['haut']); assert.equal(glisse(nom(385, 200), 'haut', C), -79) // bord droit à 385 - 79 + 90 = 396
  assert.equal(glisse(nom(15, 200), 'haut', C), 79); assert.equal(glisse(nom(200, 200), 'haut', C), 0); assert.equal(glisse(nom(385, 200), 'droite', C), 0)
  assert.deepEqual(ranger([nom(200, 10)], C), ['bas'])
})
test('un loyer se tourne vers la place libre, ne couvre aucun point et ne sort pas du cadre ; sans place, il redevient un point', () => {
  const C = { l: 400, t: 400 }
  assert.deepEqual(ranger([prix(100, 200), prix(100, 180)], C), ['bas', 'haut'])
  assert.deepEqual(ranger([prix(390, 200)], C), ['gauche']); assert.deepEqual(ranger([prix(-300, 200)], C), [null])
  assert.deepEqual(ranger([nom(200, 200), prix(200, 185), prix(195, 200)], C).slice(1).includes(null), true)
})
test('un nom reste toujours lisible, même entouré', () => assert.ok(ranger([nom(200, 200), nom(200, 170), nom(200, 230)], { l: 400, t: 400 }).every(Boolean)))
test('sans place pour le nom et le loyer, le loyer seul reste ; sans place du tout, un point', () => {
  const C = { l: 300, t: 60 }, court = { l: 60, t: 26 }, P = [{ ...prix(150, 30), court }, { ...prix(-300, 30), court }] // 175 px à côté du point, il en reste 150
  assert.deepEqual(ranger([prix(150, 30)], C), [null]); assert.deepEqual(ranger(P, C), ['droite', null]); assert.equal(P[0].reduit, true)
})
