import test from 'node:test'
import assert from 'node:assert/strict'
import { glisse, ranger } from '../public/src/etiquettes.mjs'

const COTES = ['haut', 'bas', 'droite', 'gauche'], nom = (x, y, l = 180) => ({ x, y, l, t: 30, reste: true, cotes: COTES }), prix = (x, y) => ({ x, y, l: 60, t: 30, cotes: ['sur'] })

test('un nom se pose au-dessus de son point quand la place est libre', () => assert.deepEqual(ranger([nom(200, 200)], { l: 400, t: 400 }), ['haut']))
test('un nom au bord de la carte glisse vers l’intérieur, sans quitter son point', () => {
  const C = { l: 400, t: 400 }
  assert.deepEqual(ranger([nom(385, 200)], C), ['haut']); assert.equal(glisse(nom(385, 200), 'haut', C), -79) // bord droit à 385 - 79 + 90 = 396
  assert.equal(glisse(nom(15, 200), 'haut', C), 79); assert.equal(glisse(nom(200, 200), 'haut', C), 0); assert.equal(glisse(nom(385, 200), 'droite', C), 0)
  assert.deepEqual(ranger([nom(200, 10)], C), ['bas'])
})
test('un loyer qui couvrirait un nom ou un autre loyer redevient un point', () => assert.deepEqual(ranger([nom(200, 200), prix(200, 170), prix(200, 300), prix(230, 305)], { l: 400, t: 400 }), ['haut', null, 'sur', null]))
test('un nom reste toujours lisible, même entouré', () => assert.ok(ranger([nom(200, 200), nom(200, 170), nom(200, 230)], { l: 400, t: 400 }).every(Boolean)))
