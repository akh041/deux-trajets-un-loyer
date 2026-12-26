import { test } from 'node:test'
import assert from 'node:assert/strict'
import { lireUrl, lireNom, lireAnnonces, ecrireAnnonces, nommer, doublon, vierge, lireValeur, lireValeurs, ecrireValeurs, ANNONCES_MAX } from '../public/src/annonces.mjs'

const lieu = t => { const [la, lo, ...n] = t.split(','); return +la > 47 && +la < 50 ? { la: +la, lo: +lo, nom: n.join(',') } : null }
const ecrireLieu = l => `${l.la},${l.lo},${l.nom}`
const annonce = (nom, plus) => ({ ...vierge(), ici: { la: 48.85, lo: 2.35, nom }, ...plus })

test('lien web d’une annonce : http et https seulement, même dans un texte partagé', () => {
  assert.equal(lireUrl('www.exemple.fr/annonce/12?x=1'), 'https://www.exemple.fr/annonce/12?x=1')
  assert.equal(lireUrl('Regarde : https://exemple.fr/a/1 à visiter'), 'https://exemple.fr/a/1')
  for (const t of ['', 'abc', 'javascript:alert(1)', 'JaVaScRiPt:alert(1)//a.fr', 'data:text/html,<b>', 'file:///c:/a.txt', 'https://localhost/a', 'https://banque.fr@pirate.fr/', 'https://a.fr/' + 'x'.repeat(1000), ' javascript:alert(1)']) assert.equal(lireUrl(t), null, t)
})

test('annonces : écrites puis relues à l’identique, quels que soient les caractères', () => {
  const L = [annonce('12 Rue du Midi, 94300 Vincennes', { prix: 1300, m2: 45, nom: 'T2 & balcon = « top » #1 + 100 %', url: 'https://exemple.fr/a?id=3&ici=48.9,2.3,Pi%C3%A8ge&etat=vue#b', etat: 'vue', avisA: 'oui', avisB: 'non' }), annonce('Nation', { etat: 'ecartee' }), annonce('Seule')]
  const p = new URLSearchParams([['s', 45]]); ecrireAnnonces(p, L, ecrireLieu)
  assert.deepEqual(lireAnnonces(new URLSearchParams(p.toString()), lieu), { annonces: L, horsZone: 0, coupees: 0, perdus: 0 })
  assert.equal(lireNom('  a \n b  '), 'a b')
})

test('rien n’est perdu en silence : hors zone, en trop, illisible', () => {
  const p = new URLSearchParams([['prix', '900'], ['ici', '52,9,Berlin'], ['prix', 'abc'], ...Array.from({ length: ANNONCES_MAX + 2 }, (_, k) => ['ici', `48.8,2.3,n${k}`])])
  p.append('prix', 'abc') // sur une annonce en trop : déjà comptée comme coupée
  const r = lireAnnonces(p, lieu)
  assert.deepEqual([r.annonces.length, r.horsZone, r.coupees, r.perdus], [ANNONCES_MAX, 1, 2, 0])
  assert.equal(lireAnnonces(new URLSearchParams([['ici', '48.8,2.3,a'], ['url', 'javascript:alert(1)'], ['etat', 'toString'], ['avisA', 'constructor']]), lieu).perdus, 3)
})

test('noms distincts et doublons', () => {
  const L = [annonce('Rue A, Paris', { prix: 900 }), annonce('Rue A, Paris', { prix: 950 }), annonce('Rue A, Paris', { prix: 950 }), annonce('Rue B', { nom: 'Le grand', url: 'https://a.fr/1' }), annonce('Rue C', { url: 'https://a.fr/1' })]
  L[4].ici.la = 48.9
  assert.deepEqual([...nommer(L, x => `${x.prix} €`).values()], ['Rue A, 900 €', 'Rue A, 950 € (1)', 'Rue A, 950 € (2)', 'Le grand', 'Rue C'])
  assert.deepEqual(doublon(L[1], L.slice(0, 1), x => x.m2 ?? 45), { de: L[0], par: 'adresse' })
  assert.equal(doublon({ ...L[1], m2: 60 }, L.slice(0, 1), x => x.m2 ?? 45), null)
  assert.deepEqual(doublon(L[4], L.slice(0, 4), x => x.m2 ?? 45), { de: L[3], par: 'lien' })
})

test('valeurs d’une minute et d’un m² : lues, écrites, relues à l’identique, zéro compris', () => {
  assert.deepEqual(['12', '2,50 €', '0', '200', '201', '-3', 'abc', '', '1e3', '12.34'].map(lireValeur), [12, 2.5, 0, 200, null, null, null, null, null, 12.3])
  const V = { a: { minute: 12.5, m2: 0 }, b: { minute: 0, m2: null } }, p = new URLSearchParams(); ecrireValeurs(p, V)
  assert.deepEqual(lireValeurs(new URLSearchParams(p.toString())), { valeurs: V, perdues: 0 })
  assert.deepEqual(lireValeurs(new URLSearchParams('va=abc&sb=900&vb=3')), { valeurs: { a: { minute: null, m2: null }, b: { minute: 3, m2: null } }, perdues: 2 })
})
