import { test } from 'node:test'
import assert from 'node:assert/strict'
import { lieux } from '../outils/publie.mjs'
import { bienici } from '../public/src/offres.mjs'

const chez = 'https://www.bienici.com/recherche/location/'

test('recherche Bien’ici : commune, surface, budget et meublé, sans limite inventée', () => {
  const massy = { commune: 'Massy', postal: '91300' }
  assert.equal(bienici(massy, { surface: 45, budget: 1100, location: 'meuble' }), chez + 'massy-91300?prix-max=1100&surface-min=45&meuble=oui')
  assert.equal(bienici(massy, { surface: 45, budget: Infinity, location: 'vide' }), chez + 'massy-91300?surface-min=45')
  assert.equal(bienici({ commune: 'Paris 1er', postal: '75001' }, { surface: 20 }), chez + 'paris-75001?surface-min=20')
  assert.equal(bienici({ commune: 'L’Haÿ-les-Roses', postal: '94240' }, { surface: 20 }), chez + 'l-hay-les-roses-94240?surface-min=20')
  assert.equal(bienici({ commune: 'Notre-Dame-de-la-Mer', postal: '78270' }, { surface: 20 }), chez + 'jeufosse-78270?surface-min=20') // sinon : La Villeneuve-en-Chevrie
})

test('chaque commune a un code postal et un nom lisible, donc une adresse de recherche', () => {
  const adresses = new Map()
  for (const { code, nom, postal } of lieux().communes) {
    assert.match(nom, /^[A-Za-zÀ-ÿœŒ' \d-]+$/, code); assert.match(postal, /^(7[578]|9[1-5])\d{3}$/, nom)
    const u = bienici({ commune: nom, postal }, { surface: 45 }); assert.match(u, /location\/[a-z]+(-[a-z]+)*-\d{5}\?/, nom)
    assert.ok((adresses.get(u) ?? code) === code, `${nom} : ${u} sert à deux communes`); adresses.set(u, code)
  }
  assert.equal(adresses.size, 1285)
})
