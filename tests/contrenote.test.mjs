// Ce que la contre-note du jalon 11 a trouvé faux : rue sans sa commune, annonce sans surface, « meilleurs trajets » égaux, retards repris d'un voisin.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { lieux } from '../outils/publie.mjs'
import { SURFACE, avantage, loyer, surfacePour } from '../public/src/compromis.mjs'
import { situe } from '../public/src/adresse.mjs'
import { empruntes } from '../public/src/lieu.mjs'
import { lireAnnonce, preparerNoms } from '../public/src/coller.mjs'

const L = await lieux()

test('une rue porte sa commune, une gare aussi hors de Paris', () => {
  for (const [nom, dit] of [['Rue de la Bastille, 91200 Athis-Mons', 'Rue de la Bastille à Athis-Mons'], ['12 Rue de la République, 93100 Montreuil', '12 Rue de la République à Montreuil'], ['12 Rue de Lyon, 75012 Paris 12e Arrondissement', '12 Rue de Lyon à Paris'],
    ['5 Rue Pasteur, 94270 Le Kremlin-Bicêtre', '5 Rue Pasteur au Kremlin-Bicêtre'], ['Bastille, Paris', 'Bastille'], ['La Défense', 'La Défense'], ['Montreuil, Versailles', 'Montreuil à Versailles'], ['Gare de Massy, Massy', 'Gare de Massy'], ['Antony, 92160 Antony', 'Antony']]) assert.equal(situe(nom), dit)
})

test('sans surface : la taille annoncée est, au m² près, celle du loyer estimé, partout', () => {
  for (const c of L.communes) {
    for (const s of [SURFACE.min, 33, 45, 72, SURFACE.max]) assert.equal(surfacePour(c, loyer(c, s, 'tous').mois), s, c.nom)
    assert.equal(surfacePour(c, 100), 0); assert.equal(surfacePour(c, 19000), Infinity)
  }
})

test('ce qu’un lieu fait mieux : jamais un trajet égal', () => {
  const p = { a: 31, b: 28, l: 1250 }
  assert.equal(avantage(p, { a: 31, b: 28, l: 1000 }), 'loyer'); assert.equal(avantage(p, { a: 25, b: 28, l: 1250 }), 'trajet')
  assert.equal(avantage(p, { a: 20, b: 28, l: 1000 }), 'tout'); assert.equal(avantage(p, { a: 30, b: 28, l: 1230 }), null)
})

test('un retard repris d’un train voisin est dit', () => {
  const b = (...estime) => ({ suppose: { horaire: [], estime } })
  assert.match(empruntes([b('A'), b('A')]), /^ Les retards d’une gare du RER.A ne sont pas publiés/); assert.match(empruntes([b('A'), b('J')]), /du RER.A et d’une gare de la ligne.J/)
  assert.equal(empruntes([b(), null, undefined]), '')
})

test('« Lyon 69003 » n’est pas en Île-de-France', () => {
  const noms = preparerNoms(L.communes.map(({ code, nom }) => ({ code, nom })), [])
  assert.equal(lireAnnonce('T2 40 m² Lyon 69003 750 € cc', noms).commune.hors, true)
  assert.notEqual(lireAnnonce('T2 40 m² rue de Lyon 75012 Paris 1 250 € cc', noms).commune.hors, true)
})
