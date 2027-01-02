// Lire une annonce collée. Les textes sont écrits par nous : ils montrent que les règles tiennent, pas un taux de réussite sur de vraies annonces.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { lireAnnonce } from '../public/src/coller.mjs'
import { noms, noter } from './coller-noter.mjs'

for (const part of ['regles', 'cote', 'second', 'pieges']) test(`annonce collée, lot « ${part} » : tous les champs justes, aucune valeur fausse sans alerte`, () => {
  const r = noter(part)
  assert.equal(r.faux, 0, r.erreurs.join('\n')); assert.deepEqual(r.erreurs, [])
})

// Deux lots de 50 textes écrits sans connaître les règles. À la première lecture : 218 et 209 champs justes sur 250, 6 et 8 valeurs fausses sans alerte. Ici, après corrections.
for (const [part, manques] of [['neuf', ['39 loyer', '41 loyer']], ['dernier', ['10 loyer']]]) test(`annonce collée, lot « ${part} » : aucune valeur fausse sans alerte, manques connus`, () => {
  const r = noter(part)
  assert.equal(r.faux, 0, r.erreurs.join('\n')); assert.deepEqual(r.erreurs.map(e => e.split(' :')[0]), manques, r.erreurs.join('\n'))
})

test('annonce collée : payer avant de visiter se signale, un conseil de prudence non', () => {
  const arnaque = t => lireAnnonce(`T2 45 m² à Bagnolet, 690 € cc. ${t}`, noms).arnaque
  for (const t of ['Dépôt par mandat cash avant visite.', 'Visite impossible, envoyez le dépôt par virement.', 'Je suis à l’étranger, caution à verser avant la visite.', 'Paiement par Western Union.']) assert.equal(arnaque(t), true, t)
  for (const t of ['', 'Ne versez jamais d’argent avant la visite.', 'Aucun versement ne sera demandé avant la visite.', 'Dépôt de garantie 690 €, à verser à la signature.', 'Dépôt du dossier avant la visite.', 'Visites samedi, dossier à envoyer avant la visite.', 'Méfiez-vous des demandes de mandat cash.']) assert.equal(arnaque(t), false, t)
})

