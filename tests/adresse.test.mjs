import { test } from 'node:test'
import assert from 'node:assert/strict'
import { chercherGares, developper, evident, proche, trier } from '../public/src/adresse.mjs'

test('résultats d’adresse : ni lieu sans rapport avec le texte, ni doublon d’une gare', () => {
  const lieu = (nom, la, lo) => ({ nom, la, lo, genre: 'lieu' }), rue = { nom: 'Rue de la Gare, 77167 Bagneaux-sur-Loing', la: 48.23, lo: 2.7, genre: 'adresse' }
  const pont = lieu('Pont, 78280 Guyancourt', 48.76, 2.09), ville = lieu('Guyancourt, 78280', 48.77, 2.07)
  assert.deepEqual(trier([pont, ville], [], 'Guyancourt technocentre'), [ville])
  const gare = lieu('Gare de Lyon, 75012 Paris', 48.8442, 2.3747), autre = lieu('Gare de Lyon, 75012 Paris', 48.8457, 2.373)
  assert.deepEqual(trier([gare, autre, rue], [], 'gare de lyon'), [gare, rue])
  assert.deepEqual(trier([gare, autre, rue], [{ nom: 'Gare de Lyon', la: 48.845, lo: 2.374 }], 'gare de lyon'), [rue])
})

test('un à-peu-près n’est pas choisi d’office', () => {
  assert.ok(!proche('Villa Marcelle, 94100 Saint-Maur-des-Fossés', 'Marseille') && !proche('Allée de Chartres, 93190 Livry-Gargan', 'Chartres gare'))
  assert.ok(proche('10 Rue de Rivoli, 75004 Paris', '10 rue de rivoli par') && proche('Avenue de l’Opéra, 75001 Paris', 'av opera'))
})

test('« gare de Saint-Denis » trouve la gare de train avant l’arrêt de tram', () => {
  const g = (nom, ...lignes) => ({ nom, lignes }), tram = g('Gare de Saint-Denis', ['T1', 0]), train = g('Saint-Denis', ['D', 2], ['H', 2]), lyon = g('Gare de Lyon', ['A', 2], ['1', 1])
  assert.deepEqual(chercherGares([tram, lyon, train], 'gare de saint-denis'), [train, tram])
  assert.deepEqual(chercherGares([tram, lyon, train], 'gare de lyon'), [lyon])
  assert.deepEqual(chercherGares([tram, lyon, train], 'lyon'), [lyon])
})

test('un texte quitté sans choix n’est pris que s’il ne désigne qu’un lieu', () => {
  const n = (...noms) => noms.map(nom => ({ nom })), avenue = n('22 Avenue Montaigne, 91800 Brunoy', '22 Avenue Montaigne, 75008 Paris'), gare = { nom: 'Saint-Denis', lignes: [['D', 2]] }
  assert.equal(evident(avenue, '22 avenue montaigne'), undefined)
  assert.equal(evident(avenue, '22 avenue montaigne paris'), avenue[1])
  const f = n('Poste de Paris - Station F, 75013 Paris', 'Station F, 75013 Paris'); assert.equal(evident(f, 'station f'), f[1])
  assert.equal(evident([gare, ...n('Saint-Denis, 93200 Saint-Denis')], 'saint denis'), gare)
  assert.equal(evident(n('Ensae Paris Tech, 91120 Palaiseau'), 'HEC Paris'), undefined)
})

test('à nom égal, Paris puis la petite couronne ; « CHU » cherche un hôpital ; « Provins gare » trouve la gare', () => {
  const x = (cp, la) => ({ nom: `22 Avenue Montaigne, ${cp} Ici`, la, lo: 2, genre: 'adresse' }), autre = { nom: 'Rue Montaigne, 75001 Paris', la: 48, lo: 2, genre: 'adresse' }, [loin, pres, paris] = [x(77680, 48.1), x(94170, 48.2), x(75008, 48.3)]
  assert.deepEqual(trier([autre, loin, pres, paris], [], '22 avenue montaigne'), [paris, pres, loin, autre])
  assert.equal(developper('CHU Bicêtre'), 'Hôpital Bicêtre'); assert.equal(developper('Chuelles'), 'Chuelles')
  const provins = { nom: 'Provins', lignes: [['P', 2]] }; assert.deepEqual(chercherGares([provins], 'provins gare'), [provins]); assert.equal(evident([provins, { nom: 'Rue Garnier Pagés, 77160 Provins' }], 'provins gare'), provins)
})
