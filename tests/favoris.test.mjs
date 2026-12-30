import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { FAVORIS_MAX, adresse, ecrireFavoris, enumerer, lireFavoris, memes, message, tiroir } from '../public/src/favoris.mjs'
import { etiqueter, retrouver } from '../public/src/mesfavoris.mjs'
import { cle, ecrire, lire, retourner } from '../public/src/lien.mjs'
import { SITE, pages } from '../outils/apercus.mjs'

const f = (code, i) => ({ code, i }), BASE = 'a=48.8918,2.2379,La Défense&b=48.8443,2.3743,Gare de Lyon&s=45&l=1500&ta=60&tb=50'
const coffre = (depart = {}) => { const M = new Map(Object.entries(depart)); return { M, getItem: c => M.get(c) ?? null, setItem: (c, v) => M.set(c, v) } }

test('favoris : lus, écrits, et un lien abîmé ne casse rien', () => {
  assert.deepEqual(lireFavoris('94080.1234-75112.56'), [f('94080', 1234), f('75112', 56)]); assert.equal(ecrireFavoris(lireFavoris('94080.1234-75112.56')), '94080.1234-75112.56')
  assert.deepEqual(lireFavoris('zz.1-94080.-3-94080.x-<b>-94080.7-94080.8--.'), [f('94080', 7)], 'un seul par commune')
  for (const t of [null, undefined, '', '-', 'abc']) assert.deepEqual(lireFavoris(t), [])
  assert.equal(lireFavoris(Array.from({ length: 50 }, (_, k) => `${75000 + k}.1`).join('-')).length, FAVORIS_MAX)
  assert.ok(memes([f('1', 1), f('2', 2)], [f('2', 9), f('1', 1)])); assert.ok(!memes([f('1', 1)], [f('1', 1), f('2', 2)]))
})

test('favoris : le tiroir garde, retire, et tient sans stockage', () => {
  const c = coffre(), t = tiroir(() => c)
  assert.ok(t.ajouter([f('94080', 1)])); assert.ok(t.ajouter([f('94080', 2), f('75112', 3)])); assert.deepEqual(t.tous(), [f('94080', 1), f('75112', 3)], 'le premier choix reste')
  t.retirer('94080'); assert.deepEqual([t.a('94080'), t.a('75112')], [false, true]); assert.deepEqual(tiroir(() => c).tous(), [f('75112', 3)], 'retrouvés à la visite suivante')
  const plein = tiroir(() => coffre()), L = Array.from({ length: FAVORIS_MAX + 1 }, (_, k) => f(`${75000 + k}`, k)); assert.equal(plein.ajouter(L), false)
  const sans = tiroir(() => { throw Error('refusé') }); assert.ok(sans.ajouter([f('94080', 1)])); assert.ok(sans.a('94080')); sans.retirer('94080'); assert.deepEqual(sans.tous(), [])
})

test('lien : la sélection n’y est que sur l’écran des favoris, et les anciens liens ne changent pas', () => {
  const E = lire(BASE + '&e=favoris&f=94080.1-75112.2'); assert.deepEqual([E.ecran, E.favoris], ['favoris', [f('94080', 1), f('75112', 2)]]); assert.deepEqual(lire(ecrire(E)), E)
  assert.ok(!ecrire({ ...E, ecran: null }).includes('f=')); assert.equal(cle(E), cle(lire(BASE)), 'mêmes résultats, sans nouveau calcul')
  assert.deepEqual(lire(BASE).favoris, []); assert.ok(!/[&?](e|f)=/.test(ecrire(lire(BASE))))
})

test('lien envoyé : tourné pour l’autre personne, inchangé en solo', () => {
  const E = { ...lire(BASE), annonces: [{ avisA: 'oui', avisB: null }] }, R = retourner(E)
  assert.deepEqual([R.a.nom, R.b.nom, R.maxA, R.maxB, R.annonces[0]], ['Gare de Lyon', 'La Défense', 50, 60, { avisA: null, avisB: 'oui' }]); assert.deepEqual(retourner(R), E)
  const S = lire('a=48.8918,2.2379,La Défense&seul=1&ta=40'); assert.equal(retourner(S), S)
})

test('message et adresse d’un envoi', () => {
  assert.equal(enumerer(['Pantin']), 'Pantin'); assert.equal(enumerer(['Pantin', 'Massy']), 'Pantin et Massy'); assert.equal(enumerer(['A', 'B', 'C', 'D', 'E']), 'A, B, C, D et E'); assert.equal(enumerer(['A', 'B', 'C', 'D', 'E', 'F']), 'A, B, C, D et 2 autres')
  assert.equal(message([{ commune: 'Nanterre' }], '13 min.'), 'Habiter à Nanterre ? 13 min.'); assert.equal(message([{ commune: 'Le Pecq' }], ''), 'Habiter au Pecq ? ')
  assert.equal(message([{ commune: 'Pantin' }, { commune: 'Massy' }]), '2 endroits où habiter : Pantin et Massy.')
  assert.equal(adresse(SITE, '92050', 'v=1'), SITE + 'lieux/92050.html#v=1'); assert.equal(adresse(SITE, null, 'v=1'), SITE + '#v=1')
})

test('favoris retrouvés quand les données changent', () => {
  const D = { codes: ['94080', '75112'], commune: [0, 0, 1], lieux: [10, 11, 12] }
  assert.deepEqual(retrouver([f('94080', 11), f('75112', 99), f('75112', 10), f('99999', 12)], D), [f('94080', 11), f('75112', 12), f('75112', 12)])
})

test('étiquettes : comparées entre favoris, et jamais flatteuses hors des limites', () => {
  const E = lire(BASE), p = (loyer, a, b) => ({ loyer, a, b }), mots = L => etiqueter(L, E).map(x => x.mot)
  assert.deepEqual(mots([p(1000, 30, 30), p(1200, 10, 20), p(1100, 25, 25)]), ['Le moins cher des 3', 'Le plus près des 3', null])
  assert.deepEqual(mots([p(1600, 10, 10), p(1000, 61, 10), p(1100, 10, 51)]), ['Au-dessus du budget', 'Trajet trop long', 'Trajet trop long'])
  assert.deepEqual(mots([p(1000, 30, 30)]), [null], 'seul, il n’est le premier de rien'); assert.deepEqual(mots([p(1000, 30, 30), p(1000, 30, 30)]), [null, null], 'à égalité, personne')
})

test('aperçus : une page et une image par commune en photo, à jour', () => {
  const ici = c => new URL(`../public/${c}`, import.meta.url), P = pages(), lus = readdirSync(ici('lieux/'))
  assert.deepEqual(lus.sort(), [...P.keys()].map(c => `${c}.html`).sort())
  for (const [code, t] of P) { assert.equal(readFileSync(ici(`lieux/${code}.html`), 'utf8'), t, 'relancer : node outils/apercus.mjs'); assert.ok(existsSync(ici(`apercus/${code}.jpg`)), `image ${code}`) }
  const accueil = readFileSync(ici('index.html'), 'utf8'); assert.ok(accueil.includes(`og:image" content="${SITE}apercus/accueil.jpg"`)); assert.ok(existsSync(ici('apercus/accueil.jpg')))
})