test('annonce collée : tournures relevées en revue', () => {
  const lire = t => { const r = lireAnnonce(t, noms); return [r.loyer.valeur, r.loyer.charges, r.m2.valeur, r.commune.valeur?.nom ?? null] }
  assert.deepEqual(lire('T2 40 m² Massy 950 hc + 60 ch'), [1010, 'cc', 40, 'Massy'])
  assert.deepEqual(lire('T2 36 m² Créteil 890 € HC / 985 € CC'), [985, 'cc', 36, 'Créteil'])
  assert.deepEqual(lire('Rent 1450 € charges included, deposit 2700 €. 45 m², Courbevoie'), [1450, 'cc', 45, 'Courbevoie'])
  assert.deepEqual(lire('T3 Massy 1190 € cc, séjour 24 m², chambres 11 m² et 10 m²'), [1190, 'cc', null, 'Massy'])
  assert.equal(lireAnnonce('T2 40 m² 12 rue de la République 69003 Lyon 900 € cc', noms).commune.hors, true)
  assert.deepEqual(lire('T2 45 m² à Bagnolet. Loyer HC 1200, charges 150'), [1350, 'cc', 45, 'Bagnolet'])
  assert.deepEqual(lire('Loyer : 1 200 hors charges, charges : 80. T2 40 m² à Bagnolet'), [1280, 'cc', 40, 'Bagnolet'])
  assert.deepEqual(lire('Colocation chambre 12m2 dans T4 80 m2 à Bagnolet 550€ cc').slice(0, 3), [null, null, null])
  assert.deepEqual(lire('Charges comprises 690€/mois'), [690, 'cc', null, null])
  assert.deepEqual(lire('Charges comprises 990€/mois, T2 45 m² à Bagnolet'), [990, 'cc', 45, 'Bagnolet'])
  assert.deepEqual(lire('Charges comprises : 90 €. Loyer 890 €. T2 45 m² à Bagnolet').slice(0, 1), [890])
  assert.equal(lire('Studio 9 m² rue de Rivoli 75004, 850 € cc')[2], 9)
  // « budget » dans une offre n'en fait pas une recherche
  assert.deepEqual(lire('T2 45 m² à Vincennes, non meublé, 1 520 € cc. Budget travaux: refait en 2024. Cave.'), [1520, 'cc', 45, 'Vincennes'])
  assert.deepEqual(lire('Idéal petit budget ! T2 45 m² à Vincennes, 1 200 € cc'), [1200, 'cc', 45, 'Vincennes'])
  for (const t of ['T2 à Vincennes, 40 m², budget max 1200 €', 'Couple sérieux, notre budget est de 1200 €, T2 40 m² Vincennes', 'T2 40 m² Vincennes, budget : 1200 €']) assert.deepEqual(lire(t).slice(0, 3), [null, null, null], t)
  // charges au mois, régularisées chaque année
  assert.deepEqual(lire('Loyer 900 € HC, charges 80 €/mois (régularisation annuelle). T2 40 m² à Vincennes.'), [980, 'cc', 40, 'Vincennes'])
  assert.deepEqual(lire('Loyer 900 € HC, charges 80 € par mois avec régularisation annuelle. T2 40 m² à Vincennes.'), [980, 'cc', 40, 'Vincennes'])
  const an = lireAnnonce('Loyer 900 € HC, charges 960 €/an. T2 40 m² à Vincennes.', noms).loyer; assert.equal(an.valeur, 980); assert.match(an.dit, /ramenées au mois/)
  // une chambre en colocation n'est pas un logement ; un logement où l'on peut vivre en colocation en est un
  for (const t of ['Chambre de 12 m² dans coloc de 85 m² à Cachan, 620 € charges comprises', 'Chambre meublée 11 m², Cachan, colocation de 4 personnes, 590 € cc']) assert.deepEqual(lire(t), [null, null, null, 'Cachan'])
  assert.deepEqual(lire('T3 65 m² à Cachan, une chambre donnant sur cour, idéal colocation, 1300 € cc'), [1300, 'cc', 65, 'Cachan'])
  // une rue voisine n'est pas l'adresse
  const rue = t => lireAnnonce(`T2 38 m² Bois-Colombes, ${t}, 980 € cc`, noms).adresse.valeur
  assert.equal(rue('proche des commerces de la rue des Bourguignons'), null); assert.equal(rue('à deux pas de la rue des Bourguignons'), null)
  assert.equal(rue('proche commerces, rue des Bourguignons'), 'rue des Bourguignons')
  // une station lue sans être retenue se dit
  const garesDe = t => { const r = lireAnnonce(t, noms); return [r.gares.valeur, r.ignores] }
  assert.deepEqual(garesDe('F2 46 m² Maisons-Alfort 990 € CC, 2 min à pied du métro École Vétérinaire.'), [['École Vétérinaire de Maisons-Alfort'], []])
  assert.deepEqual(garesDe('T2 45 m² Massy 990 € CC. À 7 minutes de Massy - Palaiseau'), [[], ['Massy - Palaiseau (station citée, non retenue)']])
  assert.deepEqual(garesDe('T2 45 m² Vincennes 990 € CC. Métro Truc Machin à 3 min'), [[], ['Truc Machin (station non reconnue)']])
  assert.deepEqual(garesDe('T2 45 m² Bussy-Saint-Georges 990 € CC'), [[], []])
})

