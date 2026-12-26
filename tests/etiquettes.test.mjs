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
test('deux travails voisins : l’étiquette de celui qui est à l’est ou au nord y reste', () => {
  for (let k = 0; k < 24; k++) {
    const t = k * Math.PI / 12, P = [{ x: 200, y: 200, large: 17 }, { x: 200 + 25 * Math.cos(t), y: 200 + 25 * Math.sin(t), large: 17 }], C = placer(P, [])
    for (const c of ['x', 'y']) { const vrai = P[1][c] - P[0][c], vu = vrai + C[1][c] - C[0][c]; assert.ok(vrai * vu > -1, `angle ${15 * k}°, ${c} : ${vrai.toFixed(1)} -> ${vu.toFixed(1)}`) }
  }
})
