import { test } from 'node:test'
import assert from 'node:assert/strict'
import { combien, dire } from '../public/src/villes.mjs'
import { FAVORIS_MAX } from '../public/src/favoris.mjs'
import { lieux } from '../outils/publie.mjs'
import { VILLES_MAX, bienici, leboncoin, ouChercher } from '../public/src/offres.mjs'

const chez = 'https://www.bienici.com/recherche/location/'

test('recherche Bien’ici : commune, surface, budget et meublé, sans limite inventée', () => {
  const massy = { commune: 'Massy', postal: '91300' }
  assert.equal(bienici([massy], { surface: 45, budget: 1100, location: 'meuble' }), chez + 'massy-91300?prix-max=1100&surface-min=45&meuble=oui')
  assert.equal(bienici([massy], { surface: 45, budget: Infinity, location: 'vide' }), chez + 'massy-91300?surface-min=45')
  assert.equal(bienici([{ commune: 'Paris 1er', postal: '75001' }], { surface: 20 }), chez + 'paris-75001?surface-min=20')
  assert.equal(bienici([{ commune: 'L’Haÿ-les-Roses', postal: '94240' }], { surface: 20 }), chez + 'l-hay-les-roses-94240?surface-min=20')
  assert.equal(bienici([{ commune: 'Notre-Dame-de-la-Mer', postal: '78270' }], { surface: 20 }), chez + 'jeufosse-78270?surface-min=20') // sinon : La Villeneuve-en-Chevrie
})

test('chaque commune a un code postal et un nom lisible, donc une adresse de recherche', () => {
  const adresses = new Map()
  for (const { code, nom, postal } of lieux().communes) {
    assert.match(nom, /^[A-Za-zÀ-ÿœŒ' \d-]+$/, code); assert.match(postal, /^(7[578]|9[1-5])\d{3}$/, nom)
    const u = bienici([{ commune: nom, postal }], { surface: 45 }); assert.match(u, /location\/[a-z]+(-[a-z]+)*-\d{5}\?/, nom)
    assert.ok((adresses.get(u) ?? code) === code, `${nom} : ${u} sert à deux communes`); adresses.set(u, code)
  }
  assert.equal(adresses.size, 1285)
})

test('une seule recherche pour plusieurs villes : accents, arrondissement de Paris, loyer et surface', () => {
  const L = [['Meudon', '92190'], ['L’Haÿ-les-Roses', '94240'], ['Paris 11e', '75011'], ['Évry-Courcouronnes', '91000']].map(([commune, postal]) => ({ code: postal, commune, postal }))
  assert.equal(bienici(L, { surface: 45, budget: 1500 }), chez + 'meudon-92190,l-hay-les-roses-94240,paris-75011,evry-courcouronnes-91000?prix-max=1500&surface-min=45')
  assert.deepEqual(dire(L[0], { budget: 1500 }), ['Voir les annonces jusqu’à 1\u00a0500\u00a0€', 'à Meudon, sur Bien’ici']); assert.deepEqual(dire({ commune: 'Le Raincy' }), ['Voir les annonces', 'au Raincy, sur Bien’ici'])
  assert.deepEqual(dire(L[0], { budget: 1500, surface: 45, favoris: true }), ['Voir les annonces jusqu’à 1\u00a0500\u00a0€', 'dès 45\u00a0m² à Meudon, votre favori, sur Bien’ici'])
  assert.deepEqual([combien(L), combien(L.slice(0, 2)), combien(L, true), combien(L.slice(0, 1)), combien([])], ['4\u00a0endroits', '2\u00a0villes', '4\u00a0favoris', '1\u00a0ville', '0\u00a0ville'])
})
test('recherche leboncoin : ville et code postal, loyer et surface, accents compris', () => {
  const lire = (v, f) => { const u = new URL(leboncoin(v, f)); assert.equal(u.origin + u.pathname, 'https://www.leboncoin.fr/recherche'); return Object.fromEntries(u.searchParams) }
  assert.equal(leboncoin({ commune: 'Alfortville', postal: '94140' }, { surface: 45, budget: 1500 }), 'https://www.leboncoin.fr/recherche?category=10&locations=Alfortville_94140&price=min-1500&square=45-max')
  assert.deepEqual(lire({ commune: 'L’Haÿ-les-Roses', postal: '94240' }, { surface: 20 }), { category: '10', locations: 'L\'Haÿ-les-Roses_94240', square: '20-max' })
  assert.equal(lire({ commune: 'Paris 11e', postal: '75011' }, { surface: 30, budget: 1200 }).locations, 'Paris_75011')
})
test('où chercher : les favoris d’abord, sinon les cinq premières de la liste ; tous les favoris tiennent dans un lien', () => {
  const L = Array.from({ length: 30 }, (_, i) => ({ code: i }))
  assert.deepEqual(ouChercher([], L), L.slice(0, 5)); assert.deepEqual(ouChercher([], L.slice(0, 2)), L.slice(0, 2)); assert.deepEqual(ouChercher([L[9]], L), [L[9]]); assert.equal(ouChercher(L, L).length, VILLES_MAX); assert.ok(FAVORIS_MAX <= VILLES_MAX)
})