test('annonce collée : texte vide, sans rapport ou très long, sans erreur ni valeur inventée', () => {
  for (const t of ['', ' \n ', '😀 İstanbul ß ﬁ', 'Recette : 200 g de farine, 3 œufs, 20 min au four.', '€€€ m² m²', '1'.repeat(20000), 'rue '.repeat(5000), '12 rue de la '.repeat(2000), 'métro '.repeat(4000), '950 € '.repeat(4000), '('.repeat(20000), 'à 5 min de la gare de '.repeat(1000), 'charges '.repeat(3000)]) {
    const debut = performance.now(), r = lireAnnonce(t, noms), ms = performance.now() - debut
    assert.ok(ms < 1500, `${Math.round(ms)} ms pour « ${t.slice(0, 20)} »`)
    if (!t.startsWith('950')) assert.equal(r.loyer.valeur, null, t.slice(0, 30))
    assert.deepEqual([r.m2.valeur, r.commune.valeur, r.gares.valeur], [null, null, []], t.slice(0, 30))
  }
})

test('annonce collée : ce qui est écarté est dit', () => {
  const r = lireAnnonce('T2 40 m² Massy, 900 € CC, dépôt de garantie 800 €. Agence du Lac, 3 rue Basse, 91300 Massy', noms)
  assert.deepEqual([r.loyer.valeur, r.m2.valeur, r.adresse.valeur, r.commune.valeur.nom], [900, 40, null, 'Massy'])
  assert.deepEqual(r.ignores, ['800 € (dépôt de garantie)', '3 rue Basse (adresse de l’agence)'])
})

test('annonce collée : vide, meublé, ou rien quand le texte ne tranche pas', () => {
  const lue = t => { const { valeur, dit } = lireAnnonce(`T2 40 m² à Vincennes, 950 € charges comprises. ${t}`, noms).location; return valeur ?? (dit ? '?' : null) }
  for (const [t, v] of [['Appartement meublé et équipé.', 'meuble'], ['Fully furnished flat.', 'meuble'], ['Bail mobilité accepté.', 'meuble'], ['Meublé : oui', 'meuble'], ['Location vide, bail 3 ans.', 'vide'], ['Appartement non meublé.', 'vide'], ['Unfurnished.', 'vide'], ['Meublé : non', 'vide'],
    ['Loyer nu 880 €.', null], ['Cuisine meublée et équipée.', null], ['Cave et balcon.', null], ['Vide ou meublé au choix.', '?'], ['Location possible en meublé (+ 80 €).', '?'], ['Studio semi-meublé.', '?']]) assert.equal(lue(t), v, t)
  for (const [t, v] of [['T2 50 m² à Vincennes, 1190 € cc vide', 'vide'], ['T2 50 m² à Vincennes, 1190 € charges comprises, vide.', 'vide'], ['T2 50 m² à Vincennes, 1190 € cc, vide-ordures', null], ['T2 50 m² à Vincennes, 1190 € cc. Vide sanitaire refait.', null]]) assert.equal(lireAnnonce(t, noms).location.valeur ?? null, v, t)
})

test('annonce collée : charges dites, époque et appartement, pour le plafond légal', () => {
  const lire = t => { const r = lireAnnonce(t, noms); return [r.loyer.valeur, r.loyer.part ?? null, r.epoque.valeur, r.type] }
  assert.deepEqual(lire('Appartement 3 pièces 60 m² meublé, immeuble de 1965, 24 rue de la République 93200 Saint-Denis. Loyer 1390 € CC dont 150 € de charges'), [1390, 150, 2, 'appartement'])
  assert.deepEqual(lire('Studio 20 m² Paris 11e, loyer HC 700 € + charges 50 €, résidence construite en 1992'), [750, 50, 4, 'appartement'])
  assert.deepEqual(lire('T2 40 m² Montreuil, 890 € HC / 985 € CC, immeuble des années 30'), [985, 95, 1, null])
  assert.deepEqual(lire('T2 40 m² Montreuil, 900 € hors charges. Immeuble haussmannien.'), [900, 0, 1, null])
  assert.deepEqual(lire('Appartement 40 m² Montreuil, 900 € cc'), [900, null, null, 'appartement'])
  // des travaux, une décennie à cheval, deux époques, une maison : rien de sûr
  for (const t of ['immeuble rénové en 2019', 'immeuble ravalé en 2015', 'immeuble des années 70', 'immeuble de 1930, extension construite en 2010 ; bâtiment de 1980', 'disponible en 2027', 'extension construite en 2010']) assert.equal(lireAnnonce(`T2 40 m² Montreuil 900 € cc, ${t}`, noms).epoque.valeur, null, t)
  assert.equal(lireAnnonce('Appartement dans maison, 40 m², Montreuil, 900 € cc', noms).type, null)
})

