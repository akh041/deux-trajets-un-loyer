import { test } from 'node:test'
import assert from 'node:assert/strict'
import { aProposer, autreVoie, complet, chercherGares, desservie, developper, evident, numeroPerdu, premierSur, proche, reconnaitre, reunir, simple, trier } from '../public/src/adresse.mjs'
import { chercherSites, SITES } from '../public/src/sites.mjs'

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

test('« paris » n’est pas Cormeilles-en-Parisis quand le texte donne une voie', () => {
  const a = nom => ({ nom, genre: 'adresse' }), L = [a('10 Rue de la Paix, 75002 Paris'), a('10 Rue de la Paix, 95240 Cormeilles-en-Parisis')]
  for (const t of ['10 rue de la paix paris', '10 rue de la Paix, Paris']) { assert.equal(evident(L, t), L[0], t); assert.equal(premierSur(L, t), L[0], t) }
  assert.equal(evident(L, '10 rue de la paix'), undefined); assert.equal(evident(L, '10 rue de la paix pari'), undefined)
  assert.equal(evident([...L, a('10 Rue de la Paix, 75020 Paris')], '10 rue de la paix paris'), undefined)
})

test('un texte ambigu propose la ville avant ses stations, et rien qui ne commence autrement', () => {
  const g = nom => ({ nom, commune: 'Boulogne-Billancourt', lignes: [['10', 1]] }), L = [g('Boulogne Jean Jaurès'), g('Boulogne Pont de Saint-Cloud'), { nom: 'Rue de Boulogne, 78500 Sartrouville', genre: 'adresse' }, { nom: 'Boulogne-Billancourt, 92100 Boulogne-Billancourt', genre: 'commune' }]
  assert.deepEqual(aProposer(L, 'Boulogne'), [L[3], L[0], L[1]]); assert.deepEqual(aProposer([L[2]], 'Boulogne'), [L[2]])
})

test('à nom égal, Paris puis la petite couronne ; « CHU » cherche un hôpital ; « Provins gare » trouve la gare', () => {
  const x = (cp, la) => ({ nom: `22 Avenue Montaigne, ${cp} Ici`, la, lo: 2, genre: 'adresse' }), autre = { nom: 'Rue Montaigne, 75001 Paris', la: 48, lo: 2, genre: 'adresse' }, [loin, pres, paris] = [x(77680, 48.1), x(94170, 48.2), x(75008, 48.3)]
  assert.deepEqual(trier([autre, loin, pres, paris], [], '22 avenue montaigne'), [paris, pres, loin, autre])
  assert.equal(developper('CHU Bicêtre'), 'Hôpital Bicêtre'); assert.equal(developper('Chuelles'), 'Chuelles')
  const provins = { nom: 'Provins', lignes: [['P', 2]] }; assert.deepEqual(chercherGares([provins], 'provins gare'), [provins]); assert.equal(evident([provins, { nom: 'Rue Garnier Pagés, 77160 Provins' }], 'provins gare'), provins)
})

test('une ville hors d’Île-de-France n’est pas remplacée par une rue ou une station de ce nom', () => {
  const g = (nom, ...lignes) => ({ nom, lignes }), n = (...noms) => noms.map(nom => ({ nom })), orleans = g("Porte d'Orléans", ['4', 1]), defense = g('La Défense', ['A', 2])
  assert.equal(premierSur([orleans, ...n("Avenue d'Orléans, 93190 Livry-Gargan")], 'Orléans gare'), undefined)
  for (const f of [premierSur, evident]) assert.equal(f(n('Pont de Chartres, 91300 Massy'), 'Chartres'), undefined)
  assert.equal(premierSur([orleans], "porte d'orl"), orleans)
  assert.equal(premierSur([g('Esplanade de la Défense', ['1', 1]), defense], 'défense'), defense)
  assert.equal(premierSur([orleans], '92'), undefined)
})

