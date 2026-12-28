import { test } from 'node:test'
import assert from 'node:assert/strict'
import { lireUrl, lireNom, lireAnnonces, ecrireAnnonces, nommer, doublon, vierge, lireValeur, lireValeurs, ecrireValeurs, lireZone, ecrireZone, nommerZone, ANNONCES_MAX } from '../public/src/annonces.mjs'

const lieu = t => { const [la, lo, ...n] = t.split(','); return +la > 47 && +la < 50 ? { la: +la, lo: +lo, nom: n.join(',') } : null }
const ecrireLieu = l => `${l.la},${l.lo},${l.nom}`
const annonce = (nom, plus) => ({ ...vierge(), ici: { la: 48.85, lo: 2.35, nom }, ...plus })

test('lien web d’une annonce : http et https seulement, même dans un texte partagé', () => {
  assert.equal(lireUrl('www.exemple.fr/annonce/12?x=1'), 'https://www.exemple.fr/annonce/12?x=1')
  assert.equal(lireUrl('Regarde : https://exemple.fr/a/1 à visiter'), 'https://exemple.fr/a/1')
  for (const t of ['', 'abc', 'javascript:alert(1)', 'JaVaScRiPt:alert(1)//a.fr', 'data:text/html,<b>', 'file:///c:/a.txt', 'https://localhost/a', 'https://banque.fr@pirate.fr/', 'https://a.fr/' + 'x'.repeat(1000), ' javascript:alert(1)']) assert.equal(lireUrl(t), null, t)
})

test('annonces : écrites puis relues à l’identique, quels que soient les caractères', () => {
  const L = [annonce('12 Rue du Midi, 94300 Vincennes', { prix: 1300, m2: 45, nom: 'T2 & balcon = « top » #1 + 100 %', url: 'https://exemple.fr/a?id=3&ici=48.9,2.3,Pi%C3%A8ge&etat=vue#b', etat: 'vue', avisA: 'oui', avisB: 'non' }), annonce('Nation', { etat: 'ecartee', location: 'meuble' }), annonce('Seule', { location: 'vide' })]
  const p = new URLSearchParams([['s', 45]]); ecrireAnnonces(p, L, ecrireLieu)
  assert.deepEqual(lireAnnonces(new URLSearchParams(p.toString()), lieu), { annonces: L, horsZone: 0, coupees: 0, perdus: 0, tronque: false })
  // coupé n'importe où après la première annonce, le lien le dit ; un ancien lien, sans `n`, ne dit rien
  const t = p.toString(), debut = t.indexOf('&ici=') + 5
  for (let k = debut; k < t.length; k++) assert.equal(lireAnnonces(new URLSearchParams(t.slice(0, k)), lieu).tronque, true, t.slice(0, k).slice(-30))
  assert.equal(lireAnnonces(new URLSearchParams(t.replace(/&n=\d+/, '')), lieu).tronque, false)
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

test('une annonce sans adresse revient intacte d’un lien ; un texte abîmé n’en est pas une', () => {
  for (const [gares, commune, ville] of [[['Croix de Chavaux', 'Robespierre'], '93048', 'Montreuil'], [['La Défense (Grande Arche)'], null, null], [[], '94080', 'Vincennes']]) {
    const ici = { zone: { gares, commune }, nom: nommerZone(gares, ville) }, p = new URLSearchParams()
    ecrireAnnonces(p, [{ ...vierge(), ici, prix: 900, m2: 30 }, annonce('Nation', { prix: 1000 })], l => l.zone ? ecrireZone(l) : ecrireLieu(l))
    const r = lireAnnonces(new URLSearchParams(p.toString()), t => lireZone(t) ?? lieu(t))
    assert.deepEqual(r.annonces.map(x => x.ici), [ici, { la: 48.85, lo: 2.35, nom: 'Nation' }]); assert.equal(r.annonces[0].prix, 900)
  }
  const marche = { zone: { gares: ['Croix de Chavaux', 'Robespierre', 'Nation'], commune: null, pied: { 'Croix de Chavaux': { min: 5 }, Nation: { m: 350 } } }, nom: 'x' }
  assert.equal(ecrireZone(marche), 'zone,,Croix de Chavaux~5|Robespierre|Nation~350m,x'); assert.deepEqual(lireZone(ecrireZone(marche)), marche)
  assert.deepEqual(lireZone('zone,,Nation~0|Picpus~abc,x').zone, { gares: ['Nation', 'Picpus~abc'], commune: null })
  for (const t of ['zone', 'zone,,,', 'zone,abc,Nation,x', 'zone,,A|B|C|D|E|F|G|H|I,x', 'zone,,' + 'x'.repeat(90) + ',x', '48.85,2.35,Nation']) assert.equal(lireZone(t), null, t)
})

test('sans adresse, même quartier ne suffit pas : il faut aussi le même loyer et la même surface', () => {
  const z = (prix, m2) => ({ ...vierge(), ici: { zone: { gares: ['Nation'], commune: null }, nom: 'Près de Nation' }, prix, m2 }), m2 = x => x.m2
  const a = z(900, 30)
  assert.equal(doublon(z(900, 30), [a], m2)?.par, 'zone'); assert.equal(doublon(z(950, 30), [a], m2), null); assert.equal(doublon(z(900, 31), [a], m2), null)
  assert.equal(doublon(annonce('Près de Nation', { prix: 900, m2: 30 }), [a], m2), null)
})

test('charges, époque et type d’une annonce dans le lien, zéro compris', () => {
  const ecrire = l => `${l.la},${l.lo},${l.nom}`, lire = t => { const [la, lo, nom] = t.split(','); return { la: +la, lo: +lo, nom } }
  for (const plus of [{ prix: 1390, charges: 150, epoque: 2, type: 'appartement' }, { prix: 900, charges: 0 }]) {
    const p = new URLSearchParams(), x = annonce('Nation', plus); ecrireAnnonces(p, [x], ecrire)
    const r = lireAnnonces(new URLSearchParams(p.toString()), lire); assert.deepEqual(r.annonces, [x]); assert.equal(r.tronque, false); assert.equal(r.perdus, 0)
  }
  const p = new URLSearchParams('ici=48,2,X&charges=-5&epoque=7&type=chateau'); assert.equal(lireAnnonces(p, lire).perdus, 3)
})