test('annonce collée : ce qui n’est pas un logement entier loué au mois est refusé, pas le reste', () => {
  for (const t of ['Chambre 11 m² dans colocation de 4 personnes, Ivry-sur-Seine (94200). 610 € par mois', 'Vente appartement 62 m² Créteil 239 000 €', 'Location saisonnière 350 € la semaine studio 25 m² Paris 18', 'Parking à louer 90 € par mois Montreuil']) assert.equal(lireAnnonce(t, noms).loyer.refus, true, t)
  for (const t of ['T2 40 m² Vincennes, 900 € cc', 'T2 40 m² Vincennes']) assert.equal(lireAnnonce(t, noms).loyer.refus, undefined, t)
  const lille = lireAnnonce('Appartement 48 m² Lille centre 12 rue Nationale 59000, 850 € CC', noms).commune
  assert.equal(lille.hors, true); assert.match(lille.dit, /Hors d’Île-de-France/)
  assert.equal(lireAnnonce('T2 48 m², 12 rue de Lille 75007 Paris, 1850 € CC', noms).commune.hors, undefined)
})

test('annonce collée : total détaillé, eau en plus, station « proche », vide et époque en style télégraphique', () => {
  const lire = t => lireAnnonce(t, noms), loyer = t => { const { valeur, charges, part } = lire(`T2 40 m² Montreuil. ${t}`).loyer; return [valeur, charges, part] }
  assert.deepEqual(loyer('Loyer : 1 200 € (dont 1 080 € HC et 120 € de charges)'), [1200, 'cc', 120])
  assert.equal(loyer('Loyer : 1 250 € (dont 1 080 € HC et 120 € de charges)')[0], null, 'un total qui ne tombe pas juste reste douteux')
  assert.deepEqual(loyer('1 380 € HC + 110 € de charges + 25 € eau'), [1490, 'cc', 110])
  assert.ok(lire('T2 40 m² Montreuil. 1 380 € HC + 110 € de charges + 25 € eau').ignores.includes('25 € (consommation)'))
  assert.equal(loyer('900 € HC + 80 € eau et chauffage compris')[0], null, 'sans certitude, rien')
  const gares = t => lire(t).gares.valeur
  assert.deepEqual(gares('Montreuil (93100), proche Croix de Chavaux. F2 de 38 m², 985 € cc'), ['Croix de Chavaux'])
  assert.deepEqual(gares('T2 38 m² proche Maisons-Alfort, 985 € cc'), [], 'une commune n’est pas une station')
  assert.deepEqual(gares('T2 38 m² Puteaux, proche La Défense, 985 € cc'), [])
  assert.deepEqual(gares('T2 38 m² Montreuil, proche Croix de Chavaux à 20 min à pied, 985 € cc'), [])
  const loue = t => lire(t).location.valeur
  for (const t of ['T2 à Montreuil. Vide. 900 € cc', 'Appartement 41 m² vide, Montreuil, 900 € cc', 'T2 41 m2 vide Montreuil 900 € cc']) assert.equal(loue(t), 'vide', t)
  for (const t of ['T2 41 m² vide ou meublé Montreuil 900 € cc', 'T2 41 m², vide sanitaire, Montreuil 900 € cc']) assert.equal(loue(t), null, t)
  assert.equal(lire('T2 40 m² Montreuil 900 € cc, immeuble 1930').epoque.valeur, 1)
  for (const t of ['immeuble rénové 2015', 'immeuble 1 900 €', 'Appartement 1900 cc']) assert.equal(lire(`T2 40 m² Montreuil, ${t}`).epoque.valeur, null, t)
})