test('« Roissy » et « CDG » trouvent les gares de l’aéroport, sans choisir à la place de l’utilisateur', () => {
  const g = (nom, ...lignes) => ({ nom, lignes }), brie = g('Roissy-en-Brie', ['E', 2]), un = g('Aéroport CDG 1 (Terminal 3) - RER', ['B', 2]), deux = g('Aéroport Charles de Gaulle 2 (Terminal 2)', ['B', 2]), etoile = g('Charles de Gaulle - Étoile', ['A', 2]), L = [brie, etoile, deux, un]
  assert.deepEqual(chercherGares(L, 'Roissy'), [un, deux, brie]); assert.deepEqual(chercherGares(L, 'Roissy Charles de Gaulle'), [un, deux]); assert.deepEqual(chercherGares(L, 'cdg'), [un, deux])
  assert.equal(premierSur([brie, un, deux], 'Roissy'), undefined)
  assert.equal(evident([etoile, deux, { nom: 'Charles de Gaulle, 94320 Thiais' }], 'charles de gaulle'), undefined)
})

test('deux lieux que rien ne distingue n’apparaissent qu’une fois, et le plus de mots communs passe devant', () => {
  const x = (nom, la) => ({ nom, la, lo: 2.1, genre: 'lieu' }), eau = x("Château d'eau, 78000 Versailles", 48.7), autre = x("Château d'eau, 78000 Versailles", 48.9), roi = x('Château de Versailles, 78000 Versailles', 48.8)
  assert.deepEqual(trier([eau, autre, roi], [], 'Versailles château'), [roi, eau])
})

test('une gare porte sa commune : reconnue quand on la retape, sans prendre une rue pour elle', () => {
  const lyon = { nom: 'Gare de Lyon', commune: 'Paris', lignes: [['A', 2]] }, rep = { nom: 'République', commune: 'Paris', lignes: [['3', 1]] }
  assert.equal(complet(rep), 'République, Paris'); assert.equal(complet({ nom: 'Nation' }), 'Nation')
  assert.deepEqual(chercherGares([lyon, rep], 'République, Paris'), [rep])
  assert.equal(premierSur([rep], 'République, Paris'), rep); assert.equal(evident([rep], 'république paris'), rep)
  assert.deepEqual(chercherGares([lyon, rep], 'Paris'), []); assert.deepEqual(chercherGares([lyon, rep], 'rue de Lyon Paris'), [])
})

test('un numéro inconnu de l’IGN est signalé, pas un numéro trouvé ni une gare', () => {
  const rue = { nom: 'Rue Houdan, 92330 Sceaux', genre: 'adresse' }
  assert.equal(numeroPerdu(rue, '12 rue Houdan, Sceaux'), '12')
  assert.equal(numeroPerdu(rue, 'rue Houdan'), null)
  assert.equal(numeroPerdu({ nom: '12bis Rue Houdan, 92330 Sceaux', genre: 'adresse' }, '12 bis rue Houdan'), null)
  assert.equal(numeroPerdu({ nom: '4 Septembre', genre: 'métro 3' }, '4 septembre'), null)
  assert.equal(numeroPerdu({ nom: 'Rue du 8 Mai 1945, 95200 Sarcelles', genre: 'adresse' }, '8 mai 1945'), null)
})

