import { test } from 'node:test'
import assert from 'node:assert/strict'
import { recherche } from '../outils/publie.mjs'
import { locations, loyer, portee } from '../public/src/compromis.mjs'

const c = { petit: { m2: 20, bas: 15, haut: 26 }, grand: { m2: 16, bas: 12, haut: 21 }, locations: { vide: [0, 0, 120, 60, 0, 0, 0], meuble: [240, 0, 12, 0, 0, 0, 0] } }
const proche = (x, y, e = 1e-9) => assert.ok(Math.abs(x - y) < e, `${x} au lieu de ${y}`)

test('logements reloués par mois : au moins la surface, une classe entamée compte en proportion', () => {
  proche(locations(c, 40, 'vide'), 15)
  proche(locations(c, 50, 'vide'), 5 + 5)
  proche(locations(c, 20, 'meuble'), 10 + 1)
  proche(locations(c, 45, 'tous'), locations(c, 45, 'vide') + locations(c, 45, 'meuble'))
})

test('dans un budget : même loi de prix que la fiche, intégrée finement sur les surfaces', () => {
  // référence : un pas de 0,1 m² au lieu de 5
  for (const [s, prix] of [[40, 900], [45, 1000], [55, 1100]]) for (const etat of ['vide', 'meuble']) {
    let n = 0
    for (const [k, bas, haut] of [[2, 40, 60], [3, 60, 80]]) for (let m = bas + .05; m < haut; m += .1) if (m > s) n += c.locations[etat][k] / 12 * .1 / (haut - bas) * portee(loyer(c, m, etat).loi, prix)
    const v = locations(c, s, etat, prix); assert.ok(Math.abs(v - n) < .02 * n + .01, `${s} m², ${prix} €, ${etat} : ${v}, référence ${n}`)
  }
  assert.ok(locations(c, 45, 'tous', 1000) < locations(c, 45, 'tous', 1100))
  proche(locations(c, 45, 'tous', 1100, 1.1), locations(c, 45, 'tous', 1000), 1e-6) // tout 10 % plus cher : comme un budget 10 % plus bas
})

test('données publiées : autant de locations que d’annonces de l’ANIL, à un facteur 2 près dans neuf villes sur dix', () => {
  const U = [...new Map(recherche(false).lieux.communes.map(c => [c.code, c])).values()].map(c => [locations(c, 10, 'vide'), (c.petit.annonces + c.grand.annonces) / 81]).filter(([n]) => n >= 5)
  assert.ok(U.length > 300)
  assert.ok(U.filter(([n, a]) => a / n > .5 && a / n < 2).length > .9 * U.length)
})