test('annonce collée : « 850e + 60 de charge », et un total égal à la somme de tout le reste', () => {
  const loyer = t => { const { valeur, charges, part } = lireAnnonce(t, noms).loyer; return [valeur, charges, part] }
  assert.deepEqual(loyer('F2 Chelles 41m2 850e + 60 de charge'), [910, 'cc', 60])
  assert.deepEqual(loyer('T2 40 m² Paris 11. Loyer de base 1 180 €, complément 150 €, charges 95 €. Total 1 425 € par mois'), [1425, 'cc', 95])
  assert.equal(loyer('T2 40 m² Paris 11. Loyer de base 1 180 €, complément 150 €, charges 95 €. Total 1 500 € par mois')[0], null, 'une somme fausse reste douteuse')
})

test('annonce collée : annexes sans virgule, surface au sol, ancien loyer, rue sans majuscule', () => {
  const lire = t => { const r = lireAnnonce(t, noms); return [r.m2.valeur, r.loyer.valeur, r.adresse.valeur, !!r.m2.dit] }
  for (const [texte, voulu] of [
    ['T3 65 m² terrasse 10 m², Montreuil, 1500 € cc', [65, 1500, null, false]],
    ['Maison de ville 4p 82m² terrain 150m², Chelles 1450€ cc', [82, 1450, null, false]],
    ['Studio 28 m2 au sol, Montreuil, 760€ cc', [28, 760, null, true]],
    ['Studio 28 m² au sol, cave 6 m², Montreuil, 760€ cc', [28, 760, null, true]],
    ['Studio 28 m2 au sol, 21 m2 carrez, Montreuil 760€ cc', [21, 760, null, false]],
    ['T2 41m2 balcon 6m2 cave 4m2 Chelles 900€ cc', [41, 900, null, false]],
    ['T2 45 m² balcon parking Massy 1100 € cc', [45, 1100, null, false]],
    ['Appart 50 m² séjour 22 m² chambre 11 m² Créteil 1200 € cc', [50, 1200, null, false]],
    // des pièces seules ne font pas un logement
    ['T3 Créteil : 20 m² séjour 12 m² cuisine, 1200 € cc', [null, 1200, null, true]],
    ['T3 Créteil avec 22 m² séjour, 12 m² chambre, 1200 € cc', [null, 1200, null, true]],
    ['T2 avec 18 m² de séjour, Créteil, 1000 € cc', [null, 1000, null, true]],
    ['T2 42 m² Créteil 1000 € cc, parking 80 €', [42, 1000, null, false]],
    ['T2 42 m² Créteil. Loyer 1000 € cc. Loyer précédent 1050€', [42, 1000, null, false]],
    ['T2 42 m² Créteil. Loyer 1000 € charges incluses (50€)', [42, 1000, null, false]],
    ['T3 65 m² 12 rue de verdun Champigny sur marne, bus 208, 1280€ cc', [65, 1280, '12 rue de verdun', false]],
    ['T3 65 m² au 12 rue de verdun, Champigny sur marne 1280€ cc', [65, 1280, '12 rue de verdun', false]],
    ['T3 65 m² au 3 rue calme, Champigny sur marne 1280€ cc', [65, 1280, null, false]]
  ]) assert.deepEqual(lire(texte), voulu, texte)
  assert.equal(lireAnnonce('T2 42 m² Créteil. Loyer 1000 € charges incluses (50€)', noms).loyer.part, 50)
  assert.deepEqual(lireAnnonce('Studio 28 m2 au sol, Montreuil, 760€ cc', noms).ignores, [])
})