test('l’adresse d’une annonce : dans sa commune ou près de sa gare, sans choisir entre deux rues', () => {
  const x = (nom, la = 48.86, lo = 2.44) => ({ nom, la, lo, genre: 'adresse' }), montreuil = { code: '93048', nom: 'Montreuil' }
  const L = [x('12 Rue de Montreuil, 75011 Paris', 48.85, 2.39), x('Rue de Paris, 93100 Montreuil'), x('Rue de Paris, 93260 Les Lilas', 48.88, 2.42)]
  assert.deepEqual(reconnaitre(L, '12 rue de Paris', montreuil, []), { lieu: L[1], numero: '12' })
  assert.deepEqual(reconnaitre([...L, x('12 Rue de Paris, 93100 Montreuil')], '12 rue de Paris', montreuil, []).numero, null)
  assert.deepEqual(reconnaitre(L, 'rue de Paris', null, []), { lieu: null, plusieurs: true })
  assert.equal(reconnaitre(L, 'rue de Paris', null, [{ nom: 'Mairie des Lilas', la: 48.8795, lo: 2.4165 }]).lieu, L[2])
  assert.deepEqual(reconnaitre(L, 'rue Victor Hugo', montreuil, []), { lieu: null, plusieurs: false })
  assert.equal(reconnaitre([x('12 Rue de Montreuil, 75011 Paris'), x('12 Rue de Montreuil, 75012 Paris')], '12 rue de Montreuil', { code: '75111', nom: 'Paris 11e' }, []).lieu.nom, '12 Rue de Montreuil, 75011 Paris')
})

test('une voie d’un autre type n’est jamais prise à la place de celle demandée', () => {
  const x = nom => ({ nom, la: 48.85, lo: 2.6, genre: 'adresse' }), champs = { code: '77083', nom: 'Champs-sur-Marne' }, bd = x('8 Boulevard de la Republique, 77420 Champs-sur-Marne')
  assert.deepEqual(reconnaitre([bd], '8 rue de la République', champs, []), { lieu: null, plusieurs: false, voisine: bd.nom })
  assert.equal(reconnaitre([bd], '8 bd de la République', champs, []).lieu, bd)
  assert.equal(reconnaitre([bd], '8 bis boulevard de la République', champs, []).lieu, bd)
  assert.equal(evident([bd], '8 rue de la République Champs-sur-Marne'), undefined); assert.equal(premierSur([bd], '8 rue de la République Champs-sur-Marne'), undefined)
  assert.equal(evident([bd], '8 bd de la République Champs-sur-Marne'), bd); assert.equal(evident([bd], '8 République Champs-sur-Marne'), bd)
  for (const [nom, t] of [['Avenue Gabriel Péri', 'av. Gabriel Péri'], ['Place d’Italie', 'pl d’Italie'], ['République', 'place de la République']]) assert.equal(autreVoie(nom, t), false, t)
})

test('lignes d’une gare : chaque mode, sans les bus s’il y a mieux', () => {
  assert.equal(desservie([['A', 2], ['D', 2], ['R', 2], ['TER', 2], ['1', 1], ['14', 1], ['24', 3]]), 'train A, D, R, TER · métro 1, 14')
  assert.equal(desservie([['24', 3]]), 'bus 24')
})

test('la ville nommée passe avant l’arrêt d’une autre ville qui porte son nom, Paris avant une rue au nom plus exact', () => {
  const g = (nom, commune, ...lignes) => ({ nom, commune, lignes, la: 48.8, lo: 2.14 }), c = { nom: 'Montreuil, 93100 Montreuil', la: 48.86, lo: 2.44, genre: 'commune' }, x = (nom, la) => ({ nom, la, lo: 2.3, genre: 'adresse' })
  const versailles = g('Montreuil', 'Versailles', ['L', 2]), mairie = g('Mairie de Montreuil', 'Montreuil', ['9', 1]), G = [versailles, mairie]
  assert.deepEqual(chercherGares(G, 'Montreuil'), [mairie, versailles])
  const L = reunir(chercherGares(G, 'Montreuil'), [c, { nom: 'Montreuil, 93100', la: 48.88, lo: 2.46, genre: 'lieu' }], 'Montreuil')
  assert.deepEqual(L, [c, mairie, versailles])
  assert.equal(premierSur(L, 'Montreuil'), c); assert.notEqual(evident(G, 'Montreuil'), versailles)
  assert.equal(evident([versailles, mairie], 'Montreuil, Versailles'), versailles)
  const mennecy = x('12 Rue de la Boétie, 91540 Mennecy', 48.5), paris = x('12 Rue La Boëtie, 75008 Paris', 48.87), R = reunir([], [mennecy, paris], '12 rue de la Boétie')
  assert.deepEqual(R, [paris, mennecy]); assert.equal(premierSur(R, '12 rue de la Boétie'), paris); assert.equal(evident(R, '12 rue de la Boétie'), undefined)
})

