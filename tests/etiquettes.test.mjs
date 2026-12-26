import { test } from 'node:test'
import assert from 'node:assert/strict'
import { placer, traversee } from '../public/src/etiquettes.mjs'

const b = { x: 0, y: 0, large: 10, haut: 5 }
test('longueur d’un trait dans une étiquette', () => {
  assert.equal(traversee({ x: -20, y: 0 }, { x: 20, y: 0 }, b), 20); assert.equal(traversee({ x: 0, y: 0 }, { x: 0, y: 30 }, b), 5)
  assert.equal(traversee({ x: -20, y: 6 }, { x: 20, y: 6 }, b), 0); assert.equal(traversee({ x: 11, y: 0 }, { x: 30, y: 0 }, b), 0)
})
test('six annonces voisines et deux travails : ni recouvrement ni trait en travers d’un prix, dans 95 % des cartes au moins', () => {
  let g = 11, propres = 0; const alea = () => (g = (g * 48271) % 2147483647) / 2147483647, N = 400
  for (let k = 0; k < N; k++) {
    const P = Array.from({ length: 8 }, (_, i) => ({ x: 340 * alea(), y: 420 * alea(), large: i < 2 ? 17 : 32 })), C = placer(P, []), B = P.map((p, i) => ({ x: p.x + C[i].x, y: p.y + C[i].y, large: p.large, haut: i < 2 ? 17 : 14 }))
    propres += B.every((v, i) => B.every((w, j) => i === j || (Math.abs(v.x - w.x) >= v.large + w.large || Math.abs(v.y - w.y) >= v.haut + w.haut) && traversee(P[j], w, v) === 0))
  }
  assert.ok(propres >= .95 * N, `${propres} sur ${N}`)
})