test('annonce collée : « E » pour euro, « pces », noms courts de gares, grande ville d’ailleurs, sous-location', () => {
  const lire = t => { const r = lireAnnonce(t, noms); return [r.loyer.valeur, r.loyer.charges, r.pieces.valeur, r.gares.valeur, r.commune.valeur?.nom ?? null] }
  for (const [texte, voulu] of [
    ['A louer 3 pces 58 m2, Maisons-Alfort, 1390 E/mois, charges 130 E en plus', [1520, 'cc', 3, [], 'Maisons-Alfort']],
    ['Bel appt 3 pces, 58 M2, Maisons Alfort centre, ligne 8 à 300m, 1390 E/mois, chges 130 E en plus, chauffage collectif', [1520, 'cc', 3, [], 'Maisons-Alfort']],
    ['T3 2 ch. 58 m² Gagny, 1 050 E + 90 E ch, RER E Le Chénay à 5 min à pied', [1140, 'cc', 3, ['Le Chénay Gagny'], 'Gagny']],
    ['T2 44 m² Paris 75012 E, DPE 230 E, GES 110 E. Loyer 1 250 E cc', [1250, 'cc', 2, [], 'Paris 12e Arrondissement']],
    ['T2 45 m² Vincennes, 1100 € tt compris', [1100, 'cc', 2, [], 'Vincennes']],
    ['A louer Saint Denis (93) 2P 44m2, loyer 990€ + 120€ charges, 8 mn à pied du RER D Stade de france', [1110, 'cc', 2, ['Stade de France Saint-Denis'], 'Saint-Denis']],
    ['T2 44 m² Saint-Denis 990 € cc, 8 min à pied du RER B Stade de France', [990, 'cc', 2, ['La Plaine Stade de France'], 'Saint-Denis']],
    ['T2 44 m² Saint-Denis 990 € cc, 8 min à pied du RER Stade de France', [990, 'cc', 2, [], 'Saint-Denis']], // deux gares possibles
    ['T2 44 m² Saint-Denis 990 € cc, à 8 min à pied du Stade de France', [990, 'cc', 2, [], 'Saint-Denis']], // le stade, pas une gare
    ['T2 44 m² Saint-Denis 990 € cc, 8 min à pied du RER D', [990, 'cc', 2, ['Saint-Denis'], 'Saint-Denis']],
    ['T2 44 m² Saint-Denis 990 € cc, 8 min à pied du RER D Truc Machin', [990, 'cc', 2, [], 'Saint-Denis']],
    ['T2 40 m² Bagnolet 990 € cc, Mo Gallieni à 6mn', [990, 'cc', 2, ['Gallieni'], 'Bagnolet']],
    ['T2 40 m² Montreuil 990 € cc, metro 9 robespierre 4mn', [990, 'cc', 2, ['Robespierre'], 'Montreuil']]
  ]) assert.deepEqual(lire(texte), voulu, texte)
  assert.deepEqual(lireAnnonce('T2 44 m² Saint-Denis 990 € cc, 8 min à pied du RER Stade de France', noms).ignores, ['Stade de France (station non reconnue)'])
  for (const t of ['T2 45 m² à louer Lyon 7e, avenue Jean Jaurès, 900 € cc', 'T2 45 m² à louer Marseille, rue Paradis, 900 € cc', 'T2 45 m² Bordeaux, 700 € cc']) assert.equal(lireAnnonce(t, noms).commune.hors, true, t)
  for (const t of ['T2 45 m² Vincennes, rue de Lille, 900 € cc', 'T2 45 m² à louer, métro Strasbourg Saint-Denis, 1300 € cc', 'T2 45 m² Paris 12e, rue de Lyon, 1300 € cc', 'T2 45 m², proche Gare de Lyon, 1300 € cc']) assert.equal(lireAnnonce(t, noms).commune.hors, undefined, t)
  assert.match(lireAnnonce('Sous-location 2 mois, T2 45 m² Vincennes 1200 € cc', noms).loyer.dit, /^Sous-location/)
  assert.equal(lireAnnonce('T2 45 m² Vincennes 1200 € cc, sous-location interdite', noms).loyer.dit, undefined)
})