test('une faute d’une lettre propose la station, sans la choisir d’office', () => {
  const L = ['Châtelet', 'Gare Montparnasse', 'Saint-Lazare', 'La Défense', 'Nation', 'Marcadet - Poissonniers'].map(nom => ({ nom, commune: 'Paris', lignes: [['1', 1]], la: 48.85, lo: 2.35 }))
  for (const [t, nom] of [['chatlet', 'Châtelet'], ['montparnase', 'Gare Montparnasse'], ['saint lazarre', 'Saint-Lazare'], ['la defence', 'La Défense']]) { const R = chercherGares(L, t); assert.deepEqual(R.map(g => g.nom), [nom]); assert.equal(evident(R, t) ?? null, null); assert.equal(premierSur(R, t) ?? null, null) }
  assert.deepEqual(chercherGares(L, 'rue de chatlet'), []); assert.deepEqual(chercherGares(L, 'marseille'), []); assert.deepEqual(chercherGares(L, 'hatelet'), [])
})

test('« Station F » n’est pas Mantes Station', () => {
  const mantes = { nom: 'Mantes Station, 78200 Mantes-la-Jolie', la: 48.99, lo: 1.7, genre: 'lieu' }, f = { nom: 'Station F, 75013 Paris', la: 48.834, lo: 2.371, genre: 'lieu' }
  assert.ok(!proche(mantes.nom, 'Station F') && proche(f.nom, 'Station F'))
  assert.equal(premierSur([mantes], 'Station F'), undefined)
  assert.equal(premierSur([mantes, f], 'Station F'), f)
  assert.ok(proche('Rue de l’Opéra, 75001 Paris', 'rue de l opera') && proche('12 Rue de la Paix, 75002 Paris', '12 b rue de la paix')) // élision et « bis »
})

test('grands sites de travail : trouvés sans l’IGN, choisis seulement si le texte les nomme', () => {
  const noms = t => chercherSites(t).map(s => s.nom), pris = t => evident(reunir(chercherSites(t), [], t), t)?.nom
  for (const [t, n] of [['HEC', 'HEC Paris'], ['technocentre', 'Technocentre Renault'], ['Technocentre Guyancourt', 'Technocentre Renault'], ['HEGP', 'Hôpital européen Georges-Pompidou'], ['BnF', 'BnF François-Mitterrand'], ['École polytechnique', 'École polytechnique']]) assert.equal(pris(t)?.split(',')[0], n)
  assert.ok(noms('Safran').length > 1); assert.equal(pris('Safran'), undefined)
  const ign = { nom: 'Safran, 92230 Gennevilliers', la: 48.93, lo: 2.29, genre: 'lieu' }
  assert.equal(premierSur([...chercherSites('Safran'), ign], 'Safran'), undefined)
  for (const t of ['Roissy', 'aéroport de Roissy', 'CDG']) assert.deepEqual(chercherSites(t).filter(s => s.gare).length, 2, t) // avant l'arrivée des horaires, puis les vraies gares les remplacent
  assert.equal(pris('Société Générale'), undefined) // ses tours sont à la Défense
  for (const t of ['Saint-Denis', 'Issy', 'Vélizy', 'Paris', 'école', 'campus', 'hôpital', 'Palaiseau', 'rue de Paris']) assert.deepEqual(noms(t), [], t)
  assert.equal(new Set(SITES.flatMap(([n, , , , a]) => [n, ...a]).map(simple)).size, SITES.reduce((s, x) => s + 1 + x[4].length, 0)) // aucun nom pour deux sites
  for (const [n, commune, la, lo] of SITES) assert.ok(/^(75|77|78|9[1-5])\d{3} \S/.test(commune) && la > 48.1 && la < 49.3 && lo > 1.4 && lo < 3.6, n)
})
